// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({ api: vi.fn(), ask: vi.fn(), open: vi.fn(), share: vi.fn(), download: vi.fn(), write: vi.fn(), user: {} as any, access: new Set<string>(), context: null as any }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "spinner", FlatList: ({ data, renderItem, ListEmptyComponent }: any) => data.length ? data.map((item: any) => React.createElement(React.Fragment, { key: item.path }, renderItem({ item }))) : ListEmptyComponent }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => {} } }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: async () => true, shareAsync: io.share }));
vi.mock("expo-file-system/legacy", () => ({ cacheDirectory: "/cache/", writeAsStringAsync: io.write, downloadAsync: io.download }));
vi.mock("../../api/serverApi", () => ({ callServerApi: io.api, unwrap: (res: any) => res.data?.data ?? res.data ?? null, withFreshGateway: (run: any) => run(), withJob: async () => null,
  serverFilesApi: { list: (panel: string, token: string, path: string) => io.api(panel, token, "GET", `/api/files/list?path=${path}`) }, getDirect: () => ({ baseUrl: "https://box.test", jwt: "jwt", relogin: async () => ({ baseUrl: "https://box.test", jwt: "fresh" }) }) }));
vi.mock("../../hooks/useServerUser", () => ({ useServerUser: () => ({ ready: true, admin: true, hosting: false, databasePrefix: "", hasModule: () => true, can: () => true, reload: () => {}, ...io.user }) }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => ({}), withAlpha: (color: string) => color }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string, params?: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, key) => String(params?.[key] ?? `{${key}}`)) }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../lib/server-error-localization", () => ({ localizeServerError: (value: string) => value }));
vi.mock("../../lib/unsaved-changes", () => ({ clearSavedChanges: () => {} }));
vi.mock("../../lib/use-live-module-data", () => ({ useLiveModuleData: () => {}, useDataAppActive: () => true }));
vi.mock("../../lib/development-errors", () => ({ reportDevelopmentInfo: () => {} }));
vi.mock("../../features/app/tabler-icons", () => ({ TablerLock: "Icon", TablerLockOpen: "Icon", TablerTrash: "Icon" }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("../../features/assistant/ask-assistant", () => ({ askAssistant: io.ask }));
vi.mock("../main/native-module-visibility", () => ({ NativeModuleContext: React.createContext<any>(null), useNativeModuleVisible: () => true }));
vi.mock("../main/use-workspace-module-tab", () => ({ useWorkspaceModuleTab: (initial: string) => React.useState(initial) }));
vi.mock("./native-module-access", () => ({ fetchNativeModuleAccess: async () => io.access }));
vi.mock("../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "module" }));
vi.mock("../../components/server/ModuleLayouts", () => ({ ModuleGrid: "grid", ModuleSplitLayout: ({ sidebar, children }: any) => <>{sidebar}{children}</>, ModuleTabPanel: ({ active, children }: any) => React.createElement("panel", { active }, active ? children : null) }));
vi.mock("../../components/server/ServerDataTable", () => ({ ServerDataTable: "table" }));
vi.mock("../../components/server/TableSettingsContent", () => ({ TableSettingsContent: "table-settings" }));
vi.mock("../../components/server/ModuleDeps", () => ({ ModuleDeps: "deps" }));
vi.mock("../../components/server/InstallDrawer", () => ({ InstallDrawer: "install" }));
vi.mock("../../components/server/CodeBlock", () => ({ CodeBlock: "code", CodeInput: "Input" }));
vi.mock("../../components/server/Form", () => ({
  Checkbox: "checkbox", InfoBox: ({ children }: any) => React.createElement("Text", {}, children), Field: ({ label, children }: any) => React.createElement("field", { label }, children),
  DialogFooter: (props: any) => React.createElement("footer", props), ConfirmDialog: () => null,
}));
vi.mock("../../components/ui/FormDrawer", () => ({ FormDrawer: ({ visible, children, footer, title }: any) => visible ? React.createElement("drawer", { title }, children, footer) : null }));
vi.mock("../../components/ui/ConfirmationModal", () => ({ ConfirmationModal: ({ visible, ...props }: any) => visible ? React.createElement("confirm", props) : null }));
vi.mock("../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../components/ui/SegmentedControl", () => ({ SegmentedControl: "segments" }));
vi.mock("../../components/ui/DateTimeField", () => ({ TimeSelects: "time" }));
vi.mock("../../components/ui/Collapsible", () => ({ Collapsible: "collapsible" }));
vi.mock("../../components/ui/StatusBadge", () => ({ StatusBadge: "badge" }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/Toast", () => ({ Toast: ({ visible, message }: any) => visible ? React.createElement("toast", { message }) : null }));
vi.mock("./module-kit", () => ({ Section: "section", IconAction: "icon-action", EmptyState: "empty", Choices: "choices", CheckList: "check-list" }));

import { NativeModuleContext } from "../main/native-module-visibility";
import { NativeBackupsScreen } from "./NativeBackupsScreen";
import { NativeCloudflareScreen } from "./NativeCloudflareScreen";
import { NativeDatabasesScreen } from "./NativeDatabasesScreen";
import { NativeFirewallScreen } from "./NativeFirewallScreen";
import { NativeNginxScreen } from "./NativeNginxScreen";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let answers: Record<string, unknown>, tree: ReactTestRenderer;
const ok = (data: unknown, meta?: unknown) => ({ ok: true, status: 200, data: { ok: true, data, meta } });
const copy = { id: 5, label: "pre-upgrade", provider: "local", status: "completed", destination: "/b/5", sizeBytes: 2048, startedAt: "2026-12-01T00:00:00Z" };
beforeEach(() => {
  vi.clearAllMocks(); io.user = {}; io.access = new Set(["cloudflare"]);
  answers = {
    "GET /api/backups": ok([copy, { ...copy, id: 6, label: "cloud", provider: "r2" }, { ...copy, id: 7, label: "bad", status: "failed", error: "disk full" }, { ...copy, id: 8, label: "now", status: "running" }], { total: 40, localCount: 12 }),
    "GET /api/backups/schedules": ok([{ id: 9, name: "Nightly", schedule: "0 2 * * *", enabled: true, retainCount: 7, storageId: "local", includeDatabases: true, databaseSelections: [{ engine: "mysql", name: "shop" }] }]),
    "GET /api/backups/config": ok({ localDir: "/old", defaultRetainCount: 14 }), "GET /api/backups/databases": ok([{ type: "mysql", label: "MariaDB", installed: true, running: true, databases: ["shop", "blog"] }]),
    "GET /api/databases/engines": ok([{ type: "mysql", label: "MySQL", flavor: "MariaDB", installed: true, running: true, version: "11" }, { type: "postgresql", label: "PostgreSQL", installed: false, running: false }]),
    "GET /api/databases/list": ok([{ name: "shop", tables: 2 }]), "GET /api/databases/tables": ok([{ name: "orders", rows: 3, sizeBytes: 2048 }, { name: "users", rows: 1, sizeBytes: null }]),
    "GET /api/databases/columns": ok([{ name: "id", dataType: "int", nullable: false, key: "PRI", default: null, isPrimaryKey: true }, { name: "note", dataType: "text", nullable: true, key: null, default: "hi" }]),
    "GET /api/firewall/status": ok({ ufw: { installed: true, active: true, logging: "on (medium)" } }), "GET /api/firewall/rules": ok([{ number: 1, to: "22/tcp", from: "Anywhere", action: "ALLOW IN", comment: "" }]),
  };
  io.api.mockImplementation(async (_panel: string, _token: string, method: string, url: string) => {
    if (method === "GET" && url.startsWith("/api/databases/rows")) { const offset = Number(new URLSearchParams(url.split("?")[1]).get("offset")); return ok({ columns: ["id", "note"], rows: Array.from({ length: Math.min(10, 25 - offset) }, (_, i) => [String(offset + i), "NULL"]), rowCount: 10, total: 25, kind: "read", durationMs: 1 }); }
    return answers[`${method} ${url}`] ?? answers[`${method} ${url.split("?")[0]}`] ?? ok(method === "GET" ? [] : {});
  });
});
afterEach(async () => { await act(async () => tree?.unmount()); vi.useRealTimers(); });

const settle = async () => { for (let i = 0; i < 6; i++) await act(async () => {}); };
const open = async (Screen: any, view?: string) => {
  const context = { key: "k", visible: true, canAsk: true, openModule: io.open, selectedView: view };
  await act(async () => { tree = create(<NativeModuleContext.Provider value={context as any}><Screen panelId="box" token="t" onBack={() => {}} /></NativeModuleContext.Provider>); });
  await settle();
};
const run = async (action: () => unknown) => { await act(async () => { await action(); }); await settle(); };
const all = (type: string, where: (props: any) => boolean = () => true) => tree.root.findAll((node: ReactTestInstance) => (node.type as unknown) === type && where(node.props));
const one = (type: string, where?: (props: any) => boolean) => { const found = all(type, where); expect(found, type).toHaveLength(1); return found[0].props; };
const module = () => all("module")[0].props;
const table = (id: string) => one("table", props => props.settingsId === id);
const button = (label: string) => one("Button", props => props.label === label);
const inField = (label: string, type: string) => { const field = all("field", props => props.label === label)[0]; return field.findAll(node => (node.type as unknown) === type)[0].props; };
const submit = () => run(() => one("footer").onSubmit());
const writes = () => io.api.mock.calls.filter(call => call[2] !== "GET").map(call => call.slice(2, 5));
const applied = (id: string, row: unknown) => table(id).rowActions.filter((action: any) => action.applies?.(row) ?? true).map((action: any) => action.id);
const content = () => all("Text").flatMap(node => node.children).filter(child => typeof child === "string").join(" | ");

it("offers each copy only what its state allows and keeps cloud objects", async () => {
  await open(NativeBackupsScreen);
  expect(content()).toContain("12");
  await run(() => module().onTabChange("history"));
  const history = table("history"), [local, cloud, failed, running] = history.rows;
  expect(history.columns.map((column: any) => column.header)).toEqual(["Nombre", "Estado", "Tamaño", "Destino", "Fecha"]);
  expect(content()).toContain("Mostrando 4 de 40 copias");
  expect([local, cloud, failed, running].map(row => applied("history", row))).toEqual([["download", "delete"], ["remove"], ["remove", "details"], ["refresh"]]);
  const bulk = history.bulkActions[0];
  expect(history.rows.filter(bulk.applies)).not.toContain(running);
  expect(bulk.warning([local])).toBeUndefined(); expect(bulk.warning([cloud])).toContain("S3/R2");
  await run(() => history.onRowAction("remove", cloud));
  expect(one("confirm")).toMatchObject({ title: "Quitar registro", confirmLabel: "Quitar del historial" });
  expect(writes()).toEqual([]);
  await run(() => one("confirm").onConfirm());
  expect(writes()).toEqual([["DELETE", "/api/backups/6", undefined]]);
});
it("downloads a copy again after signing in when the session had ended", async () => {
  await open(NativeBackupsScreen); await run(() => module().onTabChange("history"));
  io.download.mockResolvedValueOnce({ status: 401 }).mockResolvedValueOnce({ status: 200, uri: "/cache/pre-upgrade.tar.gz" });
  await run(() => table("history").onRowAction("download", copy));
  expect(io.download).toHaveBeenLastCalledWith("https://box.test/api/backups/5/download", "/cache/pre-upgrade.tar.gz", { headers: expect.objectContaining({ Authorization: "Bearer fresh" }) });
  expect(io.share).toHaveBeenCalledWith("/cache/pre-upgrade.tar.gz");
});
it("refuses to start a backup without any chosen database and follows the one it starts", async () => {
  vi.useFakeTimers();
  await open(NativeBackupsScreen); await run(() => module().titleAction.onPress());
  await run(() => inField("Nombre", "Input").onChangeText("before"));
  await run(() => one("Pressable", props => props.accessibilityLabel === "Elegir…").onPress());
  await act(async () => { await expect(one("footer").onSubmit()).rejects.toThrow("Marca al menos una base de datos."); });
  expect(writes()).toEqual([]);
  await run(() => one("checkbox", props => props.label === "blog").onChange(true));
  answers["POST /api/backups"] = ok({ jobId: 31 }); answers["GET /api/backups/31"] = ok({ id: 31, status: "running" });
  await submit();
  expect(writes()).toEqual([["POST", "/api/backups", { label: "before", storageId: "local", fullServer: false, includeDatabases: true, databaseSelections: [{ engine: "mysql", name: "blog" }], includeMail: false, includePanelConfig: true, includePaths: [] }]]);
  expect(content()).toContain("Creando copia…");
  await act(async () => { await vi.advanceTimersByTimeAsync(3100); });
  answers["GET /api/backups/31"] = ok({ id: 31, status: "completed" });
  await act(async () => { await vi.advanceTimersByTimeAsync(3100); });
  expect(content()).not.toContain("Creando copia…"); expect(one("toast").message).toBe("Backup completado");
});
it("does not update the previous schedule when creating after cancelling an edit", async () => {
  await open(NativeBackupsScreen); await run(() => module().onTabChange("schedules"));
  await run(() => one("icon-action", props => props.label === "Editar Nightly").onPress());
  expect(one("drawer").title).toBe("Editar programación"); expect(inField("Copias locales a conservar", "Input").value).toBe("7");
  await run(() => one("footer").onCancel()); await run(() => module().action.onPress());
  expect(one("drawer").title).toBe("Programar backup"); expect(inField("Copias locales a conservar", "Input").value).toBe("14");
  await run(() => inField("Nombre", "Input").onChangeText("New fixture")); await submit();
  expect(writes()).toEqual([["POST", "/api/backups/schedules", expect.objectContaining({ name: "New fixture", schedule: "0 3 * * *", storageId: "local", retainCount: 14, databaseSelections: [] })]]);
});
it("keeps a schedule paused, and its databases, when it is edited", async () => {
  await open(NativeBackupsScreen); await run(() => module().onTabChange("schedules"));
  await run(() => one("icon-action", props => props.label === "Pausar Nightly").onPress());
  await run(() => one("icon-action", props => props.label === "Editar Nightly").onPress()); await submit();
  expect(writes()[0]).toEqual(["PUT", "/api/backups/schedules/9", { enabled: false }]);
  expect(writes()[1]).toEqual(["PUT", "/api/backups/schedules/9", expect.objectContaining({ schedule: "0 2 * * *", databaseSelections: [{ engine: "mysql", name: "shop" }] })]);
  expect(writes()[1][2]).not.toHaveProperty("enabled", true);
});
it("asks before moving the backup folder, with the copies that will be deleted", async () => {
  await open(NativeBackupsScreen);
  const screen = tree;
  await act(async () => { tree = create(module().settingsPages.find((item: any) => item.key === "local").content); });
  const page = tree;
  expect(button("Guardar cambios").disabled).toBe(true);
  answers["GET /api/files/list?path=/old"] = ok([{ name: "new", path: "/old/new", isDir: true }, { name: "file.txt", path: "/old/file.txt", isDir: false }]);
  await run(() => button("Examinar").onPress());
  expect(all("Pressable", props => props.accessibilityLabel === "Abrir file.txt")).toHaveLength(0);
  await run(() => one("Pressable", props => props.accessibilityLabel === "Abrir new").onPress()); await submit();
  answers["POST /api/backups/config/directory/preview"] = ok({ currentDir: "/old", localDir: "/old/new", deleteCount: 3, destinationCount: 0 });
  await run(() => button("Guardar cambios").onPress());
  tree = screen;
  expect(writes()).toEqual([["POST", "/api/backups/config/directory/preview", { localDir: "/old/new" }]]);
  expect(one("confirm").message).toContain("Se eliminarán 3 copias locales de /old.");
  await run(() => one("confirm").onConfirm());
  expect(writes().slice(1)).toEqual([["POST", "/api/backups/config/directory", { localDir: "/old/new", expectedOldDir: "/old", expectedDeleteCount: 3, confirmDelete: true }]]);
  await act(async () => page.unmount());
});
it("names the bucket only and sends to Settings when the provider has no key", async () => {
  await open(NativeBackupsScreen);
  const cloud = module().settingsPages.find((item: any) => item.key === "cloud").content;
  answers["GET /api/backups/provider-creds"] = ok([{ provider: "s3", configured: false }, { provider: "r2", configured: true }]);
  await run(() => cloud.props.onEdit({}));
  expect(one("footer").disabled).toBe(true);
  await run(() => button("Ir a Ajustes → Credenciales").onPress());
  expect(io.open).toHaveBeenCalledWith("settings", "credentials:s3");
  await run(() => cloud.props.onEdit({ provider: "r2", name: "Main", bucket: "copies" })); await submit();
  expect(writes()).toEqual([["POST", "/api/backups/storages", { name: "Main", provider: "r2", bucket: "copies", prefix: "" }]]);
});

const pressRow = (label: string) => run(() => one("Pressable", props => props.accessibilityLabel === label).onPress());
it("shows a create-database failure inside its drawer and permits a corrected retry", async () => {
  await open(NativeDatabasesScreen); await run(() => button("Crear").onPress());
  await run(() => inField("Nombre", "Input").onChangeText("fixture_db"));
  io.api.mockResolvedValueOnce({ ok: false, status: 403, error: "Forbidden create" });
  await act(async () => { await expect(one("footer").onSubmit()).rejects.toThrow(); });
  expect(one("drawer").title).toBe("Crear base de datos"); expect(inField("Nombre", "Input").value).toBe("fixture_db");
  await submit();
  expect(all("drawer")).toHaveLength(0); expect(writes()).toEqual(Array(2).fill(["POST", "/api/databases/databases", { engine: "mysql", name: "fixture_db" }]));
});
it("reads rows in the server's order, appends pages and edits by the original key", async () => {
  await open(NativeDatabasesScreen); await pressRow("shop"); await pressRow("orders");
  const reads = () => io.api.mock.calls.map(call => call[3]).filter((url: string) => url.startsWith("/api/databases/rows"));
  expect(table("rows").rows).toHaveLength(20);
  await run(() => button("Cargar más").onPress());
  expect(table("rows").rows).toHaveLength(25); expect(all("Button", props => props.label === "Cargar más")).toHaveLength(0);
  await run(() => table("rows").onSortChange({ id: "1", dir: "desc" }));
  expect(reads().at(-1)).toContain("sortBy=note&sortDir=desc");
  await run(() => table("rows").onRowAction("edit", table("rows").rows[3]));
  expect(one("drawer").title).toBe("Editar registro · orders"); expect(one("Input", props => props.accessibilityLabel === "note").editable).toBe(false);
  await run(() => one("Input", props => props.accessibilityLabel === "id").onChangeText("99")); await submit();
  expect(writes()).toEqual([["PATCH", "/api/databases/records", { engine: "mysql", database: "shop", table: "orders", values: { id: "99", note: null }, where: { id: "3" } }]]);
});
it("shows the default of each column and exports the ticked tables, never none", async () => {
  await open(NativeDatabasesScreen); await pressRow("shop"); await pressRow("orders"); await run(() => module().onTabChange("structure"));
  const structure = table("structure");
  expect(structure.columns.map((column: any) => column.header)).toEqual(["Columna", "Tipo", "Nulo", "Clave", "Por defecto"]);
  expect(structure.rows.map((row: any) => structure.columns[4].cell(row))).toEqual(["—", "hi"]);
  await run(() => button("Exportar").onPress());
  await run(() => one("checkbox", props => props.label === "Todas").onChange(false));
  await act(async () => { await expect(one("footer").onSubmit()).rejects.toThrow("Selecciona al menos una tabla"); });
  await run(() => one("checkbox", props => props.label === "users").onChange(true));
  answers["POST /api/databases/export"] = { ok: true, status: 200, data: "-- dump" };
  await submit();
  expect(writes()).toEqual([["POST", "/api/databases/export", { engine: "mysql", database: "shop", tables: ["users"], includeData: true }]]);
  expect(io.write).toHaveBeenCalledWith(expect.stringMatching(/^\/cache\/shop-.*\.sql$/), "-- dump");
});
it("confirms SQL that writes, and hides the console and installers from hosting accounts", async () => {
  await open(NativeDatabasesScreen); expect(button("Instalar PostgreSQL")).toBeTruthy();
  await run(() => module().onTabChange("console"));
  await run(() => one("Input", props => props.label === "Consola SQL").onChangeText("DELETE FROM x")); await run(() => one("checkbox", props => props.label === "Permitir escritura").onChange(true));
  await run(() => button("Ejecutar").onPress()); expect(writes()).toEqual([]);
  await run(() => one("confirm").onConfirm());
  expect(writes()).toEqual([["POST", "/api/databases/query", { engine: "mysql", sql: "DELETE FROM x", allowWrite: true }]]);
  await act(async () => tree.unmount());
  io.user = { admin: false, hosting: true, databasePrefix: "ana_" }; await open(NativeDatabasesScreen);
  expect(module().tabs.map((item: any) => item.key)).toEqual(["rows", "structure"]); expect(module().settingsPages.map((page: any) => page.key)).toEqual(["table"]);
  expect(all("Button", props => props.label.startsWith("Instalar"))).toHaveLength(0);
  await run(() => button("Crear").onPress()); await run(() => inField("Nombre", "Input").onChangeText("other"));
  await act(async () => { await expect(one("footer").onSubmit()).rejects.toThrow("El nombre debe empezar por ana_"); });
});

it("lists UFW rules like the web, warns about SSH and respects each permission", async () => {
  await open(NativeFirewallScreen, "rules");
  expect(table("rules").columns.map((column: any) => column.header)).toEqual(["Nº", "Acción", "Puerto", "Protocolo", "Origen", "Dirección", "Comentario"]);
  expect(module().headerActions.map((action: any) => action.label)).toEqual(["Sugerir reglas (IA)", "Permitir Cloudflare"]);
  expect(all("Button", props => props.label === "Activar")).toHaveLength(0);
  await run(() => table("rules").onRowAction("delete", table("rules").rows[0]));
  expect(one("confirm").message).toContain("SSH"); expect(table("rules").bulkActions[0].warning(table("rules").rows)).toContain("SSH");
  await run(() => one("confirm").onConfirm());
  expect(writes()[0][0]).toBe("DELETE"); expect(writes()[0][1]).toContain("/api/firewall/rules/1?to=22%2Ftcp");
  await act(async () => tree.unmount());
  io.user = { admin: false, can: () => false, hasModule: () => false }; await open(NativeFirewallScreen, "rules");
  expect(module().tabs.map((tab: any) => tab.key)).toEqual(["rules", "fail2ban"]); expect(module().action).toBeUndefined();
  expect(table("rules").rowActions.map((action: any) => action.id)).toEqual(["analyze"]); expect(table("rules").bulkActions).toEqual([]);
});
it("offers to block at Cloudflare the address just denied", async () => {
  await open(NativeFirewallScreen, "rules"); await run(() => module().action.onPress());
  await run(() => inField("Acción", "Select").onChange("deny")); await run(() => inField("Desde IP", "Input").onChangeText("9.9.9.9")); await submit();
  expect(writes()).toEqual([["POST", "/api/firewall/rules", expect.objectContaining({ action: "deny", from: "9.9.9.9", port: "" })]]);
  await run(() => button("Bloquear en Cloudflare").onPress()); expect(io.open).toHaveBeenCalledWith("cloudflare", "access");
});

it("lists Nginx sites with their renewal and hides traffic from people without administration", async () => {
  answers["GET /api/nginx/sites"] = ok([{ name: "a.test", domains: ["a.test"], enabled: true, ssl: true, kind: "proxy", proxyPass: "http://x" }]);
  answers["GET /api/nginx/ssl/renewal/sites"] = ok({ "a.test": { state: "attention" } });
  await open(NativeNginxScreen, "sites");
  expect(module().tabs.map((tab: any) => tab.label)).toEqual(["Resumen", "Sitios", "Tráfico", "Logs"]);
  const sites = table("sites");
  expect(sites.columns.map((column: any) => column.header)).toEqual(["Sitio", "Dominios", "Tipo", "Root / Proxy", "SSL", "Renovación HTTPS", "Estado"]);
  expect(sites.columns[5].cell(sites.rows[0]).props.label).toBe("Revisar");
  await run(() => sites.onRowAction("toggle", sites.rows[0])); await run(() => all("confirm")[0]?.props.onConfirm());
  expect(writes()).toEqual([["POST", "/api/nginx/sites/a.test/disable", {}]]);
  await act(async () => tree.unmount());
  io.user = { admin: false }; await open(NativeNginxScreen, "sites");
  expect(module().tabs.map((tab: any) => tab.key)).not.toContain("proxy");
});

it("sends to the token field in Settings while Cloudflare has none", async () => {
  answers["GET /api/cloudflare/config"] = ok({ tokenSet: false });
  await open(NativeCloudflareScreen, "dns");
  expect(module().activeTab).toBe("config"); expect(inField("Zona", "Select").disabled).toBe(true);
  await run(() => button("Configuración").onPress()); expect(io.open).toHaveBeenCalledWith("settings", "credentials:cloudflare");
  expect(all("Input")).toHaveLength(0);
});
it("filters DNS records by name and type and adds them only from their tab", async () => {
  Object.assign(answers, { "GET /api/cloudflare/config": ok({ tokenSet: true, tokenPreview: "…ab" }), "GET /api/cloudflare/zones": ok([{ id: "z", name: "luxi.test", status: "active", planName: "Free" }]),
    "GET /api/cloudflare/zones/z/dns": ok({ records: [{ id: "r", type: "A", name: "www.luxi.test", content: "1.1.1.1", ttl: 1, proxied: true, pointsToServer: true }] }) });
  await open(NativeCloudflareScreen, "dns");
  const dns = table("dns");
  expect(dns.columns.map((column: any) => column.header)).toContain("Apunta a este servidor"); expect(dns.filters).toHaveLength(2);
  expect(module().action.label).toBe("Añadir registro");
  await act(async () => tree.unmount()); await open(NativeCloudflareScreen, "cache"); expect(module().action).toBeUndefined();
});
