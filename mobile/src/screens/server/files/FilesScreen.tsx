// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Files: folder tabs, path, toolbar and list or grid. Each tool lives in its own drawer. */
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { callServerApi, unwrap, type GatewayGuardCode } from "../../../api/serverApi";
import { ConfirmDialog } from "../../../components/server/Form";
import { ModuleDeps } from "../../../components/server/ModuleDeps";
import { ServerDataTable, type ServerBulkAction, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { localizeServerError } from "../../../lib/server-error-localization";
import { sessionClaims } from "../../../lib/session-claims";
import { useLiveModuleData } from "../../../lib/use-live-module-data";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { ArchiveContentsDialog, MetaDialog, NameDialog, OpDialog, ShareDialog } from "./files-dialogs";
import { FilesEditor } from "./FilesEditor";
import { CreateAppDrawer, FolderSnippetsDrawer, ProposeAgentsDrawer } from "./FilesFolderActions";
import { FilesGit } from "./FilesGit";
import { EntryIcon, FilesGrid, gitColor } from "./FilesGrid";
import { CompareDrawer, HistoryDrawer, VersionsDrawer } from "./FilesHistory";
import { sortEntries } from "./files-list-logic";
import { MediaViewer } from "./FilesMedia";
import { entryMenu, filesCan, rootOf, toolMenu, type EntryAction, type FilesPolicy, type MenuContext, type ToolAction } from "./files-menu";
import { PermissionsDrawer } from "./FilesPermissions";
import { FilesProjects } from "./FilesProjects";
import { ReplaceDrawer, SearchDrawer } from "./FilesReplace";
import { filesSettingsPages } from "./FilesSettings";
import { FolderTabs, PathBar, ViewBar } from "./FilesToolbar";
import { CleanupDrawer, ExposureDrawer, ImagesDrawer, SecurityDrawer } from "./files-tools";
import { baseName, fmtBytes, GUARDS, joinPath, mediaKind, parentOf, query, type Entry, type SharePolicy } from "./files-types";
import { downloadName, downloadPath, reasonOf, saveToPhone, useAsk, useFiles, useLoad } from "./files-ui";
import { UploadProgress, useUploads } from "./FilesUpload";
import { ProjectMapDrawer } from "./ProjectMapDrawer";
import { closeTab, goBack, newTab, useFolderTabs, visit } from "./use-folder-tabs";
import { useOpenFiles } from "./use-open-files";

type Preferences = { showHidden?: boolean; mode?: string; favoriteRoots?: string[] };
type Drawer =
  | { kind: "new-file" | "new-folder" | "git" | "compare" | "malware" | "exposure" | "cleanup" | "scan-images" | "project-map" | "folder-snippets" | "create-app" | "propose-agents" | "search"; dir: string }
  | { kind: "replace"; dir: string; seed?: string } | { kind: "history"; path?: string } | { kind: "versions" | "optimize-image" | "share"; path: string }
  | { kind: "rename" | "permissions" | "chown" | "copy" | "extract" | "view-archive" | "meta" | "media"; entry: Entry } | { kind: "compress"; entries: Entry[]; dir: string };

/** Folder sizes are only asked for while their column is shown. */
const sizes = new Map<string, Promise<number | null>>();
function FolderSize({ entry, read }: { entry: Entry; read: <T>(path: string) => Promise<T> }) {
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const key = `${entry.path}\n${entry.mtime}`;
    if (!sizes.has(key)) sizes.set(key, read<{ size?: number }>(`/api/files/dir-size?${query({ path: entry.path })}`).then(data => data?.size ?? null, () => { sizes.delete(key); return null; }));
    void sizes.get(key)!.then(value => { if (alive) setSize(value); });
    return () => { alive = false; };
  }, [entry.path, entry.mtime]);
  return <Text style={{ fontSize: 12 }}>{size === null ? "—" : fmtBytes(size)}</Text>;
}

