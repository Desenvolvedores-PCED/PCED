"""
Validação de arquivos enviados pelo admin.

Nunca confie no nome do arquivo: "relatorio.pdf" pode ser um executável renomeado.
Por isso conferimos três coisas: extensão permitida, tamanho máximo e a "assinatura"
(os primeiros bytes que identificam o formato real). Os arquivos também são salvos
com nome aleatório, para que um nome malicioso não vire caminho ou conflito no disco.
"""

import uuid
from pathlib import PurePath

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import UploadedFile
from django.utils.deconstruct import deconstructible

# Assinaturas conhecidas: formato -> bytes iniciais esperados (None = texto puro)
FILE_SIGNATURES: dict[str, bytes | None] = {
    ".pdf": b"%PDF-",
    ".txt": None,
    ".md": None,
}


def validate_upload(uploaded: UploadedFile, allowed: tuple[str, ...], max_mb: int) -> str:
    """
    Valida um arquivo enviado e devolve sua extensão em minúsculas.

    Args:
        uploaded: arquivo recebido no formulário.
        allowed: extensões aceitas, ex.: (".pdf", ".txt").
        max_mb: tamanho máximo em megabytes.

    Raises:
        ValidationError: extensão não permitida, arquivo grande demais, vazio ou com
            conteúdo que não corresponde à extensão.
    """
    extension = PurePath(uploaded.name or "").suffix.lower()
    if extension not in allowed:
        raise ValidationError(f"Formato não permitido. Envie: {', '.join(allowed)}.")

    if uploaded.size is None or uploaded.size == 0:
        raise ValidationError("O arquivo está vazio.")
    if uploaded.size > max_mb * 1024 * 1024:
        raise ValidationError(f"O arquivo passa do limite de {max_mb} MB.")

    uploaded.seek(0)
    head = uploaded.read(1024)
    uploaded.seek(0)

    signature = FILE_SIGNATURES.get(extension)
    if signature is not None and not head.startswith(signature):
        raise ValidationError("O conteúdo do arquivo não corresponde ao formato informado.")
    if signature is None and b"\x00" in head:
        # Texto puro não tem bytes nulos; binários disfarçados de .txt costumam ter
        raise ValidationError("O arquivo de texto parece ser binário.")
    return extension


@deconstructible
class RandomUploadPath:
    """
    `upload_to` que salva o arquivo com nome aleatório (UUID) dentro de `folder`.

    Mantém só a extensão original. Uso: FileField(upload_to=RandomUploadPath("docs")).
    É uma classe "deconstructible" (e não uma função interna) para que as migrações do
    Django consigam registrá-la.
    """

    def __init__(self, folder: str):
        self.folder = folder

    def __call__(self, instance, filename: str) -> str:
        extension = PurePath(filename).suffix.lower()
        return f"{self.folder}/{uuid.uuid4().hex}{extension}"

    def __eq__(self, other: object) -> bool:
        return isinstance(other, RandomUploadPath) and other.folder == self.folder

    def __hash__(self) -> int:
        return hash(self.folder)
