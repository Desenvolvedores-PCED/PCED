/**
 * Landing page do Campo Escola Digital (index.html).
 *
 * Só cria e conecta os componentes; a lógica de cada um fica em src/components.
 */

import { LoopCarousel } from "../components/LoopCarousel.js";
import { ScrollSpy } from "../components/ScrollSpy.js";
import { PartnersMarquee, PublicationsList, TeamGrid } from "../components/landing/ContentSections.js";
import { HeaderScrollState } from "../components/landing/HeaderScrollState.js";
import { RevealOnScroll } from "../components/landing/RevealOnScroll.js";
import { StatsCounter } from "../components/landing/StatsCounter.js";
import { PcedDataService, showLoadError } from "../services/PcedDataService.js";
import { MOBILE_HEADER, setupPage } from "./common.js";

setupPage(MOBILE_HEADER);
new HeaderScrollState(document.querySelector(".landing-header")).mount();
new ScrollSpy().mount();
const reveal = new RevealOnScroll().mount();
new LoopCarousel(document.querySelector(".hero-carousel"), { interval: 6000 }).mount();

const stats = new StatsCounter().mount();
const team = new TeamGrid(document.getElementById("researchTeamGrid"), reveal).mount();
const publications = new PublicationsList(document.getElementById("publicationsList"), reveal).mount();
const partners = new PartnersMarquee(document.getElementById("sponsorsRow")).mount();

try {
  const data = await new PcedDataService().load();
  stats.render(data);
  team.render(data);
  publications.render(data);
  partners.render(data);
} catch (err) {
  team.showFailure();
  publications.showFailure();
  showLoadError(err);
}
