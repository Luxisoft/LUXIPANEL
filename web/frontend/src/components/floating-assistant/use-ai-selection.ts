// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useRef, useState } from "react";
import { resolveTargetScope, scopeHeaders } from "@/lib/api-client";
import { assistantApi, type AssistantConfigState, type AssistantProviderId } from "./assistant-api";
import { normalizeReasoningEffort, type ChatReasoningEffort } from "./reasoning-effort";

/** The one AI every chat, project and agent runs on. `model: ""` = Auto. */
export interface AiSelection {
  provider: AssistantProviderId;
  model: string;
  effort: ChatReasoningEffort;
}

export function savedSelection(config: AssistantConfigState): AiSelection {
  const model = config.defaultChatModel ?? "";
  return {
    provider: config.defaultChatProvider ?? config.activeProvider,
    model: model === "auto" ? "" : model,
    effort: normalizeReasoningEffort(config.defaultChatEffort),
  };
}

const scope = () => JSON.stringify([resolveTargetScope(), scopeHeaders(true)]);

/**
 * Reads and saves the shared selection. A change shows at once; saves run one
 * at a time with only the latest values, and a failed save goes back to what
 * the server has.
 */
export function useAiSelection(config: AssistantConfigState | null, onConfigChange?: (config: AssistantConfigState) => void) {
  const [pending, setPending] = useState<Partial<AiSelection> | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef({ config, onConfigChange });
  latest.current = { config, onConfigChange };
  const queued = useRef<Partial<AiSelection> | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const flush = useCallback(async (): Promise<boolean> => {
    const started = scope();
    try {
      while (queued.current) {
        // Never carry a choice over to another server or session.
        if (scope() !== started) { queued.current = null; break; }
        const patch = queued.current;
        queued.current = null;
        if (patch.provider && !latest.current.config?.providers[patch.provider]?.active) {
          await assistantApi.setProvider(patch.provider, { active: true });
          if (scope() !== started) break;
        }
        const next = await assistantApi.patchConfig({
          ...(patch.provider ? { defaultChatProvider: patch.provider } : {}),
          ...(patch.model !== undefined ? { defaultChatModel: patch.model } : {}),
          ...(patch.effort !== undefined ? { defaultChatEffort: patch.effort } : {}),
        });
        if (scope() === started) latest.current.onConfigChange?.(next);
      }
      if (mounted.current) setPending(null);
      return true;
    } catch (error) {
      console.error("Failed to save the assistant AI selection", error);
      queued.current = null;
      if (mounted.current) { setPending(null); setFailed(scope() === started); }
      return false;
    }
  }, []);

  const change = useCallback((patch: Partial<AiSelection>) => {
    setFailed(false);
    setPending((current) => ({ ...current, ...patch }));
    queued.current = { ...queued.current, ...patch };
    saving.current ??= flush().finally(() => { saving.current = null; });
  }, [flush]);

  /** Picks up a change made elsewhere (`/model`, another tab or device). */
  const refresh = useCallback(async () => {
    if (saving.current) return;
    const started = scope();
    const next = await assistantApi.getConfig(true).catch(() => null);
    if (!next || saving.current || scope() !== started || !mounted.current) return;
    if (JSON.stringify(next) !== JSON.stringify(latest.current.config)) latest.current.onConfigChange?.(next);
  }, []);

  /** Wait for a change in progress, so a turn never starts on the previous AI. */
  const settled = useCallback(() => saving.current ?? Promise.resolve(true), []);

  return {
    selection: config ? { ...savedSelection(config), ...pending } : null,
    failed,
    // A model belongs to its provider: another provider starts on Auto.
    selectProvider: useCallback((provider: AssistantProviderId) => change({ provider, model: "" }), [change]),
    selectModel: useCallback((model: string) => change({ model }), [change]),
    selectEffort: useCallback((effort: ChatReasoningEffort) => change({ effort }), [change]),
    refresh,
    settled,
  };
}
