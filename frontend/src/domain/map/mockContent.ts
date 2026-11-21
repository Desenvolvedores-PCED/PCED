/**
 * Conteúdo das quatro seções da janela de detalhes do mapa (lógica pura, sem DOM):
 *
 * 1. Painel de Produção & BI ANP;
 * 2. Quem Opera e Trabalha (no Campo, no Poço, na Bacia...);
 * 3. Acervo Científico & Produção Acadêmica;
 * 4. Entrevistas de Experts & Depoimentos de Campo.
 *
 * As seções aparecem para todo tipo de item. Cada valor vem, nesta ordem, do campo do conteúdo
 * do site associado ao item (seed), de um atributo real da ANP do próprio item ou de um mock, e
 * leva a origem junto. A seção ganha o selo "Conteúdo ilustrativo" (tudo mock) ou
 * "Parcialmente ilustrativo" (mistura), e nenhum quando tudo é real.
 *
 * O mock é determinístico: um gerador pseudoaleatório semeado pelo hash de camada + título, para
 * que o mesmo item mostre sempre o mesmo conteúdo (e o servidor e o navegador concordem). Não
 * cita pessoas reais: entrevistados, autores e depoentes são papéis genéricos.
 */

import type { AcademicPaper, Field } from "@/types/api";

import type { AnpFeature } from "./anpLayers";
import type { SeedAssociation } from "./anpSearch";

export type Origin = "seed" | "anp" | "mock";
export type Provenance = "ilustrativo" | "parcial" | null;

export const PROVENANCE_LABELS: Record<Exclude<Provenance, null>, string> = {
  ilustrativo: "Conteúdo ilustrativo",
  parcial: "Parcialmente ilustrativo",
};

export interface Value {
  text: string;
  origin: Origin;
}

export interface ProductionSection {
  title: string;
  provenance: Provenance;
  /** "Fonte: acervo PCED" quando algum número vem do conteúdo do site. */
  source: string | null;
  stats: { label: string; value: Value }[];
  history: number[];
  historyOrigin: Origin;
}

export interface OperatorsSection {
  title: string;
  /** "Dados do Campo X" quando os dados são do campo de um poço. */
  subtitle: string | null;
  provenance: Provenance;
  operator: Value;
  flow: Value;
  facilities: Value;
  team: Value;
  institutions: { items: string[]; origin: Origin };
}

export interface Paper extends Omit<AcademicPaper, "link"> {
  origin: Origin;
}

export interface AcademicSection {
  title: string;
  subtitle: string | null;
  provenance: Provenance;
  papers: Paper[];
}

export interface InterviewsSection {
  title: string;
  provenance: Provenance;
  interview: { entrevistado: string; duracao: string; tema: string; trecho: string; origin: Origin } | null;
  testimonial: { autor: string; tempoAtuacao: string; depoimento: string; origin: Origin } | null;
}

export interface ItemContent {
  production: ProductionSection;
  operators: OperatorsSection;
  academic: AcademicSection;
  interviews: InterviewsSection;
}

// ---------------------------------------------------------------------------
// Gerador pseudoaleatório determinístico
// ---------------------------------------------------------------------------

/** Hash FNV-1a de 32 bits. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32: números em [0, 1) a partir da semente. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Rng {
  between: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  pick: <T>(list: readonly T[]) => T;
  sample: <T>(list: readonly T[], count: number) => T[];
}

function rngFor(item: Pick<AnpFeature, "camada" | "titulo">): Rng {
  const next = seededRandom(hashString(`${item.camada}|${item.titulo}`));
  const between = (min: number, max: number) => min + next() * (max - min);
  const int = (min: number, max: number) => Math.floor(between(min, max + 1));
  return {
    between,
    int,
    pick: (list) => list[int(0, list.length - 1)]!,
    sample: (list, count) => {
      const copy = [...list];
      const out = [];
      while (copy.length && out.length < count) out.push(copy.splice(int(0, copy.length - 1), 1)[0]!);
      return out;
    },
  };
}

// ---------------------------------------------------------------------------
// Tipos de item, títulos e atributos
// ---------------------------------------------------------------------------

interface Kind {
  /** "Campo", "Poço"... */
  noun: string;
  /** "no Campo", "na Bacia" (seção 2) e "do Campo", "da Bacia" (seção 3). */
  at: string;
  of: string;
}

