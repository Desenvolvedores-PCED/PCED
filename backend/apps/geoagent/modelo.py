"""
Modelo probabilístico das propriedades geológicas do Recôncavo, aprendido dos intervalos da
planilha com scikit-learn. É uma rede bayesiana pequena:

    fluido ──► grau API ──► viscosidade
    profundidade ──► porosidade ──► permeabilidade (que também depende da profundidade)
    espessura do reservatório, espessura do selo: distribuições próprias (log-normais)
    litologias, falhas, fraturas, problema no selo: frequências observadas (suavizadas)

Cada seta é um regressor probabilístico (média e desvio da previsão), em escala log quando a
grandeza varia em ordens de magnitude. Para cada propriedade o agente treina dois candidatos
e fica com o que prevê melhor fora da amostra (validação cruzada em 10 partes, Q²):

- regressão linear bayesiana (BayesianRidge), simples e estável com poucos dados;
- processo gaussiano (GaussianProcessRegressor, núcleo RBF + ruído), que capta curvas, mas só
  é escolhido se ganhar com folga (MIN_GP_GAIN), para não superajustar.

Para completar um reservatório com dados faltando, o modelo sorteia os valores ausentes na
ordem das setas e dá a cada sorteio um peso igual à verossimilhança dos valores conhecidos
(ponderação por verossimilhança). Assim um dado conhecido "puxa" os desconhecidos: uma
permeabilidade baixa medida torna mais provável uma porosidade baixa. Faixas ("10 a 15 %")
viram sorteios uniformes dentro da faixa. Tudo é vetorizado: os milhares de cenários são
sorteados de uma vez.
"""

from __future__ import annotations

import math
import warnings
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field

import numpy as np
from sklearn.base import clone
from sklearn.exceptions import ConvergenceWarning
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, ConstantKernel, WhiteKernel
from sklearn.linear_model import BayesianRidge
from sklearn.model_selection import KFold, cross_val_predict
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import StandardScaler

from .parametros import CATEGORICAL_KEYS, FLUIDS, INPUT_BY_KEY, NUMERIC_KEYS, is_range, point_value

Batch = Mapping[str, np.ndarray]

#: O processo gaussiano só substitui a regressão linear se o Q² dele for maior por esta folga.
MIN_GP_GAIN = 0.02
#: Suavização de Laplace: toda categoria possível mantém alguma chance.
ALPHA = 1.0
#: Desvio mínimo das previsões (evita distribuições degeneradas).
MIN_SIGMA = 1e-3
#: Partes da validação cruzada (deixa-um-fora com processo gaussiano levaria dezenas de segundos).
CV_FOLDS = 10

ALGORITHM_LABELS = {
    "bayes": "Regressão linear bayesiana",
    "gp": "Processo gaussiano",
    "marginal": "Distribuição da bacia",
}


def _log10(values: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where(values > 0, np.log10(np.where(values > 0, values, 1.0)), np.nan)


def _indicator(values: np.ndarray, category: str) -> np.ndarray:
    """1 onde a categoria bate, 0 onde não bate, NaN onde o dado falta."""
    missing = np.array([v is None for v in values], dtype=bool)
    return np.where(missing, np.nan, (values == category).astype(float))


@dataclass(frozen=True)
class Feature:
    label: str
    get: Callable[[Batch], np.ndarray]


FEATURES: dict[str, Feature] = {
    "logProfundidade": Feature("log profundidade", lambda s: _log10(s["profundidadeM"])),
    "porosidade": Feature("porosidade", lambda s: s["porosidadePct"].astype(float)),
    "grauApi": Feature("grau API", lambda s: s["grauApi"].astype(float)),
    "gas": Feature("fluido gás", lambda s: _indicator(s["fluido"], "gas")),
    "oleoGas": Feature("fluido óleo e gás", lambda s: _indicator(s["fluido"], "oleo_gas")),
}

#: Estrutura da rede: ordem de sorteio e variáveis explicativas de cada propriedade.
STRUCTURE: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("profundidadeM", ()),
    ("porosidadePct", ("logProfundidade",)),
    ("permeabilidadeMd", ("porosidade", "logProfundidade")),
    ("espessuraReservatorioM", ()),
    ("seloEspessuraM", ()),
    ("grauApi", ("gas", "oleoGas")),
    ("viscosidadeCp", ("grauApi", "gas")),
)

