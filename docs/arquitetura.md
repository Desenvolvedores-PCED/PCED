# Arquitetura do Campo Escola Digital

## Visão geral

```
 Navegador
    │  páginas, /api/... (mesma origem)
    ▼
 Next.js (servidor Node: SSR + CSP com nonce)   atrás do Caddy (AWS Lightsail) / next dev
    │  conteúdo no servidor (fetch com cache de 60 s) e repasse de /api (rewrites)
    ▼
 Django (monólito modular) ──────────────► API da Anthropic (Claude)
    │                                        só pelo adaptador llm/
    ▼
 PostgreSQL (conteúdo, cadastros, base de conhecimento com busca textual)
```

O front-end é um app **Next.js + TypeScript** (detalhes em
[adr/0005-nextjs-typescript.md](adr/0005-nextjs-typescript.md) e `frontend/README.md`): as
páginas são renderizadas no servidor com o conteúdo da API já no HTML, e só as partes
interativas (mapa, screening, chat, modais, simulador) rodam no navegador. Ele conversa com o
back-end só pela API. O back-end é **um único
projeto Django dividido em apps por domínio** (monólito modular): simples de rodar e de
hospedar, mas com fronteiras claras para separar partes no futuro se for preciso.
Os motivos estão em [adr/0001-monolito-modular.md](adr/0001-monolito-modular.md).

## Apps do back-end

| App | Responsabilidade | Depende de |
| --- | ---------------- | ---------- |
| `core` | Segurança e utilidades compartilhadas: limites de uso, IP do visitante, cabeçalhos, CAPTCHA, validação de uploads, erros da API, 2FA | — |
| `conteudo` | Conteúdo editorial (campos, trabalhos, módulos, regulação, screening, equipe, parceiros, demandas, termo) e `GET /api/pced-data/` | `core` |
| `cadastros` | Ações públicas dos visitantes: cadastro RV e interesse em demandas | `core`, `conteudo` |
| `assistente` | Assistente de IA (RAG): base de conhecimento, busca, chamada ao modelo, custos | `core`, `conteudo` |
| `geoagent` | Agente Geológico de screening: modelo de machine learning (numpy + scikit-learn) treinado com os intervalos da planilha, regras Go/No-Go de geologia, análogos e validação; `GET /api/geoagent/`, `POST /api/geoagent/analise/`, `GET /api/geoagent/validacao/<cenário>/` | `core` |

As dependências vão sempre numa direção: `conteudo` não sabe que o assistente existe. O
assistente descobre mudanças de conteúdo ouvindo os sinais do Django (padrão Observer) e
reindexa a base uma vez por transação.

## Camadas dentro de cada app

```
api/views.py      controladores finos: leem a requisição, aplicam proteções, chamam serviços
   │
services          regras de negócio em classes (sem HTTP): testáveis isoladamente
   │
selectors.py      consultas de leitura reutilizáveis (com prefetch para evitar N+1)
presenters.py     montam o JSON de saída (contrato da API)
   │
models.py         persistência: só dados e regras do próprio registro
```

## Padrões usados (e onde)

| Conceito | Onde | Para quê |
| -------- | ---- | -------- |
| Ports & Adapters (inversão de dependência) | `assistente/llm/` (`LLMClient` → `AnthropicLLMClient`, `FakeLLMClient`); `core/security/captcha.py` | Trocar o provedor de IA ou de CAPTCHA sem mexer nas regras; testar sem rede e sem custo |
| Strategy / polimorfismo | `assistente/knowledge/sources.py` (`ChunkSource` e uma subclasse por tipo de conteúdo) | Ensinar novos conteúdos à IA (ex.: mapas do QGIS) criando uma classe, sem alterar o indexador |
| Composição | `assistente/services/assistant.py` (`AssistantService` recebe busca, cache, orçamento, LLM) | Cada peça com uma responsabilidade; o serviço só orquestra |
| Value objects | `AssistantQuestion`, `LLMRequest`, `LLMResult`, `StreamEvent`, `RateLimit`, `Chunk` | Dados validados e imutáveis circulando entre as camadas |
| Observer | `assistente/signals.py` | Reindexar a base quando o conteúdo muda |
| Decorator | `core/http.py` (`api_errors`) | Converter erros esperados em respostas JSON padronizadas |
| Fábrica / composition root | `get_llm_client()`, `get_captcha_verifier()`, `AssistantService.from_settings()` | Um único lugar decide qual implementação usar |
| Configuração por ambiente (12-factor) | `config/settings/{base,dev,test,prod}.py`, `config/env.py` | Segredos e ajustes no ambiente, nunca no código |

## Fluxo de uma pergunta ao assistente

1. `api/views.py`: JSON válido → `AssistantQuestion` → CAPTCHA → limites do visitante.
2. `AssistantService`: cache → busca (`KnowledgeSearch`, PostgreSQL FTS) → teto de gastos →
   `LLMClient.stream()` → eventos SSE (`sources`, `delta`, `done`).
3. Se a IA falhar ou o teto for atingido: modo degradado, com os trechos da base.
4. `UsageLedger` registra tokens e custo estimado (sem texto da pergunta e sem IP).

Decisão sobre a busca: [adr/0002-busca-postgresql-no-rag.md](adr/0002-busca-postgresql-no-rag.md).
Decisão sobre o provedor de IA: [adr/0003-ia-por-porta-e-adaptador.md](adr/0003-ia-por-porta-e-adaptador.md).

## Camadas do front-end

```
app/              rotas: só compõem as seções (componentes de servidor)
   │
components/       React: o que aparece na tela; interativos marcados com "use client"
hooks/            estado de UI reutilizável (tema, scroll spy, media query, variáveis CSS)
   │
services/         clientes da API e estado do navegador (tema, usuário da sessão)
domain/           regras puras em classes, sem React nem DOM (screening, filtro do mapa,
                  telemetria do simulador): testadas isoladamente
lib/              infraestrutura: ApiClient, SSE, markdown → árvore, CSP, env
```

| Conceito | Onde | Para quê |
| -------- | ---- | -------- |
| Interface de mapa (ponto de troca) | `domain/map/MapView.ts` + `components/map/LeafletBasinMap.tsx` (mapa real, OSM/Esri, camadas da ANP; resultados filtrados em GeoJSON por cima) | Trocar ou somar mapas (ex.: OpenLayers/QGIS) sem mexer no painel de busca/filtros e na gaveta |
| Contexto em vez de eventos globais | `components/platform/PlatformContext.tsx` | Qualquer botão abre termo, cadastro ou chat (substitui o antigo `data-action`) |
| Store externo + `useSyncExternalStore` | `services/ThemeStore.ts`, `services/SessionUserStore.ts` | Estado do navegador sem divergência entre servidor e cliente |
| Server Components + `server-only` | `app/*/page.tsx`, `lib/api/server.ts` | Conteúdo no HTML (SEO, sem "carregando") e endereço do Django fora do navegador |

## Próximos passos previstos

- **Mapas do QGIS Server**: o front-end ganha uma implementação de mapa (OpenLayers/WMS)
  no lugar do SVG atual, atrás da mesma interface de mapa; o QGIS Server roda como serviço
  separado. Veja [adr/0004-mapas-qgis-server.md](adr/0004-mapas-qgis-server.md).
- **Campos simulados (3D)**: novos simuladores entram como páginas/componentes do front-end;
  se precisarem de dados, ganham um app próprio no back-end.

## Segurança

Resumo das proteções e checklist de publicação em [../SECURITY.md](../SECURITY.md).
