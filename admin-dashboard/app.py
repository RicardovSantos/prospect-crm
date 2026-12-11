"""
Prospect CRM — Painel de Administração de Inscritos.

Dashboard separado para acompanhar e gerenciar os assinantes do app de prospecção.
Conecta no MESMO Postgres do app (tabelas tenants / users / subscriptions).

Rodar localmente (dev):
    pip install -r requirements.txt
    cp .env.example .env   # e preencha DATABASE_URL, ADMIN_PASSWORD, SECRET_KEY
    COOKIE_INSECURE=1 python app.py
    # abre em http://localhost:5001

Produção: ver Dockerfile (gunicorn).
"""
import os
import sys
import time
import hmac
import secrets
from collections import defaultdict
from datetime import datetime, timezone, timedelta
from functools import wraps

import psycopg2
import psycopg2.extras
from flask import (
    Flask, request, session, redirect, url_for,
    render_template, jsonify, abort,
)
from werkzeug.middleware.proxy_fix import ProxyFix

try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass

DATABASE_URL = os.environ.get("DATABASE_URL", "")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
SECRET_KEY = os.environ.get("SECRET_KEY", "")

# Sem segredo forte o painel nao sobe: um SECRET_KEY aleatorio por processo quebraria
# a sessao entre workers do gunicorn, e uma senha curta facilita forca bruta.
if len(SECRET_KEY) < 32 or len(ADMIN_PASSWORD) < 12:
    sys.exit("FATAL: SECRET_KEY precisa de 32+ caracteres e ADMIN_PASSWORD de 12+")

app = Flask(__name__)
app.secret_key = SECRET_KEY

# Atras do proxy reverso, que termina o HTTPS: sem isso o Flask nao veria
# X-Forwarded-Proto e o cookie Secure nunca seria enviado de volta pelo navegador.
# x_for=1 so e correto com exatamente 1 proxy confiavel na frente (usado no rate limit de login).
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    # Cookie Secure por padrao (producao e HTTPS). Mesma env COOKIE_INSECURE do app principal
    # (server.js) para desligar em teste local por HTTP.
    SESSION_COOKIE_SECURE=not bool(os.environ.get("COOKIE_INSECURE")),
)


# Status aceitos no PATCH (os mesmos que o app principal reconhece).
ALLOWED_STATUS = {"authorized", "inactive", "trial", "pending", "cancelled", "paused"}
# Tenant do modo legado (senha unica): nao pode ser editado nem excluido por aqui.
PROTECTED_TENANTS = {"owner"}

# Limite de tentativas de login por IP (em memoria, por processo: protege contra
# forca bruta simples; com varios workers o limite efetivo e multiplicado).
LOGIN_MAX_FAILS = 5
LOGIN_WINDOW_S = 15 * 60
_login_fails = defaultdict(list)


def _too_many_fails(ip):
    now = time.time()
    _login_fails[ip] = [t for t in _login_fails[ip] if now - t < LOGIN_WINDOW_S]
    return len(_login_fails[ip]) >= LOGIN_MAX_FAILS


@app.after_request
def security_headers(resp):
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["Content-Security-Policy"] = (
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
        "frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    )
    return resp


# ---------------------------------------------------------------- banco
def get_conn():
    """Conexão nova por request. sslmode pode vir embutido na DATABASE_URL."""
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL nao configurada (.env)")
    return psycopg2.connect(DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)


def query(sql, params=None, fetch=True):
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or [])
            rows = cur.fetchall() if fetch else None
        conn.commit()
        return rows
    finally:
        conn.close()


# ---------------------------------------------------------------- auth
def login_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        if not session.get("admin"):
            if request.path.startswith("/api/"):
                return jsonify({"error": "nao autenticado"}), 401
            return redirect(url_for("login"))
        return fn(*a, **kw)
    return wrapper


