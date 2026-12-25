import { expect, it, vi } from "vitest";
vi.mock("../../api/serverApi", () => ({ callServerApi: vi.fn() }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
import { boundsOf, colorOf, FRONT, graphApi, graphTool, indexLabel, matches, nodeAt, projectIndexes, projectNodes, rootProjects } from "./codebase-graph/graph-model";
import { buildCancellable, buildHasLogs, filterBuilds, filterLogs, NO_BUILD_FILTERS, storeRows } from "./expo/expo-types";
import { moduleActionApplies } from "./module-dev/module-types";
import { canWriteIn, linkedNote, newNotePath, treeRows, vaultStatus } from "./obsidian/note-tree";
import { absoluteReadme, DEFAULTS, hasUpdate, repoQuery, searchPath } from "./repository-store/repo-query";
import { callServerApi } from "../../api/serverApi";
import { parseSignals } from "./alerts/alert-types";

const call = vi.mocked(callServerApi);
const node = (id: number, x: number, y: number, z = 0) => ({ id, x, y, z, name: `fn${id}`, label: "Function" });

it("offers the projects without a visible parent and only their own indexes", () => {
  const projects = [{ id: "b", title: "Beta", path: "/srv/beta/" }, { id: "c", title: "Child", path: "/srv/beta/app", parentId: "b" }, { id: "a", title: "Alpha", parentId: "hidden" }];
  expect(rootProjects(projects).map(item => item.id)).toEqual(["a", "b"]);
  const indexes = [{ name: "app", root_path: "/srv/beta/app" }, { name: "other", root_path: "/srv/beta-old" }, { name: "root", root_path: "/srv/beta" }];
  const own = projectIndexes(projects[0], indexes);
  expect(own.map(item => item.name)).toEqual(["root", "app"]);
  expect(own.map(item => indexLabel(projects[0], item))).toEqual(["Beta", "app"]);
  expect(projectIndexes({ id: "x", title: "X" }, indexes)).toEqual([]);
});
it("fits the graph in the screen, keeps the centre when turning and finds the touched node", () => {
  const nodes = [node(1, -10, 0), node(2, 10, 0), node(3, 0, 0)], bounds = boundsOf(nodes);
  const front = projectNodes(nodes, bounds, FRONT, 200, 400);
  expect(front[2]).toEqual({ x: 100, y: 200 });
  expect(front.every(point => point.x >= 0 && point.x <= 200)).toBe(true);
  expect(front[0].x).toBeLessThan(front[1].x);
  const back = projectNodes(nodes, bounds, { ...FRONT, yaw: Math.PI }, 200, 400);
  expect(back[0].x).toBeGreaterThan(back[1].x);
  expect(nodeAt(front, front[1].x + 5, front[1].y)).toBe(1);
  expect(nodeAt(front, 100, 20)).toBe(-1);
  expect(boundsOf([]).radius).toBe(1);
  expect(colorOf("Function")).toBe(colorOf("Function"));
  expect(matches({ ...node(1, 0, 0), file_path: "src/App.tsx" }, "app.TSX")).toBe(true);
});
it("reads the graph service as the web does and treats another page as unavailable", async () => {
  call.mockResolvedValueOnce({ ok: true, status: 200, data: { result: { content: [{ text: '{"projects":[]}' }] } } });
  expect((await graphTool("p", "t", "list_projects", {})).data).toEqual({ projects: [] });
  expect(call).toHaveBeenLastCalledWith("p", "t", "POST", "/cgraph/rpc", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_projects", arguments: {} } });
  call.mockResolvedValueOnce({ ok: true, status: 200, data: "<html></html>" });
  expect((await graphApi("p", "t", "GET", "api/processes")).ok).toBe(false);
  call.mockResolvedValueOnce({ ok: true, status: 200, data: { error: "no" } });
  expect((await graphApi("p", "t", "GET", "api/processes")).ok).toBe(false);
});
it("asks GitHub what the web asks", () => {
  expect(repoQuery("owner/repo", "web", "cms", false)).toBe("repo:owner/repo");
  expect(repoQuery("@owner", "all", "", false)).toBe("user:owner");
  expect(repoQuery("", "all", "", false)).toBe("stars:>500 archived:false");
  expect(repoQuery("panel", "web", "cms", true)).toBe("panel topic:cms");
  expect(searchPath("", "ai", "", DEFAULTS, "stars_asc", 2)).toBe("/api/repository-store/search?q=topic%3Aai%20stars%3A%3E40%20archived%3Afalse&per_page=36&page=2&sort=stars&order=asc");
  const clone = { id: "1", fullName: "a/b", path: "/a", checkedAt: "2026-12-01", behind: 2 };
  expect([clone, { ...clone, dirty: true }, { ...clone, ahead: 1 }, { ...clone, checkedAt: null }].map(hasUpdate)).toEqual([true, false, false, false]);
  expect(absoluteReadme('<img src="./a.png"><a href="docs/x.md"></a><a href="#top"></a>', "a/b", "main")).toBe('<img src="https://raw.githubusercontent.com/a/b/main/a.png"><a href="https://github.com/a/b/blob/main/docs/x.md"></a><a href="#top"></a>');
});
it("filters builds and logs and lists every store credential", () => {
  const builds = [{ id: "1", status: "finished", platform: "IOS", createdAt: "2026-12-01T12:00:00Z" }, { id: "2", status: "new", platform: "ANDROID", createdAt: "2026-12-05T12:00:00Z" }] as any[];
  expect(filterBuilds(builds, { ...NO_BUILD_FILTERS, platform: "IOS" }).map(item => item.id)).toEqual(["1"]);
  expect(filterBuilds(builds, { ...NO_BUILD_FILTERS, from: new Date("2026-12-03T12:00:00Z") }).map(item => item.id)).toEqual(["2"]);
  expect(builds.map(buildHasLogs)).toEqual([true, false]);
  expect(builds.map(buildCancellable)).toEqual([false, true]);
  const lines = [{ phase: "INSTALL", level: 30, msg: "ok" }, { phase: "BUILD", level: 50, msg: "Broken" }];
  expect(filterLogs(lines, "", true)).toEqual([lines[1]]);
  expect(filterLogs(lines, "install", false)).toEqual([lines[0]]);
  const rows = storeRows({ google: { cloudKeys: [{ clientEmail: "a@b" }], localFile: true }, apple: { projectFile: { path: "AuthKey.p8", keyId: "K", issuerId: "I" } } } as any);
  expect(rows.map(row => [row.platform, row.source, row.detail])).toEqual([["Google Play", "EAS", "a@b"], ["Google Play", "Panel", "google-service-account.json (sin asignar)"], ["App Store Connect", "Proyecto", "Key K · Issuer I"]]);
});
it("offers each module action only in the state that allows it", () => {
  const row = (reviewStatus: string) => ({ code: "demo", reviewStatus });
  expect(["enviado", "correccion", "publico", "inactivo"].map(state => ["resubmit", "unpublish", "republish"].filter(action => moduleActionApplies(action, row(state), false)))).toEqual([[], ["resubmit"], ["unpublish"], ["republish"]]);
  expect(["checks", "test", "preview"].some(action => moduleActionApplies(action, row("publico"), false))).toBe(false);
  expect(moduleActionApplies("preview", row("publico"), true)).toBe(true);
});
it("orders the vault, follows links and respects read-only vaults", () => {
  const notes = [{ path: "b.md", name: "b.md" }, { path: "Ideas/a.md", name: "a.md", canWrite: false }];
  expect(treeRows({ folders: ["Ideas", "Archivo"], notes }, new Set()).map(row => row.path)).toEqual(["Archivo", "Ideas", "Ideas/a.md", "b.md"]);
  expect(treeRows({ notes }, new Set(["Ideas"])).map(row => row.path)).toEqual(["Ideas", "b.md"]);
  expect(linkedNote("A|alias", notes).note?.path).toBe("Ideas/a.md");
  expect(linkedNote("ideas/a#part", notes).note?.path).toBe("Ideas/a.md");
  expect(linkedNote("none", notes)).toEqual({ name: "none", note: undefined });
  expect(["/Ideas/x", "x.canvas", " "].map(newNotePath)).toEqual(["Ideas/x.md", "x.canvas", ""]);
  const vault = { id: "1", name: "v", path: "/v" };
  expect([null, { ...vault, exists: false }, { ...vault, canWrite: false }, vault].map(item => [vaultStatus(item), canWriteIn(item)])).toEqual([["Sin vault", false], ["No disponible", false], ["Solo lectura", false], ["Disponible", true]]);
});
it("sends at most sixteen alert labels", () => {
  expect(parseSignals(" deploy, ,critico ")).toEqual(["deploy", "critico"]);
  expect(parseSignals(Array.from({ length: 20 }, (_, i) => i).join())).toHaveLength(16);
});
