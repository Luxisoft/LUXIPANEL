// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useEffect, useRef, useState } from "react";
import { callServerApi, unwrap, type GatewayResponse, type HttpMethod } from "../../api/serverApi";
import { runServerMutation } from "../../hooks/useServerApi";
import { nativeText } from "../../i18n/native-text";
import { ConfirmationModal } from "../ui/ConfirmationModal";
import { Toast } from "../ui/Toast";

export type ServerReply<T> = { ok: boolean; data: T | null; error?: string; code?: string; status?: number };

/** One request that changes something. Some modules answer 200 with `{ ok: false }`. */
export async function sendToServer<T = unknown>(panelId: string, token: string, method: HttpMethod, path: string, body?: unknown, timeoutMs?: number): Promise<ServerReply<T>> {
  let raw: GatewayResponse = { ok: false };
  const outcome = await runServerMutation(panelId, token, async () => {
    raw = await callServerApi(panelId, token, method, path, body, timeoutMs ? { timeoutMs } : undefined);
    return raw.ok && (raw.data as { ok?: boolean } | undefined)?.ok === false ? { ...raw, ok: false } : raw;
  });
  const envelope = raw.data as { code?: string; data?: { code?: string } } | undefined;
  return { ...outcome, data: unwrap<T>({ ...raw, ok: true }), code: outcome.code ?? envelope?.code ?? envelope?.data?.code };
}

export type ConfirmRequest = { title: string; message: string; confirmLabel: string; danger?: boolean; run: () => Promise<unknown> };

/** Requests, confirmation and result messages shared by the sections of a module. */
export function useServerActions(panelId: string, token: string) {
  const pending = useRef(false), alive = useRef(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState({ visible: false, message: "", failed: false, nonce: 0 });
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const notify = useCallback((message: string, failed = false) => { if (alive.current) setToast(last => ({ visible: true, message, failed, nonce: last.nonce + 1 })); }, []);
  /** Throws the reason, which the confirmation or the form shows in place. */
  const send = useCallback(async <T,>(method: HttpMethod, path: string, body?: unknown, failure?: string, timeoutMs?: number): Promise<T | null> => {
    const reply = await sendToServer<T>(panelId, token, method, path, body, timeoutMs);
    if (!reply.ok) throw new Error(reply.error ?? failure ?? nativeText("No se pudo completar la operación."));
    return reply.data;
  }, [panelId, token]);
  /** For plain buttons: one at a time, with the reason of a failure in the message. */
  const attempt = useCallback(async (operation: () => Promise<unknown>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try { await operation(); }
    catch (cause) { notify(cause instanceof Error ? cause.message : nativeText("No se pudo completar la operación."), true); }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  }, [notify]);
  const node = <>
    <ConfirmationModal visible={!!confirm} title={confirm?.title ?? ""} message={confirm?.message} confirmLabel={confirm?.confirmLabel ?? ""} cancelLabel={nativeText("Cancelar")} danger={confirm?.danger ?? true}
      onCancel={() => setConfirm(null)} onConfirm={async () => { await confirm?.run(); setConfirm(null); }} />
    <Toast visible={toast.visible} variant={toast.failed ? "error" : "success"} message={toast.message} nonce={toast.nonce} onHide={() => setToast(last => ({ ...last, visible: false }))} />
  </>;
  return { panelId, token, busy, send, attempt, notify, ask: setConfirm, node };
}
export type ServerActions = ReturnType<typeof useServerActions>;
