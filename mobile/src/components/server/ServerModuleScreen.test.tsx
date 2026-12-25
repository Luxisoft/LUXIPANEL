import React, { useContext, useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ width: 390, dismiss: vi.fn(), mounts: vi.fn() }));
vi.mock("../../hooks/useBottomInset", () => ({ useBottomInset: () => 20 }));
vi.mock("react-native-gesture-handler", () => ({ GestureHandlerRootView: "GestureRoot", ScrollView: "ScrollView" }));
vi.mock("react-native", () => ({ Easing: { in: (fn: unknown) => fn, out: (fn: unknown) => fn, cubic: "cubic", quad: "quad" }, AccessibilityInfo: { isReduceMotionEnabled: async () => false, addEventListener: () => ({ remove() {} }) }, Animated:{View:"AnimatedView",Value:class{interpolate(v:unknown){return v;}},timing:()=>({start:(cb:any)=>cb?.({finished:true}),stop(){}})},Platform:{OS:"android"},KeyboardAvoidingView:"KAV", View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", RefreshControl: "RefreshControl", ActivityIndicator: "Spinner", Modal: "Modal", Keyboard: { dismiss: mocks.dismiss }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {} }, useWindowDimensions: () => ({ width: mocks.width, height: 844 }) }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 20 }) }));
vi.mock("lucide-react-native", () => ({ ChevronLeft: "Icon", Menu: "Icon", RefreshCw: "Icon", Settings2: "Icon", Settings: "Icon", X: "Icon" }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => ({ brand: "#1f8b67", border: "#333" }), withAlpha: (color: string) => color, readableTextOn: () => "#fff" }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../i18n", () => ({ getMessages: () => ({ common: { close: "Cerrar" }, serverTable: { retry: "Reintentar" } }) }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("./ModuleAiBar", () => ({ ModuleAiBar: "AiBar" }));
vi.mock("../ui/Button", () => ({ Button: "Button" }));
vi.mock("./LiveDataStatus", () => ({ LiveDataStatus: "LiveDataStatus" }));
import { ServerModuleScreen } from "./ServerModuleScreen";
import { ModuleActionsContext } from "./module-actions";
import { NativeModuleContext, ScopedNativeModal, dismissNativeModuleDialog } from "../../screens/main/native-module-context";
import { WorkspaceModuleSection } from "../../screens/main/WorkspaceModuleSection";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
afterEach(async () => { if (tree) await act(async () => tree.unmount()); vi.clearAllMocks(); });
const press = async (label: string) => act(async () => tree.root.findAllByType("Pressable" as any).find(node => node.props.accessibilityLabel === label)!.props.onPress());
// The last menu belongs to the topmost drawer.
const openMenu = async () => act(async () => tree.root.findAllByType("Pressable" as any).filter(node => node.props.accessibilityLabel === "Abrir menú").at(-1)!.props.onPress());
const openSection = async (label: string) => { await openMenu(); await press(label); };
const header = () => tree.root.findByProps({ testID: "native-module-header" });
const headerTitle = () => header().findAll(node => node.props.accessibilityRole === "header").at(-1)!.props.children;

it.each(["users", "files", "cron", "mail", "monitor", "hosting", "backups", "databases", "firewall", "cloudflare", "dns", "webhooks", "expo", "obsidian", "settings", "modules", "preferences", "codebase-graph", "repository-store", "module-dev", "project-map", "server-alerts"])("refreshes %s by pulling, without an update strip or button", async (moduleId) => {
  const refresh = vi.fn();
  await act(async () => { tree = create(<NativeModuleContext.Provider value={{ key: `box:${moduleId}`, panelId: "box", moduleId, visible: true }}>
    <ServerModuleScreen title={moduleId} onBack={() => {}} onRefresh={refresh}><React.Fragment /></ServerModuleScreen>
  </NativeModuleContext.Provider>); });
  expect(tree.root.findAllByType("LiveDataStatus" as any)).toHaveLength(0);
  expect(header().findAllByProps({ accessibilityLabel: "Actualizar" })).toHaveLength(0);
  await act(async () => tree.root.findByProps({ testID: "native-module-content" }).props.refreshControl.props.onRefresh());
  expect(refresh).toHaveBeenCalledOnce();
});

it("names the active section in the title bar and opens the others from a floating button", async () => {
  const close = vi.fn(), settings = vi.fn(), createItem = vi.fn(), refresh = vi.fn();
  function Screen() {
    const [tab, setTab] = useState("users");
    return <ServerModuleScreen title="Usuarios" onBack={close} tabs={[{ key: "users", label: "Cuentas" }, { key: "groups", label: "Grupos" }]} activeTab={tab} onTabChange={setTab} onSettings={settings} onRefresh={refresh} action={{ label: "Crear", onPress: createItem }}><React.Fragment /></ServerModuleScreen>;
  }
  await act(async () => { tree = create(<Screen />); });
  expect(headerTitle()).toBe("Cuentas");
  expect(tree.root.findAllByProps({ accessibilityRole: "tab" })).toHaveLength(0);
  expect(tree.root.findByProps({ testID: "native-module-content" }).findAllByType("Button" as any)).toHaveLength(0);
  await act(async () => header().findByType("Button" as any).props.onPress());
  expect(createItem).toHaveBeenCalledOnce();
  await openSection("Grupos");
  expect(headerTitle()).toBe("Grupos");
  expect(tree.root.findAllByProps({ testID: "drawer-nav-menu" })).toHaveLength(0);
  expect(header().findAllByProps({ accessibilityLabel: "Configuración" })).toHaveLength(0);
  await openSection("Configuración"); await press("Cerrar");
  expect(settings).toHaveBeenCalledOnce();expect(close).toHaveBeenCalledOnce();
  expect(mocks.dismiss).toHaveBeenCalled();
});

it("shows the sections in a side column on wide screens", async () => {
  mocks.width = 1280;
  try {
    const change = vi.fn();
    await act(async () => { tree = create(<ServerModuleScreen title="Usuarios" onBack={() => {}} tabs={[{ key: "users", label: "Cuentas" }, { key: "groups", label: "Grupos" }]} activeTab="users" onTabChange={change}><React.Fragment /></ServerModuleScreen>); });
    expect(tree.root.findAllByProps({ testID: "drawer-nav-toggle" })).toHaveLength(0);
    await press("Grupos");
    expect(change).toHaveBeenCalledWith("groups");
  } finally { mocks.width = 390; }
});

it("closes the section menu with Back before the module", async () => {
  await act(async () => { tree = create(<NativeModuleContext.Provider value={{ key: "box:users", moduleId: "users", visible: true, insideModuleDrawer: true }}>
    <ServerModuleScreen title="Usuarios" onBack={() => {}} tabs={[{ key: "users", label: "Cuentas" }, { key: "groups", label: "Grupos" }]} activeTab="users"><React.Fragment /></ServerModuleScreen>
  </NativeModuleContext.Provider>); });
  await press("Abrir menú");
  await act(async () => { expect(dismissNativeModuleDialog("box:users")).toBe(true); });
  expect(tree.root.findAllByProps({ testID: "drawer-nav-menu" })).toHaveLength(0);
  expect(dismissNativeModuleDialog("box:users")).toBe(false);
});

it("hands the module actions to the visible table and takes them back without one", async () => {
  function Table() {
    const actions = useContext(ModuleActionsContext)!;
    React.useEffect(() => actions.claim(Symbol("table")), [actions]);
    return React.createElement("Table", { labels: () => actions.actions().map(action => action.label) });
  }
  const render = (table: boolean) => <ServerModuleScreen title="Usuarios" onBack={() => {}} action={{ label: "Nuevo usuario", onPress: () => {} }} headerActions={[{ label: "Planes", onPress: () => {} }]}>{table ? <Table /> : <React.Fragment />}</ServerModuleScreen>;
  await act(async () => { tree = create(render(true)); });
  expect(header().findAllByType("Button" as any)).toHaveLength(0);
  expect(tree.root.findByType("Table" as any).props.labels()).toEqual(["Nuevo usuario", "Planes"]);
  await act(async () => tree.update(render(false)));
  expect(header().findAllByType("Button" as any).map(node => node.props.label)).toEqual(["Nuevo usuario", "Planes"]);
});

it("switches workspace sections from the menu, keeps drafts, and disables dialogs in the hidden section", async () => {
  const closeDialog = vi.fn();
  function Draft() {
    const [value, setValue] = useState("");
    const context = useContext(NativeModuleContext);
    React.useEffect(() => { mocks.mounts(); }, []);
    return React.createElement("Draft", { value, setValue, visible: context?.visible });
  }
  function Screen() {
    const [selectedView, selectView] = useState("rules");
    return <NativeModuleContext.Provider value={{ key: "box:firewall", moduleId: "firewall", visible: true, insideModuleDrawer: true, selectedView, selectView }}>
      <ServerModuleScreen title="Firewall" onBack={() => {}}>
        <WorkspaceModuleSection views={["rules"]}><Draft /><ScopedNativeModal visible onRequestClose={closeDialog}><React.Fragment /></ScopedNativeModal></WorkspaceModuleSection>
        <WorkspaceModuleSection views={["fail2ban"]}><React.Fragment /></WorkspaceModuleSection>
      </ServerModuleScreen>
    </NativeModuleContext.Provider>;
  }
  await act(async () => { tree = create(<Screen />); });
  await act(async () => tree.root.findByType("Draft" as any).props.setValue("443"));
  expect(dismissNativeModuleDialog("box:firewall")).toBe(true);
  await openSection("Fail2ban");
  expect(tree.root.findByType("Draft" as any).props.visible).toBe(false);
  expect(dismissNativeModuleDialog("box:firewall")).toBe(false);
  await openSection("Reglas UFW");
  expect(tree.root.findByType("Draft" as any).props.value).toBe("443");
  expect(mocks.mounts).toHaveBeenCalledOnce();
});

it("opens module settings from the last entry of the menu, even with a single view, and keeps their navigation separate from the body",async()=>{
 const close=vi.fn();
 await act(async()=>{tree=create(<NativeModuleContext.Provider value={{key:"box:backups",visible:true,insideWorkspace:true}}><ServerModuleScreen title="Copias" onBack={close} settingsPages={[{key:"local",label:"Local",content:React.createElement("LocalSettings")},{key:"cloud",label:"Nube",content:React.createElement("CloudSettings")}]}><React.Fragment/></ServerModuleScreen></NativeModuleContext.Provider>);});
 expect(tree.root.findAllByProps({testID:"module-settings-drawer"})).toHaveLength(0);
 await openSection("Configuración");
 expect(tree.root.findByProps({testID:"module-settings-columns"}).props.style.flexDirection).toBe("row");
 expect(tree.root.findAllByType("LocalSettings" as any)).toHaveLength(1);
 expect(tree.root.findAllByType("CloudSettings" as any)).toHaveLength(0);
 await openSection("Nube");
 expect(tree.root.findAllByType("CloudSettings" as any)).toHaveLength(1);
 await act(async()=>{expect(dismissNativeModuleDialog("box:backups")).toBe(true);});
 expect(close).not.toHaveBeenCalled();
 expect(dismissNativeModuleDialog("box:backups")).toBe(false);
});

it("drops the floating menu while a conversation has its own controls below, but keeps the side column", async () => {
  const screen = (hidden: boolean) => <ServerModuleScreen fill hideNav={hidden} title="Mensajes" onBack={() => {}} settingsPages={[{ key: "chat", label: "Mensajería", content: <React.Fragment /> }]}><React.Fragment /></ServerModuleScreen>;
  const menu = () => tree.root.findAllByProps({ testID: "drawer-nav-toggle" }).length;
  await act(async () => { tree = create(screen(false)); }); expect(menu()).toBeGreaterThan(0);
  await act(async () => tree.update(screen(true))); expect(menu()).toBe(0);
});
