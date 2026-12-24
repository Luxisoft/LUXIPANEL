import React, { useContext, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { runServerMutation } from "../../../hooks/useServerApi";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { EmptyState, IconAction, Pager, useModuleKit, usePages, type Translate } from "../module-kit";
import { CronCard, ListViewToggle, useListView } from "./cron-list";
import { jobActive, jobName, matchesJob, userQuery, type CronJob } from "./cron-types";
import { JobDrawer, type JobDraft } from "./JobDrawer";
import { LogsDialog } from "./cron-dialogs";

export const jobQuestion = (job: CronJob, t: Translate) => t("Analiza esta tarea cron del servidor conectado y explícame qué hace, cuándo se ejecuta, sus próximos runs si están disponibles y cualquier riesgo o mejora recomendable.\n\nNombre: {name}\nSchedule: {schedule}\nComando: {command}\nEstado: {status}\nPróximos runs: {nextRuns}", {
  name: jobName(job), schedule: job.schedule ?? "—", command: job.command ?? "—", status: jobActive(job) ? t("Activo") : t("Pausado"), nextRuns: job.nextRuns?.join(", ") || t("No disponible"),
});

export function JobsPane({ panelId, token, jobs, loading, users, user, onUser, reload }: {
  panelId: string; token: string; jobs: CronJob[]; loading: boolean; users: string[]; user: string; onUser: (user: string) => void; reload: () => Promise<void>;
}) {
  const { t, tokens, notify, ask, overlays } = useModuleKit();
  const module = useContext(NativeModuleContext);
  const [query, setQuery] = useState(""), [selected, setSelected] = useState<string[]>([]), [busy, setBusy] = useState("");
  const [draft, setDraft] = useState<JobDraft | null>(null), [logs, setLogs] = useState<CronJob | null>(null);
  const [view, setView] = useListView("jobs");
  const rows = useMemo(() => jobs.filter(job => matchesJob(job, query)), [jobs, query]);
  const pages = usePages(rows);
  // Never keep a hidden row marked: it would be changed or deleted without being seen.
  useEffect(() => { setSelected(previous => { const next = previous.filter(id => jobs.some(job => job.id === id)); return next.length === previous.length ? previous : next; }); }, [jobs]);
  useEffect(() => { setSelected([]); pages.setPage(1); }, [user]);
  const request = (job: CronJob, method: "POST" | "DELETE") => runServerMutation(panelId, token, () => callServerApi(panelId, token, method, `/api/cron/jobs/${encodeURIComponent(job.id)}${method === "POST" ? "/toggle" : ""}${userQuery(user)}`));
  const toggle = async (job: CronJob) => {
    if (busy) return;
    setBusy(job.id);
    const outcome = await request(job, "POST");
    setBusy("");
    notify(outcome.ok ? t("Tarea actualizada") : outcome.error ?? t("Error"), !outcome.ok);
    await reload();
  };
  const remove = (job: CronJob) => ask({ title: t("Eliminar tarea"), message: t("¿Eliminar la tarea \"{name}\"?", { name: jobName(job) }), confirm: t("Eliminar"), run: async () => {
    const outcome = await request(job, "DELETE");
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error al eliminar"));
    notify(t("Tarea eliminada")); await reload();
  } });
  const marked = jobs.filter(job => selected.includes(job.id));
  const setState = async (enabled: boolean) => {
    if (busy) return;
    setBusy("bulk");
    let failure: string | undefined;
    for (const job of marked) if (jobActive(job) !== enabled) {
      const outcome = await request(job, "POST");
      if (!outcome.ok) { failure = outcome.error ?? t("Error"); break; }
    }
    setBusy("");
    notify(failure ?? t("Tareas actualizadas"), !!failure);
    await reload();
  };
  const removeAll = () => ask({ title: t("Eliminar tareas"), message: t("¿Eliminar {n} tarea(s) seleccionada(s)?", { n: marked.length }), confirm: t("Eliminar"), run: async () => {
    try {
      for (const job of marked) { const outcome = await request(job, "DELETE"); if (!outcome.ok) throw new Error(outcome.error ?? t("Error al eliminar")); }
    } finally { await reload(); }
    setSelected([]); notify(t("Tareas eliminadas"));
  } });
  const send = (job: CronJob) => { module?.openModule?.("assistant"); void askAssistant(panelId, token, jobQuestion(job, t)).catch(cause => notify(cause instanceof Error ? cause.message : t("Error"), true)); };
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      {users.length ? <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{t("Usuario Linux")}</Text>
        <Select accessibilityLabel={t("Usuario Linux")} value={user} onChange={onUser} options={users.map(value => ({ value, label: value }))} />
      </View> : <View style={{ flex: 1 }} />}
      <Button label={t("Nueva tarea")} icon={<Ti name="plus" size={16} color="#fff" />} onPress={() => setDraft({ mode: "create" })} />
    </View>
    <Input value={query} draft={false} onChangeText={text => { setQuery(text); pages.setPage(1); }} placeholder={t("Filtrar jobs y agentes")} accessibilityLabel={t("Buscar")} autoCapitalize="none" autoCorrect={false} />
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Checkbox label={t("Seleccionar todo")} value={rows.length > 0 && rows.every(job => selected.includes(job.id))} onChange={on => setSelected(on ? rows.map(job => job.id) : [])} />
      <ListViewToggle view={view} onChange={setView} />
    </View>
    {marked.length ? <View testID="cron-bulk" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{marked.length} {t("seleccionados")}</Text>
      <Button size="sm" variant="secondary" disabled={!!busy} label={t("Activar")} onPress={() => void setState(true)} />
      <Button size="sm" variant="secondary" disabled={!!busy} label={t("Pausar")} onPress={() => void setState(false)} />
      <Button size="sm" variant="danger" disabled={!!busy} label={t("Eliminar")} onPress={removeAll} />
      <IconAction icon="x" label={t("Limpiar filtros")} onPress={() => setSelected([])} />
    </View> : null}
    {!rows.length ? loading && !jobs.length ? <EmptyState icon="clock" text={t("Cargando…")} /> : <EmptyState icon={jobs.length ? "filter-off" : "clock-off"} text={jobs.length ? t("Sin coincidencias con el filtro") : t("Sin tareas configuradas")} /> : null}
    {pages.slice.map(job => <CronCard key={job.id} name={jobName(job)} active={jobActive(job)} compact={view === "list"} selected={selected.includes(job.id)}
      onSelect={on => setSelected(previous => on ? [...previous, job.id] : previous.filter(id => id !== job.id))}
      badges={<>{job.user || user ? <StatusBadge label={job.user || user} /> : null}{job.managed ? <StatusBadge label="LUXIPANEL" tone="info" /> : null}</>}
      schedule={<StatusBadge label={job.schedule || "—"} tone="info" />} detail={<Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12, flexShrink: 1 }}>{job.id}</Text>}
      contentLabel={t("Comando")} content={job.command || "—"} mono
      actions={<>
        {job.managed ? <IconAction icon="file-text" label={t("Registros")} onPress={() => setLogs(job)} /> : null}
        {module?.canAsk && module.openModule ? <IconAction icon="sparkles" label={t("Enviar al Asistente")} onPress={() => send(job)} /> : null}
        <IconAction icon={jobActive(job) ? "player-pause" : "player-play"} label={jobActive(job) ? t("Pausar") : t("Activar")} disabled={!!busy} onPress={() => void toggle(job)} />
        <IconAction icon="copy" label={t("Clonar")} onPress={() => setDraft({ mode: "clone", row: job })} />
        <IconAction icon="pencil" label={t("Editar")} onPress={() => setDraft({ mode: "edit", row: job })} />
        <IconAction icon="trash" label={t("Eliminar")} danger disabled={!!busy} onPress={() => remove(job)} />
      </>} />)}
    <Pager {...pages} />
    {draft ? <JobDrawer panelId={panelId} token={token} user={user} draft={draft} onClose={() => setDraft(null)} onSaved={(created, warning) => { setDraft(null); notify(warning ?? (created ? t("Tarea creada") : t("Tarea guardada")), !!warning); void reload(); }} /> : null}
    {logs ? <LogsDialog panelId={panelId} token={token} kind="job" targetId={logs.id} name={jobName(logs)} user={user} onClose={() => setLogs(null)} /> : null}
    {overlays}
  </View>;
}
