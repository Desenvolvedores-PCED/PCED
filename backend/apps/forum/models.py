"""
Fóruns de discussão da plataforma, com mediação.

Toda publicação nasce "aguardando moderação" e só aparece para os outros depois que um
moderador a aprova no admin. A própria pessoa vê o que enviou enquanto aguarda. O texto é
guardado como texto puro (o site nunca o interpreta como HTML).
"""

from django.conf import settings
from django.db import models


class Moderation(models.TextChoices):
    PENDENTE = "pendente", "Aguardando moderação"
    PUBLICADO = "publicado", "Publicado"
    RECUSADO = "recusado", "Recusado"


class Topic(models.Model):
    """Tópico de discussão aberto por uma conta da plataforma."""

    class Categoria(models.TextChoices):
        DUVIDA = "duvida", "Dúvida técnica"
        DISCUSSAO = "discussao", "Discussão"
        IDEIA = "ideia", "Ideia ou proposta de solução"
        REGULACAO = "regulacao", "Regulação"
        SIMULADORES = "simuladores", "Simuladores e RV"

    titulo = models.CharField(max_length=160)
    corpo = models.TextField(max_length=5000)
    categoria = models.CharField(max_length=20, choices=Categoria.choices, default=Categoria.DISCUSSAO)
    autor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="topicos_forum"
    )
    status = models.CharField(
        max_length=12, choices=Moderation.choices, default=Moderation.PENDENTE, db_index=True
    )
    motivo_moderacao = models.CharField(
        "motivo (se recusado)", max_length=300, blank=True, help_text="Mostrado à autora ou ao autor"
    )
    fixado = models.BooleanField(default=False, help_text="Aparece no topo da lista")
    criado_em = models.DateTimeField(auto_now_add=True, db_index=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-fixado", "-criado_em"]
        verbose_name = "tópico do fórum"
        verbose_name_plural = "tópicos do fórum"

    def __str__(self) -> str:
        return self.titulo


class Reply(models.Model):
    """Resposta a um tópico (também passa pela moderação)."""

    topico = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="respostas")
    corpo = models.TextField(max_length=3000)
    autor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="respostas_forum"
    )
    status = models.CharField(
        max_length=12, choices=Moderation.choices, default=Moderation.PENDENTE, db_index=True
    )
    motivo_moderacao = models.CharField("motivo (se recusada)", max_length=300, blank=True)
    destaque = models.BooleanField(default=False, help_text="Contribuição reconhecida pela mediação")
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["criado_em"]
        verbose_name = "resposta do fórum"
        verbose_name_plural = "respostas do fórum"

    def __str__(self) -> str:
        return f"Resposta a {self.topico}"
