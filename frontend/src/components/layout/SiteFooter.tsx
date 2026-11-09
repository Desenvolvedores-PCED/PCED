/**
 * Rodapé do site (componente de servidor, sem JavaScript no navegador).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-col">
            <img
              className="footer-logo logo-on-dark"
              src="/assets/images/logo/logo-campo-escola-light.png"
              alt="Projeto Campo Escola Digital"
              width={286}
              height={390}
              loading="lazy"
            />
            <img
              className="footer-logo logo-on-light"
              src="/assets/images/logo/logo-campo-escola.png"
              alt="Projeto Campo Escola Digital"
              width={286}
              height={390}
              loading="lazy"
            />
            <p className="footer-text footer-text-spaced">
              Iniciativa de pesquisa, inovação e capacitação tecnológica de George Camara, docente do SENAI
              CIMATEC, na Bacia do Recôncavo.
            </p>
            <Link href="/plataforma" className="btn btn-primary btn-sm">
              Acessar Plataforma →
            </Link>
          </div>

          <div className="footer-col">
            <h4>Navegação</h4>
            <ul>
              <li>
                <Link href="/#parceiros">Parceiros</Link>
              </li>
              <li>
                <Link href="/#sobre">Sobre</Link>
              </li>
              <li>
                <Link href="/#pesquisa">Tecnologias do Subsolo</Link>
              </li>
              <li>
                <Link href="/#equipe">Equipe</Link>
              </li>
              <li>
                <Link href="/#publicacoes">Publicações</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Plataforma</h4>
            <ul>
              <li>
                <Link href="/plataforma#mapa-bacia">Mapa Interativo da Bacia</Link>
              </li>
              <li>
                <Link href="/simulador">Simulador de Bombeio Mecânico RV</Link>
              </li>
              <li>
                <Link href="/plataforma#modulos">Módulos de Formação</Link>
              </li>
              <li>
                <Link href="/plataforma#screening">Screening de Novos Usos</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Contato</h4>
            <p className="footer-text">
              SENAI CIMATEC — Engenharia &amp; Energia
              <br />
              Salvador, Bahia — Brasil
              <br />
              contato@pced.com.br
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <div>
            © 2026 Campo Escola Digital — SENAI CIMATEC. Conteúdo aberto para fins educacionais e científicos.
          </div>
          <a href="#top" className="footer-top-link">
            Voltar ao topo ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
