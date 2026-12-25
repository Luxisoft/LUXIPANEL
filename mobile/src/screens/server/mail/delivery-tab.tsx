// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Entrega tab: recent deliveries of the mail server, read again with every control. */
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { formatDate, trackQuery } from "./mail-logic";
import { ErrorNote, Heading, Muted, tx, useTokens, ViewDrawer, type Mail } from "./mail-parts";
import type { TrackFilters, TrackItem } from "./mail-types";

const START: TrackFilters = { recipient: "", mode: "all", max: "250", success: true, deferred: true, failure: true, inProgress: true };
const statusOf = (status: string) => status === "success" ? { label: tx("Éxito"), tone: "success" as const } : status === "deferred" ? { label: tx("Diferido"), tone: "warning" as const }
  : status === "failure" ? { label: tx("Fallido"), tone: "danger" as const } : status === "in_progress" ? { label: tx("En progreso"), tone: "info" as const } : { label: tx("Desconocido"), tone: "neutral" as const };
const domainOf = (address: string) => address.split("@")[1] ?? "—";

export function DeliveryTab({ mail, onCount }: { mail: Mail; onCount: (count: number) => void }) {
  const tokens = useTokens();
  const { panelId, token } = mail.api;
  const [filters, setFilters] = useState(START);
  const current = useRef(filters); current.current = filters;
  const { data, loading, error, reload } = useServerResource<{ items: TrackItem[]; total: number; retainedDays?: number }>(() => callServerApi(panelId, token, "GET", `/api/mail/track-delivery${trackQuery(current.current)}`), [panelId, token]);
  const [detail, setDetail] = useState<TrackItem | null>(null);
  const rows = data?.items ?? [];
  useEffect(() => { if (data) onCount(data.items.length); }, [data, onCount]);
  // The rows stay in view while the new report is read.
  const change = (patch: Partial<TrackFilters>) => { current.current = { ...current.current, ...patch }; setFilters(current.current); void reload(); };
  const eventOf = (row: TrackItem) => statusOf(row.status).label;
  return <View style={{ gap: 12 }}>
    <Heading title={tx("Seguimiento de entrega")}>{tx("Revisa la ruta de entrega de correo y filtra eventos recientes de Postfix.")}</Heading>
    <Field label={tx("Correo del destinatario (opcional)")}><Input value={filters.recipient} onChangeText={recipient => setFilters(old => ({ ...old, recipient }))} onSubmitEditing={() => void reload()} draft={false} returnKeyType="search" accessibilityLabel={tx("Correo del destinatario (opcional)")} placeholder={tx("Opcional")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" /></Field>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" label={tx("Ejecutar informe")} loading={loading && !!data} onPress={() => void reload()} />
      <Button size="sm" variant={filters.mode === "all" ? "primary" : "secondary"} label={tx("Mostrar todo")} onPress={() => change({ mode: "all" })} />
      <Button size="sm" variant={filters.mode === "blocked_failed" ? "primary" : "secondary"} label={tx("Mostrar bloqueados y fallidos")} onPress={() => change({ mode: "blocked_failed" })} />
    </View>
    <Heading title={tx("Informe de entrega")}>{!data ? undefined : rows.length ? tx("La búsqueda arroja {count} resultados.", { count: data.total ?? rows.length }) : tx("La búsqueda no arroja resultados.")}</Heading>
    <Checkbox value={filters.success} onChange={success => change({ success })} label={tx("Mostrar exitosos")} />
    <Checkbox value={filters.deferred} onChange={deferred => change({ deferred })} label={tx("Mostrar diferidos")} />
    <Checkbox value={filters.failure} onChange={failure => change({ failure })} label={tx("Mostrar fallidos")} />
    <Checkbox value={filters.inProgress} onChange={inProgress => change({ inProgress })} label={tx("Mostrar en progreso")} />
    <Field label={tx("Máx. resultados/tipo:")}><Select value={filters.max} accessibilityLabel={tx("Máx. resultados/tipo:")} options={["100", "250", "500"].map(value => ({ value, label: value }))} onChange={max => change({ max })} /></Field>
    <ErrorNote error={error} onRetry={() => void reload()} />
    <ServerDataTable title={tx("Informe de entrega")} settingsId="track-delivery" settingsIcon={<Ti name="truck-delivery" size={16} color={tokens.textSecondary} />} rows={rows} loading={loading} rowKey={row => [row.queueId, row.recipient, row.sentTime, row.status].join("|")}
      columns={[
        { id: "event", header: tx("Evento"), cell: row => <StatusBadge {...statusOf(row.status)} />, sortable: true, sortValue: eventOf, width: 120 },
        { id: "fromAddress", header: tx("Dirección de origen"), cell: row => row.fromAddress || "—", sortable: true, sortValue: row => row.fromAddress, width: 180 },
        { id: "sentTime", header: tx("Hora de envío"), cell: row => formatDate(row.sentTime), sortable: true, sortValue: row => row.sentTime, width: 150 },
        { id: "spamScore", header: tx("Puntuación de spam"), cell: row => row.spamScore ?? "—", sortable: true, sortValue: row => row.spamScore ?? -1, width: 120 },
        { id: "recipient", header: tx("Destinatario"), cell: row => row.recipient || "—", sortable: true, sortValue: row => row.recipient, width: 180 },
        { id: "domain", header: tx("Dominio"), cell: row => domainOf(row.recipient), sortable: true, sortValue: row => domainOf(row.recipient), width: 140, defaultHidden: true },
        { id: "queueId", header: "ID", cell: row => row.queueId, width: 130, defaultHidden: true },
        { id: "result", header: tx("Resultado"), cell: row => row.result || "—", width: 220 },
      ]}
      rowActions={[{ id: "view", label: tx("Ver"), icon: <Ti name="eye" size={16} color={tokens.textSecondary} /> }]} onRowAction={(_, row) => setDetail(row)} onRowPress={setDetail} />
    <Muted>{data?.retainedDays && data.retainedDays !== 10 ? tx("Los datos se conservan durante {count} días.", { count: data.retainedDays }) : tx("Los datos se conservan durante 10 días.")}</Muted>
    {detail ? <ViewDrawer title={tx("Detalles del seguimiento de entrega")} onClose={() => setDetail(null)}>
      <Muted>{tx("Evento: {event} | ID: {id} | Destinatario: {recipient}", { event: eventOf(detail), id: detail.queueId, recipient: detail.recipient || "—" })}</Muted>
      <Text selectable style={{ color: tokens.textPrimary, fontSize: 11, fontFamily: "monospace" }}>{detail.raw || detail.result || "—"}</Text>
    </ViewDrawer> : null}
  </View>;
}
