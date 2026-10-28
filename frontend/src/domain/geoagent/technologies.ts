/**
 * Regras Go/No-Go de Geologia das seis tecnologias subterrâneas (UT), transcritas fórmula a
 * fórmula da aba "Register" da planilha aplicacao_ut.xlsx (Câmara & Gálvez-Martos, 2022).
 *
 * Cada parâmetro vale 1 (atende), 0,5 (incerto ou parcialmente adequado) ou 0 (não atende).
 * Um zero descarta o reservatório para aquela tecnologia; a nota de geologia é a soma dos 12
 * parâmetros (máximo 12).
 *
 * As regras foram mantidas iguais às da planilha, inclusive nos pontos que parecem erro de
 * digitação: os testes conferem as notas contra as que a própria planilha calculou. Esses
 * pontos estão em AUDIT_NOTES e aparecem no painel do agente.
 */

import type { GeoSample, InputKey, ParameterId } from "./parameters";

export type Score = 0 | 0.5 | 1;

export interface Rule {
  parametro: ParameterId;
  /** Entradas que a regra lê. */
  entradas: readonly InputKey[];
  /** Critério em português, como aparece na tabela. */
  criterio: string;
  avaliar: (s: GeoSample) => Score;
}

export type TechnologyId = "eor_co2" | "ccs" | "caes" | "usg_ng" | "usg_h2" | "usg_p2g";

export interface GeoTechnology {
  id: TechnologyId;
  sigla: string;
  nome: string;
  /** Estágio tecnológico (Van Gessel et al., 2017, Fig. 1 do artigo). */
  maturidade: string;
  regras: readonly Rule[];
}

const oneOf =
  (key: InputKey, accepted: readonly string[]) =>
  (s: GeoSample): Score =>
    accepted.includes(s[key] as string) ? 1 : 0;

/** Selos aceitos por EOR-CO2, CAES, USG NG e USG H2. */
const SEALS = ["Salt", "Shale", "Claystone", "Magmatic not fractured", "Sandstone"] as const;
const SEALS_TEXT = "folhelho, argilito, sal, magmática não fraturada ou arenito";

const unfaulted: Rule = {
  parametro: "falhas",
  entradas: ["falhas"],
  criterio: "sem falhas",
  avaliar: (s) => (s.falhas === "Unfaulted" ? 1 : 0),
};

const unfractured: Rule = {
  parametro: "fraturas",
  entradas: ["fraturas"],
  criterio: "sem fraturas",
  avaliar: (s) => (s.fraturas === "No fracture" ? 1 : 0),
};

/** Parâmetro que a planilha só registra (qualquer valor informado vale 1). */
const informative = (parametro: ParameterId, key: InputKey): Rule => ({
  parametro,
  entradas: [key],
  criterio: "qualquer valor (só registro)",
  avaliar: () => 1,
});

/**
 * Em EOR-CO2 e USG NG, o parâmetro "espessura do selo" da planilha lê a coluna N
 * ("algum problema relatado no selo?"), não a espessura (coluna M).
 */
const sealIssue: Rule = {
  parametro: "seloEspessura",
  entradas: ["informacaoCriticaSelo"],
  criterio: "sem problema relatado no selo (a planilha lê a coluna N)",
  avaliar: (s) => (s.informacaoCriticaSelo === "No" ? 1 : 0),
};

