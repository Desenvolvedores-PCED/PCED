"""Testes da busca, dos filtros e do detalhe das camadas da ANP (WFS simulado, sem rede)."""

import io
import json
import urllib.error
import urllib.parse
from unittest import mock

from django.core.cache import cache
from django.http import QueryDict
from django.test import SimpleTestCase, override_settings
from django.urls import reverse

from apps.anp import busca, filtros, reservatorios
from apps.anp.filtros import MODALIDADES

FIELD = {
    "NOM_CAMPO": "CANDEIAS",
    "ETAPA": "Produção",
    "FLUIDO_PRI": "ÓLEO",
    "OPERADOR_C": "3R Candeias  S.A.",
    "NOM_BACIA": "Recôncavo",
    "DAT_DESCOB": "26/11/1941",
}
WELL = {
    "name": "7-TQ-68-BA",
    "poco_id": 120517,
    "campo_nome": "TAQUIPE",
    "bacia_nome": "Recôncavo",
    "categoria": "pioneiro",
    "nome_ambiente": "Terra",
    "profundidade": 995.4,
    "json": "{...}",
}
SQUARE = [[-38.5, -12.7], [-38.4, -12.7], [-38.4, -12.6], [-38.5, -12.6], [-38.5, -12.7]]
BASIN_BOX = [-39.0, -13.4, -37.7, -11.6]


def feature(properties, geometry=None, fid="field_shp_geoanp.35"):
    return {
        "type": "Feature",
        "id": fid,
        "properties": properties,
        "geometry": geometry or {"type": "MultiPolygon", "coordinates": [[SQUARE]]},
    }


def well(**extra):
    return feature({**WELL, **extra}, {"type": "Point", "coordinates": [-38.468, -12.4174]}, fid="fid--x")


def query_of(request) -> dict:
    return {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(request.full_url).query).items()}


def response(body):
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    return mock.MagicMock(**{"__enter__.return_value": io.BytesIO(data)})


def collection(features, total=None):
    return {
        "type": "FeatureCollection",
        "features": features,
        "numberMatched": len(features) if total is None else total,
    }


def fake_anp(pages=None, hits=7):
    """
    urlopen falso: GetFeature devolve `pages[typeNames]` (ou nada), resultType=hits devolve `hits`,
    GetPropertyValue devolve valores fixos e a camada de bacias devolve um polígono do Recôncavo.
    Devolve também a lista de consultas feitas.
    """
    pages = pages or {}
    calls = []

    def urlopen(request, timeout):
        query = query_of(request)
        calls.append(query)
        if query.get("resultType") == "hits":
            return response(f'<wfs:FeatureCollection numberMatched="{hits}" />'.encode())
        if query.get("request") == "GetPropertyValue":
            return response(
                b"<wfs:ValueCollection><wfs:member><a:v>pioneiro</a:v></wfs:member>"
                b"<wfs:member><a:v>pioneiro</a:v></wfs:member><wfs:member><a:v>Est&#xE7;</a:v></wfs:member>"
                b"<wfs:member><a:v/></wfs:member></wfs:ValueCollection>"
            )
        if query["typeNames"] == "sisroc:bacias_gishub_db":
            line = {"type": "LineString", "coordinates": [BASIN_BOX[:2], BASIN_BOX[2:]]}
            return response(collection([feature({"name": "Bacia do Recôncavo_Terra"}, line)]))
        return response(pages.get(query["typeNames"], collection([])))

    return urlopen, calls


def params(**kwargs):
    q = QueryDict(mutable=True)
    for key, value in kwargs.items():
        q[key.replace("__", ".")] = value
    return q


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

    def test_basin_display_name(self):
        self.assertEqual(busca.basin_display_name("Bacia do Recôncavo_Terra"), "Recôncavo")
        self.assertEqual(busca.basin_display_name("Bacia de Tucano Sul"), "Tucano Sul")
        self.assertEqual(busca.basin_display_name("Bacia Potiguar_Mar"), "Potiguar")