const KINDS: Record<string, Kind> = {
  campos: { noun: "Campo", at: "no Campo", of: "do Campo" },
  pocos: { noun: "Poço", at: "no Poço", of: "do Poço" },
  bacias: { noun: "Bacia", at: "na Bacia", of: "da Bacia" },
  blocos: { noun: "Bloco", at: "no Bloco", of: "do Bloco" },
  sismica2d: { noun: "Levantamento", at: "no Levantamento", of: "do Levantamento" },
  sismica3d: { noun: "Levantamento", at: "no Levantamento", of: "do Levantamento" },
  dutos: { noun: "Duto", at: "no Duto", of: "do Duto" },
  instalacoes: { noun: "Instalação", at: "na Instalação", of: "da Instalação" },
};

const DEFAULT_KIND: Kind = { noun: "Item", at: "no Item", of: "do Item" };

export function itemKind(camada: string): Kind {
  return KINDS[camada] ?? DEFAULT_KIND;
}

export const PRODUCTION_TITLE = "Painel de Produção & BI ANP (Dados Atualizados)";
export const INTERVIEWS_TITLE = "Entrevistas de Experts & Depoimentos de Campo";

export function operatorsTitle(camada: string): string {
  return `Quem Opera e Trabalha ${itemKind(camada).at}`;
}

export function academicTitle(camada: string, count: number): string {
  return `Acervo Científico & Produção Acadêmica ${itemKind(camada).of} (${count})`;
}

function attr(item: AnpFeature, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = item.atributos.find((a) => a.chave === key)?.valor?.trim();
    if (value) return value;
  }
  return undefined;
}

/** Item de gás: fluido principal (campos) ou tipo/fluido do duto/instalação. */
export function isGasItem(item: AnpFeature): boolean {
  const fluid = (attr(item, "FLUIDO_PRI", "FLUIDO") ?? item.tipo)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  return /^gas|gasoduto|upgn/.test(fluid);
}

/** Prioridade: seed > ANP > mock (o primeiro valor que existir). */
function resolve(seed: string | undefined, anp: string | undefined, mock: () => string): Value {
  if (seed) return { text: seed, origin: "seed" };
  if (anp) return { text: anp, origin: "anp" };
  return { text: mock(), origin: "mock" };
}

export function provenanceOf(origins: readonly Origin[]): Provenance {
  const mocks = origins.filter((origin) => origin === "mock").length;
  if (!mocks) return null;
  return mocks === origins.length ? "ilustrativo" : "parcial";
}

const fmt = (value: number, digits = 0) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

const num = (value: number | undefined, suffix = "", digits = 0) =>
  value === undefined || !Number.isFinite(value) ? undefined : `${fmt(value, digits)}${suffix}`;

/** Profundidade da ANP ("2781.9" ou "2781,9") no padrão brasileiro ("2.781,9"). */
function depthText(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const value = Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw);
  return Number.isFinite(value) ? fmt(value, 1) : raw;
}

// ---------------------------------------------------------------------------
// 1. Painel de produção
// ---------------------------------------------------------------------------

/** Faixas do mock por tipo de item (Recôncavo: campos terrestres maduros). */
function productionScale(camada: string): { oil: [number, number]; wells: [number, number] } {
  switch (camada) {
    case "pocos":
      return { oil: [3, 90], wells: [1, 1] };
    case "bacias":
      return { oil: [15000, 30000], wells: [1500, 3500] };
    case "blocos":
    case "sismica2d":
    case "sismica3d":
      return { oil: [10, 300], wells: [0, 12] };
    case "dutos":
    case "instalacoes":
      return { oil: [800, 9000], wells: [40, 400] };
    default:
      return { oil: [20, 2500], wells: [5, 300] };
  }
}

