// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ messages: vi.fn() }));
vi.mock("../repositories/conversations.repository.js", () => ({ conversationsRepository: { messages: m.messages } }));
import { turnsMissedByProvider } from "./provider-catch-up.js";
import type { Executor } from "../../../shared/executor/index.js";

const user = (content: string) => ({ role: "user", content });
const by = (provider: string | undefined, content: string) => ({ role: "assistant", provider, content });
const missed = (...items: unknown[]) => {
  m.messages.mockResolvedValue({ items });
  return turnsMissedByProvider({} as Executor, "chat", "claude");
};
beforeEach(() => { m.messages.mockReset(); });

it("is empty while the same provider keeps answering", async () => {
  expect(await missed(user("a"), by("claude", "b"), user("c"))).toBe("");
  // Old messages have no provider: treat them as its own instead of repeating them.
  expect(await missed(user("a"), by(undefined, "b"), user("c"))).toBe("");
  // An unanswered earlier turn was already sent to this provider.
  expect(await missed(by("claude", "a"), user("b"), user("c"))).toBe("");
});
it("returns only what happened after its last answer, without the current turn", async () => {
  expect(await missed(user("1"), by("claude", "2"), user("3"), by("codex", "4"), user("5"))).toBe("Usuario: 3\n\nAsistente: 4");
});
it("keeps the newest turns when the budget runs out", async () => {
  const text = await missed(...Array.from({ length: 20 }, (_, i) => by("codex", `n${i} ${"x".repeat(5000)}`)), user("now"));
  expect(text.length).toBeLessThan(25_000);
  expect(text).toContain("n19 ");
  expect(text).not.toContain("n0 ");
});
it("does not block the turn when history cannot be read", async () => {
  m.messages.mockRejectedValue(new Error("offline"));
  expect(await turnsMissedByProvider({} as Executor, "chat", "claude")).toBe("");
});
