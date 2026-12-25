// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { InfoBox } from "../../../components/server/Form";
import type { InstallRequest } from "../../../components/server/InstallDrawer";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge, type BadgeTone } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens } from "../../../theme/colors";
import { Section } from "../module-kit";

type Finding = { severity?: string; title?: string; description?: string; scanner?: string };
type Progress = { lynis?: number; rkhunter?: number; chkrootkit?: number; aiAnalysis?: number };
export type AuditReport = {
  id: string; status?: string; startedAt?: string; completedAt?: string | null; findings?: Finding[]; scanProgress?: Progress;
  aiAnalysis?: { overallRisk?: string; keyThreats?: string[]; recommendations?: string[] } | null;
};
type Scanners = { lynis?: boolean; rkhunter?: boolean; chkrootkit?: boolean };

const SCANNERS = ["lynis", "rkhunter", "chkrootkit"] as const, POLL_MS = 5000;
const SEVERITIES = ["critical", "high", "medium", "low", "info"];
const riskTone = (risk?: string): BadgeTone => risk === "critical" ? "danger" : risk === "high" ? "warning" : "success";
const severityTone = (value?: string): BadgeTone => value === "critical" ? "danger" : value === "high" ? "warning" : value === "medium" ? "info" : "neutral";
const riskText = (report: AuditReport) => report.aiAnalysis?.overallRisk?.toUpperCase() ?? t("DESCONOCIDO");
const date = (value?: string | null) => value ? new Date(value).toLocaleString(loadSessionState().language) : "—";

