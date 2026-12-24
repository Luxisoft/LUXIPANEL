import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { withAlpha } from "../../../theme/colors";
import { Choices, Section, useModuleText } from "../module-kit";
import { Doughnut, Legend, Meter, TimeChart, type ChartGap, type ChartLine } from "./MonitorCharts";
import { COLORS, RANGES, RANGE_MS, activeMetrics, bucketPoints, coverageOf, fmtBytes, fmtRate, formatMetric, historyGaps, num, peakPoints, type History, type Interval, type Metric, type MonitorPrefs, type Point, type ProcLite, type Snapshot } from "./monitor-types";

const POLAR = ["#f59e0b", "#a855f7", "#0ea5e9", "#10b981", "#ef4444"];
type Picked = { point: Point; metric: Metric; period: "current" | "previous" };

export function HistoryPane({ prefs, onPrefs, current, previous, loading, error, onRetry, snapshot, onProcesses }: {
  prefs: MonitorPrefs; onPrefs: (patch: Partial<MonitorPrefs>) => void; current: History | null; previous: History | null; loading: boolean; error: string; onRetry: () => void;
  snapshot: Snapshot | null; onProcesses: (target: Interval | Snapshot) => void;
}) {
  const { t, tokens, language } = useModuleText();
  const [picked, setPicked] = useState<Picked | null>(null), [ranking, setRanking] = useState<"cpu" | "mem">("cpu");
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const names: Record<Metric, string> = { cpu: t("CPU %"), ram: t("RAM %"), disk: t("Disco %"), rx: "RX", tx: "TX" };
  const metrics = activeMetrics(prefs.metric), span = current ? current.toTs - current.fromTs : RANGE_MS[prefs.range];
  const date = (ts: number) => new Date(ts).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
  const tick = (ts: number) => prefs.range === "7d" ? new Date(ts).toLocaleDateString(language, { day: "numeric", month: "short" }) : new Date(ts).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
  const older = prefs.compare ? previous : null;
  const chart = useMemo(() => {
    if (!current) return null;
    const lines: ChartLine[] = metrics.flatMap(metric => [
      ...(older?.totalSamples ? [{ key: `previous:${metric}`, color: withAlpha(COLORS[metric], 0.6), dashed: true, points: bucketPoints(older.buckets, older.fromTs, metric) }] : []),
      { key: `current:${metric}`, color: COLORS[metric], points: bucketPoints(current.buckets, current.fromTs, metric) },
      ...(current.peaks[metric]?.length ? [{ key: `peak:${metric}`, color: COLORS[metric], peaks: true, points: peakPoints(current.peaks[metric], current.fromTs, metric) }] : []),
    ]);
    const gaps: ChartGap[] = [...historyGaps(current.buckets, current.fromTs, current.toTs).map(gap => ({ ...gap, origin: current.fromTs })), ...(older ? historyGaps(older.buckets, older.fromTs, older.toTs).map(gap => ({ ...gap, origin: older.fromTs, previous: true })) : [])];
    const middle = (bucket: NonNullable<ChartGap["before"]>, origin: number, metric: Metric): Point => ({ x: (bucket.fromTs + bucket.toTs) / 2 - origin, y: bucket.average[metric] });
    const gapLines = gaps.flatMap(gap => gap.before && gap.after ? metrics.map(metric => ({ from: middle(gap.before!, gap.origin, metric), to: middle(gap.after!, gap.origin, metric), previous: gap.previous })) : []);
    return { lines, gaps, gapLines };
  }, [current, older, prefs.metric]);
  const coverage = current ? coverageOf(current, prefs.range === "7d" ? 7 : prefs.range === "24h" ? 8 : 6) : null;
  const change = (patch: Partial<MonitorPrefs>) => { setPicked(null); onPrefs(patch); };
  const empty = !!current && !current.totalSamples && !older?.totalSamples;
  const status = loading && !current ? t("Cargando historial...") : current ? empty ? t("Aún no hay muestras en este periodo.") : [`${current.totalSamples} ${t("muestras")}`, `${coverage?.percent ?? 0}%`,
    current.firstTs !== null && current.lastTs !== null ? `${date(current.firstTs)} — ${date(current.lastTs)}` : "",
    prefs.compare ? older?.totalSamples ? `${older.totalSamples} ${t("anteriores")}` : t("sin muestras del periodo anterior") : ""].filter(Boolean).join(" · ") : "";
  const duration = (gap: ChartGap) => { const seconds = Math.max(1, Math.round((gap.toTs - gap.fromTs) / 1000)); return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`; };
  const audit = (title: string, list: ProcLite[] | undefined, metric: "cpu" | "mem") => <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
    <Text style={{ ...muted, fontWeight: "600" }}>{title}</Text>
    {list?.length ? list.slice(0, 5).map(process => <View key={process.pid} style={{ flexDirection: "row", gap: 6 }}><Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{process.name} #{process.pid}</Text><Text style={{ color: tokens.textPrimary, fontSize: 12 }}>{num(process[metric]).toFixed(1)}%</Text></View>) : <Text style={muted}>{t("Sin auditoría")}</Text>}
  </View>;
  const detail = () => {
    if (!picked) return null;
    const { point, metric, period } = picked, { bucket, snapshot: peak } = point;
    return <View testID="history-point" accessibilityLiveRegion="polite" style={{ gap: 8, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10 }}>
      {peak ? <><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Pico")} · {date(num(peak.ts))} · {names[metric]}: {formatMetric(metric, num(point.y))}</Text>
        <View style={{ flexDirection: "row", gap: 14 }}>{audit(t("Top CPU"), peak.topProcesses?.cpu, "cpu")}{audit(t("Top RAM"), peak.topProcesses?.mem, "mem")}</View></>
        : bucket ? <><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{period === "previous" ? `${t("anterior")} · ` : ""}{date(bucket.fromTs)} — {tick(bucket.toTs)}</Text>
          <Text style={muted}>{names[metric]} · {t("Promedio")}: {formatMetric(metric, bucket.average[metric])} · {t("Máximo")}: {formatMetric(metric, bucket.maximum[metric])} · {bucket.sampleCount} {t("muestras")}</Text></> : null}
      <Button size="sm" variant="secondary" label={t("Ver procesos")} onPress={() => peak ? onProcesses(peak) : bucket ? onProcesses({ period, index: bucket.index, fromTs: bucket.fromTs, toTs: bucket.toTs }) : undefined} />
    </View>;
  };
  const live = snapshot ?? current?.latestSnapshot ?? null;
  const used = tokens.border, memory = live?.memory, disk = live?.disk, rx = Math.max(0, num(live?.network?.rxBytesPerSec)), tx = Math.max(0, num(live?.network?.txBytesPerSec));
  const ring = (title: string, center: string, parts: { value: number; color: string; label: string }[]) => <View style={{ width: "48%", gap: 8 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "700" }}>{title}</Text><Doughnut parts={parts} center={center} /><Legend items={parts} />
  </View>;
  const ranked = ((ranking === "cpu" ? live?.topProcesses?.cpu : live?.topProcesses?.mem) ?? []).slice(0, 5), highest = Math.max(1, ...ranked.map(process => num(process[ranking])));
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 8 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Periodo")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Choices label={t("Comparar con el periodo anterior")} value={prefs.compare ? "on" : ""} onChange={() => change({ compare: !prefs.compare })} options={[{ value: "on", label: t("Comparar"), icon: "git-compare" }]} />
        <Choices label={t("Periodo")} value={prefs.range} onChange={range => change({ range })} options={RANGES.map(value => ({ value, label: value }))} />
      </View></View>
    <View style={{ gap: 8 }}><Text style={{ ...muted, fontWeight: "600" }}>{t("Métrica")}</Text>
      <Choices label={t("Métrica")} value={prefs.metric} onChange={metric => change({ metric })} options={[{ value: "all", label: t("Todas"), color: tokens.textPrimary }, { value: "cpu", label: "CPU", color: COLORS.cpu }, { value: "ram", label: "RAM", color: COLORS.ram }, { value: "disk", label: t("Disco"), color: COLORS.disk }, { value: "network", label: t("Red"), color: COLORS.rx }]} /></View>
    {status ? <Text accessibilityLiveRegion="polite" style={muted}>{status}</Text> : null}
    {error ? <View style={{ gap: 8 }}><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{t("No se pudo cargar el historial. Cambia el rango o vuelve a intentarlo.")}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={onRetry} /></View> : null}
    {coverage && current ? <View testID="history-coverage" style={{ gap: 6 }}>
      <Text style={{ ...muted, fontWeight: "600" }}>{t("Cobertura del historial")}: {coverage.percent}%</Text>
      <View style={{ flexDirection: "row", gap: 4 }}>{coverage.slots.map(slot => <View key={slot.start} accessibilityLabel={`${date(slot.start)} · ${slot.percent}%`} style={{ flex: 1, gap: 4 }}><View style={{ height: 8, borderRadius: 4, opacity: slot.percent ? Math.max(0.25, slot.percent / 100) : 1, backgroundColor: slot.percent ? tokens.brand : withAlpha(tokens.textMuted, 0.2) }} /><Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 10 }}>{tick(slot.start)}</Text></View>)}</View>
      {current.firstTs && current.firstTs - current.fromTs > current.bucketMs * 2 ? <Text style={{ color: tokens.warning, fontSize: 12 }}>{t("Datos disponibles desde")}: {date(current.firstTs)}. {t("Los tramos anteriores no tienen muestras registradas.")}</Text> : null}
    </View> : null}
    {current?.summary ? metrics.map(metric => { const summary = current.summary![metric]; return <View key={metric} style={{ gap: 8, borderWidth: 1, borderTopWidth: 2, borderColor: tokens.border, borderTopColor: COLORS[metric], borderRadius: 8, padding: 10 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "700" }}>{names[metric]}</Text>
      <View style={{ flexDirection: "row" }}>{([[t("Última"), summary.latest], [t("Promedio"), summary.average], [t("Máximo"), summary.maximum]] as const).map(([label, value]) => <View key={label} style={{ flex: 1 }}><Text style={muted}>{label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{formatMetric(metric, value)}</Text></View>)}</View>
      {older?.summary ? <Text style={muted}>{t("Promedio anterior")}: {formatMetric(metric, older.summary[metric].average)}</Text> : null}
    </View>; }) : null}
    {empty ? <Text style={{ ...muted, paddingVertical: 24, textAlign: "center" }}>{t("El historial aparecerá cuando se registren nuevas muestras.")}</Text> : null}
    {chart && !empty ? <View style={{ gap: 10 }}>
      <TimeChart height={220} label={t("Historial")} span={span} maxY={prefs.metric === "network" ? undefined : 100} lines={chart.lines} gaps={chart.gaps} gapLines={chart.gapLines}
        yLabel={value => prefs.metric === "network" ? fmtRate(value) : `${value}%`} xLabels={[0, 1, 2, 3].map(step => tick(current!.fromTs + span * step / 3))}
        onPoint={(point, line) => { const [kind, metric] = line.key.split(":"); setPicked({ point, metric: metric as Metric, period: kind === "previous" ? "previous" : "current" }); }} />
      <Legend items={metrics.flatMap(metric => [{ label: names[metric], color: COLORS[metric] }, ...(older?.totalSamples ? [{ label: `${names[metric]} · ${t("anterior")}`, color: withAlpha(COLORS[metric], 0.6) }] : [])])} />
      {chart.gaps.length ? <View testID="history-gaps" style={{ gap: 4 }}><Text style={{ color: tokens.danger, fontSize: 12 }}>{t("Rojo: sin datos")}</Text>
        {chart.gaps.slice(0, 3).map(gap => <Text key={`${gap.origin}-${gap.fromTs}`} style={{ color: tokens.textMuted, fontSize: 11 }}>{gap.previous ? `${t("anterior")} · ` : ""}{date(gap.fromTs)} — {date(gap.toTs)} · {t("Duración: {duration}", { duration: duration(gap) })}</Text>)}
        {chart.gaps.length > 3 ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>+{chart.gaps.length - 3}</Text> : null}</View> : null}
      <Text style={muted}>{t("Toca un punto de la gráfica para ver sus promedios o picos y abrir sus procesos.")}</Text>
      {detail()}
    </View> : null}
    <Section><View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 20 }}>
      {ring(t("Memoria"), `${num(memory?.usagePercent).toFixed(0)}%`, [{ value: num(memory?.usedBytes), color: COLORS.ram, label: t("Usada ({size})", { size: fmtBytes(num(memory?.usedBytes)) }) }, { value: num(memory?.freeBytes), color: used, label: t("Libre ({size})", { size: fmtBytes(num(memory?.freeBytes)) }) }])}
      {ring(t("Disco"), `${num(disk?.usagePercent).toFixed(0)}%`, [{ value: num(disk?.usedBytes), color: COLORS.disk, label: t("Usado ({size})", { size: fmtBytes(num(disk?.usedBytes)) }) }, { value: num(disk?.availableBytes), color: used, label: t("Libre ({size})", { size: fmtBytes(num(disk?.availableBytes)) }) }])}
      <View style={{ width: "48%", gap: 8 }}><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "700" }}>{t("Procesos principales")}</Text>
        <Choices value={ranking} onChange={setRanking} options={[{ value: "cpu", label: "CPU" }, { value: "mem", label: "RAM" }]} />
        {ranked.length ? ranked.map((process, index) => <View key={process.pid} style={{ gap: 3 }}><View style={{ flexDirection: "row", gap: 6 }}><Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 11 }}>{process.name}</Text><Text style={{ color: tokens.textMuted, fontSize: 11 }}>{num(process[ranking]).toFixed(1)}%</Text></View><Meter value={num(process[ranking]) / highest * 100} color={POLAR[index]} /></View>) : <Text style={muted}>{t("Sin procesos registrados")}</Text>}</View>
      {ring(t("Red"), fmtRate(rx + tx), [{ value: rx, color: COLORS.rx, label: t("Entrada ({rate})", { rate: fmtRate(rx) }) }, { value: tx, color: COLORS.tx, label: t("Salida ({rate})", { rate: fmtRate(tx) }) }])}
    </View></Section>
  </View>;
}
