import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import BackupsView from "@/components/workspace/views/pages_panel_backups_index";
import { createViewContext, InternalViewContext } from "@/components/workspace/view-context";
import backups from "@/i18n/es/backups";
import components from "@/i18n/es/components";
import deps from "@/i18n/es/deps";
import panelLayout from "@/i18n/es/panelLayout";
import { loadI18n } from "./dom";
import { bindDialogs } from "./dialogs";
import { bindPathBrowserControls } from "./path-browser";
import { bindSourcesControls, collectSources, hydrateSources, resetSources, validateSources } from "./sources";

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), scope: "local", databases: {} as any, tree: {} as Record<string, any> }));
vi.mock("/scripts/extracted/lib/api-client.js", () => ({
  api: { get: (...args: any[]) => state.get(...args), post: (...args: any[]) => state.post(...args), put: vi.fn(), delete: vi.fn() },
  resolveTargetScope: () => state.scope, scopeHeaders: () => ({}) }));

const el = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const pickMode = (value: string) => { const radio = document.querySelector<HTMLInputElement>(`input[name="bk-db-mode"][value="${value}"]`)!; radio.checked = true; radio.dispatchEvent(new Event("change", { bubbles: true })); };
const toggle = (selector: string) => { const box = document.querySelector<HTMLInputElement>(selector)!; box.checked = !box.checked; box.dispatchEvent(new Event("change", { bubbles: true })); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const rows = () => [...document.querySelectorAll<HTMLElement>("#path-browser-list li")].map((row) => row.textContent!.replace(/\s+/g, " ").trim());
const dirs = (base: string, ...names: string[]) => ({ ok: true, data: [...names.map((name) => ({ name, path: `${base === "/" ? "" : base}/${name}`, isDir: true })), { name: "nota.txt", path: base + "/nota.txt", isDir: false }] });

beforeEach(() => {
  state.scope = "local";
  state.databases = { ok: true, data: [
    { type: "postgresql", label: "PostgreSQL", installed: true, running: true, databases: ["audeo", "luxi<b>soft"], error: false },
    { type: "mysql", label: "MySQL", installed: false, running: false, databases: [], error: false }] };
  state.tree = { "/": dirs("/", "etc", "var"), "/var": dirs("/var", "www", "log"), "/etc": dirs("/etc") };
  state.post.mockReset().mockResolvedValue({ ok: true, data: {} });
  state.get.mockReset().mockImplementation(async (url: string) => {
    if (url === "/api/backups/databases") return state.databases;
    if (url.startsWith("/api/files/list")) return state.tree[decodeURIComponent(url.split("path=")[1]!)] ?? { ok: false, error: "Sin permiso" };
    return { ok: true, data: [] };
  });
  const url = new URL("http://localhost:3000/panel/backups");
  const context = createViewContext({ user: { kind: "admin", permissions: {} } as any, locale: "es", messages: { backups, components, deps, panelLayout }, url, params: {},
    scope: { document, window, root: document.body } as any });
  document.body.innerHTML = renderToStaticMarkup(createElement(InternalViewContext.Provider, { value: context }, createElement(BackupsView)));
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.showModal = () => dialog.setAttribute("open", ""); dialog.close = () => dialog.removeAttribute("open");
  }
  loadI18n(); bindDialogs(); bindPathBrowserControls(); bindSourcesControls();
});

it("lists the databases inside the backup drawer, without another dialog", async () => {
  expect(document.getElementById("dialog-db-picker")).toBeNull();
  expect(state.get).not.toHaveBeenCalled();
  pickMode("pick"); await settle();
  expect(el("bk-db-pick").classList.contains("hidden")).toBe(false);
  expect(el("bk-db-list").textContent).toContain("luxi<b>soft");
  expect(el("bk-db-list").textContent).not.toContain("MySQL");
  toggle('[data-db-name="luxi<b>soft"]');
  expect(el("bk-db-count").textContent).toBe("Seleccionadas: 1");
  expect(collectSources("bk")).toMatchObject({ includeDatabases: true, databaseSelections: [{ engine: "postgresql", name: "luxi<b>soft" }] });
  pickMode("all");
  expect(collectSources("bk")).toMatchObject({ databaseSelections: [] });
});

it("does not start a backup of every database when none is ticked", async () => {
  pickMode("pick"); await settle();
  el("form-backup").dispatchEvent(new Event("submit", { cancelable: true })); await settle();
  expect(state.post).not.toHaveBeenCalled();
  expect(el("bk-db-error").textContent).toBe("Marca al menos una base de datos.");
  toggle('[data-db-name="audeo"]');
  expect(el("bk-db-error").classList.contains("hidden")).toBe(true);
  el("form-backup").dispatchEvent(new Event("submit", { cancelable: true })); await settle();
  expect(state.post).toHaveBeenCalledWith("/api/backups", expect.objectContaining({ databaseSelections: [{ engine: "postgresql", name: "audeo" }] }));
});

