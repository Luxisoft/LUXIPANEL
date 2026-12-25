import { DrawerScroll } from "../../ui/DrawerScroll";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { CheckList, useModuleText } from "../../../screens/server/module-kit";
import { getDirectSessionRevision } from "../../../api/serverApi";
import { ServerUserError } from "../../../api/serverUserApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { NativeProfileUpdate } from "../../assistant-settings/agent-profiles/GlobalProfiles";
import { profileCopy } from "../../assistant-settings/agent-profiles/copy";
import { AgentAvatar } from "../../assistant-settings/agents/AgentAvatar";
import { agentsEvents } from "../../assistant-settings/agents/agents-events";
import { agentsStrings } from "../../assistant-settings/agents/agents-i18n";
import type { AgentAssignmentPayload, AgentResolvedModule, AgentRole, AssistantAgent, AssistantProject } from "../../assistant-settings/types";
import { Checkbox, DialogFooter, Field } from "../../server/Form";
import { Button } from "../../ui/Button";
import { FormDrawer } from "../../ui/FormDrawer";
import { Input } from "../../ui/Input";
import { moduleSection } from "../../ui/ModuleUi";
import { PanelText as Text } from "../../ui/PanelText";
import { Select } from "../../ui/Select";
import { useConfirmation } from "../../ui/useConfirmation";
import { assignedInProject, filterProjectAgents } from "./project-agents";
import { projectApi } from "./project-api";

