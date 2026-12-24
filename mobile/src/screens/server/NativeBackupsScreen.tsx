// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { callServerApi, unwrap, withFreshGateway } from "../../api/serverApi";
import { InfoBox } from "../../components/server/Form";
import { ModuleDeps } from "../../components/server/ModuleDeps";
import { ModuleGrid, ModuleTabPanel } from "../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { TableSettingsContent } from "../../components/server/TableSettingsContent";
import { useServerActions } from "../../components/server/use-server-actions";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useTheme } from "../../hooks/useTheme";
import { nativeText as t } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { getThemeTokens } from "../../theme/colors";
import { NativeModuleContext } from "../main/native-module-visibility";
import { useWorkspaceModuleTab } from "../main/use-workspace-module-tab";
import { lastSuccess, localCopies, type Backup, type BackupList, type Schedule, type Storage } from "./backups/backup-logic";
import { BackupDrawer, ScheduleDrawer } from "./backups/BackupDrawers";
import { HistoryTable, ScheduleList } from "./backups/BackupLists";
import { CloudSettings, StorageDrawer } from "./backups/CloudSettings";
import { LocalSettings, type BackupConfig } from "./backups/LocalSettings";

const icon = (name: TiName) => <Ti name={name} size={16} />;
const listOf = <Row,>(value: Row[] | null) => Array.isArray(value) ? value : [];
const POLL_MS = 3000, POLL_LIMIT_MS = 35 * 60_000;

