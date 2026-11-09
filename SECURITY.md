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
| IP falsificado no `X-Forwarded-For` | Só confia no cabeçalho escrito pelos proxies configurados (`TRUSTED_PROXY_COUNT`; veja "IP do visitante atrás do Next" abaixo) | `apps/core/security/client.py` |
| Dados pessoais (LGPD) | IP nunca é gravado (só HMAC com a chave secreta); cadastros só visíveis no admin | `apps/core/security/client.py` |
| Entrada maliciosa | Só JSON com tamanho máximo; validação de tamanhos, listas fechadas, caracteres de controle e fórmulas de planilha | `apps/core/http.py`, `apps/cadastros/forms.py` |
| Arquivo malicioso no upload | Extensão permitida, tamanho máximo, assinatura real do arquivo, limite de páginas/caracteres, nome aleatório no disco | `apps/core/security/uploads.py`, `apps/assistente/knowledge/text.py` |
| Prompt injection pelos documentos | Fontes tratadas como dados no prompt e impedidas de fechar as tags `<fonte>` | `apps/assistente/services/prompts.py` |
| Segredos no código | Chaves só em variáveis de ambiente (`.env` fora do Git); produção recusa subir sem `DJANGO_SECRET_KEY` | `config/env.py`, `settings/prod.py` |

### Front-end (Next.js) e hospedagem

| Ameaça | Proteção | Onde |
| ------ | -------- | ---- |
| XSS por script injetado | CSP com **nonce novo a cada requisição** e `strict-dynamic`: só rodam os scripts do próprio Next e os que eles carregarem; sem `unsafe-inline` nem `unsafe-eval` em produção | `frontend/proxy.ts`, `frontend/src/lib/security/csp.ts` |
| XSS por dados da API ou da IA | O React escapa todo texto; `dangerouslySetInnerHTML`, a prop `style` e `innerHTML` são proibidos pelo ESLint; o markdown da IA vira elementos React; links só `http(s)` ou relativos (`safeUrl`); cores da API validadas (`safeCssColor`) | `frontend/eslint.config.mjs`, `frontend/src/lib/` |
| Estilo injetado | `style-src` sem `unsafe-inline` em produção: nada de `style="..."`; valores dinâmicos por variáveis CSS via CSSOM | `frontend/src/hooks/useCssVars.ts` |
| Clickjacking, sniffing, vazamento de referer | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, HSTS (produção) | `frontend/next.config.ts` |
| Exposição do endereço interno da API | `BACKEND_URL` só no servidor (módulo `server-only`); o navegador chama `/api` na mesma origem e o Next repassa; nenhuma variável `NEXT_PUBLIC_` | `frontend/src/lib/api/server.ts`, `frontend/next.config.ts` |
| Dependência externa de fontes | Fontes servidas pelo próprio site (`next/font`); a CSP não libera o Google Fonts | `frontend/src/lib/fonts.ts` |
| Relatório do screening | Montado com template que escapa todo valor (`html```), aberto em janela própria | `frontend/src/domain/screening/ReportGenerator.ts` |

#### IP do visitante atrás do Next

As chamadas a `/api` chegam ao Django **pelo servidor Next** (rewrites). O Next mantém o
`X-Forwarded-For` que receber e só o cria (com o IP de quem conectou) quando o cabeçalho
não existe; ele **não acrescenta** o próprio salto. Consequências para `TRUSTED_PROXY_COUNT`
(o Django lê o N-ésimo endereço contando do fim):

- **Next atrás do Caddy** (`docker-compose.prod.yml`): use `1` (já é o valor do compose). O
  Caddy descarta o `X-Forwarded-For` enviado pelo visitante e grava só o IP real.
- **Next atrás de outro balanceador que acrescenta o IP do visitante**: conte só os proxies na frente do Next que acrescentam endereços. Confira o
  formato do cabeçalho do provedor (há balanceadores que acrescentam também o próprio IP:
  aí o valor é 2).
- **Next exposto direto à internet**: use `0`. Qualquer valor maior deixaria o visitante
  escolher o próprio "IP" e escapar dos limites de uso; com `0`, todos aparecem com o IP do
  servidor Next (limites ficam globais, mas não burláveis).

Os limites de uso (cadastro RV, interesse, assistente) e o bloqueio do admin dependem disso.

### Infraestrutura e processo

- PostgreSQL do Docker só aceita conexões do próprio computador (`127.0.0.1`).
- CI no GitHub (`.github/workflows/ci.yml`): testes, Ruff (inclui regras de segurança),
  `check --deploy` com as configurações de produção, `pip-audit`; no front-end ESLint,
  `tsc`, Vitest, build e `npm audit`; ponta a ponta com Playwright (sem violações de CSP).
- Dependabot abre pull requests semanais com atualizações de dependências.

## Checklist antes de publicar

- [ ] `DJANGO_SECRET_KEY` nova e exclusiva do servidor; `POSTGRES_PASSWORD` forte
- [ ] `ADMIN_URL` diferente de `admin/`
- [ ] 2FA configurado para cada usuário do admin (`python manage.py configurar_2fa <usuario>`)
- [ ] `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` definidos
- [ ] `TRUSTED_PROXY_COUNT` conferido com o formato real do `X-Forwarded-For` (seção "IP do visitante atrás do Next")
- [ ] `DOMAIN` definido no `.env` do servidor (o compose deriva `SITE_URL`, hosts e origens)
- [ ] `python manage.py createcachetable` executado
- [ ] `python manage.py check --deploy` sem avisos
- [ ] Limite de gasto mensal e alertas configurados no Console da Anthropic
