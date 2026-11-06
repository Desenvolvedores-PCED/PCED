/**
 * Campo simulado publicado no Unity Play, embutido nos portais RV.
 *
 * O endereço do Unity Play redireciona para play-prod.struckd.com, que serve o jogo; as
 * duas origens precisam estar em frame-src.
 */

export const UNITY_GAME_URL =
  "https://play.unity.com/api/v1/games/game/8f1c639a-ae51-4b29-96eb-a56da572faad/build/latest/frame";

export const UNITY_FRAME_ORIGINS = ["https://play.unity.com", "https://play-prod.struckd.com"];
