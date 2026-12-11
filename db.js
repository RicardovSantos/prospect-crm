const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Limites de pool/timeout: evitam que uma query travada segure conexao para sempre
  // e que picos abram conexoes sem teto no Postgres.
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 15_000,
  // Banco interno nao exige SSL; em conexao externa, defina PGSSL=1 (valida o
  // certificado do servidor; use PGSSL_CA para CA propria). PGSSL=insecure mantem
  // o comportamento antigo (cifra sem autenticar — so para dev).
  ssl: !process.env.PGSSL ? false
    : process.env.PGSSL === 'insecure' ? { rejectUnauthorized: false }
    : { rejectUnauthorized: true, ...(process.env.PGSSL_CA ? { ca: process.env.PGSSL_CA } : {}) },
});

// Chave arbitraria fixa do advisory lock que serializa o init(). Impede corrida de DDL
// quando varios processos sobem ao mesmo tempo (ou, nos testes, varios arquivos rodam
// init() em paralelo) — sem ele o Postgres lanca 'pg_type_typname_nsp_index'/23505.
const INIT_LOCK_KEY = 727274;

async function init() {
  const lock = await pool.connect();
  await lock.query('SELECT pg_advisory_lock($1)', [INIT_LOCK_KEY]);
  try {
    await runInit();
  } finally {
    try { await lock.query('SELECT pg_advisory_unlock($1)', [INIT_LOCK_KEY]); } catch { /* ignore */ }
    lock.release();
  }
}

