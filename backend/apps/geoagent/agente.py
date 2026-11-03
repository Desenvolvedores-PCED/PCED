"""
O Agente Geológico: o que ele faz com um reservatório, com dados completos ou não.

  1. completa os dados que faltam com o modelo aprendido da bacia (ImputationModel),
     sorteando milhares de cenários coerentes com o que se sabe;
  2. passa cada cenário pelas regras Go/No-Go da planilha (regras.py), sem mudar nada nas
     regras;
  3. resume: probabilidade de cada tecnologia passar, faixa da nota de geologia (P10, P50,
     P90), chance de cada parâmetro reprovar, e qual dado desconhecido mais pesa na decisão
     (índice de sensibilidade de primeira ordem);
  4. compara com os intervalos reais mais parecidos (AnalogFinder) e escreve a leitura.

Com os 13 dados conhecidos o resultado é exatamente o da planilha (probabilidade 0 ou 1).
Tudo é determinístico para a mesma semente.

O resultado de `analyze` é o JSON que a API devolve ao painel (chaves em camelCase).
"""

from __future__ import annotations

import math
from functools import cache

import numpy as np

from .analogos import AnalogFinder
from .dataset import complete_intervals, intervals
from .modelo import ImputationModel
from .parametros import INPUT_BY_KEY, INPUT_KEYS, NUMERIC_KEYS, PARAMETER_LABELS, is_range
from .regras import AUDIT_NOTES, MAX_SCORE, TECHNOLOGIES, Technology, apply_rules

#: Semente padrão: data de publicação do artigo (15/07/2022).
DEFAULT_SEED = 20220715
DEFAULT_SAMPLES = 3000
VALIDATION_SAMPLES = 600
SENSITIVITY_BINS = 10
#: Abaixo disso o índice é ruído da amostragem (a entrada não muda o resultado).
SENSITIVITY_FLOOR = 0.02
#: Porosidades (%) em que a curva porosidade × permeabilidade é calculada para o gráfico.
CURVE_POROSITIES = np.linspace(0, 35, 15)


def pct(p: float) -> str:
    return f"{math.floor(p * 100 + 0.5)}%"


def fmt(n: float, digits: int = 1) -> str:
    """Número no formato brasileiro, sem zeros à direita ("1.234,5")."""
    factor = 10**digits
    rounded = math.floor(abs(n) * factor + 0.5) / factor * (1 if n >= 0 else -1)
    text = f"{rounded:,.{digits}f}".rstrip("0").rstrip(".") if digits else f"{rounded:,.0f}"
    return text.replace(",", "_").replace(".", ",").replace("_", ".")


def source_of(inputs: dict, key: str) -> str:
    """De onde vem o valor de uma entrada no caso analisado."""
    value = inputs.get(key)
    if value is None:
        return "desconhecido"
    return "faixa" if is_range(value) else "medido"


def weighted_quantile(values: np.ndarray, weights: np.ndarray, q: float) -> float:
    order = np.argsort(values, kind="stable")
    cumulative = np.cumsum(weights[order])
    index = int(np.searchsorted(cumulative, q * cumulative[-1], side="left"))
    return float(values[order][min(index, len(values) - 1)])


def first_order_index(x: np.ndarray, y: np.ndarray, w: np.ndarray) -> float:
    """
    Índice de sensibilidade de primeira ordem: quanto da variância de y some quando se conhece
    a entrada x (variância das médias de y por faixa de x, dividida pela variância total).
    """
    total = w.sum()
    my = float((w * y).sum() / total)
    vy = float((w * (y - my) ** 2).sum() / total)
    if vy < 1e-9:
        return 0.0
    if x.dtype.kind == "f":
        edges = np.array(
            [weighted_quantile(x, w, (i + 1) / SENSITIVITY_BINS) for i in range(SENSITIVITY_BINS - 1)]
        )
        bins = (x[:, None] > edges[None, :]).sum(axis=1)
    else:
        bins = np.unique(x.astype(str), return_inverse=True)[1]
    bw = np.bincount(bins, weights=w)
    bwy = np.bincount(bins, weights=w * y)
    used = bw > 0
    between = float((bw[used] * (bwy[used] / bw[used] - my) ** 2).sum())
    return min(1.0, between / total / vy)