#: Universo de categorias fixo quando a planilha prevê opções que os dados ainda não têm.
FIXED_UNIVERSE: dict[str, tuple[str, ...]] = {
    "fluido": FLUIDS,
    "informacaoCriticaSelo": ("No", "Yes"),
    "falhas": ("Unfaulted", "Cap Rock faulted", "Reservoir Rock faulted"),
    "fraturas": ("No fracture", "Fracture"),
}


def _candidates(n_features: int, restarts: int = 2) -> dict[str, Pipeline]:
    kernel = ConstantKernel(1.0, (1e-2, 1e2)) * RBF(
        length_scale=np.ones(n_features), length_scale_bounds=(1e-1, 1e2)
    ) + WhiteKernel(0.5, (1e-3, 1e1))
    return {
        "bayes": make_pipeline(StandardScaler(), BayesianRidge()),
        "gp": make_pipeline(
            StandardScaler(),
            GaussianProcessRegressor(
                kernel=kernel, normalize_y=True, n_restarts_optimizer=restarts, random_state=0
            ),
        ),
    }


def _q2(y: np.ndarray, predicted: np.ndarray) -> float:
    """Fração da variância prevista fora da amostra (1 = perfeito; ≤ 0 = só a média)."""
    total = float(np.sum((y - y.mean()) ** 2))
    return 1 - float(np.sum((y - predicted) ** 2)) / total if total > 0 else 0.0


@dataclass
class NumericNode:
    key: str
    parents: tuple[str, ...]
    log: bool
    algoritmo: str
    n: int
    #: Erro típico fora da amostra (RMSE da validação cruzada), ou o desvio da bacia sem explicativas.
    erro_tipico: float
    q2: float | None = None
    #: Q² de cada candidato testado (para mostrar a escolha).
    candidatos: dict[str, float] = field(default_factory=dict)
    estimator: Pipeline | None = None
    mean: float = 0.0
    sd: float = 1.0

    def to_scale(self, values: np.ndarray) -> np.ndarray:
        return np.log10(np.maximum(values, 1e-9)) if self.log else values

    def from_scale(self, values: np.ndarray) -> np.ndarray:
        return 10**values if self.log else values

    def features(self, batch: Batch) -> np.ndarray:
        return np.column_stack([FEATURES[p].get(batch) for p in self.parents])

    def predict(self, batch: Batch, size: int) -> tuple[np.ndarray, np.ndarray]:
        """Média e desvio da propriedade (na escala do modelo) para cada cenário do lote."""
        if self.estimator is None:
            return np.full(size, self.mean), np.full(size, max(self.sd, MIN_SIGMA))
        mu, sigma = self.estimator.predict(self.features(batch), return_std=True)
        return mu, np.maximum(sigma, MIN_SIGMA)

    def summary(self) -> dict:
        definition = INPUT_BY_KEY[self.key]
        return {
            "key": self.key,
            "label": definition.label,
            "unit": definition.unit,
            "explicadaPor": [FEATURES[p].label for p in self.parents],
            "algoritmo": self.algoritmo,
            "algoritmoNome": ALGORITHM_LABELS[self.algoritmo],
            "n": self.n,
            "log": self.log,
            "erroTipico": self.erro_tipico,
            "q2": self.q2,
            "candidatos": self.candidatos,
        }


@dataclass(frozen=True)
class CategoricalNode:
    key: str
    categories: tuple[str, ...]
    probabilities: np.ndarray
    n: int

    def summary(self) -> dict:
        return {
            "key": self.key,
            "label": INPUT_BY_KEY[self.key].label,
            "n": self.n,
            "categorias": [
                {"valor": c, "p": float(p)} for c, p in zip(self.categories, self.probabilities, strict=True)
            ],
        }


