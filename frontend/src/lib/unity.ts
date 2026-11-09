/**
 * Campos simulados publicados no Unity Play, embutidos nos portais RV.
 *
 * Cada campo tem o seu jogo. O endereço de embed do Unity Play redireciona para
 * play-prod.struckd.com, que serve o jogo; as duas origens precisam estar em frame-src.
 */

import type { AssetId } from "@/domain/simulator/assets";

const frameUrl = (gameId: string) => `https://play.unity.com/api/v1/games/game/${gameId}/build/latest/frame`;

export const UNITY_GAME_URLS: Readonly<Record<AssetId, string>> = Object.freeze({
  // Bombeio Mecânico — https://play.unity.com/en/games/25118827-ebd9-4f85-a701-2615ad9b2d48/buildweb
  quiambina: frameUrl("25118827-ebd9-4f85-a701-2615ad9b2d48"),
  // Estação de Gás — https://play.unity.com/en/games/84557ca0-28a0-4003-8cc1-89d971a633c8/buildweb
  mamoeiro: frameUrl("84557ca0-28a0-4003-8cc1-89d971a633c8"),
});

export const UNITY_FRAME_ORIGINS = ["https://play.unity.com", "https://play-prod.struckd.com"];
