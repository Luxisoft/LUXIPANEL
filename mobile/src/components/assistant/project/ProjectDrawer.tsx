import { useBottomInset } from "../../../hooks/useBottomInset";
import { DrawerBottomContext, DrawerScroll } from "../../ui/DrawerScroll";
import React, { useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { NativeModuleContext } from "../../../screens/main/native-module-visibility";
import { IconAction, useModuleText } from "../../../screens/server/module-kit";
import { Ti, type TiName } from "../../../features/app/Ti";
import { getMessages } from "../../../i18n";
import { localizeServerError } from "../../../lib/server-error-localization";
import { agentsStrings } from "../../assistant-settings/agents/agents-i18n";
import { skillsApi } from "../../assistant-settings/agents/agents-api";
import { AgentsModule } from "../../assistant-settings/agents/AgentsModule";
import { SkillsPicker } from "../../assistant-settings/agents/SkillsPicker";
import type { AssistantAgent, AssistantProject, AssistantProjectGraphIndex, AssistantProjectServer, AssistantSkill, StructureProviderId } from "../../assistant-settings/types";
import { CodeInput } from "../../server/CodeBlock";
import { FolderPicker } from "../../server/FolderPicker";
import { Checkbox, Field } from "../../server/Form";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { ModuleSettingsDrawer, SettingsColumns, SettingsSectionBody } from "../../ui/ModuleSettingsDrawer";
import { moduleSection } from "../../ui/ModuleUi";
import { PanelText as Text } from "../../ui/PanelText";
import { Select } from "../../ui/Select";
import { useConfirmation } from "../../ui/useConfirmation";
import { ProjectHierarchy } from "./ProjectHierarchy";
import { ProjectIconSelect } from "./ProjectIcon";
import { ProjectStructure } from "./ProjectStructure";
import { projectApi, STRUCTURE_PROVIDERS, type ContextDocument, type ProjectApi, type ProjectPatch, type SnippetOptions } from "./project-api";

type Tab = "general" | "context" | "skills" | "structure" | "agents";
/** An existing project by its id, or a new one, inside `parentId` when given. */
export type ProjectTarget = { id: string } | { parentId?: string };
type Props = {
  panelId: string; token: string;
  onSaved?: (project: AssistantProject) => void; onDeleted?: (id: string) => void;
  onLaunchAgent?: (agent: AssistantAgent, projectId: string) => void;
};

/** Create or edit a project. Projects opened from its tree appear in another drawer on top. */
export function ProjectDrawer({ target, onClose, ...props }: Props & { target: ProjectTarget | null; onClose: () => void }) {
  const { t, tokens, language } = useModuleText();
  const [shown, setShown] = useState(target), opening = useRef(0);
  const [api] = useState(() => projectApi(props.panelId));
  const [projects, setProjects] = useState<AssistantProject[] | null>(null), [error, setError] = useState("");
  const load = async () => { const rows = await api.list(); setProjects(rows); return rows; };
  const open = () => { const id = ++opening.current; setError(""); void load().catch(cause => { if (id === opening.current) setError(localizeServerError(cause, language)); }); };
  useEffect(() => { if (target) { setShown(target); setProjects(null); open(); } }, [target]);
  const project = shown && "id" in shown ? projects?.find(item => item.id === shown.id) ?? null : null;
  const missing = !!shown && "id" in shown && !!projects && !project;
  const [agents, setAgents] = useState(false), saving = useRef(false);
  const title = agents && project ? `${t("Agentes IA")} · ${project.title}` : t(shown && "id" in shown ? "Editar proyecto" : shown?.parentId ? "Nuevo subproyecto" : "Nuevo proyecto");
  return <ModuleSettingsDrawer variant="form" visible={!!target} onClose={() => { if (!saving.current) onClose(); }} title={title} language={language}>
    {projects && shown && !missing ? <ProjectForm key={opening.current} {...props} api={api} onClose={onClose} saving={saving} onAgents={setAgents} project={project} parentId={"id" in shown ? undefined : shown.parentId} projects={projects} onReload={load} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 }}>
      {error || missing ? <><Text accessibilityRole="alert" style={{ color: tokens.danger, textAlign: "center" }}>{error || t("Este proyecto ya no existe.")}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={open} /></>
        : <><ActivityIndicator color={tokens.brand} /><Text style={{ color: tokens.textMuted }}>{t("Cargando proyecto…")}</Text></>}
    </View>}
  </ModuleSettingsDrawer>;
}

