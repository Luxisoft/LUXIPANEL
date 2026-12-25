// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { IconAction } from "../module-kit";
import type { Upstream } from "./nginx-types";

export const upstreamKind = (row: Upstream) => row.kind === "direct" ? t("Directo") : row.kind === "pool" ? t("Grupo") : t("Otro");
export const upstreamFile = (row: Upstream) => row.site || row.file || "—";
const balances = () => [{ value: "round_robin", label: t("round-robin (equitativo)") }, { value: "least_conn", label: t("least_conn (menos conexiones)") }, { value: "ip_hash", label: t("ip_hash (sesión pegajosa)") }];
const contains = (row: Upstream, query: string) => [row.name, ...(row.servers ?? []), row.file, row.site].join(" ").toLowerCase().includes(query.trim().toLowerCase());

export function TrafficTable({ rows, loading }: { rows: Upstream[]; loading: boolean }) {
  const kinds = [{ value: "direct", label: t("Directo") }, { value: "pool", label: t("Grupo") }];
  const used = [...new Set(rows.map(row => row.balance).filter((value): value is string => !!value))];
  return <ServerDataTable title={t("Tráfico")} settingsId="upstreams" rows={rows} loading={loading} rowKey={row => `${row.file}:${row.site}:${row.name}:${row.servers?.join()}`} columns={[
    { id: "name", header: t("Nombre"), cell: row => row.name, sortable: true, sortValue: row => row.name, width: 180 },
    { id: "kind", header: t("Tipo"), cell: row => <StatusBadge label={upstreamKind(row)} tone={row.kind === "pool" ? "info" : "neutral"} />, sortable: true, sortValue: row => row.kind ?? "", width: 90 },
    { id: "servers", header: t("Servidores"), cell: row => row.servers?.join(", ") || "—", width: 220 },
    { id: "balance", header: t("Balanceo"), cell: row => row.balance || "—", sortable: true, sortValue: row => row.balance ?? "", width: 120 },
    { id: "ssl", header: "HTTPS", cell: row => <StatusBadge label={row.ssl ? t("Sí") : t("No")} tone={row.ssl ? "success" : "neutral"} />, sortable: true, sortValue: row => row.ssl ? 1 : 0, width: 80 },
    { id: "file", header: t("Archivo"), cell: upstreamFile, sortable: true, sortValue: upstreamFile, width: 200 },
  ]} filters={[
    { id: "search", kind: "search", placeholder: t("Buscar dominio, servidor o archivo…"), match: contains },
    { id: "kind", kind: "select", placeholder: t("Tipo"), options: kinds, match: (row, value) => row.kind === value },
    { id: "balance", kind: "select", placeholder: t("Balanceo"), options: used.map(value => ({ value, label: value })), match: (row, value) => row.balance === value },
    { id: "ssl", kind: "select", placeholder: "HTTPS", options: [{ value: "yes", label: t("Sí") }, { value: "no", label: t("No") }], match: (row, value) => !!row.ssl === (value === "yes") },
  ]} />;
}

export type ProxyDraft = { domain: string; servers: string[]; balance: string; websocket: boolean; forceHttps: boolean };
const empty: ProxyDraft = { domain: "", servers: [""], balance: "round_robin", websocket: false, forceHttps: false };
export function proxyBody(draft: ProxyDraft) {
  const domain = draft.domain.trim(), upstreams = draft.servers.map(server => server.trim()).filter(Boolean).map(server => ({ server }));
  if (!domain || !upstreams.length) throw new Error(t("Dominio y al menos un upstream son obligatorios"));
  return { domain, aliases: [], upstreams, balance: upstreams.length > 1 ? draft.balance : "round_robin", websocket: draft.websocket, forceHttps: draft.forceHttps, enabled: true };
}
export function ProxyDrawer({ visible, onClose, actions, onDone }: { visible: boolean; onClose: () => void; actions: ServerActions; onDone: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [draft, setDraft] = useState(empty);
  const set = (patch: Partial<ProxyDraft>) => setDraft(old => ({ ...old, ...patch }));
  const setServer = (index: number, value: string) => set({ servers: draft.servers.map((server, i) => i === index ? value : server) });
  const save = async () => {
    await actions.send("POST", "/api/nginx/proxy", proxyBody(draft), t("No se pudo crear el proxy"));
    onClose(); setDraft(empty);
    actions.notify(t("Proxy inverso creado"));
    await onDone();
  };
  return <FormDrawer visible={visible} onClose={onClose} title={t("Nuevo reverse proxy")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Crear")} onSubmit={save} />}>
    <Text style={{ color: tokens.textMuted, fontSize: 12, marginBottom: 12 }}>{t("Con varios upstreams se genera un pool con balanceo.")}</Text>
    <Field label={t("Dominio")}><Input value={draft.domain} onChangeText={domain => set({ domain })} placeholder={t("app.ejemplo.com")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Servidores de origen")}>
      {draft.servers.map((server, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <View style={{ flex: 1 }}><Input value={server} onChangeText={value => setServer(index, value)} placeholder="127.0.0.1:3000" autoCapitalize="none" autoCorrect={false} /></View>
        {draft.servers.length > 1 ? <IconAction icon="x" label={t("Quitar")} onPress={() => set({ servers: draft.servers.filter((_, i) => i !== index) })} /> : null}
      </View>)}
      <Button size="sm" variant="secondary" label={t("+ Añadir upstream")} style={{ alignSelf: "flex-start" }} onPress={() => set({ servers: [...draft.servers, ""] })} />
    </Field>
    {draft.servers.length > 1 ? <Field label={t("Balanceo")}><Select value={draft.balance} onChange={balance => set({ balance })} options={balances()} /></Field> : null}
    <View style={{ gap: 12 }}>
      <Checkbox label="WebSocket" value={draft.websocket} onChange={websocket => set({ websocket })} />
      <Checkbox label={t("Forzar HTTPS")} value={draft.forceHttps} onChange={forceHttps => set({ forceHttps })} />
    </View>
  </FormDrawer>;
}
