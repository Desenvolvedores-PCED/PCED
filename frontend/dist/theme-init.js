/**
 * Aplica o tema (claro ou escuro) antes de a página ser pintada.
 *
 * É um script clássico, externo e síncrono, carregado no <head> antes do CSS:
 * assim a página já nasce no tema certo, sem "piscar", e sem precisar de
 * script inline (o que permite uma Content-Security-Policy sem 'unsafe-inline').
 *
 * A chave "ced-theme" é a mesma usada pelo ThemeStore (src/services/ThemeStore.js).
 */
(function () {
  var theme;
  try {
    theme = localStorage.getItem("ced-theme");
  } catch (_e) {
    // Sem acesso ao armazenamento (ex.: navegação privada): usa o tema do sistema
  }
  if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  document.documentElement.dataset.theme = theme;
})();
