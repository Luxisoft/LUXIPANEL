// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({ api: vi.fn(), ask: vi.fn(), pick: vi.fn(), share: vi.fn(), download: vi.fn(), write: vi.fn(), fetch: vi.fn(), store: new Map<string, string>(), context: null as any }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", Pressable: "Pressable", Image: Object.assign(() => null, { getSize: () => {} }), Linking: { openURL: vi.fn() } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async (key: string) => io.store.get(key) ?? null, setItem: async (key: string, value: string) => { io.store.set(key, value); }, removeItem: async (key: string) => { io.store.delete(key); } } }));
vi.mock("expo-document-picker", () => ({ getDocumentAsync: io.pick }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: async () => true, shareAsync: io.share }));
vi.mock("expo-file-system/legacy", () => ({ cacheDirectory: "/cache/", makeDirectoryAsync: async () => {}, deleteAsync: async () => {}, writeAsStringAsync: io.write, downloadAsync: io.download }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: io.api, unwrap: (res: any) => res.data?.data ?? res.data, withFreshGateway: (run: any) => run(), withJob: async () => null, invalidateServerCache: () => {}, getDirect: () => ({ baseUrl: "https://panel.test", jwt: "jwt", csrf: { name: "csrf", value: "c" }, bridgeSessionId: "b" }) }));
vi.mock("../../../hooks/useServerApi", () => ({ useServerResource: (load: any, deps: unknown[], options: any = {}) => {
  const [state, setState] = React.useState<any>({ data: null, loading: true, error: null, guardCode: null });
  const latest = React.useRef(load); latest.current = load;
  const reload = React.useCallback(async () => { if (options.enabled === false) return; const res = await latest.current(); setState(res.ok ? { data: res.data?.data ?? res.data, loading: false, error: null, guardCode: null } : { data: null, loading: false, error: res.error, guardCode: null }); }, deps);
  React.useEffect(() => { void reload(); }, [reload]);
  return { ...state, reload, setData: (data: any) => setState((old: any) => ({ ...old, data })) };
} }));
vi.mock("../../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../../theme/colors", () => ({ getThemeTokens: () => ({}), withAlpha: (color: string) => color }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string, params?: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, key) => String(params?.[key] ?? `{${key}}`)) }));
vi.mock("../../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../../lib/server-error-localization", () => ({ localizeServerError: (value: string) => value }));
vi.mock("../../../lib/unsaved-changes", () => ({ clearSavedChanges: () => {} }));
vi.mock("../../../lib/use-live-module-data", () => ({ useLiveModuleData: () => {}, useDataAppActive: () => true }));
vi.mock("../../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("../../../features/assistant/ask-assistant", () => ({ askAssistant: io.ask }));
vi.mock("../../main/native-module-visibility", async () => { const context = React.createContext<any>(null); return { NativeModuleContext: context, useNativeModuleVisible: () => true }; });
vi.mock("../../main/native-module-context", () => ({ useNativeModuleBack: () => {} }));
vi.mock("../../main/use-workspace-module-tab", () => ({ useWorkspaceModuleTab: (initial: string) => React.useState(initial) }));
vi.mock("../../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "module" }));
vi.mock("../../../components/server/ModuleLayouts", () => ({ ModuleTabPanel: ({ active, children }: any) => React.createElement("panel", { active }, children) }));
vi.mock("../../../components/server/ServerDataTable", () => ({ ServerDataTable: "table" }));
vi.mock("../../../components/server/TableRowMenu", () => ({ TableRowMenu: "menu" }));
vi.mock("../../../components/server/bulk-presets", () => ({ bulkDelete: (run: any) => ({ id: "delete", danger: true, run }) }));
vi.mock("../../../components/server/Form", () => ({
  Checkbox: "checkbox", InfoBox: ({ children }: any) => React.createElement("Text", {}, children), Field: ({ label, children }: any) => React.createElement("field", { label }, children),
  DialogFooter: ({ onSubmit, onCancel, submitLabel, disabled }: any) => React.createElement("footer", { onSubmit, onCancel, label: submitLabel, disabled }),
  ConfirmDialog: ({ visible, ...props }: any) => visible ? React.createElement("confirm", props) : null,
}));
vi.mock("../../../components/ui/FormDrawer", () => ({ FormDrawer: ({ children, footer, title }: any) => React.createElement("drawer", { title }, children, footer) }));
vi.mock("../../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../../components/ui/SegmentedControl", () => ({ SegmentedControl: "segments" }));
vi.mock("../../../components/ui/DateTimeField", () => ({ DateTimeField: "date" }));
vi.mock("../../../components/ui/StatusBadge", () => ({ StatusBadge: "badge" }));
vi.mock("../../../components/ui/ModuleUi", () => ({ moduleSection: () => ({}) }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../../components/ui/Toast", () => ({ Toast: ({ visible, message }: any) => visible ? React.createElement("toast", { message }) : null }));
vi.mock("../../../components/MarkdownView", () => ({ BlockView: "block" }));

import { NativeModuleContext } from "../../main/native-module-visibility";
import { MailScreen } from "./MailScreen";
import { sendLetter, filesError, addRecipients, type Letter } from "./compose-api";
import { createMailApi } from "./mail-api";
import { archiveForm, archivePayload } from "./settings-archive";
import { outboundForm, outboundPayload } from "./settings-domains";
import { keyPayload, splitKeys } from "./settings-encryption";
import { listPatch, spamStatus, thresholdPatch } from "./spam-tab";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const ana = { id: 7, address: "ana@luxi.test", domain: "luxi.test", quotaMb: 100, enabled: true, incomingMode: "allow", outgoingMode: "allow", loginMode: "allow", plusAddressingAutoFolder: true, forwards: [{ destination: "x@y.z", keepCopy: false }] };
const luis = { ...ana, id: 8, address: "luis@otro.test", domain: "otro.test", enabled: false, forwards: [] };
const spam = { enabled: true, spamBoxEnabled: false, autoDeleteEnabled: false, requiredScoreSelect: "5", requiredScore: 5, customRequiredScore: null, autoDeleteThresholdScore: 15, whitelistFrom: ["a@b.c"], blacklistFrom: [], calculatedScores: [], integration: { available: true } };
const mails = [{ uid: 1, seen: false, from: { address: "p@q.r" }, subject: "Hola", date: "2026-12-20T10:00:00Z" }, { uid: 2, seen: true, from: { address: "s@t.u" }, subject: "Visto", date: "2026-12-19T10:00:00Z" }];
let answers: Record<string, unknown>;
let tree: ReactTestRenderer;
const ok = (data: unknown) => ({ ok: true, status: 200, data: { ok: true, data } });
beforeEach(() => {
  vi.clearAllMocks(); io.store.clear(); io.ask.mockResolvedValue(undefined);
  answers = {
    "GET /api/accounts": { items: [ana, luis], total: 2, summary: { total: 2, domains: [], usedMb: 30, quotaMb: 200, hasUnlimited: false }, sudoRequired: false },
    "GET /api/accounts/domains": ["luxi.test", "otro.test"], "GET /api/accounts/7/forwards": ana.forwards, "GET /api/accounts/8/forwards": [],
    "GET /api/mail/spam-filters": spam, "PUT /api/mail/spam-filters": spam, "GET /api/mail/spam-filters/score-types": ["BAYES_50"],
    "GET /api/mail/track-delivery": { items: [], total: 0 }, "GET /api/mail/global-filters": [{ id: "g1", name: "Uno", enabled: true, rules: [], actions: [] }],
    "GET /api/mail/7/folders": [{ path: "INBOX", name: "INBOX" }, { path: "Drafts", name: "Drafts", specialUse: "\\Drafts" }], "POST /api/mail/7/folders/normalize-quarantine": { folder: "Cuarentena", complete: true },
    "GET /api/mail/7/messages": { messages: mails, total: 30 }, "GET /api/mail/7/messages/1": { subject: "Hola", from: { address: "p@q.r" }, to: [{ address: ana.address }], html: "<p>Hola</p>", attachments: [{ filename: "a.pdf", size: 9 }] },
  };
  io.api.mockImplementation(async (_panel, _token, method, path) => { const value = answers[`${method} ${path.split("?")[0]}`]; return typeof value === "object" && value && "ok" in value ? value : ok(value ?? null); });
  vi.stubGlobal("fetch", io.fetch);
});
afterEach(async () => { await act(async () => tree?.unmount()); vi.unstubAllGlobals(); });

const open = async (canAsk = true) => { io.context = { key: "k", visible: true, canAsk, openModule: vi.fn() }; await act(async () => { tree = create(<NativeModuleContext.Provider value={io.context}><MailScreen panelId="srv" token="t" onBack={() => {}} /></NativeModuleContext.Provider>); }); await act(async () => {}); };
const all = (type: string, root: ReactTestInstance = tree.root) => root.findAll(node => node.type === (type as any));
const labelled = (label: string) => tree.root.findAll(node => typeof node.type === "string" && (node.props.accessibilityLabel === label || node.props.label === label));
const press = (label: string) => act(async () => { await labelled(label).find(node => node.props.onPress)!.props.onPress(); });
const type = (label: string, text: string) => act(async () => { labelled(label).find(node => node.props.onChangeText)!.props.onChangeText(text); });
const submit = () => act(async () => { await all("footer").at(-1)!.props.onSubmit(); });
const module = () => all("module")[0].props;
const table = () => all("table")[0].props;
const calls = (method: string) => io.api.mock.calls.filter(call => call[2] === method).map(call => [call[3], call[4]]);
const act_ = (id: string, row: any = ana) => act(async () => { table().onRowAction(id, row); });

it("has the four tabs of the web, with counts once they are read", async () => {
  await open();
  expect(module().tabs).toEqual([{ key: "emails", label: "Correos", count: 2 }, { key: "spam-filters", label: "Antispam", count: undefined }, { key: "track-delivery", label: "Entrega", count: undefined }, { key: "global-filters", label: "Filtros", count: undefined }]);
  expect(module().settingsPages.map((page: any) => page.key)).toEqual(["routing", "forwards", "encryption", "archive", "default", "outbound"]);
  await act(async () => module().onTabChange("spam-filters")); await act(async () => module().onTabChange("global-filters"));
  expect(module().tabs.map((tab: any) => tab.count)).toEqual([2, 1, undefined, 1]);
});

it("lists accounts with the columns, filters and the fifteen actions of the web in order", async () => {
  await open();
  expect(table().columns.map((column: any) => column.header)).toEqual(["Dirección", "Dominio", "Quota / Uso", "Reenvíos", "Estado"]);
  expect(table().filters.map((filter: any) => filter.id)).toEqual(["search", "domain", "estado"]);
  expect(table().rowActions.map((action: any) => action.id)).toEqual(["edit", "depurarIa", "password", "toggle", "inbox", "signatures", "default", "contacts", "calendars", "autoresponder", "filters", "forwards", "diskusage", "clone", "delete"]);
  expect(table().bulkActions.map((action: any) => action.label)).toEqual(["Añadir reenvío", "Cambiar quota", "Eliminar cuentas"]);
  await act_("depurarIa"); expect(io.context.openModule).toHaveBeenCalledWith("assistant"); expect(io.ask).toHaveBeenCalledWith("srv", "t", expect.stringContaining("ana@luxi.test (accountId: 7)"), "prefill");
});
it("hides the assistant action from who may not use it", async () => {
  await open(false);
  expect(table().rowActions.map((action: any) => action.id)).not.toContain("depurarIa");
});

it("switches, removes after confirming and remembers the default account", async () => {
  await open();
  await act_("toggle"); expect(calls("PUT").at(-1)).toEqual(["/api/accounts/7", { enabled: false }]);
  await act_("default"); expect(io.store.get("luxipanel-mail-default-account:srv")).toBe(ana.address); expect(table().columns[0].cell(ana)).toBe(`★ ${ana.address}`);
  await act_("delete"); expect(calls("DELETE")).toEqual([]);
  expect(all("confirm")[0].props.message).toBe("¿Eliminar la cuenta ana@luxi.test? Esta acción no se puede deshacer.");
  await act(async () => { await all("confirm")[0].props.onConfirm(); });
  expect(calls("DELETE")).toEqual([["/api/accounts/7", undefined]]); expect(io.store.size).toBe(0);
});

it("creates an account from user and domain, with its forwards", async () => {
  await open();
  await act(async () => module().action.onPress());
  await type("Usuario (antes de @)", "nuevo"); await type("Contraseña", "secreta1");
  await act(async () => labelled("Dominio").find(node => node.type === ("Select" as any))!.props.onChange("luxi.test"));
  await press("+ Añadir redirección"); await type("Reenviar a (correo destino) 1", "Otro@Mail.test");
  await submit();
  expect(calls("POST").at(-1)).toEqual(["/api/accounts", { localPart: "nuevo", domain: "luxi.test", password: "secreta1", quotaMb: 1024, enabled: true, forwards: [{ destination: "otro@mail.test", keepCopy: true }] }]);
});

it("edits restrictions first and then the forwards of the new address", async () => {
  await open(); await act_("edit");
  await act(async () => tree.root.findAll(node => node.props.accessibilityRole === "radio" && node.props.accessibilityLabel === "Retener")[0].props.onPress());
  await type("Usuario (antes de @)", "foobar"); await submit();
  const [first, second] = calls("PUT");
  expect(first).toEqual(["/api/accounts/7", { localPart: "foobar", incomingMode: "allow", outgoingMode: "hold", loginMode: "allow", plusAddressingAutoFolder: true }]);
  expect(second[0]).toMatch(/^\/api\/accounts\/\d+\/forwards$/); expect(second[0]).not.toContain("/7/"); expect(second[1]).toEqual({ forwards: ana.forwards });
});
it("does not touch the forwards it could not read", async () => {
  answers["GET /api/accounts/7/forwards"] = { ok: false, status: 500, error: "sin lectura" };
  await open(); await act_("forwards");
  expect(all("footer").at(-1)!.props.disabled).toBe(true);
});
it("refuses a repeated forward and keeps the copy choice", async () => {
  await open(); await act_("forwards");
  await type("Reenviar a (correo destino)", "X@y.z"); await expect(all("footer").at(-1)!.props.onSubmit()).rejects.toThrow("Ya existe un reenvío a x@y.z");
  await type("Reenviar a (correo destino)", "n@y.z"); await act(async () => all("checkbox").at(-1)!.props.onChange(false)); await submit();
  expect(calls("PUT").at(-1)).toEqual(["/api/accounts/7/forwards", { forwards: [...ana.forwards, { destination: "n@y.z", keepCopy: false }] }]);
});

it("applies one forward or quota to the marked accounts, skipping who already has it", async () => {
  await open();
  await act(async () => table().bulkActions[0].open([ana, luis]));
  await type("Correo destino del reenvío a añadir en 2 cuenta(s):", "x@y.z"); await submit();
  expect(calls("PUT")).toEqual([["/api/accounts/8/forwards", { forwards: [{ destination: "x@y.z", keepCopy: true }] }]]);
  await act(async () => table().bulkActions[1].open([ana])); await submit();
  expect(calls("PUT").at(-1)).toEqual(["/api/accounts/7", { quotaMb: 1024 }]);
});

it("asks once for sudo when sizes need it", async () => {
  answers["GET /api/accounts"] = { items: [ana], total: 1, summary: null, sudoRequired: true };
  await open();
  await type("Contraseña", "clave"); await submit();
  expect(calls("POST").at(-1)).toEqual(["/api/mail/sudo/credential", { password: "clave" }]); expect(all("drawer")).toHaveLength(0);
});

it("opens the inbox of an account, reads a message and shares its file", async () => {
  io.download.mockResolvedValue({ status: 200, uri: "/cache/a.pdf" });
  await open(); await act_("inbox");
  expect(module().subtitle).toBe(ana.address);
  expect(io.api.mock.calls.map(call => call[3])).toContain("/api/mail/7/messages?folder=INBOX&page=1&limit=25&sort=desc");
  await press("Hola"); expect(all("block").length).toBeGreaterThan(0);
  await press("a.pdf");
  expect(io.download).toHaveBeenCalledWith("https://panel.test/api/mail/7/messages/1/attachments/0?folder=INBOX", expect.stringMatching(/a\.pdf$/), { headers: expect.objectContaining({ Authorization: "Bearer jwt" }) });
  expect(io.share).toHaveBeenCalled();
});
it("marks every unread message of the folder, on all its pages, after confirming", async () => {
  await open(); await act_("inbox");
  await act(async () => module().headerActions.find((action: any) => action.label === "Marcar todos como leídos").onPress());
  await act(async () => { await all("confirm")[0].props.onConfirm(); });
  const flags = calls("POST").filter(([path]) => path.endsWith("/flag"));
  expect(flags).toEqual([["/api/mail/7/messages/1/flag", { flag: "\\Seen", set: true, folder: "INBOX" }], ["/api/mail/7/messages/1/flag", { flag: "\\Seen", set: true, folder: "INBOX" }]]);
});
it("explains a mailbox without password and offers both ways to open it", async () => {
  answers["GET /api/mail/7/messages"] = { ok: false, status: 409, code: "MAIL_PASSWORD_NOT_SET", error: "sin clave" };
  await open(); await act_("inbox");
  expect(labelled("Usar contraseña actual")).toHaveLength(1);
  await press("Cambiar contraseña"); await type("Nueva contraseña", "abc"); await type("Confirmar contraseña", "abc");
  await expect(all("footer").at(-1)!.props.onSubmit()).rejects.toThrow("al menos 6 caracteres");
});
it("never decrypts with a kept phrase", async () => {
  answers["GET /api/mail/7/messages/1"] = { subject: "Hola", encrypted: true, text: "-----BEGIN PGP", attachments: [] };
  answers["POST /api/mail/7/messages/1/decrypt"] = { text: "claro", attachments: [{ filename: "s.txt", contentBase64: "QQ==" }] };
  await open(); await act_("inbox"); await press("Hola");
  await type("Frase de la clave privada", "mi frase"); await press("Descifrar");
  expect(calls("POST").at(-1)).toEqual(["/api/mail/7/messages/1/decrypt", { folder: "INBOX", passphrase: "mi frase" }]);
  expect(all("Text").some(node => node.props.children === "claro")).toBe(true); expect(labelled("Frase de la clave privada")).toHaveLength(0);
  await press("s.txt"); expect(io.write).toHaveBeenCalledWith(expect.stringMatching(/s\.txt$/), "QQ==", { encoding: "base64" });
});
it("replies with the original below and confirms an empty subject", async () => {
  answers["GET /api/mail/7/messages/1"] = { subject: "", from: { address: "P@q.r" }, html: "<p>orig</p><script>x</script>" };
  answers["POST /api/mail/7/send"] = { ok: true, status: 200, data: { ok: true, messageId: "m", sentCopySaved: true } };
  await open(); await act_("inbox"); await press("Hola"); await press("Responder");
  await type("Escribe tu mensaje...", "Hola **tú**"); await type("Asunto", ""); await press("Enviar");
  expect(calls("POST").some(([path]) => path.endsWith("/send"))).toBe(false);
  expect(all("confirm")[0].props.message).toBe("¿Enviar sin asunto?");
  await act(async () => { await all("confirm")[0].props.onConfirm(); });
  const [path, body] = calls("POST").at(-1)!;
  expect(path).toBe("/api/mail/7/send"); expect(body).toMatchObject({ to: ["p@q.r"], cc: [], bcc: [], subject: "" });
  expect(body.html).toMatch(/^<div>Hola <strong>tú<\/strong><\/div><div style=.*<p>orig<\/p><\/div>$/); expect(body.html).not.toContain("script");
});

const letter: Letter = { from: 7, to: ["a@b.c"], cc: [], bcc: [], subject: "S", body: "x", quote: "", plain: false, encrypted: true, files: [], draft: null };
it("saves, replaces and sends drafts with the routes of the web", async () => {
  const api = createMailApi("srv", "t");
  answers["POST /api/mail/7/send"] = { draft: true, uid: 5, folder: "Drafts" };
  expect((await sendLetter(api, letter, true)).draft).toEqual({ uid: 5, folder: "Drafts" });
  expect(calls("POST").at(-1)![1]).toMatchObject({ draft: "true" }); expect(calls("POST").at(-1)![1]).not.toHaveProperty("encrypted");
  answers["PUT /api/mail/7/drafts/5"] = { uid: 6, folder: "Drafts", previousDraftRemoved: false };
  expect(await sendLetter(api, { ...letter, draft: { uid: 5, folder: "Drafts" } }, true)).toMatchObject({ draft: { uid: 6 }, previousDraftRemoved: false });
  await sendLetter(api, { ...letter, plain: true, draft: { uid: 6, folder: "Drafts" } }, false);
  expect(calls("POST").at(-1)![1]).toMatchObject({ draftUid: "6", draftFolder: "Drafts", encrypted: "true", text: "x" }); expect(calls("POST").at(-1)![1]).not.toHaveProperty("html");
  expect(calls("DELETE").at(-1)![0]).toBe("/api/mail/7/messages/6?folder=Drafts");
});
it("uploads attachments as a form and reports a refusal", async () => {
  const api = createMailApi("srv", "t"), form = vi.fn();
  vi.stubGlobal("FormData", class { append = form; });
  io.fetch.mockResolvedValueOnce({ ok: false, status: 413, json: async () => ({ ok: false, error: "muy grande" }) });
  await expect(sendLetter(api, { ...letter, files: [{ uri: "/f", name: "f.txt", type: "text/plain", size: 3 }] }, false)).rejects.toThrow("muy grande");
  expect(form.mock.calls).toContainEqual(["to", '["a@b.c"]']); expect(form.mock.calls.at(-1)).toEqual(["attachments", { uri: "/f", name: "f.txt", type: "text/plain" }]);
  expect(io.fetch.mock.calls[0][1].headers).toMatchObject({ "X-CSRF-Token": "c", "X-Bridge-Session-Id": "b" });
  expect(filesError([{ size: 11 * 1024 * 1024 }])).toBe("each"); expect(filesError(Array(11).fill({ size: 1 }))).toBe("count"); expect(filesError(Array(3).fill({ size: 9 * 1024 * 1024 }))).toBe("total");
  expect(addRecipients(["a@b.c"], "A@B.c; no, z@y.x ")).toEqual(["a@b.c", "z@y.x"]);
});

it("saves a spam switch at once and validates its lists and scores", async () => {
  await open(); await act(async () => module().onTabChange("spam-filters"));
  await act(async () => labelled("Mover el spam nuevo a una carpeta aparte")[0].props.onChange(true));
  expect(calls("PUT").at(-1)).toEqual(["/api/mail/spam-filters", { spamBoxEnabled: true }]);
  expect(listPatch("whitelistFrom", [" *@A.com ", "*@a.com", ""])).toEqual({ whitelistFrom: ["*@a.com"] }); expect(() => listPatch("blacklistFrom", ["x y"])).toThrow();
  expect(thresholdPatch("custom", "3.5")).toEqual({ requiredScoreSelect: "custom", customRequiredScore: 3.5, requiredScore: 3.5 }); expect(() => thresholdPatch("custom", "")).toThrow();
  expect(spamStatus({ ...spam, applied: true }).text).toBe("Reglas aplicadas en SpamAssassin y Sieve.");
});
it("reads deliveries again with every control", async () => {
  await open(); await act(async () => module().onTabChange("track-delivery"));
  await press("Mostrar bloqueados y fallidos"); await act(async () => labelled("Mostrar exitosos")[0].props.onChange(false));
  expect(io.api.mock.calls.at(-1)![3]).toBe("/api/mail/track-delivery?mode=blocked_failed&max=250&showSuccess=0&showDeferred=1&showFailures=1&showInProgress=1");
  expect(all("table").find(node => node.props.settingsId === "track-delivery")!.props.columns.filter((column: any) => column.defaultHidden).map((column: any) => column.id)).toEqual(["domain", "queueId"]);
});

it("prepares keys, archive and outbound exactly as the panel accepts them", () => {
  const form = { name: "Ana", email: "Ana@b.co", comment: "", passphrase: "123456789012", confirmPassphrase: "123456789012", value: "2", unit: "y", noExpire: false, keySize: "3072" };
  expect(keyPayload(form)).toMatchObject({ email: "ana@b.co", keySize: 3072, expirationValue: 2, expirationUnit: "y" }); expect(() => keyPayload({ ...form, passphrase: "corta" })).toThrow("12");
  const key = { keyId: "1", name: "a", email: "b" };
  expect(splitKeys([key, { ...key, privateKeyMasked: "Protegida" }, { ...key, status: "legacy_invalid" }])).toMatchObject({ publicKeys: [key], legacy: 1, privateKeys: [{ privateKeyMasked: "Protegida" }] });
  const flags = { incoming: true, outgoingMailingList: false, outgoing: true };
  expect(archiveForm({ ...flags, retentionDays: 45, customRetentionDays: null }, flags)).toMatchObject({ retention: "custom", days: "45" });
  expect(archivePayload("a.b", { ...flags, retention: "custom", days: "45" })).toEqual({ domain: "a.b", ...flags, retentionDays: "custom", customRetentionDays: 45 });
  expect(archivePayload("a.b", { ...flags, retention: "93", days: "" })).toMatchObject({ retentionDays: 93, customRetentionDays: null });
  const external = outboundForm({ mode: "external", external: { host: "h", user: "u", fromAddress: "f@g.h", hasPassword: true } });
  expect(outboundPayload(external)).toEqual({ mode: "external", external: { host: "h", port: 587, secure: false, user: "u", fromAddress: "f@g.h" } });
  expect(outboundPayload({ ...external, mode: "account", accountAddress: "a@b.c" })).toEqual({ mode: "account", accountAddress: "a@b.c" });
});
