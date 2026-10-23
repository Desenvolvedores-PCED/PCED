# Segurança

## Como reportar uma vulnerabilidade

Encontrou uma falha de segurança no Campo Escola Digital? **Não abra uma issue pública.**
Use o recurso **"Report a vulnerability"** da aba **Security** do repositório no GitHub
(relato privado) ou escreva para a equipe do Grupo de Pesquisa Petro-Energia.

Inclua, se puder: o que encontrou, como reproduzir, o impacto esperado e a versão/commit.
Respondemos o recebimento em até 5 dias úteis e combinamos o prazo da correção antes de
qualquer divulgação.

## Medidas adotadas

### Back-end (Django)

| Ameaça | Proteção | Onde |
| ------ | -------- | ---- |
| Invasão do painel por senha vazada ou fraca | 2FA obrigatório (app autenticador TOTP + códigos de recuperação), senha mínima de 12 caracteres | `apps/core/apps.py`, `configurar_2fa` |
| Força bruta no login | Bloqueio por usuário+IP após 5 erros, por 1 hora (django-axes) | `config/settings/base.py` |
| Robôs procurando `/admin/` | Endereço do admin configurável (`ADMIN_URL`) | `config/urls.py` |
| Sequestro de sessão | Cookies `HttpOnly`, `SameSite`, `Secure` em produção; sessão expira em 8 h | `settings/base.py`, `settings/prod.py` |
| Tráfego interceptado | HTTPS obrigatório e HSTS (1 ano, subdomínios, preload) | `settings/prod.py` |
| XSS, clickjacking, sniffing | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP | `apps/core/security/middleware.py` |
| Spam e manipulação de contadores | Limites de uso por visitante em todas as rotas POST públicas; interesse em demanda 1x por dia | `apps/core/security/rate_limit.py` |
| Abuso da IA (custo) | Limites por minuto/dia, teto de gasto diário/mensal, CAPTCHA (Turnstile), cache | `apps/assistente/services/` |
| IP falsificado no `X-Forwarded-For` | Só confia no cabeçalho escrito pelos proxies configurados (`TRUSTED_PROXY_COUNT`) | `apps/core/security/client.py` |
| Dados pessoais (LGPD) | IP nunca é gravado (só HMAC com a chave secreta); cadastros só visíveis no admin | `apps/core/security/client.py` |
| Entrada maliciosa | Só JSON com tamanho máximo; validação de tamanhos, listas fechadas, caracteres de controle e fórmulas de planilha | `apps/core/http.py`, `apps/cadastros/forms.py` |
| Arquivo malicioso no upload | Extensão permitida, tamanho máximo, assinatura real do arquivo, limite de páginas/caracteres, nome aleatório no disco | `apps/core/security/uploads.py`, `apps/assistente/knowledge/text.py` |
| Prompt injection pelos documentos | Fontes tratadas como dados no prompt e impedidas de fechar as tags `<fonte>` | `apps/assistente/services/prompts.py` |
| Segredos no código | Chaves só em variáveis de ambiente (`.env` fora do Git); produção recusa subir sem `DJANGO_SECRET_KEY` | `config/env.py`, `settings/prod.py` |

### Front-end e hospedagem

- Cabeçalhos de segurança no Firebase Hosting (`firebase.json`): CSP sem scripts inline,
  HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Dados vindos da API são escapados antes de entrar no HTML.

### Infraestrutura e processo

- PostgreSQL do Docker só aceita conexões do próprio computador (`127.0.0.1`).
- CI no GitHub (`.github/workflows/ci.yml`): testes, Ruff (inclui regras de segurança),
  `check --deploy` com as configurações de produção, `pip-audit` e `npm audit`.
- Dependabot abre pull requests semanais com atualizações de dependências.

## Checklist antes de publicar

- [ ] `DJANGO_SECRET_KEY` nova e exclusiva do servidor; `POSTGRES_PASSWORD` forte
- [ ] `ADMIN_URL` diferente de `admin/`
- [ ] 2FA configurado para cada usuário do admin (`python manage.py configurar_2fa <usuario>`)
- [ ] `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` definidos
- [ ] `TRUSTED_PROXY_COUNT` igual ao número de proxies na frente do Django
- [ ] `python manage.py createcachetable` executado
- [ ] `python manage.py check --deploy` sem avisos
- [ ] Limite de gasto mensal e alertas configurados no Console da Anthropic
