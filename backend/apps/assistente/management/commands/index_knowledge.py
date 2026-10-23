"""
Recria a base de conhecimento do assistente de IA.

    python manage.py index_knowledge

O site já reindexa sozinho quando o conteúdo é alterado pelo admin; use este comando
depois de uma carga direta no banco ou para conferir quantos trechos existem.
"""

from django.core.management.base import BaseCommand

from apps.assistente.knowledge import KnowledgeIndexer


class Command(BaseCommand):
    help = "Recria os trechos e o índice de busca da base de conhecimento da IA."

    def handle(self, *args, **options):
        total = KnowledgeIndexer().rebuild()
        self.stdout.write(self.style.SUCCESS(f"Base de conhecimento indexada: {total} trechos."))
