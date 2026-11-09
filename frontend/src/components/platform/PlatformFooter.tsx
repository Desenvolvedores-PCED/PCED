/**
 * Rodapé da plataforma (componente de servidor; só os botões do termo e do cadastro são de
 * cliente).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { ROUTES, simulatorUrl } from "@/lib/routes";

import { AuthButton, LegalButton } from "./PlatformButtons";

export function PlatformFooter() {
  return (
    <footer id="rodape" className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-col">
            <div className="footer-brand">
              <img
                className="brand-logo-mark brand-logo-mark-sm logo-on-dark"
                src="/assets/images/logo/logo-mark-light.png"
                alt=""
                width={266}
                height={215}
                loading="lazy"
              />
              <img
                className="brand-logo-mark brand-logo-mark-sm logo-on-light"
                src="/assets/images/logo/logo-mark.png"
                alt=""
                width={266}
                height={215}
                loading="lazy"
              />
              <h4>PCED — Campo Escola Digital</h4>
            </div>
            <p className="footer-text footer-text-spaced">
              Plataforma digital integrada de campos terrestres da Bacia do Recôncavo, formação técnica e
              novos usos do subsolo. Salvador, Bahia • 2026.
            </p>
            <div className="footer-actions">
              <Link href={ROUTES.home} className="btn btn-secondary btn-sm btn-link-plain">
                ← Página inicial
              </Link>
              <LegalButton className="btn btn-outline btn-sm">Termo Jurídico</LegalButton>
            </div>
          </div>

          <div className="footer-col">
            <h4>Plataforma PCED</h4>
            <ul>
              <li>
                <a href={`${ROUTES.platform}#mapa-bacia`}>Mapa da Bacia (SIG)</a>
              </li>
              <li>
                <a href={`${ROUTES.platform}#portais-rv`}>Portais para Campos em RV</a>
              </li>
              <li>
                <a href={`${ROUTES.platform}#modulos`}>11 Módulos Temáticos</a>
              </li>
              <li>
                <a href={`${ROUTES.platform}#regulacao`}>Regulação ANP &amp; PD</a>
              </li>
              <li>
                <a href={`${ROUTES.platform}#screening`}>Screening de Novos Usos</a>
              </li>
              <li>
                <Link href={ROUTES.studentArea}>Minha Área</Link>
              </li>
              <li>
                <Link href={ROUTES.forum}>Fóruns</Link>
              </li>
              <li>
                <Link href={ROUTES.challenges}>Desafios</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Ambientes em RV</h4>
            <ul>
              <li>
                <Link href={simulatorUrl("quiambina")}>Bombeio Mecânico (Óleo)</Link>
              </li>
              <li>
                <Link href={simulatorUrl("mamoeiro")}>Estação de Gás Natural</Link>
              </li>
              <li>
                <AuthButton className="footer-link-button">Cadastrar Perfil RV</AuthButton>
              </li>
              <li>
                <Link href={`${ROUTES.home}#equipe`}>Equipe de Pesquisa</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Governança Institucional</h4>
            <ul>
              <li>SENAI CIMATEC — P&amp;D Tecnológico</li>
              <li>ANP — Agência Reguladora</li>
              <li>FAPESB — Governo da Bahia</li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-disclaimer-snippet">
            <strong>Aviso Legal &amp; Isenção Técnica:</strong> Conteúdo técnico e acadêmico para fins de
            formação. A plataforma não assume responsabilidade técnica sobre dados públicos da ANP ou análises
            originais dos autores.
          </div>
          <div>© 2026 PCED — Projeto Campo Escola Digital.</div>
        </div>
      </div>
    </footer>
  );
}