/** Agents of the project, and the others of the server that can join it. */
export function ProjectAgents({ panelId, token, projectId, projects, roles, modules, notice, onLaunch, onEdit, onCreate, onTeams }: {
  panelId: string; token: string; projectId: string; projects: AssistantProject[]; roles: AgentRole[]; modules: AgentResolvedModule[]; notice?: React.ReactNode;
  onLaunch?: (agent: AssistantAgent) => void; onEdit: (agent: AssistantAgent) => void; onCreate: () => void; onTeams: () => void;
}) {
  const { t, tokens, language } = useModuleText();
  const copy = profileCopy(language);
  const { askConfirmation, confirmation } = useConfirmation(language);
  const [api] = useState(() => projectApi(panelId));
  const [agents, setAgents] = useState<AssistantAgent[] | null>(null), [error, setError] = useState(""), [saved, setSaved] = useState(""), [pending, setPending] = useState(false);
  const [query, setQuery] = useState(""), [source, setSource] = useState<"project" | "others">("project"), [role, setRole] = useState(""), [editor, setEditor] = useState<AssistantAgent | null>(null);
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    const id = ++sequence.current;
    try { const rows = await api.agents(projectId); if (id === sequence.current) { setAgents(rows); setError(""); } }
    catch { if (id === sequence.current) setError(t("No se pudo cargar o actualizar el catálogo.")); }
  }, [api, projectId, t]);
  useEffect(() => { void reload(); return () => { ++sequence.current; }; }, [reload]);
  useEffect(() => agentsEvents.subscribe(() => void reload()), [reload]);

  const reason = (cause: unknown) => {
    const code = cause instanceof ServerUserError ? cause.code : "";
    if (code === "ASSISTANT_ASSIGNMENT_BUSY") return t("Hay trabajo o aprobaciones pendientes. Finalízalos antes de cambiar la asignación.");
    return localizeServerError(cause, language);
  };
  /** The server's current answer decides, not the row that was on screen. */
  const mutate = async (agent: AssistantAgent, action: "add" | "remove" | "configure", data: AgentAssignmentPayload = {}) => {
    if (pending) return;
    const session = getDirectSessionRevision(panelId);
    setPending(true); setSaved("");
    try {
      const fresh = (await api.agents(projectId)).find(item => item.id === agent.id);
      const allowed = fresh?.context?.projectId === projectId && fresh.capabilities?.[action === "remove" ? "canRemoveAssignment" : action === "add" ? "canAssign" : "canUpdateAssignment"];
      if (!allowed) throw new Error(t("No tienes permiso para realizar esta acción."));
      if (session !== getDirectSessionRevision(panelId)) throw new Error(t("Cambió el servidor o la sesión. Vuelve a cargar el catálogo."));
      if (action === "remove") await api.unassign(agent.id, projectId); else await api.assign(agent.id, projectId, data);
      setEditor(null); setSaved(t("Cambios guardados."));
      agentsEvents.emit();
    } catch (cause) { throw new Error(reason(cause)); }
    finally { setPending(false); }
  };
  const run = (agent: AssistantAgent, action: "add") => void mutate(agent, action).catch((cause: Error) => setError(cause.message));
  const remove = (agent: AssistantAgent) => askConfirmation(t("Retirar del proyecto"), t("¿Retirar a {name} de este proyecto? Se conservan su perfil y su historial.", { name: agent.name }), [
    { text: t("Cancelar"), style: "cancel" }, { text: t("Retirar del proyecto"), style: "destructive", onPress: () => mutate(agent, "remove") },
  ]);

  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const roleName = (agent: AssistantAgent) => roles.find(item => item.id === (agent.context?.effectiveConfig?.roleId ?? agent.roleId))?.name;
  const visible = filterProjectAgents(agents ?? [], { query, role, assigned: source === "project" }, projectId);
  const card = (agent: AssistantAgent) => {
    const assigned = assignedInProject(agent, projectId), context = agent.context?.projectId === projectId ? agent.context : null, can = agent.capabilities ?? {};
    const origin = context?.effectiveAssignment?.inheritedFrom;
    const state = context?.membership === "inherited" ? "Heredado" : assigned ? "Asignado" : context?.membership === "removed" ? "Retirado" : "Sin asignar";
    return <View key={agent.id} style={moduleSection(tokens, 10)}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <AgentAvatar config={agent.avatarConfig} size={44} seed={agent.id} color={agent.color} tokens={tokens} />
        <View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{agent.name}</Text><Text style={muted}>{agent.specialty || roleName(agent) || ""}</Text></View>
        <Text style={{ ...muted, fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: tokens.bgInput }}>{t(state)}</Text>
      </View>
      {agent.description ? <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{agent.description}</Text> : null}
      {agent.technologies?.length ? <Text style={muted}>{agent.technologies.join(" · ")}</Text> : null}
      {origin ? <Text style={muted}>{t("Heredado de {project}. La retirada se gestiona en el proyecto de origen.", { project: projects.find(item => item.id === origin)?.title ?? origin })}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {onLaunch && assigned && can.canExecute ? <Button size="sm" label={t("Iniciar chat")} onPress={() => onLaunch(agent)} /> : null}
        {context && !assigned && can.canAssign ? <Button size="sm" label={t("Incorporar al proyecto")} disabled={pending} onPress={() => run(agent, "add")} /> : null}
        {assigned && (can.canUpdateAssignment || can.canAssign) ? <Button size="sm" variant="secondary" label={t("Configurar asignación")} disabled={pending} onPress={() => setEditor(agent)} /> : null}
        {can.canRemoveAssignment ? <Button size="sm" variant="secondary" label={t("Retirar del proyecto")} disabled={pending} onPress={() => remove(agent)} /> : null}
        {can.canEditProfile ? <Button size="sm" variant="secondary" label={t("Editar")} disabled={pending} onPress={() => onEdit(agent)} /> : <Text style={{ ...muted, alignSelf: "center" }}>{t("Solo lectura")}</Text>}
      </View>
      {context?.effectiveAssignment?.sourceProfile ? <NativeProfileUpdate panelId={panelId} token={token} agentId={agent.id} projectId={projectId} locale={language} tokens={tokens} onUpdated={() => agentsEvents.emit()} /> : null}
    </View>;
  };
  return <DrawerScroll contentContainerStyle={{ padding: 14, paddingBottom: 96, gap: 12 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
    {confirmation}
    <Input draft={false} value={query} onChangeText={setQuery} placeholder={t("Buscar por nombre, descripción, especialidad o tecnología")} accessibilityLabel={t("Buscar por nombre, descripción, especialidad o tecnología")} />
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Select style={{ flex: 1 }} accessibilityLabel={t("Mostrar agentes")} value={source} options={[{ value: "project", label: t("Agentes del proyecto") }, { value: "others", label: t("Otros agentes privados") }]} onChange={value => { setSource(value as "project" | "others"); setSaved(""); }} />
      <Select style={{ flex: 1 }} accessibilityLabel={t("Todos los roles")} value={role} options={[{ value: "", label: t("Todos los roles") }, ...roles.map(item => ({ value: item.id, label: item.name }))]} onChange={setRole} />
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" label={copy.createPrivate} onPress={onCreate} />
      <Button size="sm" variant="secondary" label={t("Equipos, roles y plantillas")} onPress={onTeams} />
    </View>
    {notice}
    {saved ? <Text style={{ color: tokens.success, fontSize: 12 }}>{saved}</Text> : null}
    {error ? <View style={{ gap: 8, alignItems: "flex-start" }}><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => void reload()} /></View> : null}
    {!agents ? error ? null : <ActivityIndicator color={tokens.brand} /> : visible.length ? visible.map(card) : <Text style={{ ...muted, textAlign: "center", padding: 24 }}>{t(agents.length ? "No hay perfiles que coincidan con los filtros." : "Todavía no hay perfiles de agentes.")}</Text>}
    {editor && agents ? <AssignmentEditor agent={editor} agents={agents} projects={projects} roles={roles} modules={modules} projectId={projectId} pending={pending} onClose={() => { if (!pending) setEditor(null); }}
      onSave={data => mutate(editor, editor.capabilities?.canUpdateAssignment ? "configure" : "add", data)} /> : null}
  </DrawerScroll>;
}

/** What this project changes in the agent; the rest keeps the values of its profile. */
function AssignmentEditor({ agent, agents, projects, roles, modules, projectId, pending, onClose, onSave }: {
  agent: AssistantAgent; agents: AssistantAgent[]; projects: AssistantProject[]; roles: AgentRole[]; modules: AgentResolvedModule[]; projectId: string; pending: boolean; onClose: () => void; onSave: (data: AgentAssignmentPayload) => Promise<void>;
}) {
  const { t, tokens, language } = useModuleText();
  const e = agentsStrings(language).editor;
  const [patch, setPatch] = useState<AgentAssignmentPayload>({});
  const set = (next: AgentAssignmentPayload) => setPatch(value => ({ ...value, ...next }));
  const direct = agent.context?.directAssignment, values: AgentAssignmentPayload = { ...direct, ...patch };
  const peers = agents.filter(item => item.id !== agent.id && assignedInProject(item, projectId));
  const byId = new Map(projects.map(item => [item.id, item])), ancestors: AssistantProject[] = [];
  for (let node = byId.get(projectId); node && !ancestors.includes(node); node = node.parentId ? byId.get(node.parentId) : undefined) ancestors.push(node);
  const leader = ancestors.at(-1)?.leaderAgentId;
  const parent = values.parentAgentId !== undefined ? values.parentAgentId : direct?.source === "legacy" ? agent.parentAgentId : leader === agent.id ? null : leader;
  const subtree = new Set([projectId]);
  for (let size = 0; size !== subtree.size;) { size = subtree.size; for (const item of projects) if (item.parentId && subtree.has(item.parentId)) subtree.add(item.id); }
  const servers = [...new Map(ancestors.flatMap(item => item.servers ?? []).map(server => [server.id, server])).values()];
  const lists: { key: "connections" | "allowedTools" | "serverIds" | "graphProjectIds"; label: string; options: { value: string; label: string }[] }[] = [
    { key: "connections", label: e.connectionsLabel, options: peers.map(item => ({ value: item.id, label: item.name })) },
    { key: "allowedTools", label: e.tabTools, options: modules.flatMap(module => module.tools.map(tool => ({ value: tool.name, label: tool.title || tool.name }))) },
    { key: "serverIds", label: t("Servidores asociados"), options: servers.map(server => ({ value: server.id, label: server.name })) },
    { key: "graphProjectIds", label: t("Índices de código"), options: projects.filter(item => subtree.has(item.id) && item.graphIndex?.status === "ready").map(item => ({ value: item.id, label: item.title })) },
  ];
  const inherit = t("Heredar del perfil"), none = t("Ninguno");
  return <FormDrawer visible onClose={onClose} title={`${t("Configurar asignación")} · ${agent.name}`} language={language}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar cambios")} submitting={pending} disabled={!Object.keys(patch).length}
      onSubmit={() => onSave({ ...patch, ...(patch.projectPaths ? { projectPaths: patch.projectPaths.map(path => path.trim()).filter(Boolean) } : {}) })} />}>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Esta configuración solo se aplica al proyecto seleccionado.")}</Text>
    {agent.context?.membership === "inherited" ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Al guardar, esta configuración sustituye la heredada en este proyecto.")}</Text> : null}
    <Field label={t("Cargo en el proyecto")}><Input value={values.jobTitle ?? ""} maxLength={200} onChangeText={jobTitle => set({ jobTitle })} /></Field>
    <Field label={t("Instrucciones del proyecto")}><Input value={values.instructions ?? ""} maxLength={20000} multiline onChangeText={instructions => set({ instructions })} style={{ minHeight: 100, textAlignVertical: "top" }} /></Field>
    <Field label={t("Rol")}><Select value={values.roleId ?? ""} options={[{ value: "", label: inherit }, ...roles.filter(item => item.relation !== "shared" || item.id === values.roleId).map(item => ({ value: item.id, label: item.name }))]} onChange={roleId => set({ roleId: roleId || null })} /></Field>
    <Field label={t("Agente superior")}><Select value={parent ?? ""} options={[{ value: "", label: none }, ...peers.map(item => ({ value: item.id, label: item.name }))]} onChange={parentAgentId => set({ parentAgentId: parentAgentId || null })} /></Field>
    {lists.map(({ key, label, options }) => <View key={key} style={moduleSection(tokens, 10)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      <Checkbox label={inherit} value={values[key] == null} onChange={on => set({ [key]: on ? null : [] })} />
      {values[key] != null ? <CheckList label={label} options={options} value={values[key] ?? []} onChange={next => set({ [key]: next })} empty={none} initiallyOpen /> : null}
    </View>)}
    <View style={moduleSection(tokens, 10)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{e.tabResources}</Text>
      <Checkbox label={inherit} value={values.projectPaths == null} onChange={on => set({ projectPaths: on ? null : [] })} />
      {values.projectPaths != null ? <Input accessibilityLabel={e.tabResources} multiline autoCapitalize="none" value={values.projectPaths.join("\n")} onChangeText={text => set({ projectPaths: text.split("\n") })} style={{ minHeight: 80, textAlignVertical: "top" }} /> : null}
    </View>
    <Field label={e.supervisorLabel}><Select value={values.canSpawnChats == null ? "" : String(values.canSpawnChats)} options={[{ value: "", label: inherit }, { value: "false", label: none }, { value: "true", label: e.supervisorLabel }]} onChange={value => set({ canSpawnChats: value ? value === "true" : null })} /></Field>
  </FormDrawer>;
}
