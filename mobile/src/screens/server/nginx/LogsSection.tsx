// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { CodeBlock } from "../../../components/server/CodeBlock";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import type { Site } from "./nginx-types";

export type LogQuery = { site: string; type: "error" | "access"; lines: string; auto: boolean };
export const firstLogQuery: LogQuery = { site: "", type: "error", lines: "200", auto: false };
export const logLines = (query: LogQuery) => String(Math.min(2000, Math.max(1, Number(query.lines) || 200)));
const POLL_MS = 5000;

/** One viewer for both logs; it only asks while the tab is on screen. */
export function LogsSection({ panelId, token, admin, sites, query, onQuery, visible, onDiagnose }: {
  panelId: string; token: string; admin: boolean; sites: Site[]; query: LogQuery; onQuery: (query: LogQuery) => void; visible: boolean; onDiagnose?: () => void;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const lines = logLines(query), allowed = admin || !!query.site;
  const path = `/api/nginx/logs?${new URLSearchParams({ type: query.type, lines, ...(query.site ? { site: query.site } : {}) })}`;
  const log = useServerResource<{ lines?: string; path?: string }>(() => callServerApi(panelId, token, "GET", path), [panelId, token, path], { enabled: visible && allowed });
  const reload = useRef(log.reload), loading = useRef(false);
  reload.current = log.reload; loading.current = log.loading;
  useEffect(() => {
    if (!visible || !allowed || !query.auto) return;
    const timer = setInterval(() => { if (!loading.current) void reload.current(); }, POLL_MS);
    return () => clearInterval(timer);
  }, [visible, allowed, query.auto]);
  const set = (patch: Partial<LogQuery>) => onQuery({ ...query, ...patch });
  return <View style={{ gap: 12 }}>
    <Field label={t("Sitio")}><Select value={query.site} onChange={site => set({ site })} placeholder={t("Sitio")} options={[...(admin ? [{ value: "", label: t("— Global —") }] : []), ...sites.map(site => ({ value: site.name, label: site.name }))]} /></Field>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label={t("Tipo")}><Select value={query.type} onChange={type => set({ type: type as LogQuery["type"] })} options={[{ value: "error", label: "error" }, { value: "access", label: "access" }]} /></Field></View>
      <View style={{ flex: 1 }}><Field label={t("Líneas")}><Input draft={false} value={query.lines} onChangeText={value => set({ lines: value.replace(/\D/g, "") })} onBlur={() => set({ lines })} keyboardType="number-pad" /></Field></View>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      <Button size="sm" label={t("Actualizar")} icon={<Ti name="refresh" size={16} />} disabled={!allowed} loading={log.loading && !query.auto} onPress={() => void log.reload()} />
      {onDiagnose ? <Button size="sm" variant="secondary" label={t("Diagnosticar con IA")} icon={<Ti name="sparkles" size={16} />} disabled={!allowed} onPress={onDiagnose} /> : null}
      <Checkbox label={t("Auto (5s)")} value={query.auto} onChange={auto => set({ auto })} />
    </View>
    {log.data?.path ? <Text selectable style={{ color: tokens.textMuted, fontSize: 11 }}>{log.data.path}</Text> : null}
    <CodeBlock maxHeight={480} text={!allowed ? t("Selecciona un sitio para consultar sus registros.") : log.error ? localizeServerError(log.error) : log.data ? log.data.lines || t("(vacío)") : t("Cargando…")} />
  </View>;
}
