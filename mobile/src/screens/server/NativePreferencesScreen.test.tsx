import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ view: "profile", p: {} as any, ask: vi.fn(), security: {} as any }));
vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../components/server/Form", () => ({ Field: "field", InfoBox: "info" }));
vi.mock("../../components/server/ServerModuleScreen", () => ({ ServerModuleScreen: "module" }));
vi.mock("../../components/server/use-server-actions", () => ({ useServerActions: () => ({ ask: mocks.ask, notify: vi.fn(), node: null }) }));
vi.mock("./messaging/ChatPreferenceFields", () => ({ ChatPreferenceFields: "chat" }));
vi.mock("../../components/ui/Button", () => ({ Button: "button" }));
vi.mock("../../components/ui/Input", () => ({ Input: "input" }));
vi.mock("../../components/ui/ModuleUi", () => ({ moduleSection: () => ({}) }));
vi.mock("../../components/ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("../../components/ui/SegmentedControl", () => ({ SegmentedControl: "segments" }));
vi.mock("../../components/ui/Select", () => ({ Select: "select" }));
vi.mock("../../components/ui/StatusBadge", () => ({ StatusBadge: "badge" }));
vi.mock("../../features/app/Ti", () => ({ Ti: "ti" }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../hooks/useServerUser", () => ({ useServerUser: () => ({ role: "operador" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => ({}), withAlpha: () => "" }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("../../lib/server-error-localization", () => ({ localizeServerError: (text: string) => text }));
vi.mock("../../lib/use-server-preferences", () => ({ PANEL_LANGUAGES: ["es"], PANEL_LANGUAGE_NAMES: { es: "Español" }, useServerPreferences: () => mocks.p }));
vi.mock("../main/native-module-visibility", () => ({ useNativeModuleVisible: () => true }));
vi.mock("../main/WorkspaceModuleSection", () => ({ WorkspaceModuleSection: ({ views, children }: any) => views.includes(mocks.view) ? children : null }));
vi.mock("./settings/account-security", () => ({ useAccountSecurity: () => mocks.security, AccountSecurityDrawers: "drawers", PasskeyList: "passkeys", RecoveryCodes: "codes" }));
vi.mock("./settings/AuditList", () => ({ AuditList: "audit" }));
import { NativePreferencesScreen } from "./NativePreferencesScreen";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const mount = (view: string) => { mocks.view = view; return act(async () => { tree = create(<NativePreferencesScreen panelId="box" token="t" onBack={() => {}} />); }); };
const button = (label: string) => tree.root.findAllByType("button" as any).find(node => node.props.label === label);
const texts = () => tree.root.findAllByType("Text" as any).flatMap(node => node.children);
beforeEach(() => {
  vi.clearAllMocks(); mocks.security = { startSetup: vi.fn(), disable: vi.fn(), generate: vi.fn(), setNaming: vi.fn() };
  mocks.p = { displayName: "Ana Ruiz", username: "ana", phone: "", passkeys: [], audit: [], totp: { enabled: false }, ui: { theme: "dark", language: "es" }, saveProfile: vi.fn(async () => true), saveUi: vi.fn(async () => true) };
});
afterEach(async () => { await act(async () => tree.unmount()); });

it("edits the profile and shows the user name and role without letting them change", async () => {
  await mount("profile"); expect(texts()).toContain("AR");
  expect(tree.root.findAllByType("input" as any).map(node => [node.props.value, node.props.editable])).toEqual([["Ana Ruiz", undefined], ["", undefined], ["ana", false], ["operador", false]]);
  await act(async () => button("Guardar perfil")!.props.onPress()); expect(mocks.p.saveProfile).toHaveBeenCalledOnce();
});
it("has the four security cards, and turning 2FA on or off follows the web", async () => {
  await mount("security"); expect(texts()).toEqual(expect.arrayContaining(["Cambiar contraseña", "Passkeys", "Códigos de recuperación", "Autenticación de dos factores (2FA)"]));
  await act(async () => button("Activar 2FA")!.props.onPress()); expect(mocks.security.startSetup).toHaveBeenCalledOnce();
  await act(async () => tree.unmount()); mocks.p.totp = { enabled: true }; await mount("security");
  await act(async () => button("Desactivar 2FA")!.props.onPress()); expect(mocks.security.disable).not.toHaveBeenCalled(); expect(mocks.ask.mock.calls[0][0].run).toBe(mocks.security.disable);
  await act(async () => button("Regenerar")!.props.onPress()); expect(mocks.security.generate).not.toHaveBeenCalled(); expect(mocks.ask.mock.calls[1][0].message).toContain("no se puede deshacer");
});
it("keeps appearance and messages away from the profile, in the module settings", async () => {
  await mount("audit"); expect(tree.root.findByType("module" as any).props.settingsPages.map((page: any) => page.key)).toEqual(["appearance", "chat"]); expect(tree.root.findAllByType("audit" as any)).toHaveLength(1);
});
