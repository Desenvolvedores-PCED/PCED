# Arquitetura do Campo Escola Digital

## Visão geral

```
 Navegador
    │  HTML/CSS/JS estáticos (Firebase Hosting / Vite em desenvolvimento)
    │
    │  /api/... (JSON e streaming SSE)
    ▼
 Django (monólito modular) ──────────────► API da Anthropic (Claude)
    │                                        só pelo adaptador llm/
    ▼
 PostgreSQL (conteúdo, cadastros, base de conhecimento com busca textual)
```

O front-end é estático e conversa com o back-end só pela API. O back-end é **um único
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

## Próximos passos previstos

- **Mapas do QGIS Server**: o front-end ganha uma implementação de mapa (OpenLayers/WMS)
  no lugar do SVG atual, atrás da mesma interface de mapa; o QGIS Server roda como serviço
  separado. Veja [adr/0004-mapas-qgis-server.md](adr/0004-mapas-qgis-server.md).
- **Campos simulados (3D)**: novos simuladores entram como páginas/componentes do front-end;
  se precisarem de dados, ganham um app próprio no back-end.

## Segurança

Resumo das proteções e checklist de publicação em [../SECURITY.md](../SECURITY.md).
