import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ api: {} as Record<string, any>, user: vi.fn(), pick: vi.fn(), call: vi.fn(), share: vi.fn(), back: null as null | (() => void) }));
vi.mock("../../hooks/useBottomInset", () => ({ useBottomInset: () => 0 }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", TextInput: "TextInput", ScrollView: "ScrollView", Image: "Image", Pressable: "Pressable", ActivityIndicator: "Spinner" }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
vi.mock("lucide-react-native", () => ({ ArrowLeft: "Icon", ChevronDown: "Icon", ChevronLeft: "Icon", ChevronRight: "Icon", Download: "Icon", FileText: "Icon", Images: "Icon", MessageCircle: "Icon", MessageCircleOff: "Icon", MessageCirclePlus: "Icon", MessagesSquare: "Icon", Paperclip: "Icon", Pencil: "Icon", Phone: "Icon", PhoneCall: "Icon", PhoneOff: "Icon", SendHorizontal: "Icon", Trash2: "Icon", User: "Icon", UsersRound: "Icon", X: "Icon" }));
vi.mock("../../lib/notifications", () => ({ loadNotifications: () => null }));
vi.mock("expo-document-picker", () => ({ getDocumentAsync: mocks.pick }));
vi.mock("expo-file-system", () => ({ Paths: { cache: "/cache" }, File: class { uri: string; size = 3; constructor(...parts: string[]) { this.uri = parts.join("/"); } async base64() { return "QUJD"; } write() {} } }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: async () => true, shareAsync: mocks.share }));
vi.mock("../../api/serverApi", () => ({ downloadServerFile: async () => new Blob(["abc"]), getDirect: () => ({ baseUrl: "https://panel.test", jwt: "jwt" }) }));
vi.mock("../../api/serverUserApi", () => ({ messagingApi: () => mocks.api, userRequest: mocks.user }));
vi.mock("../../lib/server-chat-stream", () => ({ subscribeServerChat: () => () => {} }));
vi.mock("../../lib/blob-base64", () => ({ blobToBase64: async () => "QUJD" }));
vi.mock("../../lib/server-calls", () => ({ startServerCall: mocks.call }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../lib/server-error-localization", () => ({ localizeServerError: (value: string) => value }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => ({}), withAlpha: (color: string) => color }));
vi.mock("../main/native-module-context", () => ({ NativeModuleContext: React.createContext(null), useNativeModuleVisible: () => true, useNativeModuleBack: (active: boolean, back: () => void) => { mocks.back = active ? back : null; } }));
vi.mock("../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "module" }));
vi.mock("../../components/server/Form", () => ({ Checkbox: "checkbox", Field: ({ children }: any) => children }));
vi.mock("../../components/MarkdownView", () => ({ MarkdownView: ({ text }: any) => React.createElement("Text", {}, text) }));
vi.mock("../../components/ui/Avatar", () => ({ getInitials: (name: string) => name.slice(0, 1) }));
vi.mock("../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../components/ui/IconButton", () => ({ IconButton: "Button" }));
vi.mock("../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../components/ui/SegmentedControl", () => ({ SegmentedControl: "tabs" }));
vi.mock("../../components/ui/DrawerNav", () => ({ DRAWER_NAV_CLEARANCE: 80 }));
vi.mock("../../components/ui/ModuleUi", () => ({ moduleInputMetrics: {} }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/ConfirmationModal", () => ({ ConfirmationModal: ({ visible, ...props }: any) => visible ? React.createElement("confirm", props) : null }));
vi.mock("../../components/ui/FormDrawer", () => ({ FormDrawer: ({ visible, children, footer, title }: any) => visible ? React.createElement("drawer", { title }, children, footer) : null }));
vi.mock("../../components/ui/FormSheet", () => ({ FormSheet: ({ visible, children, title }: any) => visible ? React.createElement("sheet", { title }, children) : null }));
vi.mock("./messaging/ChatPreferenceFields", () => ({ ChatPreferenceFields: () => null }));

import { NativeMessagingScreen } from "./NativeMessagingScreen";
import { serverUserText } from "../../i18n/server-user-messages";
import { publishChatPreferences } from "../../lib/chat-activity";
import { CHAT_DEFAULTS } from "../../lib/use-server-preferences";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const message = (id: string, from: string, body: string, extra = {}) => ({ id, convId: "dm1", from, body, createdAt: "2026-12-20T10:00:00Z", ...extra });
const photo = { id: "f1", name: "foto.png", mimeType: "image/png" };
const attachLabel = serverUserText("es")("chat.attach");
let tree: ReactTestRenderer;
beforeEach(async () => {
  mocks.user.mockImplementation(async (_id: string, _method: string, path: string) => path === "/api/preferences" ? { username: "me" } : CHAT_DEFAULTS);
  Object.assign(mocks.api, {
    conversations: vi.fn(async () => [
      { id: "dm1", kind: "dm", displayTitle: "Ana", otherUser: "ana", members: ["me", "ana"], unread: true, lastMessagePreview: "hola" },
      { id: "g1", kind: "group", displayTitle: "Soporte", members: ["me", "ana", "luis"], unread: false },
    ]),
    directory: vi.fn(async () => ({ users: [{ username: "me", displayName: "Yo" }, { username: "ana", displayName: "Ana" }, { username: "luis", displayName: "Luis", online: true }], groups: [{ name: "devs", members: ["luis"] }] })),
    messages: vi.fn(async () => [message("m1", "ana", "hola", { attachments: [photo] }), message("m2", "me", "buenas")]),
    read: vi.fn(async () => {}),
    create: vi.fn(async () => ({ id: "dm1", kind: "dm", displayTitle: "Ana", members: [] })),
    send: vi.fn(async (_id: string, body: string) => message("m3", "me", body)),
    edit: vi.fn(async (_id: string, id: string, body: string) => message(id, "me", body, { editedAt: "2026-12-20T10:05:00Z" })),
    remove: vi.fn(async (_id: string, id: string) => message(id, "me", "", { deletedAt: "2026-12-20T10:06:00Z" })),
    attachments: vi.fn(async () => [{ ...photo, from: "ana", createdAt: "2026-12-20T10:00:00Z" }, { id: "f2", name: "acta.pdf", mimeType: "application/pdf", from: "me", createdAt: "2026-12-20T10:00:00Z" }]),
    transcript: vi.fn(),
    activeCall: vi.fn(async () => null),
  });
  await act(async () => { tree = create(<NativeMessagingScreen panelId="srv" token="" onBack={() => {}} />); });
});
afterEach(async () => { await act(async () => tree.unmount()); vi.clearAllMocks(); });

const screen = () => tree.root.findByType("module" as any);
const byLabel = (label: string, root: ReactTestInstance = tree.root) => root.findAll(node => typeof node.type === "string" && (node.props.accessibilityLabel === label || node.props.label === label || String(node.props.accessibilityLabel ?? "").startsWith(`${label}, `)));
const press = async (label: string) => act(async () => { await byLabel(label)[0].props.onPress(); });
const texts = (root: ReactTestInstance = tree.root) => root.findAll(node => node.type === ("Text" as any)).map(node => [node.props.children].flat().join(""));
const openAna = () => press("Ana");
const composer = () => tree.root.findByProps({ testID: "message-composer" });

it("splits people and groups, with unread counts and the actions in the title bar", async () => {
  expect(screen().props.fill).toBe(true);
  expect(screen().props.tabs.map((tab: any) => [tab.key, tab.count])).toEqual([["people", 1], ["groups", undefined]]);
  expect(screen().props.settingsPages).toHaveLength(1);
  expect(texts()).toEqual(expect.arrayContaining(["Ana", "Luis"]));
  expect(texts()).not.toContain("Soporte");
  await act(async () => screen().props.onTabChange("groups"));
  expect(texts()).toEqual(expect.arrayContaining(["Soporte", "devs"]));
  expect(texts()).not.toContain("Ana");
  await act(async () => screen().props.titleAction.onPress());
  expect(tree.root.findAllByType("drawer" as any)).toHaveLength(1);
});

it("opens a chat, marks it read and goes back to the list with Back", async () => {
  await openAna();
  expect(mocks.api.read).toHaveBeenCalledWith("dm1");
  expect(screen().props.tabs).toEqual([]);
  expect(tree.root.findAllByProps({ testID: "bubble-mine" }).length).toBeGreaterThan(0);
  expect(tree.root.findAllByProps({ testID: "bubble-other" }).length).toBeGreaterThan(0);
  await act(async () => mocks.back!());
  expect(tree.root.findAllByProps({ testID: "message-thread" })).toHaveLength(0);
  expect(screen().props.tabs[0].count).toBeUndefined();
});

it("sends, edits and deletes a message", async () => {
  await openAna();
  const input = () => composer().findByType("TextInput" as any);
  await act(async () => input().props.onChangeText("nuevo"));
  await press("Enviar");
  expect(mocks.api.send).toHaveBeenCalledWith("dm1", "nuevo", []);
  expect(texts()).toContain("nuevo");
  expect(input().props.value).toBe("");

  await press("Editar");
  await act(async () => tree.root.findByType("drawer" as any).findByType("TextInput" as any).props.onChangeText("corregido"));
  await act(async () => tree.root.findByType("drawer" as any).findByType("Button" as any).props.onPress());
  expect(mocks.api.edit).toHaveBeenCalledWith("dm1", "m2", "corregido");
  expect(texts()).toContain("corregido");

  await press("Eliminar");
  expect(mocks.api.remove).not.toHaveBeenCalled();
  await act(async () => tree.root.findByType("confirm" as any).props.onConfirm());
  expect(mocks.api.remove).toHaveBeenCalledWith("dm1", "m2");
  expect(texts()).not.toContain("corregido");
});

it("keeps the text and files when sending fails", async () => {
  mocks.api.send.mockRejectedValueOnce(new Error("sin conexión"));
  mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: "a.txt", uri: "a", size: 3, mimeType: "text/plain" }] });
  await openAna();
  await press(attachLabel);
  await act(async () => composer().findByType("TextInput" as any).props.onChangeText("nuevo"));
  await press("Enviar");
  expect(mocks.api.send).toHaveBeenCalledWith("dm1", "nuevo", [{ name: "a.txt", mimeType: "text/plain", dataBase64: "QUJD" }]);
  expect(screen().props.error).toBe("sin conexión");
  expect(composer().findByType("TextInput" as any).props.value).toBe("nuevo");
  expect(texts(composer())).toContain("a.txt");
});

it("rejects a file over the limit and ignores a cancelled picker", async () => {
  await openAna();
  mocks.pick.mockResolvedValueOnce({ canceled: true });
  await press(attachLabel);
  expect(screen().props.error).toBe("");
  mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ name: "grande.zip", uri: "g", size: 16_000_000 }] });
  await press(attachLabel);
  expect(screen().props.error).toContain("grande.zip");
  expect(texts(composer())).not.toContain("grande.zip");
});

