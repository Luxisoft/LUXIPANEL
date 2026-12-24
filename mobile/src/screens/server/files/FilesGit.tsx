// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { Checkbox, ConfirmDialog, DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { IconAction, usePages } from "../module-kit";
import { DiffDrawer, type DiffRequest } from "./DiffView";
import { FileCard, icon, Note, Pill, Row, useFiles, useLoad, type DrawerProps } from "./files-ui";
import { gitStatusKey, query, type GitCredential, type GitFile, type GitStatus, type GitStatusKey } from "./files-types";
import { cloneRequest, extensionOf, filterGitFiles, NO_EXTENSION } from "./git-logic";

type Credentials = { enabled?: boolean; credentials?: GitCredential[] };
const LONG = 10 * 60_000;

export function FilesGit({ panelId, token, dir, onClose, onChanged, onOpenFolder }: DrawerProps & { dir: string; onOpenFolder: (path: string) => void }) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const module = useContext(NativeModuleContext);
  const status = useLoad(() => read<GitStatus>(`/api/files/git/status?${query({ path: dir })}`), [dir]);
  const credentials = useLoad(() => read<Credentials>("/api/files/git/credentials"), []);
  const [branch, setBranch] = useState(""), [fresh, setFresh] = useState(""), [message, setMessage] = useState(""), [all, setAll] = useState(true);
  const [text, setText] = useState(""), [kind, setKind] = useState<"" | GitStatusKey>(""), [extension, setExtension] = useState("");
  const [cloning, setCloning] = useState(false), [discarding, setDiscarding] = useState(false), [clean, setClean] = useState(false), [diff, setDiff] = useState<DiffRequest | null>(null);
  const data = status.data, files = data?.files ?? [], root = data?.root ?? dir;
  useEffect(() => { if (data?.branch) setBranch(data.branch); }, [data?.branch]);
  const shown = useMemo(() => filterGitFiles(files, { text, status: kind, extension }), [files, text, kind, extension]);
  const pages = usePages(shown, 10);
  useEffect(() => { pages.setPage(1); }, [text, kind, extension]);
  const names: Record<GitStatusKey, string> = { new: t("nuevo"), added: t("añadido"), deleted: t("eliminado"), renamed: t("renombrado"), modified: t("modificado") };
  const post = async (action: string, body: object, done: string, failure: string) => {
    const reply = await send<{ message?: string }>("POST", `/api/files/git/${action}`, { path: root, ...body }, failure);
    notify((action === "deploy" || action === "pull" || action === "push") && reply?.message ? reply.message.slice(0, 80) : done);
    if (action !== "branch") onChanged?.();
    await status.reload();
  };
  const commit = () => void attempt(async () => {
    if (!message.trim()) throw new Error(t("Escribe un mensaje de commit"));
    await post("commit", { message: message.trim(), all }, t("Commit creado"), t("No se pudo hacer commit"));
    setMessage("");
  });
  const showDiff = (file: GitFile) => void attempt(async () => {
    if (!data?.head) throw new Error(t("Sin HEAD para comparar"));
    const path = `${root.replace(/\/+$/, "")}/${file.path}`;
    // A file missing on one side is shown as added or deleted.
    const content = (route: string) => read<{ content?: string } | string>(route).then(value => typeof value === "string" ? value : value?.content ?? "", () => "");
    const [before, after] = await Promise.all([content(`/api/files/history/git-show?${query({ path, rev: data.head })}`), content(`/api/files/read?${query({ path })}`)]);
    setDiff({ title: t("{file} (HEAD ↔ actual)", { file: file.path }), before, after });
  });
  const count = credentials.data?.enabled !== false ? credentials.data?.credentials?.length ?? 0 : 0;
  const branches = [...new Set([...(data?.branches ?? []), ...(data?.branch ? [data.branch] : [])])];
  const cloneButton = (label: string) => <Button size="sm" variant="secondary" icon={icon("download")} label={label} onPress={() => setCloning(true)} />;
  return <><FormDrawer visible onClose={onClose} title={t("Git")} language={language}>
    <Row><Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{root}</Text><IconAction icon="refresh" label={t("Actualizar")} disabled={status.loading} onPress={() => void status.reload()} /></Row>
    {status.error ? <Note danger>{status.error}</Note> : null}
    {!data ? status.loading ? <ModuleLoading label={t("Consultando estado…")} /> : cloneButton(t("Clonar un repositorio aquí")) : !data.isRepo ? <View style={{ gap: 12, alignItems: "flex-start" }}>
      <Note>{t("No hay un repositorio Git en esta carpeta ni en sus carpetas padre")}</Note>{cloneButton(t("Clonar un repositorio aquí"))}
    </View> : <>
      <Row><Ti name="git-branch" size={16} color={tokens.brand} /><Text style={{ color: tokens.textPrimary, fontWeight: "700" }}>{data.branch || "—"}</Text>
        {data.ahead || data.behind ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>↑{data.ahead ?? 0} ↓{data.behind ?? 0}</Text> : null}</Row>
      <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Select value={branch} onChange={setBranch} options={branches.map(value => ({ value, label: value }))} /></View>
        <Button variant="secondary" disabled={busy || !branch || branch === data.branch} label={t("Cambiar")} onPress={() => void attempt(() => post("checkout", { branch }, t("Rama cambiada a {branch}", { branch }), t("No se pudo cambiar de rama")))} /></View>
      <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Input value={fresh} onChangeText={setFresh} placeholder={t("nueva-rama")} autoCapitalize="none" autoCorrect={false} /></View>
        <Button variant="secondary" disabled={busy || !fresh.trim()} label={t("Crear rama")} onPress={() => void attempt(async () => { const name = fresh.trim(); await post("branch", { branch: name }, t("Rama \"{name}\" creada", { name }), t("No se pudo crear la rama")); setFresh(""); })} /></View>
      <Row>
        <Button size="sm" variant="secondary" icon={icon("arrow-down")} disabled={busy} label={t("Traer cambios")} onPress={() => void attempt(() => post("pull", {}, t("Pull completado"), t("No se pudo {action}", { action: "pull" })))} />
        <Button size="sm" variant="secondary" icon={icon("arrow-up")} disabled={busy} label={t("Enviar cambios")} onPress={() => void attempt(() => post("push", {}, t("Push completado"), t("No se pudo {action}", { action: "push" })))} />
        <Button size="sm" variant="secondary" icon={icon("upload")} disabled={busy || !branch} label={t("Desplegar")} onPress={() => ask({ title: t("Deploy desde rama"), message: t("¿Desplegar la rama \"{branch}\"? Cambia a esa rama y hace pull (fast-forward).", { branch }), confirmLabel: t("Desplegar"), danger: false, run: () => post("deploy", { branch }, t("Deploy completado"), t("No se pudo desplegar")) })} />
        {cloneButton(t("Clonar"))}
        {credentials.data && module?.openModule ? <Button size="sm" variant={count ? "ghost" : "secondary"} icon={icon("key")} label={count ? t("Credenciales ({n})", { n: count }) : t("Configurar credenciales")} onPress={() => module.openModule!("settings", "credentials:git")} /> : null}
      </Row>
      <View style={{ gap: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 12 }}>
        <Input value={message} onChangeText={setMessage} placeholder={t("Mensaje del commit…")} />
        <Checkbox value={all} onChange={setAll} label={t("Incluir todos los cambios (add -A)")} />
        <Row end><Button size="sm" variant="danger" disabled={busy || !files.length} label={t("Descartar todo")} onPress={() => { setClean(false); setDiscarding(true); }} /><Button size="sm" loading={busy} disabled={!message.trim()} label={t("Confirmar cambios")} onPress={commit} /></Row>
      </View>
      {!files.length ? <Note>{t("✓ Sin cambios en el árbol de trabajo.")}</Note> : <>
        <Input draft={false} value={text} onChangeText={setText} placeholder={t("Buscar archivo…")} autoCapitalize="none" autoCorrect={false} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}><Select value={kind} onChange={value => setKind(value as "" | GitStatusKey)} placeholder={t("Todos los estados")} options={[{ value: "", label: t("Todos los estados") }, ...[...new Set(files.map(gitStatusKey))].map(value => ({ value, label: names[value] }))]} /></View>
          <View style={{ flex: 1 }}><Select value={extension} onChange={setExtension} placeholder={t("Todos los tipos")} options={[{ value: "", label: t("Todos los tipos") }, ...[...new Set(files.map(file => extensionOf(file.path)))].sort().map(value => ({ value: value || NO_EXTENSION, label: value ? `.${value}` : t("(sin extensión)") }))]} /></View>
        </View>
        <Row><View style={{ flex: 1 }}><Note>{t("{n} archivo(s)", { n: shown.length })}</Note></View>{shown.length ? <Note>{t("{from}–{to} de {n}", { from: (pages.page - 1) * pages.size + 1, to: Math.min(shown.length, pages.page * pages.size), n: shown.length })}</Note> : null}</Row>
        {!shown.length ? <Note>{t("No hay archivos que coincidan con el filtro.")}</Note> : pages.slice.map(file => {
          const state = gitStatusKey(file);
          return <FileCard key={file.path} name={file.path} badge={<Pill kind={state === "new" || state === "added" ? "ok" : state === "deleted" ? "danger" : "warn"} label={names[state]} />}>
            <Row end>{file.untracked ? null : <Button size="sm" variant="secondary" disabled={busy} label={t("Diff")} onPress={() => showDiff(file)} />}
              <Button size="sm" variant="danger" label={t("Descartar")} onPress={() => ask({ title: t("Descartar archivo"), message: t("¿Descartar los cambios de \"{file}\"? Irreversible.", { file: file.path }), confirmLabel: t("Descartar"), run: () => post("discard", { paths: [file.path] }, t("Cambios descartados"), t("No se pudo descartar")) })} /></Row>
          </FileCard>;
        })}
        {pages.total > 1 ? <Row end><IconAction icon="chevron-left" label={t("Anterior")} disabled={pages.page <= 1} onPress={() => pages.setPage(pages.page - 1)} /><Note>{t("Página {p} de {t}", { p: pages.page, t: pages.total })}</Note><IconAction icon="chevron-right" label={t("Siguiente")} disabled={pages.page >= pages.total} onPress={() => pages.setPage(pages.page + 1)} /></Row> : null}
      </>}
    </>}
  </FormDrawer>
    {cloning ? <CloneDrawer panelId={panelId} token={token} dir={dir} credentials={credentials.data?.credentials ?? []} onClose={() => setCloning(false)} onDone={path => { setCloning(false); onClose(); onOpenFolder(path); }} /> : null}
    {discarding ? <ConfirmDialog visible title={t("Descartar todo")} message={t("¿Descartar TODOS los cambios del árbol de trabajo? Es irreversible (vuelve a HEAD).")} confirmLabel={t("Descartar todo")} cancelLabel={t("Cancelar")} onCancel={() => setDiscarding(false)}
      onConfirm={async () => { await post("discard", clean ? { clean: true } : {}, t("Cambios descartados"), t("No se pudo descartar")); setDiscarding(false); }}><Checkbox value={clean} onChange={setClean} label={t("Eliminar también los archivos nuevos")} /></ConfirmDialog> : null}
    {diff ? <DiffDrawer request={diff} onClose={() => setDiff(null)} /> : null}
    {node}</>;
}

