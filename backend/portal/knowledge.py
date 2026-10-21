"""
Base de conhecimento do assistente de IA (a parte "R" do RAG).

O conteúdo do site (campos, trabalhos acadêmicos, módulos, regulação...) e os
documentos enviados pelo admin viram trechos (KnowledgeChunk) com um índice de
busca textual em português (configuração pt_unaccent, criada na migração 0002).
A busca roda no PostgreSQL, sem custo de API.
"""

import contextlib
import io
import re
import threading

from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector
from django.db import transaction

from .models import (
    AssistantCachedAnswer,
    CollaborationDemand,
    Field,
    KnowledgeChunk,
    KnowledgeDocument,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)

SEARCH_CONFIG = "pt_unaccent"
DOCUMENT_CHUNK_CHARS = 1500
DOCUMENT_CHUNK_OVERLAP = 200

ANP_LABELS = {
    "producaoOleoBblDia": ("Produção de óleo", "bbl/dia"),
    "producaoGasMilM3Dia": ("Produção de gás", "mil m³/dia"),
    "pocosAtivos": ("Poços ativos", ""),
    "pocosInjetores": ("Poços injetores", ""),
    "bswMedio": ("BSW médio", "%"),
    "grauApi": ("Grau API", "°"),
    "rgoMedio": ("RGO médio", "m³/m³"),
    "profundidadeMediaM": ("Profundidade média", "m"),
    "volumeAcumuladoMmbo": ("Volume acumulado", "MMbbl"),
}

TIPO_LABELS = dict(Field.Tipo.choices)


# ---------------------------------------------------------------------------
# Montagem dos trechos
# ---------------------------------------------------------------------------

def _lines(*parts):
    return "\n".join(p for p in parts if p)


def _field_chunks(field):
    url = "pced.html#mapa-bacia"
    base = f"field:{field.slug}"
    chunks = [{
        "source_type": "campo",
        "source_key": f"{base}:resumo",
        "title": f"{field.nome} — visão geral",
        "url": url,
        "content": _lines(
            f"{field.nome} é um campo de {TIPO_LABELS.get(field.tipo, field.tipo)} da Bacia do Recôncavo.",
            f"Operador: {field.operador}.",
            f"Município: {field.municipio}.",
            f"Situação: {field.status}.",
            f"Formações produtoras: {field.formacoes}.",
            f"Método de elevação: {field.metodo_nome} ({field.metodo_elevacao}).",
            f"Ambiente em realidade virtual disponível: {field.rv_tipo}." if field.rv_disponivel else "",
        ),
    }]

    anp = field.anp_data or {}
    if anp:
        linhas = []
        for key, (label, unidade) in ANP_LABELS.items():
            if key in anp:
                linhas.append(f"{label}: {anp[key]} {unidade}".strip() + ".")
        historico = anp.get("historicoProducao12m")
        if historico:
            linhas.append("Histórico de produção dos últimos 12 meses: " + ", ".join(str(v) for v in historico) + ".")
        chunks.append({
            "source_type": "campo",
            "source_key": f"{base}:anp",
            "title": f"{field.nome} — dados de produção (BI da ANP)",
            "url": url,
            "content": _lines(f"Dados do painel BI da ANP para o {field.nome}:", *linhas),
        })

    log = field.logistica or {}
    if log:
        instituicoes = ", ".join(log.get("pesquisaInstituicoes", []))
        chunks.append({
            "source_type": "campo",
            "source_key": f"{base}:logistica",
            "title": f"{field.nome} — logística e operação",
            "url": url,
            "content": _lines(
                f"Escoamento: {log.get('escoamento', '')}",
                f"Instalações: {log.get('instalacoes', '')}",
                f"Equipe local: {log.get('equipeLocal', '')}",
                f"Instituições de pesquisa envolvidas: {instituicoes}" if instituicoes else "",
            ),
        })

    midia = field.midia or {}
    entrevista = midia.get("entrevistaExpert") or {}
    depoimento = midia.get("depoimentoTrabalhador") or {}
    noticias = midia.get("noticias") or []
    if entrevista or depoimento or noticias:
        chunks.append({
            "source_type": "campo",
            "source_key": f"{base}:midia",
            "title": f"{field.nome} — entrevistas e notícias",
            "url": url,
            "content": _lines(
                f"Entrevista com {entrevista.get('entrevistado')} ({entrevista.get('cargo')}) "
                f"sobre {entrevista.get('tema')}: {entrevista.get('trechoTranscricao')}" if entrevista else "",
                f"Depoimento de {depoimento.get('autor')} ({depoimento.get('tempoAtuacao')}): "
                f"{depoimento.get('depoimento')}" if depoimento else "",
                *[f"Notícia ({n.get('fonte')}, {n.get('data')}): {n.get('manchete')}" for n in noticias],
            ),
        })

    for paper in field.academic_papers.all():
        chunks.append({
            "source_type": "trabalho",
            "source_key": f"paper:{paper.pk}",
            "title": paper.titulo,
            "url": paper.link if paper.link and paper.link != "#" else url,
            "content": _lines(
                f"{paper.tipo} sobre o {field.nome}.",
                f"Autoria: {paper.autor} ({paper.ano}). Instituição: {paper.instituicao}.",
                f"Resumo: {paper.resumo}",
            ),
        })
    return chunks