/** 12 meses com tendência suave e ruído pequeno, terminando perto do valor atual. */
function mockHistory(rng: Rng, current: number): number[] {
  const slope = rng.between(-0.015, 0.01);
  const start = current / (1 + slope * 11);
  return Array.from({ length: 12 }, (_, month) => {
    const noise = 1 + rng.between(-0.03, 0.03);
    return Math.max(1, Math.round(start * (1 + slope * month) * noise));
  });
}

const WELL_STATUS = [
  "Produzindo",
  "Produzindo (bombeio mecânico)",
  "Fechado temporariamente",
  "Injetor de água",
];

function buildProduction(item: AnpFeature, rng: Rng, seed: Field | null): ProductionSection {
  const well = item.camada === "pocos";
  const anpData = seed?.anpData ?? {};
  const gas = isGasItem(item);
  const scale = productionScale(item.camada);

  const oilMock = rng.between(...scale.oil) * (gas ? 0.15 : 1);
  // Gás em mil m³/d: em campo de óleo, uma fração; em campo de gás, maior que o óleo
  const gasMock = gas ? Math.max(oilMock * rng.between(1.5, 4), 20) : oilMock * rng.between(0.02, 0.12);
  const oil = resolve(num(anpData.producaoOleoBblDia), undefined, () => fmt(Math.round(oilMock)));
  const gasValue = resolve(num(anpData.producaoGasMilM3Dia, "", 1), undefined, () => fmt(gasMock, 1));
  const bsw = resolve(num(anpData.bswMedio, "%"), undefined, () => `${fmt(rng.int(60, 95))}%`);
  const api = resolve(num(anpData.grauApi, "°", 1), undefined, () => `${fmt(rng.between(30, 40), 1)}°`);
  const anpDepth = depthText(attr(item, "profundidade"));
  const depth = well
    ? resolve(undefined, anpDepth && `${anpDepth} m`, () => `${fmt(rng.int(500, 3000))} m`)
    : resolve(num(anpData.profundidadeMediaM, " m"), undefined, () => `${fmt(rng.int(500, 3000))} m`);
  const fourth = well
    ? { label: "Situação", value: resolve(undefined, undefined, () => rng.pick(WELL_STATUS)) }
    : {
        label: "Poços Ativos",
        value: resolve(num(anpData.pocosAtivos), undefined, () => fmt(rng.int(...scale.wells))),
      };

  const stats = [
    { label: well ? "Óleo do poço (bbl/dia)" : "Óleo (bbl/dia)", value: oil },
    { label: "Gás (mil m³/d)", value: gasValue },
    fourth,
    { label: "BSW Médio (Água)", value: bsw },
    { label: "Grau API", value: api },
    { label: well ? "Profundidade" : "Profundidade Média", value: depth },
  ];

  const seedHistory = anpData.historicoProducao12m;
  const history = seedHistory?.length ? seedHistory : mockHistory(rng, gas ? gasMock : Math.max(oilMock, 1));
  const historyOrigin: Origin = seedHistory?.length ? "seed" : "mock";
  const origins = [...stats.map((s) => s.value.origin), historyOrigin];

  return {
    title: PRODUCTION_TITLE,
    provenance: provenanceOf(origins),
    source: origins.includes("seed") ? "Fonte: acervo PCED" : null,
    stats,
    history,
    historyOrigin,
  };
}

// ---------------------------------------------------------------------------
// 2. Quem opera e trabalha
// ---------------------------------------------------------------------------

const INSTITUTIONS = ["UFBA", "UFRB", "SENAI CIMATEC", "IFBA"] as const;

