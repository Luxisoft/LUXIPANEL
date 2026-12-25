import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import { lightTokens } from "../../theme/colors";

const rows = [
  { id: "n1", source: "ai", severity: "info", title: "Tarea completa", message: "Lista", read: false, createdAt: "2026-10-05T12:00:00Z" },
  { id: "n2", source: "system", severity: "error", title: "Disco lleno", message: "Libera espacio", read: true, createdAt: "2026-10-05T12:00:00Z" },
];
const mocks = vi.hoisted(() => ({
  list: vi.fn(), markRead: vi.fn(), readAll: vi.fn(), remove: vi.fn(), clear: vi.fn(), search: vi.fn(), user: vi.fn(), call: vi.fn(),
  watcher: null as null | { status: (value: string) => void; event: (type: string) => void }, release: vi.fn(),
}));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", ScrollView: "ScrollView", TextInput: "TextInput", ActivityIndicator: "Spinner", Image: "Image", Linking: { openURL: vi.fn() } }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }) }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Ti" }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../components/MarkdownView", () => ({ MarkdownView: "Markdown" }));
vi.mock("../../lib/server-data-events", () => ({ listenServerData: (_id: string, _keys: string[], _reload: unknown, watcher: any) => { mocks.watcher = watcher; return mocks.release; } }));
vi.mock("../../api/serverApi", () => ({ callServerApi: mocks.call, serverNotificationsApi: mocks }));
vi.mock("../../api/serverUserApi", () => ({ userRequest: mocks.user }));
vi.mock("../../api/client", () => ({ luxAssistantProxy: mocks.search }));
import { WorkspaceNotifications } from "./WorkspaceNotifications";
import { WorkspaceSearch } from "./WorkspaceSearch";
import { WorkspaceVersions } from "./WorkspaceVersions";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.clearAllMocks(); });
const props = { panelId: "server", token: "session", language: "es", colors: lightTokens, onClose: vi.fn() };
const byLabel = (label: string) => tree!.root.findAllByType("Pressable" as any).find(node => node.props.accessibilityLabel === label)!;
const texts = () => tree!.root.findAllByType("Text" as any).flatMap(node => node.children).filter(value => typeof value === "string");

it("filters, reads, removes and clears notifications, showing the real channel state", async () => {
  const ok = { ok: true, status: 200 };
  mocks.list.mockResolvedValue({ ...ok, data: { ok: true, data: rows, unread: 1 } });
  for (const mock of [mocks.markRead, mocks.readAll, mocks.remove, mocks.clear]) mock.mockResolvedValue(ok);
  const onCount = vi.fn(), onOpen = vi.fn();
  await act(async () => { tree = create(<WorkspaceNotifications {...props} onCount={onCount} onOpen={onOpen}/>); });
  expect(onCount).toHaveBeenLastCalledWith(1);
  expect(texts()).toContain("Conectando...");
  await act(async () => mocks.watcher!.status("open"));
  expect(texts()).toContain("En vivo");
  await act(async () => mocks.watcher!.event("ui:notifications-changed"));
  expect(mocks.list).toHaveBeenCalledTimes(2);
  await act(async () => byLabel("Seguridad").props.onPress());
  expect(texts()).toContain("Sin notificaciones en este filtro.");
  await act(async () => byLabel("Todo").props.onPress());
  await act(async () => byLabel("Tarea completa").props.onPress());
  expect(mocks.markRead).toHaveBeenCalledWith("server", "session", "n1");
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
  expect(onCount).toHaveBeenLastCalledWith(0);
  await act(async () => byLabel("Eliminar notificación").props.onPress());
  expect(mocks.remove).toHaveBeenCalledWith("server", "session", "n1");
  mocks.clear.mockResolvedValueOnce({ ok: false, status: 500 });
  await act(async () => byLabel("Vaciar").props.onPress());
  // The server refused: the list comes back from the server.
  expect(mocks.list).toHaveBeenCalledTimes(3);
  expect(texts()).toContain("Disco lleno");
});

it("searches modules everywhere and conversations only in the selected project", async () => {
  mocks.search.mockResolvedValue({ items: [{ id: "c1", title: "Servidor de prueba" }] });
  const onModule = vi.fn(), onConversation = vi.fn();
  await act(async () => { tree = create(<WorkspaceSearch {...props} scope={{ label: "Tienda", projectIds: ["p", "hijo"] }} modules={[{ id: "files", label: "Archivos", kind: "module", moduleId: "files" }]} onModule={onModule} onConversation={onConversation}/>); });
  await act(async () => tree!.root.findByType("TextInput" as any).props.onChangeText("Archivos"));
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 350)); });
  expect(mocks.search).toHaveBeenCalledWith("server", "session", "GET", expect.stringContaining("projectIds=p%2Chijo"));
  expect(texts()).toContain("Conversaciones · Tienda");
  const results = tree!.root.findAllByType("Pressable" as any).filter(node => !node.props.accessibilityLabel);
  await act(async () => results[0]!.props.onPress());
  expect(onModule).toHaveBeenCalledWith("files", undefined);
  await act(async () => results[1]!.props.onPress());
  expect(onConversation).toHaveBeenCalledWith("c1");
});

it("installs the pending version only after the preflight allows it", async () => {
  let ready = false;
  const status = { updateAvailable: true, canInstall: true, currentVersion: "2.1.2", latest: { tag: "v2.2.0", name: "", notes: "Novedades", publishedAt: null }, releases: [{ tag: "v2.2.0", name: "", notes: "Novedades", publishedAt: null }], branches: [] };
  mocks.user.mockImplementation(async (_id: string, _method: string, path: string) => {
    if (path.startsWith("/api/ui/releases?") || path === "/api/ui/releases") return status;
    if (path.endsWith("/preflight")) return ready ? { ok: true } : { ok: false, reason: "assistant-active" };
    if (path.endsWith("/contributors")) return { items: [], unavailable: false };
    if (path === "/api/ui/community") return { items: [], unread: 0 };
    return { ...status.latest, url: "", comments: [], commentsUnavailable: false, translation: "translated" };
  });
  mocks.call.mockResolvedValue({ ok: true, status: 200 });
  await act(async () => { tree = create(<WorkspaceVersions {...props} onStatus={vi.fn()}/>); });
  await act(async () => byLabel("Actualizar a v2.2.0").props.onPress());
  expect(mocks.call).not.toHaveBeenCalled();
  expect(texts()).toContain("Hay una tarea del asistente en curso. Espera a que termine antes de actualizar.");
  ready = true;
  await act(async () => byLabel("Actualizar a v2.2.0").props.onPress());
  expect(mocks.call).toHaveBeenCalledWith("server", "", "POST", "/api/admin/system/releases/install", { tag: "v2.2.0" });
});
