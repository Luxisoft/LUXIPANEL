// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { GeneralTab } from "./GeneralTab";
import type { AssistantConfigState } from "./assistant-api";
import { effortFromLabel, effortLabel, normalizeReasoningEffort, CHAT_REASONING_EFFORTS } from "./reasoning-effort";
vi.mock("./AssistantPreferences", () => ({ AssistantPreferences: () => createElement("div", { "data-preferences": "" }) }));

it("General keeps only what the chat does not offer", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  const config = { activeProvider: "codex", defaultChatProvider: "codex", defaultChatModel: "gpt-6-astra", defaultChatEffort: "max", providers: { codex: { active: true } } } as AssistantConfigState;
  await act(async () => root.render(createElement(GeneralTab, { config, onConfigChange: vi.fn() })));
  expect([...host.querySelectorAll("select")].map(select => select.id)).toEqual(["lxp-assistant-default-agents-tab", "lxp-assistant-default-conversations-tab"]);
  expect(host.querySelector("[data-preferences]")).not.toBeNull();
  expect(host.textContent).not.toContain("gpt-6-astra");
  await act(async () => root.unmount()); host.remove();
});
it("normalizes missing and invalid reasoning to Auto", () => {
  expect(normalizeReasoningEffort(undefined)).toBe("");
  expect(normalizeReasoningEffort("invalid")).toBe("");
  expect(normalizeReasoningEffort("xhigh")).toBe("xhigh");
});
it("maps every level to its slider option and back", () => {
  for (const effort of CHAT_REASONING_EFFORTS) expect(effortFromLabel(effortLabel(effort))).toBe(effort);
});
