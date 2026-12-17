/**
 * Contrato da API do Django (GET /api/pced-data/ e rotas de escrita), em TypeScript.
 *
 * Espelha `backend/apps/conteudo/presenters.py`. Mudou lá, muda aqui: o compilador aponta
 * todos os lugares que dependem do formato. Campos que o admin pode deixar em branco são
 * opcionais.
 */

/** Tipos de campo (valores do back-end). */
export type FieldType = "oleo" | "gas" | "transicao" | "opc";

/** Os oito temas do screening (chaves usadas em pesos, notas e parâmetros). */
export type CriterionKey =
  | "geologiaSelo"
  | "viabilidadeTecnica"
  | "superficieDutos"
  | "meioAmbiente"
  | "segurancaRiscos"
  | "aspectosSociais"
  | "economiaCapex"
  | "regulacaoMarco";

export interface ResearchMember {
  id: string;
  nome: string;
  cargo: string;
  instituicao: string;
  bio: string;
  area: string;
}

export interface Sponsor {
  nome: string;
  desc: string;
  tag: string;
}

export interface AcademicPaper {
  titulo: string;
  tipo: string;
  autor: string;
  ano: number;
  instituicao: string;
  resumo: string;
  link: string;
}

export interface AnpData {
  producaoOleoBblDia?: number;
  producaoGasMilM3Dia?: number;
  pocosAtivos?: number;
  pocosInjetores?: number;
  bswMedio?: number;
  grauApi?: number;
  rgoMedio?: number;
  profundidadeMediaM?: number;
  volumeAcumuladoMmbo?: number;
  historicoProducao12m?: number[];
}

export interface Logistics {
  escoamento?: string;
  instalacoes?: string;
  equipeLocal?: string;
  pesquisaInstituicoes?: string[];
}

export interface FieldMedia {
  entrevistaExpert?: {
    entrevistado: string;
    cargo: string;
    tema: string;
    duracao: string;
    trechoTranscricao: string;
    audioUrl?: string;
  };
  depoimentoTrabalhador?: { autor: string; tempoAtuacao: string; depoimento: string };
  noticias?: { fonte: string; manchete: string; data: string; link: string }[];
}

/** Propriedades do reservatório usadas no screening (valores e a fonte deles). */
export interface Reservoir {
  porosidadePct?: number;
  permeabilidadeMd?: number;
  espessuraReservatorioM?: number;
  espessuraSeloM?: number;
  viscosidadeCp?: number;
  fonte?: string;
}

export interface Field {
  id: string;
  nome: string;
  tipo: FieldType;
  metodoElevacao: string;
  metodoNome: string;
  operador: string;
  municipio: string;
  status: string;
  formacoes: string;
  mapX: number;
  mapY: number;
  /** Latitude/longitude (WGS84) no mapa real; null quando o campo ainda não foi georreferenciado. */
  lat: number | null;
  lng: number | null;
  anpData: AnpData;
  logistica: Logistics;
  academicPapers: AcademicPaper[];
  midia: FieldMedia;
  rvDisponivel: boolean;
  rvTipo: string;
  reservatorio?: Reservoir;
}

export interface ThematicModule {
  id: string;
  titulo: string;
  icone: string;
  resumo: string;
  topicos: string[];
}

/** Faixa numérica de uma regra Go/No-Go. */
export interface Range {
  min?: number;
  max?: number;
}

/** Critério de uma regra: faixa numérica ou lista de categorias aceitas. */
export type Criterion = Range | string[];

export interface GoNoGoRule {
  parametro: string;
  aprova: Criterion;
  incerto?: Criterion;
  fonte?: string;
  nota?: string;
}

export type MaturityLevel = "madura" | "comprovada" | "piloto" | "pesquisa";

export interface Maturity {
  nivel?: MaturityLevel;
  descricao?: string;
  fonte?: string;
}

export interface ScreeningTechnology {
  id: string;
  nome: string;
  descricao: string;
  tag: string;
  potencialBacia: string;
  cor: string;
  criteriosBase: Partial<Record<CriterionKey, number>>;
  dataGaps: string[];
  maturidade?: Maturity;
  regras?: GoNoGoRule[];
}

export interface ScreeningParameter {
  id: string;
  nome: string;
  tema: CriterionKey;
  tipo: "gng" | "desempenho";
  unidade: string;
  /** Caminho do valor no JSON do campo; caminhos unidos por "+" são somados. */
  origem: string;
  sentido: "" | "maior" | "menor";
  descricao: string;
}

