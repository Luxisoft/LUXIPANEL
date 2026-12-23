import React, { useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it } from "vitest";
import { NativeModuleContext } from "../screens/main/native-module-visibility";
import { clearSavedChanges, hasUnsavedChanges, useDraftField } from "./unsaved-changes";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer, type: (text: string) => void, fill: (text: string) => void;
function Field({ enabled }: { enabled?: boolean }) {
  const [value, setValue] = useState("a"), edit = useDraftField(value, enabled);
  type = text => { edit(text); setValue(text); };
  fill = setValue;
  return null;
}
const mount = (visible = true, enabled?: boolean) => {
  const node = <NativeModuleContext.Provider value={{ key: "srv:users", panelId: "srv", visible }}><Field enabled={enabled} /></NativeModuleContext.Provider>;
  act(() => { if (tree) tree.update(node); else tree = create(node); });
};
afterEach(() => { act(() => tree.unmount()); tree = undefined as never; expect(hasUnsavedChanges()).toBe(false); });

it("marks what the person types until it returns to the original", () => {
  mount();
  expect(hasUnsavedChanges()).toBe(false);
  act(() => type("ab")); expect(hasUnsavedChanges()).toBe(true);
  act(() => type("abc")); act(() => type("a")); expect(hasUnsavedChanges()).toBe(false);
});
it("clears it when the form fills the field again", () => {
  mount();
  act(() => type("ab")); act(() => fill("z"));
  expect(hasUnsavedChanges()).toBe(false);
});
it("clears it after saving and starts again from the saved text", () => {
  mount();
  act(() => type("ab")); clearSavedChanges("other"); expect(hasUnsavedChanges()).toBe(true);
  clearSavedChanges("srv"); expect(hasUnsavedChanges()).toBe(false);
  act(() => type("abc")); expect(hasUnsavedChanges()).toBe(true);
  act(() => type("ab")); expect(hasUnsavedChanges()).toBe(false);
});
it("keeps the draft of a hidden module when another one saves", () => {
  mount(); act(() => type("ab")); mount(false);
  clearSavedChanges("srv"); expect(hasUnsavedChanges()).toBe(true);
});
it("ignores search fields", () => { mount(true, false); act(() => type("ab")); expect(hasUnsavedChanges()).toBe(false); });