interface Context {
  name: string;
  basin: string;
  field: string | undefined;
  operator: string | undefined;
}

function context(item: AnpFeature, seed: Field | null): Context {
  return {
    name: item.titulo,
    basin: attr(item, "NOM_BACIA", "bacia_nome") ?? "Recôncavo",
    field: seed?.nome ?? attr(item, "campo_nome", "NOM_CAMPO"),
    operator: seed?.operador ?? attr(item, "OPERADOR_C", "operadora", "NOME_OPER", "EMPRESA"),
  };
}

const FLOW_TEMPLATES: Record<string, readonly ((c: Context) => string)[]> = {
  campos: [
    (c) =>
      `Óleo coletado em linhas de surgência até a estação coletora de ${c.name} e enviado por oleoduto à Refinaria de Mataripe.`,
    (c) =>
      `Produção de ${c.name} reunida em estação satélite e transferida por duto e carretas-tanque para o terminal da Bacia do ${c.basin}.`,
  ],
  pocos: [
    (c) =>
      `Linha de produção do poço até a estação coletora${c.field ? ` do campo ${c.field}` : ""}, com medição por teste periódico.`,
    () => "Fluxo do poço levado por linha de surgência ao satélite de produção mais próximo.",
  ],
  bacias: [
    (c) =>
      `Malha de oleodutos e gasodutos que liga os campos da Bacia do ${c.basin} às refinarias e UPGNs da região.`,
  ],
  dutos: [
    (c) =>
      `${c.name} integra a malha de escoamento da Bacia do ${c.basin}, entre instalações de coleta e tratamento.`,
  ],
  instalacoes: [
    (c) =>
      `${c.name} recebe a produção de campos vizinhos da Bacia do ${c.basin} por dutos e carretas-tanque.`,
  ],
};

const FACILITIES = [
  "Estação coletora com separadores trifásicos, tanques de armazenamento e tratamento de água produzida.",
  "Satélites de produção, bombeio mecânico nos poços e estação de injeção de água.",
  "Separadores bifásicos, aquecedores e unidade de compressão de gás.",
];

const FACILITIES_BY_KIND: Record<string, readonly string[]> = {
  dutos: ["Válvulas de bloqueio, lançadores e recebedores de pig e estações de medição ao longo do traçado."],
  instalacoes: ["Unidades de processamento, tancagem, sistemas de medição fiscal e utilidades."],
  sismica2d: [
    "Base de campo temporária, sismógrafos e equipes de topografia e registro durante a aquisição.",
  ],
  sismica3d: [
    "Base de campo temporária, sismógrafos e equipes de topografia e registro durante a aquisição.",
  ],
  blocos: ["Área em fase exploratória: locações de poços e acessos previstos no plano de trabalho."],
};

/** "Dados do Campo X" quando as seções mostram o campo de um poço. */
function fieldSubtitle(item: AnpFeature, seed: SeedAssociation<Field> | null): string | null {
  if (seed?.via !== "poco") return null;
  return `Dados do Campo ${attr(item, "campo_nome") ?? seed.field.nome}`;
}