class GeoAgent:
    def __init__(
        self,
        training: list[dict] | None = None,
        reference: list[dict] | None = None,
        algorithms: dict[str, str] | None = None,
    ):
        self.training = intervals() if training is None else training
        self.model = ImputationModel.train(self.training, algorithms=algorithms, evaluate=algorithms is None)
        self.analog_finder = AnalogFinder(complete_intervals() if reference is None else reference)

    def _scenarios(self, inputs: dict, samples: int, seed: int):
        rng = np.random.default_rng(seed)
        batch, log_weight = self.model.sample(inputs, samples, rng)
        weights = np.exp(log_weight - log_weight.max())
        return batch, weights

    def p_go(
        self, inputs: dict, samples: int = VALIDATION_SAMPLES, seed: int = DEFAULT_SEED
    ) -> dict[str, float]:
        """Só a probabilidade de cada tecnologia passar (usada na validação)."""
        batch, weights = self._scenarios(inputs, samples, seed)
        total = weights.sum()
        return {
            t.id: float((weights * ~apply_rules(t, batch).descartado).sum() / total) for t in TECHNOLOGIES
        }

    def analyze(
        self,
        inputs: dict,
        samples: int = DEFAULT_SAMPLES,
        seed: int = DEFAULT_SEED,
        exclude_id: str | None = None,
    ) -> dict:
        batch, weights = self._scenarios(inputs, samples, seed)
        total_w = float(weights.sum())
        ess = total_w**2 / float((weights**2).sum())

        def avg(values: np.ndarray) -> float:
            return float((values * weights).sum() / total_w)

        tecnologias = [self._technology(t, inputs, batch, weights, avg) for t in TECHNOLOGIES]
        ranking = sorted(tecnologias, key=lambda t: (-t["pGo"], -t["notaEsperada"]))

        estimativas = []
        for key in INPUT_KEYS:
            fonte = source_of(inputs, key)
            fonte = "estimado" if fonte == "desconhecido" else fonte
            values = batch[key]
            if key in NUMERIC_KEYS:
                estimativas.append(
                    {
                        "key": key,
                        "fonte": fonte,
                        "p10": weighted_quantile(values, weights, 0.1),
                        "p50": weighted_quantile(values, weights, 0.5),
                        "p90": weighted_quantile(values, weights, 0.9),
                    }
                )
            else:
                cats = [{"valor": c, "p": avg(values == c)} for c in dict.fromkeys(values.tolist())]
                estimativas.append(
                    {"key": key, "fonte": fonte, "categorias": sorted(cats, key=lambda c: -c["p"])}
                )

        depth = next(e for e in estimativas if e["key"] == "profundidadeM")["p50"]
        analysis = {
            "inputs": inputs,
            "tecnologias": tecnologias,
            "ranking": ranking,
            "estimativas": estimativas,
            "analogos": self.analog_finder.find(inputs, 5, exclude_id),
            "ess": ess,
            "cenarios": samples,
            "semente": seed,
            "conhecidos": len(inputs),
            "curvaPermeabilidade": self.model.permeability_curve(depth, CURVE_POROSITIES),
            "leitura": [],
        }
        analysis["leitura"] = narrate(analysis, len(self.training))
        return analysis

    def _technology(self, tech: Technology, inputs: dict, batch, weights, avg) -> dict:
        result = apply_rules(tech, batch)
        go = (~result.descartado).astype(float)
        totals = result.total

        bins = MAX_SCORE * 2 + 1
        index = np.rint(totals * 2).astype(int)
        share = weights / weights.sum()
        histograma = {
            "aprovado": np.bincount(index[go == 1], weights=share[go == 1], minlength=bins).tolist(),
            "descartado": np.bincount(index[go == 0], weights=share[go == 0], minlength=bins).tolist(),
        }

        parametros = []
        for rule in tech.regras:
            notas = result.notas[rule.parametro]
            sources = [source_of(inputs, k) for k in rule.entradas]
            fonte = "estimado" if "desconhecido" in sources else "faixa" if "faixa" in sources else "medido"
            parametros.append(
                {
                    "parametro": rule.parametro,
                    "nome": PARAMETER_LABELS[rule.parametro],
                    "criterio": rule.criterio,
                    "p0": avg(notas == 0),
                    "pHalf": avg(notas == 0.5),
                    "p1": avg(notas == 1),
                    "esperado": avg(notas),
                    "fonte": fonte,
                }
            )

        needed = list(dict.fromkeys(k for r in tech.regras for k in r.entradas))
        # Sensibilidade: só entradas incertas que as regras desta tecnologia leem
        uncertain = [k for k in needed if source_of(inputs, k) != "medido"]

        def sensitivity(y: np.ndarray) -> list[dict]:
            items = [
                {"key": k, "label": INPUT_BY_KEY[k].label, "indice": first_order_index(batch[k], y, weights)}
                for k in uncertain
            ]
            return sorted((s for s in items if s["indice"] >= SENSITIVITY_FLOOR), key=lambda s: -s["indice"])

        all_known = all(source_of(inputs, k) == "medido" for k in needed)
        return {
            "tech": tech.info(),
            "pGo": avg(go),
            "notaEsperada": avg(totals),
            "p10": weighted_quantile(totals, weights, 0.1),
            "p50": weighted_quantile(totals, weights, 0.5),
            "p90": weighted_quantile(totals, weights, 0.9),
            "histograma": histograma,
            "parametros": parametros,
            "sensibilidadeDecisao": sensitivity(go),
            "sensibilidadeNota": sensitivity(totals),
            "deterministico": result.scenario(0) if all_known else None,
        }


