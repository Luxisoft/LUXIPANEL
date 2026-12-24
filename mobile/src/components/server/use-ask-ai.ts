// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useContext } from "react";
import { askAssistant } from "../../features/assistant/ask-assistant";
import { nativeText as t } from "../../i18n/native-text";
import { NativeModuleContext } from "../../screens/main/native-module-visibility";
import type { ServerActions } from "./use-server-actions";

/** Opens the assistant with a question written by the module; undefined for whoever cannot use it. */
export function useAskAi({ panelId, token, notify }: Pick<ServerActions, "panelId" | "token" | "notify">) {
  const context = useContext(NativeModuleContext), open = context?.openModule;
  if (!context?.canAsk || !open) return undefined;
  return (prompt: string, submit: "auto" | "prefill" = "auto") => {
    open("assistant");
    void askAssistant(panelId, token, prompt, submit).catch(cause => notify(cause instanceof Error ? cause.message : t("No se pudo completar la operación."), true));
  };
}
