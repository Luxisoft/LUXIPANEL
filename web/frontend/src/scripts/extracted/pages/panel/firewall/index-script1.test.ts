import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import FirewallView from "@/components/workspace/views/pages_panel_firewall_index";
import { createViewContext, InternalViewContext } from "@/components/workspace/view-context";
import firewall from "@/i18n/es/firewall";
import components from "@/i18n/es/components";
import panelLayout from "@/i18n/es/panelLayout";
import { mountModuleTopbar } from "@/components/workspace/module-topbar";

const state = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), remove: vi.fn(), confirm: vi.fn(), install: vi.fn(), installed: true,
  fail2ban: {} as any, scanners: { ok: true, data: { lynis: true, rkhunter: false, chkrootkit: false } } as any, audit: true, preferences: new Map<string, string>(),
}));
vi.mock("/scripts/extracted/lib/api-client.js", () => ({ api: {
  get: (...args: any[]) => state.get(...args), put: vi.fn(), post: (...args: any[]) => state.post(...args), delete: (...args: any[]) => state.remove(...args),
}, resolveTargetScope: () => "local", scopeHeaders: () => ({}) }));
vi.mock("/scripts/extracted/lib/confirm.js", () => ({ openConfirm: (...args: any[]) => state.confirm(...args) }));
vi.mock("/scripts/extracted/lib/live-data.js", () => ({ watchModuleData: vi.fn() }));
vi.mock("/scripts/extracted/lib/install-modal.js", () => ({ runInstall: (...args: any[]) => state.install(...args), bindInstallModalClose: vi.fn() }));
vi.mock("/scripts/extracted/lib/assistant-request.js", () => ({ requestAssistant: vi.fn() }));
vi.mock("/scripts/extracted/lib/scoped-preferences.js", () => ({
  readScopedPreference: (_module: string, key: string, fallback: string) => state.preferences.get(key) ?? fallback,
  writeScopedPreference: (_module: string, key: string, value: string) => state.preferences.set(key, value),
}));

function render(search = "?workspaceView=rules", admin = true) {
  const url = new URL("http://localhost:3000/panel/firewall" + search);
  history.replaceState(null, "", url);
  const context = createViewContext({ user: { kind: admin ? "admin" : "user", modules: ["firewall"], permissions: {} } as any,
    locale: "es", messages: { firewall, components, panelLayout }, url, params: {}, scope: { document, window, root: document.body } as any });
  document.body.innerHTML = renderToStaticMarkup(createElement(InternalViewContext.Provider,
    { value: context }, createElement(FirewallView)));
}
async function start(search?: string, admin = true) {
  render(search, admin);
  await import("./index-script1");
  await vi.waitFor(() => expect(document.getElementById("fw-status-label")?.textContent).toBe("Activo"));
}
const click = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!.click();
/** Announces a table as hydrated and returns the rows it would show. */
function rowsOf(tableId: string): any[] {
  let rows: any[] = [];
  const receive = (event: Event) => { const { detail } = event as CustomEvent; if (detail.tableId === tableId) rows = detail.data; };
  window.addEventListener("lxp:data-table:set-data", receive);
  window.dispatchEvent(new CustomEvent("lxp:data-table:ready", { detail: { tableId } }));
  window.removeEventListener("lxp:data-table:set-data", receive);
  return rows;
}
const rowAction = (tableId: string, actionId: string, row: any) =>
  window.dispatchEvent(new CustomEvent("lxp:data-table:row-action", { detail: { tableId, actionId, row } }));
const bulk = (tableId: string, actionId: string, rows: any[]) =>
  window.dispatchEvent(new CustomEvent("lxp:data-table:quick-action", { detail: { tableId, actionId, rows, label: "Eliminar", danger: true, messages: components.dataTable } }));
const text = (id: string) => document.getElementById(id)!.textContent;
const visible = (id: string) => !document.getElementById(id)!.classList.contains("hidden");

