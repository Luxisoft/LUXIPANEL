import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { DialogFooter, InfoBox } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import type { SessionClaims } from "../../../lib/session-claims";
import { useDataAppActive } from "../../../lib/use-live-module-data";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { Choices, IconAction, useModuleText } from "../module-kit";
import { canKill, fmtBytes, nearestSample, num, percent, recordedProcesses, type History, type Interval, type ProcRow, type Snapshot } from "./monitor-types";

type Recorded = { interval: Interval | null; sample: Snapshot | null; state: "loading" | "ready" | "error" };
/** What to open: a moment chosen in the history chart. `id` changes with every request. */
export type ProcessTarget = { id: number; at: Interval | Snapshot };
const isInterval = (value: Interval | Snapshot): value is Interval => "fromTs" in value;
const keyOf = (interval: Interval) => `${interval.period}:${interval.index}`;

export function ProcessesPane({ panelId, token, session, refreshSeconds, current, previous, target, onRead, onExplain, notify }: {
  panelId: string; token: string; session: SessionClaims; refreshSeconds: number; current: History | null; previous: History | null; target: ProcessTarget | null;
  onRead: (ts: number) => void; onExplain?: (process: ProcRow) => void; notify: (message: string, failed?: boolean) => void;
}) {
  const { t, tokens, language } = useModuleText();
  const active = useDataAppActive(), visible = useNativeModuleVisible() && active;
  const [sort, setSort] = useState<"cpu" | "mem">("cpu"), [rows, setRows] = useState<ProcRow[]>([]), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  const [recorded, setRecorded] = useState<Recorded | null>(null), [killing, setKilling] = useState<ProcRow | null>(null);
  const request = useRef(0), liveRequest = useRef(0);
  const load = useCallback(async () => {
    const id = ++liveRequest.current;
    const response = await callServerApi(panelId, token, "GET", `/api/monitor/processes?sortBy=${sort}&limit=100`).catch(() => null);
    if (id !== liveRequest.current) return;
    setLoading(false); setFailed(!response?.ok);
    if (!response?.ok) return;
    const data = unwrap<{ processes?: ProcRow[] } | ProcRow[]>(response), list = Array.isArray(data) ? data : data?.processes ?? [];
    // `ps` reports KB.
    setRows(list.map(process => ({ ...process, name: process.name || "—", user: process.user || "—", cpuPercent: num(process.cpuPercent), memPercent: num(process.memPercent), memRss: num(process.memRss) })));
    onRead(Date.now());
  }, [panelId, token, sort, onRead]);
  const live = !recorded;
  useEffect(() => { if (visible && live) void load(); }, [load, visible, live]);
  useEffect(() => {
    if (!visible || !live || !refreshSeconds) return;
    const timer = setInterval(() => void load(), refreshSeconds * 1000);
    return () => clearInterval(timer);
  }, [load, visible, live, refreshSeconds]);

  const intervals = useMemo<Interval[]>(() => [...(current?.buckets ?? []).map(bucket => ({ period: "current" as const, index: bucket.index, fromTs: bucket.fromTs, toTs: bucket.toTs })), ...(previous?.buckets ?? []).map(bucket => ({ period: "previous" as const, index: bucket.index, fromTs: bucket.fromTs, toTs: bucket.toTs }))], [current, previous]);
  const openInterval = async (interval: Interval) => {
    const id = ++request.current;
    setRecorded({ interval, sample: null, state: "loading" });
    const response = await callServerApi(panelId, token, "GET", `/api/monitor/history?from=${interval.fromTs}&to=${interval.toTs}`).catch(() => null);
    if (id !== request.current) return;
    const samples = response?.ok ? unwrap<Snapshot[]>(response) : null;
    setRecorded(Array.isArray(samples) ? { interval, sample: nearestSample(samples, (interval.fromTs + interval.toTs) / 2), state: "ready" } : { interval, sample: null, state: "error" });
  };
  const goLive = () => { request.current++; setRecorded(null); };
  useEffect(() => {
    if (!target) return;
    if (isInterval(target.at)) void openInterval(target.at);
    else { request.current++; const sample = target.at, ts = num(sample.ts); setRecorded({ interval: intervals.find(item => ts >= item.fromTs && ts < item.toTs) ?? null, sample, state: "ready" }); }
  }, [target?.id]);
  useEffect(() => () => { request.current++; liveRequest.current++; }, []);

  const columns = useMemo<ServerColumn<ProcRow>[]>(() => [
    ...(onExplain ? [{ id: "explain", header: t("Ayuda"), hideable: false, width: 70, cell: (row: ProcRow) => <IconAction icon="help-circle" label={`${t("Preguntar a IA")}: ${row.name}`} onPress={() => onExplain(row)} /> }] : []),
    { id: "pid", header: "PID", cell: row => String(row.pid), sortable: true, sortValue: row => row.pid, width: 80 },
    { id: "name", header: t("Proceso"), cell: row => row.name, sortable: true, sortValue: row => row.name, width: 200 },
    ...(live ? [{ id: "user", header: t("Usuario"), cell: (row: ProcRow) => row.user, sortable: true, sortValue: (row: ProcRow) => row.user, width: 120 }] : []),
    { id: "cpuLabel", header: "CPU %", cell: row => percent(row.cpuPercent), sortable: true, sortValue: row => row.cpuPercent, width: 90 },
    ...(live ? [{ id: "memRssLabel", header: "RAM", cell: (row: ProcRow) => row.memRss ? fmtBytes(row.memRss * 1024) : "—", sortable: true, sortValue: (row: ProcRow) => row.memRss, width: 100 }] : []),
    { id: "memLabel", header: "RAM %", cell: row => percent(row.memPercent), sortable: true, sortValue: row => row.memPercent, width: 90 },
  ], [t, live, onExplain]);
  const filters = useMemo<ServerFilter<ProcRow>[]>(() => [
    { id: "search", kind: "search", placeholder: t("Buscar proceso..."), match: (row, query) => row.name.toLowerCase().includes(query) },
    ...(live ? [{ id: "filterUser", kind: "search" as const, placeholder: t("Filtrar por usuario"), match: (row: ProcRow, query: string) => row.user.toLowerCase().includes(query) }] : []),
  ], [t, live]);
  const actions = useMemo<ServerRowAction<ProcRow>[]>(() => live ? [{ id: "kill", label: t("Terminar proceso"), icon: <Ti name="trash" size={18} color={tokens.danger} />, danger: true, applies: row => canKill(row, session) }] : [], [t, live, session.admin, session.username, tokens.danger]);
  const recordedRows = useMemo(() => recorded?.sample ? recordedProcesses(recorded.sample) : [], [recorded?.sample]);
  const kill = async () => {
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", `/api/monitor/processes/${killing!.pid}/kill`, {}));
    if (!outcome.ok) throw new Error(outcome.error ?? t("No se pudo terminar el proceso"));
    notify(t("Proceso {pid} terminado", { pid: killing!.pid }));
    setKilling(null); await load();
  };
  const time = (ts: number, options: Intl.DateTimeFormatOptions) => new Date(ts).toLocaleString(language, options);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const status = !recorded ? failed ? t("Error al cargar procesos") : "" : recorded.state === "loading" ? t("Cargando procesos del intervalo...") : recorded.state === "error" ? t("No se pudo cargar el historial de procesos.")
    : recorded.sample ? `${t("Muestra del {time}", { time: time(num(recorded.sample.ts), { dateStyle: "medium", timeStyle: "short" }) })} · ${recordedRows.length} ${t("procesos registrados")}` : t("Sin procesos registrados en este intervalo.");
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {live ? <><Choices value={sort} onChange={setSort} options={[{ value: "cpu", label: "CPU" }, { value: "mem", label: "RAM" }]} /><IconAction icon="refresh" label={t("Actualizar")} onPress={() => void load()} /></> : null}
      <Choices value={live ? "live" : ""} onChange={goLive} options={[{ value: "live", label: t("En vivo"), icon: "activity" }]} />
    </View>
    <View style={{ gap: 4 }}><Text style={{ ...muted, fontWeight: "600" }}>{t("Historial")}</Text>
      <Select accessibilityLabel={t("Historial")} value={recorded?.interval ? keyOf(recorded.interval) : ""} onChange={value => { const interval = intervals.find(item => keyOf(item) === value); if (interval) void openInterval(interval); else goLive(); }}
        options={[{ value: "", label: t("Selecciona un intervalo") }, ...intervals.map(item => ({ value: keyOf(item), label: `${item.period === "previous" ? `${t("anterior")} · ` : ""}${time(item.fromTs, { dateStyle: "short", timeStyle: "short" })} — ${time(item.toTs, { hour: "2-digit", minute: "2-digit" })}` }))]} /></View>
    {status ? <Text accessibilityLiveRegion="polite" style={{ ...muted, ...(failed && live || recorded?.state === "error" ? { color: tokens.danger } : {}) }}>{status}</Text> : null}
    {recorded ? <Text style={muted}>{t("El historial muestra los procesos más activos guardados en cada muestra. Los registros antiguos pueden contener menos procesos.")}</Text> : null}
    <ServerDataTable<ProcRow> settingsId="processes" title={t("procesos")} columns={columns} rows={live ? rows : recordedRows} rowKey={row => String(row.pid)} rowName={row => row.name} filters={filters} rowActions={actions as ServerRowAction[]}
      loading={live ? loading : recorded.state === "loading"} onRowAction={(id, row) => { if (id === "kill") setKilling(row); }} />
    {killing ? <FormDrawer visible title={t("Terminar proceso")} language={language} onClose={() => setKilling(null)} footer={<DialogFooter danger onCancel={() => setKilling(null)} cancelLabel={t("Cancelar")} submitLabel={t("Terminar")} onSubmit={kill} />}>
      <InfoBox tone="warn"><View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("¿Terminar este proceso?")}</Text><Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{t("Se enviará SIGTERM. Si el servicio reinicia solo, volverá a aparecer.")}</Text></View></InfoBox>
      <Text style={muted}>{t("Proceso")}</Text><Text selectable style={{ color: tokens.textPrimary, fontSize: 13, fontFamily: "monospace" }}>{killing.name}</Text>
      <Text style={muted}>PID {killing.pid}</Text>
    </FormDrawer> : null}
  </View>;
}
