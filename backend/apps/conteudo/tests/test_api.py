"""Testes da API de conteúdo (contrato do JSON que o front-end consome)."""

import json
from io import StringIO

from django.core.management import call_command
from django.urls import reverse

from apps.conteudo.models import CollaborationDemand
from apps.conteudo.seeding import SEED_FILE
from apps.conteudo.testing import SeededTestCase


class PcedDataApiTests(SeededTestCase):
    def test_returns_same_content_as_seed(self):
        response = self.client.get(reverse("conteudo:pced-data"))

        self.assertEqual(response.status_code, 200)
        seed = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        self.assertEqual(response.json(), seed)

    def test_paths_are_unchanged(self):
        self.assertEqual(reverse("conteudo:pced-data"), "/api/pced-data/")
        self.assertEqual(reverse("conteudo:health"), "/api/health/")

    def test_post_not_allowed(self):
        response = self.client.post(reverse("conteudo:pced-data"))

        self.assertEqual(response.status_code, 405)

    def test_seed_is_idempotent_without_force(self):
        call_command("seed_pced", stdout=StringIO())

        self.assertEqual(CollaborationDemand.objects.count(), 3)

    def test_seed_force_updates_without_duplicating(self):
        call_command("seed_pced", "--force", stdout=StringIO())

        self.assertEqual(CollaborationDemand.objects.count(), 3)
