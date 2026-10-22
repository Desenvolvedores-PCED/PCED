/**
 * Modal de cadastro para acesso aos ambientes em RV (#authModalOverlay).
 *
 * - Abre por qualquer botão com data-action="open-auth".
 * - Envia o formulário para POST /api/rv-access/.
 * - Depois do cadastro, o botão do cabeçalho mostra o primeiro nome da pessoa.
 *   O estado vale para a sessão do navegador (sessionStorage), entre páginas.
 */

import { readSessionJson, setHtml, writeSessionJson } from "../../core/dom.js";
import { raw } from "../../core/html.js";
import { firstName } from "../../core/text.js";
import { Modal } from "./Modal.js";

const SESSION_KEY = "pced_user";
const USER_ICON = raw(
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.2c-4.4 0-8 2.2-8 5V21h16v-1.8c0-2.8-3.6-5-8-5z"/></svg>',
);

export class AuthModal extends Modal {
  /**
   * @param {Element | null} overlay
   * @param {import("../../core/ActionRouter.js").ActionRouter} router
   * @param {import("../../services/RegistrationService.js").RegistrationService} registration
   */
  constructor(overlay, router, registration) {
    super(overlay, { router, openAction: "open-auth", closeSelector: "#authModalClose" });
    this.registration = registration;
  }

  onMount() {
    super.onMount();
    this.form = this.find("#authForm");
    this.listen(this.form, "submit", (e) => {
      e.preventDefault();
      this.submit();
    });

    // Mantém o estado de cadastro entre páginas da mesma sessão
    const savedUser = readSessionJson(SESSION_KEY);
    if (savedUser && savedUser.loggedIn && typeof savedUser.nome === "string") {
      this.showSignedIn(savedUser.nome);
    }
  }

  /** Envia o cadastro e atualiza a interface. */
  async submit() {
    const submitBtn = this.form.querySelector('[type="submit"]');
    const payload = Object.fromEntries(new FormData(this.form));
    payload.origem = document.body.dataset.page || "";

    submitBtn.disabled = true;
    try {
      const registration = await this.registration.registerRvAccess(payload);
      writeSessionJson(SESSION_KEY, { nome: registration.nome, perfil: registration.perfil, loggedIn: true });

      this.showSignedIn(registration.nome);
      this.close();
      this.form.reset();

      alert(
        `Bem-vindo(a), ${registration.nome}! Seu acesso aos Ambientes Imersivos em RV de Alta Resolução foi ativado com sucesso.`,
      );
    } catch (err) {
      console.error(err);
      alert(err.message || "Não foi possível concluir o cadastro. Tente novamente.");
    } finally {
      submitBtn.disabled = false;
    }
  }

  /**
   * Mostra o primeiro nome no botão do cabeçalho (o nome completo fica na dica).
   * @param {string} userName
   */
  showSignedIn(userName) {
    document.querySelectorAll(".btn-auth-header").forEach((btn) => {
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      setHtml(icon, USER_ICON);
      const label = document.createElement("span");
      label.className = "auth-label";
      label.textContent = firstName(userName);
      btn.replaceChildren(icon, " ", label);
      btn.title = `Conectado como ${userName}`;
      btn.classList.add("btn-cyan");
      btn.classList.remove("btn-primary");
    });
  }
}