class FilterParsingTests(SimpleTestCase):
    def parse(self, **kwargs):
        return filtros.parse_filters(params(**kwargs), {"q", "camadas"})

    def test_each_type(self):
        parsed = self.parse(
            q="x",
            pocos__categoria="pioneiro",
            pocos__profundidade_min="500",
            pocos__profundidade_max="1500.5",
            pocos__perfuracao_min="1960",
            dutos__fluido="gas",
        )
        self.assertEqual(
            parsed,
            {
                "pocos": {
                    "categoria": "pioneiro",
                    "profundidade": (500.0, 1500.5),
                    "perfuracao": (1960, None),
                },
                "dutos": {"fluido": "gas"},
            },
        )

    def test_empty_range_is_ignored(self):
        self.assertEqual(self.parse(pocos__profundidade_min="", pocos__profundidade_max=""), {})

    def test_invalid_values(self):
        cases = [
            {"pocos__profundidade_min": "abc"},
            {"pocos__profundidade_min": "nan"},
            {"pocos__profundidade_min": "99999999"},
            {"pocos__profundidade_min": "900", "pocos__profundidade_max": "100"},
            {"pocos__perfuracao_min": "1960.5"},
            {"pocos__perfuracao_min": "1800"},
            {"pocos__categoria": "  "},
            {"pocos__categoria": "x" * 121},
            {"pocos__categoria": "a\nb"},
            {"dutos__fluido": "agua"},
        ]
        for case in cases:
            with self.subTest(case=case), self.assertRaises(filtros.InvalidFilter):
                self.parse(**case)

    def test_unknown_filters_are_rejected(self):
        for case in (
            {"pocos__inexistente": "x"},
            {"xyz__categoria": "x"},
            {"CQL_FILTER": "INCLUDE"},
            {"pocos__categoria_min": "1"},
            {"pocos__profundidade": "1"},
            {"campos__categoria": "x"},
        ):
            with self.subTest(case=case), self.assertRaises(filtros.InvalidFilter):
                self.parse(**case)

    def test_page(self):
        self.assertEqual(filtros.parse_page(params()), (1, 20))
        self.assertEqual(filtros.parse_page(params(pagina="3", limite="50")), (3, 50))
        for case in ({"pagina": "0"}, {"limite": "51"}, {"limite": "x"}, {"pagina": "201"}):
            with self.subTest(case=case), self.assertRaises(filtros.InvalidFilter):
                filtros.parse_page(params(**case))

    def test_item_id(self):
        pocos, dutos = MODALIDADES["pocos"], MODALIDADES["dutos"]
        self.assertEqual(filtros.parse_item_id(pocos, "0:120517")[2], "120517")
        self.assertEqual(filtros.parse_item_id(dutos, "4:GASODUTOS_TRANSPORTE.544")[0], 4)
        for mod, raw in (
            (pocos, "0:abc"),
            (pocos, "1:1"),
            (pocos, "120517"),
            (dutos, "0:x' OR '1"),
            (MODALIDADES["instalacoes"], "2:1"),  # terminais: só no WMS
        ):
            with self.subTest(raw=raw), self.assertRaises(filtros.InvalidFilter):
                filtros.parse_item_id(mod, raw)