it("filters without losing what is ticked", async () => {
  pickMode("pick"); await settle(); toggle('[data-db-name="audeo"]');
  el("bk-db-search").value = "LUXI"; el("bk-db-search").dispatchEvent(new Event("input"));
  expect(document.querySelector('[data-db-name="audeo"]')).toBeNull();
  expect(collectSources("bk").databaseSelections).toHaveLength(1);
  el("bk-db-search").value = "zzz"; el("bk-db-search").dispatchEvent(new Event("input"));
  expect(el("bk-db-list").textContent).toContain("Sin coincidencias");
});

it("marks a saved database that no longer exists and lets it be removed", async () => {
  hydrateSources("sch", { includeDatabases: true, databaseSelections: [{ engine: "postgresql", name: "borrada" }, { engine: "postgresql", name: "audeo" }] }); await settle();
  expect(el("sch-db-list").textContent).toMatch(/borrada\s+no disponible/);
  expect(validateSources("sch")).toBe(false);
  toggle('#sch-db-list [data-db-name="borrada"]');
  expect(validateSources("sch")).toBe(true);
  expect(collectSources("sch").databaseSelections).toEqual([{ engine: "postgresql", name: "audeo" }]);
});

it("keeps the selection when the list fails and can retry", async () => {
  const good = state.databases;
  state.databases = { ok: false, error: "Sin conexión" };
  hydrateSources("sch", { includeDatabases: true, databaseSelections: [{ engine: "postgresql", name: "audeo" }] }); await settle();
  expect(el("sch-db-list").textContent).toContain("Sin conexión");
  expect(validateSources("sch")).toBe(true);
  expect(collectSources("sch").databaseSelections).toHaveLength(1);
  state.databases = good;
  document.querySelector<HTMLButtonElement>("#sch-db-list [data-db-retry]")!.click(); await settle();
  expect(document.querySelector<HTMLInputElement>('#sch-db-list [data-db-name="audeo"]')!.checked).toBe(true);
});

it("adds several folders from different places", async () => {
  el("bk-add-folder").click(); await settle();
  expect(el("path-browser-title").textContent).toBe("Añadir carpeta");
  expect(rows()).toHaveLength(2);
  toggle('[data-path-pick="/etc"]');
  document.querySelector<HTMLButtonElement>('[data-path-nav="/var"]')!.click(); await settle();
  toggle('[data-path-pick="/var/www"]');
  expect(el("path-browser-count").textContent).toBe("Seleccionadas: 2");
  expect(el("path-browser-select").textContent).toBe("Añadir (2)");
  el("path-browser-select").click();
  expect(collectSources("bk").includePaths).toEqual(["/etc", "/var/www"]);
  expect(el("dialog-path-browser").hasAttribute("open")).toBe(false);
  // Reopens next to the last one, where it is already marked as added.
  el("bk-add-folder").click(); await settle();
  expect(el("path-browser-current").textContent).toBe("/var");
  expect(rows()[0]).toContain("Añadida");
  el("path-browser-search").value = "LOG"; el("path-browser-search").dispatchEvent(new Event("input"));
  expect(rows()).toHaveLength(1);
  el("path-browser-select").click();
  expect(collectSources("bk").includePaths).toEqual(["/etc", "/var/www", "/var"]);
});

it("chooses a single destination and refuses a folder it cannot read", async () => {
  el("s-backup-dir").value = "/var"; el("s-backup-dir-browse").click(); await settle();
  expect(document.querySelector("[data-path-pick]")).toBeNull();
  el("path-browser-select").click();
  expect(el("s-backup-dir").value).toBe("/var");
  el("s-backup-dir").value = "/root"; el("s-backup-dir-browse").click(); await settle();
  expect(el("path-browser-error").textContent).toBe("Sin permiso");
  expect(el<HTMLButtonElement>("path-browser-select").disabled).toBe(true);
});

it("ignores a slow answer for a folder already left", async () => {
  let answer!: (value: any) => void;
  const slow = new Promise((resolve) => { answer = resolve; });
  el("bk-add-folder").click(); await settle();
  state.tree["/etc"] = slow;
  document.querySelector<HTMLButtonElement>('[data-path-nav="/etc"]')!.click();
  el("path-browser-up").click(); await settle();
  answer(dirs("/etc", "tarde")); await settle();
  expect(rows().join()).not.toContain("tarde");
});

it("forgets databases and folders of the previous server", async () => {
  hydrateSources("bk", { includeDatabases: true, databaseSelections: [{ engine: "postgresql", name: "audeo" }], includePaths: ["/srv"] }); await settle();
  state.scope = "otro"; resetSources(); await settle();
  expect(collectSources("bk")).toMatchObject({ databaseSelections: [], includePaths: [] });
});