def check_csrf():
    """Confere o token CSRF nas rotas que alteram dados."""
    token = request.headers.get("X-CSRF-Token", "")
    good = session.get("csrf", "")
    return good and hmac.compare_digest(token, good)


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        ip = request.remote_addr or "?"
        if _too_many_fails(ip):
            return render_template("login.html", erro="Muitas tentativas. Tente mais tarde."), 429
        if request.is_json:
            pw = (request.get_json(silent=True) or {}).get("password")
        else:
            pw = request.form.get("password")
        pw = pw if isinstance(pw, str) else ""
        if hmac.compare_digest(pw.encode(), ADMIN_PASSWORD.encode()):
            _login_fails.pop(ip, None)
            session.clear()
            session["admin"] = True
            session["csrf"] = secrets.token_hex(16)
            return redirect(url_for("dashboard"))
        _login_fails[ip].append(time.time())
        return render_template("login.html", erro="Senha incorreta."), 401
    if session.get("admin"):
        return redirect(url_for("dashboard"))
    return render_template("login.html", erro=None)


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


# Health check (Docker HEALTHCHECK / monitoramento): confirma que o processo
# esta no ar E que consegue falar com o banco — mesmo padrao do app principal (server.js).
@app.route("/healthz")
def healthz():
    try:
        query("SELECT 1")
        return jsonify({"ok": True})
    except Exception:
        return jsonify({"ok": False}), 503


# ---------------------------------------------------------------- páginas
@app.route("/")
def index():
    return redirect(url_for("dashboard") if session.get("admin") else url_for("login"))


@app.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html", csrf=session.get("csrf", ""))


@app.route("/usuarios")
@login_required
def usuarios():
    return render_template("usuarios.html", csrf=session.get("csrf", ""))


# ---------------------------------------------------------------- helpers de dados
def _is_active(status, expires_at):
    # 'trial' = teste gratis de 7 dias (server.js): conta com acesso liberado, ainda sem
    # pagamento. Conta como ativa aqui pelo mesmo criterio que o app usa para deixar entrar.
    if status not in ("authorized", "trial"):
        return False
    if expires_at is None:
        return True
    return expires_at > datetime.now(timezone.utc)


def _row_to_sub(r):
    exp = r["expires_at"]
    return {
        "tenant_id": r["tenant_id"],
        "user_id": r["user_id"],
        "nome": r["nome"] or "",
        "email": r["email"] or "",
        "plano": r["plano"] or "",
        "status_raw": r["status"] or "inactive",
        "ativo": _is_active(r["status"], exp),
        "expires_at": exp.isoformat() if exp else None,
        "created_at": r["created_at"].isoformat() if r["created_at"] else None,
    }


SELECT_BASE = """
    SELECT u.id AS user_id, u.email, u.created_at,
           t.id AS tenant_id, t.nome,
           s.status, s.plano, s.expires_at
      FROM users u
      JOIN tenants t ON t.id = u.tenant_id
      LEFT JOIN subscriptions s ON s.tenant_id = t.id
"""


# ---------------------------------------------------------------- API
@app.route("/api/metrics")
@login_required
def api_metrics():
    rows = query(SELECT_BASE)
    subs = [_row_to_sub(r) for r in rows]
    now = datetime.now(timezone.utc)
    soon = now + timedelta(days=7)
    ativos = [s for s in subs if s["ativo"]]
    vencendo = [
        s for s in ativos
        if s["expires_at"] and now < datetime.fromisoformat(s["expires_at"]) <= soon
    ]
    return jsonify({
        "total": len(subs),
        "ativos": len(ativos),
        "inativos": len(subs) - len(ativos),
        "vencendo_7d": len(vencendo),
    })


@app.route("/api/subscribers")
@login_required
def api_subscribers():
    q = (request.args.get("q") or "").strip().lower()
    status = (request.args.get("status") or "").strip()  # '', 'ativo', 'inativo'
    rows = query(SELECT_BASE + " ORDER BY u.created_at DESC")
    subs = [_row_to_sub(r) for r in rows]
    if q:
        subs = [s for s in subs if q in s["email"].lower() or q in s["nome"].lower()]
    if status == "ativo":
        subs = [s for s in subs if s["ativo"]]
    elif status == "inativo":
        subs = [s for s in subs if not s["ativo"]]
    return jsonify(subs)


