/**
 * Fluxogramas dos 8 módulos da Área de Regulação ("/regulacao").
 *
 * Cada fluxograma segue as sínteses visuais das etapas da regulação de E&P (fluxos da ANP
 * adaptados pelo grupo de pesquisa). Os nós ligam o fluxograma aos itens de "Fluxo de
 * Atividades & Decisões" do módulo:
 * - `step`: índice do item do módulo ao qual o nó corresponde (clique leva até ele);
 * - `goto`: id de outro módulo, quando o nó é a porta de entrada da etapa seguinte.
 */

/** Quem executa a atividade (mesma legenda das sínteses da ANP). */
export type FlowActor = "anp" | "operator" | "gov" | "milestone" | "decision";

export interface FlowNode {
  label: string;
  /** Documentos ou observação curta mostrados abaixo do rótulo. */
  detail?: string;
  actor: FlowActor;
  step?: number;
  goto?: string;
}

export interface FlowBranch {
  /** Rótulo da saída da decisão (ex.: "Sim", "Não"). */
  label: string;
  items: FlowNode[];
}

export interface FlowDecision {
  decision: FlowNode;
  branches: FlowBranch[];
}

export type FlowItem = FlowNode | FlowDecision;

export interface FlowLane {
  title: string;
  caption?: string;
  items: FlowItem[];
  /** Observação mostrada ao fim da faixa (ex.: retorno ao início do ciclo). */
  note?: string;
}

export interface ModuleFlowchart {
  title: string;
  lanes: FlowLane[];
  source: string;
}

export const isDecision = (item: FlowItem): item is FlowDecision => "decision" in item;

export const ACTOR_LABELS: Record<FlowActor, string> = {
  anp: "ANP",
  operator: "Operador",
  gov: "Outra instituição governamental",
  milestone: "Início, fim ou marco do processo",
  decision: "Decisão",
};

