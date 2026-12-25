// Settings page script — entry point. Splits the former 3227-line monolith into
// cohesive submodules; importing them registers their bindings as a side effect.
// This entry keeps only init() + the 4s fetch cooldown + the astro lifecycle hooks.
// Settings has NO DataTable (no handshake) and NO write-behind.
import type { TabId } from "./state";
import { loadI18n } from "./dom";
import { setSmtpVisibility, activateTab, updateSettingsTabCounts, SETTINGS_TAB_SESSION_KEY } from "./tabs";
import { bindEvents } from "./bindings";
import { expandLinkedCard, initCollapsibles } from "./collapsibles";
import { loadSettings, loadBackupSection } from "./settings-io";
import { SCRIPT_INIT_COOLDOWN_MS as INIT_COOLDOWN_MS } from "/scripts/extracted/lib/script-init.js";

// Cooldown SOLO para fetches. Las bindings/UI deben re-correr siempre
// que el DOM esté fresco (post-swap SPA), si no quedan tabs muertos en
// re-entradas rápidas dentro del cooldown.
export let initLastAt = 0;

/** Tab named by a link from another module, or null when the link names none. */
function linkedTab(): TabId | null {
  const hash = window.location.hash;
  // /panel/settings#cred-<módulo> ó #credentials; credentials-script1.ts se
  // encarga del scroll/resaltado de la tarjeta concreta.
  if (hash.startsWith("#cred")) return "credentials";
  if (hash === "#security" || hash === "#seguridad") return "security";
  // Selector de servidor del sidebar.
  if (hash === "#servers" || hash === "#servidores") return "servers";
  return null;
}
export function init() {
  if (!document.getElementById("settings-content") && !document.getElementById("settings-skeleton")) return;

  loadI18n();

  // Siempre re-ejecutar UI + bindings (el DOM puede ser nuevo tras
  // swap). bindEvents usa AbortController internamente para no doblar.
  setSmtpVisibility(false);
  const savedTab = linkedTab() ?? (sessionStorage.getItem(SETTINGS_TAB_SESSION_KEY) as TabId | null) ?? "general";
  activateTab(savedTab);
  updateSettingsTabCounts();
  bindEvents();
  initCollapsibles();

  // Throttle SOLO los fetches.
  if (Date.now() - initLastAt < INIT_COOLDOWN_MS) return;
  initLastAt = Date.now();
  void loadSettings();
  void loadBackupSection();
}

document.addEventListener("astro:page-load", init);
// Settings stays mounted, so a later link only changes its address.
document.addEventListener("lxp:module:visibility", () => {
  const tab = document.hidden ? null : linkedTab();
  if (!tab) return;
  activateTab(tab);
  expandLinkedCard();
});
document.addEventListener("astro:after-swap", init);
init();