def narrate(a: dict, training_size: int) -> list[str]:
    """A leitura do agente em frases curtas (o que um geólogo diria olhando o painel)."""
    total = len(INPUT_KEYS)
    lines: list[str] = []
    missing = total - a["conhecidos"]

    if missing == 0:
        lines.append(
            f"O caso tem os {total} dados geológicos. O resultado é o mesmo da planilha, sem incerteza."
        )
    else:
        rest = "O dado restante foi estimado" if missing == 1 else f"Os {missing} restantes foram estimados"
        lines.append(
            f"O caso tem {a['conhecidos']} de {total} dados geológicos. {rest} "
            f"em {fmt(a['cenarios'], 0)} cenários, com o modelo aprendido de {training_size} "
            "intervalos do Recôncavo."
        )

    best = a["ranking"][0] if a["ranking"] else None
    if best and best["pGo"] >= 0.01:
        lines.append(
            f"A tecnologia mais indicada é {best['tech']['sigla']}. Ela passa no Go/No-Go de geologia em "
            f"{pct(best['pGo'])} dos cenários, com nota mediana de {fmt(best['p50'])} em {MAX_SCORE}."
        )
    else:
        lines.append("Nenhuma tecnologia passa no Go/No-Go de geologia em pelo menos 1% dos cenários.")

    certain_out = [t for t in a["tecnologias"] if t["pGo"] < 0.01]
    if certain_out:
        causes = []
        for t in certain_out:
            cause = [p["nome"].lower() for p in t["parametros"] if p["p0"] > 0.99][:2]
            causes.append(f"{t['tech']['sigla']} ({' e '.join(cause)})" if cause else t["tech"]["sigla"])
        lines.append(f"Descartadas em praticamente todos os cenários: {'; '.join(causes)}.")

    decisive = next(
        (t for t in a["ranking"] if 0.1 <= t["pGo"] <= 0.9 and t["sensibilidadeDecisao"]),
        None,
    )
    if decisive:
        top = decisive["sensibilidadeDecisao"][0]
        lines.append(
            f"Para {decisive['tech']['sigla']}, o dado que mais decide é {top['label'].lower()}: "
            f"sozinho, ele explica {pct(top['indice'])} da incerteza sobre passar ou não. "
            "É o primeiro dado a medir."
        )

    analogos = a["analogos"]
    if best and analogos["analogs"]:
        vote = analogos["pGo"][best["tech"]["id"]]
        names = ", ".join(list(dict.fromkeys(x["interval"]["campo"] for x in analogos["analogs"]))[:3])
        agree = abs(vote - best["pGo"]) <= 0.25
        lines.append(
            f"Entre os intervalos reais mais parecidos ({names}), {pct(vote)} passam em "
            f"{best['tech']['sigla']}. "
            + (
                "Os análogos confirmam a estimativa."
                if agree
                else "Os análogos divergem: vale olhar os dados com cuidado."
            )
        )

    if missing > 0 and a["ess"] < a["cenarios"] * 0.05:
        lines.append(
            "Os dados conhecidos fogem do padrão da bacia, então poucos cenários ficam coerentes com eles. "
            "Trate as probabilidades como indicativas."
        )

    unknown_structure = [k for k in ("falhas", "fraturas") if a["inputs"].get(k) is None]
    if unknown_structure:
        lines.append(
            f"Sem informação de {' e '.join(unknown_structure)}, "
            "o agente usa a frequência da bacia, onde quase todos os intervalos estudados são intactos."
        )
    return lines