def _training_batch(items: list[dict]) -> dict[str, np.ndarray]:
    """Uma coluna por entrada: valores pontuais (faixas e ausentes viram NaN/None)."""
    batch: dict[str, np.ndarray] = {}
    for key in NUMERIC_KEYS:
        values = [point_value(i["entradas"].get(key)) for i in items]
        batch[key] = np.array([np.nan if v is None else v for v in values], dtype=float)
    for key in CATEGORICAL_KEYS:
        batch[key] = np.array([i["entradas"].get(key) for i in items], dtype=object)
    return batch


def _marginal(y: np.ndarray, key: str, log: bool) -> tuple[float, float]:
    """
    Distribuição da variável sem explicativas. Com menos de 3 valores, usa uma distribuição
    larga dentro dos limites físicos (o agente admite que não sabe).
    """
    if len(y) >= 3:
        return float(y.mean()), float(y.std(ddof=1))
    lo, hi = INPUT_BY_KEY[key].bounds or (0.0, 1.0)
    if log:
        lo, hi = math.log10(lo), math.log10(hi)
    return (lo + hi) / 2, (hi - lo) / 4


def _fit_numeric(
    key: str, parents: tuple[str, ...], batch: Batch, algorithm: str | None, evaluate: bool
) -> NumericNode:
    log = INPUT_BY_KEY[key].log
    target = batch[key]
    y_all = _log10(target) if log else target
    X_all = (
        np.column_stack([FEATURES[p].get(batch) for p in parents]) if parents else np.empty((len(y_all), 0))
    )
    rows = ~np.isnan(y_all) & ~np.isnan(X_all).any(axis=1)
    X, y = X_all[rows], y_all[rows]

    # Poucos dados para a regressão: usa só a distribuição da própria variável
    if not parents or len(y) < len(parents) + 5 or algorithm == "marginal":
        y_marg = y_all[~np.isnan(y_all)]
        mean, sd = _marginal(y_marg, key, log)
        return NumericNode(
            key, (), log, "marginal", n=len(y_marg), erro_tipico=max(sd, MIN_SIGMA), mean=mean, sd=sd
        )

    candidates = _candidates(len(parents))
    q2s: dict[str, float] = {}
    rmse: dict[str, float] = {}
    if evaluate:
        folds = KFold(n_splits=min(CV_FOLDS, len(y)), shuffle=True, random_state=0)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", ConvergenceWarning)
            # Na validação o otimizador do processo gaussiano não reinicia (o ajuste final reinicia)
            for name, estimator in _candidates(len(parents), restarts=0).items():
                predicted = cross_val_predict(estimator, X, y, cv=folds)
                q2s[name] = _q2(y, predicted)
                rmse[name] = float(np.sqrt(np.mean((y - predicted) ** 2)))
    if algorithm is None:
        algorithm = "gp" if q2s.get("gp", -np.inf) > q2s.get("bayes", -np.inf) + MIN_GP_GAIN else "bayes"

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", ConvergenceWarning)
        estimator = clone(candidates[algorithm]).fit(X, y)
    in_sample = float(np.sqrt(np.mean((y - estimator.predict(X)) ** 2)))
    return NumericNode(
        key,
        parents,
        log,
        algorithm,
        n=len(y),
        erro_tipico=max(rmse.get(algorithm, in_sample), MIN_SIGMA),
        q2=q2s.get(algorithm),
        candidatos=q2s,
        estimator=estimator,
    )


