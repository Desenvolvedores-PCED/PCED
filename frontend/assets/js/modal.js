/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - MODAL & DIALOG ENGINE
 * Gerencia Termo Jurídico, Cadastro de Acesso RV e Modais do Sistema
 */

import { registerRvAccess } from "./api.js";

const USER_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.2c-4.4 0-8 2.2-8 5V21h16v-1.8c0-2.8-3.6-5-8-5z"/></svg>';

export class PCEDModalManager {
  constructor(legalInstrument = null) {
    this.legalInstrument = legalInstrument;
    this.initLegalModal();
    this.initAuthModal();
    this.initDrawerCloseHandlers();
  }

  initLegalModal() {
    const legalOverlay = document.getElementById("legalModalOverlay");
    const openBtns = document.querySelectorAll(".btn-open-legal");
    const closeBtn = document.getElementById("legalModalClose");
    const acceptBtn = document.getElementById("legalModalAccept");

    if (!legalOverlay) return;

    openBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        this.populateLegalContent();
        legalOverlay.classList.add("active");
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        legalOverlay.classList.remove("active");
      });
    }

    if (acceptBtn) {
      acceptBtn.addEventListener("click", () => {
        legalOverlay.classList.remove("active");
      });
    }

    legalOverlay.addEventListener("click", (e) => {
      if (e.target === legalOverlay) {
        legalOverlay.classList.remove("active");
      }
    });
  }

  populateLegalContent() {
    const bodyEl = document.getElementById("legalModalBody");
    const data = this.legalInstrument;
    if (!bodyEl || !data) return;

    bodyEl.innerHTML = `
      <div style="background:rgba(245, 158, 11, 0.08); border-left:3px solid var(--color-primary); padding:14px; margin-bottom:20px; border-radius:0 8px 8px 0;">
        <h4 style="color:var(--text-strong); font-size:1.05rem; margin-bottom:4px;">${data.titulo}</h4>
        <p style="font-size:0.78rem; color:var(--color-primary-light); font-family:var(--font-mono);">${data.versao}</p>
      </div>

      <div style="display:flex; flex-direction:column; gap:16px; font-size:0.85rem; line-height:1.6; color:var(--text-soft);">
        ${data.artigos.map(art => `
          <div>
            <strong style="color:var(--text-strong);">${art.num}:</strong>
            <p style="margin-top:4px;">${art.texto}</p>
          </div>
        `).join("")}
      </div>
    `;
  }

  initAuthModal() {
    const authOverlay = document.getElementById("authModalOverlay");
    const openBtns = document.querySelectorAll(".btn-open-auth");
    const closeBtn = document.getElementById("authModalClose");
    const authForm = document.getElementById("authForm");

    if (!authOverlay) return;

    openBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        authOverlay.classList.add("active");
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        authOverlay.classList.remove("active");
      });
    }

    authOverlay.addEventListener("click", (e) => {
      if (e.target === authOverlay) {
        authOverlay.classList.remove("active");
      }
    });

    if (authForm) {
      authForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = authForm.querySelector('[type="submit"]');
        const payload = Object.fromEntries(new FormData(authForm));
        payload.origem = document.body.dataset.page || "";

        submitBtn.disabled = true;
        try {
          const registration = await registerRvAccess(payload);

          // Salva estado de autenticação no sessionStorage
          sessionStorage.setItem("pced_user", JSON.stringify({
            nome: registration.nome,
            perfil: registration.perfil,
            loggedIn: true
          }));

          // Atualiza interface do usuário
          this.updateAuthStatusInUi(registration.nome);
          authOverlay.classList.remove("active");
          authForm.reset();

          alert(`Bem-vindo(a), ${registration.nome}! Seu acesso aos Ambientes Imersivos em RV de Alta Resolução foi ativado com sucesso.`);
        } catch (err) {
          console.error(err);
          alert(err.message || "Não foi possível concluir o cadastro. Tente novamente.");
        } finally {
          submitBtn.disabled = false;
        }
      });
    }

    // Mantém o estado de cadastro entre páginas da mesma sessão
    const savedUser = JSON.parse(sessionStorage.getItem("pced_user") || "null");
    if (savedUser && savedUser.loggedIn) {
      this.updateAuthStatusInUi(savedUser.nome);
    }
  }

  updateAuthStatusInUi(userName) {
    // Só o primeiro nome no botão, para o cabeçalho não crescer; o nome completo fica no título
    const firstName = String(userName).trim().split(/\s+/)[0] || userName;
    const authBtns = document.querySelectorAll(".btn-auth-header");
    authBtns.forEach(btn => {
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = USER_ICON;
      const label = document.createElement("span");
      label.className = "auth-label";
      label.textContent = firstName;
      btn.replaceChildren(icon, " ", label);
      btn.title = `Conectado como ${userName}`;
      btn.classList.add("btn-cyan");
      btn.classList.remove("btn-primary");
    });
  }

  initDrawerCloseHandlers() {
    const closeBtn = document.getElementById("fieldDrawerCloseBtn");
    const overlay = document.getElementById("fieldDrawerOverlay");

    if (closeBtn && overlay) {
      closeBtn.addEventListener("click", () => {
        overlay.classList.remove("open");
      });
    }

    if (overlay) {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          overlay.classList.remove("open");
        }
      });
    }

    // Tecla Escape para fechar tudo
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (overlay) overlay.classList.remove("open");
        const legalOverlay = document.getElementById("legalModalOverlay");
        if (legalOverlay) legalOverlay.classList.remove("active");
        const authOverlay = document.getElementById("authModalOverlay");
        if (authOverlay) authOverlay.classList.remove("active");
      }
    });
  }
}
