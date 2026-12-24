import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: { ready: true, admin: true, reload: vi.fn() }, settings: { data: [] as unknown, error: null as string | null, loading: false, reload: vi.fn() }, open: vi.fn() }));
vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: vi.fn() }));
vi.mock("../../../components/server/ModuleLoading", () => ({ ModuleLoading: "loading" }));
vi.mock("../../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "module" }));
vi.mock("../../../components/server/use-server-actions", () => ({ useServerActions: () => ({ notify: vi.fn(), node: null }) }));
vi.mock("../../../components/ui/Button", () => ({ Button: "button" }));
vi.mock("../../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../../features/app/Ti", () => ({ Ti: "ti" }));
vi.mock("../../../hooks/useServerApi", () => ({ useServerResource: () => ({ data: [], loading: false, reload: vi.fn() }) }));
vi.mock("../../../hooks/useServerUser", () => ({ useServerUser: () => mocks.user }));
vi.mock("../../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../../theme/colors", () => ({ getThemeTokens: () => ({}) }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
vi.mock("../../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../../lib/use-server-preferences", () => ({ useServerPreferences: () => ({ securityLoaded: true, passkeys: [{}, {}], totp: { configured: true }, refreshSecurity: vi.fn() }) }));
vi.mock("../../main/native-module-visibility", () => ({ useNativeModuleVisible: () => true, NativeModuleContext: React.createContext<any>(null) }));
vi.mock("./use-credential-state", () => ({ useCredentialState: () => ({ count: 3, enabled: new Set(["backups"]), loading: false, reload: vi.fn() }) }));
vi.mock("./use-panel-settings", () => ({ usePanelSettings: () => mocks.settings }));
vi.mock("./CacheModulesTab", () => ({ CacheModulesTab: "cache" }));
vi.mock("./CredentialsSection", () => ({ CredentialsSection: "credentials" }));
vi.mock("./GeneralSection", () => ({ GeneralSection: "general" }));
vi.mock("./LayoutSection", () => ({ LayoutSection: "layout" }));
vi.mock("./SecuritySection", () => ({ SecuritySection: "security" }));
vi.mock("./ServersSection", () => ({ ServersSection: "servers" }));
vi.mock("./SystemSection", () => ({ SystemSection: "system" }));
import { NativeModuleContext } from "../../main/native-module-visibility";
import { settingsTabOfView, SettingsViewScreen } from "./SettingsViewScreen";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const view = (selectedView?: string, viewRevision = 1) => <NativeModuleContext.Provider value={{ visible: true, selectedView, viewRevision, openModule: mocks.open } as any}><SettingsViewScreen panelId="box" token="t" onBack={() => {}} /></NativeModuleContext.Provider>;
const mount = (selected?: string) => act(async () => { tree = create(view(selected)); });
const module = () => tree.root.findByType("module" as any).props;
const has = (type: string) => tree.root.findAllByType(type as any).length;
beforeEach(() => { vi.clearAllMocks(); mocks.user.admin = true; mocks.user.ready = true; mocks.settings.data = []; mocks.settings.error = null; });
afterEach(async () => { await act(async () => tree.unmount()); });

it("has the tabs of the web with their counts, starting in General", async () => {
  await mount();
  expect(module().tabs.map((tab: any) => [tab.key, tab.label, tab.count])).toEqual([["general", "General", undefined], ["layout", "Layout/UI", undefined], ["security", "Seguridad", 3], ["credentials", "Credenciales", 3], ["servers", "Servidores", undefined], ["modules", "Módulos", undefined], ["system", "Sistema", undefined]]);
  expect(module().activeTab).toBe("general"); expect(has("general")).toBe(1);
});
it("leaves the settings of the whole panel to administrators", async () => {
  mocks.user.admin = false; await mount("system");
  expect(module().tabs.map((tab: any) => tab.key)).toEqual(["security", "credentials", "servers"]); expect(module().activeTab).toBe("security");
  expect(tree.root.findByType("security" as any).props.settings).toBeUndefined();
});
it("shows no tabs until it knows who is signed in", async () => {
  mocks.user.ready = false; await mount(); expect(module().tabs).toBeUndefined(); expect(has("loading")).toBe(1); expect(has("general") + has("security")).toBe(0);
});
it("opens the place another module asks for, again on every request", async () => {
  await mount("credentials:cloudflare");
  expect(module().activeTab).toBe("credentials"); expect(tree.root.findByType("credentials" as any).props.asked).toEqual({ id: "cloudflare", revision: 1 });
  await act(async () => module().onTabChange("system")); expect(module().activeTab).toBe("system");
  await act(async () => tree.update(view("credentials:cloudflare", 2)));
  expect(module().activeTab).toBe("credentials"); expect(tree.root.findByType("credentials" as any).props.asked.revision).toBe(2);
  await act(async () => tree.update(view("security", 3))); expect(module().activeTab).toBe("security");
  expect(settingsTabOfView("appearance")).toBe("layout"); expect(settingsTabOfView("other")).toBeNull();
});
it("keeps a visited tab mounted so its draft survives", async () => {
  await mount(); await act(async () => module().onTabChange("servers"));
  expect(has("general")).toBe(1); expect(has("servers")).toBe(1); expect(has("system")).toBe(0); expect(module().action.label).toBe("Añadir servidor");
  await act(async () => module().action.onPress()); expect(tree.root.findByType("servers" as any).props.editing).toBe("new");
});
it("offers a retry instead of default values when the settings cannot be read", async () => {
  mocks.settings.data = null; mocks.settings.error = "offline"; await mount(); expect(has("general")).toBe(0);
  await act(async () => tree.root.findByType("button" as any).props.onPress()); expect(mocks.settings.reload).toHaveBeenCalledOnce();
});
