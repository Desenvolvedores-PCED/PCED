"""
Fontes de trechos da base de conhecimento (padrão Strategy).

Cada tipo de conteúdo sabe transformar seus registros em trechos de texto. Todas as
fontes seguem a mesma interface (`ChunkSource.chunks()`), então o indexador só percorre
a lista `DEFAULT_SOURCES` sem conhecer nenhum modelo. Para a IA passar a conhecer um
novo tipo de conteúdo (ex.: os mapas do QGIS), basta criar uma subclasse e incluí-la
na lista — nada mais muda (princípio aberto/fechado).
"""

from abc import ABC, abstractmethod
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass

from apps.conteudo.models import (
    Field,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)
from apps.conteudo.selectors import active_legal_instrument, demands_with_responses, fields_with_papers

from ..models import KnowledgeDocument
from .text import split_text


@dataclass(frozen=True)
class Chunk:
    """Um trecho pronto para indexar (vira um KnowledgeChunk)."""

    source_type: str  # categoria exibida nas fontes do chat (campo, trabalho, módulo...)
    source_key: str  # identificador único e estável do trecho
    title: str
    content: str
    url: str = ""  # onde o visitante encontra esse conteúdo no site

    def as_model_kwargs(self) -> dict:
        return asdict(self)


def join_lines(*parts: str) -> str:
    """Junta as linhas não vazias (campos opcionais em branco simplesmente somem)."""
    return "\n".join(p for p in parts if p)


class ChunkSource(ABC):
    """Interface de uma fonte: gera os trechos de um tipo de conteúdo."""

    @abstractmethod
    def chunks(self) -> Iterable[Chunk]:
        """Trechos atuais desta fonte (lidos do banco a cada indexação)."""


class FieldSource(ChunkSource):
    """Campos de petróleo: visão geral, dados da ANP, logística, mídia e trabalhos acadêmicos."""

    URL = "/plataforma#mapa-bacia"

    # Chave no JSON da ANP -> (rótulo, unidade)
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

    def chunks(self) -> Iterator[Chunk]:
        for field in fields_with_papers():
            yield self._overview(field)
            yield from filter(None, (self._anp(field), self._logistics(field), self._media(field)))
            yield from self._papers(field)

    def _overview(self, field: Field) -> Chunk:
        return Chunk(
            source_type="campo",
            source_key=f"field:{field.slug}:resumo",
            title=f"{field.nome} — visão geral",
            url=self.URL,
            content=join_lines(
                f"{field.nome} é um campo de {field.get_tipo_display()} da Bacia do Recôncavo.",
                f"Operador: {field.operador}.",
                f"Município: {field.municipio}.",
                f"Situação: {field.status}.",
                f"Formações produtoras: {field.formacoes}.",
                f"Método de elevação: {field.metodo_nome} ({field.metodo_elevacao}).",
                f"Ambiente em realidade virtual disponível: {field.rv_tipo}." if field.rv_disponivel else "",
            ),
        )

    def _anp(self, field: Field) -> Chunk | None:
        anp = field.anp_data or {}
        if not anp:
            return None
        lines = [
            f"{label}: {anp[key]} {unit}".strip() + "."
            for key, (label, unit) in self.ANP_LABELS.items()
            if key in anp
        ]
        history = anp.get("historicoProducao12m")
        if history:
            lines.append("Histórico de produção dos últimos 12 meses: " + ", ".join(map(str, history)) + ".")
        return Chunk(
            source_type="campo",
            source_key=f"field:{field.slug}:anp",
            title=f"{field.nome} — dados de produção (BI da ANP)",
            url=self.URL,
            content=join_lines(f"Dados do painel BI da ANP para o {field.nome}:", *lines),
        )

    def _logistics(self, field: Field) -> Chunk | None:
        log = field.logistica or {}
        if not log:
            return None
        institutions = ", ".join(log.get("pesquisaInstituicoes", []))
        return Chunk(
            source_type="campo",
            source_key=f"field:{field.slug}:logistica",
            title=f"{field.nome} — logística e operação",
            url=self.URL,
            content=join_lines(
                f"Escoamento: {log.get('escoamento', '')}",
                f"Instalações: {log.get('instalacoes', '')}",
                f"Equipe local: {log.get('equipeLocal', '')}",
                f"Instituições de pesquisa envolvidas: {institutions}" if institutions else "",
            ),
        )

    def _media(self, field: Field) -> Chunk | None:
        media = field.midia or {}
        interview = media.get("entrevistaExpert") or {}
        testimony = media.get("depoimentoTrabalhador") or {}
        news = media.get("noticias") or []
        if not (interview or testimony or news):
            return None
        return Chunk(
            source_type="campo",
            source_key=f"field:{field.slug}:midia",
            title=f"{field.nome} — entrevistas e notícias",
            url=self.URL,
            content=join_lines(
                f"Entrevista com {interview.get('entrevistado')} ({interview.get('cargo')}) "
                f"sobre {interview.get('tema')}: {interview.get('trechoTranscricao')}"
                if interview
                else "",
                f"Depoimento de {testimony.get('autor')} ({testimony.get('tempoAtuacao')}): "
                f"{testimony.get('depoimento')}"
                if testimony
                else "",
                *[f"Notícia ({n.get('fonte')}, {n.get('data')}): {n.get('manchete')}" for n in news],
            ),
        )

    def _papers(self, field: Field) -> Iterator[Chunk]:
        for paper in field.academic_papers.all():
            yield Chunk(
                source_type="trabalho",
                source_key=f"paper:{paper.pk}",
                title=paper.titulo,
                url=paper.link if paper.link and paper.link != "#" else self.URL,
                content=join_lines(
                    f"{paper.tipo} sobre o {field.nome}.",
                    f"Autoria: {paper.autor} ({paper.ano}). Instituição: {paper.instituicao}.",
                    f"Resumo: {paper.resumo}",
                ),
            )


