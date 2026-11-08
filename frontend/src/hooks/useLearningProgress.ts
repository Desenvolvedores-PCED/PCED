"use client";

/**
 * Progresso de aprendizagem da pessoa cadastrada (ligado ao LearningProgressStore).
 * No servidor e na hidratação é sempre vazio; logo depois, o valor real.
 */

import { useCallback, useSyncExternalStore } from "react";

import {
  EMPTY_PROGRESS as EMPTY,
  type LearningProgress,
  learningProgressStore,
} from "@/services/LearningProgressStore";
const subscribe = (onChange: () => void) => learningProgressStore().subscribe(onChange);

export function useLearningProgress(userName: string | null): LearningProgress {
  const snapshot = useCallback(() => (userName ? learningProgressStore().get(userName) : EMPTY), [userName]);
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
