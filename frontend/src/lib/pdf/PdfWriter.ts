/**
 * Gerador de PDF mínimo, sem dependências: páginas A4, texto em Helvetica (normal e negrito,
 * as fontes-padrão de todo leitor de PDF) e desenho vetorial (linhas, retângulos, círculos,
 * polígonos). Basta para relatórios com tabelas e gráficos, e funciona no navegador e no Node.
 *
 * O texto vai em WinAnsi (Latin-1), que cobre os acentos do português. Símbolos fora dele
 * viram equivalentes simples (≥ → ">=", ✓ → "sim"). Coordenadas em pontos (1/72 pol.), com
 * origem no canto superior esquerdo, como na tela.
 */

import { HELVETICA_BOLD_WIDTHS, HELVETICA_WIDTHS } from "./fontMetrics";

export const A4 = { width: 595.28, height: 841.89 } as const;

export type Rgb = readonly [number, number, number];

/** Cor "#rrggbb" para RGB 0–1. */
export function hex(color: string): Rgb {
  const n = Number.parseInt(color.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface TextOptions {
  size?: number;
  bold?: boolean;
  color?: Rgb;
  align?: "left" | "center" | "right";
}

export interface ShapeOptions {
  fill?: Rgb;
  stroke?: Rgb;
  lineWidth?: number;
  dash?: readonly number[];
}

/** Trocas para caracteres fora do WinAnsi. */
const REPLACEMENTS: Readonly<Record<string, string>> = {
  "≥": ">=",
  "≤": "<=",
  "→": "->",
  "←": "<-",
  "✕": "x",
  "✓": "sim",
  "−": "-",
  "≈": "~",
  " ": " ",
  " ": " ",
};

/** Caracteres do WinAnsi fora do Latin-1 (faixa 0x80–0x9F). */
const WIN_ANSI_EXTRA: Readonly<Record<string, number>> = {
  "€": 0x80,
  "‚": 0x82,
  "„": 0x84,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
};

/** Larguras (milésimos do corpo) dos extras e de alguns símbolos Latin-1. */
const EXTRA_WIDTHS: Readonly<Record<number, number>> = {
  0x80: 556,
  0x82: 222,
  0x84: 333,
  0x85: 1000,
  0x91: 222,
  0x92: 222,
  0x93: 333,
  0x94: 333,
  0x95: 350,
  0x96: 556,
  0x97: 1000,
  0xb0: 400,
  0xb7: 278,
  0xd7: 584,
  0xaa: 370,
  0xba: 365,
  0xb2: 333,
  0xb3: 333,
  0xb1: 584,
  0xa7: 556,
};

/** Converte texto em códigos WinAnsi (um por caractere). */
export function toWinAnsi(text: string): number[] {
  const codes: number[] = [];
  for (const ch of text.normalize("NFC")) {
    const replaced = REPLACEMENTS[ch];
    if (replaced !== undefined) {
      codes.push(...toWinAnsi(replaced));
      continue;
    }
    const extra = WIN_ANSI_EXTRA[ch];
    if (extra !== undefined) {
      codes.push(extra);
      continue;
    }
    const code = ch.codePointAt(0)!;
    codes.push((code >= 32 && code <= 126) || (code >= 0xa0 && code <= 0xff) ? code : 63); // "?"
  }
  return codes;
}

/** Largura de um código WinAnsi (letras acentuadas medem o mesmo que a letra-base). */
function glyphWidth(code: number, bold: boolean): number {
  const table = bold ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS;
  if (code >= 32 && code <= 126) return table[code - 32]!;
  if (EXTRA_WIDTHS[code] !== undefined) return EXTRA_WIDTHS[code]!;
  if (code >= 0xc0) {
    const base = String.fromCharCode(code).normalize("NFD")[0]!;
    const baseCode = base.charCodeAt(0);
    if (baseCode >= 32 && baseCode <= 126) return table[baseCode - 32]!;
    return code === 0xc6 || code === 0xe6 ? 889 : 556; // Æ æ e afins
  }
  return 556;
}

const fmt = (n: number) => {
  const s = n.toFixed(2);
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
};

/** Literal de string PDF só com ASCII (bytes altos em octal). */
function pdfString(codes: number[]): string {
  let out = "(";
  for (const c of codes) {
    if (c === 0x28 || c === 0x29 || c === 0x5c) out += `\\${String.fromCharCode(c)}`;
    else if (c < 32 || c > 126) out += `\\${c.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(c);
  }
  return `${out})`;
}

export class PdfWriter {
  private readonly pages: string[][] = [];
  private current: string[] | null = null;

  constructor(
    private readonly info: { title: string; author?: string; subject?: string; createdAt?: Date } = {
      title: "Documento",
    },
  ) {}

  get pageCount(): number {
    return this.pages.length;
  }

  /** Começa uma página nova (as operações seguintes vão para ela). */
  addPage(): void {
    this.current = [];
    this.pages.push(this.current);
  }

  /** Vai para uma página já criada (ex.: para escrever o rodapé com o total de páginas). */
  setPage(index: number): void {
    this.current = this.pages[index] ?? this.current;
  }

  private op(line: string): void {
    if (!this.current) this.addPage();
    this.current!.push(line);
  }

  private y(top: number): number {
    return A4.height - top;
  }

  textWidth(text: string, size = 10, bold = false): number {
    return (toWinAnsi(text).reduce((s, c) => s + glyphWidth(c, bold), 0) * size) / 1000;
  }

  /** Escreve uma linha de texto com a linha de base em y. */
  text(
    x: number,
    y: number,
    text: string,
    { size = 10, bold = false, color = [0, 0, 0], align = "left" }: TextOptions = {},
  ): void {
    if (!text) return;
    const w = this.textWidth(text, size, bold);
    const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    this.op(
      `BT /${bold ? "F2" : "F1"} ${fmt(size)} Tf ${color.map(fmt).join(" ")} rg ${fmt(left)} ${fmt(this.y(y))} Td ${pdfString(toWinAnsi(text))} Tj ET`,
    );
  }

  /** Quebra o texto em linhas que cabem na largura dada. */
  wrap(text: string, width: number, size = 10, bold = false): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && this.textWidth(candidate, size, bold) > width) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  private paint({ fill, stroke, lineWidth = 1, dash }: ShapeOptions): string {
    const parts: string[] = ["q"];
    if (fill) parts.push(`${fill.map(fmt).join(" ")} rg`);
    if (stroke) parts.push(`${stroke.map(fmt).join(" ")} RG ${fmt(lineWidth)} w`);
    parts.push(dash?.length ? `[${dash.map(fmt).join(" ")}] 0 d` : "[] 0 d");
    return parts.join(" ");
  }

  private finish({ fill, stroke }: ShapeOptions): string {
    return `${fill && stroke ? "B" : fill ? "f" : "S"} Q`;
  }

  rect(x: number, y: number, w: number, h: number, style: ShapeOptions): void {
    if (w <= 0 || h <= 0) return;
    this.op(
      `${this.paint(style)} ${fmt(x)} ${fmt(this.y(y + h))} ${fmt(w)} ${fmt(h)} re ${this.finish(style)}`,
    );
  }

  line(x1: number, y1: number, x2: number, y2: number, style: Omit<ShapeOptions, "fill">): void {
    this.op(`${this.paint(style)} ${fmt(x1)} ${fmt(this.y(y1))} m ${fmt(x2)} ${fmt(this.y(y2))} l S Q`);
  }

  polygon(points: readonly (readonly [number, number])[], style: ShapeOptions): void {
    if (points.length < 2) return;
    const [first, ...rest] = points;
    const path = [
      `${fmt(first![0])} ${fmt(this.y(first![1]))} m`,
      ...rest.map(([x, y]) => `${fmt(x)} ${fmt(this.y(y))} l`),
    ];
    this.op(`${this.paint(style)} ${path.join(" ")} h ${this.finish(style)}`);
  }

  circle(cx: number, cy: number, r: number, style: ShapeOptions): void {
    const k = 0.5523 * r;
    const y = this.y(cy);
    const p = (a: number, b: number) => `${fmt(a)} ${fmt(b)}`;
    const path = [
      `${p(cx + r, y)} m`,
      `${p(cx + r, y + k)} ${p(cx + k, y + r)} ${p(cx, y + r)} c`,
      `${p(cx - k, y + r)} ${p(cx - r, y + k)} ${p(cx - r, y)} c`,
      `${p(cx - r, y - k)} ${p(cx - k, y - r)} ${p(cx, y - r)} c`,
      `${p(cx + k, y - r)} ${p(cx + r, y - k)} ${p(cx + r, y)} c`,
    ];
    this.op(`${this.paint(style)} ${path.join(" ")} h ${this.finish(style)}`);
  }

  /** O arquivo PDF completo. */
  toBytes(): Uint8Array {
    if (!this.pages.length) this.addPage();
    const objects: string[] = [];
    /** Guarda o objeto e devolve o número dele (começa em 1). */
    const add = (body: string) => objects.push(body);

    const catalog = add("");
    const pagesObj = add("");
    const font1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const font2 = add(
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    );
    const date = this.info.createdAt ?? new Date();
    const pdfDate = `D:${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}${String(date.getUTCHours()).padStart(2, "0")}${String(date.getUTCMinutes()).padStart(2, "0")}${String(date.getUTCSeconds()).padStart(2, "0")}Z`;
    const infoObj = add(
      `<< /Title ${pdfString(toWinAnsi(this.info.title))}` +
        (this.info.author ? ` /Author ${pdfString(toWinAnsi(this.info.author))}` : "") +
        (this.info.subject ? ` /Subject ${pdfString(toWinAnsi(this.info.subject))}` : "") +
        ` /Producer (PCED) /CreationDate (${pdfDate}) >>`,
    );

    const kids: number[] = [];
    for (const ops of this.pages) {
      const stream = ops.join("\n");
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      kids.push(
        add(
          `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] ` +
            `/Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> /Contents ${content} 0 R >>`,
        ),
      );
    }
    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objects[pagesObj - 1] =
      `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

    let out = "%PDF-1.4\n%âãÏÓ\n";
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${infoObj} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    // Tudo é ASCII, exceto os 4 bytes do comentário binário (todos < 256): 1 caractere = 1 byte
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
    return bytes;
  }
}
