// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** The question kept in the preview of a chat without messages. Long previews
 * are cut by the server; the module context they end with is then left out. */
export function unsentQuestion(preview?: string): string {
  const text = (preview ?? "").trim();
  if (text === "Conversación por voz") return ""; // Voice chats start without a question.
  return text.endsWith("…") ? text.replace(/\s*[(（][^()（）:：]{2,16}[:：][^)）]*LUXIPANEL[^)）]*$/u, "").trim() : text;
}
