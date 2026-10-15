/**
 * Página da Plataforma PCED (pced.html)
 */

import { fetchPcedData, showLoadError } from "../api.js";
import {
  renderCollaborationDemands,
  renderRegulatoryMilestones,
  renderThematicModules,
} from "../app.js";
import { PCEDAIAssistant } from "../ai_assistant.js";
import { ReconcavoGISMap } from "../map.js";
import { PCEDModalManager } from "../modal.js";
import { initHeaderNav, initScrollSpy } from "../nav.js";
import { initThemeToggle } from "../theme.js";
import { GeologicalScreeningSimulator } from "../screening.js";

initThemeToggle();
// Abas lado a lado; hambúrguer só no celular
initHeaderNav({ mobileQuery: "(max-width: 768px)" });
initScrollSpy();

// Modais e assistente funcionam mesmo antes (ou sem) os dados da API
const modals = new PCEDModalManager();
window.pcedModals = modals;
window.pcedAiChat = new PCEDAIAssistant();

try {
  const data = await fetchPcedData();
  modals.legalInstrument = data.legalInstrument;

  renderThematicModules(data);
  renderRegulatoryMilestones(data);
  renderCollaborationDemands(data);

  window.pcedGisMap = new ReconcavoGISMap(data.fields);
  window.pcedScreeningInstance = new GeologicalScreeningSimulator(data);
} catch (err) {
  showLoadError(err);
}
