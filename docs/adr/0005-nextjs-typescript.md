# ADR 0005 — Front-end em Next.js + TypeScript com servidor Node

- **Status:** aceita
- **Data:** 2026-10-23

## Contexto

O front-end era um site estático (Vite, JavaScript puro, três páginas HTML), com uma
infraestrutura de UI própria (`Component`, `ActionRouter` com `data-action`, template `html```
com escape) e CSP rígida no Firebase Hosting. Funcionava, mas o crescimento do screening e
dos simuladores pedia tipos (o contrato da API é grande) e um modelo de componentes mais
robusto que o código próprio de montagem/desmontagem.

Restrições: manter a arquitetura em camadas e as classes de domínio, não afrouxar a
segurança (sem script inline, escape por padrão) e não mudar a API do Django.

## Decisão

- **Next.js (App Router) + TypeScript estrito** (`strict`, `noUncheckedIndexedAccess`).
- **Servidor Node (SSR)**, e não exportação estática: só com renderização por requisição dá
  para emitir a CSP com **nonce novo a cada página** (`proxy.ts`) e manter
  `script-src 'self' 'nonce-…' 'strict-dynamic'`, sem `unsafe-inline`. Por isso o
  *Cache Components*/PPR fica desligado (o shell estático não teria o nonce); o custo de
  renderizar a cada visita é contido pelo cache de dados de 60 s na busca do conteúdo.
- **Server Components** buscam `/api/pced-data/` direto no Django (`BACKEND_URL`, módulo
  `server-only`); componentes de cliente só onde há interação.
- O navegador chama `/api` **na mesma origem**; o Next repassa ao Django (rewrites). Sem CORS.
- **Domínio continua em classes puras** (`src/domain`): `MethodEngine`, `ScreeningModel`,
  `ReportGenerator`, `FieldFilter`, `Telemetry`; o desenho em canvas fica em `src/simulator`.
  A infraestrutura de UI própria (`Component`, `dom.js`, `ActionRouter`, `pages/*`) saiu:
  o React cuida de montar, desmontar e eventos; o antigo `data-action` virou um contexto
  (`PlatformContext`).
- **Sem estilo inline**: a CSP de produção não tem `unsafe-inline` em `style-src`. O
  `next/image` (que escreve `style`) não é usado; valores dinâmicos vão por variáveis CSS
  aplicadas pelo CSSOM (`useCssVars`). O ESLint proíbe a prop `style`,
  `dangerouslySetInnerHTML` e `innerHTML`.
- O markdown do assistente vira uma **árvore de dados** desenhada pelo React (antes era HTML
  escapado montado em string).
- Modais e a gaveta do campo usam o **`<dialog>` nativo** (foco, Escape e página inerte).
- Tema decidido **no servidor** (cookie da escolha + Client Hint `Sec-CH-Prefers-Color-Scheme`),
  sem script de tema no `<head>`.
- Publicação no **Firebase App Hosting** (`frontend/apphosting.yaml`) no lugar do Hosting
  estático.

## Consequências

- O site passa a precisar de um servidor Node em produção (custo e operação maiores que o
  Hosting estático), em troca da CSP com nonce e do conteúdo já no HTML.
- Os endereços mudaram (`/plataforma`, `/simulador`); os antigos redirecionam (308) e os links
  das fontes da IA foram atualizados no back-end (`sources.py`, reindexação).
- O Django recebe as chamadas da API pelo Next: o `TRUSTED_PROXY_COUNT` precisa considerar
  que o Next não acrescenta o próprio salto ao `X-Forwarded-For` (detalhes em `SECURITY.md`).
- `BACKEND_URL` é lido também no build (os rewrites ficam gravados nele).
- Qualidade no CI: ESLint, `tsc --noEmit`, Vitest (domínio, segurança e componentes), build,
  `npm audit` e Playwright (sem violações de CSP).
