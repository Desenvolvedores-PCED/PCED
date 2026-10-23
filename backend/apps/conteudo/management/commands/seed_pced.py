"""
Popula o banco com o conteúdo inicial do site.

    python manage.py seed_pced           # só popula se o banco estiver vazio
    python manage.py seed_pced --force   # sobrescreve com o conteúdo do seed

A base de conhecimento da IA é reindexada automaticamente ao fim da carga (uma vez só,
depois que a transação termina — veja apps/assistente/signals.py).
"""

from django.core.management.base import BaseCommand

from apps.conteudo.seeding import ContentSeeder


class Command(BaseCommand):
    help = "Popula o banco com o conteúdo inicial do Campo Escola Digital."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Sobrescreve os registros do seed mesmo que o banco já tenha conteúdo.",
        )

    def handle(self, *args, force: bool = False, **options):
        if ContentSeeder.has_content() and not force:
            self.stdout.write("O banco já tem conteúdo; nada a fazer (use --force para sobrescrever).")
            return
        ContentSeeder().run()
        self.stdout.write(self.style.SUCCESS("Conteúdo do Campo Escola Digital carregado no banco."))
