import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap, type GatewayGuardCode } from "../../../api/serverApi";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { getMessages } from "../../../i18n";
import { sessionClaims } from "../../../lib/session-claims";
import { useDataAppActive } from "../../../lib/use-live-module-data";
import { NativeModuleContext, useNativeModuleVisible } from "../../main/native-module-visibility";
import { useWorkspaceModuleTab } from "../../main/use-workspace-module-tab";
import { useModuleKit } from "../module-kit";
import { HistoryPane } from "./HistoryPane";
import { MonitorAlertsSettings } from "./MonitorAlertsSettings";
import { DiagnosticsSettings, HistorySettings, ViewSettings, readHistory } from "./MonitorSettings";
import { OverviewPane } from "./OverviewPane";
import { ProcessesPane, type ProcessTarget } from "./ProcessesPane";
import { ServicesPane } from "./ServicesPane";
import { WatchdogCard, WatchdogSettings, useWatchdog } from "./Watchdog";
import { DEFAULT_PREFS, RANGE_MS, appendSample, healthOf, optimizeQuestion, processQuestion, readPrefs, type Folder, type History, type Interval, type LiveSample, type MonitorPrefs, type ProcRow, type Snapshot } from "./monitor-types";

const GUARDS = ["NO_CREDENTIALS", "FINGERPRINT_PENDING", "PANEL_UNAVAILABLE", "DIRECT_AUTH_REQUIRED"], POLL = 5000;
type Tab = "overview" | "history" | "processes" | "services";