#: Cenários de validação: quais dados esconder de cada intervalo completo.
VALIDATION_SCENARIOS: tuple[dict, ...] = (
    {"id": "perm", "label": "Sem permeabilidade", "hide": ("permeabilidadeMd",)},
    {
        "id": "selo",
        "label": "Sem dados do selo",
        "hide": ("seloLitologia", "seloEspessuraM", "informacaoCriticaSelo"),
    },
    {
        "id": "estrutura",
        "label": "Sem litologias, falhas e fraturas",
        "hide": ("seloLitologia", "reservatorioLitologia", "falhas", "fraturas", "informacaoCriticaSelo"),
    },
    {
        "id": "minimo",
        "label": "Só profundidade, porosidade e fluido",
        "hide": tuple(k for k in INPUT_KEYS if k not in ("profundidadeM", "porosidadePct", "fluido")),
    },
)
VALIDATION_BY_ID = {s["id"]: s for s in VALIDATION_SCENARIOS}


@cache
def default_agent() -> GeoAgent:
    """Agente treinado com todos os intervalos (treinado uma vez por processo)."""
    return GeoAgent()


def cross_validate(hide: tuple[str, ...], items: list[dict] | None = None, samples: int = VALIDATION_SAMPLES):
    """
    Validação deixa-um-fora: para cada intervalo completo, treina o agente sem ele, esconde os
    dados do cenário e compara a probabilidade prevista com o resultado real da planilha.

    O algoritmo de cada propriedade é o escolhido pelo agente completo (refazer a escolha a
    cada rodada multiplicaria o tempo sem mudar o que se quer medir: a qualidade da previsão).
    """
    items = intervals() if items is None else items
    complete = complete_intervals(items)
    algorithms = default_agent().model.algorithms()
    predictions = []
    for target in complete:
        training = [i for i in items if i["id"] != target["id"]]
        reference = [i for i in complete if i["id"] != target["id"]]
        agent = GeoAgent(training, reference, algorithms=algorithms)
        inputs = {k: v for k, v in target["entradas"].items() if k in INPUT_KEYS and k not in hide}
        predictions.append((target, agent.p_go(inputs, samples), reference))

    rows = []
    for tech in TECHNOLOGIES:
        brier = brier_base = hits = approved = 0.0
        for target, p_go, reference in predictions:
            truth = 0 if target["planilha"][tech.id]["descartado"] else 1
            p = p_go[tech.id]
            base = sum(not i["planilha"][tech.id]["descartado"] for i in reference) / len(reference)
            brier += (p - truth) ** 2
            brier_base += (base - truth) ** 2
            hits += 1 if (1 if p >= 0.5 else 0) == truth else 0
            approved += truth
        n = len(predictions)
        rows.append(
            {
                "tech": tech.info(),
                "brier": brier / n,
                "brierBase": brier_base / n,
                "skill": 1 - brier / brier_base if brier_base > 1e-9 else None,
                "acuracia": hits / n,
                "aprovados": int(approved),
            }
        )
    return rows


@cache
def validation_report(scenario_id: str) -> dict:
    """Validação de um cenário (determinística; calculada uma vez por processo)."""
    scenario = VALIDATION_BY_ID[scenario_id]
    return {"cenario": scenario["id"], "label": scenario["label"], "linhas": cross_validate(scenario["hide"])}


def metadata() -> dict:
    """O que o painel precisa para montar a tela: intervalos, regras e o resumo do modelo."""
    agent = default_agent()
    return {
        "fonte": "aplicacao_ut.xlsx, aba Register (Câmara & Gálvez-Martos, 2022). Dados abertos da ANP.",
        "intervalos": agent.training,
        "tecnologias": [
            {**t.info(), "criterios": {r.parametro: r.criterio for r in t.regras}} for t in TECHNOLOGIES
        ],
        "notasAuditoria": list(AUDIT_NOTES),
        "modelo": {
            "intervalosTreino": len(agent.training),
            "intervalosReferencia": len(agent.analog_finder.reference),
            "semente": DEFAULT_SEED,
            "cenarios": DEFAULT_SAMPLES,
            **agent.model.summary(),
        },
        "cenariosValidacao": [{"id": s["id"], "label": s["label"]} for s in VALIDATION_SCENARIOS],
    }