// Each test loads its own copy of the script; in the panel the module scope
// removes its window listeners on close, here the test does.
let release: (() => void)[] = [];
beforeEach(() => {
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: any, options?: any) => {
    add(type, listener, options);
    release.push(() => window.removeEventListener(type, listener, options));
  });
  vi.resetModules();
  state.post.mockReset().mockResolvedValue({ ok: true, data: {} });
  state.remove.mockReset().mockResolvedValue({ ok: true, data: {} });
  state.confirm.mockReset().mockResolvedValue(true);
  state.install.mockReset().mockResolvedValue({ ok: true });
  state.fail2ban = { ok: true, data: { installed: true, running: true, error: null, jails: [
    { name: "sshd", currentlyBanned: 24, totalBanned: 80, totalFailed: 312, bannedIPs: Array.from({ length: 24 }, (_, i) => `192.0.2.${i + 1}`) },
    { name: "web.auth", currentlyBanned: 0, totalBanned: 0, totalFailed: 2, bannedIPs: [] }] } };
  state.installed = true; state.audit = true; state.preferences.clear();
  state.get.mockReset().mockImplementation(async (url: string) => {
    if (url === "/api/firewall/status") return { ok: true, data: { ufw: { installed: state.installed, active: true, logging: "on (low)" } } };
    if (url === "/api/firewall/rules") return { ok: true, data: [
      { number: 1, to: "22/tcp", from: "Anywhere", action: "ALLOW IN", comment: "SSH" },
      { number: 2, to: "Anywhere", from: "203.0.113.4", action: "DENY IN", comment: null },
      { number: 3, to: "80/tcp (v6)", from: "Anywhere (v6)", action: "ALLOW IN", comment: null }] };
    if (url === "/api/firewall/fail2ban") return state.fail2ban;
    if (url === "/api/security-audit/scanners") return state.scanners;
    if (url === "/api/jobs/job-1") return { ok: true, data: { state: "failed", error: "Bad port" } };
    if (url === "/api/security-audit/reports") return state.audit ? { ok: true, data: [] } : { ok: false, status: 404 };
    return { ok: true, data: [] };
  });
});
afterEach(() => { vi.restoreAllMocks(); release.forEach((remove) => remove()); release = []; document.dispatchEvent(new Event("astro:before-swap")); document.body.innerHTML = ""; });

it("keeps all three panels mounted and shows only the requested tab, including embedded entry", async () => {
  await start("?workspaceView=rules&embed=1");
  expect(document.querySelectorAll("[data-firewall-tab]")).toHaveLength(3);
  expect(visible("fw-rules-panel")).toBe(true);
  expect(visible("fw-fail2ban-panel")).toBe(false);
  expect(visible("security-audit-section")).toBe(false);
  click("#fw-tab-fail2ban");
  expect(visible("fw-rules-panel")).toBe(false);
  expect(visible("fw-fail2ban-panel")).toBe(true);
  click("#fw-tab-audit");
  expect(visible("security-audit-section")).toBe(true);
  expect(visible("fw-fail2ban-panel")).toBe(false);
});

it("shows the rules in the shared table and deletes one by its content", async () => {
  await start();
  await vi.waitFor(() => expect(rowsOf("firewall-rules-table")).toHaveLength(3));
  const [ssh, block] = rowsOf("firewall-rules-table");
  expect(ssh).toMatchObject({ number: 1, action: "allow", port: "22", protocol: "TCP", source: "Cualquiera", direction: "Entrada", comment: "SSH" });
  rowAction("firewall-rules-table", "delete", block);
  await vi.waitFor(() => expect(state.remove).toHaveBeenCalledWith("/api/firewall/rules/2?to=Anywhere&from=203.0.113.4&action=DENY+IN&comment="));
  expect(state.confirm.mock.calls[0]![0]).not.toContain("SSH");
});

it("deletes a selection one rule at a time and warns when it includes SSH", async () => {
  await start();
  await vi.waitFor(() => expect(rowsOf("firewall-rules-table")).toHaveLength(3));
  let running = 0, overlapped = false;
  state.remove.mockImplementation(async () => { overlapped ||= ++running > 1; await new Promise((done) => setTimeout(done, 5)); running--; return { ok: true, data: {} }; });
  bulk("firewall-rules-table", "delete", rowsOf("firewall-rules-table"));
  await vi.waitFor(() => expect(state.remove).toHaveBeenCalledTimes(3));
  expect(overlapped).toBe(false);
  expect(state.confirm).toHaveBeenCalledTimes(1);
  expect(state.confirm.mock.calls[0]![0]).toContain(firewall.confirm.sshWarning);
});