function buildOperators(item: AnpFeature, rng: Rng, seed: SeedAssociation<Field> | null): OperatorsSection {
  const field = seed?.field ?? null;
  const log = field?.logistica ?? {};
  const c = context(item, field);
  const kind = item.camada;
  const anpOperator = attr(item, "OPERADOR_C", "operadora", "NOME_OPER", "EMPRESA", "titularidade");

  const operator = resolve(field?.operador, anpOperator, () =>
    kind === "bacias"
      ? "Diversos concessionários (contratos da ANP)"
      : "Operador independente (concessão ANP)",
  );
  const flowTemplates = FLOW_TEMPLATES[kind] ?? FLOW_TEMPLATES.campos!;
  const flow = resolve(log.escoamento, undefined, () => rng.pick(flowTemplates)(c));
  const facilities = resolve(log.instalacoes, undefined, () =>
    rng.pick(FACILITIES_BY_KIND[kind] ?? FACILITIES),
  );
  const team = resolve(log.equipeLocal, undefined, () => {
    const people =
      kind === "bacias" ? rng.int(800, 2500) : kind === "pocos" ? rng.int(4, 15) : rng.int(15, 120);
    return `Cerca de ${fmt(people)} técnicos de produção, operadores e engenheiros em turnos de revezamento.`;
  });
  const institutions = log.pesquisaInstituicoes?.length
    ? { items: log.pesquisaInstituicoes, origin: "seed" as const }
    : { items: rng.sample(INSTITUTIONS, rng.int(2, 3)), origin: "mock" as const };

  return {
    title: operatorsTitle(kind),
    subtitle: fieldSubtitle(item, seed),
    provenance: provenanceOf([
      operator.origin,
      flow.origin,
      facilities.origin,
      team.origin,
      institutions.origin,
    ]),
    operator,
    flow,
    facilities,
    team,
    institutions,
  };
}

// ---------------------------------------------------------------------------
// 3. Acervo científico
// ---------------------------------------------------------------------------

const PAPER_TYPES = ["Artigo", "TCC", "Dissertação"] as const;

const PAPER_TITLES: readonly ((c: Context, noun: string) => string)[] = [
  (c, noun) =>
    `Caracterização geológica e petrofísica ${noun === "Campo" ? "do campo" : "da área de"} ${c.name}, Bacia do ${c.basin}`,
  (c) => `Análise do declínio de produção e oportunidades de revitalização em ${c.name}`,
  (c) => `Gestão da água produzida em campos maduros: o caso de ${c.name}`,
  (c) => `Avaliação de métodos de recuperação avançada aplicáveis a ${c.name} (Bacia do ${c.basin})`,
  (c) => `Integração de dados sísmicos e de poços na área de ${c.name}`,
];

const PAPER_SUMMARIES: readonly ((c: Context) => string)[] = [
  (c) =>
    `Reúne dados públicos da ANP sobre ${c.name} para discutir o comportamento do reservatório e a produção ao longo do tempo na Bacia do ${c.basin}.`,
  (c) =>
    `Estudo de caso sobre ${c.name}, com foco em custos operacionais, eficiência e alternativas técnicas para estender a vida útil da produção.`,
  (c) =>
    `Trabalho acadêmico que relaciona a geologia local, os dados de poços e a infraestrutura de ${c.name}${c.operator ? `, operado por ${c.operator}` : ""}.`,
];

function buildAcademic(item: AnpFeature, rng: Rng, seed: SeedAssociation<Field> | null): AcademicSection {
  const field = seed?.field ?? null;
  const c = context(item, field);
  const kind = itemKind(item.camada);
  const real = field?.academicPapers ?? [];
  const papers: Paper[] = real.length
    ? real.map(({ link: _link, ...paper }) => ({ ...paper, origin: "seed" as const }))
    : rng.sample(PAPER_TITLES, rng.int(1, 3)).map((title) => {
        const instituicao = rng.pick(INSTITUTIONS);
        return {
          titulo: title(c, kind.noun),
          tipo: rng.pick(PAPER_TYPES),
          autor: `Pesquisador(a) – ${instituicao}`,
          ano: rng.int(2012, 2024),
          instituicao,
          resumo: rng.pick(PAPER_SUMMARIES)(c),
          origin: "mock" as const,
        };
      });
  return {
    title: academicTitle(item.camada, papers.length),
    subtitle: fieldSubtitle(item, seed),
    provenance: provenanceOf(papers.map((p) => p.origin)),
    papers,
  };
}

// ---------------------------------------------------------------------------
// 4. Entrevistas e depoimentos
// ---------------------------------------------------------------------------

