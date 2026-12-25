import React, { useContext, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { CheckList, EmptyState, IconAction, Pager, useModuleKit, usePages } from "../module-kit";
import { AgentDrawer, type AgentDraft } from "./AgentDrawer";
import { CronCard, ListViewToggle, useListView } from "./cron-list";
import { LogsDialog } from "./cron-dialogs";
import { DEFAULT_MODEL, NO_AGENT_FILTERS, NO_BULK, PROVIDER_LABELS, PROVIDER_MODELS, PROVIDER_OPTIONS, agentPaths, agentRunning, bulkPatch, filterAgents, tagNamesFor, uniqueSorted, type AgentFilters, type AgentPresets, type BulkDraft, type CronAiJob, type CronProject } from "./cron-types";

const same = (value: string) => ({ value, label: value });
const RUN_REFRESH = 1500;

export function AgentsPane({ panelId, token, agents, loading, presets, projects, reload }: {
  panelId: string; token: string; agents: CronAiJob[]; loading: boolean; presets: AgentPresets; projects: CronProject[]; reload: () => Promise<void>;
}) {
  const { t, tokens, language, notify, ask, overlays } = useModuleKit();
  const module = useContext(NativeModuleContext);
  const [filters, setFilters] = useState(NO_AGENT_FILTERS), [selected, setSelected] = useState<string[]>([]), [bulk, setBulk] = useState<BulkDraft>(NO_BULK), [busy, setBusy] = useState("");
  const [draft, setDraft] = useState<AgentDraft | null>(null), [logs, setLogs] = useState<CronAiJob | null>(null);
  const [view, setView] = useListView("agents");
  const rows = useMemo(() => filterAgents(agents, filters), [agents, filters]);
  const pages = usePages(rows);
  useEffect(() => { setSelected(previous => { const next = previous.filter(id => agents.some(agent => agent.id === id)); return next.length === previous.length ? previous : next; }); }, [agents]);
  const filter = (change: Partial<AgentFilters>) => { setFilters({ ...filters, ...change }); pages.setPage(1); };
  const path = (agent: CronAiJob, action = "") => `/api/cron/ai-jobs/${encodeURIComponent(agent.id)}${action}`;
  const act = async (agent: CronAiJob, action: "toggle" | "run") => {
    if (busy) return;
    setBusy(agent.id);
    let started: boolean | undefined;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, "POST", path(agent, `/${action}`)); started = unwrap<{ started?: boolean }>(response)?.started; return response; });
    setBusy("");
    if (!outcome.ok) notify(outcome.error ?? (action === "run" ? t("Error al ejecutar") : t("Error")), true);
    else notify(action === "toggle" ? t("Agente actualizado") : started === false ? t("Ya está en ejecución") : t("Ejecución iniciada"), action === "run" && started === false);
    if (action === "run") setTimeout(() => void reload(), RUN_REFRESH); else await reload();
  };
  const remove = (agent: CronAiJob) => ask({ title: t("Eliminar agente"), message: t("¿Eliminar el agente \"{name}\"?", { name: agent.name || agent.id }), confirm: t("Eliminar"), run: async () => {
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "DELETE", path(agent)));
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error al eliminar"));
    notify(t("Agente eliminado")); await reload();
  } });
  const apply = async (patch: Record<string, unknown>) => {
    if (busy) return;
    if (!Object.keys(patch).length) { notify(t("Selecciona qué cambiar"), true); return; }
    setBusy("bulk");
    let updated = selected.length;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, "POST", "/api/cron/ai-jobs/bulk", { ids: selected, patch }); updated = unwrap<{ updated?: number }>(response)?.updated ?? updated; return response; });
    setBusy("");
    notify(outcome.ok ? t("Actualizados {n} agentes", { n: updated }) : outcome.error ?? t("Error al aplicar cambios"), !outcome.ok);
    if (outcome.ok) { setBulk(NO_BULK); await reload(); }
  };
  const removeAll = () => ask({ title: t("Eliminar agentes"), message: t("¿Eliminar {n} agente(s) seleccionado(s)?", { n: selected.length }), confirm: t("Eliminar"), run: async () => {
    try {
      for (const agent of agents.filter(item => selected.includes(item.id))) { const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "DELETE", path(agent))); if (!outcome.ok) throw new Error(outcome.error ?? t("Error al eliminar")); }
    } finally { await reload(); }
    setSelected([]); notify(t("Agentes eliminados"));
  } });
  const categories = uniqueSorted([...presets.categories, ...agents.map(agent => agent.category)]);
  const paths = uniqueSorted([...projects.map(project => project.path), ...agents.flatMap(agentPaths)]);
  const all = { value: "", label: t("Todos") };
  const select = (label: string, key: keyof AgentFilters, options: { value: string; label: string }[], change?: Partial<AgentFilters>) => <View key={key} style={{ width: "48%", gap: 4 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    <Select accessibilityLabel={label} value={filters[key]} options={options} onChange={value => filter({ [key]: value, ...change })} />
  </View>;
  const meta = (icon: TiName, text: string) => <View key={icon} style={{ flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" }}><Ti name={icon} size={13} color={tokens.textMuted} /><Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12, flexShrink: 1 }}>{text}</Text></View>;
  const status = (agent: CronAiJob) => agentRunning(agent) ? [t("● en ejecución"), tokens.warning] : agent.lastStatus === "ok" ? [t("● último OK"), tokens.success] : agent.lastStatus === "error" ? [t("● último error"), tokens.danger] : [t("● sin ejecutar"), tokens.textMuted];
  const date = (value?: string | null) => value ? new Date(value).toLocaleString(language, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
  const filtered = Object.entries(filters).some(([key, value]) => value !== NO_AGENT_FILTERS[key as keyof AgentFilters]);
  const half = { width: "48%" } as const;
  return <View style={{ gap: 12 }}>
    <Button label={t("Nuevo agente")} icon={<Ti name="plus" size={16} color="#fff" />} onPress={() => setDraft({ mode: "create" })} style={{ alignSelf: "flex-end" }} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
      {select(t("Categoría"), "category", [all, ...categories.map(same)], { tag: "" })}
      {select(t("Etiqueta"), "tag", [all, ...tagNamesFor(filters.category, presets, agents).map(same)])}
      {select(t("Proyecto"), "project", [all, ...paths.map(same)])}
      {select(t("Ejecución"), "mode", [all, { value: "single", label: t("Único agente") }, { value: "multi", label: t("Multi-agente") }])}
      {select(t("Programación"), "schedule", [all, { value: "scheduled", label: t("Con programación") }, { value: "unscheduled", label: t("Sin programación") }])}
      {select(t("Encadenado"), "chain", [all, { value: "chained", label: t("Con encadenado") }, { value: "not-chained", label: t("Sin encadenado") }])}
      {select(t("Estado"), "status", [all, { value: "enabled", label: t("Activo") }, { value: "paused", label: t("Pausado") }, { value: "running", label: t("En ejecución") }, { value: "ok", label: t("Último OK") }, { value: "error", label: t("Último error") }, { value: "never", label: t("Sin ejecutar") }])}
      {select(t("Ordenar"), "sort", [{ value: "created", label: t("Fecha de creación") }, { value: "name", label: t("Título (A-Z)") }, { value: "lastrun", label: t("Última ejecución") }])}
    </View>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ flex: 1 }}><Input draft={false} value={filters.text} onChangeText={text => filter({ text })} placeholder={t("Filtrar jobs y agentes")} accessibilityLabel={t("Buscar")} autoCapitalize="none" autoCorrect={false} /></View>
      <IconAction icon="filter-off" label={t("Limpiar filtros")} disabled={!filtered} onPress={() => filter(NO_AGENT_FILTERS)} />
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Checkbox label={t("Seleccionar todo")} value={rows.length > 0 && rows.every(agent => selected.includes(agent.id))} onChange={on => setSelected(on ? rows.map(agent => agent.id) : [])} />
      <ListViewToggle view={view} onChange={setView} />
    </View>
    {selected.length ? <View testID="cron-agents-bulk" style={{ ...moduleSection(tokens, 10) }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{selected.length} {t("seleccionados")}</Text><IconAction icon="x" label={t("Cancelar")} onPress={() => { setSelected([]); setBulk(NO_BULK); }} /></View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>
        <Select style={half} accessibilityLabel={t("Categoría…")} value={bulk.category} onChange={category => setBulk({ ...bulk, category, tags: [] })} options={[{ value: "", label: t("Categoría…") }, ...categories.map(same)]} />
        <Select style={half} accessibilityLabel={t("Ejecución…")} value={bulk.mode} onChange={mode => setBulk({ ...bulk, mode })} options={[{ value: "", label: t("Ejecución…") }, { value: "single", label: t("Único agente") }, { value: "multi", label: t("Multi-agente") }]} />
        <Select style={half} accessibilityLabel={t("Proveedor…")} value={bulk.provider} onChange={provider => setBulk({ ...bulk, provider, model: "" })} options={[{ value: "", label: t("Proveedor…") }, ...PROVIDER_OPTIONS]} />
        <Select style={half} accessibilityLabel={t("Modelo…")} value={bulk.model} onChange={model => setBulk({ ...bulk, model })} options={[{ value: "", label: t("Modelo…") }, ...(bulk.provider ? [{ value: DEFAULT_MODEL, label: t("Modelo por defecto") }, ...(PROVIDER_MODELS[bulk.provider] ?? []).map(same)] : [])]} />
      </View>
      <CheckList label={t("Etiquetas…")} value={bulk.tags} onChange={tags => setBulk({ ...bulk, tags })} options={tagNamesFor(bulk.category, presets, agents).map(same)} />
      <CheckList label={t("Proyectos…")} value={[...(bulk.clearProjects ? [""] : []), ...bulk.projects]} options={[{ value: "", label: t("(Quitar todos)") }, ...paths.map(same)]}
        onChange={values => setBulk({ ...bulk, clearProjects: values.includes(""), projects: values.filter(Boolean) })} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" disabled={!!busy} label={t("Aplicar cambios")} onPress={() => void apply(bulkPatch(bulk))} />
        <Button size="sm" variant="secondary" disabled={!!busy} label={t("Activar")} onPress={() => void apply({ enabled: true })} />
        <Button size="sm" variant="secondary" disabled={!!busy} label={t("Pausar")} onPress={() => void apply({ enabled: false })} />
        <Button size="sm" variant="danger" disabled={!!busy} label={t("Eliminar")} onPress={removeAll} />
      </View>
    </View> : null}
    {!rows.length ? loading && !agents.length ? <EmptyState icon="robot" text={t("Cargando agentes...")} /> : <EmptyState icon={agents.length ? "filter-off" : "robot"} text={agents.length ? t("Sin coincidencias con los filtros") : t("Sin jobs configurados")} /> : null}
    {pages.slice.map(agent => {
      const project = agentPaths(agent), next = agents.find(item => item.id === agent.nextJobId)?.name, [label, color] = status(agent), active = agent.enabled !== false;
      return <CronCard key={agent.id} name={agent.name || agent.id} active={active} compact={view === "list"} selected={selected.includes(agent.id)}
        onSelect={on => setSelected(previous => on ? [...previous, agent.id] : previous.filter(id => id !== agent.id))}
        schedule={<StatusBadge label={agent.schedule || t("sin programación")} tone={agent.schedule ? "info" : "neutral"} />}
        detail={<><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{PROVIDER_LABELS[agent.providerId ?? ""] ?? agent.providerId}{agent.model ? ` · ${agent.model}` : ""}</Text>{agent.agentMode === "multi" ? meta("sitemap", t("multi-agente")) : null}</>}
        contentLabel={t("Instrucciones")} content={agent.prompt?.trim() || t("Sin instrucciones adicionales")}
        metadata={<>
          {project.length ? meta("folder-code", `${project[0]}${project.length > 1 ? ` +${project.length - 1}` : ""}`) : null}
          {agent.category ? meta("category", agent.category) : null}
          {agent.tags?.length ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{agent.tags.map(tag => `#${tag}`).join(" ")}</Text> : null}
          {next ? meta("arrow-ramp-right", next) : null}
          <Text style={{ color, fontSize: 12 }}>{label}</Text><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{date(agent.lastRunAt)}</Text>
        </>}
        actions={<>
          <IconAction icon="player-play" label={t("Ejecutar ahora")} disabled={!!busy} onPress={() => void act(agent, "run")} />
          <IconAction icon="file-text" label={t("Registros")} onPress={() => setLogs(agent)} />
          <IconAction icon={active ? "player-pause" : "player-play"} label={active ? t("Pausar") : t("Activar")} disabled={!!busy} onPress={() => void act(agent, "toggle")} />
          <IconAction icon="copy" label={t("Clonar")} onPress={() => setDraft({ mode: "clone", row: agent })} />
          <IconAction icon="pencil" label={t("Editar")} onPress={() => setDraft({ mode: "edit", row: agent })} />
          <IconAction icon="trash" label={t("Eliminar")} danger disabled={!!busy} onPress={() => remove(agent)} />
        </>} />;
    })}
    <Pager {...pages} />
    <View style={{ gap: 6, paddingVertical: 8 }}>
      <StatusBadge label={t("Se ejecuta en el servidor del panel")} />
      <Text style={{ color: tokens.textMuted, fontSize: 12, lineHeight: 17 }}>{t("Los agentes se ejecutan con los permisos configurados en el asistente del panel.")}</Text>
      {module?.openModule ? <Pressable accessibilityRole="link" onPress={() => module.openModule!("assistant")}><Text style={{ color: tokens.brand, fontSize: 12, fontWeight: "600" }}>{t("Permisos del asistente")}</Text></Pressable> : null}
    </View>
    {draft ? <AgentDrawer panelId={panelId} token={token} draft={draft} agents={agents} presets={presets} projects={projects} onClose={() => setDraft(null)} onSaved={created => { setDraft(null); notify(created ? t("Job creado") : t("Job guardado")); void reload(); }} /> : null}
    {logs ? <LogsDialog panelId={panelId} token={token} kind="agent" targetId={logs.id} name={logs.name || logs.id} onClose={() => setLogs(null)} /> : null}
    {overlays}
  </View>;
}
