# Front-end — Campo Escola Digital

Site em **Next.js (App Router) + TypeScript estrito**, com servidor Node (SSR). Três páginas:

| Rota          | Página                                                                 |
| ------------- | ---------------------------------------------------------------------- |
| `/`           | Grupo de pesquisa (landing)                                            |
| `/plataforma` | Mapa SIG, portais RV, módulos, regulação, screening e assistente de IA |
| `/simulador`  | Gêmeos digitais em RV (`?campo=quiambina` ou `?campo=mamoeiro`)        |

Os endereços antigos (`/index.html`, `/pced.html`, `/rv.html`) redirecionam para as rotas novas.

## Comandos

```bash
npm install
npm run dev          # http://localhost:3000 (precisa do Django em 127.0.0.1:8000)
npm run lint         # ESLint (regras do Next + segurança do projeto)
npm run typecheck    # tsc --noEmit
npm test             # Vitest + Testing Library
npm run build && npm start
npm run e2e          # Playwright (sobe um build próprio na porta 3100)
```

Variáveis em `.env.example` (`BACKEND_URL`, `SITE_URL`). Nada sensível vai para o navegador.

## Estrutura

```
app/                 rotas (só composição): layout, páginas, 404, erro, robots, sitemap
proxy.ts             nonce + Content-Security-Policy a cada requisição
next.config.ts       rewrites /api (e /admin no dev) → Django, redirects, cabeçalhos
src/domain/          regras puras em classes, sem React: screening (MethodEngine,
                     ScreeningModel, ReportGenerator), mapa (MapView, camadas da ANP, busca com filtros e estado na URL),
                     simulador (Telemetry, curva dinamométrica), conteúdo
src/simulator/       desenho em canvas do simulador (Scene, BeamPumpModel, ...)
src/lib/             infraestrutura: ApiClient, SseParser, markdown seguro, CSP, env
src/services/        AssistantService, RegistrationService, ThemeStore, SessionUserStore
src/components/      React: layout, landing, map, platform, screening, modals,
                     assistant, simulator
src/hooks/           useTheme, useScrollSpy, useMediaQuery, useCssVars, useSessionUser
styles/              CSS global (sem estilo inline: a CSP bloqueia)
tests/               Vitest (domínio, lib, segurança e componentes)
e2e/                 Playwright
```

## Segurança

- CSP com **nonce por requisição** e `strict-dynamic` (`proxy.ts`, `src/lib/security/csp.ts`):
  nenhum script inline e nenhum estilo inline em produção.
- O React escapa todo texto; `dangerouslySetInnerHTML`, a prop `style` e `innerHTML` são
  proibidos pelo ESLint. O markdown da IA vira elementos React; links só por `safeUrl`.
- Valores dinâmicos de estilo (cores, alturas) vão por variáveis CSS via CSSOM (`useCssVars`).
- O endereço do Django (`BACKEND_URL`) fica só no servidor (`src/lib/api/server.ts` com
  `server-only`); o navegador chama `/api` na mesma origem.
- Modais com `<dialog>` nativo (foco preso, Escape, resto da página inerte).

Mais detalhes em `../SECURITY.md` e `../docs/adr/0005-nextjs-typescript.md`.
