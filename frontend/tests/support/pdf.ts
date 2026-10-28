/** Utilitários de teste para os PDFs gerados (src/lib/pdf). */

export const decodePdf = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join("");

/** Confere se cada entrada da tabela xref aponta para "N 0 obj". */
export function assertValidXref(bytes: Uint8Array): number {
  const text = decodePdf(bytes);
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  const start = Number(/startxref\n(\d+)/.exec(text)![1]);
  expect(text.slice(start, start + 4)).toBe("xref");
  const [, count] = /xref\n0 (\d+)/.exec(text.slice(start))!;
  const entries = text
    .slice(start)
    .split("\n")
    .slice(3, 2 + Number(count));
  entries.forEach((entry, i) => {
    const offset = Number(entry.slice(0, 10));
    expect(text.slice(offset, offset + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
  });
  return Number(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(text)![1]);
}
