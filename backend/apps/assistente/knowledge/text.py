"""
Tratamento de texto da base: divisão em partes e extração de texto de arquivos.

A extração tem limites (páginas e caracteres) para que um PDF enorme ou malicioso
("bomba" de páginas) não trave o servidor nem encha o banco.
"""

import io
import logging
import re

from django.conf import settings
from django.core.exceptions import ValidationError

logger = logging.getLogger(__name__)

DOCUMENT_CHUNK_CHARS = 1500
DOCUMENT_CHUNK_OVERLAP = 200


def split_text(
    text: str, size: int = DOCUMENT_CHUNK_CHARS, overlap: int = DOCUMENT_CHUNK_OVERLAP
) -> list[str]:
    """
    Divide um texto longo em partes de até `size` caracteres.

    Prefere quebrar em fim de parágrafo ou de frase, e repete `overlap` caracteres entre
    partes vizinhas para que uma informação na fronteira não se perca na busca.
    """
    text = re.sub(r"[ \t]+", " ", text or "").strip()
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) <= size:
        return [text] if text else []

    parts = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            window = text[start:end]
            cut = max(window.rfind("\n\n"), window.rfind(". "))
            if cut > size * 0.5:  # só aceita o corte "bonito" se a parte não ficar curta demais
                end = start + cut + 1
        parts.append(text[start:end].strip())
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return [p for p in parts if p]


def extract_document_text(uploaded_file, extension: str) -> str:
    """
    Extrai o texto de um PDF, TXT ou MD enviado no admin.

    Args:
        uploaded_file: arquivo já validado por `validate_upload`.
        extension: extensão em minúsculas devolvida pela validação (".pdf", ".txt"...).

    Raises:
        ValidationError: PDF ilegível, com páginas demais ou texto grande demais.
    """
    uploaded_file.seek(0)
    data = uploaded_file.read()

    text = _extract_pdf(data) if extension == ".pdf" else _decode_text(data)

    if len(text) > settings.DOCUMENT_MAX_CHARS:
        raise ValidationError(
            f"O texto extraído passa do limite de {settings.DOCUMENT_MAX_CHARS:,} caracteres.".replace(
                ",", "."
            )
        )
    return text


def _extract_pdf(data: bytes) -> str:
    """Texto de todas as páginas de um PDF, respeitando o limite de páginas."""
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
        if len(reader.pages) > settings.DOCUMENT_MAX_PAGES:
            raise ValidationError(f"O PDF passa do limite de {settings.DOCUMENT_MAX_PAGES} páginas.")
        pages = [(page.extract_text() or "").strip() for page in reader.pages]
    except ValidationError:
        raise
    except Exception as exc:  # noqa: BLE001
        # O arquivo vem de fora: um PDF malformado pode quebrar o leitor de muitas formas
        # (referência circular, fluxo truncado, tabela inválida...). Qualquer falha vira
        # mensagem para quem enviou, nunca um erro 500 no admin.
        logger.warning("PDF ilegível recusado no upload: %s: %s", type(exc).__name__, exc)
        raise ValidationError("Não foi possível ler o PDF (arquivo corrompido ou protegido).") from exc
    return "\n\n".join(pages).strip()


def _decode_text(data: bytes) -> str:
    """Decodifica um arquivo de texto (UTF-8, com recuo para Latin-1 de arquivos antigos)."""
    for encoding in ("utf-8", "latin-1"):
        try:
            return data.decode(encoding).strip()
        except UnicodeDecodeError:
            continue
    return ""