it("keeps the visible rules and says why when a refresh fails", async () => {
  await start();
  await vi.waitFor(() => expect(rowsOf("firewall-rules-table")).toHaveLength(3));
  state.get.mockResolvedValue({ ok: false, error: "Servidor sin respuesta" });
  click("#fw-tab-rules");
  await vi.waitFor(() => expect(visible("fw-rules-error")).toBe(true));
  expect(text("fw-rules-error")).toBe("Servidor sin respuesta");
  expect(rowsOf("firewall-rules-table")).toHaveLength(3);
});

it("covers every protocol without a port and reports a rule rejected by the queue", async () => {
  await start();
  const field = (id: string) => document.getElementById(id) as HTMLInputElement;
  const submit = () => document.getElementById("form-rule")!.dispatchEvent(new Event("submit", { cancelable: true }));
  expect(field("rule-proto")).toMatchObject({ value: "any", disabled: true });
  submit();
  await vi.waitFor(() => expect(text("rule-error")).toBe(firewall.errors.portOrIp));
  expect(state.post).not.toHaveBeenCalled();
  field("rule-port").value = "22"; field("rule-port").dispatchEvent(new Event("input"));
  expect(field("rule-proto")).toMatchObject({ value: "tcp", disabled: false });
  field("rule-port").value = ""; field("rule-port").dispatchEvent(new Event("input"));
  field("rule-from").value = " 203.0.113.4 "; (document.getElementById("rule-action") as HTMLSelectElement).value = "deny";
  state.post.mockResolvedValue({ ok: true, data: { job: { id: "job-1", mode: "queued" } } });
  submit();
  await vi.waitFor(() => expect(text("rule-error")).toBe("Bad port"));
  expect(state.post).toHaveBeenCalledWith("/api/firewall/rules", expect.objectContaining({ action: "deny", port: "", proto: "any", from: "203.0.113.4" }));
});

it("lists every blocked IP and every jail, and unblocks after confirming", async () => {
  await start("?workspaceView=fail2ban");
  await vi.waitFor(() => expect(rowsOf("firewall-bans-table")).toHaveLength(24));
  expect(rowsOf("firewall-jails-table")).toEqual([
    { name: "sshd", bannedNow: 24, bannedTotal: 80, failed: 312 }, { name: "web.auth", bannedNow: 0, bannedTotal: 0, failed: 2 }]);
  state.confirm.mockResolvedValueOnce(false);
  rowAction("firewall-bans-table", "unban", { ip: "192.0.2.1", jail: "sshd" });
  await vi.waitFor(() => expect(state.confirm).toHaveBeenCalledTimes(1));
  expect(state.post).not.toHaveBeenCalled();
  rowAction("firewall-bans-table", "unban", { ip: "192.0.2.1", jail: "sshd" });
  await vi.waitFor(() => expect(state.post).toHaveBeenCalledWith("/api/firewall/fail2ban/unban", { jail: "sshd", ip: "192.0.2.1" }));
});

it("offers only the jails of the server, preselects the chosen one and shows why a block failed", async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  await start("?workspaceView=fail2ban");
  await vi.waitFor(() => expect(rowsOf("firewall-jails-table")).toHaveLength(2));
  rowAction("firewall-jails-table", "ban", { name: "web.auth" });
  const jail = document.getElementById("ban-jail") as HTMLSelectElement;
  expect([...jail.options].map((option) => option.value)).toEqual(["sshd", "web.auth"]);
  expect(jail.value).toBe("web.auth");
  (document.getElementById("ban-ip") as HTMLInputElement).value = "203.0.113.0/24";
  state.post.mockResolvedValue({ ok: false, error: "Jail no disponible" });
  document.getElementById("form-ban")!.dispatchEvent(new Event("submit", { cancelable: true }));
  await vi.waitFor(() => expect(text("ban-error")).toBe("Jail no disponible"));
  expect(state.post).toHaveBeenCalledWith("/api/firewall/fail2ban/ban", { ip: "203.0.113.0/24", jail: "web.auth" });
});

