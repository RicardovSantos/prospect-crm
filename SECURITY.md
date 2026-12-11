# Segurança

Este repositório é um **projeto de portfólio** (código aberto para leitura). Não é o serviço em produção do autor, não contém dados reais e todos os valores de exemplo (`.env.example`, testes, CI) são descartáveis.

## Reportar um problema

Use o **Private vulnerability reporting** do GitHub (aba *Security* → *Report a vulnerability*). Se encontrar algum dado pessoal que passou despercebido, reporte pelo mesmo caminho.

## O que o código faz

- **Isolamento entre contas:** todas as tabelas de dados têm `tenant_id` na chave primária e as consultas filtram por ele (coberto por `test/tenant-isolation.test.js`).
- **Senhas:** `scrypt` nativo do Node, com sal por usuário, comparação em tempo constante; senha limitada a 128 caracteres para não virar vetor de DoS.
- **Sessão:** cookie `HttpOnly`, `SameSite`, `Secure` por padrão, assinado com HMAC; `session_version` permite revogar sessões.
- **Segredos obrigatórios e fortes:** o servidor recusa subir com `SESSION_SECRET` < 32 ou `APP_PASSWORD` < 12 caracteres; o painel admin faz o mesmo com `SECRET_KEY` e `ADMIN_PASSWORD`.
- **Webhook do Mercado Pago:** assinatura validada por HMAC; o processo não sobe se houver token sem segredo de webhook.
- **Cabeçalhos:** `helmet` com CSP restrita a `'self'` (as bibliotecas html2canvas e jsPDF ficam em `public/vendor/`, sem CDN).
- **Limites de taxa** nas rotas de login, cadastro, checkout e IA.
- **Entradas:** validação de e-mail, tamanho de senha e formato das chaves do armazenamento chave-valor; erros internos não devolvem a mensagem do banco ao cliente.
- **Painel admin (Flask):** limite de tentativas de login por IP, token CSRF nas escritas, cabeçalhos de segurança, lista fechada de status, tenant do modo legado protegido.

## Limites conhecidos (não resolvidos de propósito ou por escopo)

1. A chave do Google Places que o usuário informa fica **em texto puro** no banco (por conta). Em produção real, use criptografia em repouso (KMS ou coluna cifrada).
2. Não há token CSRF no app principal: a defesa é `SameSite` + corpo JSON. Painel admin usa token.
3. O webhook do Mercado Pago valida a assinatura, mas **não tem janela de tolerância de tempo** (replay do mesmo evento é possível; o efeito é idempotente na assinatura, mas isso não foi testado contra um provedor real).
4. Os limitadores de taxa são **em memória, por processo**: com várias réplicas o limite efetivo é multiplicado.
5. O modo legado de dono único (`APP_PASSWORD`) existe por compatibilidade e é um segundo caminho de login.
6. O frontend é JavaScript puro com escopo global compartilhado; não passou por revisão de XSS além dos testes automatizados e do uso de escape nos templates.
7. As páginas de termos e privacidade são **modelos**, sem valor jurídico.
8. Pagamentos foram testados só com respostas simuladas, nunca contra o Mercado Pago real. Não há análise de LGPD nem teste de carga.
9. Testado apenas com PostgreSQL 16.
