# Painel de administração de inscritos

Dashboard Flask separado que lê o **mesmo PostgreSQL** do app principal (tabelas `tenants`, `users`, `subscriptions`) para acompanhar e gerenciar inscritos: métricas, busca, edição, ativar/pausar e excluir.

## Rodar localmente

```bash
cd admin-dashboard
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env     # preencha DATABASE_URL, ADMIN_PASSWORD (12+) e SECRET_KEY (32+)
COOKIE_INSECURE=1 python app.py   # http://localhost:5001
```

O painel **recusa subir** sem `SECRET_KEY` de 32+ e `ADMIN_PASSWORD` de 12+ caracteres. As tabelas são criadas pelo app principal, então suba-o primeiro contra o mesmo banco.

Em produção use o `Dockerfile` (gunicorn, usuário não-root, HTTPS terminado em um proxy reverso; o cookie é `Secure` por padrão).

## Segurança

Limite de tentativas de login por IP (em memória, por processo), CSRF nas escritas, cabeçalhos de segurança, lista fechada de status e o tenant do modo legado (`owner`) protegido contra edição e exclusão. Veja [`../SECURITY.md`](../SECURITY.md).

## Como um inscrito é classificado

Um inscrito é um tenant com um usuário (e-mail). **Ativo** = `status` em (`authorized`, `trial`) **e** vencimento no futuro (ou sem vencimento).
