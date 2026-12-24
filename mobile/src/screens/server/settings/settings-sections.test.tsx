import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ send: vi.fn(), focus: vi.fn(), resource: {} as any }));
vi.mock("react-native", () => ({ View: "View", Pressable: "press", Linking: { openURL: vi.fn() } }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: vi.fn(), unwrap: (res: any) => res?.data }));
vi.mock("../../../hooks/useServerApi", () => ({ useServerResource: () => mocks.resource }));
vi.mock("../../../components/server/use-server-actions", () => ({ sendToServer: mocks.send }));
vi.mock("../../../components/server/bulk-presets", () => ({ bulkDelete: (run: any, applies: any) => ({ id: "delete", run, applies }), bulkRequest: vi.fn() }));
vi.mock("../../../components/server/ServerDataTable", () => ({ ServerDataTable: "table" }));
vi.mock("../../../components/server/ModuleLoading", () => ({ ModuleLoading: "loading" }));
vi.mock("../../../components/server/Form", () => ({ Checkbox: "checkbox", DialogFooter: "footer", Field: "field", InfoBox: "info" }));
vi.mock("../../../components/ui/FormDrawer", () => ({ FormDrawer: ({ children, footer, ...props }: any) => React.createElement("drawer", props, children, footer) }));
vi.mock("../../../components/ui/Input", () => ({ Input: React.forwardRef((props: any, ref) => { React.useImperativeHandle(ref, () => ({ focus: () => mocks.focus(props.label) })); return React.createElement("input", props); }) }));
vi.mock("../../../components/ui/Button", () => ({ Button: "button" }));
vi.mock("../../../components/ui/Select", () => ({ Select: "select" }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../../components/ui/StatusBadge", () => ({ StatusBadge: "badge" }));
vi.mock("../../../components/ui/ModuleUi", () => ({ moduleSection: () => ({}) }));
vi.mock("../../../components/ui/Collapsible", () => ({ Collapsible: ({ children, ...props }: any) => React.createElement("card", props, props.open ? children : null) }));
vi.mock("../../../features/app/Ti", () => ({ Ti: "ti" }));
vi.mock("../../../theme/colors", () => ({ withAlpha: () => "" }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string, params: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_m, key) => String(params[key])) }));
vi.mock("../../../lib/server-error-localization", () => ({ localizeServerError: (text: string) => text }));
vi.mock("./AssistantCredentials", () => ({ AssistantCredentials: "assistant" }));
vi.mock("./GitSshDrawer", () => ({ GitSshDrawer: "ssh" }));
vi.mock("expo-web-browser", () => ({}));
vi.mock("./account-security", () => ({}));
import { CredentialsSection } from "./CredentialsSection";
import { gitRequest } from "./GitCredentials";
import { isLastMethod } from "./SecuritySection";
import { serverBody, ServersSection } from "./ServersSection";
import { ReleaseCard } from "./SystemSection";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
const ops = { panelId: "box", token: "t", busy: false, send: vi.fn(), notify: vi.fn(), ask: vi.fn(), node: null, attempt: vi.fn(async (run: () => Promise<unknown>) => { try { await run(); } catch (error) { ops.notify((error as Error).message, true); } }) } as any;
const look = { ops, tokens: {} as any, language: "es" };
const mount = (node: React.ReactElement) => act(async () => { tree = create(node); });
const find = (type: string) => tree!.root.findAllByType(type as any);
const press = (label: string) => act(async () => find("button").find(node => node.props.label === label)!.props.onPress());
const type = (label: string, value: string) => act(async () => find("input").find(node => node.props.label === label)!.props.onChangeText(value));
beforeEach(() => { vi.clearAllMocks(); ops.send.mockResolvedValue({}); mocks.resource = { data: null, reload: vi.fn() }; });
afterEach(async () => { await act(async () => tree?.unmount()); tree = undefined; });

