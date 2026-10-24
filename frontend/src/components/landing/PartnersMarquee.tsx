"use client";

/**
 * Faixa contínua de parceiros. A lista é duplicada para o looping sem emenda; a cópia leva
 * aria-hidden, então leitores de tela leem cada parceiro uma vez só. A duração da animação
 * depende da quantidade de parceiros (variável CSS aplicada pelo CSSOM).
 */

import { useRef } from "react";

import { useCssVars } from "@/hooks/useCssVars";
import { initials } from "@/lib/text";
import type { Sponsor } from "@/types/api";

function PartnerChip({ sponsor, hidden }: { sponsor: Sponsor; hidden: boolean }) {
  return (
    <li className="partner-chip" aria-hidden={hidden || undefined}>
      <span className="partner-mark" aria-hidden="true">
        {initials(sponsor.nome)}
      </span>
      <div>
        <div className="partner-name">{sponsor.nome}</div>
        <div className="partner-desc">{sponsor.desc}</div>
      </div>
    </li>
  );
}

export function PartnersMarquee({ sponsors }: { sponsors: Sponsor[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  useCssVars(trackRef, { "--marquee-duration": `${Math.max(20, sponsors.length * 7)}s` });

  return (
    <div className="marquee" aria-label="Instituições parceiras">
      <ul ref={trackRef} className="marquee-track">
        {sponsors.map((s) => (
          <PartnerChip key={s.nome} sponsor={s} hidden={false} />
        ))}
        {sponsors.map((s) => (
          <PartnerChip key={`${s.nome}-copia`} sponsor={s} hidden />
        ))}
      </ul>
    </div>
  );
}