class ImputationModel:
    """Rede bayesiana treinada: completa reservatórios parciais por amostragem ponderada."""

    def __init__(self, numeric: list[NumericNode], categorical: list[CategoricalNode]):
        self.numeric = numeric
        self.categorical = categorical

    @classmethod
    def train(
        cls, items: list[dict], algorithms: Mapping[str, str] | None = None, evaluate: bool = True
    ) -> ImputationModel:
        """
        Aprende a rede com os intervalos (cada relação usa os intervalos que têm os dados dela).

        Args:
            items: intervalos de treino.
            algorithms: algoritmo fixo por propriedade (pula a escolha; usado na validação).
            evaluate: calcula o Q² fora da amostra de cada candidato (necessário para escolher).
        """
        batch = _training_batch(items)
        numeric = [
            _fit_numeric(key, parents, batch, (algorithms or {}).get(key), evaluate or algorithms is None)
            for key, parents in STRUCTURE
        ]
        categorical = []
        for key in CATEGORICAL_KEYS:
            values = [v for v in batch[key] if isinstance(v, str)]
            categories = tuple(dict.fromkeys([*FIXED_UNIVERSE.get(key, ()), *values]))
            counts = np.array([values.count(c) + ALPHA for c in categories])
            categorical.append(CategoricalNode(key, categories, counts / counts.sum(), len(values)))
        return cls(numeric, categorical)

    def node(self, key: str) -> NumericNode:
        return next(n for n in self.numeric if n.key == key)

    def algorithms(self) -> dict[str, str]:
        return {n.key: n.algoritmo for n in self.numeric}

    def sample(
        self, inputs: dict, size: int, rng: np.random.Generator
    ) -> tuple[dict[str, np.ndarray], np.ndarray]:
        """
        Sorteia `size` reservatórios completos coerentes com o que se sabe.

        Returns:
            O lote (uma coluna por entrada) e o log do peso de cada cenário.
        """
        batch: dict[str, np.ndarray] = {}
        log_weight = np.zeros(size)

        for node in self.categorical:
            known = inputs.get(node.key)
            if known is not None:
                batch[node.key] = np.full(size, known, dtype=object)
            else:
                batch[node.key] = rng.choice(
                    np.array(node.categories, dtype=object), size=size, p=node.probabilities
                )

        for node in self.numeric:
            mu, sigma = node.predict(batch, size)
            known = inputs.get(node.key)
            lo, hi = INPUT_BY_KEY[node.key].bounds or (-np.inf, np.inf)
            if is_range(known):
                values = known["min"] + (known["max"] - known["min"]) * rng.random(size)
                safe = np.maximum(values, 1e-9)
                log_weight += _normal_logpdf(node.to_scale(safe), mu, sigma)
                # Densidade na escala original (inclui a derivada do log) para a proposta uniforme
                if node.log:
                    log_weight -= np.log(safe * math.log(10))
            elif known is not None:
                values = np.full(size, float(known))
                if not node.log or known > 0:
                    log_weight += _normal_logpdf(node.to_scale(values), mu, sigma)
            else:
                values = np.clip(node.from_scale(mu + sigma * rng.standard_normal(size)), lo, hi)
            batch[node.key] = values

        return batch, log_weight

    def permeability_curve(self, depth: float, porosities: np.ndarray) -> list[dict]:
        """Permeabilidade esperada (log10, ± 1 desvio) para cada porosidade, numa profundidade."""
        node = self.node("permeabilidadeMd")
        size = len(porosities)
        batch = {"porosidadePct": porosities.astype(float), "profundidadeM": np.full(size, float(depth))}
        mu, sigma = node.predict(batch, size)
        return [
            {"p": float(p), "mu": float(m), "sigma": float(s)}
            for p, m, s in zip(porosities, mu, sigma, strict=True)
        ]

    def summary(self) -> dict:
        return {
            "numericas": [n.summary() for n in self.numeric],
            "categoricas": [c.summary() for c in self.categorical],
        }


def _normal_logpdf(x: np.ndarray, mu: np.ndarray, sigma: np.ndarray) -> np.ndarray:
    return -0.5 * ((x - mu) / sigma) ** 2 - np.log(sigma) - 0.5 * math.log(2 * math.pi)