export function AuditSection({ actions, visible, canInstall, onInstall, installs, onUnsupported }: {
  actions: ServerActions; visible: boolean; canInstall: boolean; onInstall: (request: InstallRequest) => void;
  /** Goes up after each installation, to ask again which scanners there are. */
  installs: number; onUnsupported: () => void;
}) {
  const { panelId, token, notify, attempt } = actions;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const reports = useServerResource<AuditReport[]>(async () => {
    const response = await callServerApi<AuditReport[]>(panelId, token, "GET", "/api/security-audit/reports");
    if (response.status === 404) onUnsupported();
    return response;
  }, [panelId, token], { enabled: visible });
  const scanners = useServerResource<Scanners>(() => callServerApi(panelId, token, "GET", "/api/security-audit/scanners"), [panelId, token, installs], { enabled: visible });
  const [running, setRunning] = useState<{ id: string; progress: Progress } | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const read = async (id: string) => unwrap<AuditReport>(await callServerApi(panelId, token, "GET", `/api/security-audit/report/${encodeURIComponent(id)}`));
  const start = () => attempt(async () => {
    const data = await actions.send<{ auditId?: string }>("POST", "/api/security-audit/start", {}, t("Error al iniciar auditoría"));
    if (data?.auditId) setRunning({ id: data.auditId, progress: {} });
  });
  const id = running?.id, reload = useRef(reports.reload);
  reload.current = reports.reload;
  useEffect(() => {
    if (!id || !visible) return;
    let live = true, asking = false;
    const timer = setInterval(() => {
      if (asking) return;
      asking = true;
      void read(id).then(async current => {
        if (!live || !current) return;
        if (current.status !== "completed" && current.status !== "failed") { setRunning({ id, progress: current.scanProgress ?? {} }); return; }
        setRunning(null);
        notify(current.status === "completed" ? t("Auditoría completada") : t("Auditoría falló"), current.status === "failed");
        await reload.current();
      }).finally(() => { asking = false; });
    }, POLL_MS);
    return () => { live = false; clearInterval(timer); };
  }, [id, visible, panelId, token]);
  const open = (item: AuditReport) => attempt(async () => {
    const full = await read(item.id);
    if (!full) throw new Error(t("Error al cargar reporte"));
    setReport(full);
  });
  const progress = running?.progress ?? {};
  const pct = (value?: number) => Math.round(value ?? 0);
  const total = pct(((progress.lynis ?? 0) + (progress.rkhunter ?? 0) + (progress.chkrootkit ?? 0) + (progress.aiAnalysis ?? 0)) / 4);
  const findings = [...(report?.findings ?? [])].sort((a, b) => rank(a.severity) - rank(b.severity));
  const list = Array.isArray(reports.data) ? reports.data : null;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <Section>
    <Button label={t("Iniciar análisis")} icon={<Ti name="player-play" size={16} />} disabled={!!running || actions.busy} onPress={() => void start()} style={{ alignSelf: "flex-start" }} />
    {SCANNERS.map(name => {
      const installed = scanners.data?.[name];
      return <View key={name} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{name}</Text>
        <Text style={{ flex: 1, fontSize: 12, color: installed ? tokens.success : tokens.textMuted }}>{installed === undefined ? scanners.loading ? t("comprobando…") : t("No se pudo comprobar") : installed ? t("Instalado") : t("No instalado")}</Text>
        {installed === false && canInstall ? <Button size="sm" variant="secondary" label={t("Instalar")} onPress={() => onInstall({ title: `${t("Instalar")} ${name}`, endpoint: `/api/security-audit/scanners/${name}/install` })} /> : null}
      </View>;
    })}
    {running ? <InfoBox><View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{t("Progreso de escaneo")}</Text><Text style={muted}>{total}%</Text></View>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: total }} style={{ height: 6, borderRadius: 3, backgroundColor: tokens.border, overflow: "hidden" }}><View style={{ height: 6, width: `${total}%`, backgroundColor: tokens.brand }} /></View>
      <Text style={muted}>{t("Lynis: {pct}%", { pct: pct(progress.lynis) })}</Text>
      <Text style={muted}>{t("Rkhunter: {pct}%", { pct: pct(progress.rkhunter) })}</Text>
      <Text style={muted}>{t("Chkrootkit: {pct}%", { pct: pct(progress.chkrootkit) })}</Text>
      <Text style={muted}>{t("Análisis IA: {pct}%", { pct: pct(progress.aiAnalysis) })}</Text>
    </View></InfoBox> : null}
    {list && !list.length ? <Text style={muted}>{t("No hay auditorías completadas. Inicia una nueva para comenzar.")}</Text> : null}
    {list?.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={date(item.startedAt)} onPress={() => void open(item)} style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 12, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{date(item.startedAt)}</Text><StatusBadge label={riskText(item)} tone={riskTone(item.aiAnalysis?.overallRisk)} /></View>
      <Text style={muted}>{[t("{n} hallazgos encontrados", { n: item.findings?.length ?? 0 }), item.completedAt && t("Completado en {time}", { time: new Date(item.completedAt).toLocaleTimeString(loadSessionState().language) })].filter(Boolean).join(" • ")}</Text>
    </Pressable>)}
    <FormDrawer visible={!!report} onClose={() => setReport(null)} title={t("Reporte de auditoría de seguridad")} footer={<Button label={t("Cerrar")} variant="ghost" onPress={() => setReport(null)} style={{ flex: 1 }} />}>
      {report ? <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ color: tokens.textPrimary, fontWeight: "700" }}>{t("Riesgo General")}</Text><StatusBadge label={riskText(report)} tone={riskTone(report.aiAnalysis?.overallRisk)} /></View>
        {report.aiAnalysis?.keyThreats?.length ? <Text style={muted}>{t("Amenazas clave")}: {report.aiAnalysis.keyThreats.join(", ")}</Text> : null}
        {report.aiAnalysis?.recommendations?.length ? <Text style={muted}>{t("Recomendaciones")}: {report.aiAnalysis.recommendations.slice(0, 2).join("; ")}</Text> : null}
        <Text style={{ color: tokens.textPrimary, fontWeight: "700" }}>{t("Hallazgos ({n})", { n: findings.length })}</Text>
        {findings.slice(0, 10).map((finding, index) => <View key={index} style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10, gap: 4 }}>
          <View style={{ flexDirection: "row", gap: 8 }}><StatusBadge label={finding.severity ?? "—"} tone={severityTone(finding.severity)} /><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{finding.title}</Text></View>
          <Text numberOfLines={2} style={muted}>{finding.description}</Text><Text style={muted}>{finding.scanner}</Text>
        </View>)}
        {findings.length > 10 ? <Text style={[muted, { textAlign: "center" }]}>{t("+{n} hallazgos más", { n: findings.length - 10 })}</Text> : null}
      </View> : null}
    </FormDrawer>
  </Section>;
}
function rank(severity?: string) { const index = SEVERITIES.indexOf(severity ?? ""); return index < 0 ? 4 : index; }
