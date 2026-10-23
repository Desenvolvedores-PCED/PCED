# ADR 0003 — Modelo de linguagem atrás de uma porta (Ports & Adapters)

- **Status:** aceita
- **Data:** 2026-10-22

## Contexto

O assistente usa o Claude (Anthropic) pela API. A conta pode mudar (da conta pessoal para a
da instituição), o modelo pode mudar por custo, e os testes não podem gastar créditos nem
depender de rede.

## Decisão

O serviço do assistente conversa só com a interface `LLMClient` (`apps/assistente/llm/base.py`).
O `AnthropicLLMClient` é o único código que conhece o SDK; ele traduz erros do provedor em
`LLMUnavailable` com um motivo (sem chave, créditos esgotados, limite da API...). Os testes
usam o `FakeLLMClient`. A escolha da implementação fica em `get_llm_client()`.

## Consequências

- Trocar de conta é trocar a variável `ANTHROPIC_API_KEY`; trocar de provedor é escrever
  outro adaptador.
- Falhas do provedor nunca derrubam o chat: viram o modo degradado (trechos da base).
- Recursos específicos do provedor (fallback do servidor, esforço) ficam confinados ao adaptador.
