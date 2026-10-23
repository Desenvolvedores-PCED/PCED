"""
Retira os modelos do app "portal", agora em apps/conteudo, apps/cadastros e apps/assistente.

Só o estado do Django muda: as tabelas e os dados ficam onde estão. Os tipos de conteúdo
(django_content_type) são renomeados para os novos apps, assim as permissões dos usuários
e o histórico do admin continuam valendo.
"""

from django.db import migrations

# modelo -> app novo
NEW_APP = {
    "researchmember": "conteudo",
    "sponsor": "conteudo",
    "field": "conteudo",
    "academicpaper": "conteudo",
    "thematicmodule": "conteudo",
    "screeningtechnology": "conteudo",
    "regulatorymilestone": "conteudo",
    "collaborationdemand": "conteudo",
    "demandresponse": "conteudo",
    "legalinstrument": "conteudo",
    "legalarticle": "conteudo",
    "rvaccessregistration": "cadastros",
    "knowledgedocument": "assistente",
    "knowledgechunk": "assistente",
    "assistantusage": "assistente",
    "assistantcachedanswer": "assistente",
}


def relabel_content_types(apps, schema_editor):
    ContentType = apps.get_model("contenttypes", "ContentType")
    for model, app_label in NEW_APP.items():
        # Num banco novo os tipos ainda não existem (são criados depois das migrações)
        if not ContentType.objects.filter(app_label=app_label, model=model).exists():
            ContentType.objects.filter(app_label="portal", model=model).update(app_label=app_label)


def restore_content_types(apps, schema_editor):
    ContentType = apps.get_model("contenttypes", "ContentType")
    for model, app_label in NEW_APP.items():
        ContentType.objects.filter(app_label=app_label, model=model).update(app_label="portal")


class Migration(migrations.Migration):
    dependencies = [
        ("portal", "0002_assistente_ia"),
        ("contenttypes", "0002_remove_content_type_name"),
        ("conteudo", "0001_initial"),
        ("cadastros", "0001_initial"),
        ("assistente", "0001_initial"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name="academicpaper",
                    name="field",
                ),
                migrations.DeleteModel(
                    name="AssistantCachedAnswer",
                ),
                migrations.DeleteModel(
                    name="AssistantUsage",
                ),
                migrations.RemoveField(
                    model_name="demandresponse",
                    name="demand",
                ),
                migrations.DeleteModel(
                    name="KnowledgeChunk",
                ),
                migrations.DeleteModel(
                    name="KnowledgeDocument",
                ),
                migrations.RemoveField(
                    model_name="legalarticle",
                    name="instrument",
                ),
                migrations.DeleteModel(
                    name="RegulatoryMilestone",
                ),
                migrations.DeleteModel(
                    name="ResearchMember",
                ),
                migrations.DeleteModel(
                    name="RVAccessRegistration",
                ),
                migrations.DeleteModel(
                    name="ScreeningTechnology",
                ),
                migrations.DeleteModel(
                    name="Sponsor",
                ),
                migrations.DeleteModel(
                    name="ThematicModule",
                ),
                migrations.DeleteModel(
                    name="AcademicPaper",
                ),
                migrations.DeleteModel(
                    name="Field",
                ),
                migrations.DeleteModel(
                    name="CollaborationDemand",
                ),
                migrations.DeleteModel(
                    name="DemandResponse",
                ),
                migrations.DeleteModel(
                    name="LegalArticle",
                ),
                migrations.DeleteModel(
                    name="LegalInstrument",
                ),
            ],
            database_operations=[],
        ),
        migrations.RunPython(relabel_content_types, restore_content_types),
    ]