it.each([
  ["not installed", { ok: true, data: { installed: false, running: false, error: null, jails: [] } }, firewall.fail2ban.missingTitle, "/api/firewall/install"],
  ["stopped", { ok: true, data: { installed: true, running: false, error: null, jails: [] } }, firewall.fail2ban.stoppedTitle, "/api/firewall/fail2ban/start"],
  ["unreadable", { ok: true, data: { installed: true, running: false, error: "sudo: a password is required", jails: [] } }, firewall.fail2ban.errorTitle, null],
])("explains Fail2ban when it is %s", async (_name, response, title, endpoint) => {
  state.fail2ban = response;
  await start("?workspaceView=fail2ban");
  await vi.waitFor(() => expect(visible("f2b-notice")).toBe(true));
  expect(text("f2b-notice-title")).toBe(title);
  expect(visible("f2b-tables")).toBe(false);
  expect(visible("btn-f2b-fix")).toBe(!!endpoint);
  if (!endpoint) return;
  state.fail2ban = { ok: true, data: { installed: true, running: true, error: null, jails: [] } };
  click("#btn-f2b-fix");
  await vi.waitFor(() => expect(visible("f2b-tables")).toBe(true));
  expect(state.install).toHaveBeenCalledWith(expect.objectContaining({ endpoint }));
});

it("shows the real state of each scanner and installs the missing ones", async () => {
  await start("?workspaceView=audit");
  const status = (name: string) => document.querySelector(`[data-scanner="${name}"] .audit-scanner-status`)!.textContent;
  await vi.waitFor(() => expect(status("lynis")).toBe("Instalado"));
  expect(status("rkhunter")).toBe("No instalado");
  expect(document.querySelector("[data-scanner-install=lynis]")!.classList.contains("hidden")).toBe(true);
  click("[data-scanner-install=rkhunter]");
  await vi.waitFor(() => expect(state.install).toHaveBeenCalledWith(expect.objectContaining({ endpoint: "/api/security-audit/scanners/rkhunter/install" })));
});

it("falls back to rules when audit is unavailable and respects the audit permission gate", async () => {
  state.audit = false;
  await start("?workspaceView=audit");
  await vi.waitFor(() => expect(visible("fw-rules-panel")).toBe(true));
  expect(visible("fw-tab-audit")).toBe(false);
  render("?workspaceView=audit", false);
  expect(document.getElementById("fw-tab-audit")).toBeNull();
  expect(document.getElementById("security-audit-section")).toBeNull();
});

it("keeps Fail2ban usable when UFW is not installed", async () => {
  state.installed = false;
  render("?workspaceView=fail2ban");
  await import("./index-script1");
  await vi.waitFor(() => expect(rowsOf("firewall-bans-table")).toHaveLength(24));
  expect(visible("fw-fail2ban-panel")).toBe(true);
  expect(visible("fw-status-card")).toBe(false);
  expect(visible("fw-not-installed")).toBe(false);
  click("#fw-tab-rules"); expect(visible("fw-not-installed")).toBe(true);
});

it("keeps status and only the selected tab's actions live in the topbar without duplicate IDs", async () => {
  await start();
  const root = document.createElement("div"); root.dataset.internalModule = "firewall";
  root.append(...document.body.childNodes);
  const drawer = document.createElement("div");
  drawer.innerHTML = '<header><div data-module-header-tabs-slot></div><div data-module-header-controls-slot></div><div data-module-header-actions-slot></div></header>';
  drawer.append(root); document.body.append(drawer);
  const dispose = mountModuleTopbar(root, drawer);
  try {
    const summary = () => drawer.querySelector("[data-module-header-controls-slot]")!;
    const actions = () => drawer.querySelector("[data-module-header-actions-slot]")!;
    expect(summary().textContent).toContain("Activo");
    expect(summary().textContent).toContain("Logging: on (low)");
    expect(document.querySelectorAll("#fw-status-label")).toHaveLength(1);
    expect(root.querySelector("#fw-status-card")?.hasAttribute("data-module-topbar-source")).toBe(true);
    expect(actions().textContent).toContain("Desactivar");
    expect(actions().textContent).toContain("Sugerir reglas");
    const fail2ban = [...drawer.querySelectorAll<HTMLButtonElement>("header [role='tab']")].find(tab => tab.textContent === "Fail2ban")!;
    fail2ban.click();
    await vi.waitFor(() => expect(actions().textContent).toContain("Sugerir bloqueos"));
    expect(actions().textContent).not.toContain("Sugerir reglas");
    expect(visible("fw-fail2ban-panel")).toBe(true);
  } finally { dispose(); }
  expect(drawer.querySelector("[data-module-header-controls-slot]")?.childElementCount).toBe(0);
  expect(root.querySelector("#fw-status-card")?.hasAttribute("data-module-topbar-source")).toBe(false);
});