export const TECHNOLOGIES: readonly GeoTechnology[] = [
  {
    id: "eor_co2",
    sigla: "EOR-CO2",
    nome: "Recuperação avançada com CO2",
    maturidade: "Madura",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio: SEALS_TEXT,
        avaliar: oneOf("seloLitologia", SEALS),
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "carbonato ou arenito",
        avaliar: oneOf("reservatorioLitologia", ["Carbonate", "Sandstone"]),
      },
      unfaulted,
      unfractured,
      sealIssue,
      informative("espessuraReservatorio", "espessuraReservatorioM"),
      informative("porosidade", "porosidadePct"),
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "≥ 762 m",
        avaliar: (s) => (s.profundidadeM >= 762 ? 1 : 0),
      },
      informative("permeabilidade", "permeabilidadeMd"),
      {
        parametro: "viscosidade",
        entradas: ["viscosidadeCp"],
        criterio: "< 10 cP",
        avaliar: (s) => (s.viscosidadeCp < 10 ? 1 : 0),
      },
      {
        parametro: "grauApi",
        entradas: ["grauApi"],
        criterio: "> 22 °API",
        avaliar: (s) => (s.grauApi > 22 ? 1 : 0),
      },
      {
        parametro: "fluido",
        entradas: ["fluido"],
        criterio: "óleo = 1; óleo e gás = 0,5; gás = 0",
        avaliar: (s) => (s.fluido === "oleo" ? 1 : s.fluido === "oleo_gas" ? 0.5 : 0),
      },
    ],
  },
  {
    id: "ccs",
    sigla: "CCS",
    nome: "Captura e armazenamento de carbono",
    maturidade: "Comprovada",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio: `${SEALS_TEXT} ou anidrita`,
        avaliar: oneOf("seloLitologia", [...SEALS, "Anhydrite"]),
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "carbonato, calcário, siltito ou arenito",
        avaliar: oneOf("reservatorioLitologia", ["Carbonate", "Limestone", "Siltstone", "Sandstone"]),
      },
      {
        parametro: "falhas",
        entradas: ["falhas"],
        criterio: "sem falhas = 1; falha só no selo ou só no reservatório = 0,5",
        avaliar: (s) =>
          s.falhas === "Unfaulted"
            ? 1
            : s.falhas === "Cap Rock faulted" || s.falhas === "Reservoir Rock faulted"
              ? 0.5
              : 0,
      },
      unfractured,
      {
        parametro: "seloEspessura",
        entradas: ["seloEspessuraM"],
        criterio: "≥ 20 m = 1; 10 a 20 m = 0,5; ≤ 10 m = 0",
        avaliar: (s) => (s.seloEspessuraM <= 10 ? 0 : s.seloEspessuraM < 20 ? 0.5 : 1),
      },
      {
        parametro: "espessuraReservatorio",
        entradas: ["espessuraReservatorioM"],
        criterio: "≥ 10 m",
        avaliar: (s) => (s.espessuraReservatorioM < 10 ? 0 : 1),
      },
      {
        parametro: "porosidade",
        entradas: ["porosidadePct"],
        criterio: "≥ 20 % = 1; 10 a 20 % = 0,5; < 10 % = 0",
        avaliar: (s) => (s.porosidadePct < 10 ? 0 : s.porosidadePct < 20 ? 0.5 : 1),
      },
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "≥ 800 m",
        avaliar: (s) => (s.profundidadeM >= 800 ? 1 : 0),
      },
      {
        parametro: "permeabilidade",
        entradas: ["permeabilidadeMd"],
        // A planilha prevê 1 acima de 300 mD, mas esse ramo nunca é alcançado (ver AUDIT_NOTES)
        criterio: "≥ 10 mD = 0,5; < 10 mD = 0",
        avaliar: (s) => (s.permeabilidadeMd < 10 ? 0 : 0.5),
      },
      informative("viscosidade", "viscosidadeCp"),
      informative("grauApi", "grauApi"),
      informative("fluido", "fluido"),
    ],
  },
  {
    id: "caes",
    sigla: "CAES",
    nome: "Armazenamento de energia por ar comprimido",
    maturidade: "Prospectiva (pilotos)",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio: SEALS_TEXT,
        avaliar: oneOf("seloLitologia", SEALS),
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "dolomito, calcário, areias em lençol ou arenito",
        avaliar: oneOf("reservatorioLitologia", ["Dolemite", "Limestone", "Blanket Sands", "Sandstone"]),
      },
      unfaulted,
      unfractured,
      {
        parametro: "seloEspessura",
        entradas: ["seloEspessuraM"],
        criterio: "≥ 6 m = 1; < 6 m = 0,5",
        avaliar: (s) => (s.seloEspessuraM < 6 ? 0.5 : 1),
      },
      {
        parametro: "espessuraReservatorio",
        entradas: ["espessuraReservatorioM"],
        criterio: "≥ 6,1 m (20 pés)",
        avaliar: (s) => (s.espessuraReservatorioM < 6.096 ? 0 : 1),
      },
      {
        parametro: "porosidade",
        entradas: ["porosidadePct"],
        criterio: "≥ 30 % = 1; ≤ 15 % = 0,5; entre 15 e 30 % = 0 (como na planilha)",
        avaliar: (s) => (s.porosidadePct <= 15 ? 0.5 : s.porosidadePct >= 30 ? 1 : 0),
      },
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "914 a 1.829 m (3.000 a 6.000 pés)",
        avaliar: (s) => (s.profundidadeM < 914.4 || s.profundidadeM > 1828.8 ? 0 : 1),
      },
      {
        parametro: "permeabilidade",
        entradas: ["permeabilidadeMd"],
        criterio: "< 400 mD",
        avaliar: (s) => (s.permeabilidadeMd < 400 ? 1 : 0),
      },
      informative("viscosidade", "viscosidadeCp"),
      informative("grauApi", "grauApi"),
      {
        parametro: "fluido",
        entradas: ["fluido"],
        criterio: "gás = 1; óleo ou óleo e gás = 0,5",
        avaliar: (s) => (s.fluido === "gas" ? 1 : 0.5),
      },
    ],
  },
  {
    id: "usg_ng",
    sigla: "USG NG",
    nome: "Estocagem subterrânea de gás natural",
    maturidade: "Madura",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio: SEALS_TEXT,
        avaliar: oneOf("seloLitologia", SEALS),
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "calcário ou arenito",
        avaliar: oneOf("reservatorioLitologia", ["Limestone", "Sandstone"]),
      },
      unfaulted,
      unfractured,
      sealIssue,
      {
        parametro: "espessuraReservatorio",
        entradas: ["espessuraReservatorioM"],
        criterio: "≥ 6,7 m (22 pés) = 1; menor = 0,5",
        avaliar: (s) => (s.espessuraReservatorioM < 6.7056 ? 0.5 : 1),
      },
      {
        parametro: "porosidade",
        entradas: ["porosidadePct"],
        criterio: "> 8 %",
        avaliar: (s) => (s.porosidadePct > 8 ? 1 : 0),
      },
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "200 a 2.000 m = 1; > 2.000 m = 0,5; < 200 m = 0",
        avaliar: (s) => (s.profundidadeM < 200 ? 0 : s.profundidadeM > 2000 ? 0.5 : 1),
      },
      {
        parametro: "permeabilidade",
        entradas: ["permeabilidadeMd"],
        criterio: "> 10 mD",
        avaliar: (s) => (s.permeabilidadeMd > 10 ? 1 : 0),
      },
      informative("viscosidade", "viscosidadeCp"),
      informative("grauApi", "grauApi"),
      informative("fluido", "fluido"),
    ],
  },
  {
    id: "usg_h2",
    sigla: "USG H2",
    nome: "Estocagem subterrânea de hidrogênio",
    maturidade: "Prospectiva (pilotos)",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio: SEALS_TEXT,
        avaliar: oneOf("seloLitologia", SEALS),
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "conglomerado, arenito ou carbonato = 1; siltito = 0,5",
        avaliar: (s) =>
          ["Conglomerate", "Sandstone", "Carbonate"].includes(s.reservatorioLitologia)
            ? 1
            : s.reservatorioLitologia === "Siltstone"
              ? 0.5
              : 0,
      },
      unfaulted,
      unfractured,
      {
        parametro: "seloEspessura",
        entradas: ["seloEspessuraM"],
        criterio: "> 20 m = 1; menor = 0,5",
        avaliar: (s) => (s.seloEspessuraM > 20 ? 1 : 0.5),
      },
      {
        parametro: "espessuraReservatorio",
        entradas: ["espessuraReservatorioM"],
        criterio: "≥ 10 m",
        avaliar: (s) => (s.espessuraReservatorioM >= 10 ? 1 : 0),
      },
      {
        parametro: "porosidade",
        entradas: ["porosidadePct"],
        criterio: "≥ 10 %",
        avaliar: (s) => (s.porosidadePct >= 10 ? 1 : 0),
      },
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "500 a 2.500 m",
        avaliar: (s) => (s.profundidadeM < 500 || s.profundidadeM > 2500 ? 0 : 1),
      },
      {
        parametro: "permeabilidade",
        entradas: ["permeabilidadeMd", "reservatorioLitologia"],
        criterio: "> 50 mD em arenito ou > 10 mD em carbonato",
        avaliar: (s) =>
          (s.reservatorioLitologia === "Carbonate" && s.permeabilidadeMd > 10) ||
          (s.reservatorioLitologia === "Sandstone" && s.permeabilidadeMd > 50)
            ? 1
            : 0,
      },
      informative("viscosidade", "viscosidadeCp"),
      informative("grauApi", "grauApi"),
      {
        parametro: "fluido",
        entradas: ["fluido"],
        criterio: "gás = 1; óleo ou óleo e gás = 0,5",
        avaliar: (s) => (s.fluido === "gas" ? 1 : 0.5),
      },
    ],
  },
  {
    id: "usg_p2g",
    sigla: "USG P2G",
    nome: "Power-to-Gas com estocagem subterrânea",
    maturidade: "Prospectiva (pesquisa)",
    regras: [
      {
        parametro: "seloLitologia",
        entradas: ["seloLitologia"],
        criterio:
          "folhelho, argilito, sal ou magmática não fraturada = 1; siltito = 0,5; arenito ou anidrita = 0",
        avaliar: (s) =>
          ["Salt", "Shale", "Claystone", "Magmatic not fractured"].includes(s.seloLitologia)
            ? 1
            : s.seloLitologia === "Siltstone"
              ? 0.5
              : 0,
      },
      {
        parametro: "reservatorioLitologia",
        entradas: ["reservatorioLitologia"],
        criterio: "arenito = 1; outras = 0,5",
        avaliar: (s) => (s.reservatorioLitologia === "Sandstone" ? 1 : 0.5),
      },
      unfaulted,
      unfractured,
      {
        parametro: "seloEspessura",
        entradas: ["seloEspessuraM"],
        criterio: "> 20 m = 1; menor = 0,5",
        avaliar: (s) => (s.seloEspessuraM > 20 ? 1 : 0.5),
      },
      {
        parametro: "espessuraReservatorio",
        entradas: ["espessuraReservatorioM"],
        criterio: "≥ 2,5 m",
        avaliar: (s) => (s.espessuraReservatorioM >= 2.5 ? 1 : 0),
      },
      {
        parametro: "porosidade",
        entradas: ["porosidadePct"],
        criterio: "20 a 30 % = 1; fora = 0,5",
        avaliar: (s) => (s.porosidadePct < 20 || s.porosidadePct > 30 ? 0.5 : 1),
      },
      {
        parametro: "profundidade",
        entradas: ["profundidadeM"],
        criterio: "815 a 1.022 m = 1; fora = 0,5",
        avaliar: (s) => (s.profundidadeM < 815 || s.profundidadeM > 1022 ? 0.5 : 1),
      },
      {
        parametro: "permeabilidade",
        entradas: ["permeabilidadeMd"],
        criterio: "500 a 700 mD = 1; fora = 0,5",
        avaliar: (s) => (s.permeabilidadeMd < 500 || s.permeabilidadeMd > 700 ? 0.5 : 1),
      },
      informative("viscosidade", "viscosidadeCp"),
      informative("grauApi", "grauApi"),
      {
        parametro: "fluido",
        entradas: ["fluido"],
        criterio: "gás = 1; óleo e gás = 0,5; óleo = 0",
        avaliar: (s) => (s.fluido === "gas" ? 1 : s.fluido === "oleo_gas" ? 0.5 : 0),
      },
    ],
  },
];