class CqlTests(SimpleTestCase):
    def test_single_quote_is_doubled(self):
        self.assertEqual(busca.cql_literal("d'avila"), "'d''avila'")

    def test_choice_injection_stays_inside_the_literal(self):
        filtro = MODALIDADES["pocos"].filtro("categoria")
        cql = filtros.filter_cql(filtro, "x' OR '1'='1")
        self.assertEqual(cql, "categoria = 'x'' OR ''1''=''1'")
        outside = cql.replace("''", "").split("'")[::2]
        self.assertNotIn("OR", "".join(outside))

    def test_ranges(self):
        pocos, campos = MODALIDADES["pocos"], MODALIDADES["campos"]
        self.assertEqual(
            filtros.filter_cql(pocos.filtro("profundidade"), (500.0, 1500.5)),
            "profundidade >= 500 AND profundidade <= 1500.5",
        )
        self.assertEqual(
            filtros.filter_cql(pocos.filtro("perfuracao"), (1960, 1965)),
            "data_inicio >= '1960-01-01' AND data_inicio < '1966-01-01'",
        )
        self.assertEqual(
            filtros.filter_cql(campos.filtro("inicio_producao"), (None, 2000)),
            "parseInt(strSubstring(DAT_INICIO, 6, 10)) <= 2000",
        )

    def test_text_filter(self):
        filtro = filtros.Filtro("bloco", "Bloco", filtros.TEXTO, "bloco")
        self.assertEqual(filtros.filter_cql(filtro, "tq'"), "strStripAccents(bloco) ILIKE '%tq''%'")

    def test_basin_restriction_by_attribute_name_or_box(self):
        pocos, bacias, sismica = MODALIDADES["pocos"], MODALIDADES["bacias"], MODALIDADES["sismica"]
        self.assertEqual(
            filtros.basin_cql(pocos, pocos.subcamadas[0], "Recôncavo", None),
            "strStripAccents(bacia_nome) ILIKE 'reconcavo'",
        )
        self.assertIn(
            "ILIKE '% reconcavo_terra'", filtros.basin_cql(bacias, bacias.subcamadas[0], "Recôncavo", None)
        )
        self.assertEqual(
            filtros.basin_cql(sismica, sismica.subcamadas[1], "Recôncavo", [-39.1, -13.4, -37.7, -11.6]),
            "BBOX(SHAPE,-39.1,-13.4,-37.7,-11.6,'EPSG:4326')",
        )

    def test_build_cql_combines_basin_text_reservoir_and_filters(self):
        pocos = MODALIDADES["pocos"]
        cql = filtros.build_cql(
            pocos,
            pocos.subcamadas[0],
            text="taquipe",
            filters={"categoria": "pioneiro", "profundidade": (None, 1000)},
            basin_part="B",
        )
        self.assertEqual(
            cql,
            "B AND (strStripAccents(name) ILIKE '%taquipe%' OR strStripAccents(campo_nome) ILIKE '%taquipe%')"
            " AND categoria = 'pioneiro' AND profundidade <= 1000",
        )
        campos = MODALIDADES["campos"]
        cql = filtros.build_cql(
            campos, campos.subcamadas[0], text="sergi", filters={}, basin_part=None, extra_names=("miranga",)
        )
        self.assertIn("OR strStripAccents(NOM_CAMPO) ILIKE 'miranga'", cql)
        empty = filtros.build_cql(campos, campos.subcamadas[0], text=None, filters={}, basin_part=None)
        self.assertEqual(empty, "INCLUDE")

    def test_subcamada_filters_choose_layers(self):
        dutos = MODALIDADES["dutos"]
        names = [s.wfs for _, s in filtros.selected_subs(dutos, {"fluido": "gas", "tipo": "transporte"})]
        self.assertEqual(names, ["geoanp:gasodutos_de_transporte"])
        self.assertEqual(len(filtros.selected_subs(dutos, {})), 5)
        # Terminais não entram na busca
        self.assertEqual(len(filtros.selected_subs(MODALIDADES["instalacoes"], {})), 2)


class GeometryTests(SimpleTestCase):
    def test_simplify_and_bbox(self):
        line = {"type": "LineString", "coordinates": [[-38.0, -12.0], [-37.5, -12.0], [-37.0, -12.0]]}
        self.assertEqual(busca.simplify(line)["coordinates"], [[-38.0, -12.0], [-37.0, -12.0]])
        self.assertEqual(busca.bbox(line), [-38.0, -12.0, -37.0, -12.0])

    def test_3d_coordinates_lose_z(self):
        line = {
            "type": "MultiLineString",
            "coordinates": [[[-38.0, -12.0, 5], [-37.5, -12.1, 5], [-37.0, -12.0, 0]]],
        }
        self.assertEqual(busca.simplify(line, 0.5)["coordinates"], [[[-38.0, -12.0], [-37.0, -12.0]]])


class ReservoirTests(SimpleTestCase):
    def test_match_formations(self):
        rows = [
            ("Campo de Miranga", "Sergi e Água Grande"),
            ("Campo de Taquipe", "Taquipe e Ilhas"),
            ("X", ""),
        ]
        self.assertEqual(reservatorios.match_formations("sergi", rows), {"miranga": "Sergi e Água Grande"})
        self.assertEqual(
            reservatorios.match_formations("agua grande", rows), {"miranga": "Sergi e Água Grande"}
        )
        self.assertEqual(reservatorios.match_formations("pojuca", rows), {})


