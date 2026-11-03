"""
Regras Go/No-Go de Geologia das seis tecnologias subterrâneas (UT), transcritas fórmula a
fórmula da aba "Register" da planilha aplicacao_ut.xlsx (Câmara & Gálvez-Martos, 2022).

Cada parâmetro vale 1 (atende), 0,5 (incerto ou parcialmente adequado) ou 0 (não atende).
Um zero descarta o reservatório para aquela tecnologia; a nota de geologia é a soma dos 12
parâmetros (máximo 12).

As regras foram mantidas iguais às da planilha, inclusive nos pontos que parecem erro de
digitação: os testes conferem as notas contra as que a própria planilha calculou. Esses
pontos estão em AUDIT_NOTES e aparecem no painel do agente.

As regras são vetorizadas: recebem um "lote" de reservatórios (dicionário de arrays numpy,
um valor por cenário) e devolvem a nota de cada cenário de uma vez.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass

import numpy as np

Batch = Mapping[str, np.ndarray]

MAX_SCORE = 12


@dataclass(frozen=True)
class Rule:
    parametro: str
    #: Entradas que a regra lê.
    entradas: tuple[str, ...]
    #: Critério em português, como aparece na tabela.
    criterio: str
    avaliar: Callable[[Batch], np.ndarray]


@dataclass(frozen=True)
class Technology:
    id: str
    sigla: str
    nome: str
    #: Estágio tecnológico (Van Gessel et al., 2017, Fig. 1 do artigo).
    maturidade: str
    regras: tuple[Rule, ...]

    def info(self) -> dict:
        """Dados da tecnologia para a API (sem as funções das regras)."""
        return {"id": self.id, "sigla": self.sigla, "nome": self.nome, "maturidade": self.maturidade}


def _one_of(key: str, accepted: tuple[str, ...]) -> Callable[[Batch], np.ndarray]:
    return lambda s: np.isin(s[key], accepted).astype(float)


def _pick(*branches: tuple[np.ndarray, float], default: float) -> np.ndarray:
    """Primeira condição verdadeira define a nota (como os SE aninhados da planilha)."""
    conditions = [np.asarray(c, dtype=bool) for c, _ in branches]
    return np.select(conditions, [v for _, v in branches], default=default).astype(float)


#: Selos aceitos por EOR-CO2, CAES, USG NG e USG H2.
SEALS = ("Salt", "Shale", "Claystone", "Magmatic not fractured", "Sandstone")
SEALS_TEXT = "folhelho, argilito, sal, magmática não fraturada ou arenito"

UNFAULTED = Rule("falhas", ("falhas",), "sem falhas", lambda s: (s["falhas"] == "Unfaulted").astype(float))
UNFRACTURED = Rule(
    "fraturas", ("fraturas",), "sem fraturas", lambda s: (s["fraturas"] == "No fracture").astype(float)
)


def _informative(parametro: str, key: str) -> Rule:
    """Parâmetro que a planilha só registra (qualquer valor informado vale 1)."""
    return Rule(parametro, (key,), "qualquer valor (só registro)", lambda s: np.ones(len(s[key])))


# Em EOR-CO2 e USG NG, o parâmetro "espessura do selo" da planilha lê a coluna N
# ("algum problema relatado no selo?"), não a espessura (coluna M).
SEAL_ISSUE = Rule(
    "seloEspessura",
    ("informacaoCriticaSelo",),
    "sem problema relatado no selo (a planilha lê a coluna N)",
    lambda s: (s["informacaoCriticaSelo"] == "No").astype(float),
)

TECHNOLOGIES: tuple[Technology, ...] = (
    Technology(
        "eor_co2",
        "EOR-CO2",
        "Recuperação avançada com CO2",
        "Madura",
        (
            Rule("seloLitologia", ("seloLitologia",), SEALS_TEXT, _one_of("seloLitologia", SEALS)),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "carbonato ou arenito",
                _one_of("reservatorioLitologia", ("Carbonate", "Sandstone")),
            ),
            UNFAULTED,
            UNFRACTURED,
            SEAL_ISSUE,
            _informative("espessuraReservatorio", "espessuraReservatorioM"),
            _informative("porosidade", "porosidadePct"),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "≥ 762 m",
                lambda s: (s["profundidadeM"] >= 762).astype(float),
            ),
            _informative("permeabilidade", "permeabilidadeMd"),
            Rule(
                "viscosidade",
                ("viscosidadeCp",),
                "< 10 cP",
                lambda s: (s["viscosidadeCp"] < 10).astype(float),
            ),
            Rule("grauApi", ("grauApi",), "> 22 °API", lambda s: (s["grauApi"] > 22).astype(float)),
            Rule(
                "fluido",
                ("fluido",),
                "óleo = 1; óleo e gás = 0,5; gás = 0",
                lambda s: _pick((s["fluido"] == "oleo", 1), (s["fluido"] == "oleo_gas", 0.5), default=0),
            ),
        ),
    ),
    Technology(
        "ccs",
        "CCS",
        "Captura e armazenamento de carbono",
        "Comprovada",
        (
            Rule(
                "seloLitologia",
                ("seloLitologia",),
                f"{SEALS_TEXT} ou anidrita",
                _one_of("seloLitologia", (*SEALS, "Anhydrite")),
            ),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "carbonato, calcário, siltito ou arenito",
                _one_of("reservatorioLitologia", ("Carbonate", "Limestone", "Siltstone", "Sandstone")),
            ),
            Rule(
                "falhas",
                ("falhas",),
                "sem falhas = 1; falha só no selo ou só no reservatório = 0,5",
                lambda s: _pick(
                    (s["falhas"] == "Unfaulted", 1),
                    (np.isin(s["falhas"], ("Cap Rock faulted", "Reservoir Rock faulted")), 0.5),
                    default=0,
                ),
            ),
            UNFRACTURED,
            Rule(
                "seloEspessura",
                ("seloEspessuraM",),
                "≥ 20 m = 1; 10 a 20 m = 0,5; ≤ 10 m = 0",
                lambda s: _pick((s["seloEspessuraM"] <= 10, 0), (s["seloEspessuraM"] < 20, 0.5), default=1),
            ),
            Rule(
                "espessuraReservatorio",
                ("espessuraReservatorioM",),
                "≥ 10 m",
                lambda s: (s["espessuraReservatorioM"] >= 10).astype(float),
            ),
            Rule(
                "porosidade",
                ("porosidadePct",),
                "≥ 20 % = 1; 10 a 20 % = 0,5; < 10 % = 0",
                lambda s: _pick((s["porosidadePct"] < 10, 0), (s["porosidadePct"] < 20, 0.5), default=1),
            ),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "≥ 800 m",
                lambda s: (s["profundidadeM"] >= 800).astype(float),
            ),
            # A planilha prevê 1 acima de 300 mD, mas esse ramo nunca é alcançado (ver AUDIT_NOTES)
            Rule(
                "permeabilidade",
                ("permeabilidadeMd",),
                "≥ 10 mD = 0,5; < 10 mD = 0",
                lambda s: np.where(s["permeabilidadeMd"] < 10, 0.0, 0.5),
            ),
            _informative("viscosidade", "viscosidadeCp"),
            _informative("grauApi", "grauApi"),
            _informative("fluido", "fluido"),
        ),
    ),
    Technology(
        "caes",
        "CAES",
        "Armazenamento de energia por ar comprimido",
        "Prospectiva (pilotos)",
        (
            Rule("seloLitologia", ("seloLitologia",), SEALS_TEXT, _one_of("seloLitologia", SEALS)),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "dolomito, calcário, areias em lençol ou arenito",
                _one_of("reservatorioLitologia", ("Dolemite", "Limestone", "Blanket Sands", "Sandstone")),
            ),
            UNFAULTED,
            UNFRACTURED,
            Rule(
                "seloEspessura",
                ("seloEspessuraM",),
                "≥ 6 m = 1; < 6 m = 0,5",
                lambda s: np.where(s["seloEspessuraM"] < 6, 0.5, 1.0),
            ),
            Rule(
                "espessuraReservatorio",
                ("espessuraReservatorioM",),
                "≥ 6,1 m (20 pés)",
                lambda s: (s["espessuraReservatorioM"] >= 6.096).astype(float),
            ),
            Rule(
                "porosidade",
                ("porosidadePct",),
                "≥ 30 % = 1; ≤ 15 % = 0,5; entre 15 e 30 % = 0 (como na planilha)",
                lambda s: _pick((s["porosidadePct"] <= 15, 0.5), (s["porosidadePct"] >= 30, 1), default=0),
            ),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "914 a 1.829 m (3.000 a 6.000 pés)",
                lambda s: ((s["profundidadeM"] >= 914.4) & (s["profundidadeM"] <= 1828.8)).astype(float),
            ),
            Rule(
                "permeabilidade",
                ("permeabilidadeMd",),
                "< 400 mD",
                lambda s: (s["permeabilidadeMd"] < 400).astype(float),
            ),
            _informative("viscosidade", "viscosidadeCp"),
            _informative("grauApi", "grauApi"),
            Rule(
                "fluido",
                ("fluido",),
                "gás = 1; óleo ou óleo e gás = 0,5",
                lambda s: np.where(s["fluido"] == "gas", 1.0, 0.5),
            ),
        ),
    ),
    Technology(
        "usg_ng",
        "USG NG",
        "Estocagem subterrânea de gás natural",
        "Madura",
        (
            Rule("seloLitologia", ("seloLitologia",), SEALS_TEXT, _one_of("seloLitologia", SEALS)),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "calcário ou arenito",
                _one_of("reservatorioLitologia", ("Limestone", "Sandstone")),
            ),
            UNFAULTED,
            UNFRACTURED,
            SEAL_ISSUE,
            Rule(
                "espessuraReservatorio",
                ("espessuraReservatorioM",),
                "≥ 6,7 m (22 pés) = 1; menor = 0,5",
                lambda s: np.where(s["espessuraReservatorioM"] < 6.7056, 0.5, 1.0),
            ),
            Rule("porosidade", ("porosidadePct",), "> 8 %", lambda s: (s["porosidadePct"] > 8).astype(float)),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "200 a 2.000 m = 1; > 2.000 m = 0,5; < 200 m = 0",
                lambda s: _pick((s["profundidadeM"] < 200, 0), (s["profundidadeM"] > 2000, 0.5), default=1),
            ),
            Rule(
                "permeabilidade",
                ("permeabilidadeMd",),
                "> 10 mD",
                lambda s: (s["permeabilidadeMd"] > 10).astype(float),
            ),
            _informative("viscosidade", "viscosidadeCp"),
            _informative("grauApi", "grauApi"),
            _informative("fluido", "fluido"),
        ),
    ),
    Technology(
        "usg_h2",
        "USG H2",
        "Estocagem subterrânea de hidrogênio",
        "Prospectiva (pilotos)",
        (
            Rule("seloLitologia", ("seloLitologia",), SEALS_TEXT, _one_of("seloLitologia", SEALS)),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "conglomerado, arenito ou carbonato = 1; siltito = 0,5",
                lambda s: _pick(
                    (np.isin(s["reservatorioLitologia"], ("Conglomerate", "Sandstone", "Carbonate")), 1),
                    (s["reservatorioLitologia"] == "Siltstone", 0.5),
                    default=0,
                ),
            ),
            UNFAULTED,
            UNFRACTURED,
            Rule(
                "seloEspessura",
                ("seloEspessuraM",),
                "> 20 m = 1; menor = 0,5",
                lambda s: np.where(s["seloEspessuraM"] > 20, 1.0, 0.5),
            ),
            Rule(
                "espessuraReservatorio",
                ("espessuraReservatorioM",),
                "≥ 10 m",
                lambda s: (s["espessuraReservatorioM"] >= 10).astype(float),
            ),
            Rule(
                "porosidade", ("porosidadePct",), "≥ 10 %", lambda s: (s["porosidadePct"] >= 10).astype(float)
            ),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "500 a 2.500 m",
                lambda s: ((s["profundidadeM"] >= 500) & (s["profundidadeM"] <= 2500)).astype(float),
            ),
            Rule(
                "permeabilidade",
                ("permeabilidadeMd", "reservatorioLitologia"),
                "> 50 mD em arenito ou > 10 mD em carbonato",
                lambda s: (
                    ((s["reservatorioLitologia"] == "Carbonate") & (s["permeabilidadeMd"] > 10))
                    | ((s["reservatorioLitologia"] == "Sandstone") & (s["permeabilidadeMd"] > 50))
                ).astype(float),
            ),
            _informative("viscosidade", "viscosidadeCp"),
            _informative("grauApi", "grauApi"),
            Rule(
                "fluido",
                ("fluido",),
                "gás = 1; óleo ou óleo e gás = 0,5",
                lambda s: np.where(s["fluido"] == "gas", 1.0, 0.5),
            ),
        ),
    ),
    Technology(
        "usg_p2g",
        "USG P2G",
        "Power-to-Gas com estocagem subterrânea",
        "Prospectiva (pesquisa)",
        (
            Rule(
                "seloLitologia",
                ("seloLitologia",),
                "folhelho, argilito, sal ou magmática não fraturada = 1; siltito = 0,5; "
                "arenito ou anidrita = 0",
                lambda s: _pick(
                    (
                        np.isin(s["seloLitologia"], ("Salt", "Shale", "Claystone", "Magmatic not fractured")),
                        1,
                    ),
                    (s["seloLitologia"] == "Siltstone", 0.5),
                    default=0,
                ),
            ),
            Rule(
                "reservatorioLitologia",
                ("reservatorioLitologia",),
                "arenito = 1; outras = 0,5",
                lambda s: np.where(s["reservatorioLitologia"] == "Sandstone", 1.0, 0.5),
            ),
            UNFAULTED,
            UNFRACTURED,
            Rule(
                "seloEspessura",
                ("seloEspessuraM",),
                "> 20 m = 1; menor = 0,5",
                lambda s: np.where(s["seloEspessuraM"] > 20, 1.0, 0.5),
            ),
            Rule(
                "espessuraReservatorio",
                ("espessuraReservatorioM",),
                "≥ 2,5 m",
                lambda s: (s["espessuraReservatorioM"] >= 2.5).astype(float),
            ),
            Rule(
                "porosidade",
                ("porosidadePct",),
                "20 a 30 % = 1; fora = 0,5",
                lambda s: np.where((s["porosidadePct"] < 20) | (s["porosidadePct"] > 30), 0.5, 1.0),
            ),
            Rule(
                "profundidade",
                ("profundidadeM",),
                "815 a 1.022 m = 1; fora = 0,5",
                lambda s: np.where((s["profundidadeM"] < 815) | (s["profundidadeM"] > 1022), 0.5, 1.0),
            ),
            Rule(
                "permeabilidade",
                ("permeabilidadeMd",),
                "500 a 700 mD = 1; fora = 0,5",
                lambda s: np.where((s["permeabilidadeMd"] < 500) | (s["permeabilidadeMd"] > 700), 0.5, 1.0),
            ),
            _informative("viscosidade", "viscosidadeCp"),
            _informative("grauApi", "grauApi"),
            Rule(
                "fluido",
                ("fluido",),
                "gás = 1; óleo e gás = 0,5; óleo = 0",
                lambda s: _pick((s["fluido"] == "gas", 1), (s["fluido"] == "oleo_gas", 0.5), default=0),
            ),
        ),
    ),
)

TECHNOLOGY_BY_ID = {t.id: t for t in TECHNOLOGIES}


@dataclass(frozen=True)
class RuleResult:
    """Notas de um lote de cenários: notas[parâmetro][cenário], total e descarte por cenário."""

    notas: dict[str, np.ndarray]
    total: np.ndarray
    descartado: np.ndarray

    def scenario(self, i: int) -> dict:
        """Resultado de um cenário no formato da planilha (para a API)."""
        return {
            "notas": {p: float(v[i]) for p, v in self.notas.items()},
            "total": float(self.total[i]),
            "descartado": bool(self.descartado[i]),
        }


def apply_rules(tech: Technology, batch: Batch) -> RuleResult:
    """Aplica as regras de uma tecnologia a um lote de reservatórios completos (como a planilha)."""
    notas = {rule.parametro: rule.avaliar(batch) for rule in tech.regras}
    stacked = np.vstack(list(notas.values()))
    return RuleResult(notas=notas, total=stacked.sum(axis=0), descartado=(stacked == 0).any(axis=0))


#: Pontos das regras da planilha que parecem erro e merecem revisão dos autores.
AUDIT_NOTES: tuple[dict, ...] = (
    {
        "tecnologia": "CCS",
        "parametro": "Permeabilidade",
        "texto": 'A fórmula prevê nota 1 acima de 300 mD, mas o teste "≥ 10" vem antes e captura todos os '
        "valores. Na prática nenhum reservatório recebe 1 e todo valor a partir de 10 mD fica com 0,5.",
    },
    {
        "tecnologia": "CAES",
        "parametro": "Porosidade",
        "texto": "Porosidade até 15 % vale 0,5, a partir de 30 % vale 1 e entre 15 e 30 % vale 0, o que "
        "descarta a faixa mais comum dos arenitos produtores. Parece uma inversão de faixas.",
    },
    {
        "tecnologia": "CAES",
        "parametro": "Permeabilidade",
        "texto": "Permeabilidade a partir de 400 mD descarta o reservatório. Vale conferir o sentido do "
        "limite na referência.",
    },
    {
        "tecnologia": "EOR-CO2",
        "parametro": "Espessura do reservatório e viscosidade",
        "texto": "A planilha tem duas versões da regra. Nas linhas 6 a 24 qualquer espessura passa e a "
        "viscosidade tem de ficar abaixo de 10 cP (Taber et al., 1997). Da linha 25 em diante, a espessura "
        "precisa de 6,7 m e a viscosidade vai até 20 cP. O agente usa a primeira versão em todos os "
        "intervalos.",
    },
    {
        "tecnologia": "EOR-CO2 e USG NG",
        "parametro": "Espessura do selo",
        "texto": 'A fórmula lê a coluna N ("algum problema relatado no selo?") em vez da espessura do selo '
        "(coluna M).",
    },
    {
        "tecnologia": "Todas",
        "parametro": "Dados ausentes",
        "texto": "Célula vazia vira zero no Excel: um intervalo sem profundidade ou sem litologia é "
        "descartado por falta de dado, não por inaptidão. O agente trata a falta como incerteza e estima a "
        "probabilidade.",
    },
)
