"use client";

/**
 * Faixa contínua de parceiros. A lista é duplicada para o looping sem emenda; a cópia leva
 * aria-hidden, então leitores de tela leem cada parceiro uma vez só. A duração da animação
 * depende da quantidade de parceiros (variável CSS aplicada pelo CSSOM).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import { useRef } from "react";

import { useCssVars } from "@/hooks/useCssVars";
import { initials } from "@/lib/text";
import type { Sponsor } from "@/types/api";

const PARTNER_LOGOS: Record<string, string> = {
  "SENAI CIMATEC": "/assets/images/partners/senai_cimatec.svg",
  UFRB: "/assets/images/partners/ufrb.svg",
  "Austral Energy Consulting": "/assets/images/partners/austral.svg",
  "ETEP Oilfield Equipment": "/assets/images/partners/etep.svg",
};

function PartnerChip({ sponsor, hidden }: { sponsor: Sponsor; hidden: boolean }) {
  const logo = PARTNER_LOGOS[sponsor.nome];

  return (
    <li className="partner-chip" aria-hidden={hidden || undefined}>
      <span className={logo ? "partner-mark has-logo" : "partner-mark"} aria-hidden="true">
        {logo ? (
          <img className="partner-logo-img" src={logo} alt="" loading="lazy" />
        ) : (
          initials(sponsor.nome)
        )}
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
