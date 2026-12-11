<p align="center"><img src="docs/images/banner.svg" alt="prospect-crm" width="100%"></p>

# prospect-crm

CRM de prospecção para autônomos e pequenas empresas, multiempresa (multi-tenant): o usuário busca negócios do nicho, organiza o funil, agenda follow-ups, usa mensagens prontas, gera contratos em PDF e acompanha tudo em um só lugar. Há também um painel administrativo separado para acompanhar os assinantes.

> **Projeto de portfólio.** Este é um código de demonstração, sem dados reais e sem nenhum serviço no ar. Veja os [limites conhecidos](SECURITY.md) antes de usar em qualquer ambiente real.

![Fluxo do produto](docs/images/fluxo-produto.svg)

## Problema e solução

| Dor | O que o projeto faz |
|---|---|
| Lead se perde porque ninguém lembra de voltar | Follow-up com data, estágios de funil (kanban) e histórico por lead |
| Escrever a mesma mensagem dezenas de vezes | Roteiros por área de atuação, edição própria e variações por IA (spintax) |
| Achar prospects leva tempo | Busca no Google Places usando a chave do próprio usuário |
| Fechar negócio exige papelada | Contratos e propostas em PDF gerados no navegador |
| Vender como SaaS exige conta, trial e cobrança | Cadastro, teste de 7 dias, checkout Mercado Pago e painel admin |

## Arquitetura

```
navegador (HTML + JS puro) ──► Express (server.js) ──► PostgreSQL
                                   │  auth.js: sessão HMAC
                                   │  db.js:   migrações numeradas
                                   └► Mercado Pago (checkout + webhook HMAC)
                                   └► Google (login OAuth, Places) / OpenAI (spintax)

painel admin (Flask + gunicorn) ──► mesmo PostgreSQL (tenants, users, subscriptions)
```

- **Backend:** `server.js` (rotas), `db.js` (schema e migrações idempotentes), `auth.js` (tokens de sessão).
- **Frontend:** `public/` com scripts clássicos (`app`, `leads`, `mensagens`, `raspagem`, `contratos`, `profiles`) e CSS próprio, sem framework e sem etapa de build.
- **Painel admin:** `admin-dashboard/` (Flask), serviço separado.

### Decisões técnicas

- **Isolamento por chave primária composta** `(tenant_id, id)`: um vazamento de filtro vira erro de integridade, não leitura de outro cliente.
- **Sem dependências pesadas no navegador:** só html2canvas e jsPDF, versionadas em `public/vendor/` (CSP sem CDN).
- **Migrações idempotentes e numeradas** no boot, sem ferramenta externa.
- **Teste grátis como estado de assinatura** (`status='trial'` + `expires_at`): o mesmo middleware decide acesso para trial e pago (402 quando vence).
- **Falhar cedo:** o servidor não sobe com segredo fraco ou token de pagamento sem segredo de webhook.

## Rodar localmente

Requisitos: Node 20+ e um PostgreSQL acessível.

```bash
cp .env.example .env        # preencha DATABASE_URL, APP_PASSWORD (12+), SESSION_SECRET (32+)
npm install
COOKIE_INSECURE=1 npm start # http://localhost:3000 (cookie sem Secure só para dev)
```

As variáveis estão documentadas em [`.env.example`](.env.example). Para o painel admin: [`admin-dashboard/README.md`](admin-dashboard/README.md). Há `Dockerfile` para os dois serviços.

## Testes

```bash
export DATABASE_URL=postgres://usuario:senha@localhost:5432/prospect
export APP_PASSWORD=uma-senha-de-teste-12 SESSION_SECRET=um-segredo-de-teste-com-32-caracteres-ou-mais COOKIE_INSECURE=1
export MP_ACCESS_TOKEN=TEST_TOKEN MP_WEBHOOK_SECRET=segredo-webhook-teste
npm test
```

A suíte (59 testes, `node --test` + supertest) cobre autenticação, isolamento entre contas, trial e assinatura, webhook, contratos, mensagens customizadas, rotas públicas e uma checagem de vínculo de eventos no frontend. O CI roda tudo contra PostgreSQL 16, mais `npm audit` e varredura de segredos (gitleaks).

## Estrutura

```
server.js  db.js  auth.js        backend
public/                          frontend (HTML, JS, CSS, vendor/)
admin-dashboard/                 painel administrativo (Flask)
test/                            testes automatizados
```

## Licenças de terceiros

html2canvas (MIT), jsPDF (MIT) e as fontes Inter e Sora (SIL OFL) acompanham o repositório em `public/vendor/` e `public/css/fonts/`.

## Licença

[MIT](LICENSE).