/** Monitor: live overview, stored history, processes and services with the automatic restart. */
export function MonitorScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const { t, language, notify, overlays } = useModuleKit();
  const module = useContext(NativeModuleContext), active = useDataAppActive(), visible = useNativeModuleVisible() && active;
  const session = useMemo(() => sessionClaims(panelId), [panelId]);
  const [tab, setTab] = useWorkspaceModuleTab<Tab>("overview");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null), [samples, setSamples] = useState<LiveSample[]>([]), [failed, setFailed] = useState(false), [guardCode, setGuardCode] = useState<GatewayGuardCode | null>(null);
  const [prefs, setPrefs] = useState<MonitorPrefs>(DEFAULT_PREFS), [ready, setReady] = useState(false);
  const [windows, setWindows] = useState<{ current: History; previous: History | null } | null>(null), [historyState, setHistoryState] = useState({ loading: false, error: "" });
  const [target, setTarget] = useState<ProcessTarget | null>(null), [processesAt, setProcessesAt] = useState<number | null>(null), [refreshing, setRefreshing] = useState(false);
  const watchdog = useWatchdog(panelId, token, session.admin);

  const prefsKey = `lxp:monitor:prefs:v1:${panelId}:${session.username}`;
  useEffect(() => { let current = true; void AsyncStorage.getItem(prefsKey).then(raw => { if (current) setPrefs(readPrefs(JSON.parse(raw ?? "{}"))); }).catch(() => {}).finally(() => { if (current) setReady(true); }); return () => { current = false; }; }, [prefsKey]);
  const changePrefs = useCallback((patch: Partial<MonitorPrefs>) => setPrefs(previous => { const next = { ...previous, ...patch }; void AsyncStorage.setItem(prefsKey, JSON.stringify(next)).catch(() => {}); return next; }), [prefsKey]);

  const poll = useCallback(async () => {
    const response = await callServerApi(panelId, token, "GET", "/api/monitor/snapshot").catch(() => null);
    if (response?.code && GUARDS.includes(response.code)) { setGuardCode(response.code as GatewayGuardCode); return; }
    setGuardCode(null); setFailed(!response?.ok);
    const data = response?.ok ? unwrap<Snapshot>(response) : null;
    if (data) { setSnapshot(data); setSamples(previous => appendSample(previous, data)); }
  }, [panelId, token]);
  useEffect(() => { if (!visible) return; void poll(); const timer = setInterval(() => void poll(), POLL); return () => clearInterval(timer); }, [poll, visible]);

  const request = useRef(0), { range, compare } = prefs;
  const loadHistory = useCallback(async () => {
    const id = ++request.current, to = Date.now(), from = to - RANGE_MS[range];
    setHistoryState({ loading: true, error: "" });
    try {
      const [current, previous] = await Promise.all([readHistory(panelId, token, from, to), compare ? readHistory(panelId, token, from - RANGE_MS[range], from) : null]);
      if (id === request.current) { setWindows({ current, previous }); setHistoryState({ loading: false, error: "" }); }
    } catch (cause) { if (id === request.current) setHistoryState({ loading: false, error: (cause as Error).message || "error" }); }
  }, [panelId, token, range, compare]);
  // The interval selector of Processes needs the same window.
  const needsHistory = visible && ready && (tab === "history" || tab === "processes");
  useEffect(() => { if (needsHistory) void loadHistory(); }, [needsHistory, loadHistory]);
  useEffect(() => { if (!needsHistory || tab !== "history" || !prefs.historyRefreshSeconds) return; const timer = setInterval(() => void loadHistory(), prefs.historyRefreshSeconds * 1000); return () => clearInterval(timer); }, [needsHistory, tab, loadHistory, prefs.historyRefreshSeconds]);
  const onRefresh = async () => { setRefreshing(true); await Promise.all([poll(), needsHistory ? loadHistory() : null, tab === "services" ? watchdog.load() : null]); setRefreshing(false); };

  const canAsk = !!module?.canAsk && !!module.openModule;
  const question = async (prompt: string, missing: string) => {
    const response = await callServerApi(panelId, token, "GET", "/api/ai/config").catch(() => null);
    type Config = { enabled?: boolean; providers?: Record<string, { active?: boolean }> };
    const data = response?.ok ? unwrap<{ config?: Config } & Config>(response) : null, config = data?.config ?? data;
    module!.openModule!("assistant");
    if (config && (config.enabled === false || !Object.values(config.providers ?? {}).some(provider => provider?.active))) { notify(missing, true); return; }
    await askAssistant(panelId, token, prompt).catch(cause => notify(cause instanceof Error ? cause.message : String(cause), true));
  };
  const optimize = canAsk ? (resource: "cpu" | "ram" | "disk", folders: Folder[]) => void question(optimizeQuestion(resource, snapshot, folders), t("Configura un proveedor de IA para usar la optimización")) : undefined;
  const explainRef = useRef<(row: ProcRow) => void>(() => {});
  explainRef.current = row => void question(processQuestion(row, processesAt), t("Configura un proveedor de IA para consultar procesos"));
  const explain = useCallback((row: ProcRow) => explainRef.current(row), []);
  const openProcesses = (at?: Interval | Snapshot) => { if (at) setTarget(previous => ({ id: (previous?.id ?? 0) + 1, at })); setTab("processes"); };

  const health = healthOf(snapshot), previous = compare ? windows?.previous ?? null : null, messages = getMessages(language).serverMonitor;
  const props = { panelId, token };
  return <>
    <ServerModuleScreen title={messages.pageTitle} subtitle={messages.subtitle} onBack={onBack}
      tabs={[{ key: "overview", label: t("Monitor del Sistema") }, { key: "history", label: t("Historial") }, { key: "processes", label: t("Procesos") }, { key: "services", label: t("Estado de servicios") }]} activeTab={tab} onTabChange={key => setTab(key as Tab)}
      settingsPages={[
        { key: "view", label: t("Vista"), icon: <Ti name="adjustments-horizontal" />, content: <ViewSettings prefs={prefs} onPrefs={changePrefs} /> },
        { key: "history", label: t("Historial"), icon: <Ti name="chart-line" />, content: <HistorySettings {...props} prefs={prefs} onPrefs={changePrefs} /> },
        { key: "alerts", label: t("Alertas"), icon: <Ti name="bell" />, content: <MonitorAlertsSettings {...props} /> },
        { key: "watchdog", label: t("Reinicio"), icon: <Ti name="refresh-alert" />, content: <WatchdogSettings {...props} watchdog={watchdog} /> },
        { key: "diagnostics", label: t("Diagnóstico"), icon: <Ti name="activity-heartbeat" />, content: <DiagnosticsSettings {...props} snapshotAt={snapshot?.ts ?? null} processesAt={processesAt} /> },
      ]}
      guardCode={guardCode} onRetry={onRefresh} refreshing={refreshing} onRefresh={onRefresh}>
      <ModuleTabPanel active={tab === "overview"}>
        {snapshot ? <View style={{ alignItems: "flex-end" }}><StatusBadge label={health === "crit" ? t("Estado crítico") : health === "warn" ? t("Recursos al límite") : t("Servidor saludable")} tone={health === "crit" ? "danger" : health === "warn" ? "warning" : "success"} /></View> : null}
        <OverviewPane {...props} snapshot={snapshot} samples={samples} failed={failed} onOptimize={optimize} onProcesses={() => openProcesses()} />
      </ModuleTabPanel>
      <ModuleTabPanel active={tab === "history"}><HistoryPane prefs={prefs} onPrefs={changePrefs} current={windows?.current ?? null} previous={previous} loading={historyState.loading} error={historyState.error} onRetry={() => void loadHistory()} snapshot={snapshot} onProcesses={openProcesses} /></ModuleTabPanel>
      <ModuleTabPanel active={tab === "processes"}><ProcessesPane {...props} session={session} refreshSeconds={prefs.processesRefreshSeconds} current={windows?.current ?? null} previous={previous} target={target} onRead={setProcessesAt} onExplain={canAsk ? explain : undefined} notify={notify} /></ModuleTabPanel>
      <ModuleTabPanel active={tab === "services"}><ServicesPane {...props} admin={session.admin} /><WatchdogCard watchdog={watchdog} /></ModuleTabPanel>
    </ServerModuleScreen>
    {watchdog.overlays}{overlays}
  </>;
}
