import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ ask: vi.fn(async () => {}), open: vi.fn() }));
vi.mock("../../hooks/useBottomInset", () => ({ useBottomInset: () => 0 }));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", TextInput: "TextInput", Keyboard: { dismiss: vi.fn() } }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Icon" }));
vi.mock("../../features/assistant/ask-assistant", () => ({ askAssistant: h.ask }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => ({}) }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
import { ModuleAiBar, describeSelection } from "./ModuleAiBar";
import { NativeModuleContext } from "../../screens/main/native-module-visibility";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const bar = (canAsk: boolean) => <NativeModuleContext.Provider value={{ key: "k", visible: true, panelId: "box", token: "t", canAsk, openModule: h.open }}>
  <ModuleAiBar moduleTitle="Firewall" section="Reglas UFW" describe={row => [row.port, row.secret && "—"]} selection={() => [{ port: "443/tcp", secret: true }]} />
</NativeModuleContext.Provider>;

it("closes the module and asks with the section and the marked rows", async () => {
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(bar(true)); });
  await act(async () => tree.root.findByType("TextInput" as any).props.onChangeText("¿Es segura?"));
  await act(async () => tree.root.findByType("TextInput" as any).props.onSubmitEditing());
  expect(h.open).toHaveBeenCalledWith("assistant");
  const [panel, token, prompt, submit] = h.ask.mock.calls[0] as unknown as string[];
  expect([panel, token, submit]).toEqual(["box", "t", "auto"]);
  expect(prompt).toContain("¿Es segura?"); expect(prompt).toContain("módulo Firewall, sección Reglas UFW"); expect(prompt).toContain("\n- 443/tcp");
  expect(tree.root.findByType("TextInput" as any).props.value).toBe("");
});
it("is not offered without access to the assistant", async () => {
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(bar(false)); });
  expect(tree.toJSON()).toBeNull();
});
it("limits the rows and never sends credentials of a URL", () => {
  const text = describeSelection(Array.from({ length: 22 }, () => "https://user:pass@host/x"), row => [row]);
  expect(text.split("\n")).toHaveLength(21); expect(text).toContain("- +2"); expect(text).not.toContain("pass");
});
