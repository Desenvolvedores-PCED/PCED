"""
Unifica a identidade dos cadastros já existentes.

A partir daqui a categoria é a fonte única: o tipo de conta passa a ser derivado dela
(empresa/órgão público = institucional; o resto = individual) e o perfil antigo do
cadastro RV vira só um campo legado. Esta migração preenche os registros antigos sem
apagar nada.
"""

from django.db import migrations

# Equivalência entre o perfil legado e a categoria unificada (histórica, fixa no arquivo:
# migrações não podem depender do código atual dos modelos).
PERFIL_PARA_CATEGORIA = {
    "Estudante/Docente": "estudante",
    "Operador Independente": "profissional",
    "Pesquisador P&D": "pesquisador",
    "Fornecedor": "empresa",
    "Regulador": "orgao_publico",
}
CATEGORIAS_INSTITUCIONAIS = ("empresa", "orgao_publico")


def unificar_categoria_e_tipo_conta(apps, schema_editor):
    Registration = apps.get_model("cadastros", "RVAccessRegistration")
    for registration in Registration.objects.all().iterator():
        categoria = registration.categoria or PERFIL_PARA_CATEGORIA.get(registration.perfil, "")
        tipo_conta = "institucional" if categoria in CATEGORIAS_INSTITUCIONAIS else "individual"
        if categoria != registration.categoria or tipo_conta != registration.tipo_conta:
            registration.categoria = categoria
            registration.tipo_conta = tipo_conta
            registration.save(update_fields=["categoria", "tipo_conta"])


class Migration(migrations.Migration):
    dependencies = [
        ("cadastros", "0003_contas_com_senha"),
    ]

    operations = [
        migrations.RunPython(unificar_categoria_e_tipo_conta, migrations.RunPython.noop),
    ]
