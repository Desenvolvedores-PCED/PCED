/**
 * Landing page do Campo Escola Digital (index.html)
 */

import { fetchPcedData, showLoadError } from "../api.js";
import { LoopCarousel } from "../carousel.js";
import {
  initHeaderScrollState,
  initReveal,
  initScrollSpy,
  renderLoadFailure,
  renderPartners,
  renderPublications,
  renderStats,
  renderTeam,
} from "../landing.js";
import { initHeaderNav } from "../nav.js";
import { initThemeToggle } from "../theme.js";

initThemeToggle();
// Abas lado a lado; hambúrguer só no celular
initHeaderNav({ mobileQuery: "(max-width: 768px)" });
initHeaderScrollState();
initScrollSpy();
initReveal();

const carouselRoot = document.querySelector(".hero-carousel");
if (carouselRoot) new LoopCarousel(carouselRoot, { interval: 6000 });

try {
  const data = await fetchPcedData();
  renderStats(data);
  renderTeam(data);
  renderPublications(data);
  renderPartners(data);
} catch (err) {
  renderLoadFailure();
  showLoadError(err);
}
