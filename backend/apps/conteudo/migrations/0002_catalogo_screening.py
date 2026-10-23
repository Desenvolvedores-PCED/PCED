"""
Catálogo do método de screening (Câmara & Gálvez-Martos, 2022): parâmetros, referências,
regras Go/No-Go e maturidade por tecnologia, e propriedades de reservatório por campo.
"""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("conteudo", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="ScreeningParameter",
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
                    "tema",
                    models.CharField(
                        choices=[
                            ("geologiaSelo", "Geologia"),
                            ("viabilidadeTecnica", "Técnico (engenharia de reservatório)"),
                            ("superficieDutos", "Infraestrutura"),
                            ("meioAmbiente", "Ambiental"),
                            ("segurancaRiscos", "Segurança"),
                            ("aspectosSociais", "Aspectos sociais"),
                            ("economiaCapex", "Economia e finanças"),
                            ("regulacaoMarco", "Regulação"),
                        ],
                        max_length=30,
                    ),
                ),
                (
                    "tipo",
                    models.CharField(
                        choices=[
                            ("gng", "Go/No-Go (eliminatório)"),
                            ("desempenho", "Desempenho (comparativo)"),
                        ],
                        max_length=20,
                    ),
                ),
                ("unidade", models.CharField(blank=True, max_length=30)),
                ("origem", models.CharField(help_text="Caminho do valor no JSON do campo", max_length=200)),
                (
                    "sentido",
                    models.CharField(
                        blank=True,
                        choices=[("maior", "Quanto maior, melhor"), ("menor", "Quanto menor, melhor")],
                        max_length=10,
                    ),
                ),
                ("descricao", models.TextField(blank=True)),
            ],
            options={
                "verbose_name": "parâmetro do screening",
                "verbose_name_plural": "parâmetros do screening",
                "ordering": ["ordem", "id"],
                "abstract": False,
            },
        ),
        migrations.CreateModel(
            name="ScreeningReference",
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
                        help_text="Identificador usado nas regras (ex.: taber1997)", unique=True
                    ),
                ),
                ("citacao", models.TextField(help_text="Citação completa")),
                ("url", models.URLField(blank=True)),
            ],
            options={
                "verbose_name": "referência do screening",
                "verbose_name_plural": "referências do screening",
                "ordering": ["ordem", "id"],
                "abstract": False,
            },
        ),
        migrations.AddField(
            model_name="field",
            name="reservatorio",
            field=models.JSONField(
                blank=True,
                default=dict,
                help_text="Propriedades do reservatório usadas no screening (porosidadePct, permeabilidadeMd, espessuraReservatorioM, espessuraSeloM, viscosidadeCp) e a `fonte` dos valores",
            ),
        ),
        migrations.AddField(
            model_name="screeningtechnology",
            name="maturidade",
            field=models.JSONField(
                blank=True,
                default=dict,
                help_text='Classe ESTMAP: {"nivel": "madura|comprovada|piloto|pesquisa", "descricao": "...", "fonte": "<slug da referência>"}',
            ),
        ),
        migrations.AddField(
            model_name="screeningtechnology",
            name="regras",
            field=models.JSONField(
                blank=True,
                default=list,
                help_text='Regras Go/No-Go: [{"parametro": "<slug>", "aprova": {"min": 800, "max": 2500}, "incerto": {"min": 700}, "fonte": "<slug da referência>", "nota": "..."}]. Parâmetros de categoria usam listas: "aprova": ["gas"].',
            ),
        ),
        migrations.AlterField(
            model_name="screeningtechnology",
            name="criterios_base",
            field=models.JSONField(
                default=dict, help_text="Notas de referência 0–100 da tecnologia por tema do screening"
            ),
        ),
    ]