def _content_chunks():
    chunks = []
    for field in Field.objects.prefetch_related("academic_papers"):
        chunks.extend(_field_chunks(field))

    for mod in ThematicModule.objects.all():
        chunks.append({
            "source_type": "modulo",
            "source_key": f"module:{mod.slug}",
            "title": f"Módulo de formação: {mod.titulo}",
            "url": "pced.html#modulos",
            "content": _lines(mod.resumo, "Tópicos: " + "; ".join(mod.topicos) if mod.topicos else ""),
        })

    for rito in RegulatoryMilestone.objects.all():
        chunks.append({
            "source_type": "regulacao",
            "source_key": f"milestone:{rito.pk}",
            "title": f"Regulação ANP — {rito.fase}: {rito.titulo}",
            "url": "pced.html#regulacao",
            "content": _lines(
                rito.descricao,
                f"Órgão responsável: {rito.orgao}. Prazo médio: {rito.prazo_medio}.",
                "Entregáveis: " + "; ".join(rito.entregaveis) if rito.entregaveis else "",
            ),
        })

    for tech in ScreeningTechnology.objects.all():
        criterios = ", ".join(f"{k}: {v}" for k, v in (tech.criterios_base or {}).items())
        chunks.append({
            "source_type": "screening",
            "source_key": f"technology:{tech.slug}",
            "title": f"Novos usos do subsolo — {tech.nome}",
            "url": "pced.html#screening",
            "content": _lines(
                tech.descricao,
                f"Categoria: {tech.tag}. Potencial na Bacia do Recôncavo: {tech.potencial_bacia}.",
                f"Notas de referência do screening (0 a 100): {criterios}." if criterios else "",
                "Lacunas de dados: " + "; ".join(tech.data_gaps) if tech.data_gaps else "",
            ),
        })

    for demanda in CollaborationDemand.objects.prefetch_related("respostas"):
        respostas = "; ".join(f"{r.de}: {r.proposta}" for r in demanda.respostas.all())
        chunks.append({
            "source_type": "demanda",
            "source_key": f"demand:{demanda.slug}",
            "title": f"Demanda de colaboração: {demanda.titulo}",
            "url": "",
            "content": _lines(
                demanda.descricao,
                f"Publicada por: {demanda.autor}. Categoria: {demanda.categoria}. Situação: {demanda.status}.",
                f"Propostas recebidas: {respostas}" if respostas else "",
            ),
        })

    for membro in ResearchMember.objects.all():
        chunks.append({
            "source_type": "equipe",
            "source_key": f"member:{membro.slug}",
            "title": f"Equipe — {membro.nome}",
            "url": "index.html#equipe",
            "content": _lines(
                f"{membro.nome}, {membro.cargo}. {membro.instituicao}.",
                f"Área: {membro.area}.",
                membro.bio,
            ),
        })

    parceiros = list(Sponsor.objects.all())
    if parceiros:
        chunks.append({
            "source_type": "parceiros",
            "source_key": "sponsors",
            "title": "Patrocinadores e instituições parceiras",
            "url": "index.html#parceiros",
            "content": "\n".join(f"{s.nome}: {s.descricao} ({s.tag})." for s in parceiros),
        })

    termo = LegalInstrument.objects.filter(ativo=True).prefetch_related("artigos").first()
    if termo:
        for artigo in termo.artigos.all():
            chunks.append({
                "source_type": "termo",
                "source_key": f"legal:{artigo.pk}",
                "title": f"Termo jurídico — {artigo.num}",
                "url": "pced.html",
                "content": artigo.texto,
            })
    return chunks