export interface ScreeningReference {
  id: string;
  citacao: string;
  url: string;
}

export interface RegulatoryMilestone {
  fase: string;
  titulo: string;
  prazoMedio: string;
  orgao: string;
  descricao: string;
  entregaveis: string[];
}

export interface CollaborationDemand {
  id: string;
  titulo: string;
  autor: string;
  categoria: string;
  status: string;
  descricao: string;
  interessados: number;
  respostas: { de: string; proposta: string }[];
}

export interface LegalInstrument {
  titulo: string;
  versao: string;
  artigos: { num: string; texto: string }[];
}

/** Resposta de GET /api/pced-data/: todo o conteúdo do site. */
export interface PcedData {
  researchTeam: ResearchMember[];
  sponsors: Sponsor[];
  fields: Field[];
  thematicModules: ThematicModule[];
  screeningTechnologies: ScreeningTechnology[];
  screeningParameters?: ScreeningParameter[];
  screeningReferences?: ScreeningReference[];
  regulatoryMilestones: RegulatoryMilestone[];
  collaborationDemands: CollaborationDemand[];
  legalInstrument: LegalInstrument | null;
  /** Usuários cadastrados (ainda não enviado pelo back-end: conta como 0). */
  usersCount?: number;
}

/** Perfis aceitos no cadastro de acesso RV (valores do back-end). */
export type RvProfile =
  "Estudante/Docente" | "Operador Independente" | "Pesquisador P&D" | "Fornecedor" | "Regulador";

/** Tipo de conta do cadastro unificado: pessoa física ou representante de organização. */
export type AccountType = "individual" | "institucional";

/** Categorias de perfil do cadastro unificado (valores do back-end). */
export type ProfileCategory =
  "estudante" | "docente" | "pesquisador" | "profissional" | "empresa" | "orgao_publico" | "outro";

export type EducationLevel = "tecnico" | "graduacao" | "especializacao" | "mestrado" | "doutorado";

export interface RvAccessPayload {
  nome: string;
  email: string;
  instituicao: string;
  /** Legado do cadastro RV: o servidor converte em categoria quando ela não é enviada. */
  perfil?: RvProfile | "";
  /** Derivado da categoria no servidor (não é mais escolhido pelo cliente). */
  tipo_conta?: AccountType;
  /** Fonte única de identidade do cadastro unificado. */
  categoria?: ProfileCategory | "";
  cargo?: string;
  area_atuacao?: string;
  curso?: string;
  nivel_formacao?: EducationLevel | "";
  pais?: string;
  estado?: string;
  /** Aceite do termo de uso e da política de privacidade (obrigatório). */
  aceite_termos?: boolean;
  origem?: "pced" | "rv" | "index" | "";
}

export interface RvAccessResponse {
  id: number;
  nome: string;
  /** Rótulo da categoria escolhida (ou o perfil legado). */
  perfil: string;
  categoria?: ProfileCategory | "";
  tipoConta?: AccountType;
  /** Versão do termo aceito, registrada pelo servidor. */
  termoVersao?: string;
}

export interface DemandInterestResponse {
  id: string;
  interessados: number;
}

/** Campos editáveis do próprio cadastro (e-mail e categoria não mudam). */
export interface AccountProfileUpdate {
  nome: string;
  instituicao: string;
  cargo: string;
  area_atuacao: string;
  curso: string;
  nivel_formacao: EducationLevel | "";
  pais: string;
  estado: string;
}

/** Troca de senha: exige a senha atual e a confirmação da nova. */
export interface PasswordChange {
  senha_atual: string;
  nova_senha: string;
  nova_senha_confirmacao: string;
}

export interface AssistantConfig {
  iaAtiva: boolean;
  turnstileSiteKey: string;
}

/** Fonte citada pelo assistente. */
export interface AssistantSource {
  n: number;
  titulo: string;
  tipo: string;
  url: string;
  trecho: string;
}

/** Eventos do streaming do assistente (Server-Sent Events). */
export type AssistantEvent =
  | { type: "sources"; sources: AssistantSource[] }
  | { type: "delta"; text: string }
  | { type: "done"; cached?: boolean; stop_reason?: string }
  | { type: "degraded" | "refusal" | "error"; message: string };

/** Uma mensagem do histórico enviado ao assistente. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
