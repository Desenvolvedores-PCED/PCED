/**
 * Relatório em PDF do Agente Geológico de Screening: parecer geral, dados do reservatório,
 * resultado e parecer de cada tecnologia, gráficos (vetoriais, os mesmos do painel),
 * contexto da bacia, método, limitações e referências.
 *
 * O PDF é montado no navegador com o PdfWriter (sem dependências), a partir da análise e do
 * resumo do modelo que a API do agente (Python/scikit-learn) devolveu. As cores dos gráficos
 * são as do tema claro do painel, validadas para daltonismo e contraste.
 */

import { A4, PdfWriter, type Rgb, hex } from "@/lib/pdf/PdfWriter";

import type { Interval } from "./dataset";
import { type Verdict, opinions, recommendations } from "./opinions";
import {
  INPUT_BY_KEY,
  INPUTS,
  PARAMETER_IDS,
  PARAMETER_LABELS,
  categoryLabel,
  formatInput,
} from "./parameters";
import { MAX_SCORE } from "./technologies";
import type { Analysis, GeoAgentMeta, TechnologyOutcome } from "./types";

export interface GeoReportInput {
  analysis: Analysis;
  /** Intervalos, resumo do modelo e notas de auditoria (GET /api/geoagent/). */
  meta: GeoAgentMeta;
  /** Nome do caso, ex.: "Sori · 1352,6-1364,0 m". */
  caseLabel: string;
  /** De onde vêm os dados, ex.: "Intervalo da planilha aplicacao_ut.xlsx (linha 84)". */
  caseSource: string;
  /** O usuário editou os dados do caso no painel. */
  edited?: boolean;
  generatedAt?: Date;
}

/* Paleta (tema claro do painel) ------------------------------------------------------ */
const C = {
  ink: hex("#0f172a"),
  soft: hex("#334155"),
  muted: hex("#64748b"),
  grid: hex("#e2e8f0"),
  track: hex("#f1f5f9"),
  band: hex("#0b1220"),
  bandText: hex("#f8fafc"),
  bandSub: hex("#94a3b8"),
  accent: hex("#f59e0b"),
  s1: hex("#2a78d6"),
  s2: hex("#eb6834"),
  s3: hex("#1baf7a"),
  neutral: hex("#94a3b8"),
  bandFill: hex("#dbe8fa"),
  white: hex("#ffffff"),
} as const;

const HEAT: readonly Rgb[] = ["#86b6ef", "#5598e7", "#2a78d6", "#1c5cab", "#0d366b"].map(hex);
const HEAT_INK: readonly Rgb[] = [C.ink, C.ink, C.white, C.white, C.white];

/** Cores de estado dos vereditos (sempre com o rótulo ao lado). */
const VERDICT_COLOR: Record<Verdict, Rgb> = {
  favoravel: hex("#0ca30c"),
  ressalvas: hex("#fab219"),
  inconclusivo: C.neutral,
  desfavoravel: hex("#d03b3b"),
};

const FLUID_COLOR: Record<string, Rgb> = { oleo: C.s1, gas: C.s2, oleo_gas: C.s3 };

const pct = (p: number) => `${Math.round(p * 100)}%`;
const num = (n: number, d = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });

const MARGIN = 48;
const TOP = 64;
const BOTTOM = 58;
const WIDTH = A4.width - 2 * MARGIN;

/* Fluxo de página ------------------------------------------------------------------- */

interface Column {
  label: string;
  width: number;
  align?: "left" | "right" | "center";
}

class Flow {
  y = TOP;

  constructor(
    readonly pdf: PdfWriter,
    private readonly runningTitle: string,
  ) {}

  newPage(): void {
    this.pdf.addPage();
    this.y = TOP;
    this.pdf.text(MARGIN, 34, "PCED · Agente Geológico de Screening", {
      size: 8,
      bold: true,
      color: C.muted,
    });
    this.pdf.text(A4.width - MARGIN, 34, this.runningTitle, { size: 8, color: C.muted, align: "right" });
    this.pdf.line(MARGIN, 42, A4.width - MARGIN, 42, { stroke: C.grid, lineWidth: 0.75 });
  }

  /** Garante espaço; se não couber, começa outra página. */
  ensure(height: number): void {
    if (this.y + height > A4.height - BOTTOM) this.newPage();
  }

  space(h: number): void {
    this.y += h;
  }

  heading(text: string): void {
    this.ensure(48);
    this.y += 10;
    this.pdf.text(MARGIN, this.y + 12, text, { size: 13, bold: true, color: C.ink });
    this.pdf.rect(MARGIN, this.y + 17, 28, 2, { fill: C.accent });
    this.y += 28;
  }

  subheading(text: string): void {
    this.ensure(30);
    this.pdf.text(MARGIN, this.y + 10, text, { size: 10, bold: true, color: C.ink });
    this.y += 16;
  }

