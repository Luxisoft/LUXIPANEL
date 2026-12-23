// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AttachmentsBrowser } from "./ConversationMedia";

afterEach(() => document.body.replaceChildren());

it("uploads new files and stages a conversation image from Multimedia", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onUpload = vi.fn();
  const onClose = vi.fn();
  const onAttachExisting = vi.fn(async () => undefined);
  const image = { name: "foto.png", mimeType: "image/png", url: "/api/ai/attachments/123" };

  await act(async () => {
    root.render(createElement(AttachmentsBrowser, {
      attachments: [image],
      onOpenImage: vi.fn(),
      onUpload,
      onAttachExisting,
      onClose,
    }));
  });

  const buttons = Array.from(document.querySelectorAll("button"));
  const upload = document.querySelector<HTMLButtonElement>("[data-upload-fab]");
  const attach = buttons.find((button) => button.textContent?.includes("Adjuntar al chat"));
  expect(upload!.textContent).toBe("");
  expect(upload!.getAttribute("aria-label")).toContain("Subir archivos");
  expect(document.querySelector("[data-upload-zone]")).toBeNull();
  expect(attach).toBeDefined();

  await act(async () => { upload!.click(); });
  expect(onUpload).toHaveBeenCalledOnce();

  await act(async () => { attach!.click(); });
  expect(onAttachExisting).toHaveBeenCalledWith(image);
  expect(onClose).toHaveBeenCalledOnce();
  await act(async () => { root.unmount(); });
});

const image = { name: "foto.png", mimeType: "image/png", url: "/api/ai/attachments/1" };
const doc = { name: "informe.pdf", mimeType: "application/pdf", url: "/api/ai/attachments/2" };
const zone = () => document.querySelector<HTMLButtonElement>("[data-upload-zone]");
const fab = () => document.querySelector<HTMLButtonElement>("[data-upload-fab]");

async function open(props: Partial<Parameters<typeof AttachmentsBrowser>[0]>) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const all = { attachments: [], onOpenImage: vi.fn(), onUpload: vi.fn(), onDropFiles: vi.fn(async () => true), onClose: vi.fn(), ...props };
  await act(async () => root.render(createElement(AttachmentsBrowser, all)));
  return { ...all, close: () => act(async () => root.unmount()) };
}

async function drop(target: Element, types: string[], files: File[]) {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types, files } });
  await act(async () => { target.dispatchEvent(event); });
  return event;
}

it("fills an empty drawer with the upload zone", async () => {
  const view = await open({});
  expect(zone()!.textContent).toContain("Subir archivos");
  expect(fab()).toBeNull();
  await act(async () => zone()!.click());
  expect(view.onUpload).toHaveBeenCalledOnce();
  await view.close();
});

it("shows the zone on a tab without files and the round button on the others", async () => {
  const view = await open({ attachments: [doc] });
  expect(fab()).not.toBeNull();
  const images = [...document.querySelectorAll("button")].find((button) => button.querySelector(".ti-photo") && button.textContent?.endsWith("0"))!;
  await act(async () => images.click());
  expect(zone()).not.toBeNull();
  expect(fab()).toBeNull();
  await view.close();
});

it("attaches dropped files and closes, but stays open when none is accepted", async () => {
  const file = new File(["x"], "nota.txt", { type: "text/plain" });
  const view = await open({});
  expect((await drop(zone()!, ["text/plain"], [])).defaultPrevented).toBe(false);
  expect(view.onDropFiles).not.toHaveBeenCalled();
  expect((await drop(zone()!, ["Files"], [file])).defaultPrevented).toBe(true);
  expect(view.onDropFiles).toHaveBeenCalledWith([file]);
  expect(view.onClose).toHaveBeenCalledOnce();
  await view.close();

  const rejected = await open({ attachments: [image], onDropFiles: vi.fn(async () => false) });
  await drop(fab()!, ["Files"], [file]);
  expect(rejected.onClose).not.toHaveBeenCalled();
  expect(document.querySelector("[role=alert]")).not.toBeNull();
  await rejected.close();
});

it("offers no upload when the model takes no attachments", async () => {
  const view = await open({ onUpload: undefined, onDropFiles: undefined });
  expect([zone(), fab()]).toEqual([null, null]);
  await view.close();
});
