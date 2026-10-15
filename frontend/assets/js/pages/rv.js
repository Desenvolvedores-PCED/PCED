/**
 * Página do Simulador RV 3D (rv.html)
 */

import { PCEDModalManager } from "../modal.js";
import { initHeaderNav } from "../nav.js";
import { initThemeToggle } from "../theme.js";
import { PCEDDigitalTwinSimulation } from "../simulation3d.js";

initThemeToggle();
initHeaderNav();

window.pcedSimInstance = new PCEDDigitalTwinSimulation();
window.pcedModals = new PCEDModalManager();

// Verifica se a URL tem parâmetro de campo (?campo=mamoeiro)
const campoParam = new URLSearchParams(window.location.search).get("campo");
if (campoParam) {
  window.pcedSimInstance.loadFieldAsset(campoParam);
}