class ModuleSource(ChunkSource):
    """Módulos de formação."""

    def chunks(self) -> Iterator[Chunk]:
        for module in ThematicModule.objects.all():
            yield Chunk(
                source_type="modulo",
                source_key=f"module:{module.slug}",
                title=f"Módulo de formação: {module.titulo}",
                url="/plataforma#modulos",
                content=join_lines(
                    module.resumo, "Tópicos: " + "; ".join(module.topicos) if module.topicos else ""
                ),
            )


class RegulationSource(ChunkSource):
    """Etapas da regulação da ANP."""

    def chunks(self) -> Iterator[Chunk]:
        for milestone in RegulatoryMilestone.objects.all():
            yield Chunk(
                source_type="regulacao",
                source_key=f"milestone:{milestone.pk}",
                title=f"Regulação ANP — {milestone.fase}: {milestone.titulo}",
                url="/plataforma#regulacao",
                content=join_lines(
                    milestone.descricao,
                    f"Órgão responsável: {milestone.orgao}. Prazo médio: {milestone.prazo_medio}.",
                    "Entregáveis: " + "; ".join(milestone.entregaveis) if milestone.entregaveis else "",
                ),
            )


class ScreeningSource(ChunkSource):
    """Tecnologias de novos usos do subsolo (screening)."""

    def chunks(self) -> Iterator[Chunk]:
        for tech in ScreeningTechnology.objects.all():
            criteria = ", ".join(f"{k}: {v}" for k, v in (tech.criterios_base or {}).items())
            yield Chunk(
                source_type="screening",
                source_key=f"technology:{tech.slug}",
                title=f"Novos usos do subsolo — {tech.nome}",
                url="/plataforma#screening",
                content=join_lines(
                    tech.descricao,
                    f"Categoria: {tech.tag}. Potencial na Bacia do Recôncavo: {tech.potencial_bacia}.",
                    f"Notas de referência do screening (0 a 100): {criteria}." if criteria else "",
                    self._maturity(tech),
                    self._rules(tech),
                    "Lacunas de dados: " + "; ".join(tech.data_gaps) if tech.data_gaps else "",
                ),
            )

    @staticmethod
    def _maturity(tech: ScreeningTechnology) -> str:
        maturity = tech.maturidade or {}
        if not maturity.get("nivel"):
            return ""
        return (
            f"Maturidade tecnológica (ESTMAP): {maturity['nivel']}. {maturity.get('descricao', '')}".strip()
        )

    @staticmethod
    def _rules(tech: ScreeningTechnology) -> str:
        """Critérios Go/No-Go em texto, para a IA explicar por que uma tecnologia foi eliminada."""
        parts = []
        for rule in tech.regras or []:
            approve = rule.get("aprova")
            if isinstance(approve, dict):
                limits = []
                if "min" in approve:
                    limits.append(f"mínimo {approve['min']}")
                if "max" in approve:
                    limits.append(f"máximo {approve['max']}")
                parts.append(f"{rule['parametro']} ({', '.join(limits)})")
            elif isinstance(approve, list):
                parts.append(f"{rule['parametro']} ({', '.join(approve)})")
        return "Critérios eliminatórios (Go/No-Go): " + "; ".join(parts) + "." if parts else ""


