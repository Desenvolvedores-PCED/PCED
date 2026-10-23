"""
Assistente de IA do Campo Escola Digital (RAG: busca na base + resposta do Claude).

Organização do app:
    knowledge/  base de conhecimento: fontes de trechos, indexação e busca (a parte "R")
    llm/        porta para o modelo de linguagem (interface + adaptador da Anthropic)
    services/   regras do chat: validação, limites, orçamento, cache e o fluxo da resposta
    api/        views HTTP (configuração do chat e pergunta em streaming)
"""
