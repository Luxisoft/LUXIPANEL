import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { localizeServerError } from "../../../lib/server-error-localization";
import { Section, useModuleText } from "../module-kit";
import { RANGE_MS, coverageOf, historyCsv, type History, type MetricFilter, type MonitorPrefs, type Range, type Snapshot } from "./monitor-types";

type Props = { prefs: MonitorPrefs; onPrefs: (patch: Partial<MonitorPrefs>) => void };
export async function readHistory(panelId: string, token: string, fromTs: number, toTs: number): Promise<History> {
  const response = await callServerApi(panelId, token, "GET", `/api/monitor/history?from=${Math.round(fromTs)}&to=${Math.round(toTs)}&resolution=chart`), data = response.ok ? unwrap<History>(response) : null;
  if (!data || !Array.isArray(data.buckets)) throw new Error(response.error ?? "");
  return data;
}

export function ViewSettings({ prefs, onPrefs }: Props) {
  const { t } = useModuleText();
  return <Section title={t("Vista y procesos")} hint={t("La frecuencia de actualización se guarda para tu usuario y este servidor.")}>
    <Field label={t("Actualizar procesos en vivo")} hint={t("La vista histórica no se actualiza automáticamente. «Pausado» conserva el botón de actualización manual.")}>
      <Select accessibilityLabel={t("Actualizar procesos en vivo")} value={String(prefs.processesRefreshSeconds)} onChange={value => onPrefs({ processesRefreshSeconds: Number(value) })} options={[{ value: "0", label: t("Pausado") }, { value: "15", label: t("Cada 15 segundos") }, { value: "30", label: t("Cada 30 segundos") }, { value: "60", label: t("Cada minuto") }]} /></Field>
  </Section>;
}

export function HistorySettings({ panelId, token, prefs, onPrefs }: Props & { panelId: string; token: string }) {
  const { t, tokens, language } = useModuleText();
  const [status, setStatus] = useState(""), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true); setFailed(false); setStatus(t("Preparando el archivo..."));
    try {
      const to = Date.now(), history = await readHistory(panelId, token, to - RANGE_MS[prefs.range], to).catch(cause => { throw new Error((cause as Error).message || t("No se pudo cargar el historial. Cambia el rango o vuelve a intentarlo.")); });
      if (!history.buckets.length) throw new Error(t("Este periodo no tiene muestras para exportar."));
      const uri = `${FileSystem.cacheDirectory}monitor-${prefs.range}-${new Date().toISOString().slice(0, 10)}.csv`;
      await FileSystem.writeAsStringAsync(uri, historyCsv(history));
      await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: t("Exportar intervalos a CSV") });
      setStatus(t("Archivo CSV descargado: {count} intervalos.", { count: history.buckets.length }));
    } catch (cause) { setFailed(true); setStatus((cause instanceof Error && cause.message) || t("No se pudo exportar.")); } finally { setBusy(false); }
  };
  return <Section title={t("Historial")} hint={t("Rango y métricas al abrir Monitor. Los datos se guardan durante 14 días; los periodos sin muestras aparecen como huecos.")}>
    <Field label={t("Rango inicial")}><Select accessibilityLabel={t("Rango inicial")} value={prefs.range} onChange={range => onPrefs({ range: range as Range })} options={[{ value: "1h", label: t("1 hora") }, { value: "6h", label: t("6 horas") }, { value: "24h", label: t("24 horas") }, { value: "7d", label: t("7 días") }]} /></Field>
    <Field label={t("Métrica inicial")}><Select accessibilityLabel={t("Métrica inicial")} value={prefs.metric} onChange={metric => onPrefs({ metric: metric as MetricFilter })} options={[{ value: "all", label: t("Todos los recursos") }, { value: "cpu", label: "CPU" }, { value: "ram", label: "RAM" }, { value: "disk", label: t("Disco") }, { value: "network", label: t("Red") }]} /></Field>
    <Checkbox value={prefs.compare} onChange={compare => onPrefs({ compare })} label={t("Comparar con el periodo anterior")} />
    <Field label={t("Actualizar gráfica")}><Select accessibilityLabel={t("Actualizar gráfica")} value={String(prefs.historyRefreshSeconds)} onChange={value => onPrefs({ historyRefreshSeconds: Number(value) })} options={[{ value: "0", label: t("Pausado") }, { value: "30", label: t("Cada 30 segundos") }, { value: "60", label: t("Cada minuto") }, { value: "120", label: t("Cada 2 minutos") }]} /></Field>
    <Button variant="secondary" loading={busy} label={t("Exportar intervalos a CSV")} onPress={() => void share()} />
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("El archivo contiene los promedios y picos de cada intervalo del rango elegido.")}</Text>
    {status ? <Text accessibilityLiveRegion="polite" style={{ color: failed ? tokens.danger : tokens.textMuted, fontSize: 12 }}>{localizeServerError(status, language)}</Text> : null}
  </Section>;
}

export function DiagnosticsSettings({ panelId, token, snapshotAt, processesAt }: { panelId: string; token: string; snapshotAt: number | null; processesAt: number | null }) {
  const { t, tokens, language } = useModuleText();
  const [reading, setReading] = useState<number | null>(null), [samples, setSamples] = useState<{ total: number; coverage: number } | null>(null), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  const check = useCallback(async () => {
    setBusy(true); setStatus(t("Comprobando lecturas..."));
    const to = Date.now();
    const [snapshot, history] = await Promise.all([callServerApi(panelId, token, "GET", "/api/monitor/snapshot").catch(() => null), readHistory(panelId, token, to - 3600e3, to).catch(() => null)]);
    const ts = snapshot?.ok ? unwrap<Snapshot>(snapshot)?.ts ?? null : null;
    setReading(ts); setSamples(history ? { total: history.totalSamples, coverage: coverageOf(history, 1).percent } : null);
    setStatus(!snapshot?.ok || !history ? t("No se pudo comprobar el servidor.") : !ts || Date.now() - ts > 60_000 ? t("La última métrica tiene más de un minuto. Revisa la conexión o la recolección.") : t("Lectura reciente disponible. La cobertura refleja solo las muestras guardadas."));
    setBusy(false);
  }, [panelId, token, t]);
  useEffect(() => { void check(); }, [check]);
  const date = (ts: number | null) => ts ? new Date(ts).toLocaleString(language) : "—", latest = Math.max(snapshotAt ?? 0, reading ?? 0) || null;
  return <Section title={t("Diagnóstico de recolección")} hint={t("Estado de las lecturas del servidor seleccionado. Los huecos históricos no se recuperan automáticamente.")}>
    {[[t("Última métrica recibida"), date(latest)], [t("Última tabla de procesos"), date(processesAt)], [t("Muestras en la última hora"), samples ? String(samples.total) : "—"], [t("Cobertura de la última hora"), samples ? `${samples.coverage}%` : "—"]].map(([label, value]) =>
      <View key={label} style={{ gap: 2 }}><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{value}</Text></View>)}
    {status ? <Text accessibilityLiveRegion="polite" style={{ color: tokens.textMuted, fontSize: 12 }}>{status}</Text> : null}
    <Button variant="secondary" label={t("Comprobar ahora")} loading={busy} onPress={() => void check()} />
  </Section>;
}
