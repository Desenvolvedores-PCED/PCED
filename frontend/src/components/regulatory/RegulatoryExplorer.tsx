"use client";

/**
 * Explorador interativo da área de regulação de E&P no Brasil.
 *
 * Estrutura em 8 módulos conforme diretrizes do PCED e referências oficiais da ANP:
 * 1. Rodadas de Licitação e Oferta Permanente (OPC)
 * 2. Celebração e Assinatura do Contrato
 * 3. Fase de Exploração
 * 4. Atividades de Perfuração
 * 5. Reabilitação de Campos (Maduros e Marginais)
 * 6. Declaração de Comercialidade
 * 7. Desenvolvimento e Produção
 * 8. Descomissionamento
 *
 * Entre o ciclo de vida e o painel do módulo fica o fluxograma do módulo (RegulatoryFlowchart),
 * ligado nos dois sentidos aos itens do "Fluxo de Atividades & Decisões".
 */

import { useState } from "react";

import { FLOWCHART_ID, RegulatoryFlowchart } from "./RegulatoryFlowchart";

export interface RegulatoryModule {
  id: string;
  stepNumber: number;
  title: string;
  shortTitle: string;
  phaseTag: string;
  lead: string;
  officialRef: string;
  flowNodes: {
    title: string;
    description: string;
    actor: "anp" | "operator" | "milestone";
    actorLabel: string;
  }[];
  documents: {
    acronym: string;
    name: string;
    timing: string;
  }[];
  obligations: string[];
}

