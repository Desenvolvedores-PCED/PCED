/**
 * Cliente da API do back-end Django.
 *
 * Em desenvolvimento o Vite faz proxy de /api para o Django. Se o front-end
 * for publicado em outra origem, defina VITE_API_URL (ex.: https://api.exemplo.com).
 */

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/api${path}`, {
    headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) },
    ...options,
  });

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(firstErrorMessage(body) || `Erro ${response.status} ao acessar a API.`);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}

function firstErrorMessage(body) {
  const errors = body && body.errors;
  if (!errors) return null;
  const first = Object.values(errors).flat()[0];
  return typeof first === "string" ? first : first && first.message;
}

/** Todo o conteúdo do site (equipe, campos, módulos, regulação, screening, termo jurídico). */
export function fetchPcedData() {
  return request("/pced-data/");
}

/** Cadastro de acesso aos ambientes em RV. */
export function registerRvAccess({ nome, email, instituicao, perfil, origem }) {
  return request("/rv-access/", {
    method: "POST",
    body: JSON.stringify({ nome, email, instituicao, perfil, origem }),
  });
}

/** Registra manifestação de interesse em uma demanda de colaboração. */
export function expressInterest(demandId) {
  return request(`/demands/${encodeURIComponent(demandId)}/interest/`, { method: "POST" });
}

/** Configuração do assistente de IA (se está ativo e a chave pública do CAPTCHA). */
export function fetchAssistantConfig() {
  return request("/assistente/config/");
}

/**
 * Envia uma pergunta ao assistente e repassa a resposta em streaming.
 * `onEvent` recebe cada evento: sources, delta, done, degraded, refusal ou error.
 */
export async function askAssistant({ pergunta, historico, captcha }, onEvent, signal) {
  const response = await fetch(`${API_URL}/api/assistente/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ pergunta, historico, captcha }),
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = new Error((body && body.error) || `Erro ${response.status} ao falar com o assistente.`);
    error.status = response.status;
    throw error;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const data = raw.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trim()).join("");
      if (data) onEvent(JSON.parse(data));
    }
  }
}

/** Aviso fixo exibido quando o conteúdo não pôde ser carregado do servidor. */
export function showLoadError(err) {
  console.error("Falha ao carregar dados da API:", err);
  const notice = document.createElement("div");
  notice.className = "api-error-notice";
  notice.setAttribute("role", "alert");
  notice.textContent = "Não foi possível carregar os dados do servidor. Verifique se o back-end está em execução e recarregue a página.";
  document.body.appendChild(notice);
}
