/**
 * Registro das atividades práticas feitas nas ferramentas (simulador, screening, agente).
 *
 * Só registra quando há uma pessoa cadastrada na sessão; para visitantes não faz nada.
 * Chamado apenas no navegador, a partir de ações da própria pessoa.
 */

import { type ActivityType, learningProgressStore } from "./LearningProgressStore";
import { sessionUserStore, userKey } from "./SessionUserStore";

export function trackActivity(type: ActivityType): void {
  const user = sessionUserStore().current;
  if (user) learningProgressStore().recordActivity(userKey(user), type);
}