export const MODULES: RegulatoryModule[] = [
  {
    id: "licitacao-opc",
    stepNumber: 1,
    title: "1. Rodadas de Licitação e Oferta Permanente (OPC)",
    shortTitle: "Licitação & OPC",
    phaseTag: "Acesso a Áreas",
    lead: "Processos competitivos e contínuos de outorga de blocos e campos para exploração e produção de petróleo e gás natural pela ANP.",
    officialRef:
      "Lei nº 9.478/1997, Resolução CNPE nº 17/2017 e Editais da Oferta Permanente de Concessão (ANP).",
    flowNodes: [
      {
        title: "Preparação de áreas & diretrizes",
        description:
          "Indicação de blocos pela ANP, manifestação ambiental conjunta MMA/MME e pareceres governamentais.",
        actor: "anp",
        actorLabel: "ANP / Governo",
      },
      {
        title: "Publicação do Edital / Inscrição na OPC",
        description:
          "Disponibilização de regras, critérios de qualificação, pacote de dados técnicos e termo de confidencialidade.",
        actor: "anp",
        actorLabel: "ANP",
      },
      {
        title: "Qualificação técnica, jurídica e econômico-financeira",
        description:
          "Habilitação do operador e apresentação de garantias de oferta, seguro-garantia ou carta de crédito.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Sessão Pública de Ofertas & Julgamento",
        description:
          "Abertura de propostas contendo bônus de assinatura e Programa Exploratório Mínimo (PEM).",
        actor: "anp",
        actorLabel: "Comissão ANP",
      },
      {
        title: "Homologação do resultado",
        description:
          "Adjudicação do objeto e convocação da licitante vencedora para formalização contratual.",
        actor: "milestone",
        actorLabel: "Marco do Processo",
      },
    ],
    documents: [
      { acronym: "FIE", name: "Formulário Eletrônico de Inscrição", timing: "Início do processo" },
      { acronym: "TC", name: "Termo de Confidencialidade e Pacote de Dados", timing: "Acesso a dados" },
      { acronym: "GF", name: "Garantias Financeiras de Oferta e PEM", timing: "Habilitação" },
    ],
    obligations: [
      "Comprovar capacidade técnica e econômico-financeira para o bloco almejado.",
      "Apresentar garantias de oferta exigidas no edital ou na minuta da OPC.",
      "Cumprir os prazos de manifestação de interesse e depósito do bônus de assinatura.",
    ],
  },
  {
    id: "contrato",
    stepNumber: 2,
    title: "2. Celebração e Assinatura do Contrato",
    shortTitle: "Celebração do Contrato",
    phaseTag: "Marco Contratual",
    lead: "Formalização do vínculo de concessão entre a União (representada pela ANP) e o operador vencedor da rodada ou ciclo da OPC.",
    officialRef: "Contrato de Concessão Padrão ANP e Lei nº 9.478/1997 (art. 23 a 29).",
    flowNodes: [
      {
        title: "Comprovação de pagamento do Bônus",
        description:
          "Recolhimento aos cofres públicos do valor ofertado na sessão pública como bônus de assinatura.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Aporte das garantias do PEM / PTI",
        description:
          "Apresentação de cartas de crédito ou seguro-garantia para assegurar o cumprimento do programa de trabalho.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Assinatura formal do Contrato de Concessão",
        description:
          "Início formal da vigência contratual e contagem dos prazos exploratórios ou de reabilitação.",
        actor: "milestone",
        actorLabel: "Marco Jurídico",
      },
    ],
    documents: [
      {
        acronym: "DOC-ASS",
        name: "Documentação de Regularidade Fiscal e Trabalhista",
        timing: "Pré-assinatura",
      },
      {
        acronym: "COMP-BONUS",
        name: "Comprovante de Pagamento do Bônus de Assinatura",
        timing: "Pré-assinatura",
      },
      { acronym: "GAR-PEM", name: "Instrumento de Garantia Financeira do PEM", timing: "Assinatura" },
    ],
    obligations: [
      "Constituir empresa no Brasil com sede e administração no país.",
      "Manter regularidade fiscal perante órgãos federais, estaduais e municipais.",
      "Formalizar operadora técnica ou consórcio com atribuições delimitadas.",
    ],
  },
  {
    id: "exploracao",
    stepNumber: 3,
    title: "3. Fase de Exploração",
    shortTitle: "Fase de Exploração",
    phaseTag: "Atividades Exploratórias",
    lead: "Planejamento e execução de estudos geológicos, geofísicos e campanhas exploratórias para verificar a existência de hidrocarbonetos.",
    officialRef: "Manual da Fase de Exploração ANP e Resolução ANP nº 845/2021.",
    flowNodes: [
      {
        title: "Início do 1º Período Exploratório & PAT/OAT",
        description:
          "Apresentação do Plano de Trabalho Exploratório e do Programa Anual de Trabalho e Orçamento para análise da ANP (30 dias).",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Levantamentos sísmicos & geofísicos (NLG)",
        description:
          "Notificação de início e término de aquisição e processamento de dados geofísicos e geoquímicos.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Relatórios de conteúdo local & gastos",
        description: "Envio do Relatório de Gastos Trimestrais (RGT) e Relatório de Conteúdo Local (RCL).",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Decisão ao final do período exploratório",
        description:
          "Opção por ingressar no 2º período (com poço obrigatório e nova garantia) ou devolução da área com PDI conceitual.",
        actor: "milestone",
        actorLabel: "Marco de Decisão",
      },
    ],
    documents: [
      { acronym: "PEM", name: "Programa Exploratório Mínimo", timing: "Contratual" },
      { acronym: "PTE", name: "Plano de Trabalho Exploratório", timing: "Início do período" },
      { acronym: "PAT/OAT", name: "Programa Anual de Trabalho e Orçamento", timing: "Anual (60 dias antes)" },
      { acronym: "NLG", name: "Notificação de Levantamento Geofísico", timing: "Antes da sísmica" },
      { acronym: "RGT/RCL", name: "Relatórios de Gastos e Conteúdo Local", timing: "Trimestral" },
    ],
    obligations: [
      "Executar as Unidades de Trabalho (UTs) acordadas no PEM nos prazos contratuais.",
      "Submeter relatórios periódicos de gastos e comprovação de conteúdo local mínimo.",
      "Notificar imediatamente à ANP qualquer indício ou descoberta de hidrocarbonetos.",
    ],
  },
  {
    id: "perfuracao",
    stepNumber: 4,
    title: "4. Atividades de Perfuração",
    shortTitle: "Perfuração de Poços",
    phaseTag: "Operação de Poço",
    lead: "Rito regulatório mandatório para perfuração de poços pioneiros, estratigráficos ou de extensão, desde o licenciamento até o resultado final.",
    officialRef:
      "Resolução ANP nº 699/2017 (Codificação de Poços e Envio de Documentos) e Manuais DPP/SIGEP.",
    flowNodes: [
      {
        title: "Notificação prévia (NPP) & Licença Ambiental",
        description:
          "Formalização da Notificação de Perfuração de Poço (NPP/NPRP), LAEP e barreiras de segurança (NCSB).",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Início e envio da CIPP (até 6h)",
        description:
          "Comunicação de Início de Perfuração de Poço enviada aos sistemas da ANP em até 6 horas após o início operacional.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Acompanhamento operacional (SOP)",
        description:
          "Envio diário da Situação Operacional do Poço acompanhando profundidade, litologia e parâmetros de perfuração.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Avaliação de descoberta ou perfilagem",
        description:
          "Envio de Notificação de Descoberta (ND) em caso positivo, Notificação de Perfilagens (NPR) e Relatório Final de Perfuração (FP).",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Destino do poço: completação ou abandono",
        description:
          "Emissão de Relatório de Completação (RCP), Abandono (RAP/RFAP) e entrega do Relatório de Resultado de Poço (RP/RFP).",
        actor: "milestone",
        actorLabel: "Marco de Conclusão",
      },
    ],
    documents: [
      { acronym: "NPP", name: "Notificação de Perfuração de Poço", timing: "Pré-perfuração" },
      { acronym: "LAEP", name: "Licença Ambiental de Perfuração", timing: "Pré-perfuração" },
      { acronym: "CIPP", name: "Comunicação de Início de Perfuração de Poço", timing: "Até 6h após início" },
      { acronym: "SOP", name: "Situação Operacional do Poço", timing: "Diário / Durante a perfuração" },
      { acronym: "ND", name: "Notificação de Descoberta", timing: "Até 72h após detecção" },
      {
        acronym: "FP/RP",
        name: "Relatório Final de Perfuração e Resultado de Poço",
        timing: "Pós-perfuração",
      },
    ],
    obligations: [
      "Operar estritamente sob codificação oficial de poço emitida pela ANP.",
      "Garantir a integridade das barreiras de pressão (NCSB) e segurança operacional.",
      "Enviar dados de perfilagens e amostras de calha ao Banco de Dados de E&P (BDEP).",
    ],
  },
  {
    id: "reabilitacao",
    stepNumber: 5,
    title: "5. Reabilitação de Campos Maduros",
    shortTitle: "Reabilitação Onshore",
    phaseTag: "Campos Maduros & Marginais",
    lead: "Regime específico para campos maduros e acumulações marginais, focado na restauração de poços e infraestrutura sem obrigação de nova perfuração inicial.",
    officialRef:
      "Resolução CNPE nº 17/2017, Editais de Oferta Permanente e Resoluções ANP de Campos Marginais.",
    flowNodes: [
      {
        title: "Assinatura & Programa de Trabalho Inicial (PTI)",
        description:
          "Apresentação do PTI com ações de restauração de instalações de superfície, integridade e teste de poços.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Execução das atividades de intervenção",
        description:
          "Workover, restauração de unidades de bombeio mecânico, estações de compressão e tanques de armazenamento.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Teste de Longa Duração (TLD)",
        description:
          "Execução de TLD com envio de relatórios inicial, semanal e final para avaliar vazões e comportamento do reservatório.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Decisão sobre viabilidade econômica",
        description:
          "Apresentação da Declaração de Comercialidade ou devolução da área com desativação ambiental e PDI conceitual.",
        actor: "milestone",
        actorLabel: "Marco de Decisão",
      },
    ],
    documents: [
      { acronym: "PTI", name: "Programa de Trabalho Inicial", timing: "Na assinatura" },
      { acronym: "PAT/OAT", name: "Programa Anual de Trabalho e Orçamento da Reabilitação", timing: "Anual" },
      {
        acronym: "TLD",
        name: "Relatórios de Teste de Longa Duração (Inicial/Semanal/Final)",
        timing: "Durante teste",
      },
      { acronym: "PDI-C", name: "Plano de Descomissionamento Conceitual", timing: "Em caso de devolução" },
    ],
    obligations: [
      "Restaurar as condições operacionais dos poços existentes com segurança técnica.",
      "Reportar vazões de produção e queima de gás conforme limites autorizados.",
      "Decidir pela comercialidade ou encerramento formal sem abandono negligente de passivos.",
    ],
  },
  {
    id: "comercialidade",
    stepNumber: 6,
    title: "6. Declaração de Comercialidade",
    shortTitle: "Declaração de Comercialidade",
    phaseTag: "Transição para Produção",
    lead: "Ato unilateral formal pelo qual o concessionário notifica à ANP a viabilidade técnico-econômica da acumulação descoberta.",
    officialRef: "Lei nº 9.478/1997 (art. 30) e Manual de Avaliação de Descobertas ANP.",
    flowNodes: [
      {
        title: "Conclusão do PAD ou PTI",
        description:
          "Finalização do Plano de Avaliação de Descobertas ou dos testes da fase de reabilitação com dados consolidados de reservatório.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Submissão da Declaração de Comercialidade (DC)",
        description:
          "Protocolo oficial comunicando a viabilidade comercial e proposta de delimitação geográfica do campo.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Análise técnica & Criação formal do Campo",
        description:
          "Homologação da delimitação pela ANP, atribuição do nome oficial do campo e encerramento da fase de exploração.",
        actor: "anp",
        actorLabel: "ANP",
      },
      {
        title: "Ingresso na Fase de Produção",
        description:
          "Início do prazo contratual de produção e contagem regressiva para submissão do Plano de Desenvolvimento.",
        actor: "milestone",
        actorLabel: "Marco Operacional",
      },
    ],
    documents: [
      { acronym: "DC", name: "Declaração de Comercialidade", timing: "Fim da avaliação" },
      { acronym: "RFAD", name: "Relatório Final de Avaliação de Descoberta", timing: "Junto à DC" },
      { acronym: "DELIM", name: "Memorial Descritivo e Delimitação da Área do Campo", timing: "Junto à DC" },
    ],
    obligations: [
      "Apresentar justificativa técnica e modelo de reservatório que comprove viabilidade comercial.",
      "Propor limites do campo com base em dados geofísicos e dados de teste de poços.",
      "Submeter o Plano de Desenvolvimento nos prazos fixados no contrato de concessão.",
    ],
  },
  {
    id: "desenvolvimento",
    stepNumber: 7,
    title: "7. Desenvolvimento e Produção",
    shortTitle: "Desenvolvimento & Produção",
    phaseTag: "Fase de Produção",
    lead: "Etapa de engenharia de instalações, perfuração de poços produtores/injetores, coleta, processamento e comercialização contínua de óleo e gás.",
    officialRef: "Resolução ANP nº 17/2015 (Regulamento Técnico de Planos de Desenvolvimento - RTPD).",
    flowNodes: [
      {
        title: "Submissão do Plano de Desenvolvimento (PD)",
        description:
          "Apresentação do projeto completo de infraestrutura, número de poços, curvas de produção e estimativa de Capex/Opex.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Aprovação do PD pela Diretoria Colegiada",
        description: "Análise técnica detalhada da ANP sobre fator de recuperação e segurança operacional.",
        actor: "anp",
        actorLabel: "Diretoria ANP",
      },
      {
        title: "Execução contínua & Programa Anual (PAP/PAT)",
        description: "Submissão anual do Programa Anual de Produção e cumprimento de metas e medição fiscal.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Gestão de integridade e vida útil",
        description:
          "Monitoramento de poços, plantas de processo e iniciativas de recuperação secundária/avançada (EOR).",
        actor: "operator",
        actorLabel: "Operador",
      },
    ],
    documents: [
      { acronym: "PD", name: "Plano de Desenvolvimento", timing: "Até 180 dias após DC" },
      { acronym: "PAP", name: "Programa Anual de Produção", timing: "Anual (até 31 de outubro)" },
      { acronym: "PAT", name: "Programa Anual de Trabalho", timing: "Anual" },
      { acronym: "RMF", name: "Relatório de Medição Fiscal e Apropriação", timing: "Mensal" },
    ],
    obligations: [
      "Produzir em conformidade com as melhores práticas da indústria do petróleo.",
      "Recolher royalties e participações governamentais com base na medição fiscal aprovada.",
      "Prevenir o desperdício de hidrocarbonetos e controlar a queima de gás associado.",
    ],
  },
  {
    id: "descomissionamento",
    stepNumber: 8,
    title: "8. Descomissionamento e Abandono",
    shortTitle: "Descomissionamento",
    phaseTag: "Encerramento do Ativo",
    lead: "Procedimentos definitivos de desativação de instalações, abandono permanente de poços (P&A), recuperação ambiental e devolução do campo à União.",
    officialRef: "Resolução ANP nº 817/2020 (Descomissionamento de Instalações de Exploração e Produção).",
    flowNodes: [
      {
        title: "Submissão do PDI",
        description:
          "Apresentação do Programa de Descomissionamento de Instalações com antecedência mínima estabelecida em norma.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Tamponamento e Abandono de Poços (P&A)",
        description:
          "Isolamento permanente de intervalos permeáveis e colocação de plugues de cimento segundo padrões técnicos.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Retirada de infraestrutura e limpeza",
        description:
          "Desmantelamento de dutos, separadores, tanques e descontaminação de solo e áreas operacionais.",
        actor: "operator",
        actorLabel: "Operador",
      },
      {
        title: "Termo de Encerramento e Devolução da Área",
        description:
          "Vistoria da ANP e órgãos ambientais para emissão do Termo de Encerramento de Contrato e quitação.",
        actor: "milestone",
        actorLabel: "Marco Final",
      },
    ],
    documents: [
      {
        acronym: "PDI",
        name: "Programa de Descomissionamento de Instalações",
        timing: "Antecedência de encerramento",
      },
      { acronym: "RAP", name: "Relatório de Abandono de Poço", timing: "Após tamponamento" },
      { acronym: "RDA", name: "Relatório de Desativação e Recuperação Ambiental", timing: "Pós-limpeza" },
      { acronym: "TEC", name: "Termo de Encerramento de Contrato", timing: "Conclusão definitiva" },
    ],
    obligations: [
      "Executar o abandono definitivo de poços assegurando contenção de fluidos a longo prazo.",
      "Recuperar integralmente o passivo ambiental na área de concessão.",
      "Garantir a destinação adequada de resíduos e sucata metálica das instalações.",
    ],
  },
];