function ProjectForm({ panelId, token, onSaved, onDeleted, onLaunchAgent, api, onClose, saving, onAgents, project, parentId, projects, onReload }: Props & {
  api: ProjectApi; onClose: () => void; saving: React.MutableRefObject<boolean>; onAgents: (shown: boolean) => void; project: AssistantProject | null; parentId?: string; projects: AssistantProject[]; onReload: () => Promise<AssistantProject[]>;
}) {
  const { t, tokens, language } = useModuleText();
  const { askConfirmation, confirmation } = useConfirmation(language);
  const module = useContext(NativeModuleContext);
  const [tab, setTab] = useState<Tab>("general"), [nested, setNested] = useState<ProjectTarget | null>(null);
  const [form, setForm] = useState(() => ({
    title: project?.title ?? "", icon: project?.icon ?? "Folder", path: project?.path ?? "", provider: project?.provider ?? "claude" as StructureProviderId,
    instructions: project?.instructions ?? "", verify: (project?.verify?.commands ?? []).join("\n"), autoCapture: project?.autoCapture ?? false,
    fileProjectRef: project?.fileProjectRef ?? null, skills: project?.skills ?? {}, graph: project?.graphIndex?.enabled ?? false,
    servers: project?.servers ?? [], snippetCategory: project?.snippetCategory ?? "", snippetTags: project?.snippetTags ?? [],
  }));
  const change = (patch: Partial<typeof form>) => setForm(value => ({ ...value, ...patch }));
  const [document, setDocument] = useState<ContextDocument | null>(null), [contextError, setContextError] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [picking, setPicking] = useState(false);
  const creationKey = useRef(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const parent = project?.parentId ? projects.find(item => item.id === project.parentId) : undefined;
  const rootDoc = STRUCTURE_PROVIDERS.find(item => item.id === form.provider)?.rootDoc ?? "";

  const readContext = () => {
    if (!project) return;
    setContextError("");
    void api.context(project.id).then(saved => { setDocument(saved); change({ instructions: saved.content }); }, cause => setContextError(localizeServerError(cause, language)));
  };
  useEffect(() => { onAgents(tab === "agents"); return () => onAgents(false); }, [tab]);
  useEffect(() => { if (tab === "context" && project && !document) readContext(); }, [tab]);

  const save = async () => {
    if (busy) return;
    if (!form.title.trim()) { setTab("general"); setError(t("El título es obligatorio.")); return; }
    setBusy(true); saving.current = true; setError("");
    try {
      if (document && project) {
        const edited = form.instructions !== document.content;
        if (edited && form.provider !== document.provider) throw new Error(t("Guarda primero el cambio de proveedor y vuelve a abrir el contexto."));
        if (form.provider === document.provider && (edited || document.needsMigration)) setDocument(await api.saveContext(project.id, form.instructions, document.revision));
      }
      const commands = form.verify.split("\n").map(line => line.trim()).filter(Boolean).slice(0, 10).map(line => line.slice(0, 400));
      const title = form.title.trim(), category = form.snippetCategory.trim();
      const data: ProjectPatch = {
        title, icon: form.icon, path: form.path.trim(), webPreviewUrl: project?.webPreviewUrl ?? "", appPreviewUrl: project?.appPreviewUrl ?? "",
        fileProjectRef: form.fileProjectRef, provider: form.provider, servers: form.servers, autoCapture: form.autoCapture, skills: form.skills, graphIndexEnabled: form.graph,
        verify: commands.length ? { commands, ...(project?.verify?.timeoutMs ? { timeoutMs: project.verify.timeoutMs } : {}) } : null,
        snippetCategory: category, snippetTags: category ? form.snippetTags.slice(0, 20) : [],
      };
      const saved = project ? await api.update(project.id, { ...data, expectedPath: project.path }) : await api.create({
        ...data, instructions: form.instructions, parentId: parentId ?? null,
        ...(parentId ? {} : { teamName: title, leaderName: `${title} · Líder`, creationKey: creationKey.current }),
      });
      if (!project && form.graph && data.path) void api.startGraph(saved.id).catch(() => undefined);
      onSaved?.(saved); onClose();
    } catch (cause) { setError(localizeServerError(cause, language)); }
    finally { saving.current = false; setBusy(false); }
  };
  const remove = () => {
    if (!project) return;
    if (projects.some(item => item.parentId === project.id)) { setError(t("Mueve o elimina los subproyectos antes de borrar este proyecto.")); return; }
    askConfirmation(t("Eliminar proyecto"), t("¿Eliminar {title}? Los chats quedarán en Chats sueltos; el equipo y sus agentes se conservarán.", { title: project.title }), [
      { text: t("Cancelar"), style: "cancel" },
      { text: t("Eliminar"), style: "destructive", onPress: async () => { await api.remove(project.id); onDeleted?.(project.id); onClose(); } },
    ]);
  };

  const sections: { key: Tab; label: string; icon: TiName }[] = [
    { key: "general", label: t("General"), icon: "id-badge-2" }, { key: "context", label: t("Contexto"), icon: "file-text" }, { key: "skills", label: "Skills", icon: "stack-2" },
    ...(project ? [{ key: "structure" as const, label: t("Estructura"), icon: "binary-tree" as const }, { key: "agents" as const, label: t("Agentes IA"), icon: "robot" as const }] : []),
  ];
  const muted = { color: tokens.textMuted, fontSize: 12 } as const, page = { padding: 16, paddingBottom: 96, gap: 14 } as const;
  const bottomInset = useBottomInset();
  const footer = tab === "structure" || tab === "agents" ? null : <View style={{ gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14 + bottomInset, borderTopWidth: 1, borderColor: tokens.border }}>
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null}
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      {project ? <Button variant="danger" label={t("Eliminar")} disabled={busy} onPress={remove} /> : <View />}
      <Button label={t(busy ? "Guardando…" : "Guardar")} loading={busy} disabled={tab === "context" && !!project && !document} onPress={() => void save()} />
    </View>
  </View>;

  return <View style={{ flex: 1, minHeight: 0 }}>
    {confirmation}
    <View style={{ flex: 1, minHeight: 0 }}>
    <DrawerBottomContext.Provider value={footer ? 0 : bottomInset}><SettingsColumns language={language} value={tab} onChange={key => setTab(key as Tab)} sections={sections.map(({ key, label, icon }) => ({ key, label, icon: <Ti name={icon} size={20} color={tokens.textMuted} /> }))}>
      <SettingsSectionBody active={tab === "general"}><DrawerScroll contentContainerStyle={page} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {parent ? <Pressable accessibilityRole="button" accessibilityLabel={t("Abrir proyecto padre: {title}", { title: parent.title })} onPress={() => setNested({ id: parent.id })}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", minHeight: 36, paddingHorizontal: 12, borderWidth: 1, borderColor: tokens.border, borderRadius: 18 }}>
          <Ti name="arrow-up" size={14} color={tokens.textMuted} /><Text numberOfLines={1} style={muted}>{t("Ver información del proyecto: {title}", { title: parent.title })}</Text>
        </Pressable> : null}
        <View style={{ flexDirection: "row", gap: 12 }}>
          <ProjectIconSelect value={form.icon} onChange={icon => change({ icon })} />
          <View style={{ flex: 1, minWidth: 0 }}><Field label={t("Título")}><Input value={form.title} onChangeText={title => change({ title })} placeholder={t("Mi proyecto")} accessibilityLabel={t("Título")} /></Field></View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Field label={t("Proveedor IA")}><Select value={form.provider} options={STRUCTURE_PROVIDERS.map(item => ({ value: item.id, label: `${item.label} · ${item.rootDoc}` }))} onChange={provider => change({ provider: provider as StructureProviderId })} /></Field></View>
          <IconAction icon="pencil" label={`${t("Editar")} ${rootDoc}`} disabled={!project || form.provider !== project.provider} onPress={() => setTab("context")} />
        </View>
        <Field label={t("Directorio de trabajo (en el servidor)")} hint={t("El agente trabaja en esta carpeta. Cambiarla conserva el contexto, las notas y la configuración del proyecto.")}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={form.path || t("Selecciona una carpeta…")} onPress={() => setPicking(true)} style={{ flex: 1, minWidth: 0, minHeight: 40, justifyContent: "center", paddingHorizontal: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgInput }}>
              <Text numberOfLines={1} ellipsizeMode="head" style={{ color: form.path ? tokens.textPrimary : tokens.textMuted, fontSize: 12, writingDirection: "ltr" }}>{form.path || t("Selecciona una carpeta…")}</Text>
            </Pressable>
            <Button size="sm" variant="secondary" label={t("Examinar")} icon={<Ti name="folder-search" size={14} color={tokens.textSecondary} />} onPress={() => setPicking(true)} />
            {form.path ? <IconAction icon="x" label={t("Limpiar")} onPress={() => change({ path: "" })} /> : null}
          </View>
        </Field>
        {document?.storagePath || project?.storagePath ? <Text selectable style={muted}>{t("Datos del proyecto")}: {document?.storagePath || project?.storagePath}</Text> : null}
        {form.fileProjectRef ? <View style={{ flexDirection: "row", alignItems: "center", paddingStart: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8 }}>
          <Text numberOfLines={1} style={{ ...muted, flex: 1 }}>{t("Archivos")}: {form.fileProjectRef.path}</Text><IconAction icon="x" label={t("Quitar")} onPress={() => change({ fileProjectRef: null })} />
        </View> : null}
        <GraphIndex api={api} project={project} path={form.path} enabled={form.graph} onChange={graph => change({ graph })} />
        <ProjectServers api={api} value={form.servers} saved={project?.servers ?? []} onChange={servers => change({ servers })} />
        {project ? <ProjectHierarchy api={api} project={project} projects={projects} onReload={onReload} onOpen={item => setNested({ id: item.id })} onCreateChild={item => setNested({ parentId: item.id })}
          onRemoved={id => { onDeleted?.(id); if (id === project.id) onClose(); }} /> : null}
      </DrawerScroll></SettingsSectionBody>

      <SettingsSectionBody active={tab === "context"}><DrawerScroll contentContainerStyle={page} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ flex: 1, color: tokens.textSecondary, fontSize: 13, fontWeight: "600" }}>{project ? `${t("Contexto")} · ${document?.rel ?? rootDoc}` : t("Instrucciones del proyecto")}</Text>
          {project && module?.openModule ? <Button size="sm" variant="ghost" label={t("Abrir en Obsidian")} disabled={!document || document.needsMigration || form.instructions !== document.content} onPress={() => { onClose(); module.openModule!("obsidian"); }} /> : null}
        </View>
        {project ? <Text style={muted}>{t("El documento se guarda en la carpeta permanente del proyecto. Contexto, Estructura y Obsidian editan el mismo archivo.")}</Text> : null}
        {document?.storagePath ? <Text selectable style={muted}>{document.storagePath}</Text> : null}
        {contextError ? <><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{contextError}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={readContext} /></> : project && !document ? <ActivityIndicator color={tokens.brand} /> : null}
        {!project || document ? <Input value={form.instructions} onChangeText={instructions => change({ instructions })} editable={!project || form.provider === project.provider} multiline accessibilityLabel={t("Instrucciones del proyecto")}
          placeholder={t("Contexto e instrucciones que se anteponen a cada chat de este proyecto…")} style={{ minHeight: 240, textAlignVertical: "top" }} /> : null}
        <Field label={t("Comandos de verificación (definition of done)")} hint={t("Un comando por línea (máx. 10). Se ejecutan al cerrar cada tarea de equipo; si fallan, el agente recibe el log y reintenta.")}>
          <CodeInput value={form.verify} onChangeText={verify => change({ verify })} label={t("Comandos de verificación (definition of done)")} placeholder={"npm run typecheck\nnpm test"} minHeight={92} />
        </Field>
        <View style={moduleSection(tokens, 6)}>
          <Checkbox value={form.autoCapture} onChange={autoCapture => change({ autoCapture })} label={t("Guardar resúmenes en el vault Obsidian (Decisiones.md)")} />
          <Text style={{ ...muted, fontSize: 11 }}>{t("Opcional por proyecto. Si lo activas, el asistente anexa un resumen de cada conversación al archivo Decisiones.md del vault. Desactivado por defecto.")}</Text>
        </View>
        <SnippetFilter api={api} category={form.snippetCategory} tags={form.snippetTags} onChange={(snippetCategory, snippetTags) => change({ snippetCategory, snippetTags })} />
      </DrawerScroll></SettingsSectionBody>

      <SettingsSectionBody active={tab === "skills"}><ProjectSkills panelId={panelId} token={token} value={form.skills} onChange={skills => change({ skills })} /></SettingsSectionBody>
      {project ? <>
        <SettingsSectionBody active={tab === "structure"}><ProjectStructure api={api} projectId={project.id} /></SettingsSectionBody>
        <SettingsSectionBody active={tab === "agents"}><AgentsModule panelId={panelId} token={token} language={language} t={getMessages(language).assistantSettings} tokens={tokens} projectId={project.id} onLaunchAgent={onLaunchAgent ? agent => onLaunchAgent(agent, project.id) : undefined} /></SettingsSectionBody>
      </> : null}
    </SettingsColumns></DrawerBottomContext.Provider>
    </View>
    {footer}
    <FolderPicker visible={picking} onClose={() => setPicking(false)} panelId={panelId} token={token} onPick={path => change({ path })}
      initialPath={form.path || projects.find(item => item.id === parentId)?.path || "/"} />
    {/* Closing the one on top may have moved, renamed or created projects. */}
    <ProjectDrawerOnTop panelId={panelId} token={token} onLaunchAgent={onLaunchAgent} target={nested} onSaved={saved => { onSaved?.(saved); void onReload().catch(() => undefined); }}
      onDeleted={id => { onDeleted?.(id); void onReload().then(rows => { if (project && !rows.some(item => item.id === project.id)) onClose(); }, () => undefined); }} onClose={() => { setNested(null); void onReload().catch(() => undefined); }} />
  </View>;
}

