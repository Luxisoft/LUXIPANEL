// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

const KEY = "lxp.assistant.paneState.v2";
const load = async () => { vi.resetModules(); return (await import("./chat-ui-state")).chatUiState; };
afterEach(() => { window.sessionStorage.clear(); vi.resetModules(); });

it("reopens the same chat and draft after a reload, without persisting attachments", async () => {
  const first = await load();
  first.patchPane({ activeId: "chat", draft: "Sin enviar", currentProjectId: "p", attachments: [{ name: "a.txt", mimeType: "text/plain", dataBase64: "c2VjcmV0" }] });
  expect(window.sessionStorage.getItem(KEY)).not.toContain("c2VjcmV0");
  expect((await load()).getPane()).toEqual({ activeId: "chat", draft: "Sin enviar", currentProjectId: "p", currentAgentId: null, attachments: [] });
});
it("recovers the visible chat saved by the version with one pane per provider", async () => {
  window.sessionStorage.setItem(KEY, JSON.stringify({ scope: "", activeProvider: "codex", panes: {
    claude: { activeId: "hidden", currentProjectId: null, draft: "" },
    codex: { activeId: "visible", currentProjectId: "p", currentAgentId: "a", draft: "Borrador" },
  } }));
  expect((await load()).getPane()).toMatchObject({ activeId: "visible", currentProjectId: "p", currentAgentId: "a", draft: "Borrador" });
});
it("forgets the open chat when the server changes", async () => {
  const state = await load();
  state.patchPane({ activeId: "chat", draft: "x" });
  window.dispatchEvent(new Event("luxipanel:target-changed"));
  expect(state.getPane()).toMatchObject({ activeId: null, draft: "" });
  expect((await load()).getPane().activeId).toBeNull();
});
