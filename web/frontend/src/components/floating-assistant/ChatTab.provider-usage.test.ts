// @vitest-environment happy-dom
import { act, createElement, useEffect, useRef, useState } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatTab } from "./ChatTab";
import type { AssistantConfigState } from "./assistant-api";

const m = vi.hoisted(() => ({ patchConfig: vi.fn(), setProvider: vi.fn(), getConfig: vi.fn(), pane: {} as Record<string, any>, mounts: 0 }));
vi.mock("./assistant-api", async original => {
  const actual = await original<typeof import("./assistant-api")>();
  return { ...actual, assistantApi: { ...actual.assistantApi, patchConfig: m.patchConfig, setProvider: m.setProvider, getConfig: m.getConfig } };
});
vi.mock("./ChatPane", () => ({
  ChatPane: (props: Record<string, any>) => {
    m.pane = props;
    useEffect(() => { m.mounts++; }, []);
    return createElement("div", { "data-pane": props.provider, "data-active": String(props.active) });
  },
}));
vi.mock("./PanelModulesDashboard", () => ({
  PanelModulesDashboard: () => createElement("div", { "data-modules-dashboard": "" }),
}));
let nextBarId = 0;
vi.mock("./CliUsageBars", () => ({
  CliUsageBars: ({ provider }: { provider: string }) => {
    const instance = useRef(++nextBarId);
    return createElement("div", { "data-usage-provider": provider, "data-instance": instance.current });
  },
}));
vi.mock("./i18n", () => ({ useAssistantI18n: () => ({ chatTab: {} }) }));
const base = {
  enabled: true, activeProvider: "claude", defaultChatProvider: "claude", defaultChatModel: "opus", defaultChatEffort: "high",
  providers: { claude: { active: true, mode: "cli" }, codex: { active: true, mode: "cli" }, gemini: { active: false, mode: "api", api: { hasApiKey: true } } },
} as unknown as AssistantConfigState;
const catalog = (providerId: string, ...ids: string[]) => ({ providerId, mode: "cli", status: "verified", source: "cli", checkedAt: "2026-12-22T00:00:00.000Z",
  models: [...ids.map(id => ({ id, label: id, available: true })), { id: "not-entitled", label: "x", available: false }] });
const catalogs = { claude: catalog("claude", "opus", "sonnet"), codex: catalog("codex", "gpt") } as never;

let host: HTMLDivElement, root: Root, saved: AssistantConfigState;
function Chat({ initial, ...props }: { initial: AssistantConfigState } & Partial<Parameters<typeof ChatTab>[0]>) {
  const [config, setConfig] = useState(initial);
  return createElement(ChatTab, { enabled: true, config, onConfigChange: setConfig, onOpenProviders: vi.fn(), providerCatalogs: catalogs, ...props });
}
const render = async (initial = base, props: Partial<Parameters<typeof ChatTab>[0]> = {}) => {
  saved = initial;
  await act(async () => { root.render(createElement(Chat, { initial, ...props })); });
};
const chosen = () => ({ provider: m.pane.provider, model: m.pane.selectedModel, effort: m.pane.selectedEffort });

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.mounts = 0; m.pane = {};
  m.patchConfig.mockReset().mockImplementation(async patch => (saved = { ...saved, ...patch }));
  m.setProvider.mockReset().mockImplementation(async (id: string) => (saved = { ...saved, providers: { ...saved.providers, [id]: { ...(saved.providers as any)[id], active: true } } }));
  m.getConfig.mockReset().mockImplementation(async () => saved);
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); });

