// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext } from "react";
import { Linking, View } from "react-native";
import { ModuleSettingsPagesContext } from "../../../components/server/module-settings-pages";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { Card, Detail, useTokens } from "../service-bits";
import { CHECKS, DELIVERY_HINT, FINISHED, PUBLICATIONS, SEVERITIES, stateName, type IncidentDetail, type Repair } from "./log-types";

const PR = /^https:\/\/github\.com\/Luxisoft\/LUXIPANEL\/pull\/\d+$/i;
export const Severity = ({ value }: { value: string }) => <StatusBadge tone={value === "warn" ? "warning" : "danger"} label={nativeText(SEVERITIES[value] ?? value)} />;
export const logDate = (value: string) => new Date(value).toLocaleString(loadSessionState().language);

/** One incident: report it, repair it and follow each repair; the full records are at the end. */
export function LogDetail({ detail, ready, busy, offset, reportUrl, onOffset, onClose, onReport, onAction }: {
  detail: IncidentDetail | null; ready: boolean; busy: boolean; offset: number; reportUrl: string;
  onOffset: (offset: number) => void; onClose: () => void; onReport: () => void; onAction: (path: string, body: unknown) => void;
}) {
  const tokens = useTokens();
  const settings = useContext(ModuleSettingsPagesContext);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const code = (text: string) => <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11 }}>{text}</Text>;
  const top = <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("Detalle de incidencia")}</Text>
    <Button size="sm" variant="secondary" icon={<Ti name="x" />} label={nativeText("Cerrar detalle")} onPress={onClose} />
  </View>;
  if (!detail?.incident) return <View style={{ gap: 14 }}>{top}<Text style={muted}>{nativeText("Cargando…")}</Text></View>;
  const { incident } = detail;
  const active = detail.repairs.find(job => !FINISHED.has(job.status));
  const job = (item: Repair) => {
    const finished = FINISHED.has(item.status), approval = item.pendingApproval;
    const answer = (allow: boolean) => onAction(`/repairs/${item.id}/approval`, { permissionId: approval!.id, allow });
    return <Card key={item.id}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><Text style={{ color: tokens.textPrimary, fontWeight: "600", fontSize: 12 }}>{nativeText(stateName(item.status))}</Text><Text style={muted}>{logDate(item.createdAt)}</Text></View>
      {code([item.branch, item.commit?.slice(0, 8), `${(item.tokens ?? 0).toLocaleString()} ${nativeText("tokens")}`].filter(Boolean).join(" · "))}
      {approval ? <View style={{ gap: 8 }}>
        <Text style={{ color: tokens.warning, fontSize: 12 }}>{`${nativeText("Se requiere aprobación para escribir:")} ${approval.path}`}</Text>
        {approval.preview ? code(approval.preview) : null}
        <View style={{ flexDirection: "row", gap: 8 }}><Button size="sm" label={nativeText("Aprobar")} disabled={busy} onPress={() => answer(true)} /><Button size="sm" variant="secondary" label={nativeText("Rechazar")} disabled={busy} onPress={() => answer(false)} /></View>
      </View> : null}
      {item.publication ? <Text style={{ color: tokens.brand, fontSize: 12 }}>{[nativeText(PUBLICATIONS[item.publication] ?? item.publication), item.releaseTag].filter(Boolean).join(" · ")}</Text> : null}
      {item.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{item.error}</Text> : null}
      {item.prUrl && PR.test(item.prUrl) ? <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="git-pull-request" />} label={nativeText("Abrir Pull Request")} onPress={() => void Linking.openURL(item.prUrl!)} /> : null}
      {item.progress?.length ? <Collapsible title={nativeText("Progreso")} initiallyOpen={!finished}>{code(item.progress.join("\n"))}</Collapsible> : null}
      {item.result ? <Collapsible title={nativeText("Diagnóstico y solución")}><Text selectable style={{ color: tokens.textSecondary, fontSize: 12 }}>{item.result}</Text></Collapsible> : null}
      {item.checks?.map((check, index) => <Collapsible key={index} title={`${check.passed ? "✓" : "×"} ${nativeText(CHECKS[check.name] ?? check.name)}`}>{code(check.output)}</Collapsible>)}
      {!finished ? <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Cancelar reparación")} disabled={busy} onPress={() => onAction(`/repairs/${item.id}/cancel`, {})} />
        : item.status !== "pr-created" ? <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText(item.commit ? "Reintentar publicación" : "Reintentar")} disabled={busy} onPress={() => onAction(`/repairs/${item.id}/retry`, {})} /> : null}
    </Card>;
  };
  return <View style={{ gap: 14 }}>
    {top}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Severity value={incident.severity} /><Text style={[muted, { fontFamily: "monospace" }]}>{incident.module}</Text></View>
    <Text selectable style={{ color: tokens.textPrimary, fontSize: 13 }}>{incident.message}</Text>
    <Card style={{ flexDirection: "row", gap: 16 }}><View style={{ flex: 1 }}><Detail label={nativeText("Primera aparición")} value={logDate(incident.firstSeen)} /></View><View style={{ flex: 1 }}><Detail label={nativeText("Última aparición")} value={logDate(incident.lastSeen)} /></View></Card>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="secondary" label={nativeText("Reportar")} disabled={busy} onPress={onReport} />
      {reportUrl ? <Button size="sm" variant="secondary" label={nativeText("Abrir reporte")} onPress={() => void Linking.openURL(reportUrl)} /> : null}
    </View>
    <Button icon={<Ti name="sparkles" />} label={nativeText(busy ? "Iniciando…" : active ? stateName(active.status) : "Solucionar problemas con agente IA")} disabled={busy || !ready || !!active} onPress={() => onAction("/repairs", { incidentId: incident.id })} />
    {!ready ? <Button size="sm" variant="ghost" label={nativeText("Configura el agente y GitHub para iniciar una reparación")} onPress={() => settings?.open("logs")} /> : null}
    <Text style={muted}>{nativeText(DELIVERY_HINT)}</Text>
    {detail.repairs.map(job)}
    <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{`${nativeText("Registros completos")} · ${detail.total}`}</Text>
    {detail.events.map(event => <Collapsible key={event.id} title={logDate(event.timestamp)} subtitle={event.requestId}>{code(JSON.stringify(event, null, 2))}</Collapsible>)}
    {detail.total > 100 ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Button size="sm" variant="secondary" label={nativeText("Anterior")} disabled={!offset} onPress={() => onOffset(Math.max(0, offset - 100))} />
      <Text style={muted}>{`${offset + 1}–${Math.min(offset + 100, detail.total)} / ${detail.total}`}</Text>
      <Button size="sm" variant="secondary" label={nativeText("Siguiente")} disabled={offset + 100 >= detail.total} onPress={() => onOffset(offset + 100)} />
    </View> : null}
  </View>;
}
