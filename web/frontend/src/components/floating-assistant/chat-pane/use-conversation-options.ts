// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useEffect, useRef, useState } from "react";
import { assistantConversationsApi, type ConversationMeta } from "../assistant-api/conversations";

type Options = Required<Pick<ConversationMeta, "approvalMode" | "speed">>;

/**
 * Options that belong to one chat: approval and speed. The AI (provider, model
 * and reasoning) is shared by every chat and lives in `useAiSelection`.
 */
export function useConversationOptions(input: {
  id: string | null; active: boolean; defaultApproval: Options["approvalMode"];
}) {
  const { id, active } = input;
  const defaults = (): Options => ({ approvalMode: input.defaultApproval, speed: "normal" });
  const [state, setState] = useState<{ id: string | null; value: Options; meta: ConversationMeta | null; ready: boolean; error: string | null }>(() => ({ id, value: defaults(), meta: null, ready: !id, error: null }));
  const stateRef = useRef(state); stateRef.current = state;
  const current = useRef(id); current.current = id;
  const pending = useRef<Promise<boolean>>(Promise.resolve(true));
  const update = (next: typeof state) => { stateRef.current = next; setState(next); };
  useEffect(() => {
    let cancelled = false;
    if (!active) return;
    pending.current = Promise.resolve(true);
    if (!id) { update({ id, value: defaults(), meta: null, ready: true, error: null }); return; }
    update({ id, value: { approvalMode: "manual", speed: "normal" }, meta: null, ready: false, error: null });
    void assistantConversationsApi.get(id).then(meta => {
      if (cancelled || current.current !== id || !meta) return;
      update({ id, meta, ready: true, error: null, value: {
        // Legacy chats never inherit another chat's recent approval selection.
        approvalMode: meta.approvalMode ?? "manual",
        speed: meta.speed === "fast" ? "fast" : "normal",
      } });
    }).catch(() => {
      if (!cancelled && current.current === id) update({ ...stateRef.current, error: "No se pudieron cargar las opciones del chat. Vuelve a abrirlo para reintentar." });
    });
    return () => { cancelled = true; };
  }, [id, active]);

  const persist = (patch: Partial<Options>): Promise<boolean> => {
    const target = id;
    const old = stateRef.current;
    if (current.current !== target || old.id !== target || !old.ready) return Promise.resolve(false);
    const value = { ...old.value, ...patch };
    update({ ...old, value, error: null });
    if (!target) return Promise.resolve(true);
    const write = pending.current.then(async () => {
      try {
        const meta = await assistantConversationsApi.setOptions(target, patch);
        if (current.current === target) update({ ...stateRef.current, meta });
        return true;
      } catch {
        if (current.current === target) update({ ...stateRef.current, error: "No se pudieron guardar las opciones del chat. Inténtalo de nuevo." });
        return false;
      }
    });
    pending.current = write;
    return write;
  };
  const visible = state.id === id ? state.value : { approvalMode: "manual" as const, speed: "normal" as const };
  return {
    meta: state.id === id ? state.meta : null,
    ready: state.id === id && state.ready,
    error: state.id === id ? state.error : null,
    approvalMode: visible.approvalMode,
    selectedSpeed: visible.speed,
    setSelectedSpeed: (speed: Options["speed"]) => persist({ speed }),
    changeApproval: (approvalMode: Options["approvalMode"]) => persist({ approvalMode }),
    select: (target: string) => { current.current = target; },
    isCurrent: (target: string) => current.current === target,
    resetNew: () => {
      current.current = null;
      pending.current = Promise.resolve(true);
      update({ id: null, value: defaults(), meta: null, ready: true, error: null });
    },
    snapshot: () => ({ ...stateRef.current.value }),
    beforeSend: async () => {
      if (current.current !== id || stateRef.current.id !== id || !stateRef.current.ready) return false;
      if (!await pending.current || current.current !== id) return false;
      // Pin legacy defaults once; a later global setting cannot alter this chat.
      const ok = id ? await persist(stateRef.current.value) : true;
      return ok && current.current === id;
    },
  };
}
