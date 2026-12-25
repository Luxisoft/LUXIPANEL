// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { callServerApi } from "../../../api/serverApi";
import { sendToServer } from "../../../components/server/use-server-actions";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { settingsRowsToKv } from "./settings-types";

const SECURITY = ["session_ttl_hours", "max_login_attempts", "require_2fa", "audit_log_enabled"];
export const settingCategory = (key: string) => key.startsWith("layout_") ? "layout"
  : SECURITY.includes(key) || key.startsWith("login_allow_") || key.startsWith("hcaptcha_") ? "security" : "general";

/**
 * Panel settings that save themselves: 600 ms after typing, at once for switches and lists.
 * Only what changed is sent, one request at a time, and a failure keeps what was written.
 */
export function usePanelSettings(panelId: string, token: string, enabled: boolean, onError: (message: string) => void) {
  const stored = useServerResource<unknown>(() => callServerApi(panelId, token, "GET", "/api/settings"), [panelId, token], { enabled });
  const saved = useMemo(() => Object.fromEntries(settingsRowsToKv(stored.data).map(row => [row.key, row.value])), [stored.data]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const queue = useRef<Record<string, string>>({}), busy = useRef(false), alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const report = useRef(onError);
  report.current = onError;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current) return;
    busy.current = true;
    if (alive.current) setSaving(true);
    while (Object.keys(queue.current).length) {
      const batch = queue.current;
      queue.current = {};
      const reply = await sendToServer(panelId, token, "PUT", "/api/settings/bulk", { settings: Object.entries(batch).map(([key, value]) => ({ key, value, category: settingCategory(key) })) });
      if (reply.ok) continue;
      // The next change tries again with these too, unless a newer value replaced them.
      queue.current = { ...batch, ...queue.current };
      report.current(reply.error || nativeText("Error al guardar ajustes"));
      break;
    }
    busy.current = false;
    if (alive.current) setSaving(false);
  }, [panelId, token]);

  const setMany = useCallback((values: Record<string, string>, now = true) => {
    queue.current = { ...queue.current, ...values };
    setDrafts(last => ({ ...last, ...values }));
    clearTimeout(timer.current);
    if (now) void flush();
    else timer.current = setTimeout(() => void flush(), 600);
  }, [flush]);
  const set = useCallback((key: string, value: string | boolean, now = typeof value === "boolean") => setMany({ [key]: String(value) }, now), [setMany]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (Object.keys(queue.current).length) void flush(); };
  }, [flush]);

  // A new reading of the server replaces what is already saved, never what is still waiting.
  useEffect(() => { if (stored.data && !busy.current) setDrafts(last => Object.fromEntries(Object.entries(last).filter(([key]) => key in queue.current))); }, [stored.data]);

  const get = (key: string, fallback = "") => drafts[key] ?? saved[key] ?? fallback;
  return {
    ...stored, saving, set, setMany, get,
    on: (key: string, fallback = false) => { const value = get(key); return value === "" ? fallback : value === "true" || value === "1"; },
    values: useMemo(() => ({ ...saved, ...drafts }), [saved, drafts]),
  };
}
export type PanelSettings = ReturnType<typeof usePanelSettings>;
