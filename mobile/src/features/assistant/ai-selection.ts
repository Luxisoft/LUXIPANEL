// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

/**
 * The one provider, model and reasoning every chat, project and agent of this
 * user runs on (same contract as `useAiSelection` in the web client). Pure
 * mapping between `/api/ai/config` and the app; `chat-controller` reads and
 * saves it. `model: ""` and `effort: ""` mean Auto.
 */
export const AI_EFFORTS = ["", "low", "medium", "high", "xhigh", "max"] as const;
export type AiEffort = (typeof AI_EFFORTS)[number];
export type AiSelection = { provider: string; model: string; effort: AiEffort };

export type SharedAiConfig = {
  activeProvider?: string;
  defaultChatProvider?: string;
  defaultChatModel?: string;
  defaultChatEffort?: string;
  providers?: Record<string, { active?: boolean; mode?: "api" | "cli"; api?: { model?: string }; cli?: { model?: string } }>;
};

export type ProviderCatalog = { status?: string; models?: Array<{ id: string; available: boolean }> };

export function savedSelection(config: SharedAiConfig): AiSelection {
  const model = config.defaultChatModel ?? "";
  const effort = config.defaultChatEffort as AiEffort;
  return {
    provider: config.defaultChatProvider ?? config.activeProvider ?? "",
    model: model === "auto" ? "" : model,
    effort: AI_EFFORTS.includes(effort) ? effort : "",
  };
}

export function chatProviders(config: SharedAiConfig): string[] {
  return Object.entries(config.providers ?? {}).filter(([, value]) => value.active).map(([id]) => id);
}

export function selectionBody(patch: Partial<AiSelection>): Record<string, string> {
  return {
    ...(patch.provider ? { defaultChatProvider: patch.provider } : {}),
    ...(patch.model !== undefined ? { defaultChatModel: patch.model } : {}),
    ...(patch.effort !== undefined ? { defaultChatEffort: patch.effort } : {}),
  };
}

/** Nobody has chosen an AI on this server yet and the implicit one is not
 *  enabled for the chat: start on the first that is. */
export function firstUsableProvider(config: SharedAiConfig): string | null {
  if (config.defaultChatProvider) return null;
  const usable = chatProviders(config);
  return usable.length && !usable.includes(savedSelection(config).provider) ? usable[0] : null;
}

/** Models the account can really use; `null` when the catalogue proves nothing. */
export function verifiedModels(catalog: ProviderCatalog | null | undefined): string[] | null {
  if (catalog?.status !== "verified") return null;
  const ids = (catalog.models ?? []).filter((model) => model.available).map((model) => model.id);
  return ids.length ? ids : null;
}

/** Reasoning levels offered by the composer for a provider and transport. */
export function providerEfforts(provider: string, mode?: "api" | "cli"): AiEffort[] {
  if (provider === "claude" || provider === "codex") return [...AI_EFFORTS];
  if (provider === "grok" && mode === "api") return ["", "low", "medium", "high", "xhigh"];
  return [];
}
