// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { callServerApi, serverObsidianApi, unwrap } from "../../../api/serverApi";
import { ConfirmDialog, DialogFooter, Field } from "../../../components/server/Form";
import { ModuleSplitLayout } from "../../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { isPanelAdmin } from "../../../lib/panel-role";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { errorOf, listOf, useGet, useKept, useNotice, useTokens } from "../service-bits";
import { canWriteIn, linkedNote, newFolderPath, newNotePath, vaultStatus, type EditorPreferences, type Vault, type VaultTree } from "./note-tree";
import { NoteEditor, type OpenNote } from "./NoteEditor";
import { NoteTree } from "./NoteTree";
import { AiIntegration, Appearance, Shortcuts, VaultDrawer, Vaults } from "./VaultSettings";

type Dialog = { kind: "vault" | "note" | "folder" | "daily" } | { kind: "rename" | "delete"; path: string };

/** Vaults of the server: notes in folders, Markdown editor and links between notes. */
export function ObsidianScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens(), context = useContext(NativeModuleContext), { width } = useWindowDimensions(), { notify, notice } = useNotice();
  const admin = isPanelAdmin(panelId), narrow = width < 1024;
  const [vaultId, setVaultId] = useState(""), [note, setNote] = useState<OpenNote | null>(null), [pane, setPane] = useState("tree");
  const [dialog, setDialog] = useState<Dialog | null>(null), [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const [changes, setChanges] = useState<EditorPreferences>({}), [saved, setSaved] = useState(false);
  const dirty = useRef(false), revision = useRef(0);
  const preferences = useGet<EditorPreferences>(panelId, token, "/api/obsidian/preferences");
  const read = useGet<Vault[]>(panelId, token, "/api/obsidian/vaults");
  const vaults = listOf(read.data), own = { ...preferences.data, ...changes };
  const waiting = preferences.loading && !preferences.data && !preferences.error;
  const vault = waiting ? null : vaults.find(item => item.id === vaultId) ?? vaults.find(item => item.id === own.lastVaultId) ?? vaults[0] ?? null;
  const id = vault?.id ?? "", canWrite = canWriteIn(vault), missing = vault?.exists === false;
  const readTree = useServerResource<VaultTree>(() => serverObsidianApi.tree(panelId, token, id), [panelId, token, id], { enabled: !!id && !missing });
  const tree = useKept(readTree.data, `${panelId}:${id}`);
  const mode = own.editorMode ?? "edit", fontSize = own.fontSize ?? 14;
  const close = () => setDialog(null);
  const reload = async () => { await Promise.all([read.reload(), id && !missing ? readTree.reload() : null]); };

  const prefer = async (update: EditorPreferences) => {
    setChanges(old => ({ ...old, ...update })); setSaved(false);
    const response = await callServerApi(panelId, token, "PATCH", "/api/obsidian/preferences", update);
    if (response.ok) setSaved(true); else notify(response.error || nativeText("No se pudieron guardar las preferencias"), true);
  };
  /** Leaves the open note, asking first when it has changes. */
  const leave = (go: () => void) => { if (dirty.current) setLeaving({ go }); else go(); };
  const show = (next: OpenNote | null) => { revision.current++; dirty.current = false; setNote(next); setPane(next ? "editor" : "tree"); };
  const fetchNote = async (path: string, line?: number) => {
    const started = revision.current;
    const response = await serverObsidianApi.readNote(panelId, token, id, path);
    if (revision.current !== started) return;
    const data = unwrap<{ path?: string; content?: string; canWrite?: boolean }>(response);
    if (!response.ok) notify(response.error || nativeText("No se pudo abrir la nota"), true);
    else show({ path: data?.path ?? path, content: data?.content ?? "", canWrite: data?.canWrite !== false, line });
  };
  const open = (path: string, line?: number) => { if (path === note?.path && !line) setPane("editor"); else leave(() => void fetchNote(path, line)); };
  const today = () => leave(async () => {
    const response = await callServerApi(panelId, token, "GET", `/api/obsidian/vaults/${encodeURIComponent(id)}/daily/today`);
    const data = unwrap<{ path: string; exists?: boolean; content?: string; canWrite?: boolean }>(response);
    if (!response.ok || !data) notify(response.error || nativeText("No se pudo abrir la nota"), true);
    else show({ path: data.path, content: data.content ?? "", canWrite: data.canWrite !== false, isNew: !data.exists });
  });
  const choose = (next: string) => { if (next !== id) leave(() => { setVaultId(next); show(null); void prefer({ lastVaultId: next }); }); };
  const follow = (target: string) => {
    const { name, note: found } = linkedNote(target, listOf(tree?.notes));
    if (found) open(found.path); else if (name) notify(nativeText("Nota \"{name}\" no encontrada en el vault", { name }), true);
  };
  const analyze = context?.openModule && context.canAsk !== false && vault && note ? () => {
    context.openModule!("assistant");
    void askAssistant(panelId, token, nativeText("Estoy trabajando en mi vault de Obsidian \"{vaultName}\" (ruta del vault en el servidor: {vaultPath}) desde el módulo Obsidian de LUXIPANEL, y quiero trabajar la nota \"{notePath}\".\n\nUsa tus herramientas obsidian.* (leer/buscar/crear/enlazar notas del vault) para:\n1. Leer la nota y resumir sus puntos clave.\n2. Revisar sus enlaces [[wikilink]] salientes y sus backlinks.\n3. Proponer mejoras de contenido, estructura y nuevos enlaces hacia otras notas relacionadas del vault.\n\nPregúntame antes de aplicar cualquier cambio sobre las notas.", { vaultName: vault.name, vaultPath: vault.path, notePath: note.path }), "prefill");
  } : undefined;

  const change = async (op: () => ReturnType<typeof callServerApi>, failure: string, message: string) => {
    const result = await runServerMutation(panelId, token, op);
    if (!result.ok) throw errorOf(result.error, failure);
    close(); notify(nativeText(message)); await readTree.reload();
  };
  const post = (path: string, body: unknown) => callServerApi(panelId, token, "POST", `/api/obsidian/vaults/${encodeURIComponent(id)}${path}`, body);
  const settingsPages = [
    { key: "appearance", label: nativeText("Apariencia"), content: <Appearance mode={mode} fontSize={fontSize} saved={saved} onChange={update => void prefer(update)} /> },
    { key: "shortcuts", label: nativeText("Atajos"), content: <Shortcuts /> },
    ...(admin ? [
      { key: "vaults", label: nativeText("Bóvedas"), content: <Vaults panelId={panelId} token={token} vaults={vaults} loading={read.loading} notify={notify} onNew={() => setDialog({ kind: "vault" })} onOpen={item => choose(item.id)} onChanged={() => void read.reload()} /> },
      { key: "ai", label: nativeText("Integración IA"), content: <AiIntegration panelId={panelId} token={token} vault={vault} notify={notify} onChanged={() => void read.reload()} /> },
    ] : []),
  ];
  const empty = (title: string, text: string, action?: React.ReactNode) => <View style={{ alignItems: "center", gap: 8, paddingVertical: 36 }}>
    <Ti name="notebook" size={34} color={tokens.textMuted} />
    <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{nativeText(title)}</Text>
    <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{nativeText(text)}</Text>
    {action}
  </View>;

  return <>
    <ServerModuleScreen title="Obsidian" onBack={() => leave(onBack)} settingsPages={settingsPages} guardCode={read.guardCode} error={read.error} onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={read.loading || readTree.loading}>
      {read.data && !vaults.length ? empty("Sin vaults registrados", admin ? "Crea o registra un vault de Obsidian para empezar a trabajar tus notas en el servidor." : "Pide a un administrador que registre un vault en este servidor.",
        admin ? <Button icon={<Ti name="plus" />} label={nativeText("Nuevo vault")} onPress={() => setDialog({ kind: "vault" })} /> : null) : <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Bóvedas")} value={id} onChange={choose} options={vaults.map(item => ({ value: item.id, label: `${item.name}${item.noteCount != null ? nativeText(" · {count} notas", { count: item.noteCount }) : ""}${item.exists === false ? " ⚠" : ""}` }))} />
          <StatusBadge tone={missing ? "warning" : !vault ? "neutral" : canWrite ? "success" : "info"} label={nativeText(read.data ? vaultStatus(vault) : "Cargando…")} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button size="sm" icon={<Ti name="file-plus" />} label={nativeText("Nueva nota")} disabled={!canWrite} onPress={() => leave(() => setDialog({ kind: "note" }))} />
          <Button size="sm" variant="secondary" icon={<Ti name="calendar" />} label={nativeText("Nota de hoy")} disabled={!vault || missing} onPress={today} />
          <Button size="sm" variant="secondary" icon={<Ti name="pencil-plus" />} label={nativeText("Entrada rápida")} disabled={!canWrite} onPress={() => leave(() => setDialog({ kind: "daily" }))} />
        </View>
        {narrow ? <SegmentedControl fill value={pane} onChange={setPane} items={[{ key: "tree", label: nativeText("Notas") }, { key: "editor", label: nativeText("Editor") }]} /> : null}
        <ModuleSplitLayout sidebar={<View style={{ display: narrow && pane !== "tree" ? "none" : "flex" }}>
          {vault ? <NoteTree key={id} panelId={panelId} token={token} vaultId={id} tree={missing ? { folders: [], notes: [] } : tree} loading={readTree.loading} active={note?.path} canWrite={canWrite}
            error={missing ? nativeText("La carpeta del vault no existe en el servidor ({path}). Desregístralo o restaura la carpeta.", { path: vault.path }) : readTree.error}
            onOpen={open} onNewNote={() => leave(() => setDialog({ kind: "note" }))} onNewFolder={() => setDialog({ kind: "folder" })} onRename={path => setDialog({ kind: "rename", path })} onDelete={path => setDialog({ kind: "delete", path })} /> : null}
        </View>}>
          <View style={{ display: narrow && pane !== "editor" ? "none" : "flex" }}>
            {note ? <NoteEditor key={`${id}:${revision.current}`} panelId={panelId} token={token} vaultId={id} note={note} mode={mode} fontSize={fontSize} notify={notify} onMode={next => void prefer({ editorMode: next })} onDirty={value => { dirty.current = value; }}
              onCreated={() => void readTree.reload()} onOpenPath={open} onWikilink={follow} onAnalyze={analyze} /> : empty("Selecciona una nota", "El contenido de la nota aparecerá aquí para editarlo.")}
          </View>
        </ModuleSplitLayout>
      </>}
      {dialog?.kind === "vault" ? <VaultDrawer panelId={panelId} token={token} notify={notify} onClose={close} onSaved={next => { close(); if (next) leave(() => { setVaultId(next); show(null); }); void read.reload(); }} /> : null}
      {dialog?.kind === "note" ? <PathDrawer title="Nueva nota" label="Ruta relativa dentro del vault (ej: Ideas/Mi nota.md)" onClose={close} onSave={async value => {
        const path = newNotePath(value);
        await change(() => serverObsidianApi.writeNote(panelId, token, id, path, ""), "No se pudo crear la nota", "Nota creada");
        await fetchNote(path);
      }} /> : null}
      {dialog?.kind === "folder" ? <PathDrawer title="Nueva carpeta" label="Ruta relativa dentro del vault (ej: Proyectos/2026)" onClose={close} onSave={value => change(() => post("/folders", { path: newFolderPath(value) }), "No se pudo crear la carpeta", "Carpeta creada")} /> : null}
      {dialog?.kind === "rename" ? <PathDrawer title="Renombrar nota" label="Nueva ruta relativa" initial={dialog.path} onClose={close} onSave={async value => {
        const from = dialog.path, to = newFolderPath(value);
        if (to === from) { close(); return; }
        await change(() => post("/note/rename", { from, to }), "No se pudo renombrar la nota", "Nota renombrada");
        // Same editor with its text: only the address of the note changes.
        if (note?.path === from) { if (dirty.current) setNote({ ...note, path: to }); else await fetchNote(to); }
      }} /> : null}
      {dialog?.kind === "daily" ? <DailyDrawer onClose={close} onSave={async (content, date) => {
        let path = "";
        await change(async () => { const response = await serverObsidianApi.dailyNote(panelId, token, id, content, date); path = unwrap<{ path?: string }>(response)?.path ?? ""; return response; }, "No se pudo añadir la entrada.", "Entrada añadida.");
        if (path) await fetchNote(path);
      }} /> : null}
      <ConfirmDialog visible={dialog?.kind === "delete"} danger title={nativeText("Eliminar nota")} message={nativeText("¿Eliminar la nota \"{path}\"? Esta acción no se puede deshacer.", { path: dialog?.kind === "delete" ? dialog.path : "" })} confirmLabel={nativeText("Eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={close}
        onConfirm={async () => {
          const path = dialog?.kind === "delete" ? dialog.path : "";
          await change(() => serverObsidianApi.deleteNote(panelId, token, id, path), "No se pudo eliminar la nota", "Nota eliminada");
          if (note?.path === path) show(null);
        }} />
      <ConfirmDialog visible={!!leaving} danger title={nativeText("Cambios sin guardar")} message={nativeText("Hay cambios sin guardar en la nota actual. ¿Descartarlos?")} confirmLabel={nativeText("Descartar")} cancelLabel={nativeText("Seguir editando")} onCancel={() => setLeaving(null)}
        onConfirm={() => { const go = leaving!.go; setLeaving(null); go(); }} />
    </ServerModuleScreen>
    {notice}
  </>;
}

function PathDrawer({ title, label, initial = "", onClose, onSave }: { title: string; label: string; initial?: string; onClose: () => void; onSave: (value: string) => Promise<void> }) {
  const [value, setValue] = useState(initial);
  return <FormDrawer visible onClose={onClose} title={nativeText(title)} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Aceptar")} disabled={!newFolderPath(value)} onSubmit={() => onSave(value)} />}>
    <Field label={nativeText(label)}><Input value={value} onChangeText={setValue} autoCapitalize="none" autoCorrect={false} /></Field>
  </FormDrawer>;
}

/** The date is optional; without it the entry goes to the note of today. */
function DailyDrawer({ onClose, onSave }: { onClose: () => void; onSave: (content: string, date?: string) => Promise<void> }) {
  const tokens = useTokens();
  const [content, setContent] = useState(""), [date, setDate] = useState("");
  const save = async () => {
    if (!content.trim()) throw errorOf(undefined, "Escribe una entrada antes de añadirla.");
    await onSave(content.trim(), date.trim() || undefined);
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Entrada rápida")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Añadir entrada")} onSubmit={save} />}>
    <Text style={{ color: tokens.textMuted, fontSize: 13, marginBottom: 12 }}>{nativeText("Añade texto al final de la nota de hoy.")}</Text>
    <Field label={nativeText("Entrada rápida")}><Input value={content} onChangeText={setContent} multiline textAlignVertical="top" style={{ minHeight: 140 }} /></Field>
    <Field label={nativeText("Fecha (opcional)")}><Input value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" autoCorrect={false} /></Field>
  </FormDrawer>;
}