@app.route("/api/subscribers/<tenant_id>", methods=["PATCH"])
@login_required
def api_update(tenant_id):
    if not check_csrf():
        return jsonify({"error": "csrf invalido"}), 403
    data = request.get_json(silent=True) or {}
    if tenant_id in PROTECTED_TENANTS:
        return jsonify({"error": "tenant protegido"}), 403
    if data.get("status") is not None and data["status"] not in ALLOWED_STATUS:
        return jsonify({"error": "status invalido"}), 400

    # tenant precisa existir
    existing = query("SELECT id FROM tenants WHERE id = %s", [tenant_id])
    if not existing:
        return jsonify({"error": "inscrito nao encontrado"}), 404

    conn = get_conn()
    try:
        with conn.cursor() as cur:
            # nome (tenants.nome)
            if "nome" in data:
                cur.execute("UPDATE tenants SET nome = %s WHERE id = %s",
                            [data["nome"] or None, tenant_id])
            # email (users.email) — respeita índice único case-insensitive
            if "email" in data:
                email = (data["email"] or "").strip().lower()
                if email:
                    cur.execute(
                        "SELECT 1 FROM users WHERE lower(email) = lower(%s) AND tenant_id <> %s",
                        [email, tenant_id],
                    )
                    if cur.fetchone():
                        conn.rollback()
                        return jsonify({"error": "e-mail ja usado por outro inscrito"}), 409
                    cur.execute("UPDATE users SET email = %s WHERE tenant_id = %s",
                                [email, tenant_id])
            # status + expires_at (subscriptions) — upsert (cria a linha se nao existir)
            set_status = data.get("status")  # 'authorized' | 'inactive' | ...
            has_exp = "expires_at" in data
            if set_status is not None or has_exp:
                exp_val = None
                if has_exp and data["expires_at"]:
                    exp_val = datetime.fromisoformat(data["expires_at"].replace("Z", "+00:00"))
                cur.execute("SELECT tenant_id FROM subscriptions WHERE tenant_id = %s", [tenant_id])
                if cur.fetchone():
                    sets, params = [], []
                    if set_status is not None:
                        sets.append("status = %s"); params.append(set_status)
                    if has_exp:
                        sets.append("expires_at = %s"); params.append(exp_val)
                    sets.append("updated_at = now()")
                    params.append(tenant_id)
                    cur.execute(f"UPDATE subscriptions SET {', '.join(sets)} WHERE tenant_id = %s", params)
                else:
                    cur.execute(
                        "INSERT INTO subscriptions (tenant_id, status, expires_at, updated_at) "
                        "VALUES (%s, %s, %s, now())",
                        [tenant_id, set_status or "inactive", exp_val],
                    )
        conn.commit()
    except psycopg2.Error as e:
        conn.rollback()
        app.logger.error("falha ao salvar: %s", e)
        return jsonify({"error": "falha ao salvar"}), 500
    finally:
        conn.close()
    return jsonify({"ok": True})


@app.route("/api/subscribers/<tenant_id>", methods=["DELETE"])
@login_required
def api_delete(tenant_id):
    if not check_csrf():
        return jsonify({"error": "csrf invalido"}), 403
    if tenant_id in PROTECTED_TENANTS:
        return jsonify({"error": "tenant protegido"}), 403
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            # remove todo o dado do tenant, na ordem que respeita as FKs.
            # leads -> cascata em lead_events (FK ON DELETE CASCADE).
            for tbl in ("leads", "kv", "assets", "custom_messages", "subscriptions", "users"):
                cur.execute(f"DELETE FROM {tbl} WHERE tenant_id = %s", [tenant_id])
            cur.execute("DELETE FROM tenants WHERE id = %s", [tenant_id])
        conn.commit()
    except psycopg2.Error as e:
        conn.rollback()
        app.logger.error("falha ao excluir: %s", e)
        return jsonify({"error": "falha ao excluir"}), 500
    finally:
        conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    # threaded=True: o servidor de desenvolvimento atende requisicoes em paralelo (o navegador
    # abre varias conexoes ao carregar css/js/fontes + chamadas de API ao mesmo tempo).
    app.run(host="0.0.0.0", port=port, threaded=True, debug=bool(os.environ.get("FLASK_DEBUG")))