export function FilesScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const { t, tokens, language, read, send, attempt, notify, node } = useFiles(panelId, token);
  const module = useContext(NativeModuleContext), assistant = useAsk(panelId, token);
  const policy = useLoad(() => read<FilesPolicy>("/api/files/allowed-bases"), [panelId]), preferences = useLoad(() => read<Preferences>("/api/files/preferences"), [panelId]);
  const root = rootOf(policy.data), start = policy.data?.defaultPath || policy.data?.bases?.[0] || "/var/www";
  const { state: tabs, update } = useFolderTabs(panelId, policy.loading && !policy.data ? null : start);
  const tab = tabs?.tabs.find(item => item.id === tabs.active), path = tab?.path ?? "", layout = tabs?.layout ?? "list";
  const [listing, setListing] = useState<{ path: string; entries: Entry[] } | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState<string | null>(null), [guardCode, setGuardCode] = useState<GatewayGuardCode | null>(null);
  const [drawer, setDrawer] = useState<Drawer | null>(null), [projects, setProjects] = useState(false), [clipboard, setClipboard] = useState<Entry | null>(null), [removing, setRemoving] = useState<Entry[] | null>(null);
  const [hiddenNow, setHiddenNow] = useState<boolean | null>(null), showHidden = hiddenNow ?? preferences.data?.showHidden ?? false;
  const editor = useOpenFiles(panelId, token, t("No se puede leer el archivo (¿binario?)")), [editing, setEditing] = useState(false);
  const turn = useRef(0), current = useRef(path);
  current.current = path;

  const can = useCallback((action: string) => filesCan(policy.data, action), [policy.data]);
  const context: MenuContext = { can, assistant: !!assistant, expo: sessionClaims(panelId).admin && !!module?.openModule, client: preferences.data?.mode === "client", clipboard: !!clipboard };
  const close = () => setDrawer(null);

  // ── Folder ─────────────────────────────────────────────────────────────────
  const openFolder = useCallback((next: string) => { setProjects(false); update(old => visit(old, next)); }, [update]);
  const load = useCallback(async (dir: string) => {
    if (!dir) return;
    const mine = ++turn.current;
    setLoading(true);
    const reply = await callServerApi(panelId, token, "GET", `/api/files/list?${query({ path: dir })}`).catch(cause => ({ ok: false, status: 0, code: undefined, error: reasonOf(cause), data: undefined }));
    if (mine !== turn.current) return;
    setLoading(false);
    if (reply.code && GUARDS.includes(reply.code)) { setGuardCode(reply.code as GatewayGuardCode); return; }
    setGuardCode(null);
    if (!reply.ok) {
      const base = start;
      if ((reply.status === 403 || reply.status === 404) && dir !== base) {
        if (reply.status === 403) notify(t("Sin acceso a \"{path}\". Abriendo {base}.", { path: dir, base }), true);
        update(old => ({ ...old, tabs: old.tabs.map(item => item.id === old.active ? { ...item, path: base } : item) }));
        return;
      }
      setListing(old => old?.path === dir ? old : { path: dir, entries: [] });
      setError(localizeServerError(reply.error ?? t("No se pudo listar")));
      return;
    }
    setError(null);
    const rows = unwrap<Entry[]>(reply as Parameters<typeof unwrap>[0]);
    setListing({ path: dir, entries: (Array.isArray(rows) ? rows : []).filter(entry => entry.name !== "." && entry.name !== "..").map(entry => ({ ...entry, path: entry.path || joinPath(dir, entry.name), isDir: entry.isDir || entry.type === "dir" })) });
  }, [panelId, token, start, notify, t, update]);
  useEffect(() => {
    if (!path) return;
    void load(path);
    // Feeds the path suggestions; it never bothers the person.
    void callServerApi(panelId, token, "POST", "/api/files/visit", { path }).catch(() => {});
  }, [path, tabs?.active, load]);
  const refresh = useCallback(async () => { await load(current.current); }, [load]);
  useLiveModuleData(panelId, ["files"], refresh, !!path);
  const uploads = useUploads({ panelId, token, notify, onDone: dir => { if (dir === current.current) void refresh(); } });

  const known = listing?.path === path ? listing.entries : null;
  const rows = useMemo(() => sortEntries((known ?? []).filter(entry => showHidden || !(entry.isHidden ?? entry.name.startsWith(".")))), [known, showHidden]);

  const toggleHidden = async () => {
    const next = !showHidden;
    setHiddenNow(next);
    try { await send("PATCH", "/api/files/preferences", { showHidden: next }); preferences.setData(old => ({ ...old, showHidden: next })); }
    catch (cause) { notify(reasonOf(cause), true); }
    finally { setHiddenNow(null); }
  };

  // ── Files ──────────────────────────────────────────────────────────────────
  const edit = useCallback((file: string, line?: number) => { setEditing(true); void editor.open(file, line); }, [editor.open]);
  const closeEditor = () => { setEditing(false); if (module?.selectedView === "editor") module.selectView?.("browser"); };
  useEffect(() => { if (module?.selectedView === "editor") setEditing(true); }, [module?.selectedView, module?.viewRevision]);
  const openEntry = useCallback((entry: Entry) => {
    if (entry.isDir) openFolder(entry.path);
    else if (!can("files.read")) notify(t("Sin permiso para abrir archivos"), true);
    else if (mediaKind(entry.name)) setDrawer({ kind: "media", entry });
    else edit(entry.path);
  }, [can, edit, notify, openFolder, t]);
  const kindOf = (entry: Entry) => entry.isDir ? t("carpeta") : t("archivo"), kindTitle = (entry: Entry) => entry.isDir ? t("Carpeta") : t("Archivo");
  const copyPath = (value: string) => void Clipboard.setStringAsync(value).then(() => notify(t("Ruta copiada: {path}", { path: value })), () => notify(t("Error al copiar ruta"), true));
  const paste = (dir: string) => {
    const source = clipboard;
    if (!source) { notify(t("No hay nada copiado"), true); return; }
    // The same folder already has that name: ask for another one.
    if (parentOf(source.path) === dir) { setDrawer({ kind: "copy", entry: source }); return; }
    void attempt(async () => { await send("POST", "/api/files/copy", { from: source.path, to: joinPath(dir, baseName(source.path)) }, t("Error al pegar"), 600_000); notify(t("{kind} pegado en {dir}", { kind: kindTitle(source), dir })); await refresh(); });
  };
  const share = (entry: Entry) => void attempt(async () => {
    const limits = await read<SharePolicy>("/api/files/config/effective").catch(() => null);
    if (limits?.sharingEnabled === false) { notify(t("Los enlaces compartidos están desactivados en este servidor"), true); return; }
    setDrawer({ kind: "share", path: entry.path });
  });
  const download = (entries: Entry[]) => void attempt(async () => { for (const entry of entries) { notify(t("Descargando {name}...", { name: downloadName(entry) })); await saveToPhone(panelId, token, downloadPath(entry), downloadName(entry)); } });
  const askAbout = (entry: Entry) => assistant?.(t("Trabaja sobre {kind} del servidor: `{path}`.\n\nPrimero detecta el tipo de proyecto y resume su estructura (herramientas files.project_info / files.list_dir / files.grep / files.security_scan). Luego dime en qué puedo pedirte ayuda: {tasks}.", {
    kind: entry.isDir ? t("la carpeta") : t("el archivo"), path: entry.path,
    tasks: entry.isDir ? t("revisar la estructura del proyecto, encontrar bugs, detectar claves/tokens quemados, traducir textos a i18n, refactorizar, crear un README o preparar el despliegue") : t("revisarlo, encontrar bugs, detectar claves quemadas o refactorizarlo"),
  }));
  /** The rows leave at once and come back if the server refuses. */
  const remove = async () => {
    const targets = removing!, gone = new Set(targets.map(entry => entry.path)), before = listing;
    setRemoving(null);
    setListing(old => old && { ...old, entries: old.entries.filter(entry => !gone.has(entry.path)) });
    let done = 0, reason = "";
    for (const entry of targets) try { await send("DELETE", "/api/files", { path: entry.path, recursive: entry.isDir }, t("Error al eliminar")); done++; } catch (cause) { reason ||= localizeServerError(reasonOf(cause)); }
    const failed = targets.length - done;
    if (failed) setListing(old => old?.path === before?.path ? before : old);
    if (targets.length === 1) notify(failed ? reason : t("Eliminado"), !!failed);
    else notify(t("{n} elemento(s) eliminado(s){errors}", { n: done, errors: failed ? ` (${failed} ${t("errores")})` : "" }), !!failed);
    void refresh();
  };

  const runEntry = (key: string, entry: Entry) => {
    const action = key.split(":")[1] as EntryAction, folder = entry.isDir ? entry.path : parentOf(entry.path);
    switch (action) {
      case "open": case "view": case "edit": return action === "edit" && !mediaKind(entry.name) ? edit(entry.path) : openEntry(entry);
      case "project-map": case "folder-snippets": case "create-app": case "propose-agents": case "cleanup": case "scan-images": return setDrawer({ kind: action, dir: entry.path });
      case "malware-scan": return setDrawer({ kind: "malware", dir: entry.path });
      case "optimize-image": case "versions": return setDrawer({ kind: action, path: entry.path });
      case "copy-item": setClipboard(entry); return notify(t("{kind} copiado: {name}", { kind: kindTitle(entry), name: entry.name }));
      case "paste-item": return paste(folder);
      case "download": return download([entry]);
      case "share": return share(entry);
      case "extract": return void attempt(async () => { notify(t("Extrayendo {name}...", { name: entry.name })); await send("POST", "/api/files/extract", { archive: entry.path, destDir: parentOf(entry.path) }, t("Error al extraer archivo"), 600_000); notify(t("Archivo extraído: {name}", { name: entry.name })); await refresh(); });
      case "view-archive": case "permissions": case "chown": case "meta": case "rename": return setDrawer({ kind: action, entry });
      case "compress": return setDrawer({ kind: "compress", entries: [entry], dir: parentOf(entry.path) });
      case "open-agent": return askAbout(entry);
      case "history": return setDrawer({ kind: "history", path: entry.path });
      case "copy-path": return copyPath(entry.path);
      case "delete": return setRemoving([entry]);
    }
  };
  const runTool = (action: ToolAction) => {
    if (action === "projects") setProjects(true);
    else if (action === "upload") void uploads.start(path);
    else if (action === "paste") paste(path);
    else if (action === "history") setDrawer({ kind: "history" });
    else setDrawer({ kind: action, dir: path });
  };

  // ── List ───────────────────────────────────────────────────────────────────
  const muted = (value: string) => <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{value || "—"}</Text>;
  const columns: ServerColumn<Entry>[] = [
    { id: "name", header: t("Nombre"), width: 250, sortable: true, sortValue: entry => `${entry.isDir ? 0 : 1}${entry.name.toLowerCase()}`, cell: entry => <View style={{ flexDirection: "row", alignItems: "center", gap: 9, opacity: entry.isHidden ? 0.4 : 1 }}><EntryIcon entry={entry} /><Text numberOfLines={1} style={{ flexShrink: 1, color: gitColor(entry, tokens), fontSize: 13 }}>{entry.name}</Text></View> },
    ...([
      { id: "type", header: t("Tipo"), width: 100, cell: entry => muted(entry.type === "symlink" ? t("Enlace") : kindTitle(entry)) },
      { id: "size", header: t("Tamaño"), width: 90, sortable: true, sortValue: entry => entry.size, cell: entry => entry.isDir ? <FolderSize entry={entry} read={read} /> : muted(fmtBytes(entry.size)) },
      { id: "owner", header: t("Propietario"), width: 110, sortable: true, sortValue: entry => entry.owner ?? "", cell: entry => muted(entry.owner ?? "") },
      { id: "group", header: t("Grupo"), width: 110, sortable: true, sortValue: entry => entry.group ?? "", cell: entry => muted(entry.group ?? "") },
      { id: "modified", header: t("Modificado"), width: 150, sortable: true, sortValue: entry => entry.mtime ? Date.parse(entry.mtime) : 0, cell: entry => muted(entry.mtime ? new Date(entry.mtime).toLocaleString(language) : "") },
      { id: "perms", header: t("Permisos"), width: 90, cell: entry => muted(entry.mode ?? "") },
    ] as ServerColumn<Entry>[]).filter(column => can(`files.col.${column.id}`)).map(column => ({ ...column, defaultHidden: true })),
  ];
  const filters: ServerFilter<Entry>[] = [{ id: "search", kind: "search", placeholder: t("Buscar carpetas y archivos"), match: (entry, text) => entry.name.toLowerCase().includes(text) }];
  const rowActions: ServerRowAction<Entry>[] = entryMenu(context).map(({ key, text, icon, danger, applies }) => ({ id: key, label: t(text), icon: <Ti name={icon} size={17} color={danger ? tokens.danger : tokens.textMuted} />, danger, applies }));
  const nothing = async () => ({ ok: true });
  const bulkActions: ServerBulkAction<Entry>[] = [
    ...(can("files.download") ? [{ id: "download", label: t("Descargar ZIP"), icon: <Ti name="download" size={17} color={tokens.textMuted} />, run: nothing, open: download }] : []),
    ...(can("files.compress") && !context.client ? [{ id: "compress", label: t("Comprimir ZIP"), icon: <Ti name="archive" size={17} color={tokens.textMuted} />, run: nothing, open: (entries: Entry[]) => setDrawer({ kind: "compress", entries, dir: path }) }] : []),
    ...(can("files.delete") && !context.client ? [{ id: "delete", label: t("Eliminar"), icon: <Ti name="trash" size={17} color={tokens.danger} />, danger: true, run: nothing, open: setRemoving }] : []),
  ];

  const panel = { panelId, token, notify, onClose: close, onChanged: () => void refresh() };
  const done = (message: string) => { close(); notify(message); void refresh(); };
  const single = removing?.length === 1 ? removing[0] : null;
  return <>
    <ServerModuleScreen title={t("Administrador de Archivos")} onBack={onBack} guardCode={guardCode} error={error} onRetry={() => void refresh()} refreshing={loading && !!known} onRefresh={() => void refresh()}
      settingsPages={filesSettingsPages({ panelId, token, reload: () => void preferences.reload() })}
      aiBar={{ section: projects ? t("Proyectos") : t("Explorador"), describe: (entry: Entry) => [kindOf(entry), entry.path], details: () => t("(Contexto: estoy explorando la ruta \"{path}\" en el administrador de archivos de LUXIPANEL.)", { path }) }}>
      <ModuleDeps panelId={panelId} token={token} module="files" />
      {projects ? <FilesProjects panelId={panelId} token={token} onOpen={openFolder} onBack={() => setProjects(false)} /> : !tabs || !tab ? <ActivityIndicator color={tokens.brand} style={{ padding: 40 }} /> : <View>
        <FolderTabs tabs={tabs.tabs} active={tabs.active} openFiles={editor.files.length} can={can} onSelect={id => update(old => ({ ...old, active: id }))} onClose={id => update(old => closeTab(old, id))} onNew={() => update(old => { const fresh = newTab(start); return { ...old, tabs: [...old.tabs, fresh], active: fresh.id }; })} onOpenFiles={() => setEditing(true)} />
        <PathBar panelId={panelId} token={token} path={path} root={root} canBack={tab.back.length > 0} can={can} onOpen={openFolder} onBack={() => update(goBack)} onCopy={() => copyPath(path)} />
        <ViewBar layout={layout} hidden={showHidden} loading={loading} can={can} tools={toolMenu(context)} onLayout={next => update(old => ({ ...old, layout: next }))} onRefresh={() => void refresh()} onHidden={() => void toggleHidden()} onTool={runTool} />
        <UploadProgress items={uploads.items} onClose={uploads.clear} />
        {layout === "grid" ? known ? <FilesGrid key={path} panelId={panelId} rows={rows} actions={rowActions} bulkActions={bulkActions} onOpen={openEntry} onAction={runEntry} /> : <ActivityIndicator color={tokens.brand} style={{ padding: 40 }} />
          : <ServerDataTable key={path} title={t("Archivos")} settingsId="files" columns={columns} rows={rows} rowKey={entry => entry.path} rowName={entry => entry.name} filters={filters} rowActions={rowActions} bulkActions={bulkActions} loading={!known && loading} pageSizeOptions={[50, 25, 100]} onRowPress={openEntry} onRowAction={runEntry} />}
      </View>}
    </ServerModuleScreen>

    <FilesEditor panelId={panelId} token={token} open={editor} visible={editing} canWrite={can("files.write")} onClose={closeEditor} onSaved={() => void refresh()} />

    {!drawer ? null
      : drawer.kind === "new-file" || drawer.kind === "new-folder" ? <NameDialog panelId={panelId} token={token} kind={drawer.kind === "new-file" ? "file" : "folder"} dir={drawer.dir} onClose={close} onDone={file => { done(drawer.kind === "new-file" ? t("Archivo creado") : t("Carpeta creada")); if (drawer.kind === "new-file") edit(file); }} />
      : drawer.kind === "rename" ? <NameDialog panelId={panelId} token={token} kind="rename" dir={path} entry={drawer.entry} onClose={close} onDone={next => { editor.rename(drawer.entry.path, next); done(t("Renombrado")); }} />
      : drawer.kind === "copy" || drawer.kind === "chown" || drawer.kind === "extract" ? <OpDialog panelId={panelId} token={token} kind={drawer.kind} entry={drawer.entry} onClose={close} onDone={done} />
      : drawer.kind === "compress" ? <OpDialog panelId={panelId} token={token} kind="compress" entry={drawer.entries[0]} sources={drawer.entries} dir={drawer.dir} onClose={close} onDone={done} />
      : drawer.kind === "permissions" ? <PermissionsDrawer panelId={panelId} token={token} entry={drawer.entry} canPrivacy={can("files.security")} onClose={close} onDone={done} notify={notify} />
      : drawer.kind === "meta" ? <MetaDialog panelId={panelId} token={token} entry={drawer.entry} onClose={close} onDone={done} />
      : drawer.kind === "view-archive" ? <ArchiveContentsDialog panelId={panelId} token={token} entry={drawer.entry} onClose={close} onExtract={can("files.compress") ? () => setDrawer({ kind: "extract", entry: drawer.entry }) : undefined} />
      : drawer.kind === "share" ? <ShareDialog panelId={panelId} token={token} seedPath={drawer.path} onClose={close} onToast={notify} />
      : drawer.kind === "media" ? <MediaViewer {...panel} entries={rows} start={drawer.entry} canDownload={can("files.download")} />
      : drawer.kind === "git" ? <FilesGit {...panel} dir={drawer.dir} onOpenFolder={dir => { notify(t("Repositorio clonado")); openFolder(dir); }} />
      : drawer.kind === "history" ? <HistoryDrawer {...panel} path={drawer.path} />
      : drawer.kind === "versions" ? <VersionsDrawer {...panel} path={drawer.path} />
      : drawer.kind === "compare" ? <CompareDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "malware" ? <SecurityDrawer {...panel} dir={drawer.dir} onOpenFile={edit} />
      : drawer.kind === "exposure" ? <ExposureDrawer {...panel} />
      : drawer.kind === "cleanup" ? <CleanupDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "scan-images" ? <ImagesDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "optimize-image" ? <ImagesDrawer {...panel} file={drawer.path} />
      : drawer.kind === "project-map" ? <ProjectMapDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "folder-snippets" ? <FolderSnippetsDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "create-app" ? <CreateAppDrawer {...panel} dir={drawer.dir} onCreated={openFolder} />
      : drawer.kind === "propose-agents" ? <ProposeAgentsDrawer {...panel} dir={drawer.dir} />
      : drawer.kind === "search" ? <SearchDrawer {...panel} dir={drawer.dir} canReplace={can("files.write")} onOpenFile={edit} onOpenFolder={openFolder} onReplace={seed => setDrawer({ kind: "replace", dir: drawer.dir, seed })} />
      : drawer.kind === "replace" ? <ReplaceDrawer {...panel} dir={drawer.dir} seed={drawer.seed} /> : null}

    {removing ? <ConfirmDialog visible title={single ? t("Eliminar {kind}", { kind: kindOf(single) }) : t("Eliminar selección")} confirmLabel={t("Sí, eliminar")} cancelLabel={t("Cancelar")} onCancel={() => setRemoving(null)} onConfirm={remove}
      message={single ? t("¿Eliminar {kind} \"{name}\"?{extra}", { kind: kindOf(single), name: single.name, extra: single.isDir ? ` ${t("Se eliminará todo su contenido.")}` : "" }) : t("¿Eliminar {n} elemento(s) seleccionado(s)?", { n: removing.length })} /> : null}
    {node}
  </>;
}
