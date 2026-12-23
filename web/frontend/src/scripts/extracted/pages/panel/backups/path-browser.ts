// Backups page — folder browser dialog (shared by the local destination setter
// and the per-dialog source folder selectors).
import { api, resolveTargetScope } from "/scripts/extracted/lib/api-client.js?v=20260927b";
import { escapeHtml } from "/scripts/extracted/lib/escape.js";
import { fmt, t } from "./dom";
import { selectBackupDir } from "./settings";
import type { SourcesController } from "./types";

interface Folder { name: string; path: string }

let current = "/";
let folders: Folder[] | null = null;
let failed = false;
let request = 0;
/** Folders to add, kept while moving between locations. */
let chosen = new Set<string>();
/** Selector that receives several folders; without it, one destination is chosen. */
let target: SourcesController | null = null;

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function parentPath(p: string): string {
  if (!p || p === "/") return "/";
  const trimmed = p.replace(/\/+$/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx <= 0 ? "/" : trimmed.slice(0, idx);
}

function renderFooter() {
  const count = byId("path-browser-count"), select = byId<HTMLButtonElement>("path-browser-select");
  if (count) count.textContent = chosen.size ? fmt(t("pathBrowserDialog.count", "Seleccionadas: {n}"), { n: chosen.size }) : "";
  if (!select) return;
  select.textContent = chosen.size ? fmt(t("pathBrowserDialog.add", "Añadir ({n})"), { n: chosen.size })
    : t("pathBrowserDialog.btnSelect", "Usar esta carpeta");
  // A folder that could not be read is not offered as the current one.
  select.disabled = !chosen.size && (!folders || failed);
}

function render() {
  const list = byId("path-browser-list"), path = byId("path-browser-current"), up = byId<HTMLButtonElement>("path-browser-up");
  if (path) { path.textContent = current; path.title = current; }
  if (up) up.disabled = current === "/";
  renderFooter();
  if (!list) return;
  const note = (text: string) => `<li class="m-auto px-4 py-8 text-center text-muted-foreground">${text}</li>`;
  if (!folders) { list.innerHTML = failed ? "" : note(t("labels.loading", "Cargando…")); return; }
  const query = byId<HTMLInputElement>("path-browser-search")?.value.trim().toLowerCase() ?? "";
  const shown = folders.filter((folder) => folder.name.toLowerCase().includes(query));
  if (!shown.length) {
    list.innerHTML = note(folders.length ? t("pathBrowserDialog.noMatches", "Sin coincidencias") : t("empty.noSubfolders", "(sin subcarpetas)"));
    return;
  }
  list.innerHTML = shown.map(({ name, path: folder }) => {
    const label = escapeHtml(name), value = escapeHtml(folder), added = !!target?.folders().includes(folder);
    const pick = !target ? "" : added ? `<span class="text-xs text-muted-foreground">${t("pathBrowserDialog.added", "Añadida")}</span>`
      : `<label class="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs">
          <input type="checkbox" data-path-pick="${value}" aria-label="${escapeHtml(t("pathBrowserDialog.choose", "Elegir"))} ${label}" ${chosen.has(folder) ? "checked" : ""} class="h-4 w-4 rounded border-border text-primary" />
          ${t("pathBrowserDialog.choose", "Elegir")}
        </label>`;
    return `<li class="flex shrink-0 items-center gap-3 border-b border-border/50 px-4 py-1.5 last:border-b-0">
        <button type="button" data-path-nav="${value}" class="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left hover:text-primary">
          <i class="ti ti-folder shrink-0 text-amber-500" aria-hidden="true"></i><span class="truncate">${label}</span>
        </button>
        ${pick}
        <button type="button" data-path-nav="${value}" aria-label="${escapeHtml(t("pathBrowserDialog.open", "Abrir"))} ${label}" class="shrink-0 rounded-lg border border-border px-2 py-1 text-xs hover:bg-accent">${t("pathBrowserDialog.open", "Abrir")}</button>
      </li>`;
  }).join("");
}

async function load(path: string) {
  const run = ++request, scope = resolveTargetScope();
  current = path || "/";
  folders = null;
  failed = false;
  const search = byId<HTMLInputElement>("path-browser-search"), error = byId("path-browser-error");
  if (search) search.value = "";
  error?.classList.add("hidden");
  render();
  const res = await api.get<any>(`/api/files/list?path=${encodeURIComponent(current)}`);
  // A slower answer must not replace the folder opened after it.
  if (run !== request || scope !== resolveTargetScope()) return;
  if (res.ok) {
    const data = (res.data as any)?.data ?? res.data ?? [];
    folders = (Array.isArray(data) ? data : []).filter((entry: any) => (entry.isDir || entry.type === "dir") && entry.name !== "." && entry.name !== "..");
  } else {
    failed = true;
    if (error) { error.textContent = res.error ?? t("errors.listPathFailed", "No se pudo listar esta ruta."); error.classList.remove("hidden"); }
  }
  render();
}

/** Open the folder browser. mode "dest" sets the local backup dir; mode
 *  "source" adds folders to a source selector. */
export function openPathBrowser(mode: "dest" | "source", controller?: SourcesController, seedFrom?: string) {
  const dialog = byId<HTMLDialogElement>("dialog-path-browser");
  if (!dialog) return;
  target = mode === "source" ? controller ?? null : null;
  chosen = new Set();
  const title = byId("path-browser-title");
  if (title) title.textContent = target ? t("backupSources.addFolder", "Añadir carpeta") : t("pathBrowserDialog.title", "Seleccionar carpeta");
  if (!dialog.open) dialog.showModal();
  const seed = (seedFrom ?? "").trim();
  // Next to the last folder added, where its neighbours can be chosen too.
  void load(!seed.startsWith("/") ? "/" : target ? parentPath(seed) : seed);
}

export function bindPathBrowserControls() {
  const openDestBrowser = () => openPathBrowser("dest", undefined, byId<HTMLInputElement>("s-backup-dir")?.value);
  byId("s-backup-dir-browse")?.addEventListener("click", openDestBrowser);
  byId("s-backup-dir")?.addEventListener("click", openDestBrowser);
  const close = () => byId<HTMLDialogElement>("dialog-path-browser")?.close();
  byId("path-browser-close")?.addEventListener("click", close);
  byId("path-browser-cancel")?.addEventListener("click", close);
  byId("path-browser-up")?.addEventListener("click", () => void load(parentPath(current)));
  byId("path-browser-search")?.addEventListener("input", render);
  byId("path-browser-select")?.addEventListener("click", () => {
    if (!target) selectBackupDir(current);
    else for (const path of chosen.size ? chosen : [current]) target.addFolder(path);
    close();
  });
  const list = byId("path-browser-list");
  list?.addEventListener("click", (event) => {
    const path = (event.target as HTMLElement).closest<HTMLElement>("[data-path-nav]")?.dataset.pathNav;
    if (path) void load(path);
  });
  list?.addEventListener("change", (event) => {
    const box = event.target as HTMLInputElement, path = box.dataset.pathPick;
    if (!path) return;
    if (box.checked) chosen.add(path); else chosen.delete(path);
    renderFooter();
  });
}

/** Folders on screen belong to the server that listed them. */
export function closePathBrowser() {
  request++;
  byId<HTMLDialogElement>("dialog-path-browser")?.close();
}
