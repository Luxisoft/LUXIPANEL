// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import FloatingTerminalDrawer from "./FloatingTerminalDrawer";

vi.mock("./TerminalPanel", () => ({ default: () => null }));

it("paints no floating button over the chat or the modules, and still opens on request", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const open = vi.fn(() => true);
  Object.assign(window, { __lxpInternalModules: { open } });
  const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
  await act(async () => root.render(createElement(FloatingTerminalDrawer, { locale: "es", isAdmin: true })));
  expect(document.querySelector("button")).toBeNull();
  window.__lxpFloatingTerminalAPI!.requestOpen();
  expect(open).toHaveBeenCalledWith("/panel/terminal");
  await act(async () => root.unmount());
  expect(window.__lxpFloatingTerminalAPI).toBeUndefined();
});
