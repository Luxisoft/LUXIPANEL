import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  hold: false, held: undefined as undefined | (() => void), save: vi.fn(async () => {}), timing: vi.fn(), mounts: 0, unmounts: 0,
}));
vi.mock("react-native", () => ({
  View: "View", StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
  AccessibilityInfo: { isReduceMotionEnabled: async () => false, addEventListener: () => ({ remove() {} }) },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
}));
vi.mock("react-native-reanimated", () => ({
  default: { View: "AnimatedView" }, useSharedValue: (value: unknown) => React.useRef({ value }).current,
  useAnimatedStyle: (fn: () => unknown) => fn(), cancelAnimation: () => {},
  Easing: { out: () => "out", quad: "quad" }, runOnJS: (fn: unknown) => fn,
  withTiming: (value: number, options: unknown, callback: () => void) => { mocks.timing(value, options); if (mocks.hold) mocks.held = callback; else callback(); return value; },
}));
vi.mock("./colors", () => ({ getThemeTokens: (dark: boolean) => ({ bgPrimary: dark ? "#111" : "#fff" }) }));
vi.mock("./panel-palette", () => ({ subscribeActivePalette: () => () => {} }));
vi.mock("../lib/session-state", () => ({
  loadSessionState: () => ({ isDark: false }), hydrateSessionState: async () => ({ isDark: false }), saveSessionState: mocks.save,
}));
let tree: ReactTestRenderer | undefined;
beforeEach(() => {
  vi.resetModules(); mocks.hold = false; mocks.held = undefined; mocks.save.mockClear(); mocks.timing.mockClear(); mocks.mounts = 0; mocks.unmounts = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => { queueMicrotask(fn); return 1; });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.unstubAllGlobals(); });
async function mount(scope = "a") {
  const { ThemeTransitionProvider, ThemeTransitionScope } = await import("./ThemeTransitionProvider");
  const { useTheme } = await import("../hooks/useTheme");
  function Form() {
    const { theme, toggleTheme } = useTheme(); const [value, setValue] = React.useState("draft-secret");
    React.useEffect(() => { mocks.mounts++; return () => { mocks.unmounts++; }; }, []);
    return React.createElement("Form", { theme, value, setValue, toggle: () => toggleTheme({ x: 320, y: 56 }) });
  }
  const content = (value: string) => <ThemeTransitionProvider><ThemeTransitionScope value={value} /><Form /></ThemeTransitionProvider>;
  await act(async () => { tree = create(content(scope), { createNodeMock: () => ({ measureInWindow: (fn: Function) => fn(10, 20, 380, 760) }) }); });
  return { content, form: () => tree!.root.findByType("Form" as any) };
}
const cover = () => tree!.root.findAllByProps({ testID: "theme-cover" });
it("grows the new background from the button without remounting or clearing the live form", async () => {
  mocks.hold = true;
  const s = await mount(); await act(async () => tree!.root.findAllByType("View" as any)[0]!.props.onLayout());
  await act(async () => s.form().props.toggle());
  const circle = tree!.root.findByType("AnimatedView" as any).props.style[0], radius = Math.hypot(310, 724);
  expect(circle).toMatchObject({ backgroundColor: "#111", left: 310 - radius, top: 36 - radius, width: radius * 2 });
  expect(mocks.timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 220 }));
  expect(s.form().props.theme).toBe("light");
  mocks.hold = false; await act(async () => mocks.held!());
  expect(s.form().props.theme).toBe("dark"); expect(s.form().props.value).toBe("draft-secret");
  expect(mocks.mounts).toBe(1); expect(mocks.unmounts).toBe(0); expect(mocks.save).toHaveBeenCalledOnce();
  await act(async () => { await new Promise(resolve => setTimeout(resolve)); });
  expect(mocks.timing).toHaveBeenLastCalledWith(0, expect.objectContaining({ duration: 160 })); expect(cover()).toHaveLength(0);
});
it("does not change the theme late after changing the active scope", async () => {
  mocks.hold = true;
  const s = await mount(); await act(async () => s.form().props.toggle());
  await act(async () => tree!.update(s.content("b")));
  await act(async () => mocks.held!());
  expect(s.form().props.theme).toBe("light"); expect(mocks.save).not.toHaveBeenCalled(); expect(cover()).toHaveLength(0);
});
