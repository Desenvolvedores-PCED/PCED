/**
 * Página institucional do Grupo de Pesquisa (index.html)
 */

import { fetchPcedData, showLoadError } from "../api.js";
import { renderResearchTeam, renderSponsors } from "../app.js";
import { initHeaderNav } from "../nav.js";

initHeaderNav();

try {
  const data = await fetchPcedData();
  renderResearchTeam(data);
  renderSponsors(data);
} catch (err) {
  showLoadError(err);
}
