"""
Transfere os modelos do assistente de IA do antigo app "portal" para este app.

Só o ESTADO do Django muda (SeparateDatabaseAndState sem operações no banco): as tabelas
"portal_*" já existem (criadas pelas migrações portal 0001/0002) e continuam com os
mesmos dados. Os modelos declaram Meta.db_table apontando para elas.
"""

import apps.core.security.uploads
import django.contrib.postgres.indexes
import django.contrib.postgres.search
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
                    name="AssistantCachedAnswer",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("chave", models.CharField(max_length=64, unique=True)),
                        ("pergunta", models.TextField()),
                        ("resposta", models.TextField()),
                        ("fontes", models.JSONField(default=list)),
                        ("usos", models.PositiveIntegerField(default=0)),
                        ("criado_em", models.DateTimeField(auto_now_add=True)),
                    ],
                    options={
                        "verbose_name": "resposta em cache",
                        "verbose_name_plural": "respostas em cache",
                        "db_table": "portal_assistantcachedanswer",
                        "ordering": ["-criado_em"],
                    },
                ),
                migrations.CreateModel(
                    name="AssistantUsage",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("criado_em", models.DateTimeField(auto_now_add=True, db_index=True)),
                        (
                            "cliente",
                            models.CharField(
                                db_index=True, help_text="Hash do IP (não guarda o IP)", max_length=64
                            ),
                        ),
                        ("modelo", models.CharField(blank=True, max_length=60)),
                        (
                            "status",
                            models.CharField(
                                choices=[
                                    ("ok", "Respondida pela IA"),
                                    ("cache", "Resposta reaproveitada"),
                                    ("degraded", "Só trechos da base (IA indisponível)"),
                                    ("refused", "Recusada pelo modelo"),
                                ],
                                max_length=20,
                            ),
                        ),
                        (
                            "motivo",
                            models.CharField(
                                blank=True, help_text="Motivo quando a IA não respondeu", max_length=60
                            ),
                        ),
                        ("tokens_entrada", models.PositiveIntegerField(default=0)),
                        ("tokens_saida", models.PositiveIntegerField(default=0)),
                        ("custo_usd", models.DecimalField(decimal_places=6, default=0, max_digits=10)),
                    ],
                    options={
                        "verbose_name": "uso do assistente",
                        "verbose_name_plural": "uso do assistente",
                        "db_table": "portal_assistantusage",
                        "ordering": ["-criado_em"],
                    },
                ),
                migrations.CreateModel(
                    name="KnowledgeDocument",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("titulo", models.CharField(max_length=300)),
                        (
                            "descricao",
                            models.CharField(
                                blank=True,
                                help_text="Origem ou observação (ex.: autor, ano, instituição)",
                                max_length=300,
                            ),
                        ),
                        (
                            "arquivo",
                            models.FileField(
                                blank=True,
                                help_text="PDF, TXT ou MD. O texto é extraído automaticamente ao salvar.",
                                upload_to=apps.core.security.uploads.RandomUploadPath("base_conhecimento"),
                            ),
                        ),
                        (
                            "texto",
                            models.TextField(
                                blank=True,
                                help_text="Conteúdo do documento. Preenchido pelo arquivo ou colado aqui.",
                            ),
                        ),
                        (
                            "link",
                            models.URLField(blank=True, help_text="Endereço público do documento, se houver"),
                        ),
                        (
                            "ativo",
                            models.BooleanField(
                                default=True, help_text="Só documentos ativos entram na base da IA"
                            ),
                        ),
                        ("criado_em", models.DateTimeField(auto_now_add=True)),
                        ("atualizado_em", models.DateTimeField(auto_now=True)),
                    ],
                    options={
                        "verbose_name": "documento da base de conhecimento",
                        "verbose_name_plural": "documentos da base de conhecimento",
                        "db_table": "portal_knowledgedocument",
                        "ordering": ["-atualizado_em"],
                    },
                ),
                migrations.CreateModel(
                    name="KnowledgeChunk",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("source_type", models.CharField(db_index=True, max_length=40)),
                        ("source_key", models.CharField(max_length=200, unique=True)),
                        ("title", models.CharField(max_length=300)),
                        ("content", models.TextField()),
                        (
                            "url",
                            models.CharField(blank=True, help_text="Onde o conteúdo aparece", max_length=500),
                        ),
                        (
                            "search_vector",
                            django.contrib.postgres.search.SearchVectorField(editable=False, null=True),
                        ),
                    ],
                    options={
                        "verbose_name": "trecho da base de conhecimento",
                        "verbose_name_plural": "trechos da base de conhecimento",
                        "db_table": "portal_knowledgechunk",
                        "ordering": ["source_type", "title"],
                        "indexes": [
                            django.contrib.postgres.indexes.GinIndex(
                                fields=["search_vector"], name="knowledge_search_idx"
                            )
                        ],
                    },
                ),
            ],
            database_operations=[],
        ),
    ]
