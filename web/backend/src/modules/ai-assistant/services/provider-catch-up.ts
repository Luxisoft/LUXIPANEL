// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { Executor } from "../../../shared/executor/index.js";
import { conversationsRepository } from "../repositories/conversations.repository.js";
import { stripAskBlock } from "./ask-protocol.js";

const LOOKBACK = 50;
const MAX_TURN_CHARS = 4_000;
const MAX_TOTAL_CHARS = 24_000;

/**
 * Messages a provider has not seen because another one answered them. Empty
 * unless a different provider replied after this provider's last answer. The
 * turn being sent (the last user message) is excluded: it travels on its own.
 */
export async function turnsMissedByProvider(
  executor: Executor,
  conversationId: string,
  provider: string,
): Promise<string> {
  const page = await conversationsRepository.messages(executor, conversationId, { limit: LOOKBACK }).catch(() => null);
  const items = page?.items ?? [];
  const current = items.at(-1)?.role === "user" ? items.length - 1 : items.length;
  const lastOwn = items.reduce((at, m, i) => (m.role === "assistant" && (!m.provider || m.provider === provider) ? i : at), -1);
  const missed = items.slice(lastOwn + 1, current);
  if (!missed.some((m) => m.role === "assistant")) return "";

  // Newest first against the budget, then back to chronological order.
  const lines: string[] = [];
  let used = 0;
  for (const m of [...missed].reverse()) {
    const text = stripAskBlock(m.content ?? "").trim();
    if (!text) continue;
    const line = `${m.role === "user" ? "Usuario" : "Asistente"}: ${text.length > MAX_TURN_CHARS ? `${text.slice(0, MAX_TURN_CHARS)}…` : text}`;
    if (used + line.length > MAX_TOTAL_CHARS) break;
    used += line.length;
    lines.unshift(line);
  }
  return lines.join("\n\n");
}
