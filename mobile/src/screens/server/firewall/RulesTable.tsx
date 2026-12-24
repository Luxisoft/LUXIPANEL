// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { StatusBadge, type BadgeTone } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText as t } from "../../../i18n/native-text";
import { firewallRuleDeletePath, opensSsh, ruleRow, type FirewallRule, type RuleRow } from "../native-firewall-logic";
import { ruleActionLabels } from "./RuleDrawer";

const tones: Record<string, BadgeTone> = { allow: "success", limit: "warning", deny: "danger", reject: "danger" };
export const portText = (row: RuleRow) => row.port || t("Todos");
export const protocolText = (row: RuleRow) => row.protocol === "any" ? t("Todos") : row.protocol.toUpperCase() || "—";
export const sourceText = (row: RuleRow) => `${row.source || t("Cualquiera")}${row.ipv6 ? " (IPv6)" : ""}`;
export const directionText = (row: RuleRow) => row.direction === "out" ? t("Salida") : row.direction === "forward" ? t("Reenvío") : t("Entrada");
const sshWarning = (rows: RuleRow[]) => rows.some(row => opensSsh(row.rule)) ? t("Incluye el acceso SSH: podrías perder la conexión con el servidor.") : undefined;

export function RulesTable({ rules, loading, actions, canDelete, onAnalyze, onChanged }: {
  rules: FirewallRule[]; loading: boolean; actions: ServerActions; canDelete: boolean; onAnalyze?: (rule: FirewallRule, protocol: string) => void; onChanged: () => unknown;
}) {
  const rows = useMemo(() => rules.map(ruleRow), [rules]);
  const labels = ruleActionLabels();
  const remove = (row: RuleRow) => actions.ask({
    title: t("Eliminar regla"), confirmLabel: t("Eliminar"),
    message: [t("¿Eliminar la regla #{number}?", { number: row.number }), `(${[`#${row.number}`, portText(row), sourceText(row), row.comment].filter(Boolean).join(" · ")})`, sshWarning([row])].filter(Boolean).join(" "),
    run: async () => { await actions.send("DELETE", firewallRuleDeletePath(row.rule), undefined, t("Error al eliminar")); actions.notify(t("Regla eliminada")); await onChanged(); },
  });
  return <ServerDataTable title={t("Reglas UFW")} settingsId="rules" rows={rows} loading={loading} rowKey={row => row.key} rowName={row => `#${row.number} ${portText(row)}`} columns={[
    { id: "number", header: t("Nº"), cell: row => String(row.number), sortable: true, sortValue: row => row.number, width: 60 },
    { id: "action", header: t("Acción"), cell: row => <StatusBadge label={labels[row.action] ?? row.action} tone={tones[row.action] ?? "neutral"} />, sortable: true, sortValue: row => row.action, width: 110 },
    { id: "port", header: t("Puerto"), cell: portText, sortable: true, sortValue: row => row.portOrder, width: 120 },
    { id: "protocol", header: t("Protocolo"), cell: protocolText, sortable: true, sortValue: row => row.protocol, width: 100 },
    { id: "source", header: t("Origen"), cell: sourceText, sortable: true, sortValue: sourceText, width: 180 },
    { id: "direction", header: t("Dirección"), cell: directionText, sortable: true, sortValue: row => row.direction, width: 100 },
    { id: "comment", header: t("Comentario"), cell: row => row.comment || "—", sortable: true, sortValue: row => row.comment, width: 180 },
  ]} filters={[
    { id: "search", kind: "search", placeholder: t("Buscar puerto, IP o comentario…"), match: (row, query) => `${row.search} ${sourceText(row).toLowerCase()}`.includes(query.trim().toLowerCase()) },
    { id: "action", kind: "select", placeholder: t("Acción"), options: Object.entries(labels).map(([value, label]) => ({ value, label })), match: (row, value) => row.action === value },
    { id: "protocol", kind: "select", placeholder: t("Protocolo"), options: [{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }, { value: "any", label: t("Todos") }], match: (row, value) => row.protocol === value },
  ]} rowActions={[
    ...(onAnalyze ? [{ id: "analyze", label: t("Analizar con IA"), icon: <Ti name="sparkles" size={16} /> }] : []),
    ...(canDelete ? [{ id: "delete", label: t("Eliminar"), icon: <Ti name="trash" size={16} />, danger: true }] : []),
  ]} onRowAction={(id, row) => id === "analyze" ? onAnalyze?.(row.rule, protocolText(row)) : remove(row)}
  bulkActions={canDelete ? [{ ...bulkDelete<RuleRow>(async row => bulkRequest(actions.panelId, actions.token, "DELETE", firewallRuleDeletePath(row.rule))), warning: sshWarning }] : []} onBulkDone={onChanged} />;
}
