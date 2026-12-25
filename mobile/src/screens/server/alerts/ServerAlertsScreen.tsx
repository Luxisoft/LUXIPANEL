// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { serverAlertsApi, unwrap } from "../../../api/serverApi";
import { bulkDelete, bulkState } from "../../../components/server/bulk-presets";
import { ConfirmDialog } from "../../../components/server/Form";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { isPanelAdmin } from "../../../lib/panel-role";
import { loadSessionState } from "../../../lib/session-state";
import { useWorkspaceModuleTab } from "../../main/use-workspace-module-tab";
import { errorOf, listOf, useGet, useNotice, useTokens } from "../service-bits";
import { RuleDialog, ScheduledDialog } from "./alert-dialogs";
import { HistorySection, PreferenceChecks, SendSection, SummarySection } from "./alert-sections";
import { alertRowActions, isEnabled, ruleColumns, scheduledColumns } from "./alert-tables";
import { PREF_KEYS, type History, type Prefs, type Rule, type Scheduled } from "./alert-types";

type Target = { kind: "scheduled"; row: Scheduled } | { kind: "rules"; row: Rule };

/** Server notifications: summary, immediate send, schedules, metric rules and delivery history. */
export function ServerAlertsScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const admin = isPanelAdmin(panelId);
  const { notify, notice } = useNotice();
  const [tab, setTab] = useWorkspaceModuleTab<string>("prefs");
  const prefs = useGet<Prefs>(panelId, token, "/api/server-alerts/me/preferences");
  const channels = useGet<{ devices: { web: number; mobile: number } }>(panelId, token, "/api/server-alerts/channels");
  const scheduled = useGet<Scheduled[]>(panelId, token, "/api/server-alerts/scheduled");
  const rules = useGet<Rule[]>(panelId, token, "/api/server-alerts/rules");
  const history = useGet<History>(panelId, token, "/api/server-alerts/history?page=1");
  // Only what the person changed: a refresh never overwrites it.
  const [draft, setDraft] = useState<Prefs>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");
  const [editing, setEditing] = useState<{ kind: Target["kind"]; row?: Scheduled | Rule } | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);
  const all = [prefs, channels, scheduled, rules, history];
  const reload = async () => { await Promise.all(all.map(resource => resource.reload())); };
  const values: Prefs = { ...prefs.data, ...draft };

  const savePrefs = async () => {
    setSaving(true);
    const body = Object.fromEntries(PREF_KEYS.map(key => [key, values[key] !== false]));
    const result = await runServerMutation(panelId, token, () => serverAlertsApi.setPrefs(panelId, token, body));
    setSaving(false);
    if (!result.ok) { notify(result.error ?? nativeText("No se pudo completar la operación."), true); return; }
    prefs.setData({ ...prefs.data, ...body });
    setDraft({});
    notify(nativeText("Preferencias guardadas"));
  };
  const test = async () => {
    setTesting(true);
    const response = await serverAlertsApi.sendTest(panelId, token);
    setTesting(false);
    const sent = unwrap<{ panel?: number; sent?: { web?: number; expo?: number }; errors?: string[] }>(response);
    if (!response.ok || !sent) { notify(response.error ?? nativeText("No se pudo completar la operación."), true); return; }
    setTestResult(`${nativeText("Panel")}: ${sent.panel ?? 0} · Web: ${sent.sent?.web ?? 0} · App: ${sent.sent?.expo ?? 0}${sent.errors?.length ? ` · ${sent.errors.join("; ")}` : ""}`);
    void history.reload();
  };

  const update = (kind: Target["kind"], id: string, body: unknown) => runServerMutation(panelId, token, () => kind === "rules" ? serverAlertsApi.updateRule(panelId, token, id, body) : serverAlertsApi.updateScheduled(panelId, token, id, body));
  const remove = (kind: Target["kind"], id: string) => runServerMutation(panelId, token, () => kind === "rules" ? serverAlertsApi.deleteRule(panelId, token, id) : serverAlertsApi.deleteScheduled(panelId, token, id));
  const reloadOf = (kind: Target["kind"]) => kind === "rules" ? rules.reload() : scheduled.reload();
  const run = async (action: string, target: Target) => {
    if (action === "edit") setEditing(target);
    else if (action === "delete") setDeleting(target);
    else {
      const result = await update(target.kind, target.row.id, { enabled: !isEnabled(target.row) });
      if (result.ok) void reloadOf(target.kind); else notify(result.error ?? nativeText("No se pudo completar la operación."), true);
    }
  };
  const actions = useMemo(() => admin ? alertRowActions() : [], [admin, language]);
  const scheduledCols = useMemo(() => scheduledColumns(language), [language]);
  const ruleCols = useMemo(() => ruleColumns(language), [language]);
  const bulk = <Row extends { id: string; enabled?: boolean }>(kind: Target["kind"]) => admin ? [...bulkState<Row>(isEnabled, (row, enabled) => update(kind, row.id, { enabled })), bulkDelete<Row>(row => remove(kind, row.id))] : [];

  const heading = (title: string, hint: string) => <View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{nativeText(title)}</Text><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText(hint)}</Text></View>;
  const change = (key: string, on: boolean) => setDraft(old => ({ ...old, [key]: on }));
  const save = <Button label={nativeText("Guardar preferencias")} icon={<Ti name="device-floppy" />} loading={saving} onPress={() => void savePrefs()} />;
  const devices = channels.data?.devices;
  const settingsPages = [
    { key: "prefs", label: nativeText("Mis avisos"), content: <View style={{ gap: 14 }}>
      {heading("Mis avisos", "Tus elecciones se guardan para este servidor.")}
      <PreferenceChecks values={values} onChange={change} items={[["enabled", "Recibir avisos de este servidor"]]} />
      <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{nativeText("Tipos de aviso")}</Text>
      <PreferenceChecks values={values} onChange={change} items={[["manual", "Avisos enviados por administradores"], ["scheduled", "Avisos programados"], ["rules", "Alertas por métricas"]]} />
      {save}
    </View> },
    { key: "channels", label: nativeText("Canales y dispositivos"), content: <View style={{ gap: 14 }}>
      {heading("Canales y dispositivos", "El navegador requiere permiso; la app debe conectarse a este panel para registrar el teléfono.")}
      {devices ? <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{`Web: ${devices.web} · App: ${devices.mobile}`}</Text> : null}
      <PreferenceChecks values={values} onChange={change} items={[["web", "Notificaciones del navegador"], ["mobile", "Notificaciones de la app móvil"]]} />
      <Button variant="secondary" label={nativeText("Enviar prueba")} icon={<Ti name="send" />} loading={testing} onPress={() => void test()} />
      {save}
      {testResult ? <Text accessibilityRole="alert" style={{ color: tokens.textSecondary, fontSize: 12 }}>{testResult}</Text> : null}
    </View> },
  ];
  const create = tab === "scheduled" ? "Nueva programada" : tab === "rules" ? "Nueva regla" : "";
  const dialog = { panelId, token, onClose: () => setEditing(null), onSaved: () => {
    const { kind, row } = editing!;
    setEditing(null);
    notify(nativeText(row ? "Cambios guardados" : kind === "rules" ? "Regla creada" : "Notificación programada creada"));
    void reloadOf(kind);
  } };
  return <>
    <ServerModuleScreen title={nativeText("Notificaciones")} onBack={onBack} settingsPages={settingsPages} activeTab={tab} onTabChange={setTab}
      tabs={[
        { key: "prefs", label: nativeText("Resumen") }, { key: "send", label: nativeText("Enviar ahora") },
        { key: "scheduled", label: nativeText("Programadas"), count: scheduled.data?.length }, { key: "rules", label: nativeText("Reglas"), count: rules.data?.length },
        { key: "history", label: nativeText("Historial") },
      ]}
      action={admin && create ? { label: nativeText(create), icon: <Ti name="plus" />, onPress: () => setEditing({ kind: tab as Target["kind"] }) } : null}
      error={all.find(resource => resource.error)?.error} guardCode={all.find(resource => resource.guardCode)?.guardCode}
      onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={all.some(resource => resource.loading)}>
      <ModuleTabPanel active={tab === "prefs"}><SummarySection enabled={prefs.data ? prefs.data.enabled !== false : undefined} devices={devices} last={history.data?.data[0]?.createdAt} /></ModuleTabPanel>
      <ModuleTabPanel active={tab === "send"}><SendSection panelId={panelId} token={token} admin={admin} notify={notify} onSent={() => void history.reload()} /></ModuleTabPanel>
      <ModuleTabPanel active={tab === "scheduled"}>
        <ServerDataTable settingsId="scheduled" title={nativeText("Notificaciones programadas")} columns={scheduledCols} rows={listOf(scheduled.data)} rowKey={row => row.id} rowName={row => row.title} loading={scheduled.loading}
          rowActions={actions} onRowAction={(id, row) => void run(id, { kind: "scheduled", row })} bulkActions={bulk<Scheduled>("scheduled")} onBulkDone={scheduled.reload} />
      </ModuleTabPanel>
      <ModuleTabPanel active={tab === "rules"}>
        <ServerDataTable settingsId="rules" title={nativeText("Reglas por métrica")} columns={ruleCols} rows={listOf(rules.data)} rowKey={row => row.id} rowName={row => row.name} loading={rules.loading}
          rowActions={actions} onRowAction={(id, row) => void run(id, { kind: "rules", row })} bulkActions={bulk<Rule>("rules")} onBulkDone={rules.reload} />
      </ModuleTabPanel>
      <ModuleTabPanel active={tab === "history"}><HistorySection panelId={panelId} token={token} history={history} notify={notify} /></ModuleTabPanel>
      {editing?.kind === "rules" ? <RuleDialog {...dialog} row={editing.row as Rule | undefined} /> : editing ? <ScheduledDialog {...dialog} row={editing.row as Scheduled | undefined} /> : null}
      <ConfirmDialog visible={!!deleting} title={nativeText(deleting?.kind === "rules" ? "Eliminar regla" : "Eliminar notificación")}
        message={deleting?.kind === "rules" ? nativeText("¿Eliminar la regla {name}?", { name: deleting.row.name }) : nativeText("¿Eliminar la notificación {name}?", { name: deleting?.row.title ?? "" })}
        confirmLabel={nativeText("Eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          const { kind, row } = deleting!;
          const result = await remove(kind, row.id);
          if (!result.ok) throw errorOf(result.error);
          setDeleting(null);
          notify(nativeText(kind === "rules" ? "Regla eliminada" : "Notificación eliminada"));
          void reloadOf(kind);
        }} />
    </ServerModuleScreen>
    {notice}
  </>;
}