  paragraph(text: string, { size = 9.5, color = C.soft, indent = 0, bold = false } = {}): void {
    const lineH = size * 1.42;
    for (const line of this.pdf.wrap(text, WIDTH - indent, size, bold)) {
      this.ensure(lineH);
      this.pdf.text(MARGIN + indent, this.y + size, line, { size, color, bold });
      this.y += lineH;
    }
    this.y += 4;
  }

  bullets(items: readonly string[], { size = 9.5 } = {}): void {
    for (const item of items) {
      this.ensure(size * 1.42);
      this.pdf.circle(MARGIN + 4, this.y + size * 0.62, 1.6, { fill: C.s1 });
      const before = this.y;
      this.paragraph(item, { size, indent: 14 });
      if (this.y === before) this.y += size * 1.42;
    }
  }

  /** Tabela com cabeçalho repetido a cada página; células quebram linha. */
  table(columns: readonly Column[], rows: readonly string[][], { size = 8, header = true } = {}): void {
    const lineH = size * 1.35;
    const pad = 4;
    const drawHeader = () => {
      if (!header) return;
      this.ensure(lineH + 2 * pad + 4);
      this.pdf.rect(MARGIN, this.y, WIDTH, lineH + 2 * pad, { fill: C.track });
      let x = MARGIN;
      for (const col of columns) {
        const tx =
          col.align === "right" ? x + col.width - pad : col.align === "center" ? x + col.width / 2 : x + pad;
        this.pdf.text(tx, this.y + pad + size, col.label, {
          size,
          bold: true,
          color: C.soft,
          align: col.align,
        });
        x += col.width;
      }
      this.y += lineH + 2 * pad;
    };
    drawHeader();
    for (const row of rows) {
      const cells = row.map((cell, i) => this.pdf.wrap(cell, columns[i]!.width - 2 * pad, size));
      const h = Math.max(...cells.map((c) => c.length)) * lineH + 2 * pad;
      if (this.y + h > A4.height - BOTTOM) {
        this.newPage();
        drawHeader();
      }
      let x = MARGIN;
      cells.forEach((lines, i) => {
        const col = columns[i]!;
        lines.forEach((line, k) => {
          const tx =
            col.align === "right"
              ? x + col.width - pad
              : col.align === "center"
                ? x + col.width / 2
                : x + pad;
          this.pdf.text(tx, this.y + pad + size + k * lineH, line, {
            size,
            color: i === 0 ? C.ink : C.soft,
            bold: i === 0,
            align: col.align,
          });
        });
        x += col.width;
      });
      this.y += h;
      this.pdf.line(MARGIN, this.y, MARGIN + WIDTH, this.y, { stroke: C.grid, lineWidth: 0.5 });
    }
    this.y += 8;
  }
}

/* Gráficos ------------------------------------------------------------------------- */

function legend(
  pdf: PdfWriter,
  x: number,
  y: number,
  items: readonly { color: Rgb; label: string; shape?: "dot" | "square" | "triangle" | "diamond" | "ring" }[],
) {
  let cx = x;
  for (const it of items) {
    const shape = it.shape ?? "square";
    if (shape === "dot") pdf.circle(cx + 3, y - 2.5, 3, { fill: it.color });
    else if (shape === "triangle")
      pdf.polygon(
        [
          [cx + 3, y - 6],
          [cx + 6.5, y + 0.5],
          [cx - 0.5, y + 0.5],
        ],
        { fill: it.color },
      );
    else if (shape === "diamond")
      pdf.polygon(
        [
          [cx + 3, y - 6],
          [cx + 6.5, y - 2.5],
          [cx + 3, y + 1],
          [cx - 0.5, y - 2.5],
        ],
        { fill: C.white, stroke: it.color, lineWidth: 1.2 },
      );
    else if (shape === "ring") pdf.circle(cx + 3, y - 2.5, 3, { stroke: it.color, lineWidth: 1.4 });
    else pdf.rect(cx, y - 5.5, 6, 6, { fill: it.color });
    pdf.text(cx + 10, y, it.label, { size: 7.5, color: C.soft });
    cx += 16 + pdf.textWidth(it.label, 7.5);
  }
}

const CHART_ROW = 19;

