// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { isProviderOperational, useProviderAvailability } from "./use-provider-availability";
import { assistantApi, type AssistantConfigState, type AssistantProviderState, type ProviderModelCatalog } from "./assistant-api";

const cliCatalog: ProviderModelCatalog = {
  providerId: "codex", mode: "cli", status: "verified", source: "cli", checkedAt: "2026-10-25T00:00:00.000Z",
  models: [{ id: "gpt-cli", label: "GPT CLI", available: true }],
};

describe("provider availability", () => {
  it("accepts a verified API catalogue with available models", () => {
    const provider = { mode: "api", api: { hasApiKey: true }, cli: { installed: false, loggedIn: false } } as AssistantProviderState;
    const catalog: ProviderModelCatalog = { ...cliCatalog, mode: "api", status: "verified", source: "provider-api" };
    expect(isProviderOperational(provider, catalog)).toBe(true);
  });

  it("requires both installation and login for a CLI catalogue", () => {
    const ready = { mode: "cli", api: { hasApiKey: false }, cli: { installed: true, loggedIn: true } } as AssistantProviderState;
    const signedOut = { ...ready, cli: { installed: true, loggedIn: false } } as AssistantProviderState;
    expect(isProviderOperational(ready, cliCatalog)).toBe(true);
    expect(isProviderOperational(signedOut, cliCatalog)).toBe(false);
    expect(isProviderOperational(ready, { ...cliCatalog, status: "unverified", source: "curated" })).toBe(false);
  });

  it("never treats an unverified API inventory as usable", () => {
    const provider = { mode: "api", api: { hasApiKey: true }, cli: { installed: false, loggedIn: false } } as AssistantProviderState;
    const catalog: ProviderModelCatalog = { ...cliCatalog, mode: "api", status: "unverified", source: "curated" };
    expect(isProviderOperational(provider, catalog)).toBe(false);
  });

  it("checks again only when a credential or transport changes, never when the AI does", async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const read = vi.spyOn(assistantApi, "getProviderModelCatalog").mockResolvedValue(cliCatalog);
    const codex = { mode: "cli", active: true, api: { hasApiKey: false }, cli: { installed: true, loggedIn: true } } as AssistantProviderState;
    const config = { enabled: true, activeProvider: "codex", providers: { codex } } as AssistantConfigState;
    const checking: boolean[] = [];
    function Probe({ config }: { config: AssistantConfigState }) { checking.push(useProviderAvailability(config).checking); return null; }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(Probe, { config })));
    expect(checking.at(-1)).toBe(false);
    checking.length = 0;
    await act(async () => root.render(createElement(Probe, { config: { ...config, defaultChatModel: "other", defaultChatEffort: "max", providers: { codex: { ...codex, active: false } } as never } })));
    expect(checking).not.toContain(true);
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => root.render(createElement(Probe, { config: { ...config, providers: { codex: { ...codex, cli: { ...codex.cli, loggedIn: false } } } as never } })));
    expect(read).toHaveBeenCalledTimes(2);
    await act(async () => root.unmount());
    read.mockRestore();
  });
});
