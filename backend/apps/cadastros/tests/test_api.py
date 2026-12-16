"""Testes das ações públicas: cadastro RV e interesse em demandas (incluindo limites de uso)."""

import json

from django.test import override_settings
from django.urls import reverse

from apps.cadastros.models import RVAccessRegistration
from apps.conteudo.models import CollaborationDemand
from apps.conteudo.testing import SeededTestCase

VALID = {
    "nome": "Ana Teste",
    "email": "Ana@Exemplo.com",
    "instituicao": "UFBA",
    "perfil": "Pesquisador P&D",
    "categoria": "pesquisador",
    "aceite_termos": True,
}


class RVAccessApiTests(SeededTestCase):
    url = reverse("cadastros:rv-access")

    def post(self, payload, **extra):
        return self.client.post(self.url, json.dumps(payload), content_type="application/json", **extra)

    def test_path_is_unchanged(self):
        self.assertEqual(self.url, "/api/rv-access/")

    def test_creates_registration(self):
        response = self.post({**VALID, "origem": "pced"})

        self.assertEqual(response.status_code, 201)
        registration = RVAccessRegistration.objects.get()
        self.assertEqual(registration.perfil, "Pesquisador P&D")
        self.assertEqual(registration.email, "ana@exemplo.com")

    def test_perfil_defaults_when_missing(self):
        payload = {k: v for k, v in VALID.items() if k != "perfil"}
        response = self.post(payload)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(RVAccessRegistration.objects.get().perfil, "Estudante/Docente")

    def test_records_terms_acceptance(self):
        response = self.post(VALID)

        self.assertEqual(response.status_code, 201)
        registration = RVAccessRegistration.objects.get()
        self.assertIsNotNone(registration.termo_aceito_em)
        self.assertEqual(registration.tipo_conta, "individual")
        self.assertEqual(response.json()["perfil"], "Pesquisador(a)")

    def test_requires_terms_acceptance(self):
        response = self.post({**VALID, "aceite_termos": False})

        self.assertEqual(response.status_code, 400)
        self.assertIn("aceite_termos", response.json()["errors"])
        self.assertFalse(RVAccessRegistration.objects.exists())

    def test_requires_category(self):
        response = self.post({**VALID, "categoria": ""})

        self.assertEqual(response.status_code, 400)
        self.assertIn("categoria", response.json()["errors"])

    def test_institutional_account_rules(self):
        org = {**VALID, "categoria": "empresa"}
        # Representante de organização precisa do cargo
        self.assertEqual(self.post(org).status_code, 400)
        # Categoria de empresa também exige cargo
        self.assertEqual(self.post({**VALID, "categoria": "empresa"}).status_code, 400)

        response = self.post({**org, "cargo": "Gerente de Reservatórios"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["tipoConta"], "institucional")

    def test_tipo_conta_is_derived_from_category(self):
        # O cliente não escolhe o tipo de conta: um "tipo_conta" enviado é ignorado
        response = self.post(
            {**VALID, "categoria": "empresa", "cargo": "Gerente", "tipo_conta": "individual"}
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["tipoConta"], "institucional")
        self.assertEqual(RVAccessRegistration.objects.latest("pk").tipo_conta, "institucional")

    def test_legacy_profile_maps_to_category_when_category_is_absent(self):
        payload = {k: v for k, v in VALID.items() if k != "categoria"}
        response = self.post(payload)

        self.assertEqual(response.status_code, 201)
        registration = RVAccessRegistration.objects.get()
        self.assertEqual(registration.categoria, "pesquisador")
        self.assertEqual(registration.tipo_conta, "individual")

    def test_rejects_invalid_email(self):
        response = self.post({**VALID, "email": "invalido"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["errors"])
        self.assertFalse(RVAccessRegistration.objects.exists())

    def test_rejects_unknown_profile_and_origin(self):
        self.assertEqual(self.post({**VALID, "perfil": "Hacker"}).status_code, 400)
        self.assertEqual(self.post({**VALID, "origem": "outro-site"}).status_code, 400)

    def test_rejects_spreadsheet_formula_and_control_chars(self):
        self.assertEqual(self.post({**VALID, "nome": '=HYPERLINK("x")'}).status_code, 400)
        self.assertEqual(self.post({**VALID, "instituicao": "UFBA\x00"}).status_code, 400)

    def test_rejects_too_long_values(self):
        response = self.post({**VALID, "nome": "A" * 500})

        self.assertEqual(response.status_code, 400)

    def test_rejects_malformed_json(self):
        response = self.client.post(self.url, "{nope", content_type="application/json")

        self.assertEqual(response.status_code, 400)

    def test_rejects_non_json_content_type(self):
        response = self.client.post(self.url, VALID)  # formulário comum (multipart)

        self.assertEqual(response.status_code, 415)

    @override_settings(API_MAX_JSON_BYTES=100)
    def test_rejects_large_body(self):
        response = self.post({**VALID, "extra": "x" * 200})

        self.assertEqual(response.status_code, 413)

    @override_settings(
        RATE_LIMITS={"rv_access": "2/h", "demand_interest": "20/h", "demand_interest_same": "1/d"}
    )
    def test_rate_limit_per_client(self):
        self.assertEqual(self.post(VALID).status_code, 201)
        self.assertEqual(self.post(VALID).status_code, 201)
        blocked = self.post(VALID)

        self.assertEqual(blocked.status_code, 429)
        self.assertIn("Retry-After", blocked)
        self.assertEqual(RVAccessRegistration.objects.count(), 2)

        # Outro visitante (outro IP) não é afetado
        self.assertEqual(self.post(VALID, REMOTE_ADDR="10.0.0.9").status_code, 201)


class DemandInterestApiTests(SeededTestCase):
    def url(self, slug="dem-101"):
        return reverse("cadastros:demand-interest", args=[slug])

    def test_path_is_unchanged(self):
        self.assertEqual(self.url(), "/api/demands/dem-101/interest/")

    def test_increments_interest_count(self):
        before = CollaborationDemand.objects.get(slug="dem-101").interessados

        response = self.client.post(self.url())

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["interessados"], before + 1)

    def test_same_visitor_counts_once_per_day(self):
        before = CollaborationDemand.objects.get(slug="dem-101").interessados

        self.client.post(self.url())
        second = self.client.post(self.url())

        self.assertEqual(second.status_code, 429)
        self.assertEqual(CollaborationDemand.objects.get(slug="dem-101").interessados, before + 1)
        # Outra demanda continua liberada
        self.assertEqual(self.client.post(self.url("dem-102")).status_code, 200)

    def test_unknown_demand_returns_404(self):
        response = self.client.post(self.url("nao-existe"))

        self.assertEqual(response.status_code, 404)

    def test_get_not_allowed(self):
        response = self.client.get(self.url())

        self.assertEqual(response.status_code, 405)
