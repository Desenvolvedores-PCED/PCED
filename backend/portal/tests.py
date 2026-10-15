import json
from io import StringIO

from django.conf import settings
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse

from portal.management.commands.seed_pced import SEED_FILE
from portal.models import CollaborationDemand, RVAccessRegistration


class SeededTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_pced", stdout=StringIO())


class PcedDataApiTests(SeededTestCase):
    def test_returns_same_content_as_seed(self):
        response = self.client.get(reverse("portal:pced-data"))

        self.assertEqual(response.status_code, 200)
        seed = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        self.assertEqual(response.json(), seed)

    def test_seed_is_idempotent_without_force(self):
        call_command("seed_pced", stdout=StringIO())

        self.assertEqual(CollaborationDemand.objects.count(), 3)


class RVAccessApiTests(SeededTestCase):
    url = reverse("portal:rv-access")

    def post(self, payload):
        return self.client.post(self.url, json.dumps(payload), content_type="application/json")

    def test_creates_registration(self):
        response = self.post({
            "nome": "Ana Teste",
            "email": "ana@exemplo.com",
            "instituicao": "UFBA",
            "perfil": "Pesquisador P&D",
            "origem": "pced",
        })

        self.assertEqual(response.status_code, 201)
        registration = RVAccessRegistration.objects.get()
        self.assertEqual(registration.perfil, "Pesquisador P&D")

    def test_perfil_defaults_when_missing(self):
        response = self.post({"nome": "Ana", "email": "ana@exemplo.com", "instituicao": "UFBA"})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(RVAccessRegistration.objects.get().perfil, "Estudante/Docente")

    def test_rejects_invalid_email(self):
        response = self.post({"nome": "Ana", "email": "invalido", "instituicao": "UFBA"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["errors"])
        self.assertFalse(RVAccessRegistration.objects.exists())

    def test_rejects_malformed_json(self):
        response = self.client.post(self.url, "{nope", content_type="application/json")

        self.assertEqual(response.status_code, 400)


class DemandInterestApiTests(SeededTestCase):
    def test_increments_interest_count(self):
        demand = CollaborationDemand.objects.get(slug="dem-101")
        before = demand.interessados

        response = self.client.post(reverse("portal:demand-interest", args=["dem-101"]))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["interessados"], before + 1)

    def test_unknown_demand_returns_404(self):
        response = self.client.post(reverse("portal:demand-interest", args=["nao-existe"]))

        self.assertEqual(response.status_code, 404)

    def test_get_not_allowed(self):
        response = self.client.get(reverse("portal:demand-interest", args=["dem-101"]))

        self.assertEqual(response.status_code, 405)


class HomeRedirectTests(TestCase):
    def test_root_redirects_to_frontend(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], settings.FRONTEND_URL)
