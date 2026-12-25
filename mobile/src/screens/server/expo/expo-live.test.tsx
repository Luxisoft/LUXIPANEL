import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ call: vi.fn(), store: new Map<string, string>(), onSession: vi.fn(), onClose: vi.fn(), open: vi.fn(async () => {}) }));
vi.mock("react-native", () => ({ View: "View", ActivityIndicator: "Spinner", Linking: { openURL: mocks.open } }));
vi.mock("react-native-svg", () => ({ default: "Svg", Path: "Path", Rect: "Rect" }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async (key: string) => mocks.store.get(key) ?? null, setItem: async (key: string, value: string) => { mocks.store.set(key, value); } } }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: mocks.call, unwrap: (res: any) => res?.data }));
vi.mock("../../../components/server/Form", () => ({ InfoBox: "Info", Field: "Field" }));
vi.mock("../../../components/server/ModuleLayouts", () => ({ ModuleGrid: "Grid" }));
vi.mock("../../../components/server/badges", () => ({ pillColors: () => ({}) }));
vi.mock("../../../components/ui/Button", () => ({ Button: "Button" }));
vi.mock("../../../components/ui/FormDrawer", () => ({ FormDrawer: ({ children, footer, title }: any) => React.createElement("Drawer", { title }, children, footer) }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../../components/ui/SegmentedControl", () => ({ SegmentedControl: "Segments" }));
vi.mock("../../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../../theme/colors", () => ({ getThemeTokens: () => ({}) }));
vi.mock("../../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../../lib/server-error-localization", () => ({ localizeServerError: (error: unknown) => `localized:${error}` }));
vi.mock("./expo-icons", () => ({ IconDeviceMobile: "Icon", IconPlayerStop: "Icon" }));
import { ExpoProjectCards, useInstaller, useLiveSessions } from "./ExpoProjectCards";
import { LiveQrDrawer } from "./LiveQrDrawer";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { qrPath } from "../../../lib/qr-matrix";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const project = { path: "/p/app", name: "App" };
const go = { status: "running", url: "exp://a.test", client: "expoGo" as const };
const button = (label: string) => tree.root.findAllByType("Button" as any).find((node) => node.props.label === label);
const press = (label: string) => act(async () => button(label)!.props.onPress());
const infos = () => tree.root.findAllByType("Info" as any).map((node) => node.children.join(""));
function Drawer({ initial }: { initial?: any }) {
  const [session, setSession] = React.useState<any>(initial);
  return <LiveQrDrawer panelId="srv" token="t" project={project} session={session} onSession={(next) => { mocks.onSession(next); setSession(next ?? undefined); }} onClose={mocks.onClose} />;
}
const mount = (node: React.ReactElement) => act(async () => { tree = create(node); });
beforeEach(() => { vi.clearAllMocks(); mocks.store.clear(); mocks.call.mockImplementation(async (_p, _t, _m, path, body) => path.endsWith("/stop") ? { ok: true } : { ok: true, data: { url: body.client === "expoGo" ? "exp://a.test" : "exp+app://a.test", client: body.client } }); });
afterEach(async () => { await act(async () => tree?.unmount()); vi.useRealTimers(); });

it("draws a QR with its quiet zone", () => {
  const code = qrPath("exp://a.test");
  expect(code.size).toBeGreaterThan(28); expect(code.path).toMatch(/^M4[ ,]4/);
  tree = undefined as never;
});
it("starts with the app chosen last for the project and shows its QR", async () => {
  mocks.store.set("luxipanel:expo-client:srv:/p/app", "devClient");
  await mount(<Drawer />);
  expect(mocks.call).toHaveBeenCalledExactlyOnceWith("srv", "t", "POST", "/api/expo/dev-client", { path: "/p/app", client: "devClient" });
  expect(tree.root.findAllByType("Svg" as any)).toHaveLength(1);
  await press("Abrir en este teléfono"); expect(mocks.open).toHaveBeenCalledWith("exp+app://a.test");
});
it("reuses a running session, switches app and stops it", async () => {
  await mount(<Drawer initial={go} />);
  expect(mocks.call).not.toHaveBeenCalled(); expect(tree.root.findAllByType("Svg" as any)).toHaveLength(1);
  await act(async () => tree.root.findByType("Segments" as any).props.onChange("devClient"));
  expect(mocks.call).toHaveBeenLastCalledWith("srv", "t", "POST", "/api/expo/dev-client", { path: "/p/app", client: "devClient" });
  expect(mocks.store.get("luxipanel:expo-client:srv:/p/app")).toBe("devClient");
  const stop = tree.root.findAllByType("Button" as any).find((node) => node.props.variant === "danger")!;
  await act(async () => stop.props.onPress());
  expect(mocks.call).toHaveBeenLastCalledWith("srv", "t", "POST", "/api/expo/dev-client/stop", { path: "/p/app" });
  expect(mocks.onSession).toHaveBeenLastCalledWith(null); expect(mocks.onClose).toHaveBeenCalled();
});
it("explains why there is no address and lets the person retry", async () => {
  mocks.call.mockResolvedValueOnce({ ok: true, data: { url: null, messageCode: "timeout", detail: "metro log" } });
  await mount(<Drawer />);
  expect(infos()[0]).toBe("Tiempo de espera agotado iniciando el túnel. Intenta de nuevo.\nmetro log");
  const retry = tree.root.findAllByType("Button" as any).find((node) => node.props.variant === "secondary")!;
  await act(async () => retry.props.onPress());
  expect(infos()).toEqual([]); expect(tree.root.findAllByType("Svg" as any)).toHaveLength(1);
});
it("marks live projects and installs what is missing before offering the QR", async () => {
  vi.useFakeTimers();
  const onInstalled = vi.fn(), onOpenQr = vi.fn();
  const missing = { path: "/p/two", name: "Two", runtime: { expoInstalled: false } };
  mocks.call.mockImplementation(async (_p, _t, _m, path) => ({ ok: true, data: path.endsWith("/install") ? { done: false } : { done: true, ok: true } }));
  const Cards = () => <ExpoProjectCards projects={[project, missing]} sessions={{ "/p/app": go }} onOpenQr={onOpenQr} installer={useInstaller("srv", "t", onInstalled)} />;
  await mount(<Cards />);
  expect(tree.root.findAllByType("Text" as any).map((node) => node.children.join(""))).toContain("En vivo · Expo Go");
  const qr = tree.root.findAllByType("Button" as any).filter((node) => node.props.label === "Abrir QR de pruebas");
  expect(qr.map((node) => node.props.disabled)).toEqual([false, true]);
  qr[0]!.props.onPress(); expect(onOpenQr).toHaveBeenCalledWith(project);
  await press("Instalar dependencias"); expect(button("Instalando…")!.props.loading).toBe(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(onInstalled).toHaveBeenCalledOnce();
});
it("reads the running sessions only while the module is visible", async () => {
  mocks.call.mockResolvedValue({ ok: true, data: go });
  const projects = [project];
  let sessions: any;
  function Probe() { sessions = useLiveSessions("srv", "t", projects).sessions; return null; }
  const node = (visible: boolean) => <NativeModuleContext.Provider value={{ key: "srv:expo", panelId: "srv", visible }}><Probe /></NativeModuleContext.Provider>;
  await mount(node(false)); expect(mocks.call).not.toHaveBeenCalled();
  await act(async () => tree.update(node(true)));
  expect(mocks.call).toHaveBeenCalledWith("srv", "t", "GET", "/api/expo/dev-client/status?path=%2Fp%2Fapp"); expect(sessions["/p/app"]).toEqual(go);
});
