"""Testes da consulta às camadas da ANP (sem rede: o GeoServer é simulado)."""

import io
import json
import urllib.error
import urllib.parse
from unittest import mock

from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from django.urls import reverse

from apps.anp.camadas import LAYERS, format_value, present

WELL = {
    "name": "7-TQ-6-BA",
    "campo_nome": "TAQUIPE",
    "bacia_nome": "Recôncavo",
    "profundidade": 1184,
    "lamina_agua": 0,
    "data_inicio": "1959-08-16Z",
    "sismica": "Não Existe",
    "json": "{...}",
}


def geoserver(features):
    """Resposta falsa do urlopen (usado como context manager) com um FeatureCollection."""
    body = json.dumps({"type": "FeatureCollection", "features": features}).encode()
    return mock.MagicMock(**{"__enter__.return_value": io.BytesIO(body)})


class PresentTests(SimpleTestCase):
    def test_well_keeps_only_listed_attributes_in_order(self):
        item = present(LAYERS["pocos"], WELL)
        self.assertEqual(item["titulo"], "7-TQ-6-BA")
        self.assertEqual(item["camada"], "pocos")
        labels = [a["rotulo"] for a in item["atributos"]]
        self.assertEqual(labels[:3], ["Campo", "Bacia", "Profundidade (m)"])
        self.assertNotIn("json", json.dumps(item))
        values = {a["rotulo"]: a["valor"] for a in item["atributos"]}
        self.assertEqual(values["Início da perfuração"], "16/08/1959")
        self.assertEqual(values["Lâmina d'água (m)"], "0")

    def test_format_value(self):
        self.assertIsNone(format_value(None))
        self.assertIsNone(format_value("-"))
        self.assertIsNone(format_value("  "))
        self.assertEqual(format_value("EstaÃ§Ã£o Recife"), "Estação Recife")
        self.assertEqual(format_value("2016-01-26T00:00:00Z"), "26/01/2016")
        self.assertEqual(format_value(4.7330), "4.733")

    def test_basin_title_is_readable(self):
        item = present(LAYERS["bacias"], {"name": "Bacia do Recôncavo_Terra", "situacao": "Terrestre"})
        self.assertEqual(item["titulo"], "Bacia do Recôncavo – Terra")
        self.assertEqual(
            item["atributos"], [{"chave": "situacao", "rotulo": "Ambiente", "valor": "Terrestre"}]
        )

    def test_title_falls_back_to_layer_name(self):
        self.assertEqual(present(LAYERS["dutos"], {"DUTO": "-"})["titulo"], "Duto")


class FeatureInfoApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **params):
        base = {"camadas": "pocos", "lat": "-12.46", "lng": "-38.49", "zoom": "13"}
        return self.client.get(reverse("anp:info"), {**base, **params})

    def test_path(self):
        self.assertEqual(reverse("anp:info"), "/api/anp/info/")

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_returns_items_and_queries_a_window_around_the_point(self, urlopen):
        urlopen.return_value = geoserver([{"properties": WELL, "geometry": {"type": "Point"}}])
        response = self.get()
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["indisponiveis"], [])
        self.assertEqual(data["itens"][0]["titulo"], "7-TQ-6-BA")
        self.assertNotIn("geometry", json.dumps(data))

        request = urlopen.call_args.args[0]
        query = urllib.parse.parse_qs(urllib.parse.urlparse(request.full_url).query)
        self.assertEqual(query["query_layers"], ["sisroc:well_view_geoanp"])
        self.assertEqual(query["info_format"], ["application/json"])
        lng_min, lat_min, lng_max, lat_max = map(float, query["bbox"][0].split(","))
        self.assertAlmostEqual((lng_min + lng_max) / 2, -38.49, places=5)
        self.assertAlmostEqual((lat_min + lat_max) / 2, -12.46, places=5)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_repeated_features_appear_once(self, urlopen):
        urlopen.return_value = geoserver([{"properties": WELL}, {"properties": WELL}])
        self.assertEqual(len(self.get().json()["itens"]), 1)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_same_click_uses_cache(self, urlopen):
        urlopen.return_value = geoserver([])
        self.get()
        self.get()
        self.assertEqual(urlopen.call_count, 1)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_partial_failure_lists_unavailable_layers(self, urlopen):
        def fake(request, timeout):
            if "field_shp" in request.full_url:
                raise urllib.error.URLError("timeout")
            return geoserver([{"properties": WELL}])

        urlopen.side_effect = fake
        data = self.get(camadas="pocos,campos").json()
        self.assertEqual(data["indisponiveis"], ["campos"])
        self.assertEqual(len(data["itens"]), 1)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_all_layers_failing_is_502(self, _urlopen):
        response = self.get()
        self.assertEqual(response.status_code, 502)
        self.assertIn("ANP", response.json()["error"])

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid_input(self, urlopen):
        for params in (
            {"camadas": ""},
            {"camadas": "pocos,inexistente"},
            {"lat": "abc"},
            {"lat": "nan"},
            {"lng": "10"},
            {"zoom": "30"},
            {"zoom": "12.5"},
        ):
            with self.subTest(params=params):
                self.assertEqual(self.get(**params).status_code, 400)
        urlopen.assert_not_called()

    def test_only_get(self):
        self.assertEqual(self.client.post(reverse("anp:info")).status_code, 405)

    @override_settings(RATE_LIMITS={"anp_info": "1/m"})
    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_rate_limit(self, urlopen):
        urlopen.return_value = geoserver([])
        self.assertEqual(self.get().status_code, 200)
        self.assertEqual(self.get(lat="-12.5").status_code, 429)
