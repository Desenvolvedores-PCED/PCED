"""
Transfere os modelos de conteúdo do site do antigo app "portal" para este app.

Só o ESTADO do Django muda (SeparateDatabaseAndState sem operações no banco): as tabelas
"portal_*" já existem (criadas pelas migrações portal 0001/0002) e continuam com os
mesmos dados. Os modelos declaram Meta.db_table apontando para elas.
"""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("portal", "0002_assistente_ia"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.CreateModel(
                    name="CollaborationDemand",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("slug", models.SlugField(unique=True)),
                        ("titulo", models.CharField(max_length=300)),
                        ("autor", models.CharField(max_length=300)),
                        ("categoria", models.CharField(max_length=200)),
                        ("status", models.CharField(max_length=100)),
                        ("descricao", models.TextField()),
                        (
                            "interessados",
                            models.PositiveIntegerField(
                                default=0, help_text="Quantos grupos manifestaram interesse"
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "demanda de colaboração",
                        "verbose_name_plural": "demandas de colaboração",
                        "db_table": "portal_collaborationdemand",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="Field",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("slug", models.SlugField(unique=True)),
                        ("nome", models.CharField(max_length=200)),
                        (
                            "tipo",
                            models.CharField(
                                choices=[
                                    ("oleo", "Óleo"),
                                    ("gas", "Gás Natural"),
                                    ("transicao", "CCUS / Transição"),
                                    ("opc", "Oferta Permanente"),
                                ],
                                max_length=20,
                            ),
                        ),
                        (
                            "metodo_elevacao",
                            models.CharField(
                                help_text="Código do método (BM, BCP, BCS, GasLift...)", max_length=50
                            ),
                        ),
                        ("metodo_nome", models.CharField(max_length=200)),
                        ("operador", models.CharField(max_length=200)),
                        ("municipio", models.CharField(max_length=200)),
                        ("status", models.CharField(max_length=200)),
                        ("formacoes", models.CharField(max_length=200)),
                        ("map_x", models.FloatField(help_text="Coordenada X no viewBox 800x700 do mapa SVG")),
                        ("map_y", models.FloatField(help_text="Coordenada Y no viewBox 800x700 do mapa SVG")),
                        (
                            "anp_data",
                            models.JSONField(blank=True, default=dict, help_text="Métricas do BI da ANP"),
                        ),
                        ("logistica", models.JSONField(blank=True, default=dict)),
                        (
                            "midia",
                            models.JSONField(
                                blank=True, default=dict, help_text="Entrevistas, depoimentos e notícias"
                            ),
                        ),
                        (
                            "rv_disponivel",
                            models.BooleanField(
                                default=False, help_text="Se há ambiente em RV para este campo"
                            ),
                        ),
                        ("rv_tipo", models.CharField(blank=True, max_length=300)),
                    ],
                    options={
                        "verbose_name": "campo",
                        "verbose_name_plural": "campos",
                        "db_table": "portal_field",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="LegalInstrument",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("titulo", models.CharField(max_length=300)),
                        ("versao", models.CharField(max_length=100)),
                        (
                            "ativo",
                            models.BooleanField(
                                default=True, help_text="O termo ativo mais recente é exibido no site"
                            ),
                        ),
                        ("atualizado_em", models.DateTimeField(auto_now=True)),
                    ],
                    options={
                        "verbose_name": "termo jurídico",
                        "verbose_name_plural": "termos jurídicos",
                        "db_table": "portal_legalinstrument",
                        "ordering": ["-atualizado_em"],
                    },
                ),
                migrations.CreateModel(
                    name="RegulatoryMilestone",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("fase", models.CharField(max_length=200)),
                        ("titulo", models.CharField(max_length=300)),
                        ("prazo_medio", models.CharField(max_length=100)),
                        ("orgao", models.CharField(max_length=300)),
                        ("descricao", models.TextField()),
                        ("entregaveis", models.JSONField(blank=True, default=list)),
                    ],
                    options={
                        "verbose_name": "rito regulatório",
                        "verbose_name_plural": "ritos regulatórios",
                        "db_table": "portal_regulatorymilestone",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="ResearchMember",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        (
                            "slug",
                            models.SlugField(
                                help_text="Identificador curto e único (ex.: coord-1)", unique=True
                            ),
                        ),
                        ("nome", models.CharField(max_length=200)),
                        ("cargo", models.CharField(max_length=200)),
                        ("instituicao", models.CharField(max_length=300)),
                        ("bio", models.TextField()),
                        ("area", models.CharField(max_length=200)),
                    ],
                    options={
                        "verbose_name": "membro da equipe",
                        "verbose_name_plural": "membros da equipe",
                        "db_table": "portal_researchmember",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="ScreeningTechnology",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("slug", models.SlugField(unique=True)),
                        ("nome", models.CharField(max_length=200)),
                        ("descricao", models.TextField()),
                        ("tag", models.CharField(max_length=100)),
                        ("potencial_bacia", models.CharField(max_length=200)),
                        (
                            "cor",
                            models.CharField(
                                help_text="Cor CSS usada no radar, ex.: var(--color-emerald)", max_length=100
                            ),
                        ),
                        (
                            "criterios_base",
                            models.JSONField(default=dict, help_text="Notas 0–100 por critério do screening"),
                        ),
                        ("data_gaps", models.JSONField(blank=True, default=list)),
                    ],
                    options={
                        "verbose_name": "tecnologia de screening",
                        "verbose_name_plural": "tecnologias de screening",
                        "db_table": "portal_screeningtechnology",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="Sponsor",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("nome", models.CharField(max_length=200, unique=True)),
                        ("descricao", models.CharField(max_length=300)),
                        (
                            "tag",
                            models.CharField(
                                blank=True, help_text="Categoria, ex.: Academia, Fomento", max_length=100
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "patrocinador",
                        "verbose_name_plural": "patrocinadores",
                        "db_table": "portal_sponsor",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="ThematicModule",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("slug", models.SlugField(unique=True)),
                        ("titulo", models.CharField(max_length=200)),
                        ("icone", models.CharField(blank=True, max_length=50)),
                        ("resumo", models.TextField()),
                        (
                            "topicos",
                            models.JSONField(
                                blank=True, default=list, help_text="Lista de tópicos do módulo"
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "módulo temático",
                        "verbose_name_plural": "módulos temáticos",
                        "db_table": "portal_thematicmodule",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="DemandResponse",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("de", models.CharField(max_length=200)),
                        ("proposta", models.TextField()),
                        (
                            "demand",
                            models.ForeignKey(
                                on_delete=django.db.models.deletion.CASCADE,
                                related_name="respostas",
                                to="conteudo.collaborationdemand",
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "resposta à demanda",
                        "verbose_name_plural": "respostas às demandas",
                        "db_table": "portal_demandresponse",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="AcademicPaper",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        ("titulo", models.CharField(max_length=400)),
                        ("tipo", models.CharField(max_length=200)),
                        ("autor", models.CharField(max_length=300)),
                        ("ano", models.PositiveIntegerField()),
                        ("instituicao", models.CharField(max_length=300)),
                        ("resumo", models.TextField()),
                        ("link", models.CharField(blank=True, default="#", max_length=500)),
                        (
                            "field",
                            models.ForeignKey(
                                on_delete=django.db.models.deletion.CASCADE,
                                related_name="academic_papers",
                                to="conteudo.field",
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "trabalho acadêmico",
                        "verbose_name_plural": "trabalhos acadêmicos",
                        "db_table": "portal_academicpaper",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
                migrations.CreateModel(
                    name="LegalArticle",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("ordem", models.PositiveIntegerField(db_index=True, default=0)),
                        (
                            "num",
                            models.CharField(
                                help_text="Numeração e título, ex.: Art. 1º - Do Objeto", max_length=200
                            ),
                        ),
                        ("texto", models.TextField()),
                        (
                            "instrument",
                            models.ForeignKey(
                                on_delete=django.db.models.deletion.CASCADE,
                                related_name="artigos",
                                to="conteudo.legalinstrument",
                            ),
                        ),
                    ],
                    options={
                        "verbose_name": "artigo",
                        "verbose_name_plural": "artigos",
                        "db_table": "portal_legalarticle",
                        "ordering": ["ordem", "id"],
                        "abstract": False,
                    },
                ),
            ],
            database_operations=[],
        ),
    ]
