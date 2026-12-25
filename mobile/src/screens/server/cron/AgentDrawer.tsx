import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { ScheduleBuilder } from "../../../components/server/ScheduleBuilder";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { runServerMutation } from "../../../hooks/useServerApi";
import { CheckList, Choices, useModuleText } from "../module-kit";
import { PROVIDER_MODELS, PROVIDER_OPTIONS, agentPaths, tagNamesFor, uniqueSorted, type AgentPresets, type CronAiJob, type CronProject, type SavedAgent } from "./cron-types";

export type AgentDraft = { mode: "create" | "edit" | "clone"; row?: CronAiJob };
export type AgentForm = {
  name: string; agentId: string; providerId: string; model: string; projectPaths: string[]; category: string; tags: string[]; agentMode: "single" | "multi"; nextJobId: string;
  prompt: string; rules: string; ruleIds: string[]; notifyOwner: boolean; requireApproval: boolean; schedule: string; enabled: boolean;
};
export function agentForm(row: CronAiJob | undefined, name = row?.name ?? ""): AgentForm {
  return {
    name, agentId: row?.agentId ?? "", providerId: row?.providerId || "claude", model: row?.model ?? "", projectPaths: row ? agentPaths(row) : [], category: row?.category ?? "", tags: row?.tags ?? [],
    agentMode: row?.agentMode === "multi" ? "multi" : "single", nextJobId: row?.nextJobId ?? "", prompt: row?.prompt ?? "", rules: row?.rules ?? "", ruleIds: row?.ruleIds ?? [],
    notifyOwner: !!row?.notifyOwner || !!row?.notifyEmails?.length, requireApproval: !!row?.requireApproval, schedule: row?.schedule ?? "", enabled: row ? row.enabled !== false : true,
  };
}
export const agentBody = (form: AgentForm) => ({ ...form, name: form.name.trim(), schedule: form.schedule.trim(), prompt: form.prompt.trim(), rules: form.rules.trim(), agentId: form.agentId || null, nextJobId: form.nextJobId || null });