export const FLOWCHARTS: Record<string, ModuleFlowchart> = {
  "licitacao-opc": {
    title: "Rodadas de Licitação e Oferta Permanente de Concessão",
    lanes: [
      {
        title: "Rodadas de Licitação",
        caption: "Processo competitivo para concessão de blocos e campos",
        items: [
          { label: "Preparação pela ANP", detail: "Diretrizes do CNPE", actor: "milestone", step: 0 },
          {
            label: "Publicação do Pré-Edital",
            detail: "Audiência pública / workshops",
            actor: "anp",
            step: 1,
          },
          {
            label: "Manifestação de Interesse",
            detail: "Pacote de dados e termo de confidencialidade",
            actor: "operator",
            step: 1,
          },
          { label: "Publicação do Edital", actor: "anp", step: 1 },
          {
            label: "Qualificação técnica, jurídica e econômico-financeira",
            detail: "PEM · Bônus de Assinatura · Garantias Financeiras",
            actor: "operator",
            step: 2,
          },
          { label: "Realização da Rodada (ofertas)", actor: "anp", step: 3 },
          { label: "Julgamento", actor: "anp", step: 3 },
          { label: "Homologação do Julgamento", actor: "anp", step: 4 },
          { label: "Celebração do Contrato", actor: "milestone", goto: "contrato" },
        ],
      },
      {
        title: "Oferta Permanente de Concessão (OPC)",
        caption: "Mecanismo contínuo para blocos e áreas com acumulações marginais",
        items: [
          { label: "Inscrição", detail: "Formulário eletrônico de inscrição", actor: "milestone", step: 1 },
          {
            label: "Declaração de Interesse",
            detail: "Carta de crédito, depósito caução, seguro-garantia ou garantia de oferta",
            actor: "operator",
            step: 1,
          },
          { label: "Abertura do Ciclo", actor: "anp", step: 1 },
          { label: "Sessão Pública de Ofertas", actor: "anp", step: 3 },
          { label: "Julgamento", actor: "anp", step: 3 },
          {
            label: "Qualificação técnica, jurídica, econômico-financeira, fiscal e trabalhista",
            actor: "anp",
            step: 2,
          },
          { label: "Assinatura do Contrato", actor: "operator", goto: "contrato" },
          { label: "Encerramento do Ciclo", actor: "anp", step: 4 },
          { label: "Inclusão de Áreas", actor: "anp", step: 0 },
          { label: "Avaliação pelos interessados", actor: "anp", step: 0 },
        ],
        note: "Retorno ao início: um novo ciclo da OPC é aberto.",
      },
      {
        title: "Preparação da inclusão de áreas na OPC",
        caption: "ANP e outras instituições",
        items: [
          { label: "Indicação e consolidação dos blocos", actor: "anp", step: 0 },
          { label: "Diretrizes ambientais", actor: "gov", step: 0 },
          { label: "Manifestação conjunta MMA e MME", actor: "gov", step: 0 },
          { label: "Atualização da avaliação geológica e econômica", actor: "anp", step: 0 },
          { label: "Consulta e audiência públicas do edital", actor: "anp", step: 0 },
          { label: "Análise TCU", actor: "gov", step: 0 },
          { label: "Publicação do edital", actor: "anp", step: 1 },
        ],
      },
    ],
    source:
      "ANP, 2024; elaboração com base nos fluxos de Rodadas de Licitação e Oferta Permanente de Concessão.",
  },

  contrato: {
    title: "Da homologação à assinatura do contrato",
    lanes: [
      {
        title: "Formalização contratual",
        caption: "A licitante vencedora comprova o bônus e as garantias e assina o contrato",
        items: [
          { label: "Homologação do Julgamento", actor: "anp", goto: "licitacao-opc" },
          {
            label: "Documentação de assinatura",
            detail: "Regularidade fiscal e trabalhista",
            actor: "operator",
            step: 0,
          },
          { label: "Comprovação do Bônus de Assinatura", actor: "operator", step: 0 },
          {
            label: "Garantias financeiras",
            detail: "Do PEM (rodadas) ou do PTI (OPC)",
            actor: "operator",
            step: 1,
          },
          { label: "Assinatura do Contrato de Concessão", actor: "milestone", step: 2 },
          {
            decision: { label: "Tipo de área", actor: "decision", step: 2 },
            branches: [
              {
                label: "Bloco exploratório",
                items: [
                  { label: "Início do 1º Período Exploratório", actor: "operator", goto: "exploracao" },
                ],
              },
              {
                label: "Acumulação marginal",
                items: [
                  { label: "Início do período de reabilitação", actor: "operator", goto: "reabilitacao" },
                ],
              },
            ],
          },
        ],
      },
    ],
    source: "ANP — Assinatura dos contratos / documentos e garantias financeiras; Lei nº 9.478/1997.",
  },

  exploracao: {
    title: "Síntese da fase exploratória",
    lanes: [
      {
        title: "1. Início e planejamento do período exploratório",
        items: [
          { label: "Assinatura do Contrato de Concessão", actor: "operator", goto: "contrato" },
          { label: "Início do 1º Período Exploratório", actor: "operator", step: 0 },
          { label: "Programa Exploratório Mínimo (PEM)", actor: "operator", step: 0 },
          { label: "Plano de Trabalho Exploratório (PTE)", actor: "operator", step: 0 },
          {
            label: "Entrega do 1º PAT/OAT",
            detail: "60 dias antes do aniversário do contrato",
            actor: "operator",
            step: 0,
          },
          { label: "ANP analisa", detail: "30 dias", actor: "anp", step: 0 },
          {
            label: "PAT aprovado",
            detail: "Se não aprovado, o operador revisa o programa",
            actor: "operator",
            step: 0,
          },
        ],
      },
      {
        title: "2. Execução das atividades exploratórias (PEM)",
        caption: "Notificações e relatórios apresentados à ANP nos prazos regulatórios",
        items: [
          {
            label: "Sísmica e aquisições",
            detail: "NLG · processamento sísmico · levantamentos geoquímicos",
            actor: "operator",
            step: 1,
          },
          {
            label: "Conteúdo local e gastos",
            detail: "RGT · RCL · Relatório Trimestral de Certificação",
            actor: "operator",
            step: 2,
          },
          {
            label: "Outros relatórios técnicos",
            detail: "Ensaios de PVT · Geoquímica de Poço (RGP) · Ensaios Petrofísicos (RPF)",
            actor: "operator",
            step: 1,
          },
        ],
      },
      {
        title: "3. Decisão ao final do 1º período",
        items: [
          {
            decision: { label: "Ingressa no 2º período?", actor: "decision", step: 3 },
            branches: [
              {
                label: "Não",
                items: [
                  { label: "Notificação e plano de devolução de área", actor: "operator", step: 3 },
                  { label: "PDI conceitual (devolução)", actor: "operator", goto: "descomissionamento" },
                  { label: "Programa de desativação — órgão ambiental", actor: "operator", step: 3 },
                  { label: "Devolução da garantia do 1º período", actor: "anp", step: 3 },
                ],
              },
              {
                label: "Sim",
                items: [
                  { label: "Garantia financeira do 2º período", actor: "operator", step: 3 },
                  { label: "Perfuração obrigatória de um poço", actor: "operator", goto: "perfuracao" },
                  { label: "Notificação de Descoberta (ND)", actor: "operator", step: 3 },
                ],
              },
            ],
          },
        ],
      },
      {
        title: "4. Descoberta, avaliação e comercialidade",
        items: [
          { label: "Avaliação de descoberta", actor: "operator", step: 3 },
          { label: "Plano de Avaliação de Descoberta (PAD)", actor: "operator", goto: "comercialidade" },
          {
            label: "Teste de Longa Duração (TLD)",
            detail: "Inicial · mensal · final",
            actor: "operator",
            step: 3,
          },
          { label: "Declaração de Comercialidade (DC)", actor: "operator", goto: "comercialidade" },
        ],
      },
    ],
    source:
      "CF/88, art. 177; Lei nº 9.478/1997; ANP — Fase de Exploração e Contrato de Concessão; Resolução ANP nº 845/2021.",
  },

  perfuracao: {
    title: "Síntese do fluxo regulatório de perfuração",
    lanes: [
      {
        title: "Antes e durante a perfuração",
        items: [
          { label: "Início", actor: "milestone", step: 0 },
          { label: "Notificação de Perfuração de Poço", detail: "NPP / NPRP", actor: "operator", step: 0 },
          {
            label: "Licenças e autorizações",
            detail: "Licença ambiental (LAEP) · NCSB, quando aplicável",
            actor: "operator",
            step: 0,
          },
          { label: "Início da Perfuração", actor: "operator", step: 1 },
          {
            label: "Comunicação de Início (CIPP)",
            detail: "Envio à ANP em até 6 h após o início",
            actor: "operator",
            step: 1,
          },
          {
            label: "Situação Operacional do Poço (SOP)",
            detail: "Acompanhamento operacional",
            actor: "operator",
            step: 2,
          },
          {
            decision: { label: "Descoberta?", actor: "decision", step: 3 },
            branches: [
              {
                label: "Sim",
                items: [
                  { label: "Notificação de Descoberta (ND)", actor: "operator", step: 3 },
                  { label: "Notificação de Perfilagens (NPR)", actor: "operator", step: 3 },
                ],
              },
              {
                label: "Não",
                items: [{ label: "Notificação de Perfilagens (NPR)", actor: "operator", step: 3 }],
              },
            ],
          },
          { label: "Relatório Final de Perfuração (FP)", actor: "operator", step: 3 },
        ],
      },
      {
        title: "Destino do poço e resultados",
        items: [
          {
            decision: { label: "Destino do poço", actor: "decision", step: 4 },
            branches: [
              {
                label: "Completação",
                items: [{ label: "Relatório de Completação (RCP)", actor: "operator", step: 4 }],
              },
              {
                label: "Abandono",
                items: [{ label: "Relatório de Abandono (RAP/RFAP)", actor: "operator", step: 4 }],
              },
              {
                label: "Suspensão temporária / reentrada",
                items: [
                  { label: "Comunicação de Reentrada", actor: "operator", step: 4 },
                  { label: "Notificação de Conclusão de Reentrada", actor: "operator", step: 4 },
                ],
              },
            ],
          },
          { label: "Resultado de Poço (RP)", actor: "operator", step: 4 },
          { label: "Relatório Final de Poço Exploratório (RFP)", actor: "operator", step: 4 },
          { label: "Fim / subsídios para a avaliação exploratória", actor: "milestone", goto: "exploracao" },
        ],
      },
    ],
    source:
      "Lei nº 9.478/1997; Resolução ANP nº 699/2017; ANP — Documentos para perfuração, Codificação de Poços e Manuais de carga (CIPP, FP, RFAP, RP).",
  },

  reabilitacao: {
    title: "Síntese da fase de reabilitação",
    lanes: [
      {
        title: "1. Entrada na fase de reabilitação",
        caption: "Na assinatura, a vencedora comprova o bônus e as garantias associadas ao PTI",
        items: [
          { label: "Assinatura do Contrato de Concessão", actor: "operator", goto: "contrato" },
          { label: "Início do período de reabilitação", actor: "operator", step: 0 },
          { label: "Programa de Trabalho Inicial (PTI)", actor: "operator", step: 0 },
          { label: "PAT/OAT", detail: "Programa Anual de Trabalho e Orçamento", actor: "operator", step: 0 },
          {
            label: "Início das atividades de reabilitação",
            detail: "Cronograma de reabilitação",
            actor: "operator",
            step: 1,
          },
        ],
      },
      {
        title: "2. Avaliação técnica",
        items: [
          { label: "TLD inicial", actor: "operator", step: 2 },
          { label: "TLD semanal", actor: "operator", step: 2 },
          { label: "TLD final", actor: "operator", step: 2 },
        ],
      },
      {
        title: "3. Decisão sobre comercialidade",
        caption: "A decisão encerra a lógica da reabilitação: o campo segue para produção ou para devolução",
        items: [
          {
            decision: { label: "Comercialidade?", actor: "decision", step: 3 },
            branches: [
              {
                label: "Sim",
                items: [
                  { label: "Declaração de Comercialidade (DC)", actor: "operator", goto: "comercialidade" },
                  { label: "Entrada na Fase de Produção", actor: "milestone", goto: "desenvolvimento" },
                ],
              },
              {
                label: "Não",
                items: [
                  { label: "Notificação de Devolução de Área", actor: "operator", step: 3 },
                  { label: "Plano de Devolução de Área", actor: "operator", step: 3 },
                  { label: "PDI Conceitual — Devolução", actor: "operator", goto: "descomissionamento" },
                  { label: "Programa de Desativação — órgão ambiental", actor: "operator", step: 3 },
                  { label: "Devolução da garantia financeira", actor: "anp", step: 3 },
                ],
              },
            ],
          },
        ],
      },
    ],
    source:
      "Lei nº 9.478/1997; Resolução CNPE nº 17/2017; ANP — Oferta Permanente de Concessão, Devolução de Áreas e Resolução ANP nº 817/2020.",
  },

  comercialidade: {
    title: "Da descoberta à criação do campo",
    lanes: [
      {
        title: "Sequência típica das atividades de E&P",
        caption: "A fase de produção se inicia com a Declaração de Comercialidade",
        items: [
          {
            label: "Houve descoberta?",
            detail: "Notificação de Descoberta (ND)",
            actor: "operator",
            goto: "perfuracao",
          },
          {
            label: "Submete o PAD à ANP",
            detail: "Plano de Avaliação de Descoberta",
            actor: "operator",
            step: 0,
          },
          {
            label: "Avaliação da descoberta",
            detail: "Inclui TLD, quando aplicável",
            actor: "operator",
            step: 0,
          },
          {
            decision: { label: "Descoberta comercial?", actor: "decision", step: 1 },
            branches: [
              {
                label: "Não",
                items: [
                  { label: "Relatório Final de Avaliação de Descoberta (RFAD)", actor: "operator", step: 1 },
                  { label: "Devolve a área", actor: "milestone", goto: "descomissionamento" },
                ],
              },
              {
                label: "Sim",
                items: [{ label: "Declara a comercialidade (DC)", actor: "operator", step: 1 }],
              },
            ],
          },
          { label: "Criação do campo", detail: "Análise e delimitação pela ANP", actor: "anp", step: 2 },
          { label: "Início da fase de produção", actor: "milestone", step: 3 },
        ],
        note: "Excepcionalmente, a fase de exploração pode ser prorrogada para execução do PAD e eventual DC, conforme regras da ANP.",
      },
    ],
    source:
      "José Alberto Bucheb — Petrobras (adaptado); ANP — Avaliação de Descoberta, Declaração de Comercialidade e PAD; Resolução ANP nº 845/2021.",
  },

  desenvolvimento: {
    title: "Síntese da fase de produção",
    lanes: [
      {
        title: "1. Entrada na fase de produção e aprovação do PD",
        caption: "O PD consolida o planejamento técnico, operacional, econômico, ambiental e de abandono",
        items: [
          { label: "Declaração de Comercialidade", actor: "milestone", goto: "comercialidade" },
          { label: "Apresentação do Plano de Desenvolvimento (PD)", actor: "operator", step: 0 },
          {
            decision: { label: "ANP analisa o PD", actor: "anp", step: 1 },
            branches: [
              {
                label: "Ajustes necessários",
                items: [{ label: "Operador reapresenta o PD ajustado", actor: "operator", step: 0 }],
              },
              { label: "Aprovado", items: [{ label: "PD aprovado", actor: "operator", step: 1 }] },
            ],
          },
          { label: "Início da produção", actor: "operator", step: 2 },
        ],
      },
      {
        title: "2. Programas anuais e documentos recorrentes",
        items: [
          {
            label: "PAP — Programa Anual de Produção",
            detail: "Metas e previsão de produção",
            actor: "operator",
            step: 2,
          },
          {
            label: "PAT — Programa Anual de Trabalho e Orçamento",
            detail: "Atividades e investimentos",
            actor: "operator",
            step: 2,
          },
          {
            label: "BAR — Boletim Anual de Reservas",
            detail: "Estimativas anuais de reservas",
            actor: "operator",
            step: 2,
          },
        ],
      },
      {
        title: "3. Gestão da produção e reportes à ANP",
        items: [
          {
            label: "BMP — Boletim Mensal de Produção",
            detail: "Produção, injeção e movimentação de fluidos",
            actor: "operator",
            step: 2,
          },
          {
            label: "Cargas pelos sistemas da ANP",
            detail: "SIGO, SISO, SGSO, entre outros",
            actor: "operator",
            step: 2,
          },
          {
            label: "Integridade de poços e instalações",
            detail: "Inspeções, monitoramento e manutenção",
            actor: "operator",
            step: 3,
          },
          { label: "Segurança operacional e inventário de GEE", actor: "operator", step: 3 },
        ],
      },
      {
        title: "Fim da produção",
        caption: "Duração conforme o regime contratual e eventual prorrogação",
        items: [
          { label: "Produz", actor: "operator", step: 3 },
          {
            decision: { label: "Encerramento", actor: "decision", step: 3 },
            branches: [
              {
                label: "Abandona e recupera",
                items: [{ label: "Devolve a área", actor: "milestone", goto: "descomissionamento" }],
              },
              {
                label: "Reverte os bens",
                items: [{ label: "Devolve a área", actor: "milestone", goto: "descomissionamento" }],
              },
            ],
          },
        ],
      },
    ],
    source:
      "Lei nº 9.478/1997; ANP — Produção, Desenvolvimento e Plano de Desenvolvimento, PAP/PAT, BAR e BMP; Resolução ANP nº 845/2021.",
  },

  descomissionamento: {
    title: "Descomissionamento e desativação",
    lanes: [
      {
        title: "Do planejamento à devolução da área",
        caption: "O descomissionamento deve ser planejado com antecedência e integrado ao PD",
        items: [
          { label: "Planejamento antecipado do descomissionamento", actor: "operator", step: 0 },
          { label: "Estudos e justificativas técnicas", actor: "operator", step: 0 },
          { label: "PDI Conceitual", actor: "operator", step: 0 },
          { label: "PDI Executivo", actor: "operator", step: 0 },
          { label: "Análise da ANP", actor: "anp", step: 0 },
          { label: "Programa de desativação perante o órgão ambiental", actor: "operator", step: 2 },
          {
            label: "Execução do programa",
            detail: "Abandono de poços e retirada de instalações",
            actor: "operator",
            step: 1,
          },
          { label: "Devolução da área / encerramento contratual", actor: "milestone", step: 3 },
        ],
      },
    ],
    source: "Resolução ANP nº 817/2020 (Descomissionamento de Instalações); ANP — Devolução de Áreas.",
  },
};