export const TECHNOLOGY_BY_ID: Readonly<Record<TechnologyId, GeoTechnology>> = Object.fromEntries(
  TECHNOLOGIES.map((t) => [t.id, t]),
) as Record<TechnologyId, GeoTechnology>;

/** Nota máxima de geologia (12 parâmetros × 1). */
export const MAX_SCORE = 12;

export interface RuleResult {
  notas: Record<ParameterId, Score>;
  total: number;
  descartado: boolean;
}

/** Aplica as regras de uma tecnologia a um reservatório completo (como a planilha). */
export function applyRules(tech: GeoTechnology, sample: GeoSample): RuleResult {
  const notas = {} as Record<ParameterId, Score>;
  let total = 0;
  let descartado = false;
  for (const rule of tech.regras) {
    const score = rule.avaliar(sample);
    notas[rule.parametro] = score;
    total += score;
    if (score === 0) descartado = true;
  }
  return { notas, total, descartado };
}

/** Pontos das regras da planilha que parecem erro e merecem revisão dos autores. */
export const AUDIT_NOTES: readonly { tecnologia: string; parametro: string; texto: string }[] = [
  {
    tecnologia: "CCS",
    parametro: "Permeabilidade",
    texto:
      'A fórmula prevê nota 1 acima de 300 mD, mas o teste "≥ 10" vem antes e captura todos os valores. ' +
      "Na prática nenhum reservatório recebe 1 e todo valor a partir de 10 mD fica com 0,5.",
  },
  {
    tecnologia: "CAES",
    parametro: "Porosidade",
    texto:
      "Porosidade até 15 % vale 0,5, a partir de 30 % vale 1 e entre 15 e 30 % vale 0, o que descarta " +
      "a faixa mais comum dos arenitos produtores. Parece uma inversão de faixas.",
  },
  {
    tecnologia: "CAES",
    parametro: "Permeabilidade",
    texto:
      "Permeabilidade a partir de 400 mD descarta o reservatório. Vale conferir o sentido do limite na referência.",
  },
  {
    tecnologia: "EOR-CO2",
    parametro: "Espessura do reservatório e viscosidade",
    texto:
      "A planilha tem duas versões da regra. Nas linhas 6 a 24 qualquer espessura passa e a viscosidade tem de " +
      "ficar abaixo de 10 cP (Taber et al., 1997). Da linha 25 em diante, a espessura precisa de 6,7 m e a " +
      "viscosidade vai até 20 cP. O agente usa a primeira versão em todos os intervalos.",
  },
  {
    tecnologia: "EOR-CO2 e USG NG",
    parametro: "Espessura do selo",
    texto:
      'A fórmula lê a coluna N ("algum problema relatado no selo?") em vez da espessura do selo (coluna M).',
  },
  {
    tecnologia: "Todas",
    parametro: "Dados ausentes",
    texto:
      "Célula vazia vira zero no Excel: um intervalo sem profundidade ou sem litologia é descartado por falta " +
      "de dado, não por inaptidão. O agente trata a falta como incerteza e estima a probabilidade.",
  },
];