it("lists the files of the conversation, previews images and starts a call", async () => {
  await openAna();
  const [call, files] = tree.root.findByProps({ testID: "message-thread" }).findAllByType("Button" as any);
  await act(async () => files.props.onPress());
  const drawer = tree.root.findByType("drawer" as any);
  expect(drawer.findByType("tabs" as any).props.items.map((item: any) => item.count)).toEqual([1, 0, 0, 1, 0, 0]);
  await act(async () => byLabel("foto.png", drawer)[0].props.onPress());
  expect(tree.root.findByType("sheet" as any).props.title).toBe("foto.png");
  await act(async () => call.props.onPress());
  expect(mocks.call).toHaveBeenCalledWith("srv", "dm1");
});

it("applies the preferences saved while the module is open", async () => {
  const size = () => tree.root.findAllByProps({ testID: "message-thread" })[0].props;
  await openAna();
  await act(async () => publishChatPreferences("srv", { ...CHAT_DEFAULTS, appearance: { ...CHAT_DEFAULTS.appearance, fontSize: "lg" } }));
  expect(size()).toBeTruthy();
  expect(tree.root.findAll(node => node.props.fontSize === 18).length).toBeGreaterThan(0);
});

it("shows a live call in the thread and in its row", async () => {
  mocks.api.activeCall.mockResolvedValue({ id: "c1", convId: "dm1", state: "active", kind: "dm", startedBy: "ana", participants: [{ id: "ana", state: "joined" }, { id: "me", state: "ringing" }], translation: { enabled: false } });
  await openAna();
  await press("Llamada en curso · 1 · Unirse");
  expect(mocks.call).toHaveBeenCalledWith("srv", "dm1");
  await act(async () => mocks.back!());
  expect(byLabel("Ana, hola, Llamada en curso").length).toBeGreaterThan(0);
});
