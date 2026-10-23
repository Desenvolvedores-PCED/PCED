"""
Registro de uso e teto de gastos da IA.

Cada pergunta vira um AssistantUsage com os tokens e o custo estimado. O BudgetGuard
soma esses custos e desliga a IA (modo degradado) quando o teto diário ou mensal é
atingido — assim um pico de acessos nunca gera uma conta inesperada.
"""

from dataclasses import dataclass
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from ..models import AssistantUsage

# Preço por milhão de tokens (entrada, saída) em US$. Valores de referência da Anthropic;
# modelos desconhecidos usam o preço mais alto (estimativa conservadora).
PRICES_PER_MTOK: dict[str, tuple[Decimal, Decimal]] = {
    "claude-opus-5-5": (Decimal("4.00"), Decimal("20.00")),
    "claude-sonnet-5-5": (Decimal("2.00"), Decimal("10.00")),
    "claude-haiku-5-5": (Decimal("0.10"), Decimal("0.50")),
}
DEFAULT_PRICE = PRICES_PER_MTOK["claude-opus-5-5"]


def estimate_cost(model: str, input_tokens: int, output_tokens: int) -> Decimal:
    """Custo estimado de uma resposta, em US$."""
    price_in, price_out = PRICES_PER_MTOK.get(model, DEFAULT_PRICE)
    return (Decimal(input_tokens) * price_in + Decimal(output_tokens) * price_out) / Decimal(1_000_000)


class UsageLedger:
    """Livro-caixa do assistente: grava cada uso e soma os gastos de um período."""

    def record(
        self,
        client_key: str,
        status: str,
        model: str = "",
        reason: str = "",
        input_tokens: int = 0,
        output_tokens: int = 0,
    ) -> AssistantUsage:
        return AssistantUsage.objects.create(
            cliente=client_key,
            status=status,
            modelo=model,
            motivo=reason,
            tokens_entrada=input_tokens,
            tokens_saida=output_tokens,
            custo_usd=estimate_cost(model, input_tokens, output_tokens) if model else Decimal("0"),
        )

    def spent_since(self, since) -> Decimal:
        total = AssistantUsage.objects.filter(criado_em__gte=since).aggregate(t=Sum("custo_usd"))["t"]
        return total or Decimal("0")


@dataclass
class BudgetGuard:
    """
    Teto de gastos da aplicação (0 = sem teto).

    Args:
        ledger: de onde vêm os gastos já feitos.
        daily_usd / monthly_usd: tetos em dólares.
    """

    ledger: UsageLedger
    daily_usd: Decimal
    monthly_usd: Decimal

    @classmethod
    def from_settings(cls, config: dict, ledger: UsageLedger) -> "BudgetGuard":
        return cls(
            ledger=ledger,
            daily_usd=Decimal(str(config["DAILY_BUDGET_USD"])),
            monthly_usd=Decimal(str(config["MONTHLY_BUDGET_USD"])),
        )

    def exceeded(self) -> bool:
        start_of_day = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
        start_of_month = start_of_day.replace(day=1)
        if self.daily_usd > 0 and self.ledger.spent_since(start_of_day) >= self.daily_usd:
            return True
        return self.monthly_usd > 0 and self.ledger.spent_since(start_of_month) >= self.monthly_usd