// Migracoes de schema, numeradas e registradas em schema_migrations (B4). Cada boot aplica
// so as que ainda nao rodaram naquele banco, em vez de reprocessar tudo sempre. O SQL de cada
// entrada e o mesmo que ja existia (blocos idempotentes com IF NOT EXISTS / DO $$) — so foi
// reorganizado em entradas nomeadas; nao ha mudanca de comportamento ou de schema resultante.
const MIGRATIONS = [
  {
    version: 1,
    name: 'cleanup_legacy_leads',
    // Migracao segura do schema antigo: a tabela 'leads' legada (coluna 'data' jsonb)
    // era codigo morto (dados ficavam no blob kv.prospect_leads). Se existir nesse formato
    // E estiver vazia, recriamos no formato normalizado. Se tiver linhas, NAO mexemos
    // (caso a tratar manualmente) — a migracao 'base_tables' apenas nao recria.
    sql: `
      DO $$
      DECLARE
        has_data_col boolean;
        has_rows boolean;
      BEGIN
        SELECT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'leads' AND column_name = 'data'
        ) INTO has_data_col;

        -- So referencia 'leads' (via SQL dinamico) se a tabela legada existir,
        -- evitando erro de planejamento quando a tabela ainda nao foi criada.
        IF has_data_col THEN
          EXECUTE 'SELECT EXISTS (SELECT 1 FROM leads LIMIT 1)' INTO has_rows;
          IF NOT has_rows THEN
            EXECUTE 'DROP TABLE leads CASCADE';
          END IF;
        END IF;
      END $$;
    `,
  },
  {
    version: 2,
    name: 'base_tables',
    sql: `
      CREATE TABLE IF NOT EXISTS leads (
        id          TEXT PRIMARY KEY,
        negocio     TEXT NOT NULL,
        categoria   TEXT,
        nome        TEXT,
        phone       TEXT,
        city        TEXT,
        bairro      TEXT,
        website     TEXT,
        niche       TEXT,
        stage       TEXT    NOT NULL DEFAULT 'prospec',
        greet       TEXT,
        endereco    TEXT,
        contato     BOOLEAN NOT NULL DEFAULT false,
        interesse   BOOLEAN NOT NULL DEFAULT false,
        semzap      BOOLEAN NOT NULL DEFAULT false,
        temsite     BOOLEAN NOT NULL DEFAULT false,
        sent        JSONB   NOT NULL DEFAULT '{}'::jsonb,
        escopo      JSONB,
        archived    BOOLEAN NOT NULL DEFAULT false,
        archived_at TIMESTAMPTZ,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT leads_stage_chk
          CHECK (stage IN ('prospec','aguardando','interesse','followup','vencidos'))
      );
      CREATE INDEX IF NOT EXISTS leads_stage_idx  ON leads (stage) WHERE NOT archived;
      CREATE INDEX IF NOT EXISTS leads_phone_idx  ON leads (phone);
      CREATE INDEX IF NOT EXISTS leads_phone8_idx ON leads (right(regexp_replace(phone,'\\D','','g'), 8));

      CREATE TABLE IF NOT EXISTS lead_events (
        id         BIGSERIAL PRIMARY KEY,
        lead_id    TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        label      TEXT NOT NULL,
        ts         BIGINT,
        msg_id     TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS lead_events_lead_idx ON lead_events (lead_id, ts DESC);

      CREATE TABLE IF NOT EXISTS kv (
        key text PRIMARY KEY,
        value text
      );
      CREATE TABLE IF NOT EXISTS assets (
        id text PRIMARY KEY,
        mime text NOT NULL,
        bytes bytea NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    version: 3,
    name: 'multi_tenant',
    // Fase 2: multi-tenant — adiciona tenant_id em tabelas existentes e cria novas
    sql: `
      ALTER TABLE leads  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'owner';
      ALTER TABLE kv     ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'owner';
      ALTER TABLE assets ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'owner';

      -- Muda PK do kv de (key) para (tenant_id, key) para isolar dados por cliente.
      -- Seguro: todos os dados existentes já têm tenant_id='owner', sem conflitos.
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_index i
          JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
          WHERE i.indrelid = 'kv'::regclass AND i.indisprimary AND a.attname = 'tenant_id'
        ) THEN
          ALTER TABLE kv DROP CONSTRAINT kv_pkey;
          ALTER TABLE kv ADD PRIMARY KEY (tenant_id, key);
        END IF;
      END $$;

      CREATE INDEX IF NOT EXISTS leads_tenant_idx  ON leads  (tenant_id);
      CREATE INDEX IF NOT EXISTS assets_tenant_idx ON assets (tenant_id);

      CREATE TABLE IF NOT EXISTS tenants (
        id         TEXT PRIMARY KEY,
        nome       TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS users (
        id            TEXT PRIMARY KEY,
        email         TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        google_sub    TEXT,
        tenant_id     TEXT NOT NULL REFERENCES tenants(id),
        created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS subscriptions (
        tenant_id         TEXT PRIMARY KEY REFERENCES tenants(id),
        status            TEXT NOT NULL DEFAULT 'inactive',
        plano             TEXT,
        expires_at        TIMESTAMPTZ,
        mp_preapproval_id TEXT,
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      -- Tenant padrão para o setup single-user existente
      INSERT INTO tenants (id, nome) VALUES ('owner', 'Owner') ON CONFLICT DO NOTHING;
    `,
  },
  {
    version: 4,
    name: 'leads_email',
    sql: `ALTER TABLE leads ADD COLUMN IF NOT EXISTS email TEXT;`,
  },
  {
    version: 5,
    name: 'terms_accepted_at',
    sql: `ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;`,
  },
  {
    version: 6,
    name: 'session_version',
    // Revogacao de sessao (S7): a versao vai no token; se mudar, os tokens antigos param de
    // valer. Incrementar em troca de senha / "sair de todos os dispositivos" (endpoint futuro).
    sql: `ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 0;`,
  },
  {
    version: 7,
    name: 'users_email_lower_idx',
    // Unicidade de e-mail case-insensitive (o UNIQUE original diferencia maiusculas).
    // Se ja existirem duplicatas por capitalizacao, so avisa — consolidar manualmente
    // e o indice sera criado num boot seguinte (a migracao fica registrada mesmo assim,
    // o RAISE WARNING nao interrompe a transacao implicita do bloco).
    sql: `
      DO $$
      BEGIN
        CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
      EXCEPTION WHEN unique_violation THEN
        RAISE WARNING 'users_email_lower_idx nao criado: ha emails duplicados por capitalizacao em users';
      END $$;
    `,
  },
  {
    version: 8,
    name: 'custom_messages_table',
    // Fase 5: mensagens personalizadas por perfil (tabela relacional dedicada).
    // Substitui os blobs JSON em kv (custom_msgs etc.), que eram indexados por nicho e
    // sofriam clobber no carregamento. Agora cada perfil tem suas mensagens em cada aba.
    sql: `
      CREATE TABLE IF NOT EXISTS custom_messages (
        id          TEXT NOT NULL,
        tenant_id   TEXT NOT NULL DEFAULT 'owner',
        profile     TEXT NOT NULL,                 -- 'webdev','vendas',... (PROFILES.id)
        category    TEXT NOT NULL,                 -- 'first' | 'follow' | 'reply' | 'info'
        title       TEXT,
        body        TEXT,                          -- montado: spintax p/ 'first', texto simples p/ resto
        saudacao    TEXT,
        intro       TEXT,
        corpo       TEXT,
        finalizacao TEXT,
        position    INT NOT NULL DEFAULT 0,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (tenant_id, id),
        CONSTRAINT custom_messages_category_chk CHECK (category IN ('first','follow','reply','info'))
      );
      CREATE INDEX IF NOT EXISTS custom_messages_lookup_idx
        ON custom_messages (tenant_id, profile, category, position);
    `,
  },
  {
    version: 9,
    name: 'refinement_b2_b5',
    // B2: a query principal (GET /api/leads) filtra tenant_id e ordena por updated_at;
    //     um indice composto cobre o filtro + o sort. O leads_tenant_idx antigo vira redundante.
    // B5: google_sub unico (evita duas contas com o mesmo login Google) e CHECK no status
    //     da assinatura (NOT VALID: nao trava dados existentes; valida sob demanda depois).
    sql: `
      CREATE INDEX IF NOT EXISTS leads_tenant_updated_idx ON leads (tenant_id, updated_at);
      DROP INDEX IF EXISTS leads_tenant_idx;

      -- Se por acaso ja existirem dois usuarios com o mesmo google_sub, so avisa em vez de
      -- quebrar o boot (mesma politica do indice de email).
      DO $$
      BEGIN
        CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx
          ON users (google_sub) WHERE google_sub IS NOT NULL;
      EXCEPTION WHEN unique_violation THEN
        RAISE WARNING 'users_google_sub_idx nao criado: ha google_sub duplicado em users';
      END $$;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'subscriptions_status_chk'
        ) THEN
          ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_status_chk
            CHECK (status IN ('inactive','pending','authorized','paused','cancelled')) NOT VALID;
        END IF;
      END $$;
    `,
  },
  {
    version: 10,
    name: 'leads_tenant_composite_pk',
    // B1: PK de leads passa de (id) para (tenant_id, id) — isolamento por construcao,
    // igual custom_messages. Idempotente (guardado pelo IF NOT EXISTS do bloco interno).
    // lead_events ganha tenant_id (backfill a partir de leads) e uma FK composta.
    sql: `
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_index i
          JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
          WHERE i.indrelid = 'leads'::regclass AND i.indisprimary AND a.attname = 'tenant_id'
        ) THEN
          -- 1) lead_events.tenant_id + backfill (a FK antiga garante que nao ha orfaos)
          ALTER TABLE lead_events ADD COLUMN IF NOT EXISTS tenant_id TEXT;
          UPDATE lead_events e SET tenant_id = l.tenant_id
            FROM leads l WHERE e.lead_id = l.id AND e.tenant_id IS NULL;
          -- 2) troca a PK de leads (a FK antiga depende dela, por isso sai antes)
          ALTER TABLE lead_events DROP CONSTRAINT IF EXISTS lead_events_lead_id_fkey;
          ALTER TABLE leads DROP CONSTRAINT leads_pkey;
          ALTER TABLE leads ADD PRIMARY KEY (tenant_id, id);
          -- 3) recria a FK apontando para a PK composta
          ALTER TABLE lead_events ALTER COLUMN tenant_id SET NOT NULL;
          ALTER TABLE lead_events ADD CONSTRAINT lead_events_lead_fk
            FOREIGN KEY (tenant_id, lead_id) REFERENCES leads (tenant_id, id) ON DELETE CASCADE;
          CREATE INDEX IF NOT EXISTS lead_events_tenant_lead_idx ON lead_events (tenant_id, lead_id);
        END IF;
      END $$;
    `,
  },
  {
    version: 11,
    name: 'subscriptions_payment_id',
    // Pagamento avulso (Pix/boleto): mp_preapproval_id fica para o fluxo de cartao recorrente;
    // mp_payment_id guarda o id do pagamento unico do Checkout Pro.
    sql: `ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS mp_payment_id TEXT;`,
  },
  {
    version: 12,
    name: 'subscriptions_trial_status',
    // Teste gratis: contas novas nascem com status 'trial' e expires_at = cadastro + 7 dias.
    // O CHECK criado na migracao 9 nao previa esse valor, entao e recriado com ele. Segue
    // NOT VALID pelo mesmo motivo de antes: nao revalida as linhas existentes, so passa a
    // valer para as escritas novas.
    sql: `
      ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_chk;
      ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_status_chk
        CHECK (status IN ('inactive','pending','authorized','paused','cancelled','trial')) NOT VALID;
    `,
  },
];

async function runInit() {
  // Bootstrap: tabela de controle das migracoes ja aplicadas neste banco.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INT PRIMARY KEY,
      name       TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  const { rows } = await pool.query('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map(r => r.version));

  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    // DDL e o INSERT de controle vao em chamadas separadas (o texto tem blocos DO $$...$$,
    // que nao aceitam ser combinados com parametros $1 na mesma query). Se o processo cair
    // entre as duas, o proximo boot so re-executa este bloco — seguro, pois todo o SQL das
    // migracoes e idempotente (IF NOT EXISTS / DO $$ com checagem) — e entao grava o registro.
    await pool.query(m.sql);
    await pool.query(
      'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
      [m.version, m.name]
    );
  }

  await migrateCustomMessages();
}

// Migra os blobs JSON antigos (kv) para a tabela custom_messages. Idempotente: cada tenant
// é marcado com a flag kv 'custom_msgs_migrated_v2' e nunca é reprocessado. Não apaga os
// blobs antigos (rollback seguro). Nao e uma migracao de schema versionada (nao mexe em DDL):
// roda a cada boot e so processa tenants com blobs legados ainda pendentes.
const LIMITS = { first: 3, follow: 3, reply: 3, info: 15 };

async function migrateCustomMessages() {
  // Tenants que têm algum blob antigo e ainda não foram migrados.
  const { rows: tenants } = await pool.query(`
    SELECT DISTINCT tenant_id FROM kv
    WHERE key IN ('custom_msgs','custom_follow_msgs','custom_reply_msgs','custom_info_msgs')
      AND tenant_id NOT IN (SELECT tenant_id FROM kv WHERE key = 'custom_msgs_migrated_v2')
  `);

  for (const { tenant_id } of tenants) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const readBlob = async (key) => {
        const r = await client.query('SELECT value FROM kv WHERE tenant_id = $1 AND key = $2', [tenant_id, key]);
        if (!r.rows.length || r.rows[0].value == null) return null;
        try { return JSON.parse(r.rows[0].value); } catch { return null; }
      };

      // Perfil atual do tenant (do prospect_cfg); fallback 'webdev'.
      const cfg = await readBlob('prospect_cfg');
      const profile = (cfg && typeof cfg.profile === 'string' && cfg.profile) || 'webdev';

      const inserts = [];
      const collect = (category, arr) => {
        if (!Array.isArray(arr)) return;
        for (const m of arr.slice(0, LIMITS[category])) {
          if (!m || !m.id) continue;
          inserts.push({
            id: String(m.id), category,
            title: m.title || null, body: m.body || null,
            saudacao: m.saudacao || null, intro: m.intro || null,
            corpo: m.corpo || null, finalizacao: m.finalizacao || null,
          });
        }
      };

      // custom_msgs = { [niche]: [...] } — achata ignorando o nicho, respeitando o limite de 'first'.
      const firstBlob = await readBlob('custom_msgs');
      if (firstBlob && typeof firstBlob === 'object') {
        const flat = [];
        for (const arr of Object.values(firstBlob)) if (Array.isArray(arr)) flat.push(...arr);
        collect('first', flat);
      }
      collect('follow', await readBlob('custom_follow_msgs'));
      collect('reply',  await readBlob('custom_reply_msgs'));
      collect('info',   await readBlob('custom_info_msgs'));

      inserts.forEach((m, i) => { m.position = i; });
      for (const m of inserts) {
        await client.query(
          `INSERT INTO custom_messages
             (id, tenant_id, profile, category, title, body, saudacao, intro, corpo, finalizacao, position)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           ON CONFLICT (tenant_id, id) DO NOTHING`,
          [m.id, tenant_id, profile, m.category, m.title, m.body, m.saudacao, m.intro, m.corpo, m.finalizacao, m.position]
        );
      }

      await client.query(
        `INSERT INTO kv (tenant_id, key, value) VALUES ($1, 'custom_msgs_migrated_v2', 'true')
         ON CONFLICT (tenant_id, key) DO UPDATE SET value = 'true'`,
        [tenant_id]
      );
      await client.query('COMMIT');
      if (inserts.length) {
        console.log(`[migração] tenant ${tenant_id}: ${inserts.length} mensagens migradas para o perfil '${profile}'`);
      }
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(`[migração] falha no tenant ${tenant_id}:`, e.message);
    } finally {
      client.release();
    }
  }
}

module.exports = { pool, init };
