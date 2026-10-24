/**
 * Marca do site (logo + nome). Há duas versões do logo, uma para cada tema; o CSS mostra a
 * certa (.logo-on-dark / .logo-on-light).
 *
 * Usa <img> comum (e não next/image) de propósito: o next/image escreve estilo inline nos
 * elementos, bloqueado pela CSP do site.
 */

/* eslint-disable @next/next/no-img-element -- ver comentário acima */

export function LogoMark() {
  return (
    <>
      <img
        className="brand-logo-mark logo-on-dark"
        src="/assets/images/logo/logo-mark-light.png"
        alt=""
        width={266}
        height={215}
      />
      <img
        className="brand-logo-mark logo-on-light"
        src="/assets/images/logo/logo-mark.png"
        alt=""
        width={266}
        height={215}
      />
    </>
  );
}

export function BrandName() {
  return (
    <span className="brand-name">
      Campo Escola <strong>Digital</strong>
    </span>
  );
}
