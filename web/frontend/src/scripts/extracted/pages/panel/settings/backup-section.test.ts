// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
vi.mock("/scripts/extracted/lib/api-client.js?v=20260506a", () => ({ api: { get }, resolveTargetScope: () => "local", scopeHeaders: () => ({}) }));
// Neighbours that load public assets; this section does not use them.
vi.mock("./fields", () => ({ FIELDS: [], KEY_CATEGORIES: {}, LAYOUT_DEFAULTS: {} }));
vi.mock("./layout-theme", () => ({}));
vi.mock("./layout-palettes", () => ({}));
vi.mock("./branding", () => ({}));
vi.mock("./security", () => ({}));

it.each([[true, "backups"], [false, "files"]])("shows Restore backup only with its module (%s)", async (shown, id) => {
  document.body.innerHTML = `<div id="backup-restore-section" class="hidden"><div id="backup-list"></div></div><div id="no-backup-notice"></div>
    <div><button id="btn-factory-reset"></button><button id="btn-restore-backup" disabled hidden></button></div>`;
  get.mockImplementation(async (path: string) => ({ ok: true, data: path.endsWith("/installed") ? [{ id }] : [{ id: "b1" }] }));
  const { loadBackupSection } = await import("./settings-io");
  await loadBackupSection();
  const button = document.querySelector<HTMLButtonElement>("#btn-restore-backup")!;
  expect(button.hidden).toBe(!shown);
  expect(document.getElementById("backup-restore-section")!.classList.contains("hidden")).toBe(!shown);
  if (!shown) return;
  expect(button.disabled).toBe(true);
  document.querySelector<HTMLInputElement>('input[name="backup-item"]')!.dispatchEvent(new Event("change"));
  expect(button.disabled).toBe(false);
});
