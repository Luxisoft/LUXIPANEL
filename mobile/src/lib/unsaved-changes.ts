// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useContext, useEffect, useRef } from "react";
import { NativeModuleContext } from "../screens/main/native-module-visibility";

/**
 * Text typed by the person and not saved yet. Changing between the servers of a
 * panel keeps every module mounted, so nothing is lost there; leaving the
 * workspace closes them all and asks first.
 */
type Draft = { panelId?: string; visible: boolean };
const drafts = new Map<symbol, Draft>();
export const hasUnsavedChanges = () => drafts.size > 0;
/** A successful save clears what is on screen; hidden modules keep their drafts. */
export function clearSavedChanges(panelId: string) {
  for (const [key, draft] of drafts) if (draft.visible && (!draft.panelId || draft.panelId === panelId)) drafts.delete(key);
}

/** Follows one field: it is a draft while it holds what the person typed and that differs from what it had. */
export function useDraftField(value: string | undefined, enabled = true) {
  const context = useContext(NativeModuleContext);
  const key = useRef(Symbol("draft")).current;
  const state = useRef<{ before: string; typed: string } | null>(null);
  const draft = useRef<Draft>({ visible: true }).current;
  draft.panelId = context?.panelId;
  draft.visible = context?.visible ?? true;
  useEffect(() => () => { drafts.delete(key); }, [key]);
  // The form filled the field again, or emptied it after saving.
  useEffect(() => {
    if (state.current && value !== undefined && value !== state.current.typed) { state.current = null; drafts.delete(key); }
  }, [value, key]);
  return (text: string) => {
    if (!enabled) return;
    // After a save the text on screen is the new starting point.
    if (!state.current || !drafts.has(key)) state.current = { before: value ?? state.current?.before ?? "", typed: text };
    else state.current.typed = text;
    if (text === state.current.before) drafts.delete(key);
    else drafts.set(key, draft);
  };
}