/** Mounted only once a project of the tree has been opened. */
function ProjectDrawerOnTop(props: React.ComponentProps<typeof ProjectDrawer>) {
  const used = useRef(false);
  used.current ||= !!props.target;
  return used.current ? <ProjectDrawer {...props} /> : null;
}

/** Only shown when the server can index code. */
function GraphIndex({ api, project, path, enabled, onChange }: { api: ProjectApi; project: AssistantProject | null; path: string; enabled: boolean; onChange: (enabled: boolean) => void }) {
  const { t, tokens, language } = useModuleText();
  const [available, setAvailable] = useState(false), [state, setState] = useState<AssistantProjectGraphIndex | null>(project?.graphIndex ?? null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const indexing = state?.status === "indexing";
  useEffect(() => { let live = true; void api.graphAvailable().then(value => { if (live) setAvailable(value); }, () => undefined); return () => { live = false; }; }, [api]);
  useEffect(() => {
    if (!project || !indexing) return;
    let live = true;
    const timer = setInterval(() => void api.graph(project.id).then(next => { if (live && next) setState(next); }, () => undefined), 4000);
    return () => { live = false; clearInterval(timer); };
  }, [api, project?.id, indexing]);
  if (!available) return null;
  const start = async () => {
    setBusy(true); setError("");
    try { await api.startGraph(project!.id); onChange(true); setState(previous => ({ ...previous, enabled: true, status: "indexing" })); }
    catch (cause) { setError(localizeServerError(cause, language)); }
    finally { setBusy(false); }
  };
  const note = (color: string, text: string) => <Text style={{ color, fontSize: 12 }}>{text}</Text>;
  return <View style={moduleSection(tokens, 8)}>
    <Checkbox value={enabled} disabled={!path} onChange={onChange} label={t("Indexar en el grafo de código")} />
    {note(tokens.textMuted, t(path ? "Indexa el directorio del proyecto en el grafo de código del servidor (codebase-memory-mcp). El agente lo usará para explorar el código con menos tokens." : "Define primero el directorio de trabajo para poder indexar."))}
    {enabled && path ? <>
      {indexing ? note(tokens.textMuted, t("Indexando…")) : state?.status === "ready" ? note(tokens.success, t("Indexado · {date} · {nodes} nodos", { date: state.lastIndexedAt ? new Date(state.lastIndexedAt).toLocaleString(language) : "—", nodes: state.nodes ?? 0 }))
        : state?.status === "error" ? note(tokens.warning, t("Error al indexar: {error}", { error: localizeServerError(state.error ?? "", language) })) : null}
      {state?.status === "ready" && state.indexedPath && state.indexedPath !== path ? note(tokens.warning, t("El directorio cambió desde la última indexación; reindexa para actualizar el grafo.")) : null}
      {error ? note(tokens.danger, error) : null}
      {project && !indexing ? <Button size="sm" variant="secondary" label={t(state?.status === "ready" ? "Reindexar" : "Indexar ahora")} loading={busy} onPress={() => void start()} /> : null}
    </> : null}
  </View>;
}

function ProjectServers({ api, value, saved, onChange }: { api: ProjectApi; value: AssistantProjectServer[]; saved: AssistantProjectServer[]; onChange: (servers: AssistantProjectServer[]) => void }) {
  const { t, tokens } = useModuleText();
  const [servers, setServers] = useState<AssistantProjectServer[] | null>(null);
  // A server saved in the project stays in the list even if it is no longer registered.
  useEffect(() => { let live = true; void api.servers().catch(() => [] as Awaited<ReturnType<ProjectApi["servers"]>>).then(rows => {
    if (!live) return;
    // The server in use already has access; an old association with it is dropped.
    const own = new Set(rows.filter(row => row.active).map(row => row.id));
    setServers([...new Map([...saved, ...rows].map(({ id, name, host }) => [id, { id, name, host }])).values()].filter(item => !own.has(item.id)));
    if (value.some(item => own.has(item.id))) onChange(value.filter(item => !own.has(item.id)));
  }); return () => { live = false; }; }, [api]);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <View style={{ gap: 8, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 14 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Servidores asociados")}</Text>
    <Text style={muted}>{t("Otros servidores a los que el agente podrá acceder en cada chat de este proyecto: ejecutar comandos y leer archivos.")}</Text>
    {!servers ? <Text style={muted}>{t("Cargando conexiones…")}</Text> : !servers.length ? <Text style={muted}>{t("No hay otros servidores disponibles para asociar.")}</Text>
      : <View style={{ gap: 12, padding: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8 }}>{servers.map(server => <Checkbox key={server.id} label={server.host ? `${server.name} · ${server.host}` : server.name} value={value.some(item => item.id === server.id)}
        onChange={on => onChange(on ? [...value, server] : value.filter(item => item.id !== server.id))} />)}</View>}
  </View>;
}

function SnippetFilter({ api, category, tags, onChange }: { api: ProjectApi; category: string; tags: string[]; onChange: (category: string, tags: string[]) => void }) {
  const { t, tokens } = useModuleText();
  const [options, setOptions] = useState<SnippetOptions | "error" | null>(null);
  useEffect(() => { let live = true; void api.snippets().then(value => { if (live) setOptions(value); }, () => { if (live) setOptions("error"); }); return () => { live = false; }; }, [api]);
  const catalog = options && options !== "error" ? options : null, selected = catalog?.categories.find(item => item.name === category);
  // Saved values that are no longer in the library stay visible.
  const categories = [...new Set([...(category ? [category] : []), ...(catalog?.categories.map(item => item.name) ?? [])])];
  const names = [...new Set([...tags, ...(selected ? catalog!.tags.filter(tag => tag.categoryId === selected.id).map(tag => tag.name) : [])])];
  const muted = { color: tokens.textMuted, fontSize: 11 } as const;
  return <View style={moduleSection(tokens, 8)}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Snippets de terminal")}</Text>
    <Text style={muted}>{t("Pre-filtra los snippets de terminal disponibles en los chats de este proyecto: elige una categoría y, opcionalmente, tags de esa categoría. Sin categoría = sin filtro.")}</Text>
    {options === "error" ? <Text style={{ ...muted, color: tokens.warning }}>{t("No se pudieron cargar los snippets de terminal (requiere permiso de terminal).")}</Text> : null}
    <Field label={t("Categoría de snippets")}><Select value={category} disabled={!catalog} options={[{ value: "", label: t("(ninguna)") }, ...categories.map(name => ({ value: name, label: name }))]} onChange={next => onChange(next, [])} /></Field>
    {catalog && category ? <Field label={t("Tags de la categoría")}>{names.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{names.map(name => {
      const on = tags.includes(name);
      return <Pressable key={name} accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: on }} onPress={() => onChange(category, on ? tags.filter(item => item !== name) : [...tags, name])}
        style={{ minHeight: 32, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderRadius: 16, borderColor: on ? tokens.brand : tokens.border, backgroundColor: on ? tokens.brandDim : "transparent" }}>
        <Text style={{ color: on ? tokens.brand : tokens.textMuted, fontSize: 12 }}>{name}</Text></Pressable>;
    })}</View> : <Text style={muted}>{t("Esta categoría no tiene tags.")}</Text>}</Field> : null}
  </View>;
}

function ProjectSkills({ panelId, token, value, onChange }: { panelId: string; token: string; value: NonNullable<AssistantProject["skills"]>; onChange: (value: NonNullable<AssistantProject["skills"]>) => void }) {
  const { t, tokens, language } = useModuleText();
  const [skills, setSkills] = useState<AssistantSkill[] | null>(null);
  useEffect(() => { let live = true; void skillsApi.list(panelId, token).then(rows => { if (live) setSkills(rows); }, () => { if (live) setSkills([]); }); return () => { live = false; }; }, [panelId, token]);
  return <DrawerScroll contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Skills activos solo en los chats de este proyecto.")}</Text>
    {skills ? <SkillsPicker skills={skills} value={value} onChange={onChange} tokens={tokens} str={agentsStrings(language)} /> : <ActivityIndicator color={tokens.brand} />}
  </DrawerScroll>;
}
