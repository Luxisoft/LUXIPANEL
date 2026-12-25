import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import NginxView from "@/components/workspace/views/pages_panel_nginx_index";
import { createViewContext, InternalViewContext } from "@/components/workspace/view-context";
import { buildNginxUpstreamsFilters, buildNginxUpstreamsValueBadges } from "@/config/tables/nginx-table-config";
import nginx from "@/i18n/es/nginx";
import components from "@/i18n/es/components";
import deps from "@/i18n/es/deps";
import panelLayout from "@/i18n/es/panelLayout";

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("/scripts/extracted/lib/api-client.js", () => ({
  api: { get: (...args: any[]) => state.get(...args), post: (...args: any[]) => state.post(...args), put: vi.fn(), delete: vi.fn() },
  resolveTargetScope: () => "local", scopeHeaders: () => ({}) }));
vi.mock("/scripts/extracted/lib/live-data.js", () => ({ watchModuleData: vi.fn() }));
vi.mock("/scripts/extracted/lib/module-deps.js", () => ({ initModuleDeps: vi.fn() }));

const el = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const traffic = [
  { name: "app.com", kind: "direct", servers: ["127.0.0.1:3000"], balance: null, ssl: true, file: "/etc/nginx/sites-available/app", site: "app" },
  { name: "tienda_pool", kind: "pool", servers: ["10.0.0.1:80", "10.0.0.2:80"], balance: "least_conn", ssl: false, file: "/etc/nginx/sites-available/tienda", site: "tienda" }];
let rows: any[] = [];
window.addEventListener("lxp:data-table:set-data", (event) => { const { detail } = event as CustomEvent; if (detail.tableId === "nginx-upstreams-table") rows = detail.data; });

beforeEach(async () => {
  rows = []; vi.resetModules();
  state.post.mockReset().mockResolvedValue({ ok: true, data: { ok: true } });
  state.get.mockReset().mockImplementation(async (url: string) => ({ ok: true, data: url === "/api/nginx/upstreams" ? traffic : url === "/api/nginx/sites" ? [] : {} }));
  localStorage.setItem("nginx-active-tab", "tab-proxy");
  const url = new URL("http://localhost:3000/panel/nginx?workspaceView=proxy");
  history.replaceState(null, "", url);
  const context = createViewContext({ user: { kind: "admin", permissions: {} } as any, locale: "es", messages: { nginx, components, deps, panelLayout }, url, params: {},
    scope: { document, window, root: document.body } as any });
  document.body.innerHTML = renderToStaticMarkup(createElement(InternalViewContext.Provider, { value: context }, createElement(NginxView)));
  const dialog = el<HTMLDialogElement>("dialog-proxy");
  dialog.showModal = () => dialog.setAttribute("open", ""); dialog.close = () => dialog.removeAttribute("open");
  await import("./index-script1");
  await vi.waitFor(() => expect(rows).toHaveLength(2));
});
const submit = async () => { el("form-proxy").dispatchEvent(new Event("submit", { cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0)); };

it("leaves only the table in Traffic, with direct proxies and pools", () => {
  expect(el("panel-proxy").querySelector("#form-proxy, pre")).toBeNull();
  // The page also embeds its translations; only what is on screen counts.
  expect(el("panel-proxy").textContent).not.toContain("para ver la configuración generada");
  expect(el("dialog-proxy").textContent).not.toMatch(/Previsualiza/);
  expect(rows[0]).toMatchObject({ name: "app.com", kind: "direct", servers: "127.0.0.1:3000", balance: "—", ssl: "true", file: "app" });
  expect(rows[1]).toMatchObject({ kind: "pool", servers: "10.0.0.1:80, 10.0.0.2:80", balance: "least_conn", ssl: "false" });
});

it("offers filters whose values are the ones in the rows", () => {
  const filters = buildNginxUpstreamsFilters(nginx), badges = buildNginxUpstreamsValueBadges(nginx).map((badge) => badge.value);
  expect(filters.map((filter) => filter.accessorKey)).toEqual(["_search", "kind", "balance", "ssl"]);
  for (const filter of filters.slice(1)) for (const option of filter.options!) expect(badges).toContain(option.value);
});

it("creates a proxy from a drawer that closes and refreshes the table", async () => {
  el("btn-new-proxy").click();
  expect(el("dialog-proxy").hasAttribute("open")).toBe(true);
  el("proxy-domain").value = "nuevo.com";
  document.querySelector<HTMLInputElement>(".proxy-up-row input")!.value = "127.0.0.1:5000";
  state.get.mockClear();
  await submit();
  expect(state.post).toHaveBeenCalledWith("/api/nginx/proxy", expect.objectContaining({ domain: "nuevo.com", upstreams: [{ server: "127.0.0.1:5000" }] }));
  expect(el("dialog-proxy").hasAttribute("open")).toBe(false);
  expect(state.get).toHaveBeenCalledWith("/api/nginx/upstreams", expect.anything());
  el("btn-new-proxy").click();
  expect(el("proxy-domain").value).toBe("");
  expect(document.querySelectorAll(".proxy-up-row")).toHaveLength(1);
});

it("stays open with the reason when it fails", async () => {
  state.post.mockResolvedValue({ ok: false, error: "nginx -t falló" });
  el("btn-new-proxy").click();
  el("proxy-domain").value = "nuevo.com";
  document.querySelector<HTMLInputElement>(".proxy-up-row input")!.value = "127.0.0.1:5000";
  await submit();
  expect(el("dialog-proxy").hasAttribute("open")).toBe(true);
  expect(el("proxy-error").textContent).toBe("nginx -t falló");
  expect(el<HTMLButtonElement>("proxy-submit").disabled).toBe(false);
});
