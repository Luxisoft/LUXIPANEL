import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ admin: true, call: vi.fn(), data: {} as Record<string, unknown>, view: undefined as string | undefined }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("react-native", () => ({ View: "View", ScrollView: "ScrollView", Pressable: "Pressable", ActivityIndicator: "Spinner", Linking: {}, Platform: { OS: "android" }, StyleSheet: { create: (value: unknown) => value } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => {} } }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../components/ui/DateTimeField", () => ({ DateTimeField: "Date" }));
vi.mock("../../components/ui/StatusBadge", () => ({ StatusBadge: "Badge" }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../components/ui/SegmentedControl", () => ({ SegmentedControl: "Tabs" }));
vi.mock("../../components/ui/DrawerNav", () => ({ DRAWER_NAV_CLEARANCE: 80 }));
vi.mock("../../components/ui/FormDrawer", () => ({ FormDrawer: ({ children, footer }: any) => <>{children}{footer}</> }));
vi.mock("../../components/server/Form", () => ({ Checkbox: "Checkbox", ConfirmDialog: "Confirm", DialogFooter: "Footer", Field: ({ children }: any) => children, InfoBox: "Info" }));
vi.mock("../../components/server/ModuleLayouts", () => ({ ModuleTabPanel: ({ active, children }: any) => active ? children : null }));
vi.mock("../../components/server/ServerDataTable", () => ({ ServerDataTable: "Table" }));
vi.mock("../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "Screen" }));
vi.mock("../../components/server/bulk-presets", () => ({ bulkRequest: vi.fn(async () => ({ ok: true })), bulkState: () => [{ id: "enable" }], bulkDelete: () => ({ id: "delete" }) }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../lib/unsaved-changes", () => ({ clearSavedChanges: vi.fn() }));
vi.mock("../../lib/panel-role", () => ({ isPanelAdmin: () => mocks.admin }));
vi.mock("../../api/serverApi", () => ({ callServerApi: mocks.call, unwrap: (response: any) => response.data, serverAlertsApi: {} }));
vi.mock("../../hooks/useServerApi", () => ({ runServerMutation: vi.fn(), useServerResource: () => ({ data: null, loading: false, error: null, reload: vi.fn(), setData: vi.fn() }) }));
vi.mock("../main/native-module-visibility", async () => { const { createContext } = await import("react"); return { NativeModuleContext: createContext<any>(null) }; });
vi.mock("../main/use-workspace-module-tab", async () => { const { useState } = await import("react"); return { useWorkspaceModuleTab: (first: string) => useState(first) }; });
vi.mock("./service-bits", () => ({
  Card: ({ children }: any) => children, Detail: "Detail", RevealBox: "Reveal", useTokens: () => ({}), actionIcon: () => null, listOf: (value: any) => Array.isArray(value) ? value : [],
  errorOf: (error: string | null, fallback = "") => new Error(error ?? fallback), useNotice: () => ({ notify: vi.fn(), notice: null }),
  useGet: (_p: string, _t: string, path: string) => ({ data: mocks.data[path] ?? null, loading: false, error: null, reload: vi.fn(), setData: vi.fn() }),
}));
vi.mock("./NativeGraphResult", () => ({ NativeGraphResult: "GraphResult" }));
vi.mock("./codebase-graph/GraphView", () => ({ GraphView: "GraphView" }));
vi.mock("./alerts/alert-sections", () => ({ HistorySection: "History", PreferenceChecks: "Checks", SendSection: "Send", SummarySection: "Summary" }));
import { NativeModuleContext } from "../main/native-module-visibility";
import { ServerAlertsScreen } from "./alerts/ServerAlertsScreen";
import { NativeCodebaseGraphScreen } from "./NativeCodebaseGraphScreen";
import { GatewayForm } from "./webhooks/GatewayForm";
import { KeysSection } from "./webhooks/KeysSection";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let tree: ReactTestRenderer | undefined;
const props = { panelId: "panel-a", token: "session-a", onBack: vi.fn() };
const render = (node: React.ReactElement) => act(async () => { tree = create(node); });
const all = (type: string) => tree!.root.findAllByType(type as any);
const screen = () => all("Screen")[0].props;
beforeEach(() => { mocks.admin = true; mocks.data = {}; mocks.call.mockReset().mockResolvedValue({ ok: true, data: { key: "secret-once" } }); });
afterEach(async () => { await act(async () => tree?.unmount()); tree = undefined; });

const graph = (selectedView: string) => <NativeModuleContext.Provider value={{ selectedView, visible: true, openModule: vi.fn() } as any}><NativeCodebaseGraphScreen {...props} /></NativeModuleContext.Provider>;
it("shows the visual graph and the remote viewer only to administrators", async () => {
  await render(graph("graph"));
  expect(all("GraphView")[0].props.active).toBe(true);
  expect(screen().settingsPages.map((page: any) => page.key)).toEqual(["explorer", "related", "remote"]);
  await act(async () => tree!.unmount());
  mocks.admin = false;
  await render(graph("graph"));
  expect(all("GraphView")).toHaveLength(0);
  expect(screen().tabs.map((tab: any) => tab.key)).toEqual(["symbols"]);
  expect(all("ScrollView")[0].props.style.display).toBe("flex");
  expect(screen().settingsPages.map((page: any) => page.key)).toEqual(["explorer", "related"]);
});
it("queries the chosen project with the arguments of the web", async () => {
  mocks.data["/api/codebase-graph/projects"] = { availability: { available: true }, projects: [{ id: "one", title: "One", graphIndex: { enabled: true, status: "ready" } }] };
  await render(graph("symbols"));
  const run = () => all("Button").find(node => node.props.label === "Consultar grafo")!.props;
  expect(run().disabled).toBe(true);
  await act(async () => all("Select")[0].props.onChange("one"));
  await act(async () => all("Select")[1].props.onChange("search_graph"));
  await act(async () => run().onPress());
  expect(mocks.call).not.toHaveBeenCalled();
  await act(async () => all("Input")[0].props.onChangeText(" login "));
  await act(async () => run().onPress());
  expect(mocks.call).toHaveBeenCalledWith("panel-a", "session-a", "POST", "/api/codebase-graph/projects/one/query", { tool: "search_graph", args: { name_pattern: "login", limit: 25 } });
  expect(all("GraphResult")).toHaveLength(1);
});
it("lets only administrators create, edit or delete alerts", async () => {
  mocks.data["/api/server-alerts/rules"] = [{ id: "r", name: "CPU", metric: "cpu", op: ">=", threshold: 90 }];
  await render(<ServerAlertsScreen {...props} />);
  await act(async () => screen().onTabChange("rules"));
  expect(screen().action.label).toBe("Nueva regla");
  expect(all("Table")[0].props.rowActions.length).toBeGreaterThan(0);
  expect(all("Table")[0].props.bulkActions.map((action: any) => action.id)).toEqual(["enable", "delete"]);
  await act(async () => tree!.unmount());
  mocks.admin = false;
  await render(<ServerAlertsScreen {...props} />);
  await act(async () => screen().onTabChange("rules"));
  expect(screen().action).toBeNull();
  expect(all("Table")[0].props).toMatchObject({ rowActions: [], bulkActions: [] });
  expect(all("Table")[0].props.rows).toHaveLength(1);
});
it("creates an API key with a full expiry date and shows it once", async () => {
  const keys = { data: [{ id: 1, name: "Old", keyPrefix: "lxp_ab" }], loading: false, reload: vi.fn() } as any, section = (creating: boolean) => <KeysSection panelId="panel-a" token="session-a" keys={keys} creating={creating} onCreating={vi.fn()} notify={vi.fn()} />;
  await render(section(true));
  const columns = all("Table")[0].props.columns;
  expect(columns.map((column: any) => column.header)).toEqual(["Nombre", "Prefijo", "Creada", "Expira"]);
  expect([columns[1].cell(keys.data[0]), columns[3].cell(keys.data[0])]).toEqual(["lxp_ab", "Sin expiración"]);
  await act(async () => all("Input")[0].props.onChangeText(" Deploy "));
  await act(async () => all("Footer")[0].props.onSubmit());
  expect(mocks.call).toHaveBeenLastCalledWith("panel-a", "session-a", "POST", "/api/api-keys", { name: "Deploy" });
  await act(async () => all("Date")[0].props.onChange(new Date(2027, 0, 5)));
  await act(async () => all("Footer")[0].props.onSubmit());
  expect(mocks.call).toHaveBeenLastCalledWith("panel-a", "session-a", "POST", "/api/api-keys", { name: "Deploy", expiresAt: new Date(2027, 0, 5, 23, 59, 59).toISOString() });
  expect(all("Reveal")[0].props.value).toBe("secret-once");
});
it("keeps the saved keys of a webhook without sending their value", async () => {
  await render(<GatewayForm panelId="panel-a" token="session-a" gateway={{ id: 7, name: "Orders", enabled: true, apiKeys: [{ id: "k", name: "Main" }] }} onClose={vi.fn()} onSaved={vi.fn()} />);
  await act(async () => all("Footer")[0].props.onSubmit());
  const [, , method, path, body] = mocks.call.mock.calls[0];
  expect([method, path]).toEqual(["PUT", "/api/webhooks/gateways/7"]);
  expect(body).toMatchObject({ name: "Orders", category: "receive-data", enabled: true, apiKeys: [{ id: "k", name: "Main", value: undefined }], dataStructure: null });
});
