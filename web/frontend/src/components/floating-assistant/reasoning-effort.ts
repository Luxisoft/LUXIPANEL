// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export const CHAT_REASONING_EFFORTS = ["", "low", "medium", "high", "xhigh", "max"] as const;
export type ChatReasoningEffort = typeof CHAT_REASONING_EFFORTS[number];

export function normalizeReasoningEffort(value: unknown): ChatReasoningEffort {
  return CHAT_REASONING_EFFORTS.includes(value as ChatReasoningEffort) ? value as ChatReasoningEffort : "";
}

const EFFORT_LABELS: Record<ChatReasoningEffort, string> = { "": "Auto", low: "Low", medium: "Medium", high: "High", xhigh: "Extra", max: "Max" };

/** Option key the composer's reasoning slider uses for each level. */
export const effortLabel = (effort: ChatReasoningEffort): string => EFFORT_LABELS[effort];
export const effortFromLabel = (label: string): ChatReasoningEffort =>
  CHAT_REASONING_EFFORTS.find((effort) => EFFORT_LABELS[effort] === label) ?? "";