const INTERVIEWEES = [
  "Engenheira de reservatórios",
  "Geólogo de desenvolvimento",
  "Engenheiro de produção",
  "Pesquisadora em geociências",
] as const;

const THEMES: readonly ((c: Context, kind: Kind) => string)[] = [
  (c) => `Como manter ${c.name} produzindo em uma bacia madura`,
  (c, kind) =>
    `O que os dados da ANP contam sobre ${kind.of.split(" ")[0] === "da" ? "a" : "o"} ${kind.noun.toLowerCase()} ${c.name}`,
  (c) => `Água produzida, custos e tecnologia na Bacia do ${c.basin}`,
];

const QUOTES: readonly ((c: Context) => string)[] = [
  (c) =>
    `Em ${c.name}, cada ponto percentual de eficiência faz diferença: a gente trabalha com muita água junto do óleo e precisa tratar tudo com cuidado.`,
  (c) =>
    `A Bacia do ${c.basin} ensina que conhecer bem o reservatório vale mais do que perfurar muito. Os dados antigos ainda guiam decisões novas.`,
  () =>
    "O desafio hoje é combinar a experiência das equipes de campo com ferramentas digitais de monitoramento.",
];

const WORKERS = [
  "Técnico de produção",
  "Operadora de estação coletora",
  "Supervisor de sonda de workover",
  "Técnica de segurança do trabalho",
] as const;

const TESTIMONIES: readonly ((c: Context) => string)[] = [
  (c) =>
    `Conheço cada linha e cada válvula de ${c.name}. A rotina é puxada, mas ver a produção chegando na estação compensa.`,
  (c) =>
    `Quando comecei na Bacia do ${c.basin}, quase tudo era manual. Hoje temos medição remota, mas o olho do operador continua importante.`,
  () =>
    "Segurança vem antes de tudo: o trabalho em campo maduro exige atenção com equipamentos que já têm muitos anos de uso.",
];

function buildInterviews(item: AnpFeature, rng: Rng, seed: SeedAssociation<Field> | null): InterviewsSection {
  const media = seed?.field.midia;
  const c = context(item, seed?.field ?? null);
  const kind = itemKind(item.camada);
  const expert = media?.entrevistaExpert;
  const worker = media?.depoimentoTrabalhador;

  const interview = expert
    ? {
        entrevistado: expert.entrevistado,
        duracao: expert.duracao,
        tema: expert.tema,
        trecho: expert.trechoTranscricao,
        origin: "seed" as const,
      }
    : {
        entrevistado: rng.pick(INTERVIEWEES),
        duracao: `${rng.int(8, 32)}:${String(rng.int(0, 59)).padStart(2, "0")}`,
        tema: rng.pick(THEMES)(c, kind),
        trecho: rng.pick(QUOTES)(c),
        origin: "mock" as const,
      };
  const testimonial = worker
    ? { ...worker, origin: "seed" as const }
    : {
        autor: rng.pick(WORKERS),
        tempoAtuacao: `${rng.int(6, 30)} anos de campo`,
        depoimento: rng.pick(TESTIMONIES)(c),
        origin: "mock" as const,
      };
  return {
    title: INTERVIEWS_TITLE,
    provenance: provenanceOf([interview.origin, testimonial.origin]),
    interview,
    testimonial,
  };
}

// ---------------------------------------------------------------------------

/**
 * As quatro seções de um item. O painel de produção usa o seed só quando o item é o próprio
 * campo (num poço, os números são do poço); as outras seções usam o campo também via poço.
 */
export function buildItemContent(item: AnpFeature, seed: SeedAssociation<Field> | null): ItemContent {
  const rng = rngFor(item);
  return {
    production: buildProduction(item, rng, seed?.via === "campo" ? seed.field : null),
    operators: buildOperators(item, rng, seed),
    academic: buildAcademic(item, rng, seed),
    interviews: buildInterviews(item, rng, seed),
  };
}
