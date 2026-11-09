"""
Regras dos fóruns: listar, ler e publicar (sempre passando pela moderação).

Só contas do site (não a equipe) publicam. O nome mostrado é o do cadastro; o e-mail nunca
sai da API. Textos passam pelas mesmas defesas dos cadastros (caracteres de controle e
fórmulas de planilha) e têm limite de tamanho.
"""

import re

from django.conf import settings
from django.core.paginator import Paginator
from django.db.models import Count, Q

from apps.core.http import ApiError
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .models import Moderation, Reply, Topic

PAGE_SIZE = 20
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_FORMULA_PREFIXES = ("=", "+", "-", "@")


def _text(value, label: str, *, min_len: int, max_len: int, single_line: bool = False) -> str:
    text = str(value or "")
    if _CONTROL.search(text):
        raise ApiError(f"{label} contém caracteres inválidos.")
    text = (
        " ".join(text.split())
        if single_line
        else "\n".join(line.rstrip() for line in text.strip().splitlines())
    )
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) < min_len:
        raise ApiError(f"{label} precisa ter pelo menos {min_len} caracteres.")
    if len(text) > max_len:
        raise ApiError(f"{label} pode ter no máximo {max_len} caracteres.")
    if text.startswith(_FORMULA_PREFIXES):
        raise ApiError(f"{label} não pode começar com {text[0]}.")
    return text


def author_name(user) -> str:
    registration = getattr(user, "cadastro_plataforma", None)
    return (registration.nome if registration else user.get_full_name()) or "Participante"


def _visible(user) -> Q:
    """Publicados para todos; os próprios envios (em qualquer status) para quem os fez."""
    query = Q(status=Moderation.PUBLICADO)
    if user is not None and user.is_authenticated:
        query |= Q(autor=user)
    return query


def topic_summary(topic: Topic) -> dict:
    return {
        "id": topic.pk,
        "titulo": topic.titulo,
        "categoria": topic.categoria,
        "categoriaLabel": topic.get_categoria_display(),
        "autor": author_name(topic.autor),
        "criadoEm": topic.criado_em.isoformat(),
        "status": topic.status,
        "fixado": topic.fixado,
        "respostas": getattr(topic, "respostas_publicadas", 0),
        "trecho": topic.corpo[:180],
    }


class ForumService:
    def __init__(self):
        self.limiter = RateLimiter(
            "forum_post",
            RateLimit.parse(settings.RATE_LIMITS["forum_post"]),
            message="Você publicou muitas vezes em pouco tempo. Aguarde um pouco para enviar de novo.",
        )

    def list_topics(self, user, categoria: str = "", pagina: int = 1) -> dict:
        topics = (
            Topic.objects.filter(status=Moderation.PUBLICADO)
            .select_related("autor__cadastro_plataforma")
            .annotate(
                respostas_publicadas=Count("respostas", filter=Q(respostas__status=Moderation.PUBLICADO))
            )
        )
        if categoria in Topic.Categoria.values:
            topics = topics.filter(categoria=categoria)
        page = Paginator(topics, PAGE_SIZE).get_page(pagina)
        result = {
            "topicos": [topic_summary(t) for t in page.object_list],
            "pagina": page.number,
            "paginas": page.paginator.num_pages,
            "categorias": [{"id": value, "label": label} for value, label in Topic.Categoria.choices],
            "meus": [],
        }
        if user is not None and user.is_authenticated:
            mine = Topic.objects.filter(autor=user).exclude(status=Moderation.PUBLICADO)[:20]
            result["meus"] = [{**topic_summary(t), "motivo": t.motivo_moderacao} for t in mine]
        return result

    def get_topic(self, user, topic_id: int) -> dict:
        topic = (
            Topic.objects.filter(_visible(user), pk=topic_id)
            .select_related("autor__cadastro_plataforma")
            .first()
        )
        if topic is None:
            raise ApiError("Tópico não encontrado.", status=404)
        replies = topic.respostas.filter(_visible(user)).select_related("autor__cadastro_plataforma")
        return {
            **topic_summary(topic),
            "corpo": topic.corpo,
            "motivo": topic.motivo_moderacao if user and topic.autor_id == user.pk else "",
            "listaRespostas": [
                {
                    "id": reply.pk,
                    "autor": author_name(reply.autor),
                    "corpo": reply.corpo,
                    "criadoEm": reply.criado_em.isoformat(),
                    "status": reply.status,
                    "destaque": reply.destaque,
                    "minha": user is not None and reply.autor_id == user.pk,
                }
                for reply in replies
            ],
        }

    def create_topic(self, user, payload: dict, client_key: str) -> Topic:
        titulo = _text(payload.get("titulo"), "O título", min_len=8, max_len=160, single_line=True)
        corpo = _text(payload.get("corpo"), "O texto", min_len=20, max_len=5000)
        categoria = payload.get("categoria")
        if categoria not in Topic.Categoria.values:
            raise ApiError("Escolha uma categoria.")
        self.limiter.hit(client_key)
        return Topic.objects.create(titulo=titulo, corpo=corpo, categoria=categoria, autor=user)

    def create_reply(self, user, topic_id: int, payload: dict, client_key: str) -> Reply:
        topic = Topic.objects.filter(pk=topic_id, status=Moderation.PUBLICADO).first()
        if topic is None:
            raise ApiError("Tópico não encontrado ou ainda não publicado.", status=404)
        corpo = _text(payload.get("corpo"), "A resposta", min_len=5, max_len=3000)
        self.limiter.hit(client_key)
        return Reply.objects.create(topico=topic, corpo=corpo, autor=user)