/** Barras da chance de passar, com o losango do voto dos análogos. Devolve a altura usada. */
function probabilityChart(pdf: PdfWriter, a: Analysis, x: number, y: number, w: number): number {
  pdf.text(x, y + 9, "Chance de passar no Go/No-Go de geologia", { size: 9, bold: true, color: C.ink });
  const hasAnalogs = a.analogos.analogs.length > 0;
  legend(pdf, x, y + 24, [
    { color: C.s1, label: "Agente (cenários)" },
    ...(hasAnalogs ? [{ color: C.ink, label: "Análogos reais", shape: "diamond" as const }] : []),
  ]);
  const x0 = x + 52;
  const x1 = x + w - 30;
  const top = y + 44;
  const sx = (p: number) => x0 + p * (x1 - x0);
  [0, 0.5, 1].forEach((t) => {
    pdf.line(sx(t), top - 4, sx(t), top + a.ranking.length * CHART_ROW, { stroke: C.grid, lineWidth: 0.5 });
    pdf.text(sx(t), top - 7, pct(t), { size: 7, color: C.muted, align: "center" });
  });
  a.ranking.forEach((t, i) => {
    const ry = top + i * CHART_ROW;
    pdf.text(x0 - 9, ry + 12, t.tech.sigla, { size: 7.5, color: C.soft, align: "right" });
    pdf.rect(x0, ry + 5, x1 - x0, 9, { fill: C.track });
    pdf.rect(x0, ry + 5, sx(t.pGo) - x0, 9, { fill: C.s1 });
    const v = a.analogos.pGo[t.tech.id];
    if (Number.isFinite(v)) {
      const cx = sx(v);
      pdf.polygon(
        [
          [cx, ry + 3],
          [cx + 4, ry + 9.5],
          [cx, ry + 16],
          [cx - 4, ry + 9.5],
        ],
        { fill: C.white, stroke: C.ink, lineWidth: 1 },
      );
    }
    pdf.text(x1 + 6, ry + 12, pct(t.pGo), { size: 7.5, bold: true, color: C.ink });
  });
  return 44 + a.ranking.length * CHART_ROW + 6;
}

/** Faixa P10–P90 e mediana da nota de geologia. */
function scoreRangeChart(pdf: PdfWriter, a: Analysis, x: number, y: number, w: number): number {
  pdf.text(x, y + 9, `Nota de geologia (0 a ${MAX_SCORE}): P10, mediana e P90`, {
    size: 9,
    bold: true,
    color: C.ink,
  });
  legend(pdf, x, y + 24, [
    { color: C.s1, label: "Mediana", shape: "dot" },
    { color: C.neutral, label: "Descartada em todos os cenários", shape: "dot" },
  ]);
  const x0 = x + 52;
  const x1 = x + w - 30;
  const top = y + 44;
  const sx = (v: number) => x0 + (v / MAX_SCORE) * (x1 - x0);
  [0, 6, 12].forEach((t) => {
    pdf.line(sx(t), top - 4, sx(t), top + a.ranking.length * CHART_ROW, { stroke: C.grid, lineWidth: 0.5 });
    pdf.text(sx(t), top - 7, String(t), { size: 7, color: C.muted, align: "center" });
  });
  a.ranking.forEach((t, i) => {
    const cy = top + i * CHART_ROW + 9.5;
    pdf.text(x0 - 6, cy + 2.5, t.tech.sigla, { size: 7.5, color: C.soft, align: "right" });
    pdf.line(sx(t.p10), cy, sx(t.p90), cy, { stroke: C.s1, lineWidth: 1.6 });
    pdf.circle(sx(t.p50), cy, 3.8, {
      fill: t.pGo < 0.01 ? C.neutral : C.s1,
      stroke: C.white,
      lineWidth: 1.2,
    });
    pdf.text(x1 + 6, cy + 2.5, num(t.p50), { size: 7.5, bold: true, color: C.ink });
  });
  return 44 + a.ranking.length * CHART_ROW + 6;
}

/** Mapa de calor: nota esperada de cada parâmetro em cada tecnologia. */
function heatmap(pdf: PdfWriter, a: Analysis, x: number, y: number): number {
  const labelW = 118;
  const cellW = 60;
  const cellH = 17;
  const top = y + 34;
  pdf.text(x, y + 8, "Nota esperada: 0", { size: 7.5, color: C.soft });
  HEAT.forEach((c, i) => pdf.rect(x + 62 + i * 9, y + 2, 8, 7, { fill: c }));
  pdf.text(x + 62 + HEAT.length * 9 + 3, y + 8, "1", { size: 7.5, color: C.soft });
  pdf.rect(x + 124, y + 2.5, 6, 6, { stroke: C.ink, lineWidth: 0.8, dash: [1.5, 1.2] });
  pdf.text(x + 134, y + 8, "dado estimado pelo agente      x = elimina em 50% ou mais dos cenários", {
    size: 7.5,
    color: C.soft,
  });
  a.tecnologias.forEach((t, j) => {
    pdf.text(x + labelW + j * cellW + cellW / 2, top - 6, t.tech.sigla, {
      size: 7.5,
      bold: true,
      color: C.soft,
      align: "center",
    });
  });
  PARAMETER_IDS.forEach((param, i) => {
    pdf.text(x + labelW - 6, top + i * cellH + 11.5, PARAMETER_LABELS[param], {
      size: 7.5,
      color: C.soft,
      align: "right",
    });
  });
  a.tecnologias.forEach((t, j) =>
    t.parametros.forEach((p) => {
      const i = PARAMETER_IDS.indexOf(p.parametro);
      const cx = x + labelW + j * cellW;
      const cy = top + i * cellH;
      const step = Math.min(HEAT.length - 1, Math.floor(p.esperado * HEAT.length));
      const exact = p.fonte === "medido";
      pdf.rect(cx + 1, cy + 1, cellW - 2, cellH - 2, {
        fill: HEAT[step],
        ...(exact ? {} : { stroke: C.ink, lineWidth: 0.7, dash: [1.8, 1.4] }),
      });
      const value = exact ? num(p.esperado) : num(p.esperado, 2);
      pdf.text(cx + cellW / 2, cy + 11.5, p.p0 >= 0.5 ? `x ${value}` : value, {
        size: 7.5,
        bold: true,
        color: HEAT_INK[step],
        align: "center",
      });
    }),
  );
  return 34 + PARAMETER_IDS.length * cellH + 8;
}

