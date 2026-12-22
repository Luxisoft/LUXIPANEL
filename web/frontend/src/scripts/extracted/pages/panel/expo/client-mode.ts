// Expo page — which phone app opens a live QR (Expo Go or the development build).
import type { DevClientKind } from "./state";
import { t } from "./dom";

/** Expo Go opens `exp://…` or `exps://…`; a development build opens `exp+<scheme>://…`. */
export function clientOfUrl(url: string): DevClientKind {
  return /^exps?:\/\//.test(url) ? "expoGo" : "devClient";
}

export function clientLabel(client: DevClientKind): string {
  return client === "expoGo" ? t("devClient.modeExpoGo", "Expo Go") : t("devClient.modeDevClient", "App de desarrollo");
}