class DemandSource(ChunkSource):
    """Demandas de colaboração e propostas recebidas."""

    def chunks(self) -> Iterator[Chunk]:
        for demand in demands_with_responses():
            answers = "; ".join(f"{r.de}: {r.proposta}" for r in demand.respostas.all())
            yield Chunk(
                source_type="demanda",
                source_key=f"demand:{demand.slug}",
                title=f"Demanda de colaboração: {demand.titulo}",
                content=join_lines(
                    demand.descricao,
                    f"Publicada por: {demand.autor}. Categoria: {demand.categoria}.",
                    f"Situação: {demand.status}.",
                    f"Propostas recebidas: {answers}" if answers else "",
                ),
            )


class TeamSource(ChunkSource):
    """Equipe de pesquisa."""

    def chunks(self) -> Iterator[Chunk]:
        for member in ResearchMember.objects.all():
            yield Chunk(
                source_type="equipe",
                source_key=f"member:{member.slug}",
                title=f"Equipe — {member.nome}",
                url="/#equipe",
                content=join_lines(
                    f"{member.nome}, {member.cargo}. {member.instituicao}.",
                    f"Área: {member.area}.",
                    member.bio,
                ),
            )


class SponsorSource(ChunkSource):
    """Patrocinadores e parceiros (um único trecho com todos)."""

    def chunks(self) -> Iterator[Chunk]:
        # Vagas sem parceiro definido ficam de fora
        sponsors = list(Sponsor.objects.exclude(tag="A confirmar"))
        if sponsors:
            yield Chunk(
                source_type="parceiros",
                source_key="sponsors",
                title="Patrocinadores e instituições parceiras",
                url="/#parceiros",
                content="\n".join(f"{s.nome}: {s.descricao} ({s.tag})." for s in sponsors),
            )


class LegalSource(ChunkSource):
    """Artigos do termo jurídico ativo."""

    def chunks(self) -> Iterator[Chunk]:
        instrument = active_legal_instrument()
        if instrument is None:
            return
        for article in instrument.artigos.all():
            yield Chunk(
                source_type="termo",
                source_key=f"legal:{article.pk}",
                title=f"Termo jurídico — {article.num}",
                url="/plataforma",
                content=article.texto,
            )


class DocumentSource(ChunkSource):
    """Documentos ativos enviados pela equipe, divididos em partes para a busca."""

    def chunks(self) -> Iterator[Chunk]:
        for doc in KnowledgeDocument.objects.filter(ativo=True).exclude(texto=""):
            parts = split_text(doc.texto)
            for i, part in enumerate(parts, start=1):
                suffix = f" (parte {i} de {len(parts)})" if len(parts) > 1 else ""
                yield Chunk(
                    source_type="documento",
                    source_key=f"document:{doc.pk}:{i}",
                    title=f"{doc.titulo}{suffix}",
                    url=doc.link,
                    content=join_lines(doc.descricao, part),
                )


DEFAULT_SOURCES: tuple[ChunkSource, ...] = (
    FieldSource(),
    ModuleSource(),
    RegulationSource(),
    ScreeningSource(),
    DemandSource(),
    TeamSource(),
    SponsorSource(),
    LegalSource(),
    DocumentSource(),
)
