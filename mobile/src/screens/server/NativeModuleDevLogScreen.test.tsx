import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ call: vi.fn(async () => ({ ok: true, data: {} })), reload: vi.fn(async () => {}), resources: [] as any[], repairs: [] as any[] }));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Linking: { openURL: vi.fn() } }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("../../components/ui/Input", () => ({ Input: "Input" }));
vi.mock("../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../components/ui/DateTimeField", () => ({ DateTimeField: "Date" }));
vi.mock("./module-dev/LogSettings", () => ({ LogSettings: "Settings" }));
vi.mock("./service-bits", () => ({ Card: "Card", Detail: "Detail", useTokens: () => ({}) }));
vi.mock("../../components/ui/Collapsible", () => ({ Collapsible: "Collapsible" }));
vi.mock("../../components/ui/StatusBadge", () => ({ StatusBadge: "Badge" }));
vi.mock("../../components/server/module-settings-pages", async () => ({ ModuleSettingsPagesContext: (await import("react")).createContext(null) }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../components/ui/SegmentedControl", () => ({ SegmentedControl: "Tabs" }));
vi.mock("../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "Screen" }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
vi.mock("../../api/serverApi", () => ({ callServerApi: mocks.call, unwrap: (response: any) => response.data }));
const incident = (view: string) => ({ id: view === "modules" ? "module-failure" : "core-failure", severity: "error", source: "backend", module: "test", message: "Failure", count: 1, firstSeen: "2026-12-01T10:00:00Z", lastSeen: "2026-12-02T10:00:00Z" });
vi.mock("../../hooks/useServerApi", () => ({ useServerResource: (fetch: () => unknown, deps: any[], options?: { enabled?: boolean }) => {
  const source = String(fetch), view = deps[2];
  mocks.resources.push({ load: fetch, deps, enabled: options?.enabled !== false });
  const data = source.includes("logs/config") ? { ready: true, issues: [], config: {} }
    : source.includes("logs/status") ? null
    : source.includes("incidents/") ? (options?.enabled ? { incident: incident(view), events: [], total: 0, repairs: mocks.repairs } : null)
    : { items: [incident(view)], total: 60, summary: { error: 58, warn: 2, fatal: 0 }, modules: ["test"], sources: ["backend"] };
  return { data, reload: mocks.reload, loading: false, error: null };
} }));
import { NativeModuleDevLogScreen } from "./NativeModuleDevLogScreen";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
const props = { panelId: "panel-a", token: "session-a", onBack: vi.fn() };
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.clearAllMocks(); mocks.resources.length = 0; mocks.repairs.length = 0; });
const button = (label: string) => tree!.root.findAllByType("Button" as any).find(node => node.props.label === label)!;
const openIncident = () => act(async () => tree!.root.findByProps({ accessibilityLabel: "Failure" }).props.onPress());
const FIX = "Solucionar problemas con agente IA";
const lastPath = async (text: string) => {
  mocks.call.mockClear();
  await [...mocks.resources].reverse().find(item => String(item.load).includes(text)).load();
  return (mocks.call.mock.calls as unknown as string[][])[0][3];
};
it("sends module corrections and reports to the selected LOG view and server", async () => {
  await act(async () => { tree = create(<NativeModuleDevLogScreen {...props}/>); });
  await act(async () => tree!.root.findByType("Tabs" as any).props.onChange("modules"));
  await openIncident();
  await act(async () => button(FIX).props.onPress());
  expect(mocks.call).toHaveBeenCalledWith("panel-a", "session-a", "POST", "/api/module-dev/logs/repairs?view=modules", { incidentId: "module-failure" });
  await act(async () => button("Reportar").props.onPress());
  expect(mocks.call).toHaveBeenCalledWith("panel-a", "session-a", "POST", "/api/module-dev/logs/incidents/module-failure/report?view=modules", {});
});
it("clears the old incident details when switching LOG tabs", async () => {
  await act(async () => { tree = create(<NativeModuleDevLogScreen {...props}/>); });
  await openIncident();
  expect(button("Reportar")).toBeTruthy();
  expect(await lastPath("incidents/")).toBe("/api/module-dev/logs/incidents/core-failure?offset=0&view=luxipanel");
  await act(async () => tree!.root.findByType("Tabs" as any).props.onChange("modules"));
  expect(button("Reportar")).toBeUndefined();
  expect(button("Fuentes")).toBeTruthy();
});
it("ignores a correction response that belongs to a previously selected server", async () => {
  let finish: (response: any) => void = () => {};
  mocks.call.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { tree = create(<NativeModuleDevLogScreen {...props}/>); });
  await openIncident();
  await act(async () => button(FIX).props.onPress());
  await act(async () => tree!.update(<NativeModuleDevLogScreen {...props} panelId="panel-b" token="session-b"/>));
  await act(async () => finish({ ok: false, error: "Old server response" }));
  expect(tree!.root.findAllByType("Text" as any).some(node => node.children.includes("Old server response"))).toBe(false);
  expect(mocks.reload).not.toHaveBeenCalled();
});
it("filters and pages the incidents in the endpoint", async () => {
  await act(async () => { tree = create(<NativeModuleDevLogScreen {...props}/>); });
  expect(tree!.root.findAllByType("Text" as any).flatMap(node => node.children)).toEqual(expect.arrayContaining(["60 incidencias", "58 errores", "2 advertencias", "1 / 3"]));
  await act(async () => button("Siguiente").props.onPress());
  expect(await lastPath("logQuery")).toContain("page=2");
  await act(async () => tree!.root.findAllByType("Select" as any).find(node => node.props.accessibilityLabel === "Gravedad")!.props.onChange("fatal"));
  await act(async () => tree!.root.findAllByType("Date" as any).find(node => node.props.label === "Desde")!.props.onChange(new Date(2026, 11, 3)));
  expect(await lastPath("logQuery")).toBe("/api/module-dev/logs?q=&severity=fatal&source=&module=&state=&from=2026-12-03&to=&page=1&view=luxipanel");
});
it("answers the write approval of a running repair and blocks a second one", async () => {
  mocks.repairs.push({ id: "job", status: "approval", createdAt: "2026-12-02T10:00:00Z", pendingApproval: { id: "permission", path: "a.ts" } });
  await act(async () => { tree = create(<NativeModuleDevLogScreen {...props}/>); });
  await openIncident();
  expect(button("Aprobación pendiente").props.disabled).toBe(true);
  await act(async () => button("Rechazar").props.onPress());
  expect(mocks.call).toHaveBeenCalledWith("panel-a", "session-a", "POST", "/api/module-dev/logs/repairs/job/approval?view=luxipanel", { permissionId: "permission", allow: false });
});