const MODULE_NUMBERS: Record<string, number> = Object.fromEntries(MODULES.map((m) => [m.id, m.stepNumber]));

/** id do item "Fluxo de Atividades & Decisões" (alvo dos cliques no fluxograma). */
const stepElementId = (moduleId: string, step: number) => `etapa-${moduleId}-${step + 1}`;

/** Rola até o elemento e leva o foco a ele (acessível por teclado e leitor de tela). */
function revealElement(element: HTMLElement | null) {
  if (!element) return;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  element.focus({ preventScroll: true });
}

export function RegulatoryExplorer() {
  const [activeModuleId, setActiveModuleId] = useState(MODULES[0]!.id);
  const [highlightedStep, setHighlightedStep] = useState<number | null>(null);
  const activeModule = MODULES.find((m) => m.id === activeModuleId) ?? MODULES[0]!;

  function selectModule(moduleId: string) {
    setActiveModuleId(moduleId);
    setHighlightedStep(null);
  }

  /** Fluxograma → item do módulo. */
  function showStep(step: number) {
    setHighlightedStep(step);
    revealElement(document.getElementById(stepElementId(activeModule.id, step)));
  }

  /** Item do módulo → nó(s) do fluxograma. */
  function showInFlowchart(step: number) {
    setHighlightedStep(step);
    revealElement(document.querySelector<HTMLElement>(`#${FLOWCHART_ID} [data-flow-step="${step}"]`));
  }

  /** Nó que leva a outro módulo: troca o módulo e volta ao topo do fluxograma. */
  function gotoModule(moduleId: string) {
    selectModule(moduleId);
    window.requestAnimationFrame(() => revealElement(document.getElementById(FLOWCHART_ID)));
  }

  return (
    <div className="regulatory-interactive-container">
      {/* Navegador do Ciclo de Vida */}
      <section className="regulatory-lifecycle">
        <div className="regulatory-lifecycle-head">
          <div>
            <span className="section-tag tag-amber">Ciclo de Vida de E&amp;P</span>
            <h3 className="regulatory-lifecycle-title">Etapas da Regulação de Petróleo e Gás no Brasil</h3>
            <p className="regulatory-lifecycle-caption">
              Selecione uma etapa para visualizar seu fluxograma simplificado, formulários da ANP, prazos
              típicos e obrigações do operador.
            </p>
          </div>
        </div>

        <nav className="lifecycle-track" aria-label="Etapas regulatórias">
          {MODULES.map((mod) => {
            const isActive = mod.id === activeModule.id;
            return (
              <button
                key={mod.id}
                type="button"
                className={`lifecycle-step${isActive ? " is-active" : ""}`}
                onClick={() => selectModule(mod.id)}
                aria-current={isActive ? "step" : undefined}
              >
                <span className="lifecycle-step-num">{mod.stepNumber}</span>
                <span className="lifecycle-step-title">{mod.shortTitle}</span>
              </button>
            );
          })}
        </nav>
      </section>

      {/* Fluxograma do módulo selecionado, ligado aos itens do painel abaixo */}
      <RegulatoryFlowchart
        moduleId={activeModule.id}
        moduleNumber={activeModule.stepNumber}
        highlightedStep={highlightedStep}
        moduleNumbers={MODULE_NUMBERS}
        onSelectStep={showStep}
        onGotoModule={gotoModule}
      />

      {/* Painel de Detalhes do Módulo Selecionado */}
      <article className="regulatory-module-view" aria-labelledby="current-module-title">
        <header className="module-header">
          <div>
            <div className="module-meta-group">
              <span className="section-tag tag-cyan">{activeModule.phaseTag}</span>
              <span className="badge badge-opc">Módulo {activeModule.stepNumber} de 8</span>
            </div>
            <h4 id="current-module-title" className="module-view-title">
              {activeModule.title}
            </h4>
            <p className="module-intro-text">{activeModule.lead}</p>
          </div>
        </header>

        <div className="module-content-grid">
          {/* Fluxograma em nós sequenciais */}
          <section className="flowchart-panel" aria-label="Sequência de atividades regulatórias">
            <h5 className="flowchart-title">
              <span aria-hidden="true">🔄</span> Fluxo de Atividades &amp; Decisões
            </h5>
            <div className="flow-nodes-list">
              {activeModule.flowNodes.map((node, i) => (
                <div
                  key={node.title}
                  id={stepElementId(activeModule.id, i)}
                  tabIndex={-1}
                  className={`flow-node${highlightedStep === i ? " is-highlighted" : ""}`}
                >
                  <span className="flow-node-index">{i + 1}</span>
                  <div className="flow-node-content">
                    <h5>{node.title}</h5>
                    <p>{node.description}</p>
                    <span className={`flow-node-badge flow-node-${node.actor}`}>{node.actorLabel}</span>
                    <button type="button" className="flow-node-locate" onClick={() => showInFlowchart(i)}>
                      Ver no fluxograma <span aria-hidden="true">↑</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Painel lateral de documentos e exigências */}
          <aside className="requirements-panel">
            <div className="form-docs-card">
              <h5 className="panel-block-title">
                <span aria-hidden="true">📋</span> Formulários &amp; Relatórios ANP
              </h5>
              <div className="doc-pill-list">
                {activeModule.documents.map((doc) => (
                  <div key={doc.acronym} className="doc-pill" title={`${doc.name} (${doc.timing})`}>
                    <strong>{doc.acronym}</strong>
                    <span>{doc.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="obligations-card">
              <h5 className="panel-block-title">
                <span aria-hidden="true">⚖️</span> Principais Obrigações do Operador
              </h5>
              <ul className="obligation-list">
                {activeModule.obligations.map((ob, idx) => (
                  <li key={idx}>{ob}</li>
                ))}
              </ul>
            </div>

            <div className="official-ref-card">
              <h5 className="panel-block-title">
                <span aria-hidden="true">📖</span> Base Legal &amp; Referências Oficiais
              </h5>
              <p>{activeModule.officialRef}</p>
            </div>
          </aside>
        </div>

        {/* Nota educacional de conformidade */}
        <div className="regulatory-disclaimer">
          <span className="regulatory-disclaimer-icon" aria-hidden="true">
            ℹ️
          </span>
          <p>
            <strong>Aviso de finalidade educacional:</strong> Os fluxogramas, prazos médios e formulários
            apresentados sintetizam as normas vigentes da Agência Nacional do Petróleo, Gás Natural e
            Biocombustíveis (ANP) para apoio pedagógico. Exigências específicas, prazos contratuais e minutas
            aplicáveis podem variar conforme rodada de licitação, ciclo da Oferta Permanente ou modalidade de
            contrato (Concessão, Partilha ou Cessão Onerosa).
          </p>
        </div>
      </article>
    </div>
  );
}
