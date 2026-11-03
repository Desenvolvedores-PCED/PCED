"""Testes do Agente Geológico: regras iguais às da planilha, modelo aprendido, análise e validação."""

import numpy as np
from django.test import SimpleTestCase

from apps.geoagent.agente import (
    VALIDATION_BY_ID,
    default_agent,
    fmt,
    source_of,
    validation_report,
    weighted_quantile,
)
from apps.geoagent.analogos import AnalogFinder
from apps.geoagent.dataset import complete_intervals, intervals
from apps.geoagent.modelo import ImputationModel
from apps.geoagent.parametros import CATEGORICAL_KEYS, rule_inputs, validate_inputs
from apps.geoagent.regras import TECHNOLOGIES, TECHNOLOGY_BY_ID, apply_rules


def as_batch(entradas: dict) -> dict:
    """Um reservatório completo como lote de um cenário (o formato que as regras leem)."""
    return {
        k: np.array([v], dtype=object if k in CATEGORICAL_KEYS else float)
        for k, v in rule_inputs(entradas).items()
    }


def is_second_eor_version(linha: int, tech: str, param: str) -> bool:
    """Da linha 25 em diante a planilha usa outra versão de duas regras do EOR-CO2 (AUDIT_NOTES)."""
    return linha >= 25 and tech == "eor_co2" and param in ("espessuraReservatorio", "viscosidade")


class RulesTests(SimpleTestCase):
    def test_enough_complete_intervals_to_serve_as_answer_key(self):
        self.assertGreaterEqual(len(complete_intervals()), 25)
        self.assertGreater(len(intervals()), len(complete_intervals()))

    def test_reproduces_every_score_the_spreadsheet_computed(self):
        for interval in complete_intervals():
            batch = as_batch(interval["entradas"])
            for tech in TECHNOLOGIES:
                expected = interval["planilha"][tech.id]["notas"]
                for param, scores in apply_rules(tech, batch).notas.items():
                    if is_second_eor_version(interval["linha"], tech.id, param):
                        continue
                    self.assertEqual(
                        (interval["id"], tech.id, param, float(scores[0])),
                        (interval["id"], tech.id, param, expected[param]),
                    )

    def test_reproduces_total_and_discard_in_first_version_rows(self):
        for interval in (i for i in complete_intervals() if i["linha"] < 25):
            for tech in TECHNOLOGIES:
                result = apply_rules(tech, as_batch(interval["entradas"])).scenario(0)
                self.assertEqual(result["total"], interval["planilha"][tech.id]["total"])
                self.assertEqual(result["descartado"], interval["planilha"][tech.id]["descartado"])

    def test_any_zero_discards(self):
        entradas = {**complete_intervals()[0]["entradas"], "profundidadeM": 500}
        result = apply_rules(TECHNOLOGY_BY_ID["eor_co2"], as_batch(entradas)).scenario(0)
        self.assertTrue(result["descartado"])
        self.assertEqual(result["notas"]["profundidade"], 0)


class HelpersTests(SimpleTestCase):
    def test_weighted_quantile(self):
        self.assertEqual(weighted_quantile(np.array([1.0, 2, 3]), np.array([1.0, 1, 1]), 0.5), 2)
        self.assertEqual(weighted_quantile(np.array([1.0, 2, 3]), np.array([0.0, 0, 1]), 0.1), 3)

    def test_brazilian_number_format(self):
        self.assertEqual(fmt(3000, 0), "3.000")
        self.assertEqual(fmt(10.5), "10,5")
        self.assertEqual(fmt(10.0), "10")

    def test_source_of_each_input(self):
        inputs = {"profundidadeM": 1000, "porosidadePct": {"min": 10, "max": 12}}
        self.assertEqual(source_of(inputs, "profundidadeM"), "medido")
        self.assertEqual(source_of(inputs, "porosidadePct"), "faixa")
        self.assertEqual(source_of(inputs, "fluido"), "desconhecido")

    def test_validates_api_inputs(self):
        self.assertEqual(
            validate_inputs(
                {"profundidadeM": 1200, "porosidadePct": {"min": 15, "max": 10}, "fluido": "gas"}
            ),
            {"profundidadeM": 1200.0, "porosidadePct": {"min": 10.0, "max": 15.0}, "fluido": "gas"},
        )
        with self.assertRaises(ValueError) as ctx:
            validate_inputs({"profundidadeM": -1, "fluido": "lava", "x": 1, "grauApi": True})
        self.assertEqual(set(ctx.exception.args[0]), {"profundidadeM", "fluido", "x", "grauApi"})