/** Copies of the server: state, schedules, history and destinations, as the web module. */
export function NativeBackupsScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const context = useContext(NativeModuleContext), actions = useServerActions(panelId, token);
  const [tab, setTab] = useWorkspaceModuleTab<string>("overview");
  const get = <T,>(path: string) => callServerApi<T>(panelId, token, "GET", path);
  const history = useServerResource<BackupList>(async () => {
    const response = await get<{ data?: Backup[] | { items?: Backup[] }; meta?: BackupList["meta"] }>("/api/backups");
    const data = response.data?.data;
    // Keeps the totals that travel beside the rows.
    return response.ok ? { ...response, data: { data: { items: Array.isArray(data) ? data : data?.items ?? [], meta: response.data?.meta ?? {} } } } : response;
  }, [panelId, token]);
  const schedules = useServerResource<Schedule[]>(() => get("/api/backups/schedules"), [panelId, token]);
  const storages = useServerResource<Storage[]>(() => get("/api/backups/storages"), [panelId, token]);
  const config = useServerResource<BackupConfig>(() => get("/api/backups/config"), [panelId, token]);
  const [backupOpen, setBackupOpen] = useState(false), [scheduleEdit, setScheduleEdit] = useState<Partial<Schedule> | null>(null), [storageEdit, setStorageEdit] = useState<Partial<Storage> | null>(null);
  const [hiddenStorage, setHiddenStorage] = useState<string[]>([]);
  const [job, setJob] = useState<{ id: string; panelId: string; until: number } | null>(null);
  const reload = () => Promise.all([history.reload(), schedules.reload(), storages.reload(), config.reload()]);

  const { notify } = actions, reloadHistory = useRef(history.reload);
  reloadHistory.current = history.reload;
  useEffect(() => {
    if (!job || job.panelId !== panelId) return;
    let live = true, asking = false;
    const finish = (message: string, failed: boolean) => { setJob(null); notify(message, failed); void reloadHistory.current(); };
    const timer = setInterval(() => {
      if (asking) return;
      if (Date.now() > job.until) { finish(t("El backup sigue en proceso…"), false); return; }
      asking = true;
      void withFreshGateway(() => get<unknown>(`/api/backups/${encodeURIComponent(job.id)}`)).then(response => {
        const backup = unwrap<Backup>(response);
        if (!live || !backup || backup.status !== "completed" && backup.status !== "failed") return;
        if (backup.status === "completed") finish(t("Backup completado"), false);
        else finish(backup.error ? t("Error: {error}", { error: backup.error }) : t("Error al crear backup"), true);
      }).finally(() => { asking = false; });
    }, POLL_MS);
    return () => { live = false; clearInterval(timer); };
  }, [job, panelId, token]);

  const last = history.data ? lastSuccess(history.data) : "";
  const figures = [
    [t("Última copia correcta"), !history.data ? "…" : last ? new Date(last).toLocaleString(loadSessionState().language) : t("Sin copias todavía")],
    [t("Copias locales"), history.data ? String(localCopies(history.data)) : "…"],
    [t("Programaciones activas"), schedules.data ? String(listOf(schedules.data).filter(schedule => schedule.enabled).length) : "…"],
  ];
  const backupNow = { label: t("Backup ahora"), icon: icon("cloud-upload"), onPress: () => setBackupOpen(true) };
  const openCredentials = context?.openModule && ((provider: string) => { setStorageEdit(null); context.openModule?.("settings", `credentials:${provider}`); });

  return <ServerModuleScreen title={t("Copias de seguridad")} onBack={onBack} activeTab={tab} onTabChange={setTab}
    tabs={[{ key: "overview", label: t("Estado de las copias") }, { key: "schedules", label: t("Programaciones") }, { key: "history", label: t("Historial de backups") }]}
    titleAction={backupNow} action={tab === "schedules" ? { label: t("Nueva"), icon: icon("plus"), onPress: () => setScheduleEdit({}), showLabel: true } : undefined}
    error={tab === "schedules" ? schedules.error : history.error} guardCode={history.guardCode} onRetry={() => void reload()} refreshing={!!history.data && history.loading} onRefresh={() => void reload()}
    settingsPages={[
      { key: "local", label: t("Local"), icon: icon("folder"), content: <LocalSettings config={config.data} error={config.error} actions={actions} onSaved={config.reload} /> },
      { key: "cloud", label: t("Nube"), icon: icon("cloud"), content: <CloudSettings storages={storages.data ? listOf(storages.data) : null} error={storages.error} hidden={hiddenStorage} actions={actions} onEdit={setStorageEdit} onChanged={storages.reload} /> },
      { key: "table:storages", label: t("Destinos en la nube"), icon: icon("table"), content: <TableSettingsContent pageSizes={[]} pageSize={0} onPageSize={() => undefined} actions={[{ id: "edit", label: t("Editar") }, { id: "delete", label: t("Eliminar") }]} hidden={hiddenStorage} onHidden={setHiddenStorage} /> },
    ]}>
    <ModuleDeps panelId={panelId} token={token} module="backup" onInstalled={reload} />
    {job?.panelId === panelId ? <InfoBox><View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><ActivityIndicator color={tokens.brand} /><Text style={{ flex: 1, color: tokens.textSecondary, fontSize: 13 }}>{t("Creando copia… Esto puede tardar varios minutos.")}</Text></View></InfoBox> : null}
    <ModuleTabPanel active={tab === "overview"}><ModuleGrid>{figures.map(([label, value]) => <View key={label} style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 10, padding: 12, gap: 4 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "700" }}>{value}</Text>
    </View>)}</ModuleGrid></ModuleTabPanel>
    <ModuleTabPanel active={tab === "schedules"}><ScheduleList schedules={schedules.data ? listOf(schedules.data) : null} actions={actions} onEdit={setScheduleEdit} onChanged={schedules.reload} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "history"}><HistoryTable list={history.data} loading={history.loading && !history.data} actions={actions} onChanged={history.reload} /></ModuleTabPanel>
    <BackupDrawer visible={backupOpen} onClose={() => setBackupOpen(false)} actions={actions} storages={listOf(storages.data)} onStarted={id => { setJob({ id: String(id), panelId, until: Date.now() + POLL_LIMIT_MS }); return history.reload(); }} />
    <ScheduleDrawer edit={scheduleEdit} onClose={() => setScheduleEdit(null)} actions={actions} storages={listOf(storages.data)} defaultRetain={config.data?.defaultRetainCount ?? 7} onSaved={schedules.reload} />
    <StorageDrawer edit={storageEdit} onClose={() => setStorageEdit(null)} actions={actions} onSaved={storages.reload} onCredentials={openCredentials} />
    {actions.node}
  </ServerModuleScreen>;
}
