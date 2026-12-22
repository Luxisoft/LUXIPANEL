// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ page: vi.fn(), getConfig: vi.fn(), setAutoApproveTools: vi.fn() }));
vi.mock("./assistant-api", async original => ({
  ...await original<Record<string, unknown>>(),
  assistantAuditApi: { page: api.page },
  assistantApi: { getConfig: api.getConfig, setAutoApproveTools: api.setAutoApproveTools },
}));
vi.mock("./use-module-catalog", () => ({ useModuleCatalog: () => {} }));
import { AccessTab } from "./AccessTab";

const row = (i: number, provider = "claude") => ({ id: `${provider}-${i}`, ts: "2026-01-01T00:00:00Z", provider, tool: `tool.${provider}.${i}`, success: true, durationMs: 1 });
const answer = ({ limit, offset, provider }: { limit: number; offset: number; provider: string | null }) => {
  const total = provider ? 12 : 23;
  return { entries: Array.from({ length: Math.min(limit, total - offset) }, (_, i) => row(offset + i, provider ?? "claude")), total, providers: ["claude", "codex"] };
};
let root: Root;
const button = (label: string) => [...document.querySelectorAll("button")].find(node => node.textContent?.trim().toLowerCase() === label || node.querySelector(`.ti-${label}`))!;
const click = (label: string) => act(async () => button(label).click());
const items = () => [...document.querySelectorAll("li")].map(node => node.textContent ?? "");

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  document.body.innerHTML = '<div id="host"></div>';
  api.page.mockReset().mockImplementation(async query => answer(query));
  api.getConfig.mockReset().mockResolvedValue({ approval: { mode: "manual", autoApproveTools: Array.from({ length: 14 }, (_, i) => `files.t${i}`) } });
  root = createRoot(document.getElementById("host")!);
  await act(async () => root.render(createElement(AccessTab)));
});
afterEach(async () => { await act(async () => root.unmount()); });

it("requests ten entries per page and leaves the closed tab unloaded", async () => {
  expect(api.page.mock.calls).toEqual([[{ limit: 10, offset: 0, provider: null }]]);
  expect(api.getConfig).not.toHaveBeenCalled();
  expect(items()).toHaveLength(10);
  expect(document.body.textContent).toContain("1 / 3");
  await click("chevron-right"); await click("chevron-right");
  expect(api.page).toHaveBeenLastCalledWith({ limit: 10, offset: 20, provider: null });
  expect(items()).toHaveLength(3);
  expect(button("chevron-right").disabled).toBe(true);
  await click("codex");
  expect(api.page).toHaveBeenLastCalledWith({ limit: 10, offset: 0, provider: "codex" });
  expect(document.body.textContent).toContain("1 / 2");
});

it("keeps the current page while loading and ignores a late answer", async () => {
  let release!: (value: unknown) => void;
  api.page.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  await click("chevron-right");
  expect(items()[0]).toContain("tool.claude.0");
  await click("codex");
  expect(items()[0]).toContain("tool.codex.0");
  await act(async () => release(answer({ limit: 10, offset: 10, provider: null })));
  expect(items()[0]).toContain("tool.codex.0");
});

it("returns to the last page when the log shrinks and reports errors", async () => {
  api.page.mockResolvedValueOnce({ entries: [], total: 4, providers: ["claude"] }).mockResolvedValueOnce({ entries: [row(1)], total: 4, providers: ["claude"] });
  await click("chevron-right");
  expect(api.page).toHaveBeenLastCalledWith({ limit: 10, offset: 0, provider: null });
  api.page.mockRejectedValueOnce(new Error("sin conexión"));
  await click("refresh");
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("sin conexión");
  expect(items()).toHaveLength(1);
});

it("pages the approval list and revokes from the visible page", async () => {
  await act(async () => document.getElementById("assistant-access-tab-approval")!.click());
  expect(items()).toHaveLength(10);
  await click("chevron-right");
  expect(items()).toHaveLength(4);
  api.setAutoApproveTools.mockImplementation(async (tools: string[]) => ({ approval: { mode: "manual", autoApproveTools: tools } }));
  await act(async () => document.querySelector<HTMLButtonElement>("li button")!.click());
  expect(api.setAutoApproveTools.mock.calls[0]![0]).not.toContain("files.t10");
  expect(items()).toHaveLength(3);
});
