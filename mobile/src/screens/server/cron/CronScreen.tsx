import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap, type GatewayGuardCode } from "../../../api/serverApi";
import { InfoBox } from "../../../components/server/Form";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { getMessages } from "../../../i18n";
import { sessionClaims } from "../../../lib/session-claims";
import { useLiveModuleData } from "../../../lib/use-live-module-data";
import { useWorkspaceModuleTab } from "../../main/use-workspace-module-tab";
import { Section, useModuleKit } from "../module-kit";
import { AgentsPane } from "./AgentsPane";
import { CronPresetsPages, useCronPresets } from "./CronPresets";
import { JobsPane } from "./JobsPane";
import { SudoPasswordModal } from "./cron-dialogs";
import { GUARDS, userQuery, type CronAiJob, type CronJob, type CronProject, type CronStatus, type DaemonAction, type DaemonEnvelope } from "./cron-types";

/** Cron: crontab jobs of each Linux account and scheduled AI agents. */
export function CronScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const { t, tokens, language, notify, ask, overlays } = useModuleKit();
  const daemon = getMessages(language).serverCron.daemon;
  const admin = sessionClaims(panelId).admin;
  const [tab, setTab] = useWorkspaceModuleTab<string>("jobs");
  const [jobs, setJobs] = useState<CronJob[]>([]), [agents, setAgents] = useState<CronAiJob[]>([]), [status, setStatus] = useState<CronStatus | null>(null);
  const [users, setUsers] = useState<string[]>([]), [user, setUser] = useState(admin ? "root" : ""), [projects, setProjects] = useState<CronProject[]>([]);
  const [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false), [guardCode, setGuardCode] = useState<GatewayGuardCode | null>(null), [error, setError] = useState<string | null>(null);
  const [daemonBusy, setDaemonBusy] = useState<DaemonAction | null>(null), [sudo, setSudo] = useState<DaemonAction | null>(null), [sudoError, setSudoError] = useState<string | null>(null);
  const presets = useCronPresets(panelId, token);
  const wanted = useRef(user);
  wanted.current = user;

  const load = useCallback(async () => {
    const [service, list, scheduled] = await Promise.all(["/api/cron/status", `/api/cron/jobs${userQuery(user)}`, "/api/cron/ai-jobs"].map(path => callServerApi(panelId, token, "GET", path)));
    if (wanted.current !== user) return;
    if (list.code && GUARDS.includes(list.code)) { setGuardCode(list.code as GatewayGuardCode); return; }
    setGuardCode(null);
    setError(list.ok ? null : list.error ?? t("Error al cargar"));
    if (service.ok) setStatus(unwrap<CronStatus>(service) ?? null);
    if (list.ok) setJobs(unwrap<CronJob[]>(list) ?? []);
    if (scheduled.ok) setAgents(unwrap<CronAiJob[]>(scheduled) ?? []);
  }, [panelId, token, user, t]);
  useLiveModuleData(panelId, ["cron/jobs"], load);
  useEffect(() => { setLoading(true); void load().finally(() => setLoading(false)); }, [load]);
  useEffect(() => {
    let current = true;
    if (admin) void callServerApi(panelId, token, "GET", "/api/cron/users").then(response => { const list = unwrap<{ username: string }[]>(response); if (current && response.ok && Array.isArray(list)) setUsers([...new Set(["root", ...list.map(item => item.username)])]); }).catch(() => {});
    void callServerApi(panelId, token, "GET", "/api/files/projects").then(response => { const list = unwrap<CronProject[]>(response); if (current && response.ok && Array.isArray(list)) setProjects(list); }).catch(() => {});
    return () => { current = false; };
  }, [panelId, token, admin]);
  const onRefresh = useCallback(async () => { setRefreshing(true); await Promise.all([load(), presets.reload()]); setRefreshing(false); }, [load, presets.reload]);

  // HTTP 200 with `ok:false` when sudo asks for a password, so the panel's own envelope decides.
  const runDaemon = async (action: DaemonAction, sudoPassword?: string) => {
    setDaemonBusy(action); setSudoError(null);
    const response = await callServerApi(panelId, token, "POST", action === "install" ? "/api/cron/install" : `/api/cron/service/${action}`, sudoPassword ? { sudoPassword } : {});
    setDaemonBusy(null);
    const panel = response.data as DaemonEnvelope | undefined, code = panel?.code ?? panel?.data?.code;
    if (code === "SUDO_PASSWORD_REQUIRED" || code === "SUDO_PASSWORD_INVALID") { setSudo(action); if (sudoPassword || code === "SUDO_PASSWORD_INVALID") setSudoError(daemon.sudoInvalid); return; }
    if (!response.ok || panel?.ok === false) { const detail = panel?.data?.output ?? panel?.error; notify(detail && detail.length <= 160 ? detail : daemon.actionError, true); return; }
    setSudo(null);
    notify(action === "install" ? daemon.installed : action === "enable" ? t("Servicio activado") : t("Servicio detenido"));
    await load();
  };
  const stop = () => ask({ title: t("Detener servicio"), message: t("¿Detener el servicio Cron? Las tareas dejarán de ejecutarse."), confirm: t("Detener servicio"), run: () => runDaemon("disable") });
  const installed = status?.installed !== false, active = status?.service?.active !== false;
  const button = !installed ? { action: "install" as const, label: daemon.install } : { action: "enable" as const, label: t("Activar servicio") };
  const banner = !admin || !status || (installed && active) ? null : <InfoBox tone={installed ? "warn" : "danger"}>
    <View testID="cron-service-banner" style={{ gap: 10 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{installed ? t("El servicio cron está detenido") : daemon.notInstalled}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 12, lineHeight: 17 }}>{installed ? t("Las tareas no se ejecutarán hasta activarlo.") : daemon.notInstalledDesc}</Text>
      <Button size="sm" label={button.label} loading={daemonBusy === button.action} onPress={() => void runDaemon(button.action)} style={{ alignSelf: "flex-start" }} />
    </View>
  </InfoBox>;
  const service = <Section title={t("Servicio Cron")} hint={t("Estado del planificador del sistema para todas las cuentas Linux.")}
    right={<StatusBadge label={!status ? t("Comprobando servicio…") : !installed ? t("Cron no está instalado") : active ? t("Servicio activo") : t("Servicio detenido")} tone={!status ? "neutral" : installed && active ? "success" : "warning"} />}>
    {status?.service?.unit ? <Text style={{ color: tokens.textMuted, fontSize: 12, fontFamily: "monospace" }}>{status.service.unit}</Text> : null}
    {!admin ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Solo un administrador puede controlar el servicio.")}</Text>
      : status ? installed && active ? <Button variant="danger" label={t("Detener servicio")} loading={daemonBusy === "disable"} onPress={stop} /> : <Button label={button.label} loading={daemonBusy === button.action} onPress={() => void runDaemon(button.action)} /> : null}
  </Section>;

  const messages = getMessages(language).serverCron;
  return <>
    <ServerModuleScreen title={messages.pageTitle} subtitle={messages.subtitle} onBack={onBack}
      tabs={[{ key: "jobs", label: t("Tareas"), icon: <Ti name="clock-play" size={16} /> }, { key: "agents", label: t("Agentes IA"), icon: <Ti name="robot" size={16} /> }]} activeTab={tab} onTabChange={setTab}
      settingsPages={[{ key: "service", label: t("Servicio"), content: service }]}
      aiBar={{ section: tab === "jobs" ? t("Tareas") : t("Agentes IA"), details: () => t("(Contexto: estoy en el módulo Cron de LUXIPANEL. Tienes herramientas cron.* para CRUD completo de cron jobs IA programados (cron.ai_list/ai_add/ai_update/ai_remove/ai_run/ai_toggle, logs con cron.ai_logs/ai_read_log) y la configuración del módulo — categorías, tags por categoría y reglas predefinidas — con cron.presets_get/presets_set.)") }}
      guardCode={guardCode} error={error} onRetry={onRefresh} refreshing={refreshing} onRefresh={onRefresh}>
      {banner}
      <ModuleTabPanel active={tab === "jobs"}><JobsPane panelId={panelId} token={token} jobs={jobs} loading={loading} users={users} user={user} onUser={next => { setJobs([]); setLoading(true); setUser(next); }} reload={load} /></ModuleTabPanel>
      <ModuleTabPanel active={tab !== "jobs"}><AgentsPane panelId={panelId} token={token} agents={agents} loading={loading} presets={presets.presets} projects={projects} reload={load} /></ModuleTabPanel>
      <CronPresetsPages state={presets} />
    </ServerModuleScreen>
    {sudo ? <SudoPasswordModal busy={daemonBusy === sudo} error={sudoError} onSubmit={password => void runDaemon(sudo, password)} onClose={() => { setSudo(null); setSudoError(null); }} /> : null}
    {overlays}
  </>;
}
