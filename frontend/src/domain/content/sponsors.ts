/**
 * Regras da faixa de parceiros: logos conhecidas e vagas ainda sem parceiro definido.
 */

import type { Sponsor } from "@/types/api";

interface PartnerLogo {
  src: string;
  /** Logo horizontal, exibida em caixa mais larga. */
  wide?: boolean;
}

/**
 * Logos por trecho do nome (a grafia cadastrada no admin pode variar).
 * SENAI CIMATEC segue o manual da marca de 2026: versão colorida, em box branco, proporção
 * original, área de respiro e no mínimo 80 px de largura, sem sombra.
 */
const LOGOS: ReadonlyArray<[trecho: string, logo: PartnerLogo]> = [
  ["cimatec", { src: "/assets/images/partners/senai_cimatec.png", wide: true }],
  ["austral", { src: "/assets/images/partners/austral.svg" }],
  ["etep", { src: "/assets/images/partners/etep.svg" }],
];

export function partnerLogo(nome: string): PartnerLogo | undefined {
  const n = nome.toLowerCase();
  return LOGOS.find(([trecho]) => n.includes(trecho))?.[1];
}

/** Vaga de parceiro a confirmar (ex.: "Parceiro XXXX"). */
export function isPlaceholderSponsor(sponsor: Pick<Sponsor, "nome">): boolean {
  return /^Parceiro [X-Z]{4}$/.test(sponsor.nome);
}