/** O que mais decide a tecnologia: índice de sensibilidade. */
function sensitivityChart(pdf: PdfWriter, o: TechnologyOutcome, x: number, y: number, w: number): number {
  const usingScore = o.sensibilidadeDecisao.length === 0;
  const rows = (usingScore ? o.sensibilidadeNota : o.sensibilidadeDecisao).slice(0, 6);
  pdf.text(
    x,
    y + 9,
    usingScore ? `O que mais mexe na nota de ${o.tech.sigla}` : `O que mais decide se ${o.tech.sigla} passa`,
    {
      size: 9,
      bold: true,
      color: C.ink,
    },
  );
  pdf.text(x, y + 22, "Fração da incerteza que some ao medir só aquele dado", { size: 7.5, color: C.muted });
  if (!rows.length) {
    pdf.text(x, y + 40, "Nenhum dado desconhecido afeta esta tecnologia: o resultado é exato.", {
      size: 8,
      color: C.soft,
    });
    return 52;
  }
  const x0 = x + 104;
  const x1 = x + w - 30;
  const top = y + 32;
  const max = Math.max(...rows.map((r) => r.indice));
  rows.forEach((r, i) => {
    const ry = top + i * CHART_ROW;
    pdf.text(x0 - 6, ry + 12, r.label, { size: 7.5, color: C.soft, align: "right" });
    pdf.rect(x0, ry + 5, ((x1 - x0) * r.indice) / max, 9, { fill: C.s1 });
    pdf.text(x0 + ((x1 - x0) * r.indice) / max + 5, ry + 12, pct(r.indice), {
      size: 7.5,
      bold: true,
      color: C.ink,
    });
  });
  return 32 + rows.length * CHART_ROW + 6;
}

/** Distribuição da nota nos cenários, aprovados e descartados empilhados. */
function histogram(pdf: PdfWriter, o: TechnologyOutcome, x: number, y: number, w: number): number {
  pdf.text(x, y + 9, `Distribuição da nota de ${o.tech.sigla}`, { size: 9, bold: true, color: C.ink });
  legend(pdf, x, y + 22, [
    { color: C.s1, label: "Aprovado" },
    { color: C.neutral, label: "Descartado" },
  ]);
  const { aprovado, descartado } = o.histograma;
  const x0 = x + 4;
  const x1 = x + w - 4;
  const base = y + 128;
  const topY = y + 50;
  const n = aprovado.length;
  const step = (x1 - x0) / n;
  const max = Math.max(0.0001, ...aprovado.map((v, i) => v + descartado[i]!));
  const sy = (v: number) => (v / max) * (base - topY);
  aprovado.forEach((v, i) => {
    const d = descartado[i]!;
    const bx = x0 + i * step + 0.6;
    const bw = step - 1.2;
    const ha = sy(v);
    const hd = sy(d);
    if (ha > 0) pdf.rect(bx, base - ha, bw, ha, { fill: C.s1 });
    if (hd > 0) pdf.rect(bx, base - ha - hd - (ha > 0 ? 1 : 0), bw, hd, { fill: C.neutral });
  });
  pdf.line(x0, base, x1, base, { stroke: C.muted, lineWidth: 0.6 });
  [0, 3, 6, 9, 12].forEach((t) =>
    pdf.text(x0 + (t * 2 + 0.5) * step, base + 10, String(t), { size: 7, color: C.muted, align: "center" }),
  );
  const marks = new Map<number, string[]>();
  (
    [
      ["P10", o.p10],
      ["P50", o.p50],
      ["P90", o.p90],
    ] as const
  ).forEach(([l, v]) => marks.set(v, [...(marks.get(v) ?? []), l]));
  [...marks].forEach(([v, labels], k) => {
    const mx = x0 + (v * 2 + 0.5) * step;
    pdf.line(mx, topY - 6 - k * 9, mx, base, { stroke: C.muted, lineWidth: 0.6, dash: [2, 2] });
    pdf.text(v > 10.5 ? mx - 2 : mx + 2, topY - 8 - k * 9, labels.join(" · "), {
      size: 7,
      color: C.soft,
      align: v > 10.5 ? "right" : "left",
    });
  });
  return 142;
}

