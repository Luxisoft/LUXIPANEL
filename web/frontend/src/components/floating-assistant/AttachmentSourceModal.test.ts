// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { AttachmentSourceModal } from "./AttachmentSourceModal";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.replaceChildren(); });

it("opens on the server files, with nothing to choose before, and attaches the selection", async () => {
  const list = vi.spyOn(api, "get").mockResolvedValue({ ok: true, status: 200, data: [
    { name: "fotos", path: "/fotos", isDir: true }, { name: "logo.png", path: "/logo.png" }, { name: "datos.bin", path: "/datos.bin" },
  ] } as never);
  vi.stubGlobal("fetch", vi.fn(async () => new Response("x")));
  const onAttachServerFiles = vi.fn(async () => true), onClose = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const show = (open: boolean) => act(async () => root.render(createElement(AttachmentSourceModal, {
    open, support: { acceptAttr: ".png", label: "PNG", accepts: (mime: string) => mime === "image/png" },
    provider: "claude", mode: "cli", onClose, onAttachServerFiles,
  })));
  await show(false);
  expect(list).not.toHaveBeenCalled();
  await show(true);
  expect(list).toHaveBeenCalledWith("/api/files/list", { params: { path: "/" } });
  expect(host.textContent).toContain("Seleccionar desde el servidor");
  expect(host.querySelector(".ti-upload")).toBeNull();

  const boxes = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  expect(boxes.map((box) => box.disabled)).toEqual([false, true]);
  await act(async () => boxes[0]!.click());
  await act(async () => [...host.querySelectorAll("button")].at(-1)!.click());
  expect(onAttachServerFiles).toHaveBeenCalledOnce();
  expect((onAttachServerFiles.mock.calls as unknown as File[][][])[0]![0]![0]!.name).toBe("logo.png");
  expect(onClose).toHaveBeenCalled();
  await act(async () => root.unmount());
});
