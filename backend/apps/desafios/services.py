"""
Regras do fórum das empresas: painel, listagem, leitura, publicação, participação e envio.

- Publicar: só contas institucionais do site (empresa ou órgão público); tudo passa pela
  moderação. A equipe do projeto publica pelo admin.
- Participar e enviar resolução: contas do site (não a equipe), em desafio publicado e aberto.
- O e-mail de quem participa nunca sai da API; a proponente vê nome, instituição e resolução.
"""

import datetime

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.paginator import Paginator
from django.core.validators import URLValidator
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone

from apps.cadastros.models import RVAccessRegistration
from apps.core.http import ApiError
from apps.core.security.rate_limit import RateLimit, RateLimiter
from apps.core.text import clean_text
from apps.forum.models import Moderation
from apps.forum.services import author_name

from .models import Etapa, Participacao, Publicacao

PAGE_SIZE = 12
PANEL_SIZE = 6
MAX_STAGES = 10


def can_publish(user) -> bool:
    """Conta institucional do site (empresa ou órgão público)."""
    if user is None or not user.is_authenticated or user.is_staff:
        return False
    registration = getattr(user, "cadastro_plataforma", None)
    return registration is not None and (
        registration.tipo_conta == RVAccessRegistration.TipoConta.INSTITUCIONAL
        or registration.categoria in RVAccessRegistration.CATEGORIAS_INSTITUCIONAIS
    )


def _published():
    # Consultas com agregação ignoram o Meta.ordering: a ordem precisa ser explícita
    return (
        Publicacao.objects.filter(status=Moderation.PUBLICADO)
        .annotate(num_participantes=Count("participacoes"))
        .order_by("-publicado_em", "-criado_em")
    )


def summary(pub: Publicacao) -> dict:
    return {
        "id": pub.pk,
        "tipo": pub.tipo,
        "tipoLabel": pub.get_tipo_display(),
        "titulo": pub.titulo,
        "resumo": pub.resumo,
        "organizacao": pub.organizacao,
        "status": pub.status,
        "publicadoEm": pub.publicado_em.isoformat() if pub.publicado_em else None,
        "criadoEm": pub.criado_em.isoformat(),
        "prazoEntrega": pub.prazo_entrega.isoformat() if pub.prazo_entrega else None,
        "encerrado": pub.encerrado,
        "formaEnvio": pub.forma_envio,
        "formaEnvioLabel": pub.get_forma_envio_display() if pub.forma_envio else "",
        "participantes": (
            pub.num_participantes if hasattr(pub, "num_participantes") else pub.participacoes.count()
        ),
    }


def _date(value, label: str) -> datetime.date:
    try:
        return datetime.date.fromisoformat(str(value or ""))
    except ValueError as exc:
        raise ApiError(f"{label}: informe uma data válida (AAAA-MM-DD).") from exc


def _https_url(value, label: str) -> str:
    url = clean_text(value, label, min_len=10, max_len=500, single_line=True)
    try:
        URLValidator(schemes=["https"])(url)
    except ValidationError as exc:
        raise ApiError(f"{label}: informe um endereço https válido.") from exc
    return url


