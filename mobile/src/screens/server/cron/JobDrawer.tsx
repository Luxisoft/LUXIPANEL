import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap, type GatewayResponse } from "../../../api/serverApi";
import { FolderPicker } from "../../../components/server/FolderPicker";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { ScheduleBuilder } from "../../../components/server/ScheduleBuilder";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { useModuleText } from "../module-kit";
import { jobActive, jobName, userQuery, type CronJob } from "./cron-types";

export type JobDraft = { mode: "create" | "edit" | "clone"; row?: CronJob };
const folderOf = (command: string) => /^\/\S+/.exec(command.trim())?.[0].replace(/\/[^/]*$/, "") || "/";

/** Saves a job. The state is not part of the body: it is switched afterwards, as the web does.
 * The job already exists by then, so a failed switch is returned instead of thrown: retrying would duplicate it. */
export async function saveJob(panelId: string, token: string, user: string, id: string | null, wasActive: boolean, values: { schedule: string; command: string; comment: string; enabled: boolean }, failure: string): Promise<string | undefined> {
  let saved: GatewayResponse | undefined;
  const body = { schedule: values.schedule, command: values.command, comment: values.comment, ...(user ? { user } : {}) };
  const outcome = await runServerMutation(panelId, token, async () => saved = await callServerApi(panelId, token, id ? "PUT" : "POST", id ? `/api/cron/jobs/${encodeURIComponent(id)}` : "/api/cron/jobs", body));
  if (!outcome.ok) throw new Error(outcome.error ?? failure);
  const target = (saved && unwrap<{ id?: string }>(saved)?.id) || id;
  if (target && values.enabled !== wasActive) {
    const toggled = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", `/api/cron/jobs/${encodeURIComponent(target)}/toggle${userQuery(user)}`));
    if (!toggled.ok) return toggled.error ?? failure;
  }
}

export function JobDrawer({ panelId, token, user, draft, onClose, onSaved }: { panelId: string; token: string; user: string; draft: JobDraft; onClose: () => void; onSaved: (created: boolean, warning?: string) => void }) {
  const { t, tokens, language } = useModuleText();
  const { mode, row } = draft, editing = mode === "edit";
  const [comment, setComment] = useState(mode === "clone" && row ? `${jobName(row)} ${t("(copia)")}` : row?.comment ?? "");
  const [schedule, setSchedule] = useState(row?.schedule ?? "");
  const [command, setCommand] = useState(row?.command ?? "");
  const [enabled, setEnabled] = useState(row ? jobActive(row) : true);
  const [browsing, setBrowsing] = useState(false);
  const submit = async () => {
    if (!schedule.trim()) throw new Error(t("Define un horario válido."));
    // A new crontab line is always created active.
    const warning = await saveJob(panelId, token, user, editing ? row!.id : null, editing ? jobActive(row!) : true, { schedule: schedule.trim(), command: command.trim(), comment: comment.trim(), enabled }, t("Error al guardar"));
    onSaved(!editing, warning);
  };
  return <>
    <FormDrawer visible onClose={onClose} language={language} title={editing ? t("Editar tarea") : t("Nueva tarea cron")}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={editing ? t("Guardar") : t("Crear tarea")} disabled={!command.trim()} />}>
      {user ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Se ejecutará como")}: {user}</Text> : null}
      <Field label={t("Nombre")}><Input value={comment} onChangeText={text => setComment(text.replace(/[\n%]/g, ""))} maxLength={200} placeholder={t("Backup diario")} accessibilityLabel={t("Nombre")} /></Field>
      <Field label={t("Expresión cron")}><ScheduleBuilder panelId={panelId} token={token} value={schedule} onChange={setSchedule} /></Field>
      <Field label={t("Comando")} hint={t("Escribe el comando que ejecutará esa cuenta Linux; usa rutas absolutas para evitar errores.")}>
        <View style={{ gap: 8 }}>
          <Input value={command} onChangeText={setCommand} maxLength={1000} placeholder="/opt/luxipanel/scripts/backup-now.sh" autoCapitalize="none" autoCorrect={false} accessibilityLabel={t("Comando")} />
          <Button label={t("Explorar")} size="sm" variant="secondary" icon={<Ti name="folder-open" size={16} color={tokens.textSecondary} />} onPress={() => setBrowsing(true)} style={{ alignSelf: "flex-start" }} />
        </View>
      </Field>
      <Checkbox value={enabled} onChange={setEnabled} label={t("Job activo")} />
    </FormDrawer>
    <FolderPicker visible={browsing} files orFolder title={t("Seleccionar archivo")} panelId={panelId} token={token} initialPath={folderOf(command)}
      onClose={() => setBrowsing(false)} onPick={(path, folder) => setCommand(folder ? `${path.replace(/\/$/, "")}/` : path)} />
  </>;
}
