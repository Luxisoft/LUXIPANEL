// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DrawerNav } from "./DrawerNav";

let root: Root, host: HTMLElement, compact = true, changed: () => void = () => {};
const chosen = vi.fn(), below = vi.fn();
const entry = (name: string, hidden = false) => createElement("button", { key: name, type: "button", hidden, onClick: () => chosen(name) }, name);
const render = (...entries: ReturnType<typeof entry>[]) => act(async () => root.render(createElement(DrawerNav, { "aria-label": "Correo" }, entries)));
const nav = () => host.querySelector("nav")!;
const toggle = () => host.querySelector<HTMLButtonElement>(".lxp-drawer-nav-toggle");
const flip = (open: boolean) => { nav().toggleAttribute("data-test-open", open); nav().dispatchEvent(Object.assign(new Event("toggle"), { newState: open ? "open" : "closed" })); };

beforeEach(() => {
  compact = true;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(window, "matchMedia").mockImplementation(() => ({ get matches() { return compact; }, addEventListener: (_: string, run: () => void) => { changed = run; }, removeEventListener() {} }) as unknown as MediaQueryList);
  // happy-dom has no popovers: model only the open state and its event.
  const matches = HTMLElement.prototype.matches;
  vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (this: HTMLElement, selector: string) { return selector === ":popover-open" ? this.hasAttribute("data-test-open") : matches.call(this, selector); });
  HTMLElement.prototype.hidePopover = function () { flip(false); };
  document.documentElement.lang = "es";
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  document.addEventListener("keydown", below);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.removeEventListener("keydown", below);
  document.body.innerHTML = ""; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks();
});

it("turns the same menu into a dropdown on tablet and phone, and back on desktop", async () => {
  await render(entry("Uno"), entry("Dos"));
  const menu = nav();
  expect(menu.getAttribute("popover")).toBe("auto");
  expect(toggle()?.getAttribute("aria-label")).toBe("Abrir menú");
  expect(toggle()?.getAttribute("aria-controls")).toBe(menu.id);
  await act(async () => { compact = false; changed(); });
  expect(nav()).toBe(menu);
  expect(menu.hasAttribute("popover")).toBe(false);
  expect(toggle()).toBeNull();
});

it("closes after choosing an entry, once the entry has run", async () => {
  await render(entry("Uno"), entry("Dos"));
  await act(async () => flip(true));
  expect(toggle()?.getAttribute("aria-expanded")).toBe("true");
  await act(async () => { nav().querySelectorAll("button")[1].click(); await new Promise(resolve => setTimeout(resolve, 5)); });
  expect(chosen).toHaveBeenCalledWith("Dos");
  expect(toggle()?.getAttribute("aria-expanded")).toBe("false");
});

it("keeps Escape from reaching the drawer only while the menu is open", async () => {
  await render(entry("Uno"), entry("Dos"));
  const press = () => act(async () => { host.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
  await act(async () => flip(true));
  await press();
  expect(below).not.toHaveBeenCalled();
  expect(toggle()?.getAttribute("aria-expanded")).toBe("false");
  await press();
  expect(below).toHaveBeenCalledOnce();
});

it("shows no button without a choice, as with settings hidden by permissions", async () => {
  await render(entry("Vista"), entry("Configuración", true));
  expect(toggle()).toBeNull();
  await render(entry("Vista"), entry("Configuración"));
  expect(toggle()).not.toBeNull();
});
