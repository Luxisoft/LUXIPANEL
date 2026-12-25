// Backups page — what each dialog backs up: scope, databases and folders.
import { api, resolveTargetScope } from "/scripts/extracted/lib/api-client.js?v=20260927b";
import { escapeHtml } from "/scripts/extracted/lib/escape.js";
import { fmt, t } from "./dom";
import { openPathBrowser } from "./path-browser";
import type { DbSelection, SourcesController } from "./types";

interface BackupDatabaseGroup {
  type: DbSelection["engine"];
  label: string;
  installed: boolean;
  running: boolean;
  databases: string[];
  error: boolean;
}

const idOf = (database: DbSelection) => `${database.engine}:${database.name}`;
const NOTE = "px-2 py-1 text-xs text-muted-foreground";

// ── Source selector factory (one per dialog, namespaced by `prefix`) ────────
const sourceControllers = new Map<string, SourcesController>();
function setupBackupSources(prefix: string): void {
  const root = document.querySelector<HTMLElement>(`[data-sources="${prefix}"]`);
  if (!root) return;

  let folders: string[] = [];
  let selected = new Map<string, DbSelection>();
  // `null` until this server answers: only then can a database be called missing.
  let groups: BackupDatabaseGroup[] | null = null;
  let loadError = "";
  let request = 0;

  const $ = <T extends HTMLElement = HTMLElement>(suffix: string) =>
    document.getElementById(`${prefix}-${suffix}`) as T | null;
  const checkedValue = (name: string) => root.querySelector<HTMLInputElement>(`input[name="${prefix}-${name}"]:checked`)?.value;
  const check = (name: string, value: string) => {
    const radio = root.querySelector<HTMLInputElement>(`input[name="${prefix}-${name}"][value="${value}"]`);
    if (radio) radio.checked = true;
  };

  const dbToggle = $<HTMLInputElement>("db");
  const dbList = $("db-list");
  const dbSearch = $<HTMLInputElement>("db-search");
  const foldersEl = $("folders");
  const noFoldersText = foldersEl?.dataset.noFolders ?? "";

  const isFull = () => checkedValue("scope") === "full";
  const isPicking = () => !isFull() && !!dbToggle?.checked && checkedValue("db-mode") === "pick";
  /** Selected databases that a reachable engine no longer has. */
  const missing = () => [...selected.values()].filter((database) => {
    const group = groups?.find((item) => item.type === database.engine);
    return !!group?.installed && group.running && !group.error && !group.databases.includes(database.name);
  });

  function showDbError(message = "") {
    const box = $("db-error");
    if (!box) return;
    box.textContent = message;
    box.classList.toggle("hidden", !message);
  }

  function renderCount() {
    const count = $("db-count");
    if (count) count.textContent = fmt(t("backupSources.dbCount", "Seleccionadas: {n}"), { n: selected.size });
  }

  function renderDatabases() {
    renderCount();
    if (!dbList) return;
    const retry = `<button type="button" data-db-retry class="rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-accent">${t("backupSources.dbRetry", "Reintentar")}</button>`;
    const query = dbSearch?.value.trim().toLowerCase() ?? "";
    const row = (database: DbSelection, available: boolean) => `<label class="flex min-w-0 cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent/50">
        <input type="checkbox" class="h-4 w-4 shrink-0 rounded border-input text-primary" data-db-engine="${database.engine}" data-db-name="${escapeHtml(database.name)}" ${selected.has(idOf(database)) ? "checked" : ""} />
        <span class="min-w-0 break-words">${escapeHtml(database.name)}</span>
        ${available ? "" : `<span class="ml-auto shrink-0 text-xs text-amber-600 dark:text-amber-400">${t("backupSources.dbUnavailable", "no disponible")}</span>`}
      </label>`;
    const heading = (label: string) => `<p class="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">${escapeHtml(label)}</p>`;
    const chosen = [...selected.values()];
    if (loadError) {
      dbList.innerHTML = `<p class="px-2 py-1 text-xs text-destructive">${escapeHtml(loadError)}</p><div class="px-2 pb-1">${retry}</div>${chosen.map((database) => row(database, true)).join("")}`;
      return;
    }
    if (!groups) {
      dbList.innerHTML = `<p class="${NOTE}">${t("labels.loading", "Cargando…")}</p>`;
      return;
    }
    let failed = false;
    const sections = groups.flatMap((group) => {
      const reachable = group.installed && group.running && !group.error;
      failed ||= group.error;
      const kept = chosen.filter((database) => database.engine === group.type && !group.databases.includes(database.name));
      if (!(group.installed && group.running) && !kept.length) return [];
      const names = [...kept.map((database) => row(database, false)),
        ...group.databases.filter((name) => name.toLowerCase().includes(query)).map((name) => row({ engine: group.type, name }, true))];
      const note = group.error ? `<p class="px-2 py-1 text-xs text-destructive">${t("errors.listDbFailed", "No se pudieron listar las bases de datos.")}</p>`
        : names.length || !reachable ? "" : `<p class="${NOTE}">${group.databases.length ? t("pathBrowserDialog.noMatches", "Sin coincidencias") : t("empty.noDatabases", "(sin bases de datos)")}</p>`;
      return [`<div class="space-y-0.5">${heading(group.label)}${note}${names.join("")}</div>`];
    });
    const empty = `<p class="${NOTE}">${t("empty.noDbEngines", "No se detectaron motores de BD activos.")}</p>`;
    dbList.innerHTML = (sections.join("") || empty) + (failed || !sections.length ? `<div class="px-2 pb-1">${retry}</div>` : "");
  }

  async function loadDatabases() {
    const current = ++request, scope = resolveTargetScope();
    loadError = "";
    if (!groups) renderDatabases();
    dbList?.setAttribute("aria-busy", "true");
    const result = await api.get<BackupDatabaseGroup[]>("/api/backups/databases");
    if (current !== request) return;
    dbList?.removeAttribute("aria-busy");
    // Another server's databases are not an answer for this one.
    if (scope !== resolveTargetScope()) { groups = null; void loadDatabases(); return; }
    if (result.ok && Array.isArray(result.data)) {
      groups = result.data.map((group) => ({ ...group, databases: Array.isArray(group.databases) ? group.databases.filter((name) => typeof name === "string" && !!name) : [] }));
    } else {
      groups = null;
      loadError = result.error ?? t("errors.listDbFailed", "No se pudieron listar las bases de datos.");
    }
    renderDatabases();
  }

  function sync() {
    $("custom")?.classList.toggle("hidden", isFull());
    const off = !dbToggle?.checked;
    $("db-detail")?.classList.toggle("opacity-40", off);
    $("db-detail")?.toggleAttribute("inert", off);
    $("db-pick")?.classList.toggle("hidden", checkedValue("db-mode") !== "pick");
    showDbError();
  }
  const syncAndLoad = () => { sync(); if (isPicking()) void loadDatabases(); };

  function renderFolderChips() {
    if (!foldersEl) return;
    if (folders.length === 0) { foldersEl.textContent = noFoldersText; return; }
    foldersEl.innerHTML = folders.map((path, i) =>
      `<span class="inline-flex max-w-full items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-mono">
          <i class="ti ti-folder shrink-0 text-[11px] text-amber-500"></i><span class="min-w-0 truncate" title="${escapeHtml(path)}">${escapeHtml(path)}</span>
          <button type="button" data-rm-folder="${i}" class="shrink-0 hover:text-destructive"><i class="ti ti-x text-[11px]"></i></button>
        </span>`).join("");
  }

  // Wire events
  root.querySelectorAll<HTMLInputElement>(`input[name="${prefix}-scope"], input[name="${prefix}-db-mode"]`).forEach((radio) =>
    radio.addEventListener("change", syncAndLoad));
  dbToggle?.addEventListener("change", syncAndLoad);
  dbSearch?.addEventListener("input", renderDatabases);
  // Enter filters; it must not start the backup.
  dbSearch?.addEventListener("keydown", (event) => { if (event.key === "Enter") event.preventDefault(); });
  dbList?.addEventListener("change", (event) => {
    const box = event.target as HTMLInputElement;
    if (!box.dataset.dbName) return;
    const database = { engine: box.dataset.dbEngine as DbSelection["engine"], name: box.dataset.dbName };
    if (box.checked) selected.set(idOf(database), database); else selected.delete(idOf(database));
    renderCount();
    showDbError();
  });
  dbList?.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("[data-db-retry]")) void loadDatabases();
  });
  $("add-folder")?.addEventListener("click", () => openPathBrowser("source", controller, folders[folders.length - 1]));
  foldersEl?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-rm-folder]");
    if (!button) return;
    folders.splice(Number(button.dataset.rmFolder), 1);
    renderFolderChips();
  });

  const controller: SourcesController = {
    addFolder(path) {
      const clean = (path || "").trim();
      if (clean && !folders.includes(clean)) { folders.push(clean); renderFolderChips(); }
    },
    folders: () => folders,
    refresh: () => { if (isPicking()) void loadDatabases(); },
    validate() {
      if (!isPicking()) return true;
      // An empty selection would reach the server as "every database".
      const message = !selected.size ? t("backupSources.dbRequired", "Marca al menos una base de datos.")
        : missing().length ? t("backupSources.dbMissing", "Una base de datos seleccionada ya no está disponible. Revisa la selección.") : "";
      showDbError(message);
      if (message) $("db-pick")?.scrollIntoView?.({ block: "nearest" });
      return !message;
    },
    hydrate(value) {
      check("scope", value.fullServer ? "full" : "custom");
      if (dbToggle) dbToggle.checked = Boolean(value.includeDatabases);
      const mail = $<HTMLInputElement>("mail"), panel = $<HTMLInputElement>("panel");
      if (mail) mail.checked = Boolean(value.includeMail);
      if (panel) panel.checked = Boolean(value.includePanelConfig);
      folders = Array.isArray(value.includePaths) ? [...value.includePaths] : [];
      selected = new Map((value.databaseSelections ?? []).map((database) => [idOf(database), database]));
      check("db-mode", selected.size > 0 ? "pick" : "all");
      if (dbSearch) dbSearch.value = "";
      renderDatabases();
      renderFolderChips();
      syncAndLoad();
    },
    collect() {
      if (isFull()) return { fullServer: true };
      return {
        includeDatabases: !!dbToggle?.checked,
        databaseSelections: isPicking() ? [...selected.values()] : [],
        includeMail: !!$<HTMLInputElement>("mail")?.checked,
        includePanelConfig: !!$<HTMLInputElement>("panel")?.checked,
        includePaths: folders.slice(),
      };
    },
    reset() {
      // Databases and folders belong to the server that listed them.
      request++; groups = null; loadError = ""; selected = new Map(); folders = [];
      renderDatabases();
      renderFolderChips();
      controller.refresh();
    },
  };

  sync();
  renderDatabases();
  renderFolderChips();
  sourceControllers.set(prefix, controller);
}

export function hydrateSources(prefix: string, value: Parameters<SourcesController["hydrate"]>[0]) {
  sourceControllers.get(prefix)?.hydrate(value);
}
export const refreshSources = (prefix: string) => sourceControllers.get(prefix)?.refresh();
export const validateSources = (prefix: string) => sourceControllers.get(prefix)?.validate() ?? true;
export const collectSources = (prefix: string): Record<string, unknown> => sourceControllers.get(prefix)?.collect() ?? {};
/** Called when the panel moves to another server. */
export const resetSources = () => sourceControllers.forEach((controller) => controller.reset());

export function bindSourcesControls() {
  sourceControllers.clear();
  setupBackupSources("bk");
  setupBackupSources("sch");
}