const draft = { name: " Web ", host: "10.0.0.2", port: "2222", username: "root", authType: "key" as const, key: "", passphrase: "", password: "", hasLuxipanel: false, luxipanelBaseUrl: "https://old", enabled: true, users: "a\nb, c" };
it("needs a secret for a new server and keeps the stored one when editing", () => {
  expect(() => serverBody(draft, false)).toThrow("Indica el secreto de autenticación");
  expect(serverBody(draft, true)).toEqual({ name: "Web", host: "10.0.0.2", port: 2222, username: "root", authType: "key", hasLuxipanel: false, luxipanelBaseUrl: null, enabled: true, allowedUserIds: ["a", "b", "c"] });
  expect(serverBody({ ...draft, authType: "password", password: "fixture", passphrase: "unused" }, false)).toMatchObject({ secret: "fixture" });
  expect(serverBody({ ...draft, authType: "password", password: "fixture", passphrase: "unused" }, false)).not.toHaveProperty("passphrase");
});
const servers = [{ id: "local", name: "Panel", isLocal: true }, { id: "s1", name: "Web", host: "10.0.0.2", port: 22, hostFingerprintPending: "SHA256:x" }];
const list = { data: servers, loading: false, reload: vi.fn() } as any;
const rowAction = (id: string) => act(async () => { const table = find("table")[0]!.props; const action = table.rowActions.find((item: any) => item.id === id); await (action.run?.(servers[1]) ?? table.onRowAction(id, servers[1])); });
it("lists the servers like the web and never offers actions on the panel's own machine", async () => {
  await mount(<ServersSection list={list} editing={null} onEditing={vi.fn()} {...look} />);
  const table = find("table")[0]!.props;
  expect(table.columns.map((column: any) => column.header)).toEqual(["Nombre", "Servidor/Host", "Usuario", "Autenticación", "Estado"]);
  expect(table.rowActions.filter((item: any) => item.applies?.(servers[0]) ?? true)).toEqual([]);
});
it("asks to approve the fingerprint when the first test finds a new one", async () => {
  await mount(<ServersSection list={list} editing={null} onEditing={vi.fn()} {...look} />);
  mocks.send.mockResolvedValue({ ok: false, status: 409, error: "x", code: "" }); await rowAction("test");
  expect(mocks.send).toHaveBeenCalledWith("box", "t", "POST", "/api/servers/s1/test"); expect(find("drawer")[0]!.props.title).toBe("Aprobar huella del host");
  await act(async () => find("footer")[0]!.props.onSubmit()); expect(ops.send.mock.calls[0].slice(0, 2)).toEqual(["POST", "/api/servers/s1/fingerprint/approve"]); expect(find("drawer")).toHaveLength(0);
});
it("does not pair a server that is not marked as running the panel, and confirms a deletion", async () => {
  await mount(<ServersSection list={list} editing={null} onEditing={vi.fn()} {...look} />);
  await rowAction("pair"); expect(ops.send).not.toHaveBeenCalled(); expect(ops.notify.mock.calls[0][1]).toBe(true);
  await rowAction("delete"); expect(ops.send).not.toHaveBeenCalled(); expect(ops.ask.mock.calls[0][0].message).toContain("¿Eliminar el servidor Web?");
  await act(async () => ops.ask.mock.calls[0][0].run()); expect(ops.send).toHaveBeenCalledWith("DELETE", "/api/servers/s1");
});

