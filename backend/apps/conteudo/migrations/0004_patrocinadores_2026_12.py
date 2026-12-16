"""
Faixa de parceiros (dez/2026): ficam SENAI CIMATEC, Austral e ETEP, nesta ordem. Os demais
(UFRB, PRH-ANP e Atlântico, este cadastrado pelo admin) dão lugar a três vagas "a confirmar".

A busca pelos que ficam é por trecho do nome, para não depender da grafia exata usada no admin.
"""

from django.db import migrations

FICAM = ("CIMATEC", "Austral", "ETEP")
VAGAS = ("Parceiro XXXX", "Parceiro YYYY", "Parceiro ZZZZ")
DESCRICAO_VAGA = "Nome e logo a confirmar"
TAG_VAGA = "A confirmar"


def aplicar(apps, schema_editor):
    Sponsor = apps.get_model("conteudo", "Sponsor")
    if not Sponsor.objects.exists():
        return  # banco vazio: o seed já traz a lista nova

    primeiros = []
    for trecho in FICAM:
        primeiros += [
            s for s in Sponsor.objects.filter(nome__icontains=trecho).order_by("ordem") if s not in primeiros
        ]

    Sponsor.objects.exclude(pk__in=[s.pk for s in primeiros]).exclude(nome__in=VAGAS).delete()
    vagas = [
        Sponsor.objects.get_or_create(nome=nome, defaults={"descricao": DESCRICAO_VAGA, "tag": TAG_VAGA})[0]
        for nome in VAGAS
    ]
    for i, s in enumerate([*primeiros, *vagas]):
        s.ordem = i
        s.save(update_fields=["ordem"])


class Migration(migrations.Migration):
    dependencies = [("conteudo", "0003_field_coordenadas")]
    operations = [migrations.RunPython(aplicar, migrations.RunPython.noop)]
