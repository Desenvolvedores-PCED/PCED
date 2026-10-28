/**
 * Pareceres do Agente Geológico: para cada tecnologia, um veredito e a justificativa em
 * texto, a partir da análise (chance de passar, parâmetros que eliminam, dado decisivo,
 * análogos e maturidade). Também as recomendações de próximos passos.
 *
 * Os limites dos vereditos são uma convenção do agente, não do artigo: o método original
 * só diz "passa" (nenhum zero) ou "descartado".
 */

import type { Analysis, ParameterOutcome, TechnologyOutcome } from "./GeoAgent";
import { MAX_SCORE } from "./technologies";

export type Verdict = "favoravel" | "ressalvas" | "inconclusivo" | "desfavoravel";

export const VERDICTS: Readonly<Record<Verdict, { label: string; min: number }>> = {
  favoravel: { label: "Favorável", min: 0.8 },
  ressalvas: { label: "Favorável com ressalvas", min: 0.5 },
  inconclusivo: { label: "Inconclusivo", min: 0.1 },
  desfavoravel: { label: "Desfavorável", min: 0 },
};

export interface Opinion {
  outcome: TechnologyOutcome;
  veredito: Verdict;
  rotulo: string;
  /** Frases do parecer. */
  texto: string[];
}

const pct = (p: number) => `${Math.round(p * 100)}%`;
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function verdictOf(pGo: number): Verdict {
  if (pGo >= VERDICTS.favoravel.min) return "favoravel";
  if (pGo >= VERDICTS.ressalvas.min) return "ressalvas";
  if (pGo >= VERDICTS.inconclusivo.min) return "inconclusivo";
  return "desfavoravel";
}

const SOURCE_TEXT: Record<ParameterOutcome["fonte"], string> = {
  medido: "dado informado",
  faixa: "faixa informada",
  estimado: "dado estimado",
};

/** Parâmetros que eliminam em pelo menos 5% dos cenários, do mais ao menos provável. */
const blockers = (o: TechnologyOutcome) =>
  o.parametros.filter((p) => p.p0 >= 0.05).sort((a, b) => b.p0 - a.p0);

export function technologyOpinion(o: TechnologyOutcome, analysis: Analysis): Opinion {
  const veredito = verdictOf(o.pGo);
  const texto: string[] = [];
  const vote = analysis.analogos.pGo[o.tech.id];
  const { sigla } = o.tech;

  if (o.deterministico) {
    texto.push(
      o.deterministico.descartado
        ? `Com todos os dados que ${sigla} usa já conhecidos, o reservatório é descartado pelas regras da planilha.`
        : `Com todos os dados que ${sigla} usa já conhecidos, o reservatório passa nas regras da planilha com nota ${num(o.deterministico.total)} de ${MAX_SCORE}.`,
    );
  } else {
    texto.push(
      `${sigla} passa no Go/No-Go de geologia em ${pct(o.pGo)} dos cenários simulados, com nota mediana de ` +
        `${num(o.p50)} de ${MAX_SCORE} (faixa de ${num(o.p10)} a ${num(o.p90)}).`,
    );
  }

  const fails = blockers(o);
  if (fails.length) {
    const list = fails
      .slice(0, 3)
      .map(
        (p) =>
          `${p.nome.toLowerCase()} (${p.p0 >= 0.995 ? "elimina" : `elimina em ${pct(p.p0)}`}; exige ${p.criterio}; ${SOURCE_TEXT[p.fonte]})`,
      )
      .join("; ");
    texto.push(`Pontos de reprovação: ${list}.`);
  } else {
    texto.push("Nenhum parâmetro reprova em mais de 5% dos cenários.");
  }

  const decisive = o.sensibilidadeDecisao[0];
  const certain = fails.filter((p) => p.fonte === "medido" && p.p0 >= 0.995);
  if (certain.length) {
    texto.push(
      `Eliminada por dado informado (${certain.map((p) => p.nome.toLowerCase()).join(" e ")}): ` +
        "o veredito não depende das estimativas do agente.",
    );
  } else if (decisive && veredito !== "desfavoravel") {
    texto.push(
      `O dado que mais pesa na decisão é ${decisive.label.toLowerCase()} (explica ${pct(decisive.indice)} da incerteza). ` +
        "Medi-lo é a forma mais barata de confirmar ou descartar a tecnologia.",
    );
  } else if (veredito === "desfavoravel" && fails.some((p) => p.fonte !== "medido" && p.p0 < 0.995)) {
    texto.push("Parte da reprovação vem de dados estimados; uma medição pode mudar o veredito.");
  }

  if (Number.isFinite(vote)) {
    const agree = Math.abs(vote - o.pGo) <= 0.25;
    texto.push(
      `Entre os intervalos reais mais parecidos, ${pct(vote)} passam em ${sigla}` +
        (agree ? ", o que confirma a estimativa." : ", o que diverge da estimativa e pede cautela."),
    );
  }

  texto.push(`Estágio tecnológico: ${o.tech.maturidade.toLowerCase()} (Van Gessel et al., 2017).`);

  return { outcome: o, veredito, rotulo: VERDICTS[veredito].label, texto };
}

/** Pareceres de todas as tecnologias, na ordem do ranking. */
export function opinions(analysis: Analysis): Opinion[] {
  return analysis.ranking.map((o) => technologyOpinion(o, analysis));
}

/** Próximos passos recomendados (fase 2 do método: caracterização). */
export function recommendations(analysis: Analysis): string[] {
  const recs: string[] = [];
  const viable = analysis.ranking.filter((o) => o.pGo >= VERDICTS.ressalvas.min);
  const open = analysis.ranking.filter(
    (o) => o.pGo >= VERDICTS.inconclusivo.min && o.pGo < VERDICTS.favoravel.min,
  );

  // Dados a medir: os mais decisivos entre as tecnologias ainda em aberto
  const toMeasure = new Map<string, number>();
  for (const o of open) {
    for (const s of o.sensibilidadeDecisao.slice(0, 2)) {
      toMeasure.set(s.label, Math.max(toMeasure.get(s.label) ?? 0, s.indice));
    }
  }
  const measure = [...toMeasure].sort((a, b) => b[1] - a[1]).map(([label]) => label.toLowerCase());
  if (measure.length) {
    recs.push(
      `Levantar primeiro: ${measure.slice(0, 4).join(", ")}. São os dados que mais mudam o resultado.`,
    );
  }
  if (viable.length) {
    recs.push(
      `Levar à fase 2 (caracterização e ranking) as tecnologias ${viable.map((o) => o.tech.sigla).join(", ")}, ` +
        "com dados de poço, testemunho e sísmica do intervalo.",
    );
  } else {
    recs.push("Nenhuma tecnologia chega a 50% de chance de passar. Completar os dados antes de avançar.");
  }
  if (analysis.conhecidos < 13) {
    recs.push(
      "Confirmar litologias, falhas e fraturas no perfil e na sísmica: sem elas o agente usa a frequência da bacia.",
    );
  }
  recs.push(
    "Completar a triagem com os demais temas do método (técnico, ambiental, segurança, social, economia e " +
      "infraestrutura) no simulador multicritério.",
  );
  return recs;
}