const settings = { data: [], get: (key: string) => ({ hcaptcha_sitekey: "site", hcaptcha_secret: "stored-secret" } as Record<string, string>)[key] ?? "", reload: vi.fn() } as any;
const state = { ready: true, enabled: null, reload: vi.fn(), token: () => ({ data: {}, configured: true, preview: "abc…" }), storage: () => ({ configured: true, accountId: "acc", accessKeyId: "id" }) } as any;
const credentials = (id: string, revision = 1) => <CredentialsSection state={state} settings={settings} admin asked={{ id, revision }} {...look} />;
it("opens and focuses the Cloudflare token when another module asks, each time", async () => {
  await mount(credentials("cloudflare")); expect(find("card").filter(card => card.props.open).map(card => card.props.title)).toEqual(["Cloudflare"]);
  expect(mocks.focus).toHaveBeenLastCalledWith("Token de acceso / clave API"); const before = mocks.focus.mock.calls.length;
  await act(async () => tree!.update(credentials("cloudflare", 2))); expect(mocks.focus.mock.calls.length).toBe(before + 1);
});
it("saves a trimmed token, empties the field and asks before removing it", async () => {
  await mount(credentials("cloudflare")); expect(find("button").find(node => node.props.label === "Guardar")!.props.disabled).toBe(true);
  await type("Token de acceso / clave API", " fixture "); await press("Guardar");
  expect(ops.send.mock.calls[0].slice(0, 3)).toEqual(["PUT", "/api/cloudflare/config", { apiToken: "fixture" }]); expect(find("input")[0]!.props.value).toBe("");
  await press("Quitar"); expect(ops.send).toHaveBeenCalledTimes(1); await act(async () => ops.ask.mock.calls[0][0].run()); expect(ops.send.mock.calls[1].slice(0, 2)).toEqual(["DELETE", "/api/cloudflare/config"]);
});
it("does not send an empty secret nor show the stored one", async () => {
  await mount(credentials("r2")); await type("ID de cuenta (Cloudflare)", "new"); await press("Guardar");
  expect(ops.send.mock.calls[0].slice(0, 3)).toEqual(["PUT", "/api/backups/provider-creds/r2", { accountId: "new", accessKeyId: "id" }]);
  await act(async () => tree!.update(credentials("hcaptcha", 2))); expect(find("input").map(node => node.props.value)).toEqual(["site", ""]);
  await press("Guardar"); expect(ops.send.mock.calls[1][2]).toEqual({ settings: [{ key: "hcaptcha_sitekey", value: "site", category: "security" }] });
});
it("sends each kind of Git credential to its place", () => {
  const git = { label: "Personal", type: "https", host: "github.com", username: "ana", secret: "fixture" } as any;
  expect(gitRequest({ kind: "new" }, git)).toEqual({ method: "POST", path: "/api/files/git/credentials", body: git });
  expect(gitRequest({ kind: "stored", id: "a/b" }, { ...git, secret: "" })).toEqual({ method: "PUT", path: "/api/files/git/credentials/a%2Fb", body: { label: "Personal", type: "https", host: "github.com", username: "ana" } });
  expect(gitRequest({ kind: "server", host: "old", username: "bob" }, git).body).toEqual({ host: "github.com", username: "ana", secret: "fixture", matchHost: "old", matchUser: "bob" });
  expect(() => gitRequest({ kind: "new" }, { ...git, secret: "" })).toThrow("Completa etiqueta, host y secreto");
});
it("does not let the last way to sign in be turned off; the QR code does not count", () => {
  const on = (...keys: string[]) => (key: string) => keys.includes(key);
  expect(isLastMethod("login_allow_password", on("login_allow_password", "login_allow_qr"))).toBe(true);
  expect(isLastMethod("login_allow_password", on("login_allow_password", "login_allow_passkey"))).toBe(false);
  expect(isLastMethod("login_allow_qr", on("login_allow_qr"))).toBe(false);
});
it("installs the chosen version only after confirming, and not while another one runs", async () => {
  mocks.resource = { data: { installed: { tag: "v2.1.0" }, releases: [{ tag: "v2.1.0" }, { tag: "v2.1.1" }] }, reload: vi.fn() };
  await mount(<ReleaseCard {...look} />); const select = () => find("select")[0]!.props;
  expect(select().options.map((option: any) => option.value)).toEqual(["v2.1.1"]);
  await act(async () => select().onChange("v2.1.1")); await press("Instalar versión"); expect(ops.send).not.toHaveBeenCalled();
  await act(async () => ops.ask.mock.calls[0][0].run()); expect(ops.send.mock.calls[0].slice(0, 3)).toEqual(["POST", "/api/admin/system/releases/install", { tag: "v2.1.1" }]);
  mocks.resource = { ...mocks.resource, data: { ...mocks.resource.data, operation: { tag: "v2.1.1", status: "running" } } };
  await act(async () => tree!.update(<ReleaseCard {...look} />)); expect(find("button")[0]!.props).toMatchObject({ label: "En curso…", disabled: true });
});
