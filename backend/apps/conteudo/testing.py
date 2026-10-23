"""Utilitários de teste compartilhados pelos apps (base com o conteúdo inicial carregado)."""

from io import StringIO

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase


class SeededTestCase(TestCase):
    """
    Caso de teste com o seed carregado uma vez por classe.

    A reindexação da base da IA roda em `on_commit`; `captureOnCommitCallbacks` a executa
    dentro da transação de teste. O cache (limites de uso) é limpo antes de cada teste.
    """

    @classmethod
    def setUpTestData(cls):
        with cls.captureOnCommitCallbacks(execute=True):
            call_command("seed_pced", stdout=StringIO())

    def setUp(self):
        cache.clear()
