import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useDataAppActive } from "../../../lib/use-live-module-data";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { Section, useModuleText } from "../module-kit";
import { Meter, TimeChart } from "./MonitorCharts";
import { COLORS, finite, fmtRate, num, type Folder, type LiveSample, type ProcLite, type Snapshot } from "./monitor-types";

const WINDOW = 300_000, FOLDERS_TTL = 60_000;

export function OverviewPane({ panelId, token, snapshot, samples, failed, onOptimize, onProcesses }: {
  panelId: string; token: string; snapshot: Snapshot | null; samples: LiveSample[]; failed: boolean; onOptimize?: (resource: "cpu" | "ram" | "disk", folders: Folder[]) => void; onProcesses: () => void;
}) {
  const { t, tokens } = useModuleText();
  const active = useDataAppActive(), visible = useNativeModuleVisible() && active;
  const [folders, setFolders] = useState<Folder[] | null>(null), [folderState, setFolderState] = useState<"loading" | "ready" | "error">("loading");
  const measure = useCallback(async () => {
    setFolderState("loading");
    const response = await callServerApi(panelId, token, "GET", "/api/dashboard/overview").catch(() => null);
    const disk = response?.ok ? unwrap<{ disk?: { ok?: boolean; data?: { topFolders?: Folder[] } } }>(response)?.disk : undefined;
    const list = disk?.ok === false ? undefined : disk?.data?.topFolders;
    if (Array.isArray(list)) setFolders(list);
    setFolderState(Array.isArray(list) ? "ready" : "error");
  }, [panelId, token]);
  useEffect(() => {
    if (!visible) return;
    void measure();
    const timer = setInterval(() => void measure(), FOLDERS_TTL);
    return () => clearInterval(timer);
  }, [measure, visible]);

  const tone = (value: number) => value > 90 ? tokens.danger : value > 70 ? tokens.warning : tokens.success;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const title = (text: string, icon: TiName) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{text}</Text><Ti name={icon} size={18} color={tokens.textMuted} /></View>;
  const chart = (label: string, metrics: ("cpu" | "ram" | "rx" | "tx")[], maxY?: number) => {
    const last = samples.at(-1), ready = samples.filter(sample => metrics.some(metric => sample[metric] !== null)).length >= 2;
    if (!last || !ready) return <View style={{ height: 80, alignItems: "center", justifyContent: "center" }}><Text style={muted}>{t("Recopilando muestras")}</Text></View>;
    return <TimeChart height={80} label={label} span={WINDOW} maxY={maxY} lines={metrics.map(metric => ({ key: metric, color: COLORS[metric], points: samples.map(sample => ({ x: sample.ts - (last.ts - WINDOW), y: sample[metric] })) }))} />;
  };
  const gauge = (value: unknown) => { const number = finite(value); return <><Text style={{ color: tokens.textPrimary, fontSize: 26, fontWeight: "700" }}>{number === null ? "—" : number.toFixed(1)}<Text style={{ color: tokens.textMuted, fontSize: 14 }}> %</Text></Text><Meter value={number ?? 0} color={tone(number ?? 0)} /></>; };
  const optimize = (resource: "cpu" | "ram" | "disk", label: string) => onOptimize ? <Button size="sm" variant="secondary" icon={<Ti name="sparkles" size={15} color={tokens.brand} />} label={label} onPress={() => onOptimize(resource, folders ?? [])} /> : null;
  const size = (bytes: unknown, unit: number, digits: number) => finite(bytes) === null ? "—" : (num(bytes) / unit).toFixed(digits);
  const { cpu, memory, disk, network } = snapshot ?? {};
  const load = (value: unknown) => finite(value)?.toFixed(2) ?? "—";
  const uptime = () => {
    const seconds = finite(snapshot?.uptime);
    if (seconds === null || seconds < 0) return "—";
    const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600);
    return days ? `${days} ${t("d")} ${hours} ${t("h")}` : `${hours} ${t("h")} ${Math.floor(seconds % 3600 / 60)} min`;
  };
  const top = (label: string, list: ProcLite[] | undefined, metric: "cpu" | "mem") => <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
    <Text style={{ ...muted, fontWeight: "600" }}>{label}</Text>
    {list?.length ? list.slice(0, 5).map(process => <View key={process.pid} style={{ flexDirection: "row", gap: 8 }}><Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{process.name || "—"}</Text><Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{finite(process[metric])?.toFixed(1) ?? "—"}%</Text></View>)
      : <Text style={muted}>{t("Sin procesos registrados")}</Text>}
  </View>;
  const largest = Math.max(1, ...(folders ?? []).map(folder => num(folder.bytes)));
  return <View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8, paddingBottom: 12 }}>
      <Text style={muted}>{t("Últimos 5 minutos · en vivo")}</Text>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: failed ? tokens.warning : snapshot ? tokens.success : tokens.textMuted }} /><Text style={muted}>{failed ? t("Reconectando...") : snapshot ? t("En vivo") : t("Conectando...")}</Text></View>
    </View>
    <Section>{title("CPU", "cpu")}{gauge(cpu?.usagePercent)}<Text style={muted}>{t("Load avg")} · {load(cpu?.loadAvg1m)} (1 min)</Text>{chart("CPU", ["cpu"], 100)}{optimize("cpu", t("Optimizar CPU con IA"))}</Section>
    <Section>{title(t("Memoria RAM"), "device-desktop-analytics")}{gauge(memory?.usagePercent)}<Text style={muted}>{size(memory?.usedBytes, 1048576, 0)} / {size(memory?.totalBytes, 1048576, 0)} MB · {t("Disponible")}: {size(memory?.freeBytes, 1048576, 0)} MB</Text>{chart(t("Memoria RAM"), ["ram"], 100)}{optimize("ram", t("Optimizar RAM con IA"))}</Section>
    <Section>{title(t("Disco"), "database")}{gauge(disk?.usagePercent)}<Text style={muted}>{size(disk?.usedBytes, 1073741824, 1)} / {size(disk?.totalBytes, 1073741824, 1)} GB · {t("Disponible")}: {size(disk?.availableBytes, 1073741824, 1)} GB</Text>
      <Text style={{ ...muted, fontWeight: "600" }}>{t("Top carpetas")}</Text>
      {(folders ?? []).slice(0, 3).map(folder => <View key={folder.path} style={{ gap: 4 }}><View style={{ flexDirection: "row", gap: 8 }}><Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{folder.path}</Text><Text style={muted}>{(folder.bytes / 1073741824).toFixed(2)} GB</Text></View><Meter value={folder.bytes / largest * 100} color={COLORS.disk} /></View>)}
      {folderState === "error" ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text accessibilityRole="alert" style={{ ...muted, flex: 1 }}>{t("No se pudo medir el uso por carpeta.")}</Text><Button size="sm" variant="ghost" label={t("Reintentar")} onPress={() => void measure()} /></View>
        : !folders ? <Text style={muted}>{t("Midiendo carpetas…")}</Text> : !folders.length ? <Text style={muted}>{t("No hay carpetas con consumo registrado.")}</Text> : null}
      {optimize("disk", t("Optimizar disco con IA"))}</Section>
    <Section>{title(t("Red"), "network")}
      <View style={{ flexDirection: "row" }}>{([["rx", t("Recepción"), network?.rxBytesPerSec], ["tx", t("Envío"), network?.txBytesPerSec]] as const).map(([metric, label, value]) => <View key={metric} style={{ flex: 1, gap: 4 }}><Text style={{ color: COLORS[metric], fontSize: 12 }}>{metric === "rx" ? "↓" : "↑"} {label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: "700" }}>{finite(value) === null ? "—" : fmtRate(num(value))}</Text></View>)}</View>
      {chart(t("Red"), ["rx", "tx"])}<Text style={muted}>{t("Últimos 5 minutos · en vivo")}</Text></Section>
    <Section>{title(t("Actividad del servidor"), "activity")}
      <Text style={muted}>{t("Tiempo encendido")}</Text><Text style={{ color: tokens.textPrimary, fontSize: 22, fontWeight: "700" }}>{uptime()}</Text>
      <Text style={{ ...muted, fontWeight: "600" }}>{t("Load avg")}</Text>
      <View style={{ flexDirection: "row" }}>{([[1, cpu?.loadAvg1m], [5, cpu?.loadAvg5m], [15, cpu?.loadAvg15m]] as const).map(([minutes, value]) => <View key={minutes} style={{ flex: 1 }}><Text style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "700" }}>{load(value)}</Text><Text style={muted}>{minutes} min</Text></View>)}</View></Section>
    <Section>{title(t("Procesos destacados"), "flame")}
      <View style={{ flexDirection: "row", gap: 16 }}>{top(t("Mayor CPU"), snapshot?.topProcesses?.cpu, "cpu")}{top(t("Mayor RAM"), snapshot?.topProcesses?.mem, "mem")}</View>
      <Button size="sm" variant="ghost" label={t("Ver procesos")} onPress={onProcesses} /></Section>
  </View>;
}
