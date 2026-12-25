// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import type { ServerColumn, ServerRowAction } from "../../../components/server/ServerDataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { nativeText } from "../../../i18n/native-text";
import { actionIcon } from "../service-bits";
import { METRICS, type Rule, type Scheduled } from "./alert-types";

const date = (value: string | null | undefined, language: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString(language) : "—";
const time = (value?: string | null) => value ? Date.parse(value) || 0 : 0;
const YesNo = ({ on }: { on: boolean }) => <StatusBadge tone={on ? "success" : "neutral"} label={nativeText(on ? "Sí" : "No")} />;
export const isEnabled = (row: { enabled?: boolean }) => row.enabled !== false;
const enabledColumn = <Row extends { enabled?: boolean }>(): ServerColumn<Row> => ({ id: "enabled", header: nativeText("Activa"), sortable: true, sortValue: row => isEnabled(row) ? 0 : 1, cell: row => <YesNo on={isEnabled(row)} />, width: 80 });
const firedColumn = <Row extends { lastFiredAt?: string | null }>(language: string): ServerColumn<Row> => ({ id: "lastFired", header: nativeText("Último disparo"), sortable: true, sortValue: row => time(row.lastFiredAt), cell: row => date(row.lastFiredAt, language), width: 160 });

export const scheduledColumns = (language: string): ServerColumn<Scheduled>[] => [
  { id: "title", header: nativeText("Título"), hideable: false, sortable: true, sortValue: row => row.title, cell: row => row.title, width: 170 },
  { id: "when", header: nativeText("Cuándo"), cell: row => row.cron ? `${row.cron} · ${row.timeZone ?? "UTC"}` : date(row.scheduleAt, language), width: 200 },
  { id: "recurring", header: nativeText("Recurrente"), sortable: true, sortValue: row => row.recurring ? 0 : 1, cell: row => <YesNo on={!!row.recurring} />, width: 100 },
  enabledColumn(), firedColumn(language),
];
export const ruleCondition = (row: Rule) => row.metric === "service-down" ? `${row.service ?? ""} ${nativeText("caído")}`.trim() : `${row.op} ${row.threshold ?? ""}${row.metric === "load" ? "" : "%"}`;
export const ruleColumns = (language: string): ServerColumn<Rule>[] => [
  { id: "name", header: nativeText("Nombre"), hideable: false, sortable: true, sortValue: row => row.name, cell: row => row.name, width: 160 },
  { id: "metric", header: nativeText("Métrica"), sortable: true, sortValue: row => row.metric, cell: row => nativeText(METRICS[row.metric] ?? row.metric), width: 110 },
  { id: "condition", header: nativeText("Condición"), cell: ruleCondition, width: 130 },
  { id: "cooldown", header: nativeText("Enfriamiento"), sortable: true, sortValue: row => row.cooldownMinutes ?? 0, cell: row => `${row.cooldownMinutes ?? 0} ${nativeText("min")}`, width: 110 },
  enabledColumn(), firedColumn(language),
];
export const alertRowActions = (): ServerRowAction<{ enabled?: boolean }>[] => [
  { id: "edit", label: nativeText("Editar"), icon: actionIcon("pencil") },
  { id: "toggle", label: nativeText("Activar o pausar"), icon: actionIcon("player-pause") },
  { id: "delete", label: nativeText("Eliminar"), icon: actionIcon("trash"), danger: true },
];
