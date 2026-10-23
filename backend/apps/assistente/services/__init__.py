"""
Regras de negócio do assistente, em classes com uma responsabilidade cada.

    request.py   AssistantQuestion: valida e normaliza a pergunta recebida
    limits.py    AssistantRateLimits: limites por visitante (por minuto e por dia)
    usage.py     UsageLedger e BudgetGuard: registro de uso, custo e teto de gastos
    cache.py     AnswerCache: respostas reaproveitadas para perguntas repetidas
    prompts.py   instruções do modelo e montagem das mensagens com as fontes
    events.py    eventos enviados ao navegador (Server-Sent Events)
    assistant.py AssistantService: orquestra tudo (composição dos serviços acima)
"""

from .assistant import AssistantService
from .limits import AssistantRateLimits
from .request import AssistantQuestion

__all__ = ["AssistantQuestion", "AssistantRateLimits", "AssistantService"]