def split_text(text, size=DOCUMENT_CHUNK_CHARS, overlap=DOCUMENT_CHUNK_OVERLAP):
    """Divide um texto longo em partes, preferindo quebrar em parágrafos e frases."""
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
            if cut > size * 0.5:
                end = start + cut + 1
        parts.append(text[start:end].strip())
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return [p for p in parts if p]


def _document_chunks():
    chunks = []
    for doc in KnowledgeDocument.objects.filter(ativo=True).exclude(texto=""):
        partes = split_text(doc.texto)
        for i, parte in enumerate(partes, start=1):
            sufixo = f" (parte {i} de {len(partes)})" if len(partes) > 1 else ""
            chunks.append({
                "source_type": "documento",
                "source_key": f"document:{doc.pk}:{i}",
                "title": f"{doc.titulo}{sufixo}",
                "url": doc.link,
                "content": _lines(doc.descricao, parte),
            })
    return chunks


def build_chunks():
    return _content_chunks() + _document_chunks()


# ---------------------------------------------------------------------------
# Indexação
# ---------------------------------------------------------------------------

_state = threading.local()


@contextlib.contextmanager
def suspend_indexing():
    """Evita reindexar a cada save durante cargas em massa (ex.: seed_pced)."""
    _state.suspended = getattr(_state, "suspended", 0) + 1
    try:
        yield
    finally:
        _state.suspended -= 1


def indexing_suspended():
    return getattr(_state, "suspended", 0) > 0


@transaction.atomic
def rebuild_knowledge_base():
    """Recria todos os trechos e o índice de busca. Retorna quantos trechos foram gerados."""
    chunks = build_chunks()
    KnowledgeChunk.objects.all().delete()
    KnowledgeChunk.objects.bulk_create(KnowledgeChunk(**c) for c in chunks)
    KnowledgeChunk.objects.update(
        search_vector=SearchVector("title", weight="A", config=SEARCH_CONFIG)
        + SearchVector("content", weight="B", config=SEARCH_CONFIG)
    )
    # O conteúdo mudou: respostas antigas podem estar desatualizadas
    AssistantCachedAnswer.objects.all().delete()
    return len(chunks)


def extract_document_text(uploaded_file):
    """Extrai o texto de um PDF, TXT ou MD enviado no admin."""
    name = uploaded_file.name.lower()
    uploaded_file.seek(0)
    data = uploaded_file.read()
    if name.endswith(".pdf"):
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return "\n\n".join((page.extract_text() or "").strip() for page in reader.pages).strip()
    for encoding in ("utf-8", "latin-1"):
        try:
            return data.decode(encoding).strip()
        except UnicodeDecodeError:
            continue
    return ""


# ---------------------------------------------------------------------------
# Busca
# ---------------------------------------------------------------------------

TERM_RE = re.compile(r"[\wÀ-ÿ]{2,}", re.UNICODE)


def search(question, limit=6):
    """
    Trechos mais relevantes para a pergunta.

    Cada termo vira uma consulta, combinadas com OU (uma pergunta em linguagem
    natural raramente contém todas as palavras de um trecho). A pontuação soma
    a relevância de cada termo, então ganham os trechos que casam mais termos
    diferentes; termos no título valem mais (peso A).
    """
    terms = list(dict.fromkeys(t.lower() for t in TERM_RE.findall(question or "")))[:20]
    if not terms:
        return []

    queries = [SearchQuery(term, config=SEARCH_CONFIG, search_type="plain") for term in terms]
    any_term = queries[0]
    for q in queries[1:]:
        any_term |= q

    rank = SearchRank("search_vector", queries[0])
    for q in queries[1:]:
        rank = rank + SearchRank("search_vector", q)

    return list(
        KnowledgeChunk.objects.filter(search_vector=any_term)
        .annotate(rank=rank)
        .order_by("-rank", "pk")[:limit]
    )


def has_knowledge():
    return KnowledgeChunk.objects.exists()