/** Porosidade × permeabilidade da bacia, a relação aprendida e o caso. */
function scatter(pdf: PdfWriter, a: Analysis, meta: GeoAgentMeta, x: number, y: number, w: number): number {
  pdf.text(x, y + 9, "Porosidade × permeabilidade na bacia e a relação aprendida pelo agente", {
    size: 9,
    bold: true,
    color: C.ink,
  });
  legend(pdf, x, y + 24, [
    { color: C.s1, label: "Óleo", shape: "dot" },
    { color: C.s2, label: "Gás", shape: "square" },
    { color: C.s3, label: "Óleo e gás", shape: "triangle" },
    { color: C.ink, label: "Caso (anel; tracejado = faixa P10–P90 estimada)", shape: "ring" },
  ]);
  const x0 = x + 44;
  const x1 = x + w - 8;
  const top = y + 38;
  const base = y + 218;
  const [pMax, kMin, kMax] = [35, -3, 4];
  const sx = (p: number) => x0 + (Math.min(pMax, Math.max(0, p)) / pMax) * (x1 - x0);
  const sy = (lk: number) =>
    base - ((Math.min(kMax, Math.max(kMin, lk)) - kMin) / (kMax - kMin)) * (base - top);

  [-3, -1, 1, 3].forEach((t) => {
    pdf.line(x0, sy(t), x1, sy(t), { stroke: C.grid, lineWidth: 0.5 });
    pdf.text(x0 - 5, sy(t) + 2.5, num(10 ** t, 3), { size: 7, color: C.muted, align: "right" });
  });
  [0, 10, 20, 30].forEach((t) =>
    pdf.text(sx(t), base + 10, `${t}%`, { size: 7, color: C.muted, align: "center" }),
  );
  pdf.line(x0, base, x1, base, { stroke: C.muted, lineWidth: 0.6 });
  pdf.text((x0 + x1) / 2, base + 22, "Porosidade (%)", { size: 7.5, color: C.muted, align: "center" });
  pdf.text(x, top - 4, "Permeabilidade (mD, escala log)", { size: 7.5, color: C.muted });

  const est = (k: string) => a.estimativas.find((e) => e.key === k)!;
  const curve = a.curvaPermeabilidade;
  if (curve.length >= 2) {
    pdf.polygon(
      [
        ...curve.map((c) => [sx(c.p), sy(c.mu + c.sigma)] as const),
        ...[...curve].reverse().map((c) => [sx(c.p), sy(c.mu - c.sigma)] as const),
      ],
      { fill: C.bandFill },
    );
    curve
      .slice(1)
      .forEach((c, i) =>
        pdf.line(sx(curve[i]!.p), sy(curve[i]!.mu), sx(c.p), sy(c.mu), { stroke: C.s1, lineWidth: 1.4 }),
      );
  }

  for (const i of meta.intervalos) {
    const p = i.entradas.porosidadePct;
    const k = i.entradas.permeabilidadeMd;
    if (typeof p !== "number" || typeof k !== "number" || k <= 0) continue;
    const px = sx(p);
    const py = sy(Math.log10(k));
    const color = (i.entradas.fluido && FLUID_COLOR[i.entradas.fluido]) || C.neutral;
    if (i.entradas.fluido === "gas")
      pdf.rect(px - 2.6, py - 2.6, 5.2, 5.2, { fill: color, stroke: C.white, lineWidth: 0.6 });
    else if (i.entradas.fluido === "oleo_gas")
      pdf.polygon(
        [
          [px, py - 3.2],
          [px + 3.2, py + 2.4],
          [px - 3.2, py + 2.4],
        ],
        { fill: color, stroke: C.white, lineWidth: 0.6 },
      );
    else pdf.circle(px, py, 2.7, { fill: color, stroke: C.white, lineWidth: 0.6 });
  }

  const poro = est("porosidadePct");
  const perm = est("permeabilidadeMd");
  if (!(poro.fonte === "medido" && perm.fonte === "medido")) {
    pdf.rect(
      sx(poro.p10!),
      sy(Math.log10(perm.p90!)),
      Math.max(1.5, sx(poro.p90!) - sx(poro.p10!)),
      Math.max(1.5, sy(Math.log10(perm.p10!)) - sy(Math.log10(perm.p90!))),
      {
        stroke: C.ink,
        lineWidth: 0.9,
        dash: [2.5, 2],
      },
    );
  }
  pdf.circle(sx(poro.p50!), sy(Math.log10(perm.p50!)), 4.5, { stroke: C.ink, lineWidth: 1.6 });
  return 248;
}

/* Montagem ------------------------------------------------------------------------- */

const shortValue = (i: Interval, key: "profundidadeM" | "porosidadePct" | "permeabilidadeMd") =>
  i.entradas[key] === undefined ? "—" : formatInput(key, i.entradas[key]);

function estimateText(a: Analysis, key: string): string {
  const e = a.estimativas.find((x) => x.key === key);
  if (!e || e.fonte === "medido" || e.fonte === "faixa") return "—";
  if (e.p10 !== undefined) {
    const unit = INPUT_BY_KEY[e.key].unit ?? "";
    const d = (v: number) => num(v, v < 1 ? 3 : 1);
    return `${d(e.p10)} a ${d(e.p90!)} ${unit} (mediana ${d(e.p50!)})`.trim();
  }
  return (e.categorias ?? [])
    .slice(0, 3)
    .map((c) => `${categoryLabel(c.valor)} ${pct(c.p)}`)
    .join(", ");
}

