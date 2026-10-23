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

    def test_screening_rules_point_to_catalog(self):
        # Cada regra Go/No-Go precisa citar um parâmetro e uma referência que existam no catálogo
        data = self.client.get(reverse("conteudo:pced-data")).json()
        params = {p["id"]: p for p in data["screeningParameters"]}
        refs = {r["id"] for r in data["screeningReferences"]}
        levels = {"madura", "comprovada", "piloto", "pesquisa"}

        for tech in data["screeningTechnologies"]:
            self.assertIn(tech["maturidade"]["nivel"], levels, tech["id"])
            self.assertIn(tech["maturidade"]["fonte"], refs, tech["id"])
            for rule in tech["regras"]:
                with self.subTest(tech=tech["id"], parametro=rule["parametro"]):
                    self.assertIn(rule["parametro"], params)
                    self.assertEqual(params[rule["parametro"]]["tipo"], "gng")
                    self.assertIn(rule["fonte"], refs)

    def test_screening_includes_the_six_technologies_of_the_method(self):
        ids = {
            t["id"] for t in self.client.get(reverse("conteudo:pced-data")).json()["screeningTechnologies"]
        }

        self.assertTrue({"ccus", "eor_co2", "h2", "p2g", "ugs", "caes"} <= ids)

    def test_seed_force_updates_without_duplicating(self):
        call_command("seed_pced", "--force", stdout=StringIO())

        self.assertEqual(CollaborationDemand.objects.count(), 3)
