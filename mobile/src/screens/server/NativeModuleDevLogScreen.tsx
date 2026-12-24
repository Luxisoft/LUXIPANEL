// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../api/serverApi";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { Input } from "../../components/ui/Input";
import { PanelText as Text } from "../../components/ui/PanelText";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Select } from "../../components/ui/Select";
import { Ti } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { nativeText } from "../../i18n/native-text";
import { useNativeModuleVisible } from "../main/native-module-visibility";
import { LogDetail, logDate, Severity } from "./module-dev/LogDetail";
import { LogSettings } from "./module-dev/LogSettings";
import { emptyFilters, logQuery, SEVERITIES, STATES, stateName, type IncidentDetail, type LogFilters, type LogHealth, type LogPage, type LogSetup } from "./module-dev/log-types";
import { Card, useTokens } from "./service-bits";

const ISSUE = /^https:\/\/github\.com\/Luxisoft\/LUXIPANEL\/issues\/\d+$/;
const two = (value: number) => String(value).padStart(2, "0");
const dayOf = (date: Date | null) => date ? `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` : "";
const dateOf = (day: string) => day ? new Date(`${day}T00:00:00`) : null;

/** Errors and warnings of the panel and of the modules, with their AI repairs. */
export function NativeModuleDevLogScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens();
  const visible = useNativeModuleVisible();
  const [view, setView] = useState("luxipanel"), [filters, setFilters] = useState<LogFilters>(emptyFilters), [search, setSearch] = useState("");
  const [selected, setSelected] = useState(""), [offset, setOffset] = useState(0), [reportUrl, setReportUrl] = useState("");
  const [showSources, setShowSources] = useState(false), [busy, setBusy] = useState(false), [refreshing, setRefreshing] = useState(false), [error, setError] = useState("");
  // Answers of another server, tab or incident are ignored.
  const generation = useRef(0);
  const clear = () => { generation.current++; setSelected(""); setOffset(0); setReportUrl(""); setError(""); setBusy(false); };
  useEffect(() => { clear(); setSearch(""); setFilters(emptyFilters); return () => { generation.current++; }; }, [panelId, token]);
  const setup = useServerResource<LogSetup>(() => callServerApi(panelId, token, "GET", "/api/module-dev/logs/config"), [panelId, token]);
  const health = useServerResource<LogHealth>(() => callServerApi(panelId, token, "GET", "/api/module-dev/logs/status"), [panelId, token, "status"], { enabled: showSources });
  const list = useServerResource<LogPage>(() => callServerApi(panelId, token, "GET", logQuery(filters, view)), [panelId, token, view, filters]);
  const detail = useServerResource<IncidentDetail>(() => callServerApi(panelId, token, "GET", `/api/module-dev/logs/incidents/${selected}?offset=${offset}&view=${view}`), [panelId, token, view, selected, offset], { enabled: !!selected });
  const page = useRef<LogPage | null>(null);
  if (list.data) page.current = list.data;
  // The last list stays while a filter loads; another server or tab starts empty.
  useEffect(() => { page.current = null; }, [panelId, token, view]);
  const shown = list.data ?? page.current;

  const reload = async () => { await Promise.all([list.reload(), selected ? detail.reload() : null]); };
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useEffect(() => {
    if (!visible) return;
    const timer = setInterval(() => { void reloadRef.current(); }, 5000);
    return () => clearInterval(timer);
  }, [visible]);
  const refresh = async () => { setRefreshing(true); await Promise.all([reload(), setup.reload()]); setRefreshing(false); };

  const send = async (path: string, body: unknown) => {
    if (busy) return;
    const current = generation.current;
    setBusy(true); setError("");
    const response = await callServerApi(panelId, token, "POST", `/api/module-dev/logs${path}?view=${view}`, body);
    if (current !== generation.current) return;
    setBusy(false);
    if (!response.ok) { setError(response.error || nativeText("No se pudo completar la operación")); return; }
    const url = unwrap<{ issueUrl?: string }>(response)?.issueUrl;
    if (url && ISSUE.test(url)) setReportUrl(url);
    await reload();
  };
  const filter = (patch: Partial<LogFilters>) => setFilters(old => ({ ...old, page: 1, ...patch }));
  useEffect(() => {
    if (search.trim() === filters.q) return;
    const timer = setTimeout(() => filter({ q: search.trim() }), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const select = (key: "severity" | "state" | "source" | "module", label: string, all: string, options: [string, string][]) => <Select style={{ flexGrow: 1, flexBasis: "46%" }} accessibilityLabel={nativeText(label)} value={filters[key]}
    onChange={value => filter({ [key]: value })} options={[{ value: "", label: nativeText(all) }, ...options.map(([value, text]) => ({ value, label: text }))]} />;
  const day = (key: "from" | "to", label: string) => <View style={{ flexGrow: 1, flexBasis: "46%", gap: 4 }}><Text style={muted}>{nativeText(label)}</Text><DateTimeField withTime={false} clearable label={nativeText(label)} value={dateOf(filters[key])} onChange={date => filter({ [key]: dayOf(date) })} /></View>;
  const names = (values?: string[]) => (values ?? []).map((value): [string, string] => [value, value]);
  const summary = shown?.summary, total = shown?.total ?? 0, pages = Math.max(1, Math.ceil(total / 25));
  const problem = error || list.error || setup.error || (selected ? detail.error : null);

  return <ServerModuleScreen title="LOG" onBack={onBack} guardCode={list.guardCode ?? setup.guardCode} onRetry={() => void refresh()} onRefresh={() => void refresh()} refreshing={refreshing}
    settingsPages={[{ key: "logs", label: nativeText("Configuración de Logs"), content: <LogSettings key={panelId} panelId={panelId} token={token} setup={setup.data} error={setup.error} onReload={setup.reload} /> }]}>
    <SegmentedControl items={[{ key: "luxipanel", label: "LUXIPANEL" }, { key: "modules", label: nativeText("Módulos") }]} value={view} onChange={next => { clear(); setView(next); setFilters(old => ({ ...old, page: 1, source: "", module: "" })); }} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{`${total} ${nativeText("incidencias")}`}</Text>
      <Text style={{ color: tokens.danger, fontSize: 12 }}>{`${summary?.error ?? 0} ${nativeText("errores")}`}</Text>
      <Text style={{ color: tokens.warning, fontSize: 12 }}>{`${summary?.warn ?? 0} ${nativeText("advertencias")}`}</Text>
      {summary?.fatal ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{`${summary.fatal} ${nativeText("fatales")}`}</Text> : null}
      <View style={{ flexDirection: "row", gap: 6, marginLeft: "auto" }}>
        <Button size="sm" variant="secondary" icon={<Ti name="activity" />} label={nativeText("Fuentes")} onPress={() => setShowSources(value => !value)} />
        <Button size="sm" variant="secondary" icon={<Ti name="refresh" />} label={nativeText("Actualizar")} loading={refreshing} onPress={() => void refresh()} />
      </View>
    </View>
    {showSources ? <Card>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{`${nativeText(health.data?.capture ? "Captura activa" : "Captura pausada")} · ${health.data?.accepted ?? 0} ${nativeText("eventos recibidos")} · ${health.data?.dropped ?? 0} ${nativeText("eventos no guardados")}`}</Text>
      <Text style={muted}>{nativeText("Se importa el historial disponible de backend y frontend. Los errores del navegador se recogen desde la activación; no existe historial previo recuperable.")}</Text>
      {health.data?.error || health.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{health.data?.error || health.error}</Text> : null}
      {Object.entries(health.data?.history ?? {}).map(([name, source]) => <Text key={name} style={muted}>{`${name} · ${source.status}`}</Text>)}
    </Card> : null}
    {problem ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{problem}</Text> : null}
    {selected ? <LogDetail detail={detail.data} ready={!!setup.data?.ready} busy={busy} offset={offset} reportUrl={reportUrl} onOffset={setOffset} onClose={clear} onAction={(path, body) => void send(path, body)} onReport={() => void send(`/incidents/${selected}/report`, {})} /> : <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <View style={{ width: "100%" }}><Input draft={false} value={search} onChangeText={setSearch} maxLength={200} autoCapitalize="none" placeholder={nativeText("Buscar error o módulo")} accessibilityLabel={nativeText("Buscar error o módulo")} /></View>
        {select("severity", "Gravedad", "Todas las gravedades", Object.entries(SEVERITIES).map(([id, text]) => [id, nativeText(text)]))}
        {select("state", "Estado", "Todos los estados", Object.entries(STATES).map(([id, text]) => [id, nativeText(text)]))}
        {select("source", "Origen", "Todos los orígenes", names(shown?.sources))}
        {select("module", "Módulo", "Todos los módulos", names(shown?.modules))}
        {day("from", "Desde")}{day("to", "Hasta")}
      </View>
      {!shown?.items?.length ? <View style={{ alignItems: "center", gap: 8, paddingVertical: 32 }}>
        <Ti name="clipboard-check" size={28} color={tokens.textMuted} />
        <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText(list.loading ? "Cargando…" : "No hay incidencias con estos filtros")}</Text>
        <Text style={[muted, { textAlign: "center" }]}>{nativeText("Las nuevas incidencias aparecerán aquí. Revisa las fuentes o ajusta los filtros para consultar otros registros.")}</Text>
      </View> : null}
      {shown?.items?.map(incident => <Pressable key={incident.id} accessibilityRole="button" accessibilityLabel={incident.message} onPress={() => { clear(); setSelected(incident.id); }} style={{ borderBottomWidth: 1, borderColor: tokens.border, paddingVertical: 12, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Severity value={incident.severity} /><Text numberOfLines={1} style={[muted, { flex: 1, fontFamily: "monospace" }]}>{incident.module}</Text><Text style={muted}>{`×${incident.count}`}</Text></View>
        <Text numberOfLines={2} style={{ color: tokens.textPrimary, fontSize: 13 }}>{incident.message}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={muted}>{`${incident.source} · ${logDate(incident.lastSeen)}`}</Text><Text style={[muted, incident.repair?.status === "pr-created" && { color: tokens.brand }]}>{nativeText(stateName(incident.repair?.status ?? "new"))}</Text></View>
      </Pressable>)}
      {total ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Button size="sm" variant="secondary" label={nativeText("Anterior")} disabled={filters.page <= 1} onPress={() => setFilters(old => ({ ...old, page: old.page - 1 }))} />
        <Text style={muted}>{`${filters.page} / ${pages}`}</Text>
        <Button size="sm" variant="secondary" label={nativeText("Siguiente")} disabled={filters.page >= pages} onPress={() => setFilters(old => ({ ...old, page: old.page + 1 }))} />
      </View> : null}
    </>}
  </ServerModuleScreen>;
}