/** Gera o PDF completo. */
export function buildGeoReport(input: GeoReportInput): Uint8Array {
  const { analysis: a, meta, caseLabel, caseSource, edited = false } = input;
  const generatedAt = input.generatedAt ?? new Date();
  const when = generatedAt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const pdf = new PdfWriter({
    title: `Relatório do Agente Geológico de Screening: ${caseLabel}`,
    author: "PCED · Campo Escola Digital",
    subject: "Screening geológico de tecnologias subterrâneas (Câmara & Gálvez-Martos, 2022)",
    createdAt: generatedAt,
  });
  const flow = new Flow(pdf, caseLabel);

  /* Capa */
  pdf.addPage();
  pdf.rect(0, 0, A4.width, 150, { fill: C.band });
  pdf.rect(MARGIN, 40, 32, 3, { fill: C.accent });
  pdf.text(MARGIN, 64, "Relatório do Agente Geológico de Screening", {
    size: 19,
    bold: true,
    color: C.bandText,
  });
  pdf.text(
    MARGIN,
    84,
    "Fase 1 do método de Câmara & Gálvez-Martos (2022) · Tema Geologia · Bacia do Recôncavo",
    {
      size: 9.5,
      color: C.bandSub,
    },
  );
  pdf.text(MARGIN, 112, caseLabel, { size: 12, bold: true, color: C.bandText });
  pdf.text(MARGIN, 128, `${caseSource}${edited ? " · dados editados no painel" : ""}`, {
    size: 8.5,
    color: C.bandSub,
  });
  flow.y = 172;

  /* Indicadores */
  const best = a.ranking[0]!;
  const kpis = [
    {
      label: "MAIS INDICADA",
      value: best.pGo >= 0.01 ? best.tech.sigla : "nenhuma",
      sub: best.pGo >= 0.01 ? `passa em ${pct(best.pGo)} dos cenários` : "todas descartadas",
    },
    {
      label: "DADOS CONHECIDOS",
      value: `${a.conhecidos}/13`,
      sub: a.conhecidos === 13 ? "resultado exato" : "o restante foi estimado",
    },
    {
      label: "CENÁRIOS COERENTES",
      value: pct(a.ess / a.cenarios),
      sub: `${Math.round(a.ess).toLocaleString("pt-BR")} de ${a.cenarios.toLocaleString("pt-BR")}`,
    },
  ];
  const kw = (WIDTH - 2 * 10) / 3;
  kpis.forEach((k, i) => {
    const kx = MARGIN + i * (kw + 10);
    pdf.rect(kx, flow.y, kw, 58, { fill: C.track });
    pdf.text(kx + 10, flow.y + 15, k.label, { size: 7, bold: true, color: C.muted });
    pdf.text(kx + 10, flow.y + 35, k.value, { size: 16, bold: true, color: C.ink });
    pdf.text(kx + 10, flow.y + 49, k.sub, { size: 7.5, color: C.soft });
  });
  flow.y += 70;

  flow.heading("1. Parecer geral do agente");
  flow.bullets(a.leitura);

  flow.subheading("Recomendações");
  flow.bullets(recommendations(a));

  /* Dados */
  flow.heading("2. Dados do reservatório");
  flow.paragraph(
    "Valores usados na análise. O que não foi informado foi estimado pelo agente a partir dos intervalos da " +
      "bacia; a coluna da direita mostra a faixa estimada (P10 a P90 dos cenários) ou as categorias mais prováveis.",
  );
  flow.table(
    [
      { label: "Dado", width: 130 },
      { label: "Valor usado", width: 110 },
      { label: "Origem", width: 70 },
      { label: "Estimativa do agente", width: WIDTH - 310 },
    ],
    INPUTS.map(({ key, label }) => {
      const v = a.inputs[key];
      const fonte = a.estimativas.find((e) => e.key === key)?.fonte;
      return [
        label,
        v === undefined ? "desconhecido" : formatInput(key, v),
        fonte === "medido" ? "informado" : fonte === "faixa" ? "faixa informada" : "estimado",
        estimateText(a, key),
      ];
    }),
  );

  /* Resultados */
  flow.heading("3. Resultado por tecnologia");
  flow.ensure(180);
  const half = (WIDTH - 20) / 2;
  const h1 = probabilityChart(pdf, a, MARGIN, flow.y, half);
  const h2 = scoreRangeChart(pdf, a, MARGIN + half + 20, flow.y, half);
  flow.y += Math.max(h1, h2) + 6;
  flow.table(
    [
      { label: "Tecnologia", width: 70 },
      { label: "Estágio (ESTMAP)", width: 112 },
      { label: "Passa (agente)", width: 70, align: "right" },
      { label: "Passa (análogos)", width: 76, align: "right" },
      { label: "Nota P10 / P50 / P90", width: WIDTH - 328, align: "right" },
    ],
    a.ranking.map((t) => {
      const v = a.analogos.pGo[t.tech.id];
      return [
        t.tech.sigla,
        t.tech.maturidade,
        pct(t.pGo),
        Number.isFinite(v) ? pct(v) : "—",
        `${num(t.p10)} / ${num(t.p50)} / ${num(t.p90)} de ${MAX_SCORE}`,
      ];
    }),
  );

  /* Pareceres */
  flow.heading("4. Pareceres por tecnologia");
  flow.paragraph(
    "Veredito pela chance de passar no Go/No-Go de geologia: favorável a partir de 80%, favorável com ressalvas " +
      "de 50% a 80%, inconclusivo de 10% a 50% e desfavorável abaixo de 10%. Os limites são convenção do agente.",
    { size: 8.5, color: C.muted },
  );
  for (const op of opinions(a)) {
    flow.ensure(60);
    const color = VERDICT_COLOR[op.veredito];
    pdf.rect(MARGIN, flow.y + 1, 4, 13, { fill: color });
    pdf.text(MARGIN + 10, flow.y + 11, `${op.outcome.tech.sigla} · ${op.outcome.tech.nome}`, {
      size: 10,
      bold: true,
      color: C.ink,
    });
    pdf.text(MARGIN + WIDTH, flow.y + 11, `${op.rotulo} (${pct(op.outcome.pGo)})`, {
      size: 9,
      bold: true,
      color: C.soft,
      align: "right",
    });
    flow.y += 20;
    for (const line of op.texto) flow.paragraph(line, { size: 8.8, indent: 10 });
    flow.space(4);
  }

  /* Mapa de calor */
  flow.heading("5. Nota de cada parâmetro");
  flow.paragraph(
    "Nota esperada de cada um dos 12 parâmetros de geologia (1 atende, 0,5 parcialmente, 0 elimina). Células com " +
      "contorno tracejado dependem de dados estimados; o número é a média da nota nos cenários.",
  );
  flow.ensure(260);
  flow.y += heatmap(pdf, a, MARGIN, flow.y);

  /* Foco */
  flow.heading(`6. ${best.tech.sigla} em detalhe`);
  flow.ensure(160);
  const h3 = sensitivityChart(pdf, best, MARGIN, flow.y, half);
  const h4 = histogram(pdf, best, MARGIN + half + 20, flow.y, half);
  flow.y += Math.max(h3, h4) + 6;
  flow.table(
    [
      { label: "Parâmetro", width: 104 },
      { label: "Critério", width: 190 },
      { label: "Nota 1 / 0,5 / 0", width: 110, align: "right" },
      { label: "Origem", width: WIDTH - 404 },
    ],
    best.parametros.map((p) => [
      p.nome,
      p.criterio,
      `${pct(p.p1)} / ${pct(p.pHalf)} / ${pct(p.p0)}`,
      p.fonte === "medido" ? "informado" : p.fonte === "faixa" ? "faixa" : "estimado",
    ]),
    { size: 7.5 },
  );

  /* Contexto */
  flow.heading("7. Contexto da bacia");
  flow.ensure(260);
  flow.y += scatter(pdf, a, meta, MARGIN, flow.y, WIDTH);
  flow.subheading("Intervalos reais mais parecidos");
  if (a.analogos.analogs.length) {
    flow.table(
      [
        { label: "Intervalo", width: 138 },
        { label: "Prof.", width: 58, align: "right" },
        { label: "Poros.", width: 48, align: "right" },
        { label: "Perm.", width: 62, align: "right" },
        { label: "Fluido", width: 58 },
        { label: "Semelh.", width: 46, align: "right" },
        { label: "Passa em", width: WIDTH - 410 },
      ],
      a.analogos.analogs.map(({ interval, similarity }) => [
        `${interval.campo}${interval.intervalo ? ` · ${interval.intervalo} m` : ""}`,
        shortValue(interval, "profundidadeM"),
        shortValue(interval, "porosidadePct"),
        shortValue(interval, "permeabilidadeMd"),
        categoryLabel(interval.entradas.fluido),
        pct(similarity),
        a.tecnologias
          .filter((t) => interval.planilha && !interval.planilha[t.tech.id].descartado)
          .map((t) => t.tech.sigla)
          .join(", ") || "nenhuma",
      ]),
      { size: 7.5 },
    );
  } else {
    flow.paragraph("Sem dados suficientes para buscar análogos.");
  }

  /* Método */
  flow.heading("8. Método, qualidade do modelo e limitações");
  flow.paragraph(
    `As regras são as 12 de geologia da planilha aplicacao_ut.xlsx (aba Register) para as seis tecnologias. ` +
      `O agente é um modelo de machine learning em Python (scikit-learn) treinado com ${meta.modelo.intervalosTreino} ` +
      "intervalos da Bacia do Recôncavo: uma rede bayesiana em que a porosidade depende da profundidade, a " +
      "permeabilidade da porosidade e da profundidade, o grau API do fluido e a viscosidade do grau API. Para cada " +
      "relação foram treinados dois candidatos, regressão linear bayesiana e processo gaussiano, e ficou o que previu " +
      "melhor fora da amostra (validação cruzada em 10 partes). Litologias, falhas e fraturas seguem a frequência " +
      `observada na bacia. Os dados que faltam são sorteados em ${a.cenarios.toLocaleString("pt-BR")} cenários ` +
      `(semente ${a.semente}, resultado reproduzível), ponderados pela coerência com os dados conhecidos, e cada ` +
      "cenário passa pelas regras. Os análogos são os 5 intervalos completos mais próximos nas propriedades conhecidas.",
  );
  flow.table(
    [
      { label: "Propriedade", width: 104 },
      { label: "Explicada por", width: 118 },
      { label: "Algoritmo", width: 112 },
      { label: "Intervalos", width: 48, align: "right" },
      { label: "Erro típico", width: 60, align: "right" },
      { label: "Q²", width: WIDTH - 442, align: "right" },
    ],
    meta.modelo.numericas.map((n) => [
      n.label,
      n.explicadaPor.length ? n.explicadaPor.join(", ") : "—",
      n.algoritmoNome,
      String(n.n),
      n.log ? `x ${num(10 ** n.erroTipico)}` : `± ${num(n.erroTipico)} ${n.unit}`.trim(),
      n.q2 === null ? "—" : num(n.q2, 2),
    ]),
    { size: 7.5 },
  );
  flow.paragraph(
    "Q² e erro típico medem a previsão em intervalos deixados fora do treino (Q² 1 = perfeita; perto de 0 = só a " +
      "média da bacia). " +
      "Com poucos dados, as relações são fracas: as probabilidades indicam tendência, não substituem medições.",
    { size: 8.5, color: C.muted },
  );
  flow.subheading("Pontos das fórmulas da planilha para revisar");
  flow.bullets(
    meta.notasAuditoria.map((n) => `${n.tecnologia} · ${n.parametro}: ${n.texto}`),
    { size: 8.5 },
  );

  flow.heading("9. Referências");
  flow.bullets(
    [
      "Câmara, G. A. B.; Gálvez-Martos, J. L. (2022). Decision-Making Method for Application of Underground " +
        "Technologies in Porous Geological Reservoirs. Advances in Cleaner Production, 11th International Workshop, Florença.",
      "Pedregosa, F. et al. (2011). Scikit-learn: Machine Learning in Python. Journal of Machine Learning Research, 12, 2825-2830.",
      "Rasmussen, C. E.; Williams, C. K. I. (2006). Gaussian Processes for Machine Learning. MIT Press.",
      "Taber, J. J.; Martin, F. D.; Seright, R. S. (1997). EOR screening criteria revisited, partes 1 e 2. SPE Reservoir Engineering, 12(03).",
      "Van Gessel, S. et al. (2017). ESTMAP Energy Storage Data Collection Report. Projeto ENER/C2/2014-640.",
      "Succar, S.; Williams, R. H. (2008). Compressed air energy storage: theory, resources, and applications for wind power. Princeton.",
      "Ramírez, A. et al. (2010). Screening CO2 storage options in the Netherlands. Int. J. of Greenhouse Gas Control, 4(2).",
      "Dados de reservatório: aplicacao_ut.xlsx, compilada a partir de dados abertos da ANP.",
    ],
    { size: 8.5 },
  );

  flow.ensure(70);
  flow.space(6);
  const disclaimer =
    "AVISO: relatório preliminar e acadêmico de triagem (fase 1), gerado automaticamente. Não substitui " +
    "caracterização de reservatório, simulação dinâmica ou projeto com responsabilidade técnica (ART/CREA). " +
    "Os valores dos campos da plataforma são ilustrativos.";
  const lines = pdf.wrap(disclaimer, WIDTH - 20, 8);
  pdf.rect(MARGIN, flow.y, WIDTH, lines.length * 11 + 14, { fill: C.track });
  lines.forEach((l, i) => pdf.text(MARGIN + 10, flow.y + 16 + i * 11, l, { size: 8, color: C.soft }));

  /* Rodapé com o total de páginas */
  const total = pdf.pageCount;
  for (let i = 0; i < total; i++) {
    pdf.setPage(i);
    pdf.line(MARGIN, A4.height - 40, A4.width - MARGIN, A4.height - 40, { stroke: C.grid, lineWidth: 0.5 });
    pdf.text(MARGIN, A4.height - 28, `Gerado em ${when} · Plataforma PCED · Campo Escola Digital`, {
      size: 7.5,
      color: C.muted,
    });
    pdf.text(A4.width - MARGIN, A4.height - 28, `Página ${i + 1} de ${total}`, {
      size: 7.5,
      color: C.muted,
      align: "right",
    });
  }

  return pdf.toBytes();
}

/** Nome de arquivo seguro, ex.: "relatorio-agente-geologico-sori-2026-10-27.pdf". */
export function reportFileName(caseLabel: string, date = new Date()): string {
  const slug = caseLabel
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `relatorio-agente-geologico-${slug || "caso"}-${day}.pdf`;
}
