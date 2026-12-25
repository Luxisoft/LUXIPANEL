// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ModuleShell from "./ModuleShell";
import { tabIcon } from "./module-icons";

const labels = { search: "Buscar", filters: "Filtros", actions: "Acciones", settings: "Configuración", close: "Cerrar" };
let root: Root, host: HTMLElement;
const settings = vi.fn(), close = vi.fn();
const render = (moduleKey: string, settingsAvailable = true) => act(async () => root.render(createElement(ModuleShell,
  { title: "Correo", moduleKey, labels, settingsAvailable, onSettings: settings, onClose: close }, createElement("main"))));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("keeps only the title and close in the top bar, with settings in the left menu", async () => {
  await render("mail");
  const buttons = host.querySelectorAll<HTMLElement>("[data-module-title-bar] button");
  expect(buttons).toHaveLength(1);
  expect(host.querySelector("[data-module-title-actions]")!.childElementCount).toBe(0);
  buttons[0].click();
  expect(close).toHaveBeenCalledOnce();
  host.querySelector<HTMLElement>("[data-module-menu] #workspace-quick-settings")!.click();
  expect(settings).toHaveBeenCalledOnce();
  expect(host.querySelector("[data-module-menu] [aria-current=page]")?.textContent).toBe("Correo");
});

it("names the active tab and follows it when it changes", async () => {
  await render("mail");
  const slot = host.querySelector<HTMLElement>("[data-module-header-tabs-slot]")!;
  await act(async () => {
    slot.innerHTML = '<button data-module-header-proxy="tab" data-active="true" data-tab-title="Correos" data-tab-icon="ti-mail"></button><button data-module-header-proxy="tab" data-active="false" data-tab-title="Filtros de spam" data-tab-icon="ti-mail-off"></button>';
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  const title = () => host.querySelector("#workspace-quick-title")?.textContent;
  expect(title()).toBe("Correos");
  await act(async () => {
    (slot.children[0] as HTMLElement).dataset.active = "false";
    (slot.children[1] as HTMLElement).dataset.active = "true";
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  expect(title()).toBe("Filtros de spam");
  expect(host.querySelector("[data-module-title-bar] > i")?.className).toContain("ti-mail-off");
});

it("does not add a second menu to the inbox and hides settings without permission", async () => {
  await render("mail/[id]/inbox:7");
  expect(host.querySelector("[data-module-menu]")).toBeNull();
  await render("mail", false);
  expect(host.querySelector<HTMLElement>("#workspace-quick-settings")!.hidden).toBe(true);
});

it("gives an icon to tabs that do not bring one", () => {
  const tab = document.createElement("button");
  tab.id = "tab-rules";
  expect(tabIcon("firewall", tab)).toBe("wall");
  expect(tabIcon("nginx", tab)).toBe("list-check");
  tab.id = "tab-unknown";
  expect(tabIcon("nginx", tab)).toBe("point");
});

it.each(["files", "terminal"])("gives %s its own settings and close beside its tabs", async (moduleKey) => {
  await render(moduleKey);
  const [open, exit] = host.querySelectorAll<HTMLElement>("[data-own-layout-bar] [data-own-layout-controls] button");
  open.click(); exit.click();
  expect(open.textContent).toBe("Configuración");
  expect(settings).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  expect(host.querySelectorAll("#workspace-quick-settings")).toHaveLength(1);
  await render(moduleKey, false);
  expect(host.querySelector<HTMLElement>("[data-own-layout-controls] button")!.hidden).toBe(true);
  await render("mail");
  expect(host.querySelector("[data-own-layout-controls],[data-own-layout-frame]")).toBeNull();
});
