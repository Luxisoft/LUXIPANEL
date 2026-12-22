// Expo page — which phone app opens a live QR (Expo Go or the development build).
import type { DevClientKind } from "./state";
import { t } from "./dom";

/** Expo Go opens `exp://…`; a development build opens `exp+<scheme>://…`. */
export function clientOfUrl(url: string): DevClientKind {
  return url.startsWith("exp://") ? "expoGo" : "devClient";
}

export function clientLabel(client: DevClientKind): string {
  return client === "expoGo" ? t("devClient.modeExpoGo", "Expo Go") : t("devClient.modeDevClient", "App de desarrollo");
}
