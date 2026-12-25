// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { api, part } = vi.hoisted(() => ({ api: vi.fn(), part: (...names: string[]) => Object.fromEntries(names.map(name => [name, name])) }));
let policy: Record<string, unknown>, refuse = "";
vi.mock("react-native", () => ({ View: "View", Text: "Text", ActivityIndicator: "ActivityIndicator", Platform: { OS: "android" }, StyleSheet: { create: (value: unknown) => value } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => {} } }));
vi.mock("expo-clipboard", () => ({ setStringAsync: async () => true }));
vi.mock("expo-file-system", () => ({}));
vi.mock("expo-sharing", () => ({}));
vi.mock("../../../api/serverApi", () => ({ callServerApi: api, unwrap: (reply: any) => reply.data, withFreshGateway: (run: any) => run(), downloadServerFile: vi.fn() }));
vi.mock("../../../components/server/Form", () => part("ConfirmDialog"));
vi.mock("../../../components/server/ModuleDeps", () => part("ModuleDeps"));
vi.mock("../../../components/server/ServerDataTable", () => part("ServerDataTable"));
vi.mock("../../../components/server/ServerModuleScreen", () => part("ServerModuleScreen"));
vi.mock("../../../components/server/badges", () => ({ pillColors: () => ({}) }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../../components/ui/Toast", () => ({ Toast: "Toast" }));
vi.mock("../../../components/ui/ConfirmationModal", () => ({ ConfirmationModal: "ConfirmationModal" }));
vi.mock("../../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../../features/app/Ti", () => ({ Ti: "Ti" }));
vi.mock("../../../features/assistant/ask-assistant", () => ({ askAssistant: vi.fn() }));
vi.mock("../../../lib/session-claims", () => ({ sessionClaims: () => ({ admin: true }) }));
vi.mock("../../../lib/use-live-module-data", () => ({ useLiveModuleData: vi.fn() }));
vi.mock("../../main/native-module-visibility", async () => ({ NativeModuleContext: (await import("react")).createContext(null), useNativeModuleVisible: () => true }));
vi.mock("../module-kit", async () => { const { nativeText } = await import("../../../i18n/native-text"); return { ...part("EmptyState", "IconAction"), useModuleText: () => ({ language: "es", tokens: {}, t: nativeText }) }; });
vi.mock("./files-dialogs", () => part("ArchiveContentsDialog", "MetaDialog", "NameDialog", "OpDialog", "ShareDialog"));
vi.mock("./FilesEditor", () => part("FilesEditor"));
vi.mock("./FilesFolderActions", () => part("CreateAppDrawer", "FolderSnippetsDrawer", "ProposeAgentsDrawer"));
vi.mock("./FilesGit", () => part("FilesGit"));
vi.mock("./FilesGrid", () => ({ ...part("EntryIcon", "FilesGrid"), gitColor: () => "" }));
vi.mock("./FilesHistory", () => part("CompareDrawer", "HistoryDrawer", "VersionsDrawer"));
vi.mock("./FilesMedia", () => part("MediaViewer"));
vi.mock("./FilesPermissions", () => part("PermissionsDrawer"));
vi.mock("./FilesProjects", () => part("FilesProjects"));
vi.mock("./FilesReplace", () => part("ReplaceDrawer", "SearchDrawer"));
vi.mock("./FilesSettings", () => ({ filesSettingsPages: () => [] }));
vi.mock("./FilesToolbar", () => part("FolderTabs", "PathBar", "ViewBar"));
vi.mock("./files-tools", () => part("CleanupDrawer", "ExposureDrawer", "ImagesDrawer", "SecurityDrawer"));
vi.mock("./FilesUpload", () => ({ UploadProgress: "UploadProgress", useUploads: () => ({ items: [], start: vi.fn(), clear: vi.fn() }) }));
vi.mock("./ProjectMapDrawer", () => part("ProjectMapDrawer"));
import { FilesScreen } from "./FilesScreen";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const entries = [{ name: "note.txt", type: "file", size: 3 }, { name: "app", type: "dir", size: 0 }, { name: ".env", type: "file", size: 1 }, { name: "photo.png", type: "file", size: 9 }];
const one = (name: string) => tree.root.findByType(name as any).props as any;
const all = (name: string) => tree.root.findAllByType(name as any);
const calls = (method: string) => api.mock.calls.filter(call => call[2] === method);
const open = async () => { await act(async () => { tree = create(<FilesScreen panelId="box" token="session" onBack={() => {}} />); }); await act(async () => {}); };
const row = (name: string) => one("ServerDataTable").rows.find((item: any) => item.name === name);
beforeEach(() => {
  policy = { defaultPath: "/srv", bases: ["/srv"] }; refuse = "";
  api.mockReset().mockImplementation(async (_panel, _token, method, path) => {
    if (refuse && method === refuse) return { ok: false, status: 500, error: "Fixture refused" };
    if (path.startsWith("/api/files/allowed-bases")) return { ok: true, data: policy };
    if (path.startsWith("/api/files/list")) return { ok: true, data: entries };
    return { ok: true, data: {} };
  });
});
afterEach(async () => { await act(async () => tree.unmount()); });

it("shows only the name by default, folders first and hidden files apart", async () => {
  await open();
  const table = one("ServerDataTable");
  expect(table.rows.map((item: any) => item.name)).toEqual(["app", "note.txt", "photo.png"]);
  expect(table.columns.map((column: any) => [column.id, !!column.defaultHidden])).toEqual([["name", false], ["type", true], ["size", true], ["owner", true], ["group", true], ["modified", true], ["perms", true]]);
  expect(table.bulkActions.map((action: any) => action.label)).toEqual(["Descargar ZIP", "Comprimir ZIP", "Eliminar"]);
});
it("follows the policy in columns and bulk actions", async () => {
  policy.actions = ["files.read", "files.col.size", "files.download"];
  await open();
  const table = one("ServerDataTable");
  expect(table.columns.map((column: any) => column.id)).toEqual(["name", "size"]);
  expect(table.bulkActions.map((action: any) => action.id)).toEqual(["download"]);
  expect(table.rowActions.some((action: any) => action.id === "any:delete")).toBe(false);
});
it("opens a folder in place, an image in the viewer and text in the editor", async () => {
  await open();
  await act(async () => one("ServerDataTable").onRowPress(row("photo.png")));
  expect(one("MediaViewer").start.name).toBe("photo.png");
  await act(async () => one("ServerDataTable").onRowPress(row("note.txt")));
  expect(one("FilesEditor").visible).toBe(true);
  await act(async () => one("ServerDataTable").onRowPress(row("app")));
  expect(one("PathBar")).toMatchObject({ path: "/srv/app", canBack: true });
  await act(async () => one("PathBar").onBack());
  expect(one("PathBar")).toMatchObject({ path: "/srv", canBack: false });
});
it("asks before deleting and sends one request for each item", async () => {
  await open();
  await act(async () => one("ServerDataTable").bulkActions[2].open([row("app"), row("note.txt")]));
  expect(calls("DELETE")).toHaveLength(0);
  expect(one("ConfirmDialog").message).toBe("¿Eliminar 2 elemento(s) seleccionado(s)?");
  await act(async () => one("ConfirmDialog").onConfirm());
  expect(calls("DELETE").map(call => [call[3], call[4]])).toEqual([["/api/files", { path: "/srv/app", recursive: true }], ["/api/files", { path: "/srv/note.txt", recursive: false }]]);
});
it("brings the row back when the server refuses to delete it", async () => {
  await open();
  await act(async () => one("ServerDataTable").onRowAction("any:delete", row("note.txt")));
  refuse = "DELETE";
  await act(async () => one("ConfirmDialog").onConfirm());
  expect(row("note.txt")).toBeDefined();
});
it("copies a file and pastes it in another folder", async () => {
  await open();
  await act(async () => one("ServerDataTable").onRowAction("any:copy-item", row("note.txt")));
  await act(async () => one("ServerDataTable").onRowAction("dir:paste-item", row("app")));
  expect(calls("POST").filter(call => call[3] === "/api/files/copy").map(call => call[4])).toEqual([{ from: "/srv/note.txt", to: "/srv/app/note.txt" }]);
});
it("opens every tool in its own drawer", async () => {
  await open();
  for (const [action, name] of [["git", "FilesGit"], ["malware", "SecurityDrawer"], ["exposure", "ExposureDrawer"], ["compare", "CompareDrawer"], ["history", "HistoryDrawer"], ["replace", "ReplaceDrawer"], ["project-map", "ProjectMapDrawer"]]) {
    await act(async () => one("ViewBar").onTool(action));
    expect(all(name), action).toHaveLength(1);
  }
  await act(async () => one("ViewBar").onTool("projects"));
  expect(all("FilesProjects")).toHaveLength(1);
});
