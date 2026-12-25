import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatNavbar, useChatNavbarTarget, type ChatNavbarProps } from "./ChatNavbar";
import { ContextSelect } from "./ContextSelect";

let root: Root;
type Props = Omit<ChatNavbarProps, "target">;
let props: Props;
function Navbar(value: Props) { const target = useChatNavbarTarget(); return target ? createElement(ChatNavbar, { ...value, target }) : null; }
beforeEach(() => {
  document.body.innerHTML = '<header data-assistant-topbar><span id="workspace-chat-navbar-controls"></span></header><div id="test-root"></div>';
  root = createRoot(document.getElementById("test-root")!);
  props = { agent: { key: "agent", label: "Agentes IA", value: "", options: [{ key: "", name: "Todos los agentes" }, { key: "root", name: "[QA] Ana" }], onChange: vi.fn() }, terminalAvailable: true, terminalLabel: "Terminal", multimediaLabel: "Multimedia", onTerminal: vi.fn(), onMultimedia: vi.fn() };
});
afterEach(async () => { await act(async () => root.unmount()); document.body.replaceChildren(); });
const trigger = () => document.querySelector<HTMLButtonElement>('[data-picker="agent"]')!;
const key = async (value: string) => act(async () => trigger().dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true })));

it("portals the controls into the navbar and routes keyboard agent selection", async () => {
  await act(async () => root.render(createElement(Navbar, props)));
  expect(document.querySelector("#workspace-chat-navbar-controls")?.contains(trigger())).toBe(true);
  await key("ArrowDown");
  expect(document.querySelectorAll('[role="option"]')).toHaveLength(2);
  await key("End");
  await key("Enter");
  expect(props.agent!.onChange).toHaveBeenCalledWith("root");
  expect(document.querySelector('[data-context-select-menu]')).toBeNull();
  await act(async () => document.querySelector<HTMLButtonElement>('[data-search-target="chat-navbar-terminal"]')!.click());
  await act(async () => document.querySelector<HTMLButtonElement>('[data-search-target="chat-navbar-multimedia"]')!.click());
  expect(props.onTerminal).toHaveBeenCalledOnce();
  expect(props.onMultimedia).toHaveBeenCalledOnce();
});

it("keeps the other buttons in place without a project team and hides Terminal when unavailable", async () => {
  await act(async () => root.render(createElement(Navbar, { ...props, agent: undefined, terminalAvailable: false })));
  const host = document.getElementById("workspace-chat-navbar-controls")!;
  expect(trigger()).toBeNull();
  expect([...host.children].map(node => node.className)).toEqual(["lxp-navbar-gap", "lxp-navbar-tool"]);
  expect(document.querySelector('[data-search-target="chat-navbar-terminal"]')).toBeNull();
});

it("keeps project editing reachable from the selector", async () => {
  const edit = vi.fn();
  await act(async () => root.render(createElement(ContextSelect, { picker: { ...props.agent!, action: { label: "Editar LUXIPANEL", onSelect: edit } } })));
  await act(async () => trigger().click());
  await key("Tab");
  expect(document.activeElement?.textContent).toBe("Editar LUXIPANEL");
  await act(async () => (document.activeElement as HTMLButtonElement).click());
  expect(edit).toHaveBeenCalledOnce();
});

it("closes the menu and moves controls to the current navbar after a SPA swap", async () => {
  await act(async () => root.render(createElement(Navbar, props)));
  await act(async () => trigger().click());
  const previous = document.querySelector("header")!;
  const next = document.createElement("header");
  next.setAttribute("data-assistant-topbar", "");
  next.innerHTML = '<span id="workspace-chat-navbar-controls"></span>';
  await act(async () => { previous.replaceWith(next); document.dispatchEvent(new Event("astro:after-swap")); });
  expect(next.contains(trigger())).toBe(true);
  expect(previous.querySelector('[data-picker="agent"]')).toBeNull();
  expect(document.querySelector('[data-context-select-menu]')).toBeNull();
});

it("keeps the same portal when its Astro host moves above the mobile input", async () => {
  await act(async () => root.render(createElement(Navbar, props)));
  const host = document.getElementById("workspace-chat-navbar-controls")!;
  const composer = document.createElement("div");
  document.body.append(composer);
  composer.append(host);
  await act(async () => document.dispatchEvent(new Event("astro:page-load")));
  expect(composer.contains(trigger())).toBe(true);
  expect(document.querySelectorAll('[data-picker="agent"]')).toHaveLength(1);
  await act(async () => trigger().click());
  await key("End");
  await key("Enter");
  expect(props.agent!.onChange).toHaveBeenCalledWith("root");
});
