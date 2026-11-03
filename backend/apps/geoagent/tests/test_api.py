"""Testes da API do Agente Geológico (contrato do JSON que o painel consome e proteções)."""

import json

from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from django.urls import reverse


class GeoAgentApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def post(self, body, content_type="application/json"):
        return self.client.post(reverse("geoagent:analysis"), json.dumps(body), content_type=content_type)

    def test_paths(self):
        self.assertEqual(reverse("geoagent:metadata"), "/api/geoagent/")
        self.assertEqual(reverse("geoagent:analysis"), "/api/geoagent/analise/")
        self.assertEqual(reverse("geoagent:validation", args=["perm"]), "/api/geoagent/validacao/perm/")

    def test_metadata_has_intervals_rules_and_model(self):
        data = self.client.get(reverse("geoagent:metadata")).json()
        self.assertEqual(len(data["intervalos"]), data["modelo"]["intervalosTreino"])
        self.assertEqual(len(data["tecnologias"]), 6)
        self.assertEqual(len(data["tecnologias"][0]["criterios"]), 12)
        self.assertTrue(data["notasAuditoria"])
        perm = next(n for n in data["modelo"]["numericas"] if n["key"] == "permeabilidadeMd")
        self.assertIn(perm["algoritmo"], ("bayes", "gp"))
        self.assertEqual(
            [s["id"] for s in data["cenariosValidacao"]], ["perm", "selo", "estrutura", "minimo"]
        )

    def test_analysis(self):
        response = self.post({"entradas": {"profundidadeM": 2102, "fluido": "gas"}, "excluirId": "r6"})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["conhecidos"], 2)
        self.assertEqual(len(data["ranking"]), 6)
        self.assertEqual({"tech", "pGo", "p50", "histograma", "parametros"} - set(data["ranking"][0]), set())
        self.assertNotIn("r6", [a["interval"]["id"] for a in data["analogos"]["analogs"]])

    def test_invalid_inputs_return_field_errors(self):
        response = self.post({"entradas": {"profundidadeM": "fundo", "fluido": "lava"}})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.json()["errors"]), {"profundidadeM", "fluido"})

    def test_only_json(self):
        response = self.client.post(reverse("geoagent:analysis"), {"entradas": "x"})
        self.assertEqual(response.status_code, 415)

    @override_settings(RATE_LIMITS={"geoagent_analysis": "2/m", "geoagent_validation": "1/h"})
    def test_rate_limited(self):
        for _ in range(2):
            self.assertEqual(self.post({"entradas": {}}).status_code, 200)
        response = self.post({"entradas": {}})
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response)

    def test_validation(self):
        data = self.client.get(reverse("geoagent:validation", args=["perm"])).json()
        self.assertEqual(data["cenario"], "perm")
        self.assertEqual(len(data["linhas"]), 6)
        self.assertEqual(self.client.get(reverse("geoagent:validation", args=["nada"])).status_code, 404)