class ChallengeService:
    def __init__(self):
        self.post_limiter = RateLimiter(
            "desafio_post",
            RateLimit.parse(settings.RATE_LIMITS["desafio_post"]),
            message="Você publicou muitas vezes em pouco tempo. Aguarde um pouco para enviar de novo.",
        )
        self.action_limiter = RateLimiter(
            "desafio_participacao",
            RateLimit.parse(settings.RATE_LIMITS["desafio_participacao"]),
            message="Muitas ações em pouco tempo. Aguarde um pouco e tente de novo.",
        )

    # Leitura ---------------------------------------------------------------------------

    def panel(self) -> dict:
        """Painel da página inicial: desafios mais recentes primeiro e os totais."""
        challenges = _published().filter(tipo=Publicacao.Tipo.DESAFIO)
        today = timezone.localdate()
        return {
            "total": challenges.count(),
            "abertos": challenges.filter(prazo_entrega__gte=today).count(),
            "recentes": [summary(c) for c in challenges[:PANEL_SIZE]],
        }

    def list_publications(self, user, tipo: str = "", situacao: str = "", pagina: int = 1) -> dict:
        items = _published()
        if tipo in Publicacao.Tipo.values:
            items = items.filter(tipo=tipo)
        today = timezone.localdate()
        if situacao == "abertos":
            items = items.filter(tipo=Publicacao.Tipo.DESAFIO, prazo_entrega__gte=today)
        elif situacao == "encerrados":
            items = items.filter(tipo=Publicacao.Tipo.DESAFIO, prazo_entrega__lt=today)
        page = Paginator(items, PAGE_SIZE).get_page(pagina)
        result = {
            "publicacoes": [summary(p) for p in page.object_list],
            "pagina": page.number,
            "paginas": page.paginator.num_pages,
            "totalDesafios": _published().filter(tipo=Publicacao.Tipo.DESAFIO).count(),
            "podePublicar": can_publish(user),
            "formasEnvio": [{"id": v, "label": label} for v, label in Publicacao.FormaEnvio.choices],
            "minhas": [],
            "participando": [],
        }
        if user is not None and user.is_authenticated:
            mine = Publicacao.objects.filter(autor=user).exclude(status=Moderation.PUBLICADO)[:20]
            result["minhas"] = [{**summary(p), "motivo": p.motivo_moderacao} for p in mine]
            joined = _published().filter(participacoes__usuario=user).order_by("prazo_entrega")[:20]
            result["participando"] = [summary(p) for p in joined]
        return result

    def get(self, user, pub_id: int) -> dict:
        visible = Q(status=Moderation.PUBLICADO)
        if user is not None and user.is_authenticated:
            visible |= Q(autor=user)
        pub = Publicacao.objects.filter(visible, pk=pub_id).first()
        if pub is None:
            raise ApiError("Publicação não encontrada.", status=404)

        is_author = user is not None and user.is_authenticated and pub.autor_id == user.pk
        mine = None
        if user is not None and user.is_authenticated:
            mine = pub.participacoes.filter(usuario=user).first()
        data = {
            **summary(pub),
            "descricao": pub.descricao,
            "contatoEnvio": pub.contato_envio,
            "instrucoesEnvio": pub.instrucoes_envio,
            "etapas": [
                {
                    "id": e.pk,
                    "titulo": e.titulo,
                    "descricao": e.descricao,
                    "prazo": e.prazo.isoformat(),
                    "encerrada": e.encerrada,
                }
                for e in pub.etapas.all()
            ],
            "ehAutor": is_author,
            "motivo": pub.motivo_moderacao if is_author else "",
            "participando": mine is not None,
            "minhaResolucao": _resolution(mine) if mine and mine.enviada_em else None,
            "listaParticipantes": [],
        }
        if is_author:
            data["listaParticipantes"] = [
                {
                    "nome": author_name(p.usuario),
                    "instituicao": getattr(
                        getattr(p.usuario, "cadastro_plataforma", None), "instituicao", ""
                    ),
                    "confirmadoEm": p.criado_em.isoformat(),
                    "resolucao": _resolution(p) if p.enviada_em else None,
                }
                for p in pub.participacoes.select_related("usuario__cadastro_plataforma")
            ]
        return data

    # Escrita ---------------------------------------------------------------------------

    @transaction.atomic
    def create(self, user, payload: dict, client_key: str) -> Publicacao:
        if not can_publish(user):
            raise ApiError("Só contas de empresas e instituições publicam no fórum das empresas.", status=403)
        tipo = payload.get("tipo")
        if tipo not in Publicacao.Tipo.values:
            raise ApiError("Escolha o tipo da publicação.")
        pub = Publicacao(
            tipo=tipo,
            titulo=clean_text(payload.get("titulo"), "O título", min_len=8, max_len=160, single_line=True),
            resumo=clean_text(payload.get("resumo"), "O resumo", min_len=20, max_len=300, single_line=True),
            descricao=clean_text(payload.get("descricao"), "A descrição", min_len=40, max_len=8000),
            organizacao=user.cadastro_plataforma.instituicao,
            autor=user,
        )
        stages = []
        if tipo == Publicacao.Tipo.DESAFIO:
            stages = self._challenge_fields(pub, payload)
        self.post_limiter.hit(client_key)
        pub.save()
        Etapa.objects.bulk_create([Etapa(desafio=pub, ordem=i, **s) for i, s in enumerate(stages)])
        return pub

    def _challenge_fields(self, pub: Publicacao, payload: dict) -> list[dict]:
        today = timezone.localdate()
        pub.prazo_entrega = _date(payload.get("prazoEntrega"), "Data de entrega")
        if pub.prazo_entrega < today:
            raise ApiError("A data de entrega não pode estar no passado.")
        forma = payload.get("formaEnvio")
        if forma not in Publicacao.FormaEnvio.values:
            raise ApiError("Escolha como as resoluções serão enviadas.")
        pub.forma_envio = forma
        if forma == Publicacao.FormaEnvio.LINK:
            pub.contato_envio = _https_url(payload.get("contatoEnvio"), "Endereço de envio")
        elif forma == Publicacao.FormaEnvio.EMAIL:
            pub.contato_envio = clean_text(
                payload.get("contatoEnvio"), "E-mail de envio", min_len=5, max_len=254, single_line=True
            )
        pub.instrucoes_envio = clean_text(
            payload.get("instrucoesEnvio"), "As instruções de envio", min_len=0, max_len=2000
        )
        try:
            pub.clean()
        except ValidationError as exc:
            raise ApiError(next(iter(exc.message_dict.values()))[0], errors=exc.message_dict) from exc

        raw_stages = payload.get("etapas") or []
        if not isinstance(raw_stages, list) or len(raw_stages) > MAX_STAGES:
            raise ApiError(f"Informe no máximo {MAX_STAGES} etapas.")
        stages = []
        for n, raw in enumerate(raw_stages, start=1):
            if not isinstance(raw, dict):
                raise ApiError("Etapas em formato inválido.")
            prazo = _date(raw.get("prazo"), f"Prazo da etapa {n}")
            if prazo > pub.prazo_entrega:
                raise ApiError(f"O prazo da etapa {n} passa da data de entrega do desafio.")
            stages.append(
                {
                    "titulo": clean_text(
                        raw.get("titulo"), f"O título da etapa {n}", min_len=3, max_len=160, single_line=True
                    ),
                    "descricao": clean_text(
                        raw.get("descricao"), f"A descrição da etapa {n}", min_len=0, max_len=600
                    ),
                    "prazo": prazo,
                }
            )
        return stages

    def _open_challenge(self, pub_id: int) -> Publicacao:
        pub = Publicacao.objects.filter(
            pk=pub_id, status=Moderation.PUBLICADO, tipo=Publicacao.Tipo.DESAFIO
        ).first()
        if pub is None:
            raise ApiError("Desafio não encontrado.", status=404)
        if pub.encerrado:
            raise ApiError("Este desafio já foi encerrado.", status=409)
        return pub

    def join(self, user, pub_id: int, client_key: str) -> Participacao:
        """Confirma a participação (repetir não cria outra)."""
        pub = self._open_challenge(pub_id)
        if pub.autor_id == user.pk:
            raise ApiError("Quem propõe o desafio não participa dele.", status=409)
        self.action_limiter.hit(client_key)
        participation, _ = Participacao.objects.get_or_create(desafio=pub, usuario=user)
        return participation

    def submit(self, user, pub_id: int, payload: dict, client_key: str) -> Participacao:
        """Envia (ou substitui) a resolução, quando a forma de envio é pela plataforma."""
        pub = self._open_challenge(pub_id)
        if pub.forma_envio != Publicacao.FormaEnvio.PLATAFORMA:
            raise ApiError("Este desafio recebe as resoluções pelo meio indicado nas instruções.", status=409)
        participation = pub.participacoes.filter(usuario=user).first()
        if participation is None:
            raise ApiError("Confirme a participação antes de enviar a resolução.", status=409)
        participation.resolucao_link = _https_url(payload.get("link"), "Link da resolução")
        participation.resolucao_texto = clean_text(
            payload.get("comentario"), "O comentário", min_len=0, max_len=2000
        )
        self.action_limiter.hit(client_key)
        participation.enviada_em = timezone.now()
        participation.save(update_fields=["resolucao_link", "resolucao_texto", "enviada_em"])
        return participation


def _resolution(p: Participacao) -> dict:
    return {
        "link": p.resolucao_link,
        "comentario": p.resolucao_texto,
        "enviadaEm": p.enviada_em.isoformat() if p.enviada_em else None,
    }