@mock.patch("apps.anp.reservatorios.fields_by_formation", return_value={})
class SearchApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **kwargs):
        return self.client.get(reverse("anp:busca"), {k.replace("__", "."): v for k, v in kwargs.items()})

    def test_path(self, _res):
        self.assertEqual(reverse("anp:busca"), "/api/anp/busca/")

    def test_groups_with_formatted_items(self, _res):
        fake, calls = fake_anp({"sisroc:field_shp_geoanp": collection([feature(FIELD)], total=3)})
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            response = self.get(q="Candeias", camadas="campos")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["indisponiveis"], [])
        self.assertEqual(data["bacia"], "Recôncavo")
        group = data["grupos"][0]
        self.assertEqual((group["modalidade"], group["rotulo"], group["total"]), ("campos", "Campos", 3))
        item = group["itens"][0]
        self.assertEqual(item["id"], "0:field_shp_geoanp.35")
        self.assertEqual(item["titulo"], "CANDEIAS")
        self.assertEqual(item["tipo"], "Campo de produção")
        self.assertEqual(item["subtitulo"], "3R Candeias  S.A. • Recôncavo")
        self.assertEqual(item["selos"], ["ÓLEO", "Produção"])
        self.assertEqual(item["bbox"], [-38.5, -12.7, -38.4, -12.6])
        self.assertEqual(item["geometria"]["type"], "MultiPolygon")
        self.assertEqual(item["atributos"][0], {"chave": "ETAPA", "rotulo": "Etapa", "valor": "Produção"})

        query = calls[-1]
        self.assertEqual(query["typeNames"], "sisroc:field_shp_geoanp")
        self.assertEqual(query["sortBy"], "NOM_CAMPO ASC")
        self.assertIn("strStripAccents(NOM_CAMPO) ILIKE '%candeias%'", query["CQL_FILTER"])
        self.assertIn("strStripAccents(NOM_BACIA) ILIKE 'reconcavo'", query["CQL_FILTER"])

    def test_filters_paging_and_no_text(self, _res):
        fake, calls = fake_anp({"sisroc:well_view_geoanp": collection([well()], total=128)})
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(
                camadas="pocos",
                pocos__categoria="pioneiro",
                pocos__profundidade_min="500",
                pagina="3",
                limite="10",
            ).json()
        group = data["grupos"][0]
        self.assertEqual((group["total"], group["pagina"], group["limite"]), (128, 3, 10))
        self.assertEqual(group["itens"][0]["id"], "0:120517")
        self.assertNotIn('"json"', json.dumps(data))
        query = calls[-1]
        self.assertEqual((query["startIndex"], query["count"]), ("20", "10"))
        self.assertEqual(
            query["CQL_FILTER"],
            "strStripAccents(bacia_nome) ILIKE 'reconcavo'"
            " AND categoria = 'pioneiro' AND profundidade >= 500",
        )

    def test_focus_counts_other_modalities_with_hits(self, _res):
        fake, calls = fake_anp({"sisroc:well_view_geoanp": collection([well()], total=1)}, hits=4)
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(camadas="pocos,blocos", foco="pocos").json()
        totals = {g["modalidade"]: (g["total"], len(g["itens"])) for g in data["grupos"]}
        self.assertEqual(totals, {"pocos": (1, 1), "blocos": (4, 0)})
        self.assertTrue(any(c.get("resultType") == "hits" and "block" in c["typeNames"] for c in calls))

    def test_layers_without_basin_use_the_basin_box(self, _res):
        fake, calls = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.get(camadas="sismica", sismica__dimensao="3d")
        searches = [c for c in calls if c.get("typeNames") == "sisroc:sismica3d_view_geoanp"]
        self.assertEqual(len(searches), 1)
        self.assertEqual(searches[0]["CQL_FILTER"], "BBOX(SHAPE,-39,-13.4,-37.7,-11.6,'EPSG:4326')")
        self.assertFalse(any(c.get("typeNames") == "sisroc:sismica2d_view_geoanp" for c in calls))

    def test_many_sublayers_are_merged_and_paged(self, _res):
        def duto(name, fid):
            line = {"type": "LineString", "coordinates": SQUARE}
            return feature({"DUTO": name, "NOME": name, "NOME_DUTO": name}, line, fid)

        pages = {
            "geoanp:oleodutos_de_escoamento": collection([duto("B", "o.1"), duto("D", "o.2")]),
            "geoanp:gasodutos_de_transporte": collection([duto("A", "g.1"), duto("C", "g.2")]),
        }
        fake, _ = fake_anp(pages)
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(camadas="dutos", limite="2", pagina="2").json()
        group = data["grupos"][0]
        self.assertEqual(group["total"], 4)
        self.assertEqual([i["titulo"] for i in group["itens"]], ["C", "D"])
        self.assertEqual(group["itens"][0]["tipo"], "Gasoduto de transporte")
        self.assertEqual(group["itens"][0]["id"], "4:g.2")

    def test_reservoir_leads_to_fields(self, res):
        res.return_value = {"miranga": "Sergi e Água Grande"}
        fake, calls = fake_anp(
            {"sisroc:field_shp_geoanp": collection([feature({**FIELD, "NOM_CAMPO": "MIRANGA"})])}
        )
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(q="Sergi", camadas="campos,pocos", foco="campos").json()
        res.assert_called_once_with("sergi")
        item = data["grupos"][0]["itens"][0]
        self.assertEqual(item["motivo"], "Reservatório: Sergi e Água Grande")
        field_query = next(c for c in calls if c.get("typeNames") == "sisroc:field_shp_geoanp")
        self.assertIn("OR strStripAccents(NOM_CAMPO) ILIKE 'miranga'", field_query["CQL_FILTER"])

    def test_cache(self, _res):
        fake, calls = fake_anp({"sisroc:field_shp_geoanp": collection([feature(FIELD)])})
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.get(q="Candeias", camadas="campos")
            first = len(calls)
            self.get(q="candeias", camadas="campos")
        self.assertEqual(len(calls), first)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid_input(self, urlopen, _res):
        for kwargs in (
            {"q": "a"},
            {"q": "50%"},
            {"camadas": "inexistente"},
            {"pocos__inexistente": "1"},
            {"CQL_FILTER": "INCLUDE"},
            {"limite": "500"},
            {"foco": "blocos", "camadas": "pocos"},
            {"bacia": "x"},
        ):
            with self.subTest(kwargs=kwargs):
                self.assertEqual(self.get(**kwargs).status_code, 400)
        urlopen.assert_not_called()

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_anp_down_is_502(self, _urlopen, _res):
        response = self.get(camadas="campos")
        self.assertEqual(response.status_code, 502)
        self.assertIn("ANP", response.json()["error"])

    def test_partial_failure_lists_unavailable_modalities(self, _res):
        fake, _ = fake_anp({"sisroc:field_shp_geoanp": collection([feature(FIELD)])})

        def flaky(request, timeout):
            if "well_view" in request.full_url:
                raise urllib.error.URLError("timeout")
            return fake(request, timeout)

        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=flaky):
            data = self.get(camadas="pocos,campos").json()
        self.assertEqual(data["indisponiveis"], ["pocos"])
        self.assertEqual([g["modalidade"] for g in data["grupos"]], ["campos"])

    def test_only_get(self, _res):
        self.assertEqual(self.client.post(reverse("anp:busca")).status_code, 405)

    @override_settings(RATE_LIMITS={"anp_busca": "1/m"})
    def test_rate_limit(self, _res):
        fake, _ = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.assertEqual(self.get(camadas="campos").status_code, 200)
            self.assertEqual(self.get(camadas="blocos").status_code, 429)


class FiltersApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **kwargs):
        return self.client.get(reverse("anp:filtros"), kwargs)

    def test_choice_options_come_from_wfs_and_are_cached(self):
        fake, calls = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(camada="pocos").json()
            first = len(calls)
            self.get(camada="pocos")
        self.assertEqual(len(calls), first)
        by_key = {f["chave"]: f for f in data["filtros"]}
        self.assertEqual(
            by_key["categoria"]["opcoes"],
            [
                {"valor": "pioneiro", "rotulo": "pioneiro", "total": 2},
                {"valor": "Estç", "rotulo": "Estç", "total": 1},
            ],
        )
        self.assertEqual(by_key["profundidade"]["tipo"], "intervalo_numero")
        self.assertEqual((by_key["perfuracao"]["min"], by_key["perfuracao"]["max"]), (1900, 2100))
        self.assertEqual(data["bacias"], ["Recôncavo"])
        values = [c for c in calls if c.get("request") == "GetPropertyValue"]
        self.assertIn("categoria", {c["valueReference"] for c in values})
        self.assertTrue(all("ILIKE 'reconcavo'" in c["CQL_FILTER"] for c in values))

    def test_subcamada_filters_have_fixed_options(self):
        fake, _ = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(camada="dutos").json()
        self.assertEqual(data["filtros"][0]["tipo"], "escolha")
        self.assertEqual([o["valor"] for o in data["filtros"][0]["opcoes"]], ["oleo", "gas"])

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid(self, urlopen):
        self.assertEqual(self.get(camada="x").status_code, 400)
        self.assertEqual(self.get(camada="pocos", bacia="%").status_code, 400)
        urlopen.assert_not_called()

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_anp_down_is_502(self, _urlopen):
        self.assertEqual(self.get(camada="pocos").status_code, 502)

    @override_settings(RATE_LIMITS={"anp_filtros": "1/m"})
    def test_rate_limit(self):
        fake, _ = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.assertEqual(self.get(camada="dutos").status_code, 200)
            self.assertEqual(self.get(camada="dutos").status_code, 429)


class ItemApiTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def get(self, **kwargs):
        return self.client.get(reverse("anp:item"), kwargs)

    def test_numeric_id_uses_the_id_attribute_and_returns_all_attributes(self):
        fake, calls = fake_anp(
            {"sisroc:well_view_geoanp": collection([well(cadastro="2024", tipo_grupo="producao")])}
        )
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            data = self.get(camada="pocos", id="0:120517").json()
        self.assertEqual(calls[-1]["CQL_FILTER"], "poco_id = 120517")
        item = data["item"]
        self.assertEqual((item["id"], item["titulo"]), ("0:120517", "7-TQ-68-BA"))
        keys = [a["chave"] for a in item["atributos"]]
        self.assertIn("tipo_grupo", keys)  # fora da lista de present(): só no detalhe completo
        self.assertNotIn("json", keys)
        self.assertEqual(item["geometria"]["type"], "Point")

    def test_fid_id_uses_resource_id(self):
        fake, calls = fake_anp({"sisroc:field_shp_geoanp": collection([feature(FIELD)])})
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.assertEqual(self.get(camada="campos", id="0:field_shp_geoanp.35").status_code, 200)
        self.assertEqual(calls[-1]["resourceId"], "field_shp_geoanp.35")
        self.assertNotIn("CQL_FILTER", calls[-1])

    def test_not_found_is_404(self):
        fake, _ = fake_anp()
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.assertEqual(self.get(camada="campos", id="0:field_shp_geoanp.999").status_code, 404)

    @mock.patch("apps.anp.cliente.urllib.request.urlopen")
    def test_invalid(self, urlopen):
        for kwargs in (
            {"camada": "x", "id": "0:1"},
            {"camada": "pocos", "id": "0:1 OR 1=1"},
            {"camada": "pocos"},
        ):
            with self.subTest(kwargs=kwargs):
                self.assertEqual(self.get(**kwargs).status_code, 400)
        urlopen.assert_not_called()

    @mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=urllib.error.URLError("x"))
    def test_anp_down_is_502(self, _urlopen):
        self.assertEqual(self.get(camada="pocos", id="0:1").status_code, 502)

    @override_settings(RATE_LIMITS={"anp_item": "1/m"})
    def test_rate_limit(self):
        fake, _ = fake_anp({"sisroc:well_view_geoanp": collection([well()])})
        with mock.patch("apps.anp.cliente.urllib.request.urlopen", side_effect=fake):
            self.assertEqual(self.get(camada="pocos", id="0:1").status_code, 200)
            self.assertEqual(self.get(camada="pocos", id="0:2").status_code, 429)