class ModelTests(SimpleTestCase):
    def test_learns_basin_relations_with_scikit_learn(self):
        model = default_agent().model
        poro, perm = model.node("porosidadePct"), model.node("permeabilidadeMd")
        self.assertEqual(poro.parents, ("logProfundidade",))
        self.assertIn(poro.algoritmo, ("bayes", "gp"))
        self.assertEqual(set(perm.candidatos), {"bayes", "gp"})
        self.assertGreater(perm.q2, 0)
        # Porosidade cai com a profundidade; permeabilidade sobe com a porosidade
        shallow, deep = poro.predict({"profundidadeM": np.array([500.0, 3000.0])}, 2)[0]
        self.assertGreater(shallow, deep)
        curve = model.permeability_curve(1500, np.array([5.0, 25.0]))
        self.assertGreater(curve[1]["mu"], curve[0]["mu"])

    def test_keeps_known_values_and_draws_ranges_within_limits(self):
        rng = np.random.default_rng(1)
        batch, _ = default_agent().model.sample(
            {"profundidadeM": 1500, "porosidadePct": {"min": 10, "max": 15}}, 200, rng
        )
        self.assertTrue((batch["profundidadeM"] == 1500).all())
        self.assertTrue(((batch["porosidadePct"] >= 10) & (batch["porosidadePct"] <= 15)).all())
        self.assertTrue((batch["permeabilidadeMd"] > 0).all())

    def test_fixed_algorithms_skip_selection(self):
        model = ImputationModel.train(
            intervals(), algorithms=default_agent().model.algorithms(), evaluate=False
        )
        self.assertEqual(model.algorithms(), default_agent().model.algorithms())
        self.assertIsNone(model.node("permeabilidadeMd").q2)


class AnalysisTests(SimpleTestCase):
    def test_with_all_13_inputs_matches_the_spreadsheet(self):
        interval = next(i for i in complete_intervals() if i["linha"] < 25)
        analysis = default_agent().analyze(rule_inputs(interval["entradas"]), samples=200)
        for outcome in analysis["tecnologias"]:
            expected = interval["planilha"][outcome["tech"]["id"]]
            self.assertAlmostEqual(outcome["pGo"], 0 if expected["descartado"] else 1, places=10)
            self.assertEqual(outcome["deterministico"]["total"], expected["total"])
            self.assertEqual(outcome["sensibilidadeDecisao"], [])
        self.assertIn("O resultado é o mesmo da planilha", analysis["leitura"][0])

    def test_missing_data_gives_intermediate_probabilities_and_the_decisive_input(self):
        # Intervalo de Lagoa Verde (linha 31): só profundidade, fluido e porosidade
        analysis = default_agent().analyze(
            {"profundidadeM": 2102, "fluido": "gas", "porosidadePct": 10}, samples=1500
        )
        ng = next(t for t in analysis["tecnologias"] if t["tech"]["id"] == "usg_ng")
        self.assertTrue(0.05 < ng["pGo"] < 0.95)
        self.assertIsNone(ng["deterministico"])
        self.assertTrue(ng["sensibilidadeDecisao"])
        # EOR-CO2 exige óleo: gás medido elimina em todos os cenários
        eor = next(t for t in analysis["tecnologias"] if t["tech"]["id"] == "eor_co2")
        self.assertEqual(eor["pGo"], 0)
        self.assertEqual(next(p for p in eor["parametros"] if p["parametro"] == "fluido")["fonte"], "medido")
        self.assertGreaterEqual(len(analysis["leitura"]), 3)
        self.assertEqual(len(analysis["curvaPermeabilidade"]), 15)

    def test_reproducible_with_same_seed(self):
        inputs = {"profundidadeM": 1200, "fluido": "oleo"}
        a = default_agent().analyze(inputs, samples=500, seed=7)
        b = default_agent().analyze(inputs, samples=500, seed=7)
        self.assertEqual([t["pGo"] for t in a["tecnologias"]], [t["pGo"] for t in b["tecnologias"]])

    def test_a_measured_input_moves_the_estimates_of_missing_ones(self):
        def porosity(perm: float) -> float:
            analysis = default_agent().analyze({"permeabilidadeMd": perm}, samples=2000)
            return next(e for e in analysis["estimativas"] if e["key"] == "porosidadePct")["p50"]

        self.assertGreater(porosity(300), porosity(0.05))


class AnalogTests(SimpleTestCase):
    def test_closest_to_itself_is_itself_and_can_be_excluded(self):
        finder = AnalogFinder(complete_intervals())
        target = complete_intervals()[3]
        self.assertEqual(finder.find(target["entradas"], 3)["analogs"][0]["interval"]["id"], target["id"])
        ids = [a["interval"]["id"] for a in finder.find(target["entradas"], 3, target["id"])["analogs"]]
        self.assertNotIn(target["id"], ids)

    def test_no_inputs_no_analogs(self):
        vote = AnalogFinder(complete_intervals()).find({})
        self.assertEqual(vote["analogs"], [])
        self.assertTrue(all(v is None for v in vote["pGo"].values()))


class ValidationTests(SimpleTestCase):
    def test_hiding_permeability_beats_the_base_rate_guess(self):
        rows = validation_report("perm")["linhas"]
        self.assertEqual(len(rows), len(TECHNOLOGIES))
        ng = next(r for r in rows if r["tech"]["id"] == "usg_ng")
        self.assertLess(ng["brier"], ng["brierBase"])
        for row in rows:
            self.assertGreaterEqual(row["acuracia"], 0.5)
        self.assertEqual(set(VALIDATION_BY_ID), {"perm", "selo", "estrutura", "minimo"})
