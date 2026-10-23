/**
 * Página da Plataforma PCED (pced.html).
 *
 * Só cria e conecta os componentes. Modais e assistente funcionam mesmo antes
 * (ou sem) os dados da API; mapa, módulos, regulação e screening aparecem
 * quando o conteúdo chega.
 */

import { FieldDrawer } from "../components/FieldDrawer.js";
import { MapExplorer } from "../components/MapExplorer.js";
import { ScrollSpy } from "../components/ScrollSpy.js";
import { AssistantChat } from "../components/assistant/AssistantChat.js";
import { AuthModal } from "../components/modals/AuthModal.js";
import { LegalModal } from "../components/modals/LegalModal.js";
import {
  CollaborationDemands,
  RegulatoryTimeline,
  ThematicModules,
} from "../components/platform/PlatformSections.js";
import { ScreeningModel } from "../components/screening/ScreeningModel.js";
import { ScreeningSimulator } from "../components/screening/ScreeningSimulator.js";
import { SvgBasinMap } from "../map/SvgBasinMap.js";
import { AssistantService } from "../services/AssistantService.js";
import { PcedDataService, showLoadError } from "../services/PcedDataService.js";
import { RegistrationService } from "../services/RegistrationService.js";
import { MOBILE_HEADER, setupPage } from "./common.js";

const { router } = setupPage(MOBILE_HEADER);
new ScrollSpy().mount();

const registration = new RegistrationService();
const legal = new LegalModal(document.getElementById("legalModalOverlay"), router).mount();
new AuthModal(document.getElementById("authModalOverlay"), router, registration).mount();

const chat = new AssistantChat(document.getElementById("aiChatDrawer"), {
  service: new AssistantService(),
  toggleButton: document.getElementById("aiAssistantToggle"),
}).mount();

const drawer = new FieldDrawer(document.getElementById("fieldDrawerOverlay"), {
  router,
  onAskAssistant: (field) =>
    chat.ask(`Explique os aspectos técnicos, histórico de produção e método de elevação do ${field.nome}.`),
}).mount();

router.on("roadmap-info", () =>
  alert("Novos módulos de elevação serão adicionados nos próximos ciclos do PCED."),
);

try {
  const data = await new PcedDataService().load();
  legal.setInstrument(data.legalInstrument);

  new ThematicModules(document.getElementById("thematicModulesAccordion")).mount().render(data);
  new RegulatoryTimeline(document.getElementById("regulatoryTimelineContainer")).mount().render(data);
  new CollaborationDemands(document.getElementById("demandsListContainer"), registration)
    .mount()
    .render(data);

  new MapExplorer(document.getElementById("mapa-bacia"), {
    fields: data.fields,
    map: new SvgBasinMap(document.getElementById("reconcavoMapSvg")),
    drawer,
  }).mount();

  new ScreeningSimulator(document.getElementById("screening"), {
    model: new ScreeningModel({
      technologies: data.screeningTechnologies,
      fields: data.fields,
      parameters: data.screeningParameters ?? [],
      references: data.screeningReferences ?? [],
    }),
  }).mount();
} catch (err) {
  showLoadError(err);
}
