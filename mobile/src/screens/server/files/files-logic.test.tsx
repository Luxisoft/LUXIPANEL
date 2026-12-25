// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { expect, it, vi } from "vitest";
vi.mock("react-native", () => ({ View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", FlatList: "FlatList", ActivityIndicator: "ActivityIndicator", Platform: { OS: "android" }, StyleSheet: { create: (value: unknown) => value } }));
const { empty } = vi.hoisted(() => ({ empty: (...names: string[]) => Object.fromEntries(names.map(name => [name, name])) }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("expo-clipboard", () => ({}));
vi.mock("expo-crypto", () => ({}));
vi.mock("expo-file-system", () => ({}));
vi.mock("expo-sharing", () => ({}));
vi.mock("../../../features/app/Ti", () => ({ Ti: "Ti" }));
vi.mock("../../../features/assistant/ask-assistant", () => ({}));
vi.mock("../../../components/server/Form", () => empty("Checkbox", "ConfirmDialog", "DialogFooter", "Field", "InfoBox"));
vi.mock("../../../components/server/FolderPicker", () => empty("FolderPicker"));
vi.mock("../../../components/server/ModuleLoading", () => empty("ModuleLoading"));
vi.mock("../../../components/ui/Toast", () => ({ Toast: "Toast" }));
vi.mock("../../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../../components/NativeFlowchart", () => ({}));
vi.mock("../../../components/server/TableRowMenu", () => ({}));
vi.mock("../../../components/ui/SegmentedControl", () => ({}));
vi.mock("../../../components/ui/Collapsible", () => ({}));
vi.mock("../../../lib/use-live-module-data", () => ({}));
vi.mock("../../../lib/server-media-source", () => ({}));
vi.mock("../../../components/server/badges", () => ({ pillColors: () => ({}) }));
vi.mock("../../../components/server/use-server-actions", () => ({ useServerActions: vi.fn(), sendToServer: vi.fn() }));
vi.mock("../../../components/ui/Button", () => empty("Button"));
vi.mock("../../../components/ui/FormDrawer", () => empty("FormDrawer"));
vi.mock("../../../components/ui/Input", () => empty("Input"));
vi.mock("../../../components/ui/PanelText", () => empty("PanelText"));
vi.mock("../../../components/ui/Select", () => empty("Select"));
vi.mock("../../../theme/colors", () => ({ getThemeTokens: () => ({}), withAlpha: () => "" }));
vi.mock("../../../api/serverApi", () => ({}));
vi.mock("../../main/native-module-visibility", () => ({}));
vi.mock("../module-kit", () => ({ ...empty("EmptyState", "IconAction"), usePages: vi.fn(), useModuleText: vi.fn() }));
import { diffLines, findMatches, lineRange, selectionOf } from "./files-editor-logic";
import { agentBody, groupSnippets } from "./FilesFolderActions";
import { entryMenu, filesCan, rootOf, toolMenu, type MenuContext } from "./files-menu";
import { modeRequest, symbolic, toggleBit, validMode } from "./FilesPermissions";
import { bestRoot, shareState } from "./files-dialogs";
import { imageBody } from "./files-tools";
import type { Entry } from "./files-types";
import { linkOptions } from "./FilesProjects";
import { cloneRequest, filterGitFiles, NO_EXTENSION } from "./git-logic";
import { usableProviders } from "./ProjectMapDrawer";
import { closeTab, goBack, newTab, parseTabs, visit } from "./use-folder-tabs";

const entry = (name: string, isDir = false): Entry => ({ name, path: `/srv/${name}`, type: isDir ? "dir" : "file", isDir, size: 1 });
const context = (changes: Partial<MenuContext> = {}): MenuContext => ({ can: () => true, assistant: true, expo: true, client: false, clipboard: false, ...changes });
const actions = (row: Entry, changes?: Partial<MenuContext>) => entryMenu(context(changes)).filter(item => item.applies(row)).map(item => item.action);

it("builds the row menu by type, in the order of the web, keeping owner and archive contents", () => {
  expect(actions(entry("app", true))).toEqual(["open", "project-map", "folder-snippets", "create-app", "propose-agents", "malware-scan", "cleanup", "scan-images", "copy-item", "download", "permissions", "chown", "compress", "meta", "open-agent", "history", "rename", "copy-path", "delete"]);
  expect(actions(entry("note.txt"))).toEqual(["edit", "versions", "copy-item", "download", "share", "permissions", "chown", "compress", "meta", "open-agent", "history", "rename", "copy-path", "delete"]);
  expect(actions(entry("photo.png"))).toContain("optimize-image");
  expect(actions(entry("site.zip"))).toEqual(expect.arrayContaining(["extract", "view-archive"]));
  expect(actions(entry("site.7z"))).not.toContain("extract");
  expect(actions(entry("note.txt"), { clipboard: true })).toContain("paste-item");
});
it("hides what the policy refuses and reduces the client mode", () => {
  const only = (...allowed: string[]) => ({ can: (action: string) => allowed.includes(action) });
  expect(actions(entry("note.txt"), { ...only("files.read"), assistant: false })).toEqual(["view"]);
  expect(actions(entry("app", true), { ...only("files.download"), assistant: false, expo: false })).toEqual(["open", "download"]);
  expect(actions(entry("note.txt"), { client: true })).toEqual(["view", "download", "copy-path"]);
  expect(filesCan(null, "files.delete")).toBe(true);
  expect(filesCan({ actions: ["files.read"] }, "files.delete")).toBe(false);
  expect(rootOf({ allowAll: true, defaultPath: "/srv" })).toBe("/");
  expect(rootOf({ bases: ["/srv"] })).toBe("/srv");
});
it("lists the toolbar tools like the web and leaves the advanced ones out for clients", () => {
  expect(toolMenu(context()).map(item => item.action)).toEqual(["projects", "new-file", "git", "compare", "malware", "exposure", "project-map", "history", "upload", "new-folder", "search", "replace"]);
  expect(toolMenu(context({ client: true })).map(item => item.action)).toEqual(["projects", "new-file", "upload", "new-folder", "search", "replace"]);
  expect(toolMenu(context({ can: action => action === "files.git" })).map(item => item.action)).toEqual(["git"]);
});
it("keeps folder tabs, their way back and at least one tab", () => {
  const first = newTab("/srv"), second = newTab("/etc"), state = { tabs: [first, second], active: second.id, layout: "list" as const };
  const inside = visit(state, "/etc/nginx");
  expect(inside.tabs[1]).toMatchObject({ path: "/etc/nginx", back: ["/etc"] });
  expect(inside.tabs[0]).toBe(first);
  expect(goBack(inside).tabs[1]).toMatchObject({ path: "/etc", back: [] });
  const closed = closeTab(state, second.id);
  expect(closed).toMatchObject({ tabs: [first], active: first.id });
  expect(closeTab(closed, first.id)).toBe(closed);
  expect(parseTabs('{"paths":["/a","relative",3,"/b"],"active":1,"layout":"grid"}')).toMatchObject({ layout: "grid", tabs: [{ path: "/a" }, { path: "/b" }] });
  expect(parseTabs("not json")).toBeNull();
});
it("changes one permission bit and builds the simple and the recursive request", () => {
  expect(symbolic("0755")).toBe("rwxr-xr-x");
  expect(toggleBit("644", 0, 1)).toBe("744");
  expect(toggleBit("1755", 2, 1)).toBe("1754");
  expect([validMode("640"), validMode("888"), validMode("")]).toEqual([true, false, false]);
  expect(modeRequest("/srv/a", "640", null)).toEqual({ path: "/api/files/chmod", body: { path: "/srv/a", mode: "640" } });
  expect(modeRequest("/srv/a", "755", "files")).toEqual({ path: "/api/files/chmod-recursive", body: { path: "/srv/a", fileMode: "644", dirMode: "755", applyTo: "files" } });
});
it("finds text, reports a broken expression and gives the selection its 1-based position", () => {
  const plain = { matchCase: false, wholeWord: false, regex: false };
  expect(findMatches("Año año", "año", plain).matches).toHaveLength(2);
  expect(findMatches("Foo foo", "foo", { ...plain, matchCase: true }).matches).toEqual([{ start: 4, end: 7 }]);
  expect(findMatches("cat category", "cat", { ...plain, wholeWord: true }).matches).toEqual([{ start: 0, end: 3 }]);
  expect(findMatches("a.b axb", "a.b", plain).matches).toHaveLength(1);
  expect(findMatches("a", "(", { ...plain, regex: true })).toEqual({ matches: [], invalid: true });
  expect(findMatches("ab", "x*", { ...plain, regex: true }).matches).toEqual([]);
  expect(lineRange("one\ntwo\nthree", 2)).toEqual({ start: 4, end: 7 });
  expect(selectionOf("one\ntwo", { start: 4, end: 7 })).toEqual({ startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 4, text: "two" });
  expect(selectionOf("one", { start: 1, end: 1 })).toBeUndefined();
});
it("compares line by line and skips far unchanged lines", () => {
  expect(diffLines("a\nb", "a\nb")).toEqual([]);
  expect(diffLines("a\nb\nc", "a\nx\nc").map(line => `${line.kind}:${line.text}`)).toEqual(["same:a", "del:b", "add:x", "same:c"]);
  const long = Array.from({ length: 20 }, (_, index) => `l${index}`);
  expect(diffLines(long.join("\n"), [...long, "new"].join("\n")).map(line => line.kind)).toEqual(["gap", "same", "same", "same", "add"]);
});
it("filters the changes and names the cloned folder after the repository", () => {
  const files = [{ path: "src/a.ts", y: "M" }, { path: "Makefile", untracked: true }];
  expect(filterGitFiles(files, { text: "", status: "new", extension: "" })).toEqual([files[1]]);
  expect(filterGitFiles(files, { text: "SRC", status: "", extension: "ts" })).toEqual([files[0]]);
  expect(filterGitFiles(files, { text: "", status: "", extension: NO_EXTENSION })).toEqual([files[1]]);
  expect(cloneRequest("https://example.invalid/team/site.git", "/srv/", " ", "")).toEqual({ url: "https://example.invalid/team/site.git", dest: "/srv/site", branch: undefined, credentialId: undefined });
  expect(cloneRequest("git@example.invalid:team/site.git", "/srv/x", "main", "c1")).toMatchObject({ dest: "/srv/x", branch: "main", credentialId: "c1" });
});
it("checks image values before sending them", () => {
  expect(imageBody("/a.png", "webp", "82", "", "")).toEqual({ path: "/a.png", op: "webp", quality: 82 });
  expect(imageBody("/a.png", "resize", "", "1200", "")).toEqual({ path: "/a.png", op: "resize", width: 1200 });
  expect(imageBody("/a.png", "responsive", "", "", "480, 960, x")).toEqual({ path: "/a.png", op: "responsive", widths: [480, 960] });
  expect(typeof imageBody("/a.png", "compress", "0", "", "")).toBe("string");
});
it("chooses the public root, the state of a link and the AI options", () => {
  expect(bestRoot([{ root: "/srv", domain: "a" }, { root: "/srv/web", domain: "b" }], "/srv/web/x")).toBe("/srv/web");
  expect(bestRoot([{ root: "/srv/we", domain: "a" }, { root: "/srv", domain: "b" }], "/srv/web/x")).toBe("/srv");
  expect([shareState({ id: "1", revoked: true }), shareState({ id: "2", expiresAt: "2020-01-01" }), shareState({ id: "3" })]).toEqual(["revoked", "expired", "active"]);
  const linked = { id: "1", title: "One", fileProjectRef: { targetId: "local", path: "/srv" } }, free = { id: "2", title: "Two" }, shared = { id: "3", title: "Three", relation: "shared" };
  expect(linkOptions([linked, free, shared], "local", "/srv")).toEqual({ linked, eligible: [free] });
  expect(linkOptions([linked, free], "other", "/srv").linked).toBeUndefined();
  expect(usableProviders({ providers: { claude: { mode: "cli", cli: { installed: true, loggedIn: true } }, codex: { mode: "api", api: { hasApiKey: false } } } })).toEqual(["claude"]);
  expect(agentBody({ name: " Ana ", providerId: "claude", tools: "Read, Edit", on: true })).toMatchObject({ name: "Ana", allowedTools: ["Read", "Edit"] });
  expect(agentBody({ name: "Ana", providerId: "claude", tools: " ", on: true }).allowedTools).toBeNull();
  expect(groupSnippets([{ title: "x", command: "x", tags: ["zzz"] }, { title: "y", command: "y", tags: ["zzz"] }] as never)).toEqual([{ tag: "zzz", items: [0, 1] }]);
});