function CloneDrawer({ panelId, token, dir, credentials, onClose, onDone }: { panelId: string; token: string; dir: string; credentials: GitCredential[]; onClose: () => void; onDone: (path: string) => void }) {
  const { t, language, send } = useFiles(panelId, token);
  const [url, setUrl] = useState(""), [dest, setDest] = useState(`${dir.replace(/\/+$/, "")}/`), [branch, setBranch] = useState(""), [credential, setCredential] = useState("");
  const submit = async () => {
    if (!url.trim() || !dest.trim()) throw new Error(t("Indica URL y carpeta destino"));
    const body = cloneRequest(url, dest, branch, credential);
    const data = await send<{ dest?: string }>("POST", "/api/files/git/clone", body, t("No se pudo clonar"), LONG);
    onDone(data?.dest || body.dest);
  };
  return <FormDrawer visible onClose={onClose} title={t("Clonar repositorio")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={t("Clonar")} disabled={!url.trim() || !dest.trim()} />}>
    <Field label={t("URL del repositorio")}><Input value={url} onChangeText={setUrl} placeholder="https://github.com/owner/repo.git" autoCapitalize="none" autoCorrect={false} keyboardType="url" /></Field>
    <Field label={t("Carpeta destino")}><Input value={dest} onChangeText={setDest} placeholder={t("/ruta/destino")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Rama (opcional)")}><Input value={branch} onChangeText={setBranch} placeholder="main" autoCapitalize="none" autoCorrect={false} /></Field>
    {credentials.length ? <Field label={t("Credencial (opcional)")}><Select value={credential} onChange={setCredential} placeholder="—" options={[{ value: "", label: "—" }, ...credentials.map(item => ({ value: item.id, label: [item.label, item.host].filter(Boolean).join(" · ") || item.id }))]} /></Field> : null}
    <Note>{t("Si el repo es privado, añade primero una credencial para su host (botón Credenciales del panel Git).")}</Note>
  </FormDrawer>;
}
