import React from "react";
import { act, create } from "react-test-renderer";
import { expect, it, vi } from "vitest";
const events = vi.hoisted(() => new Map<string, () => void>());
vi.mock("react-native", () => ({ Platform: { OS: "android" }, Keyboard: { isVisible: () => false, addListener: (name: string, fn: () => void) => { events.set(name, fn); return { remove: () => events.delete(name) }; } } }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 48 }) }));
import { useBottomInset } from "./useBottomInset";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it("drops the room for the system bar while the keyboard covers it", async () => {
  const Probe = () => React.createElement("probe", { inset: useBottomInset() } as any);
  let tree!: ReturnType<typeof create>;
  await act(async () => { tree = create(<Probe />); });
  const inset = () => tree.root.findByType("probe" as any).props.inset;
  expect(inset()).toBe(48);
  await act(async () => events.get("keyboardDidShow")!()); expect(inset()).toBe(0);
  await act(async () => events.get("keyboardDidHide")!()); expect(inset()).toBe(48);
  await act(async () => tree.unmount()); expect(events.size).toBe(0);
});
