"""
Regras de negócio das ações públicas dos visitantes.

Os serviços recebem dados já extraídos da requisição (o JSON e o identificador anônimo
do visitante) e não conhecem HTTP — isso facilita testar e reaproveitar em outros
pontos (ex.: um formulário futuro no simulador 3D).
"""

from django.conf import settings
from django.db.models import F
from django.utils import timezone

from apps.conteudo.models import CollaborationDemand
from apps.conteudo.selectors import active_legal_instrument
from apps.core.http import ApiError
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .forms import RVAccessRegistrationForm
from .models import RVAccessRegistration


class RegistrationService:
    """Cadastro unificado da plataforma, com aceite de termo e limite por visitante contra spam."""

    def __init__(self):
        self.limiter = RateLimiter("rv_access", RateLimit.parse(settings.RATE_LIMITS["rv_access"]))

    def register(self, payload: dict, client_key: str) -> RVAccessRegistration:
        """
        Valida e grava um cadastro.

        Raises:
            RateLimitExceeded: o visitante enviou cadastros demais no período.
            ApiError: dados inválidos (com os erros de cada campo).
        """
        self.limiter.hit(client_key)
        form = RVAccessRegistrationForm(payload)
        if not form.is_valid():
            first_error = next(iter(form.errors.values()))[0]
            raise ApiError(first_error, status=400, errors=form.errors)
        registration = form.save(commit=False)
        # Registro do aceite: versão do termo ativo no servidor e data/hora do aceite
        instrument = active_legal_instrument()
        registration.termo_versao = instrument.versao if instrument else ""
        registration.termo_aceito_em = timezone.now()
        registration.save()
        return registration


class DemandInterestService:
    """
    Manifestação de interesse em uma demanda de colaboração.

    Duas proteções evitam inflar o contador: um limite geral por visitante e no máximo
    uma manifestação por visitante, por demanda, por dia.
    """

    def __init__(self):
        self.global_limiter = RateLimiter(
            "demand_interest", RateLimit.parse(settings.RATE_LIMITS["demand_interest"])
        )
        self.same_demand_limit = RateLimit.parse(settings.RATE_LIMITS["demand_interest_same"])

    def register(self, demand_slug: str, client_key: str) -> CollaborationDemand:
        """
        Soma um interessado à demanda e devolve a demanda atualizada.

        Raises:
            ApiError(404): demanda inexistente.
            RateLimitExceeded: limite geral ou interesse repetido na mesma demanda.
        """
        demand = CollaborationDemand.objects.filter(slug=demand_slug).first()
        if demand is None:
            raise ApiError("Demanda não encontrada.", status=404)

        self.global_limiter.hit(client_key)
        RateLimiter(
            f"demand_interest:{demand.slug}",
            self.same_demand_limit,
            message="Você já manifestou interesse nesta demanda hoje.",
        ).hit(client_key)

        # F() faz a soma no banco, sem risco de duas requisições simultâneas se sobrescreverem
        CollaborationDemand.objects.filter(pk=demand.pk).update(interessados=F("interessados") + 1)
        demand.refresh_from_db(fields=["interessados"])
        return demand