export function AgentDrawer({ panelId, token, draft, agents, presets, projects, onClose, onSaved }: {
  panelId: string; token: string; draft: AgentDraft; agents: CronAiJob[]; presets: AgentPresets; projects: CronProject[]; onClose: () => void; onSaved: (created: boolean) => void;
}) {
  const { t, tokens, language } = useModuleText();
  const { row, mode } = draft, editing = mode === "edit";
  const [form, setForm] = useState(() => agentForm(row, mode === "clone" && row ? `${row.name ?? ""} ${t("(copia)")}` : undefined));
  const patch = (change: Partial<AgentForm>) => setForm(previous => ({ ...previous, ...change }));
  const [saved, setSaved] = useState<SavedAgent[]>([]);
  useEffect(() => {
    let current = true;
    void callServerApi(panelId, token, "GET", "/api/ai/agents").then(response => { const list = unwrap<{ agents?: SavedAgent[] }>(response)?.agents; if (current && response.ok && Array.isArray(list)) setSaved(list); }).catch(() => {});
    return () => { current = false; };
  }, [panelId, token]);
  const [frequency, setFrequency] = useState(form.schedule ? "daily" : "none");
  const submit = async () => {
    if (!form.schedule.trim() && frequency !== "none") throw new Error(t("Define un horario válido."));
    if (!form.name.trim() || !form.prompt.trim()) return;
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, editing ? "PUT" : "POST", editing ? `/api/cron/ai-jobs/${encodeURIComponent(row!.id)}` : "/api/cron/ai-jobs", agentBody(form)));
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error al guardar"));
    onSaved(!editing);
  };
  const models = PROVIDER_MODELS[form.providerId] ?? [];
  // A stored value stays selectable although the lists no longer offer it.
  const keep = (values: string[], stored: string[]) => [...values, ...stored.filter(value => value && !values.includes(value))];
  const option = (value: string) => ({ value, label: value });
  const paths = projects.map(project => project.path);
  return <FormDrawer visible onClose={onClose} language={language} title={editing ? t("Editar job") : t("Nuevo cron job")}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={editing ? t("Guardar") : t("Crear job")} disabled={!form.name.trim() || !form.prompt.trim()} onSubmit={submit} />}>
    <Field label={t("Nombre")}><Input value={form.name} onChangeText={name => patch({ name })} placeholder={t("Informe diario del servidor")} accessibilityLabel={t("Nombre")} /></Field>
    <Field label={t("Agente guardado (opcional)")} hint={t("Usa un agente del asistente: aplica su prompt, herramientas y proveedor/modelo. Deja vacío para configurarlo manualmente.")}>
      <Select accessibilityLabel={t("Agente guardado (opcional)")} value={form.agentId} options={[{ value: "", label: t("Sin agente (manual)") }, ...saved.map(agent => ({ value: agent.id, label: agent.name })), ...(form.agentId && !saved.some(agent => agent.id === form.agentId) ? [option(form.agentId)] : [])]}
        onChange={agentId => { const agent = saved.find(item => item.id === agentId); patch({ agentId, ...(agent?.providerId && PROVIDER_MODELS[agent.providerId] ? { providerId: agent.providerId, model: agent.model ?? "" } : {}) }); }} />
    </Field>
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label={t("Proveedor")}><Select accessibilityLabel={t("Proveedor")} value={form.providerId} onChange={providerId => patch({ providerId, model: "" })} options={PROVIDER_OPTIONS.some(item => item.value === form.providerId) ? PROVIDER_OPTIONS : [...PROVIDER_OPTIONS, option(form.providerId)]} /></Field></View>
      <View style={{ flex: 1 }}><Field label={t("Modelo")}><Select accessibilityLabel={t("Modelo")} value={form.model} onChange={model => patch({ model })} options={[{ value: "", label: t("Modelo por defecto") }, ...keep(models, [form.model]).map(option)]} /></Field></View>
    </View>
    <Field label={t("Proyecto")} hint={t("Repositorios git detectados en el servidor; la ruta del proyecto será el directorio de trabajo del agente.")}>
      <CheckList label={form.projectPaths.length ? form.projectPaths.join(", ") : t("Sin proyecto (todo el servidor)")} value={form.projectPaths} onChange={projectPaths => patch({ projectPaths })}
        options={keep(paths, form.projectPaths).map(path => { const project = projects.find(item => item.path === path); return { value: path, label: project?.name ? `${project.name}${project.branch ? ` (${project.branch})` : ""} — ${path}` : path }; })} />
    </Field>
    <Field label={t("Categoría")}><Select accessibilityLabel={t("Categoría")} value={form.category} onChange={category => patch({ category })} options={[{ value: "", label: "—" }, ...uniqueSorted([...presets.categories, form.category, ...agents.map(agent => agent.category)]).map(option)]} /></Field>
    <Field label={t("Etiquetas")} hint={t("Selección múltiple.")}><CheckList label={form.tags.length ? form.tags.map(tag => `#${tag}`).join(" ") : t("Etiquetas")} value={form.tags} onChange={tags => patch({ tags })} options={keep(tagNamesFor(form.category, presets, agents), form.tags).map(option)} /></Field>
    <Field label={t("Ejecución")} hint={t("En multi-agente, el agente divide la tarea y lanza subagentes en paralelo (si el proveedor lo soporta).")}>
      <Choices label={t("Ejecución")} value={form.agentMode} onChange={agentMode => patch({ agentMode })} options={[{ value: "single", label: t("Único agente") }, { value: "multi", label: t("Multi-agente (subagentes en paralelo)") }]} />
    </Field>
    <Field label={t("Al terminar, ejecutar")} hint={t("Al finalizar esta ejecución se dispara el agente seleccionado.")}>
      <Select accessibilityLabel={t("Al terminar, ejecutar")} value={form.nextJobId} onChange={nextJobId => patch({ nextJobId })} options={[{ value: "", label: t("No encadenar") }, ...agents.filter(agent => !editing || agent.id !== row!.id).map(agent => ({ value: agent.id, label: agent.name || agent.id }))]} />
    </Field>
    <Field label={t("Instrucciones")}><Input value={form.prompt} onChangeText={prompt => patch({ prompt })} multiline style={{ minHeight: 100 }} placeholder={t("Revisa los logs de Nginx y resume los errores de las últimas 24 horas")} accessibilityLabel={t("Instrucciones")} /></Field>
    {presets.rules.some(rule => rule.id) ? <Field label={t("Reglas predefinidas")}><CheckList label={t("Reglas predefinidas")} value={form.ruleIds} onChange={ruleIds => patch({ ruleIds })} options={presets.rules.filter(rule => rule.id).map(rule => ({ value: rule.id!, label: rule.title }))} /></Field> : null}
    <Field label={t("Reglas adicionales")} hint={t("Opcional. Restricciones que el agente debe respetar en cada ejecución.")}><Input value={form.rules} onChangeText={rules => patch({ rules })} multiline style={{ minHeight: 64 }} placeholder={t("No modifiques archivos; solo genera el informe")} accessibilityLabel={t("Reglas adicionales")} /></Field>
    <View style={{ gap: 6 }}><Checkbox value={form.notifyOwner} onChange={notifyOwner => patch({ notifyOwner })} label={t("Enviar reporte por email")} />
      <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t("Se envía al «Correo de recuperación» del usuario Linux que creó el agente. Si tu usuario no lo tiene, regístralo en el módulo Usuarios.")}</Text></View>
    <View style={{ gap: 6 }}><Checkbox value={form.requireApproval} onChange={requireApproval => patch({ requireApproval })} label={t("Requiere aprobación humana")} />
      <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t("Al terminar, el encadenado queda en espera: el email incluye un enlace para aprobar, pedir cambios (re-ejecuta con tu feedback) o denegar.")}</Text></View>
    <Field label={t("Programación")}><ScheduleBuilder panelId={panelId} token={token} value={form.schedule} onChange={schedule => patch({ schedule })} onFrequency={setFrequency} allowNone /></Field>
    <Checkbox value={form.enabled} onChange={enabled => patch({ enabled })} label={t("Agente activo")} />
  </FormDrawer>;
}
