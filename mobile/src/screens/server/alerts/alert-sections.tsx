// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, serverAlertsApi, unwrap } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { ModuleGrid } from "../../../components/server/ModuleLayouts";
import { ModuleSettingsPagesContext } from "../../../components/server/module-settings-pages";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import type { ServerLoadState } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { Card, useTokens, type Notify } from "../service-bits";
import { DELIVERY_STATES, parseSignals, type Delivery, type History } from "./alert-types";

/** "Resumen": what I receive, where, and the last alert. The form lives in the settings. */
export function SummarySection({ enabled, devices, last }: { enabled?: boolean; devices?: { web: number; mobile: number }; last?: string }) {
  const tokens = useTokens();
  const settings = useContext(ModuleSettingsPagesContext);
  const language = loadSessionState().language;
  const cards: [string, string][] = [
    [nativeText("Mis avisos"), enabled === undefined ? "—" : nativeText(enabled ? "Activos" : "Pausados")],
    [nativeText("Dispositivos registrados"), devices ? `${devices.web + devices.mobile} (${devices.web} web · ${devices.mobile} app)` : "—"],
    [nativeText("Último aviso"), last ? new Date(last).toLocaleString(language) : "—"],
  ];
  return <>
    <ModuleGrid>{cards.map(([label, value]) => <Card key={label}>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "600" }}>{value}</Text>
    </Card>)}</ModuleGrid>
    <Card>
      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{nativeText("Configura tus avisos y comprueba la entrega antes de crear una programación.")}</Text>
      <Button style={{ alignSelf: "flex-start" }} variant="secondary" icon={<Ti name="settings" />} label={nativeText("Configuración")} onPress={() => settings?.open("prefs")} />
    </Card>
  </>;
}

export function SendSection({ panelId, token, admin, notify, onSent }: { panelId: string; token: string; admin: boolean; notify: Notify; onSent: () => void }) {
  const tokens = useTokens();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [signals, setSignals] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!title.trim() || !body.trim()) { notify(nativeText("Título y mensaje son obligatorios"), true); return; }
    const tags = parseSignals(signals);
    setBusy(true);
    const response = await serverAlertsApi.send(panelId, token, { title: title.trim(), body: body.trim(), ...(tags.length ? { signals: tags } : null) });
    setBusy(false);
    if (!response.ok) { notify(response.error ?? nativeText("No se pudo completar la operación."), true); return; }
    const sent = unwrap<{ panel?: number; sent?: { web?: number; expo?: number } }>(response);
    notify(`${nativeText("Notificación enviada")}: ${sent?.panel ?? 0} panel · ${sent?.sent?.web ?? 0} web · ${sent?.sent?.expo ?? 0} app`);
    clearSavedChanges(panelId);
    setTitle(""); setBody(""); setSignals("");
    onSent();
  };
  return <View style={{ gap: 4 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 13, marginBottom: 10 }}>{nativeText("Envía una notificación inmediata a tus dispositivos.")}</Text>
    <Field label={nativeText("Título")}><Input value={title} onChangeText={setTitle} maxLength={200} /></Field>
    <Field label={nativeText("Mensaje")}><Input value={body} onChangeText={setBody} maxLength={2000} multiline style={{ minHeight: 96 }} /></Field>
    <Field label={nativeText("Señales")} hint={nativeText("Etiquetas opcionales separadas por comas para clasificar el aviso.")}><Input value={signals} onChangeText={setSignals} autoCapitalize="none" placeholder={nativeText("deploy, critico")} /></Field>
    <Button style={{ alignSelf: "flex-start" }} icon={<Ti name="send" />} label={nativeText("Enviar")} disabled={!admin} loading={busy} onPress={() => void send()} />
    {!admin ? <Text style={{ color: tokens.textMuted, fontSize: 12, marginTop: 8 }}>{nativeText("Solo un administrador puede enviar avisos a todos los usuarios.")}</Text> : null}
  </View>;
}

/** Newest page from the resource; older pages are added below it. */
export function HistorySection({ panelId, token, history, notify }: { panelId: string; token: string; history: ServerLoadState<History>; notify: Notify }) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const [older, setOlder] = useState<Delivery[]>([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOlder([]); setPage(1); }, [panelId]);
  const newest = history.data?.data ?? [], known = new Set(newest.map(row => row.id));
  const rows = [...newest, ...older.filter(row => !known.has(row.id))];
  const total = history.data?.total ?? 0;
  const more = async () => {
    setBusy(true);
    const response = await callServerApi(panelId, token, "GET", `/api/server-alerts/history?page=${page + 1}`);
    setBusy(false);
    const next = unwrap<History>(response);
    if (!next) { notify(response.error ?? nativeText("No se pudo completar la operación."), true); return; }
    setPage(page + 1);
    setOlder(old => [...old, ...next.data.filter(row => !old.some(item => item.id === row.id))]);
  };
  const state = (label: string, value: string) => <StatusBadge label={`${label}: ${nativeText(DELIVERY_STATES[value] ?? value)}`} tone={value === "failed" ? "danger" : "neutral"} />;
  return <>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{nativeText("Aceptado significa que el proveedor recibió el aviso; no confirma que el dispositivo lo haya mostrado.")}</Text>
      <Button size="sm" variant="secondary" icon={<Ti name="refresh" />} label={nativeText("Actualizar")} loading={history.loading && !!history.data} onPress={() => void history.reload()} />
    </View>
    {!rows.length ? <Text style={{ color: tokens.textMuted }}>{nativeText(history.loading ? "Cargando..." : "Todavía no hay avisos enviados.")}</Text> : null}
    {rows.map(row => <Card key={row.id}>
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{row.title}</Text>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{new Date(row.createdAt).toLocaleString(language)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{state(nativeText("Panel"), row.panel)}{state("Web", row.web)}{state("App", row.mobile)}</View>
      {row.webError || row.mobileError ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{[row.webError, row.mobileError].flatMap(error => error ? [localizeServerError(error)] : []).join(" · ")}</Text> : null}
    </Card>)}
    {page * 25 < total ? <Button variant="secondary" label={nativeText("Cargar más")} loading={busy} onPress={() => void more()} /> : null}
  </>;
}

export function PreferenceChecks({ items, values, onChange }: { items: [string, string][]; values: Record<string, boolean | undefined>; onChange: (key: string, on: boolean) => void }) {
  return <>{items.map(([key, label]) => <Checkbox key={key} value={values[key] !== false} label={nativeText(label)} onChange={on => onChange(key, on)} />)}</>;
}
