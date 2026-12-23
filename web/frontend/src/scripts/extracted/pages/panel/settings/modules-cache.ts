/**
 * modules-cache.ts — drives the Ajustes → Módulos tab.
 *
 * Fetches the per-target cache-engine schedule + cost panel from
 * /api/admin/cache-modules and lets the operator toggle entries on/off and
 * adjust their interval. Persisting goes through PUT
 * /api/admin/cache-modules/:module/:collection; the dispatcher on the
 * customer server reads the updated schedule.json on its next 60s tick.
 */

import { patchMarkup } from "/scripts/extracted/lib/keyed-list.js";
import { api } from "/scripts/extracted/lib/api-client.js?v=20260506a";
import { SCRIPT_INIT_COOLDOWN_MS } from "/scripts/extracted/lib/script-init.js";
import { escapeHtml } from "/scripts/extracted/lib/escape.js";
import { createPageI18n } from "/scripts/extracted/lib/page-i18n.js";

// ── i18n ────────────────────────────────────────────────────────────────────
const { loadI18n, t } = createPageI18n("settings-i18n");
// NOTE: this page keeps its own `fmt` (missing key → "" instead of the shared
// helper's "keep {key}") — every call site here supplies all keys, so output is
// unchanged, but the semantics differ from the shared trio's `fmt`.
function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

interface RowDTO {
  module: string;
  collection: string;
  source: "sidecar-mirror" | "system-collector";
  collector?: string;
  defaultIntervalSeconds: number;
  enabled: boolean;
  intervalSeconds: number;
  lastCollectedAt: number | null;
  engineStat: {
    bytes?: number;
    durationMs?: number;
    wallMs?: number;
    count?: number;
    version?: string;
  } | null;
  panelMetrics: {
    hitRatio: number;
    avgDurationMs: number;
    counts: Record<string, number>;
    lastOutcome: string | null;
    observed: number;
  };
}

const MIN_S = 30;
const MAX_S = 86_400;
const ENDPOINT = "/api/admin/cache-modules";

function $<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function fmtAgo(unixSec: number | null): string {
  if (!unixSec) return "—";
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - unixSec));
  if (diff < 60) return fmt(t("modulesCache.agoSeconds", "hace {n}s"), { n: diff });
  if (diff < 3600) return fmt(t("modulesCache.agoMinutes", "hace {n}m"), { n: Math.floor(diff / 60) });
  if (diff < 86400) return fmt(t("modulesCache.agoHours", "hace {n}h"), { n: Math.floor(diff / 3600) });
  return fmt(t("modulesCache.agoDays", "hace {n}d"), { n: Math.floor(diff / 86400) });
}

