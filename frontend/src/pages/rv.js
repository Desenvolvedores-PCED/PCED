/**
 * Página do Simulador RV (rv.html).
 *
 * Só cria e conecta os componentes. O parâmetro ?campo= da URL (ex.:
 * rv.html?campo=mamoeiro) escolhe o ativo exibido ao abrir.
 */

import { AuthModal } from "../components/modals/AuthModal.js";
import { RegistrationService } from "../services/RegistrationService.js";
import { DigitalTwinSimulator } from "../simulator/DigitalTwinSimulator.js";
import { setupPage } from "./common.js";

// Sem mobileQuery: o cabeçalho recolhe sempre que as ações não couberem
const { router } = setupPage();

const simulator = new DigitalTwinSimulator().mount();
new AuthModal(document.getElementById("authModalOverlay"), router, new RegistrationService()).mount();

const campo = new URLSearchParams(window.location.search).get("campo");
if (campo) simulator.loadAsset(campo);
