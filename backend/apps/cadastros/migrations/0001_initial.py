"""
Transfere os modelos de cadastros dos visitantes do antigo app "portal" para este app.

Só o ESTADO do Django muda (SeparateDatabaseAndState sem operações no banco): as tabelas
"portal_*" já existem (criadas pelas migrações portal 0001/0002) e continuam com os
mesmos dados. Os modelos declaram Meta.db_table apontando para elas.
"""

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
                    name="RVAccessRegistration",
                    fields=[
                        (
                            "id",
                            models.BigAutoField(
                                auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                            ),
                        ),
                        ("nome", models.CharField(max_length=200)),
                        ("email", models.EmailField(max_length=254)),
                        ("instituicao", models.CharField(max_length=200)),
                        (
                            "perfil",
                            models.CharField(
                                choices=[
                                    ("Estudante/Docente", "Estudante ou Docente"),
                                    ("Operador Independente", "Operador Independente (Indústria)"),
                                    ("Pesquisador P&D", "Pesquisador de Centro de P&D"),
                                    ("Fornecedor", "Fornecedor de Bens e Serviços"),
                                    ("Regulador", "Órgão Público / Regulador (ANP)"),
                                ],
                                default="Estudante/Docente",
                                max_length=50,
                            ),
                        ),
                        (
                            "origem",
                            models.CharField(
                                blank=True,
                                choices=[
                                    ("pced", "Página da plataforma"),
                                    ("rv", "Página do simulador"),
                                    ("index", "Página inicial"),
                                ],
                                help_text="Página onde o cadastro foi feito",
                                max_length=50,
                            ),
                        ),
                        ("criado_em", models.DateTimeField(auto_now_add=True)),
                    ],
                    options={
                        "verbose_name": "cadastro de acesso RV",
                        "verbose_name_plural": "cadastros de acesso RV",
                        "db_table": "portal_rvaccessregistration",
                        "ordering": ["-criado_em"],
                    },
                ),
            ],
            database_operations=[],
        ),
    ]
