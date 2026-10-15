/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - AI ASSISTANT ENGINE
 * Chatbot Especialista Técnico em Petróleo, Bacia do Recôncavo, Elevação e Regulação ANP
 */

export class PCEDAIAssistant {
  constructor() {
    this.drawer = document.getElementById("aiChatDrawer");
    this.messagesContainer = document.getElementById("aiChatMessages");
    this.inputField = document.getElementById("aiChatInput");
    this.sendBtn = document.getElementById("aiChatSend");
    this.toggleBtn = document.getElementById("aiAssistantToggle");

    this.isOpen = false;
    this.init();
  }

  init() {
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener("click", () => this.toggleChat());
    }

    const closeBtn = document.getElementById("aiChatCloseBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => this.closeChat());
    }

    if (this.sendBtn && this.inputField) {
      this.sendBtn.addEventListener("click", () => this.handleSendMessage());
      this.inputField.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.handleSendMessage();
      });
    }

    // Quick prompt buttons
    document.querySelectorAll(".ai-quick-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const text = btn.textContent.trim();
        this.sendUserPrompt(text);
      });
    });
  }

  toggleChat() {
    this.isOpen = !this.isOpen;
    if (this.drawer) {
      this.drawer.classList.toggle("open", this.isOpen);
      if (this.isOpen && this.inputField) {
        this.inputField.focus();
      }
    }
  }

  openChat() {
    this.isOpen = true;
    if (this.drawer) {
      this.drawer.classList.add("open");
      if (this.inputField) this.inputField.focus();
    }
  }

  closeChat() {
    this.isOpen = false;
    if (this.drawer) {
      this.drawer.classList.remove("open");
    }
  }

  handleSendMessage() {
    if (!this.inputField) return;
    const text = this.inputField.value.trim();
    if (!text) return;

    this.sendUserPrompt(text);
    this.inputField.value = "";
  }

  sendUserPrompt(userText) {
    this.appendMessage(userText, "user");

    // Simula tempo de processamento com indicador de digitação
    setTimeout(() => {
      const response = this.generateTechnicalResponse(userText);
      this.appendMessage(response, "bot");
    }, 600);
  }

  appendMessage(text, sender) {
    if (!this.messagesContainer) return;

    const msgEl = document.createElement("div");
    msgEl.className = `ai-msg ${sender === 'user' ? 'ai-msg-user' : 'ai-msg-bot'}`;
    msgEl.innerHTML = text;

    this.messagesContainer.appendChild(msgEl);
    this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
  }

  generateTechnicalResponse(prompt) {
    const p = prompt.toLowerCase();

    // 1. Quiambina & Bombeio Mecânico
    if (p.includes("quiambina") || p.includes("bombeio mecânico") || p.includes("bm") || p.includes("haste") || p.includes("cavalo")) {
      return `
        <strong>Campo de Quiambina (Bombeio Mecânico):</strong><br>
        • <strong>Ativo & Elevação:</strong> Utiliza unidades convencionais (ex: C-456D) operando entre 6 e 10 SPM (Golpes por Minuto).<br>
        • <strong>Reservatório:</strong> Formações Sergi e Candeias a ~1.420m de profundidade, com grau API médio de 32° e BSW de ~78%.<br>
        • <strong>Logística de Escoamento:</strong> O óleo tratado é transportado por carretas isotérmicas terrestres até a Estação Coletora Central de Alagoinhas.<br>
        • <strong>Diagnóstico:</strong> A Carta Dinamométrica de Superfície é a principal ferramenta para detectar batida de bomba, gás livre e desgaste nas válvulas de retenção.
      `;
    }

    // 2. Fazenda Mamoeiro & Gás Natural
    if (p.includes("mamoeiro") || p.includes("gás") || p.includes("gas") || p.includes("compressor") || p.includes("separador")) {
      return `
        <strong>Campo Fazenda Mamoeiro (Gás Natural & Condensado):</strong><br>
        • <strong>Produção:</strong> Cerca de 185 mil m³/dia de gás natural com condensado leve (~54° API).<br>
        • <strong>Instalações de Superfície:</strong> Manifold de produção interligado a vasos separadores verticais bifásicos de alta pressão (80 bar), skids de compressores alternativos e unidade de TEG para desidratação.<br>
        • <strong>Escoamento:</strong> Gasoduto direto conectado à malha da distribuidora Bahiagás.<br>
        • <strong>Descarbonização:</strong> O campo atua sob política de queima zero em flare (flare zero contínuo), recirculando o gás de processo.
      `;
    }

    // 3. Regulação ANP, Plano de Desenvolvimento (PD) e OPC
    if (p.includes("regula") || p.includes("plano de desenvolvimento") || p.includes("pd") || p.includes("anp") || p.includes("opc") || p.includes("oferta permanente")) {
      return `
        <strong>Ritos Regulatórios da ANP para Campos Terrestres:</strong><br>
        1. <strong>Oferta Permanente (OPC):</strong> Regime contínuo de oferta de blocos e campos marginais da ANP. Exige habilitação prévia (tipo A ou B) e garantia de oferta.<br>
        2. <strong>Plano de Desenvolvimento (PD):</strong> Regido pela <em>Resolução ANP nº 17/2015</em>. Deve conter estudo de reservatório (1P/2P/3P), curvas de declínio, dimensionamento de instalações e cronograma de investimentos.<br>
        3. <strong>Licenciamento Ambiental:</strong> Conduzido pelo INEMA na Bahia (LP, LI e LO) e outorga hídrica para injeção/descarte.<br>
        4. <strong>Intervenção e Perfuração:</strong> Obrigatória a protocolização da Notificação de Início de Perfuração (NIP) antes da mobilização da sonda.
      `;
    }

    // 4. Novos Usos dos Reservatórios (CCUS, Hidrogênio, UGS, CAES)
    if (p.includes("ccus") || p.includes("carbono") || p.includes("co2") || p.includes("hidrogênio") || p.includes("h2") || p.includes("novos usos") || p.includes("screening")) {
      return `
        <strong>Screening de Novos Usos na Bacia do Recôncavo:</strong><br>
        • <strong>CCUS (Armazenamento de CO2):</strong> Alto potencial nos campos maduros de Miranga e Água Grande (~18 a 25 milhões de t CO2 confináveis), com proximidade estratégica das indústrias emissoras do Polo de Camaçari.<br>
        • <strong>Hidrogênio (H2):</strong> Em fase preliminar de P&D (TRL 4-5). Exige estudos de estanqueidade bacteriológica e compatibilidade metalúrgica com o aço das colunas.<br>
        • <strong>UGS (Gás Natural):</strong> Tecnologia plenamente madura para modulação de pico de demanda termelétrica.<br>
        • <strong>Dica:</strong> Você pode usar a aba <em>'Simulador de Screening'</em> para calibrar os 8 critérios e emitir o Relatório Técnico Preliminar!
      `;
    }

    // 5. Termo Jurídico & Responsabilidade Técnica
    if (p.includes("termo") || p.includes("jurídico") || p.includes("responsabilidade") || p.includes("art") || p.includes("direito")) {
      return `
        <strong>Instrumento Jurídico do PCED:</strong><br>
        O Portal PCED opera como repositório educacional e científico aberto. Todo conteúdo veiculado tem autorização prévia ou é de fonte governamental aberta (ANP/BDEP).<br>
        <span style="color:var(--color-primary-light);">Cláusula de Isenção:</span> O projeto não assume responsabilidade técnica por decisões de investimentos ou operacionais tomadas por terceiros. Cabe a cada operador e responsável técnico a emissão da respectiva ART/CREA.
      `;
    }

    // Resposta padrão inteligente
    return `
      Olá! Sou o Assistente Técnico do <strong>PCED (Bacia do Recôncavo)</strong>.<br>
      Posso ajudá-lo com:<br>
      • Especificações operacionais de <strong>Quiambina (BM)</strong> e <strong>Fazenda Mamoeiro (Gás)</strong>;<br>
      • Dados de produção pública do <strong>BI da ANP</strong> dos campos maduros;<br>
      • Ritos regulatórios da ANP (OPC, Plano de Desenvolvimento, Licenciamento INEMA);<br>
      • Triagem e screening de <strong>CCUS, Hidrogênio e Transição Energética</strong>.<br>
      <br><em>O que você gostaria de explorar em detalhes?</em>
    `;
  }
}
