"""
Latitude/longitude (WGS84) dos campos, para o mapa real. Preenche os campos do seed que já
estão no banco com a posição aproximada do centro de cada um.
"""

from django.db import migrations, models

COORDENADAS = {
    "quiambina": (-12.03, -38.22),
    "mamoeiro": (-12.41, -38.27),
    "candeias": (-12.64, -38.52),
    "miranga": (-12.43, -38.33),
    "taquipe": (-12.53, -38.43),
    "aguagrande": (-12.38, -38.36),
    "buracica": (-12.18, -38.42),
    "domjoao": (-12.62, -38.66),
    "opc_blocos": (-11.95, -38.32),
}


def preencher(apps, schema_editor):
    Field = apps.get_model("conteudo", "Field")
    for slug, (lat, lng) in COORDENADAS.items():
        Field.objects.filter(slug=slug, latitude__isnull=True).update(latitude=lat, longitude=lng)


class Migration(migrations.Migration):
    dependencies = [
        ("conteudo", "0002_catalogo_screening"),
    ]

    operations = [
        migrations.AddField(
            model_name="field",
            name="latitude",
            field=models.FloatField(blank=True, help_text="Latitude (WGS84) do centro do campo", null=True),
        ),
        migrations.AddField(
            model_name="field",
            name="longitude",
            field=models.FloatField(blank=True, help_text="Longitude (WGS84) do centro do campo", null=True),
        ),
        migrations.RunPython(preencher, migrations.RunPython.noop),
    ]
