"""
Fórum das empresas: publicações (posts) e desafios lançados por empresas e instituições.

Só contas institucionais (empresa ou órgão público) e a equipe do projeto publicam. Tudo o
que chega pelo site nasce "aguardando moderação"; a equipe pode publicar direto pelo admin.
Um desafio tem descrição, forma de envio da resolução, data de entrega e etapas com prazos.
As contas do site confirmam participação e, quando a forma de envio é pela plataforma,
enviam o link da resolução.
"""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator, validate_email
from django.db import models
from django.utils import timezone

from apps.forum.models import Moderation


class Publicacao(models.Model):
    """Publicação do fórum das empresas: um post informativo ou um desafio."""

    class Tipo(models.TextChoices):
        DESAFIO = "desafio", "Desafio"
        POST = "post", "Publicação"

    class FormaEnvio(models.TextChoices):
        PLATAFORMA = "plataforma", "Pela plataforma (link da resolução)"
        EMAIL = "email", "Por e-mail"
        LINK = "link", "Por formulário ou site externo"

    tipo = models.CharField(max_length=10, choices=Tipo.choices, default=Tipo.DESAFIO, db_index=True)
    titulo = models.CharField("título", max_length=160)
    resumo = models.CharField(max_length=300, help_text="Uma ou duas frases, mostradas no painel e na lista")
    descricao = models.TextField("descrição da proposta", max_length=8000)
    organizacao = models.CharField(
        "empresa ou instituição", max_length=200, help_text="Nome mostrado como proponente"
    )
    autor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="publicacoes_empresas",
    )
    # Só para desafios
    forma_envio = models.CharField(
        "forma de envio da resolução", max_length=12, choices=FormaEnvio.choices, blank=True
    )
    contato_envio = models.CharField(
        "e-mail ou endereço de envio",
        max_length=300,
        blank=True,
        help_text="E-mail (envio por e-mail) ou endereço https (formulário ou site externo)",
    )
    instrucoes_envio = models.TextField(
        "instruções de envio", max_length=2000, blank=True, help_text="Formato, arquivos esperados, etc."
    )
    prazo_entrega = models.DateField("data de entrega", null=True, blank=True)

    status = models.CharField(
        max_length=12, choices=Moderation.choices, default=Moderation.PENDENTE, db_index=True
    )
    motivo_moderacao = models.CharField(
        "motivo (se recusado)", max_length=300, blank=True, help_text="Mostrado a quem enviou"
    )
    publicado_em = models.DateTimeField(null=True, blank=True, db_index=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-publicado_em", "-criado_em"]
        verbose_name = "publicação ou desafio"
        verbose_name_plural = "publicações e desafios"

    def __str__(self) -> str:
        return f"[{self.get_tipo_display()}] {self.titulo}"

    def save(self, *args, **kwargs):
        if self.status == Moderation.PUBLICADO and self.publicado_em is None:
            self.publicado_em = timezone.now()
        super().save(*args, **kwargs)

    @property
    def encerrado(self) -> bool:
        """Desafio com a data de entrega já passada (o dia da entrega ainda conta)."""
        return (
            self.tipo == self.Tipo.DESAFIO
            and self.prazo_entrega is not None
            and self.prazo_entrega < timezone.localdate()
        )

    def clean(self) -> None:
        if self.tipo != self.Tipo.DESAFIO:
            return
        errors = {}
        if not self.prazo_entrega:
            errors["prazo_entrega"] = "Informe a data de entrega do desafio."
        if not self.forma_envio:
            errors["forma_envio"] = "Escolha como as resoluções serão enviadas."
        elif self.forma_envio == self.FormaEnvio.EMAIL:
            try:
                validate_email(self.contato_envio)
            except ValidationError:
                errors["contato_envio"] = "Informe um e-mail válido para o envio."
        elif self.forma_envio == self.FormaEnvio.LINK:
            try:
                URLValidator(schemes=["https"])(self.contato_envio)
            except ValidationError:
                errors["contato_envio"] = "Informe um endereço https válido para o envio."
        if errors:
            raise ValidationError(errors)


class Etapa(models.Model):
    """Etapa de um desafio, com o prazo próprio (ex.: inscrição, proposta, apresentação)."""

    desafio = models.ForeignKey(Publicacao, on_delete=models.CASCADE, related_name="etapas")
    titulo = models.CharField("título", max_length=160)
    descricao = models.CharField("descrição", max_length=600, blank=True)
    prazo = models.DateField()
    ordem = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["prazo", "ordem", "pk"]
        verbose_name = "etapa do desafio"
        verbose_name_plural = "etapas do desafio"

    def __str__(self) -> str:
        return f"{self.titulo} ({self.prazo:%d/%m/%Y})"

    @property
    def encerrada(self) -> bool:
        return self.prazo < timezone.localdate()


class Participacao(models.Model):
    """Participação confirmada por uma conta do site, com a resolução (se enviada pela plataforma)."""

    desafio = models.ForeignKey(Publicacao, on_delete=models.CASCADE, related_name="participacoes")
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="participacoes_desafios"
    )
    resolucao_link = models.URLField("link da resolução", max_length=500, blank=True)
    resolucao_texto = models.TextField("comentário da resolução", max_length=2000, blank=True)
    enviada_em = models.DateTimeField("resolução enviada em", null=True, blank=True)
    criado_em = models.DateTimeField("confirmada em", auto_now_add=True)

    class Meta:
        ordering = ["criado_em"]
        constraints = [
            models.UniqueConstraint(fields=["desafio", "usuario"], name="participacao_unica_por_desafio")
        ]
        verbose_name = "participação em desafio"
        verbose_name_plural = "participações em desafios"

    def __str__(self) -> str:
        return f"{self.usuario} em {self.desafio}"
