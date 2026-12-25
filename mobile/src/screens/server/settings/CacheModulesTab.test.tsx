import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ call: vi.fn(), saved: vi.fn(), failed: vi.fn(), modules: vi.fn() }));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("lucide-react-native", () => ({ ChevronDown: "Icon", ChevronRight: "Icon" }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: mocks.call, unwrap: (res: any) => res?.data }));
vi.mock("../../../hooks/useServerApi", () => ({ runServerMutation: async (_p: string, _t: string, op: () => Promise<any>) => op() }));
vi.mock("../../../components/server/ModuleLoading", () => ({ ModuleLoading: "Loading" }));
vi.mock("../../../components/server/Form", () => ({ InfoBox: "Info" }));
vi.mock("../../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("./settings-types", () => ({ fmtBytes: (n: number) => `${n} B` }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string, params: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_m, key) => String(params[key])) }));
import { cacheAge, CacheModulesTab } from "./CacheModulesTab";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const row = (module: string, collection: string) => ({ module, collection, enabled: collection !== "off", intervalSeconds: 300, panelMetrics: { hitRatio: 0.5, observed: 4 } });
const view = (refreshKey: number) => <CacheModulesTab panelId="srv" token="t" tokens={{} as any} refreshKey={refreshKey} onSaved={mocks.saved} onError={mocks.failed} onOpenModules={mocks.modules} />;
const inputs = () => tree.root.findAllByType("Input" as any), buttons = () => tree.root.findAllByType("Button" as any);
beforeEach(async () => {
  vi.clearAllMocks();
  mocks.call.mockImplementation(async (_p, _t, method) => method === "GET" ? { ok: true, data: [row("web", "sites"), row("mail", "boxes"), row("mail", "off")] } : { ok: true, data: {} });
  await act(async () => { tree = create(view(0)); });
});
afterEach(async () => { await act(async () => tree.unmount()); });
const open = (module: string) => act(async () => tree.root.findByProps({ accessibilityLabel: module }).props.onPress());

it("groups the collections and shows them on demand", async () => {
  expect(tree.root.findAllByType("Pressable" as any).map((node) => node.props.accessibilityLabel)).toEqual(["mail", "web"]);
  expect(JSON.stringify(tree.toJSON())).toContain("1 de 2 colecciones activas");
  expect(inputs()).toHaveLength(0);
  await open("mail"); expect(inputs()).toHaveLength(2); expect(JSON.stringify(tree.toJSON())).toContain("50%");
});
it("offers saving only while it changed, within the allowed range", async () => {
  await open("web"); expect(buttons()).toHaveLength(0);
  await act(async () => inputs()[0]!.props.onChangeText("5")); expect(buttons()).toHaveLength(1);
  await act(async () => buttons()[0]!.props.onPress());
  expect(mocks.call).toHaveBeenLastCalledWith("srv", "t", "PUT", "/api/admin/cache-modules/web/sites", { intervalSeconds: 30 });
  expect(inputs()[0]!.props.value).toBe("30"); expect(buttons()).toHaveLength(0); expect(mocks.saved).toHaveBeenCalledWith("web/sites actualizado");
});
it("keeps what was typed when saving fails or the list is refreshed", async () => {
  await open("web"); await act(async () => inputs()[0]!.props.onChangeText("90"));
  mocks.call.mockResolvedValueOnce({ ok: false, error: "no" });
  await act(async () => buttons()[0]!.props.onPress()); expect(mocks.failed).toHaveBeenCalledWith("no");
  await act(async () => tree.update(view(1))); expect(inputs()[0]!.props.value).toBe("90");
  mocks.call.mockResolvedValueOnce({ ok: false }); await act(async () => tree.update(view(2)));
  expect(tree.root.findAllByType("Info" as any)).toHaveLength(1); expect(inputs()).toHaveLength(1);
});
it("tells the age of a copy", () => {
  const now = 1_000_000_000;
  expect([null, 999_990, 999_400, 990_000, 700_000].map((at) => cacheAge(at, now))).toEqual(["—", "hace 10s", "hace 10m", "hace 2h", "hace 3d"]);
});
it("opens the modules from its explanation", async () => {
  await act(async () => tree.root.findByProps({ accessibilityRole: "link" }).props.onPress()); expect(mocks.modules).toHaveBeenCalledOnce();
});
