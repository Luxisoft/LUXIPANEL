// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { beforeEach, expect, it, vi } from "vitest";

const { page } = vi.hoisted(() => ({ page: vi.fn() }));
vi.mock("../repositories/assistant-audit.repository.js", () => ({ assistantAuditRepository: { page } }));
vi.mock("../services/agent.service.js", () => ({ agentService: {} }));
vi.mock("../../../shared/executor/index.js", () => ({ getExecutor: () => "target" }));
import { auditController } from "./audit.controller.js";

beforeEach(() => page.mockReset().mockResolvedValue({ entries: [], total: 0, providers: [] }));

it.each([
  [{}, { limit: 100, offset: 0 }],
  [{ limit: "10", offset: "20", provider: "codex" }, { limit: 10, offset: 20, provider: "codex" }],
  [{ limit: "abc", offset: "-5", provider: ["a", "b"] }, { limit: 100, offset: 0 }],
  [{ limit: "9999", offset: "1.9", provider: " " }, { limit: 500, offset: 1 }],
])("reads the page from %j", async (query, expected) => {
  const json = vi.fn();
  await auditController.list({ query } as never, { json } as never, vi.fn());
  await vi.waitFor(() => expect(json).toHaveBeenCalledWith({ ok: true, entries: [], total: 0, providers: [] }));
  expect(page).toHaveBeenCalledWith("target", expected);
});
