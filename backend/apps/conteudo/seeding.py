"""
Carga do conteúdo inicial do site a partir de `seed/pced_data.json`.

O arquivo JSON tem o mesmo formato da resposta da API (camelCase); o `ContentSeeder`
faz o caminho inverso do presenter, gravando cada seção na tabela correspondente.
A carga é idempotente: rodar de novo atualiza os registros em vez de duplicá-los
(`update_or_create` pela chave natural de cada item).
"""

import json
from pathlib import Path
from typing import Any

from django.db import transaction

from .models import (
    AcademicPaper,
    CollaborationDemand,
    DemandResponse,
    Field,
    LegalArticle,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningParameter,
    ScreeningReference,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)

SEED_FILE = Path(__file__).resolve().parent / "seed" / "pced_data.json"

Json = dict[str, Any]


class ContentSeeder:
    """
    Grava o conteúdo inicial no banco.

    Args:
        data: conteúdo no formato da API. Se omitido, lê o SEED_FILE.
    """

    def __init__(self, data: Json | None = None):
        self.data = data if data is not None else json.loads(SEED_FILE.read_text(encoding="utf-8"))

    @staticmethod
    def has_content() -> bool:
        """Se o banco já tem conteúdo (usado para não sobrescrever edições sem querer)."""
        return Field.objects.exists()

    @transaction.atomic
    def run(self) -> None:
        """Carrega todas as seções numa única transação (tudo ou nada)."""
        self._members(self.data["researchTeam"])
        self._sponsors(self.data["sponsors"])
        self._fields(self.data["fields"])
        self._modules(self.data["thematicModules"])
        self._references(self.data.get("screeningReferences", []))
        self._parameters(self.data.get("screeningParameters", []))
        self._technologies(self.data["screeningTechnologies"])
        self._milestones(self.data["regulatoryMilestones"])
        self._demands(self.data["collaborationDemands"])
        self._legal(self.data["legalInstrument"])

    # Cada método abaixo grava uma seção; `ordem` preserva a sequência do arquivo.

    @staticmethod
    def _members(items: list[Json]) -> None:
        for ordem, m in enumerate(items):
            ResearchMember.objects.update_or_create(
                slug=m["id"],
                defaults={
                    "nome": m["nome"],
                    "cargo": m["cargo"],
                    "instituicao": m["instituicao"],
                    "bio": m["bio"],
                    "area": m["area"],
                    "ordem": ordem,
                },
            )

    @staticmethod
    def _sponsors(items: list[Json]) -> None:
        for ordem, s in enumerate(items):
            Sponsor.objects.update_or_create(
                nome=s["nome"],
                defaults={"descricao": s["desc"], "tag": s.get("tag", ""), "ordem": ordem},
            )

    @staticmethod
    def _fields(items: list[Json]) -> None:
        for ordem, f in enumerate(items):
            field, _ = Field.objects.update_or_create(
                slug=f["id"],
                defaults={
                    "nome": f["nome"],
                    "tipo": f["tipo"],
                    "metodo_elevacao": f["metodoElevacao"],
                    "metodo_nome": f["metodoNome"],
                    "operador": f["operador"],
                    "municipio": f["municipio"],
                    "status": f["status"],
                    "formacoes": f["formacoes"],
                    "map_x": f["mapX"],
                    "map_y": f["mapY"],
                    "latitude": f.get("lat"),
                    "longitude": f.get("lng"),
                    "anp_data": f.get("anpData", {}),
                    "reservatorio": f.get("reservatorio", {}),
                    "logistica": f.get("logistica", {}),
                    "midia": f.get("midia", {}),
                    "rv_disponivel": f.get("rvDisponivel", False),
                    "rv_tipo": f.get("rvTipo", ""),
                    "ordem": ordem,
                },
            )
            # Trabalhos acadêmicos são substituídos pela lista do arquivo
            field.academic_papers.all().delete()
            AcademicPaper.objects.bulk_create(
                AcademicPaper(
                    field=field,
                    titulo=p["titulo"],
                    tipo=p["tipo"],
                    autor=p["autor"],
                    ano=p["ano"],
                    instituicao=p["instituicao"],
                    resumo=p["resumo"],
                    link=p.get("link", "#"),
                    ordem=i,
                )
                for i, p in enumerate(f.get("academicPapers", []))
            )

    @staticmethod
    def _modules(items: list[Json]) -> None:
        for ordem, m in enumerate(items):
            ThematicModule.objects.update_or_create(
                slug=m["id"],
                defaults={
                    "titulo": m["titulo"],
                    "icone": m.get("icone", ""),
                    "resumo": m["resumo"],
                    "topicos": m.get("topicos", []),
                    "ordem": ordem,
                },
            )

    @staticmethod
    def _technologies(items: list[Json]) -> None:
        for ordem, t in enumerate(items):
            ScreeningTechnology.objects.update_or_create(
                slug=t["id"],
                defaults={
                    "nome": t["nome"],
                    "descricao": t["descricao"],
                    "tag": t["tag"],
                    "potencial_bacia": t["potencialBacia"],
                    "cor": t["cor"],
                    "criterios_base": t["criteriosBase"],
                    "data_gaps": t.get("dataGaps", []),
                    "maturidade": t.get("maturidade", {}),
                    "regras": t.get("regras", []),
                    "ordem": ordem,
                },
            )

    @staticmethod
    def _references(items: list[Json]) -> None:
        for ordem, r in enumerate(items):
            ScreeningReference.objects.update_or_create(
                slug=r["id"], defaults={"citacao": r["citacao"], "url": r.get("url", ""), "ordem": ordem}
            )

    @staticmethod
    def _parameters(items: list[Json]) -> None:
        for ordem, p in enumerate(items):
            ScreeningParameter.objects.update_or_create(
                slug=p["id"],
                defaults={
                    "nome": p["nome"],
                    "tema": p["tema"],
                    "tipo": p["tipo"],
                    "unidade": p.get("unidade", ""),
                    "origem": p["origem"],
                    "sentido": p.get("sentido", ""),
                    "descricao": p.get("descricao", ""),
                    "ordem": ordem,
                },
            )

    @staticmethod
    def _milestones(items: list[Json]) -> None:
        for ordem, m in enumerate(items):
            RegulatoryMilestone.objects.update_or_create(
                fase=m["fase"],
                defaults={
                    "titulo": m["titulo"],
                    "prazo_medio": m["prazoMedio"],
                    "orgao": m["orgao"],
                    "descricao": m["descricao"],
                    "entregaveis": m.get("entregaveis", []),
                    "ordem": ordem,
                },
            )

    @staticmethod
    def _demands(items: list[Json]) -> None:
        for ordem, d in enumerate(items):
            demand, _ = CollaborationDemand.objects.update_or_create(
                slug=d["id"],
                defaults={
                    "titulo": d["titulo"],
                    "autor": d["autor"],
                    "categoria": d["categoria"],
                    "status": d["status"],
                    "descricao": d["descricao"],
                    "interessados": d.get("interessados", 0),
                    "ordem": ordem,
                },
            )
            demand.respostas.all().delete()
            DemandResponse.objects.bulk_create(
                DemandResponse(demand=demand, de=r["de"], proposta=r["proposta"], ordem=i)
                for i, r in enumerate(d.get("respostas", []))
            )

    @staticmethod
    def _legal(legal: Json) -> None:
        instrument, _ = LegalInstrument.objects.update_or_create(
            titulo=legal["titulo"],
            versao=legal["versao"],
            defaults={"ativo": True},
        )
        instrument.artigos.all().delete()
        LegalArticle.objects.bulk_create(
            LegalArticle(instrument=instrument, num=a["num"], texto=a["texto"], ordem=i)
            for i, a in enumerate(legal.get("artigos", []))
        )