it("opens on the saved AI and changes it for every chat in the same pane", async () => {
  await render();
  expect(chosen()).toEqual({ provider: "claude", model: "opus", effort: "high" });
  const bar = host.querySelector("[data-usage-provider]")!.getAttribute("data-instance");
  await act(async () => m.pane.mobileProviderNav.onSelect("codex"));
  // Another provider starts on Auto; reasoning is shared and stays.
  expect(m.patchConfig).toHaveBeenCalledExactlyOnceWith({ defaultChatProvider: "codex", defaultChatModel: "" });
  expect(chosen()).toEqual({ provider: "codex", model: "", effort: "high" });
  // Same pane: the open chat, its draft and attachments stay in place.
  expect(m.mounts).toBe(1);
  expect(host.querySelectorAll("[data-pane]")).toHaveLength(1);
  expect(host.querySelector("[data-usage-provider]")!.getAttribute("data-usage-provider")).toBe("codex");
  expect(host.querySelector("[data-usage-provider]")!.getAttribute("data-instance")).not.toBe(bar);
});
it("saves model and reasoning as the shared choice", async () => {
  await render();
  await act(async () => m.pane.onModelChange("sonnet"));
  await act(async () => m.pane.onEffortChange("max"));
  expect(m.patchConfig.mock.calls).toEqual([[{ defaultChatModel: "sonnet" }], [{ defaultChatEffort: "max" }]]);
  expect(chosen()).toEqual({ provider: "claude", model: "sonnet", effort: "max" });
});
it("shows a provider before choosing it only if it works, and enables it on choice", async () => {
  await render(base, { operationalProviders: ["claude"], selectableOperationalProviders: ["claude", "gemini"] });
  expect(m.pane.mobileProviderNav.options.map((option: { id: string }) => option.id)).toEqual(expect.arrayContaining(["claude", "gemini"]));
  expect(m.pane.mobileProviderNav.options).toHaveLength(2);
  await act(async () => m.pane.mobileProviderNav.onSelect("gemini"));
  expect(m.setProvider).toHaveBeenCalledWith("gemini", { active: true });
  expect(chosen().provider).toBe("gemini");
});
it("returns to the saved AI and says so when a change cannot be saved", async () => {
  await render();
  m.patchConfig.mockRejectedValueOnce(new Error("offline"));
  let settled!: boolean;
  await act(async () => { m.pane.mobileProviderNav.onSelect("codex"); settled = await m.pane.selectionSettled(); });
  expect(settled).toBe(false);
  expect(m.pane.selectionFailed).toBe(true);
  expect(chosen()).toEqual({ provider: "claude", model: "opus", effort: "high" });
  await act(async () => m.pane.mobileProviderNav.onSelect("codex"));
  expect(m.pane.selectionFailed).toBe(false);
  expect(chosen().provider).toBe("codex");
});
it("saves quick changes one at a time and keeps the last one", async () => {
  await render();
  let release!: () => void;
  m.patchConfig.mockImplementationOnce(patch => new Promise(resolve => { release = () => resolve(saved = { ...saved, ...patch }); }));
  await act(async () => { for (const effort of ["low", "medium", "max"]) m.pane.onEffortChange(effort); });
  expect(m.patchConfig).toHaveBeenCalledTimes(1);
  expect(chosen().effort).toBe("max");
  await act(async () => { release(); await m.pane.selectionSettled(); });
  expect(m.patchConfig.mock.calls.at(-1)).toEqual([{ defaultChatEffort: "max" }]);
  expect(m.patchConfig).toHaveBeenCalledTimes(2);
  expect(chosen().effort).toBe("max");
});
it("opening an old chat or an external request never changes the AI", async () => {
  await render(base, { openReq: { kind: "conversation", conversationId: "old", nonce: 1 } });
  expect(m.pane.openConversationId).toBe("old");
  await act(async () => root.unmount()); root = createRoot(host);
  await render(base, { openReq: { kind: "agent", agentId: "qa", projectId: "p", nonce: 2 } });
  expect(m.pane).toMatchObject({ openAgentId: "qa", openProjectId: "p" });
  expect(chosen().provider).toBe("claude");
  expect(m.patchConfig).not.toHaveBeenCalled();
});
it("picks up a change made by a chat command or another tab", async () => {
  await render();
  saved = { ...saved, defaultChatProvider: "codex", defaultChatModel: "gpt" };
  await act(async () => m.pane.onSelectionCommand());
  expect(chosen()).toEqual({ provider: "codex", model: "gpt", effort: "high" });
  expect(m.getConfig).toHaveBeenCalledWith(true);
});
it("offers only live available models and clears one the account lost, once", async () => {
  m.patchConfig.mockRejectedValue(new Error("offline"));
  await render({ ...base, defaultChatModel: "retired" });
  expect(m.pane.modelOptions).toEqual(["opus", "sonnet"]);
  expect(m.patchConfig).toHaveBeenCalledExactlyOnceWith({ defaultChatModel: "" });
});
it("keeps the saved model while its catalogue is unknown", async () => {
  await render({ ...base, defaultChatModel: "retired" }, { providerCatalogs: {} });
  expect(m.patchConfig).not.toHaveBeenCalled();
});
it("starts on a provider that works when nobody has chosen one", async () => {
  await render({ ...base, defaultChatProvider: undefined, defaultChatModel: undefined }, { operationalProviders: ["codex"], selectableOperationalProviders: ["codex"] });
  expect(m.patchConfig).toHaveBeenCalledExactlyOnceWith({ defaultChatProvider: "codex", defaultChatModel: "" });
  expect(chosen().provider).toBe("codex");
});
it("keeps an explicit choice visible while it is unavailable", async () => {
  await render(base, { operationalProviders: ["codex"], selectableOperationalProviders: ["codex"] });
  expect(chosen().provider).toBe("claude");
  expect(m.pane.mobileProviderNav.options).toHaveLength(2);
  expect(m.patchConfig).not.toHaveBeenCalled();
});
it("replaces Chatbox with the panel-module dashboard when no provider is operational", async () => {
  await render(base, { operationalProviders: [], selectableOperationalProviders: [] });
  expect(host.querySelector("[data-modules-dashboard]")).not.toBeNull();
  expect(host.querySelector("[data-pane]")).toBeNull();
});
