"""Testes da busca por nome nas camadas da ANP (WFS simulado, sem rede)."""

import json
import urllib.error
import urllib.parse
from unittest import mock

from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from django.urls import reverse

from apps.anp import busca
from apps.anp.camadas import LAYERS

from .test_api import geoserver

FIELD = {
    "NOM_CAMPO": "CANDEIAS",
    "ETAPA": "Produção",
    "FLUIDO_PRI": "ÓLEO",
    "OPERADOR_C": "3R Candeias  S.A.",
    "NOM_BACIA": "Recôncavo",
    "DAT_DESCOB": "26/11/1941",
}
SQUARE = [[-38.5, -12.7], [-38.4, -12.7], [-38.4, -12.6], [-38.5, -12.6], [-38.5, -12.7]]


def feature(properties, geometry=None):
    return {
        "type": "Feature",
        "properties": properties,
        "geometry": geometry or {"type": "MultiPolygon", "coordinates": [[SQUARE]]},
    }


def query_of(request) -> dict:
    return {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(request.full_url).query).items()}


class CleanQueryTests(SimpleTestCase):
    def test_normalizes_accents_spaces_and_prefix(self):
        self.assertEqual(busca.clean_query("  Campo de   Água Grande "), "agua grande")
        self.assertEqual(busca.clean_query("CANDEIAS"), "candeias")
        self.assertEqual(busca.clean_query("Bacia do Recôncavo"), "reconcavo")
        self.assertEqual(busca.clean_query("7-TQ-6-BA"), "7-tq-6-ba")
        self.assertEqual(busca.clean_query("Dias d'Ávila"), "dias d'avila")

    def test_rejects_short_long_and_wildcards(self):
        for raw in ("", "a", " a ", "x" * 61, "100%", "a_b", "a\\b", "a;b", "1=1", "Campo X", "<script>"):
            with self.subTest(raw=raw), self.assertRaises(busca.InvalidQuery):
                busca.clean_query(raw)


class CqlTests(SimpleTestCase):
    def test_single_quote_is_doubled(self):
        self.assertEqual(busca.cql_literal("d'avila"), "'d''avila'")
        self.assertEqual(busca.cql_literal("x') OR (1=1"), "'x'') OR (1=1'")

    def test_filter_uses_title_attrs_and_basin(self):
        cql = busca.cql_filter(LAYERS["blocos"], "rec-t", "Recôncavo")
        self.assertEqual(
            cql,
            "(strStripAccents(NOM_BLOCO) ILIKE '%rec-t%' OR strStripAccents(COD_BLOCO) ILIKE '%rec-t%')"
            " AND strStripAccents(NOM_BACIA) ILIKE '%reconcavo%'",
        )

    def test_injection_stays_inside_the_literal(self):
        cql = busca.cql_filter(LAYERS["campos"], busca.clean_query("x') OR ('1"), "Recôncavo")
        self.assertIn("ILIKE '%x'') or (''1%'", cql)
        # Fora dos literais só sobra a estrutura fixa do filtro
        outside = cql.replace("''", "").split("'")[::2]
        self.assertEqual("".join(outside).count("OR"), 0)


class RankAndGeometryTests(SimpleTestCase):
    def test_rank_exact_then_prefix_then_word_then_contains(self):
        titles = ["FAZENDA CANDEIAS", "CANDEIAS NORTE", "XCANDEIAS", "CANDEIAS"]
        ordered = sorted(titles, key=lambda t: busca.rank(t, "candeias"))
        self.assertEqual(ordered, ["CANDEIAS", "CANDEIAS NORTE", "FAZENDA CANDEIAS", "XCANDEIAS"])

    def test_simplify_drops_collinear_points_and_rounds(self):
        line = {"type": "LineString", "coordinates": [[0, 0], [0.5, 0.0000001], [1, 0], [1.123456789, 1]]}
        self.assertEqual(busca.simplify(line)["coordinates"], [[0, 0], [1, 0], [1.12346, 1]])

    def test_simplify_keeps_valid_rings(self):
        polygon = {"type": "MultiPolygon", "coordinates": [[SQUARE]]}
        ring = busca.simplify(polygon)["coordinates"][0][0]
        self.assertGreaterEqual(len(ring), 4)
        self.assertEqual(ring[0], ring[-1])

    def test_bbox(self):
        self.assertEqual(busca.bbox({"type": "Point", "coordinates": [-38.47, -12.42]}), [-38.47, -12.42] * 2)
        self.assertEqual(
            busca.bbox({"type": "MultiPolygon", "coordinates": [[SQUARE]]}), [-38.5, -12.7, -38.4, -12.6]
        )
        self.assertIsNone(busca.bbox(None))
        self.assertIsNone(busca.simplify({"type": "Point"}))


class SearchApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **params):
        return self.client.get(reverse("anp:busca"), {"q": "Candeias", "camadas": "campos", **params})

    def test_path(self):
        self.assertEqual(reverse("anp:busca"), "/api/anp/busca/")

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_returns_formatted_results_with_bbox_and_geometry(self, urlopen):
        urlopen.return_value = geoserver([feature(FIELD), feature({**FIELD, "json": "{...}"})])
        response = self.get()
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["indisponiveis"], [])
        self.assertEqual(data["fonte"], "ANP / GeoMaps")
        # A ANP repetiu o campo: aparece uma vez
        self.assertEqual(len(data["resultados"]), 1)
        result = data["resultados"][0]
        self.assertEqual(result["camada"], "campos")
        self.assertEqual(result["titulo"], "CANDEIAS")
        self.assertEqual(result["atributos"][0], {"chave": "ETAPA", "rotulo": "Etapa", "valor": "Produção"})
        self.assertEqual(result["bbox"], [-38.5, -12.7, -38.4, -12.6])
        self.assertEqual(result["geometria"]["type"], "MultiPolygon")
        self.assertNotIn("json", json.dumps(data))

        query = query_of(urlopen.call_args.args[0])
        self.assertEqual(query["request"], "GetFeature")
        self.assertEqual(query["typeNames"], "sisroc:field_shp_geoanp")
        self.assertEqual(query["srsName"], "EPSG:4326")
        self.assertEqual(query["outputFormat"], "application/json")
        self.assertIn("strStripAccents(NOM_CAMPO) ILIKE '%candeias%'", query["CQL_FILTER"])
        self.assertIn("strStripAccents(NOM_BACIA) ILIKE '%reconcavo%'", query["CQL_FILTER"])
        self.assertIn("the_geom", query["propertyName"].split(","))

    @override_settings(ANP_BACIA="Tucano Sul")
    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_basin_comes_from_settings(self, urlopen):
        urlopen.return_value = geoserver([])
        self.get()
        self.assertIn("ILIKE '%tucano sul%'", query_of(urlopen.call_args.args[0])["CQL_FILTER"])

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_at_most_10_per_layer_best_first(self, urlopen):
        names = [f"FAZENDA CANDEIAS {i:02d}" for i in range(15)] + ["CANDEIAS"]
        urlopen.return_value = geoserver([feature({**FIELD, "NOM_CAMPO": n}) for n in names])
        titles = [r["titulo"] for r in self.get().json()["resultados"]]
        self.assertEqual(len(titles), 10)
        self.assertEqual(titles[0], "CANDEIAS")

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_all_search_layers_by_default_and_cache(self, urlopen):
        urlopen.side_effect = lambda request, timeout: geoserver([])
        self.client.get(reverse("anp:busca"), {"q": "Candeias"})
        layers = sorted(query_of(c.args[0])["typeNames"] for c in urlopen.call_args_list)
        self.assertEqual(
            layers,
            sorted(
                [
                    "sisroc:well_view_geoanp",
                    "sisroc:field_shp_geoanp",
                    "sisroc:bacias_gishub_db",
                    "sisroc:block_shp_geoanp",
                ]
            ),
        )
        self.client.get(reverse("anp:busca"), {"q": "candeias"})
        self.assertEqual(urlopen.call_count, 4)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid_input(self, urlopen):
        for params in (
            {"q": "a"},
            {"q": "x" * 61},
            {"q": "50%"},
            {"camadas": "dutos"},
            {"camadas": "campos,inexistente"},
        ):
            with self.subTest(params=params):
                self.assertEqual(self.get(**params).status_code, 400)
        urlopen.assert_not_called()

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_anp_down_is_502(self, _urlopen):
        response = self.get()
        self.assertEqual(response.status_code, 502)
        self.assertIn("ANP", response.json()["error"])

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_partial_failure_lists_unavailable_layers(self, urlopen):
        def fake(request, timeout):
            if "well_view" in request.full_url:
                raise urllib.error.URLError("timeout")
            return geoserver([feature(FIELD)])

        urlopen.side_effect = fake
        data = self.get(camadas="pocos,campos").json()
        self.assertEqual(data["indisponiveis"], ["pocos"])
        self.assertEqual(len(data["resultados"]), 1)

    def test_only_get(self):
        self.assertEqual(self.client.post(reverse("anp:busca")).status_code, 405)

    @override_settings(RATE_LIMITS={"anp_busca": "1/m"})
    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_rate_limit(self, urlopen):
        urlopen.return_value = geoserver([])
        self.assertEqual(self.get().status_code, 200)
        self.assertEqual(self.get(q="Taquipe").status_code, 429)


class BasinFieldsApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **params):
        return self.client.get(reverse("anp:campos"), {"bacia": "Recôncavo", **params})

    def test_path(self):
        self.assertEqual(reverse("anp:campos"), "/api/anp/campos/")

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_lists_basin_fields_alphabetically_with_long_cache(self, urlopen):
        urlopen.return_value = geoserver(
            [feature({**FIELD, "NOM_CAMPO": n}) for n in ("TAQUIPE", "ÁGUA GRANDE", "CANDEIAS")]
        )
        data = self.get().json()
        self.assertEqual([r["titulo"] for r in data["resultados"]], ["ÁGUA GRANDE", "CANDEIAS", "TAQUIPE"])
        self.assertTrue(all(r["bbox"] and r["geometria"] for r in data["resultados"]))
        query = query_of(urlopen.call_args.args[0])
        self.assertEqual(query["typeNames"], "sisroc:field_shp_geoanp")
        self.assertEqual(query["CQL_FILTER"], "strStripAccents(NOM_BACIA) ILIKE '%reconcavo%'")
        self.get(bacia="recôncavo")
        self.assertEqual(urlopen.call_count, 1)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid_basin(self, urlopen):
        urlopen.side_effect = lambda request, timeout: geoserver([])
        for bacia in ("", "x", "a%", "Rec' OR '1"):
            with self.subTest(bacia=bacia):
                response = self.get(bacia=bacia)
                if bacia == "Rec' OR '1":
                    # Aspas são aceitas, mas ficam dentro do literal do CQL
                    self.assertEqual(response.status_code, 200)
                    self.assertIn("ILIKE '%rec'' or ''1%'", query_of(urlopen.call_args.args[0])["CQL_FILTER"])
                else:
                    self.assertEqual(response.status_code, 400)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_anp_down_is_502(self, _urlopen):
        self.assertEqual(self.get().status_code, 502)
