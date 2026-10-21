"""
Popula o banco com o conteúdo inicial do site (antigo assets/js/data.js).

    python manage.py seed_pced           # só popula se o banco estiver vazio
    python manage.py seed_pced --force   # sobrescreve com o conteúdo do seed
"""

import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from portal.knowledge import rebuild_knowledge_base, suspend_indexing
from portal.models import (
    AcademicPaper,
    CollaborationDemand,
    DemandResponse,
    Field,
    LegalArticle,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)

SEED_FILE = Path(__file__).resolve().parents[2] / "seed" / "pced_data.json"


class Command(BaseCommand):
    help = "Popula o banco com o conteúdo inicial da Plataforma PCED."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Sobrescreve os registros do seed mesmo que o banco já tenha conteúdo.",
        )

    def handle(self, *args, force=False, **options):
        if Field.objects.exists() and not force:
            self.stdout.write("O banco já tem conteúdo; nada a fazer (use --force para sobrescrever).")
            return

        data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        with transaction.atomic(), suspend_indexing():
            self.seed_members(data["researchTeam"])
            self.seed_sponsors(data["sponsors"])
            self.seed_fields(data["fields"])
            self.seed_modules(data["thematicModules"])
            self.seed_technologies(data["screeningTechnologies"])
            self.seed_milestones(data["regulatoryMilestones"])
            self.seed_demands(data["collaborationDemands"])
            self.seed_legal(data["legalInstrument"])
            # Base da IA indexada uma única vez, no fim da carga
            total = rebuild_knowledge_base()

        self.stdout.write(self.style.SUCCESS(
            f"Conteúdo do PCED carregado no banco ({total} trechos na base da IA)."
        ))

    def seed_members(self, items):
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

    def seed_sponsors(self, items):
        for ordem, s in enumerate(items):
            Sponsor.objects.update_or_create(
                nome=s["nome"],
                defaults={"descricao": s["desc"], "tag": s.get("tag", ""), "ordem": ordem},
            )

    def seed_fields(self, items):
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
                    "anp_data": f.get("anpData", {}),
                    "logistica": f.get("logistica", {}),
                    "midia": f.get("midia", {}),
                    "rv_disponivel": f.get("rvDisponivel", False),
                    "rv_tipo": f.get("rvTipo", ""),
                    "ordem": ordem,
                },
            )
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

    def seed_modules(self, items):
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

    def seed_technologies(self, items):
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
                    "ordem": ordem,
                },
            )

    def seed_milestones(self, items):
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

    def seed_demands(self, items):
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

    def seed_legal(self, legal):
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