function fmtBytes(n: number | undefined): string {
  if (!n || n <= 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function fmtDuration(ms: number | undefined): string {
  if (!ms || ms <= 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function fmtHitRatio(ratio: number, observed: number): string {
  if (observed <= 0) return "—";
  return `${(ratio * 100).toFixed(0)}%`;
}

// ── Lista: un desplegable por módulo y una fila por colección ─────────────────
let rows: RowDTO[] = [];

const keyOf = (row: RowDTO) => `${row.module}/${row.collection}`;

function groupMarkup(module: string, items: RowDTO[]): string {
  const active = items.filter((r) => r.enabled).length;
  const total = items.length === 1 ? t("modulesCache.collectionSingular", "colección") : t("modulesCache.collectionPlural", "colecciones");
  const on = active === 1 ? t("modulesCache.activeSingular", "activa") : t("modulesCache.activePlural", "activas");
  return `<details data-key="group:${escapeHtml(module)}" data-cache-module="${escapeHtml(module)}" data-patch-children class="group overflow-hidden rounded-(--radius) border border-border bg-card">
    <summary data-key="summary" class="flex cursor-pointer select-none list-none items-center gap-3 p-3 transition-colors hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
      <span class="min-w-0 flex-1">
        <span class="block break-words text-sm font-semibold capitalize">${escapeHtml(module)}</span>
        <span class="mt-0.5 block text-xs text-muted-foreground">${items.length} ${escapeHtml(total)} · ${active} ${escapeHtml(on)}</span>
      </span>
      <i class="ti ti-chevron-down shrink-0 text-base text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true"></i>
    </summary>${items.map(rowMarkup).join("")}
  </details>`;
}

// Los módulos abiertos se recuerdan mientras dura la sesión del navegador.
const OPEN_KEY = "lxp:settings:cache-modules-open";

function openModules(): Set<string> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  } catch {
    return new Set();
  }
}

function wireModule(el: HTMLDetailsElement) {
  const module = el.dataset.cacheModule!;
  el.open = openModules().has(module);
  el.addEventListener("toggle", () => {
    const open = openModules();
    if (el.open) open.add(module);
    else open.delete(module);
    try { sessionStorage.setItem(OPEN_KEY, JSON.stringify([...open])); } catch { /* storage blocked: not remembered */ }
  });
}

function rowMarkup(row: RowDTO): string {
  // El estado deriva del módulo padre (/panel/modules): aquí solo se informa.
  const [title, label, tone] = row.enabled
    ? [t("modulesCache.enabledTitle", "Recolección programada vía dispatcher del servidor cliente"), t("modulesCache.badgeEnabled", "Activa"), "bg-emerald-500"]
    : [t("modulesCache.disabledTitle", "Módulo padre desactivado en /panel/modules — la recolección queda pausada"), t("modulesCache.badgeDisabled", "Inactiva"), "bg-muted-foreground/50"];
  const interval = t("modules.tableHeaders.interval", "Intervalo (s)");
  const facts = [
    [t("modules.tableHeaders.lastRefresh", "Último refresco"), fmtAgo(row.lastCollectedAt)],
    [t("modules.tableHeaders.duration", "Duración"), fmtDuration(row.engineStat?.wallMs ?? row.engineStat?.durationMs)],
    [t("modules.tableHeaders.size", "Tamaño"), fmtBytes(row.engineStat?.bytes)],
    [t("modules.tableHeaders.hitRatio", "Tasa de aciertos"), fmtHitRatio(row.panelMetrics.hitRatio, row.panelMetrics.observed)],
  ].map(([name, value]) => `<span class="whitespace-nowrap">${escapeHtml(name!)}: <span class="text-foreground/80">${escapeHtml(value!)}</span></span>`).join("");
  return `<div data-key="${escapeHtml(keyOf(row))}" data-cache-row class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border p-3">
    <div class="min-w-0 flex-[1_1_16rem]">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span class="min-w-0 break-words text-sm font-medium">${escapeHtml(row.collection)}</span>
        <span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground" title="${escapeHtml(title!)}"><span class="size-1.5 rounded-full ${tone}" aria-hidden="true"></span>${escapeHtml(label!)}</span>
        <span class="text-xs text-muted-foreground">${escapeHtml(row.source === "system-collector" ? row.collector ?? "collector" : "sidecar")}</span>
      </div>
      <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">${facts}</div>
    </div>
    <div class="flex items-center gap-2">
      <label class="flex items-center gap-2 text-xs text-muted-foreground">${escapeHtml(interval)}
        <input type="number" class="interval-input h-9 w-24 rounded-md border border-input bg-background px-2 text-right text-sm text-foreground" title="default ${row.defaultIntervalSeconds}s"
          min="${MIN_S}" max="${MAX_S}" step="30" value="${row.intervalSeconds}"></label>
      <button type="button" hidden class="save-row inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">${saveLabel()}</button>
    </div>
  </div>`;
}

const saveLabel = () => `<i class="ti ti-device-floppy text-sm" aria-hidden="true"></i>${escapeHtml(t("modulesCache.buttonSave", "Guardar"))}`;

function setStatus(message: string, kind: "info" | "error" | "ok" = "info") {
  const el = $<HTMLDivElement>("cache-modules-status");
  if (!el) return;
  el.textContent = message;
  el.className = `empty:hidden text-xs ${
    kind === "error" ? "text-red-500" :
    kind === "ok"    ? "text-emerald-500" :
                        "text-muted-foreground"
  }`;
}

function wireRow(el: HTMLElement, row: RowDTO) {
  const input = el.querySelector<HTMLInputElement>(".interval-input");
  const save = el.querySelector<HTMLButtonElement>(".save-row");
  if (!input || !save) return;
  // «Guardar» solo existe mientras el intervalo difiere del guardado.
  const sync = () => { save.hidden = input.value === input.defaultValue; };
  input.addEventListener("input", sync);

  save.addEventListener("click", async () => {
    const interval = Math.max(MIN_S, Math.min(MAX_S, Math.round(Number(input.value) || 0)));
    input.value = String(interval);
    save.disabled = true;
    save.innerHTML = `<i class="ti ti-loader-2 animate-spin text-sm" aria-hidden="true"></i>${escapeHtml(t("modulesCache.saving", "Guardando…"))}`;
    const names = { module: row.module, collection: row.collection };
    try {
      const res = await api.put<RowDTO>(
        `${ENDPOINT}/${encodeURIComponent(row.module)}/${encodeURIComponent(row.collection)}`,
        { intervalSeconds: interval },
      );
      if (!res || !res.ok || !res.data) throw new Error(res?.error || "save failed");
      const saved = res.data;
      rows = rows.map((item) => keyOf(item) === keyOf(saved) ? saved : item);
      render();
      setStatus(fmt(t("modulesCache.savedStatus", "{module}/{collection} actualizado"), names), "ok");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(fmt(t("modulesCache.saveError", "Error guardando {module}/{collection}: {message}"), { ...names, message }), "error");
    } finally {
      // The node survives when the save failed or changed nothing.
      save.disabled = false;
      save.innerHTML = saveLabel();
      sync();
    }
  });
}

/** Patches in place: an interval being typed in another row is kept. */
function render(): void {
  const list = $<HTMLDivElement>("cache-modules-list");
  if (!list) return;
  const byModule = new Map<string, RowDTO[]>();
  for (const row of rows) byModule.set(row.module, [...(byModule.get(row.module) ?? []), row]);
  const html = [...byModule].map(([module, items]) => groupMarkup(module, items)).join("");
  const byKey = new Map(rows.map((row) => [keyOf(row), row]));
  for (const el of patchMarkup(list, html) as HTMLElement[]) {
    if (el.matches("[data-cache-module]")) wireModule(el as HTMLDetailsElement);
    const row = byKey.get(el.dataset.key ?? "");
    if (row) wireRow(el, row);
  }
}

function showSkeletonRows() {
  const list = $<HTMLDivElement>("cache-modules-list");
  if (list) list.innerHTML = '<div class="rounded-xl border border-border p-3"><div class="h-4 w-40 animate-pulse rounded bg-muted"></div><div class="mt-2 h-3 w-64 max-w-full animate-pulse rounded bg-muted"></div></div>'.repeat(6);
}

let loadInFlight: Promise<void> | null = null;

async function loadModules() {
  // Coalesce concurrent calls — if a fetch is already in flight, return
  // the same promise instead of starting another. Esto blinda contra
  // múltiples triggers (page-load + custom event + click) que dispararon
  // 2 GET al mismo endpoint en SPA-nav.
  if (loadInFlight) return loadInFlight;
  loadInFlight = (async () => {
    loadI18n();
    const list = $<HTMLDivElement>("cache-modules-list");
    if (!list) return;
    // Skeleton visual en vez de texto "Cargando…"; con datos, se quedan.
    if (!hasRealData()) showSkeletonRows();
    setStatus("");
    try {
      const res = await api.get<RowDTO[]>(ENDPOINT);
      if (!res || !res.ok || !Array.isArray(res.data)) throw new Error(res?.error || "no data");
      rows = [...res.data].sort((a, b) => a.module.localeCompare(b.module) || a.collection.localeCompare(b.collection));
      render();
    } catch (err) {
      if (!hasRealData()) list.innerHTML = "";
      const message = err instanceof Error ? err.message : String(err);
      setStatus(fmt(t("modulesCache.loadError", "Error: {message}"), { message }), "error");
    } finally {
      loadInFlight = null;
    }
  })();
  return loadInFlight;
}

// Cooldown evita refetch en clicks rápidos sobre el mismo tab. El
// emptiness-check de la lista asegura que un DOM fresco post-swap SPA
// (sin filas reales — el skeleton no cuenta como dato) sí se refetcha.
// `loadInFlight` blinda contra múltiples triggers concurrentes (antes
// había 2 GET / entrada: uno de `lxp:settings-tab:activated` con
// force=true + otro de astro:page-load encontrando el grid vacío).
let lastLoadedAt = 0;

function isModulesTabVisible(): boolean {
  const panel = $<HTMLDivElement>("panel-modules");
  return !!panel && !panel.classList.contains("hidden");
}

function hasRealData(): boolean {
  return !!$("cache-modules-list")?.querySelector("[data-cache-row]");
}

function maybeLoad(): void {
  if (!isModulesTabVisible()) return;
  if (loadInFlight) return; // ya está corriendo
  const hasData = hasRealData();
  if (hasData && Date.now() - lastLoadedAt < SCRIPT_INIT_COOLDOWN_MS) return;
  lastLoadedAt = Date.now();
  void loadModules();
}

// Tab activation (event delegation a document — sobrevive al swap SPA).
document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement | null;
  const btn = target?.closest<HTMLButtonElement>('.tab-btn[data-tab="modules"]');
  if (btn) setTimeout(maybeLoad, 0);
});

// Custom event de settings/index-script1.ts cuando activateTab() corre
// (incluye restauración de tab desde sessionStorage en F5/SPA-nav).
// MUST match settings/tabs.ts SETTINGS_TAB_EVENT (este entry es bundle:false y
// no puede importar el símbolo sibling; mantener el literal en lockstep).
window.addEventListener("lxp:settings-tab:activated", (event: Event) => {
  const ce = event as CustomEvent<{ tabId: string }>;
  if (ce.detail?.tabId === "modules") setTimeout(maybeLoad, 0);
});

// Auto-load al entrar a /panel/settings si el tab "modules" ya está activo
// (p.ej. restaurado desde sessionStorage). astro:page-load/after-swap
// disparan en cada entrada SPA + F5; el cooldown + inFlight + emptiness
// check garantizan exactamente 1 fetch por entrada.
document.addEventListener("astro:page-load", maybeLoad);
document.addEventListener("astro:after-swap", maybeLoad);
if (window.location.hash === "#modules") setTimeout(maybeLoad, 200);
maybeLoad();
