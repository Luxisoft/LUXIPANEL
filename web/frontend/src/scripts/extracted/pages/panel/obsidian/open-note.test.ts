// Clicks on the real tree markup must open the note (the row and the button
// that carries the path are different elements).
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn(), confirm: vi.fn(async () => false) }));
vi.mock("/scripts/extracted/lib/api-client.js", () => ({
  api: { get: mocks.get, post: vi.fn(async () => ({ ok: true })), put: vi.fn(async () => ({ ok: true })), patch: vi.fn(async () => ({ ok: true })), delete: vi.fn(async () => ({ ok: true })) },
  resolveTargetScope: () => "local", scopeHeaders: () => ({}),
}));
vi.mock("/scripts/extracted/lib/confirm.js", () => ({ openConfirm: mocks.confirm }));

import { bindOnce } from "./bind";
import { showMobilePane } from "./preview";
import { state } from "./state";
import { renderTree } from "./tree";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const note = (path: string) => ({ path, name: path.split("/").pop()!, sizeBytes: 9, modifiedAt: "", canWrite: true });
const PATHS = ["CLAUDE.md", "Reuniones/Año nuevo & plan.md"];
const button = (path: string) => [...document.querySelectorAll<HTMLElement>("#obs-tree [data-note]")].find((el) => el.dataset.note === path)!;
const click = async (el: Element) => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); await new Promise((resolve) => setTimeout(resolve, 0)); };
const editor = () => $<HTMLTextAreaElement>("obs-editor");

beforeAll(bindOnce);
beforeEach(() => {
  document.body.innerHTML = `<select id="obs-vault-select"></select><aside id="obs-tree-pane" class="flex"><div id="obs-tree"></div></aside>
    <section id="obs-editor-pane" class="flex max-lg:hidden!"><strong id="obs-note-name"></strong><span id="obs-note-path"></span><div id="obs-editor-empty"></div>
    <div id="obs-mode-tabs"></div><textarea id="obs-editor" class="hidden"></textarea><div id="obs-preview" class="hidden"></div></section>`;
  Object.assign(state, { vaultId: "v1", notePath: null, dirty: false, editorMode: "edit", tree: { folders: ["Reuniones"], notes: PATHS.map(note) } });
  state.collapsed.clear();
  mocks.confirm.mockClear();
  mocks.get.mockReset().mockImplementation(async (url: string) => {
    const path = decodeURIComponent(url.split("path=")[1] ?? "");
    return { ok: true, data: { path, content: `# ${path}`, canWrite: true } };
  });
  renderTree();
});

it.each(PATHS)("opens %s from its name and from its icon", async (path) => {
  for (const part of ["span", "i"]) {
    state.notePath = null;
    await click(button(path).querySelector(part)!);
    expect(mocks.get).toHaveBeenLastCalledWith(`/api/obsidian/vaults/v1/note?path=${encodeURIComponent(path)}`);
    expect(editor().value).toBe(`# ${path}`);
    expect(editor().classList.contains("hidden")).toBe(false);
    expect($("obs-note-path").textContent).toBe(path);
    expect($("obs-editor-pane").classList.contains("max-lg:hidden!")).toBe(false);
  }
  expect(mocks.get).toHaveBeenCalledTimes(2);
});

it("does not open the note when renaming, deleting or folding a folder", async () => {
  await click(document.querySelector("[data-delete] i")!);
  expect(mocks.confirm).toHaveBeenCalledTimes(1);
  await click(document.querySelector("[data-rename] i")!);
  await click(document.querySelector(".obs-folder")!);
  expect(state.collapsed.has("Reuniones")).toBe(true);
  expect(mocks.get).not.toHaveBeenCalled();
  expect(state.notePath).toBeNull();
});

it.each([false, true])("returns to the open note without reading it again (unsaved: %s)", async (dirty) => {
  await click(button("CLAUDE.md"));
  if (dirty) { editor().value = "borrador"; state.dirty = true; }
  showMobilePane("tree");
  expect($("obs-editor-pane").classList.contains("max-lg:hidden!")).toBe(true);
  // Desktop shows both panes, so neither may carry the plain class.
  for (const id of ["obs-tree-pane", "obs-editor-pane"]) expect($(id).classList.contains("hidden")).toBe(false);
  await click(button("CLAUDE.md"));
  expect($("obs-editor-pane").classList.contains("max-lg:hidden!")).toBe(false);
  expect(editor().value).toBe(dirty ? "borrador" : "# CLAUDE.md");
  expect(state.dirty).toBe(dirty);
  expect(mocks.get).toHaveBeenCalledTimes(1);
  expect(mocks.confirm).not.toHaveBeenCalled();
});
