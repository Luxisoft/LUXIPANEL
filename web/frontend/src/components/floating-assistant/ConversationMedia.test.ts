// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AttachmentsBrowser } from "./ConversationMedia";

afterEach(() => document.body.replaceChildren());

const image = { name: "foto.png", mimeType: "image/png", url: "/api/ai/attachments/1" };
const doc = { name: "informe.pdf", mimeType: "application/pdf", url: "/api/ai/attachments/2" };
const note = new File(["x"], "nota.txt", { type: "text/plain" });
const zone = () => document.querySelector<HTMLElement>("[data-upload-zone]");
const round = () => document.querySelector(".lxp-drawer-fabs");
const local = () => document.querySelector<HTMLButtonElement>("[data-upload-local]")!;
const server = () => document.querySelector<HTMLButtonElement>("[data-upload-server]")!;
const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;

async function open(props: Partial<Parameters<typeof AttachmentsBrowser>[0]> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const all = {
    attachments: [], accept: ".png,.txt", formats: "PNG, TXT", onOpenImage: vi.fn(), onClose: vi.fn(),
    onAddFiles: vi.fn(async () => true), onPickServer: vi.fn(), ...props,
  };
  await act(async () => root.render(createElement(AttachmentsBrowser, all)));
  return { ...all, close: () => act(async () => root.unmount()) };
}

async function choose(files: File[]) {
  Object.defineProperty(input(), "files", { value: files, configurable: true });
  await act(async () => { input().dispatchEvent(new Event("change", { bubbles: true })); });
}

async function drop(target: Element, types: string[], files: File[]) {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types, files } });
  await act(async () => { target.dispatchEvent(event); });
  return event;
}

it("stages a conversation image from Multimedia", async () => {
  const onAttachExisting = vi.fn(async () => undefined);
  const view = await open({ attachments: [image], onAttachExisting });
  const attach = [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("Adjuntar al chat"))!;
  await act(async () => attach.click());
  expect(onAttachExisting).toHaveBeenCalledWith(image);
  expect(view.onClose).toHaveBeenCalledOnce();
  await view.close();
});

it.each([["empty", []], ["with files", [image, doc]]])("opens the device picker at once and the server explorer apart (%s)", async (_name, attachments) => {
  const view = await open({ attachments });
  const picker = vi.spyOn(input(), "click").mockImplementation(() => {});
  await act(async () => local().click());
  expect(picker).toHaveBeenCalledOnce();
  expect(view.onPickServer).not.toHaveBeenCalled();
  await act(async () => server().click());
  expect(view.onPickServer).toHaveBeenCalledOnce();
  expect(picker).toHaveBeenCalledOnce();
  expect(view.onClose).not.toHaveBeenCalled();
  expect(input().accept).toBe(".png,.txt");
  await view.close();
});

it("fills an empty drawer with the zone and labels both buttons", async () => {
  const view = await open();
  expect(round()).toBeNull();
  expect([local().textContent, server().textContent]).toEqual(["Subir desde tu equipo", "Elegir desde el servidor"]);
  expect(zone()!.textContent).toContain("PNG, TXT");
  const picker = vi.spyOn(input(), "click").mockImplementation(() => {});
  await act(async () => zone()!.click());
  expect(picker).toHaveBeenCalledOnce();
  await view.close();
});

it("leaves two round icon buttons with files, server below, and the zone on an empty tab", async () => {
  const view = await open({ attachments: [doc] });
  expect(zone()).toBeNull();
  expect([...round()!.querySelectorAll("button")].map((button) => [button.textContent, button.getAttribute("aria-label")]))
    .toEqual([["", "Subir desde tu equipo"], ["", "Elegir desde el servidor"]]);
  const images = [...document.querySelectorAll("button")].find((button) => button.querySelector(".ti-photo") && button.textContent?.endsWith("0"))!;
  await act(async () => images.click());
  expect(zone()).not.toBeNull();
  expect(round()).toBeNull();
  await view.close();
});

it("attaches the chosen files and closes; cancelling or a rejection keeps it open", async () => {
  const onAddFiles = vi.fn(async () => false);
  const view = await open({ onAddFiles });
  await choose([]);
  expect(onAddFiles).not.toHaveBeenCalled();
  await choose([note]);
  expect(onAddFiles).toHaveBeenCalledWith([note]);
  expect(view.onClose).not.toHaveBeenCalled();
  expect(document.querySelector("[role=alert]")).not.toBeNull();
  expect(input().value).toBe("");
  onAddFiles.mockResolvedValue(true);
  await choose([note]);
  expect(view.onClose).toHaveBeenCalledOnce();
  await view.close();
});

it("attaches dropped files but ignores other drags", async () => {
  const view = await open({ attachments: [image] });
  expect((await drop(local(), ["text/plain"], [])).defaultPrevented).toBe(false);
  expect(view.onAddFiles).not.toHaveBeenCalled();
  expect((await drop(local(), ["Files"], [note])).defaultPrevented).toBe(true);
  expect(view.onAddFiles).toHaveBeenCalledWith([note]);
  expect(view.onClose).toHaveBeenCalledOnce();
  await view.close();
});

it("offers no upload when the model takes no attachments", async () => {
  const view = await open({ onAddFiles: undefined, onPickServer: undefined });
  expect([zone(), round(), input()]).toEqual([null, null, null]);
  await view.close();
});
