// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Copies kept before each change, versions of one file and comparison of two folders. */
import React, { useState } from "react";
import { View } from "react-native";
import { FolderPicker } from "../../../components/server/FolderPicker";
import { Field } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { IconAction, usePages } from "../module-kit";
import { DiffDrawer, type DiffRequest } from "./DiffView";
import { FileCard, icon, Note, Pill, readText, Row, saveToPhone, useFiles, useLoad, type DrawerProps } from "./files-ui";
import { baseName, fmtBytes, query, type Snapshot } from "./files-types";

type SnapshotDiff = { path?: string; before?: string; after?: string };
const snapshotPath = (id: string, action = "") => `/api/files/snapshots/${encodeURIComponent(id)}${action}`;

export function HistoryDrawer({ panelId, token, path, onClose, onChanged }: DrawerProps & { path?: string }) {
  const { t, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const list = useLoad(async () => { const data = await read<Snapshot[]>(`/api/files/snapshots?${query({ path })}`, t("No se pudo cargar el historial")); return Array.isArray(data) ? data : []; }, [path]);
  const [diff, setDiff] = useState<DiffRequest | null>(null);
  const rows = list.data ?? [], pages = usePages(rows, 6);
  const operations: Record<string, string> = { edit: t("Edición"), delete: t("Borrado"), move: t("Movido"), replace: t("Reemplazo"), copy: t("Copia"), chmod: t("Permisos"), restore: t("Restauración") };
  return <><FormDrawer visible onClose={onClose} title={t("Historial de cambios")} language={language}>
    <Row><View style={{ flex: 1 }}><Note>{path || t("Todos los cambios recientes")}</Note></View><IconAction icon="refresh" label={t("Actualizar")} disabled={list.loading} onPress={() => void list.reload()} /></Row>
    <Note>{t("LUXIPANEL guarda un mini-respaldo automático antes de cada edición, borrado, movimiento o reemplazo.")}</Note>
    {list.error ? <Note danger>{list.error}</Note> : !list.data ? <ModuleLoading label={t("Cargando historial…")} /> : !rows.length ? <Note>{t("Sin cambios respaldados todavía.")}</Note> : pages.slice.map(item => {
      const name = baseName(item.path ?? item.id), when = item.capturedAt ?? item.createdAt, stored = item.kind === "file" || item.kind === "dir";
      return <FileCard key={item.id} name={name} path={item.path} badge={item.kind === "dir" ? <Pill kind="sky" label={t("carpeta")} /> : item.kind === "absent" ? <Pill kind="neutral" label={t("no existía")} /> : item.kind === "skipped" ? <Pill kind="warn" label={t("sin respaldo")} /> : null}
        detail={[operations[item.op ?? ""] ?? item.op, when ? new Date(when).toLocaleString(language) : "", stored && item.sizeBytes ? fmtBytes(item.sizeBytes) : ""].filter(Boolean).join(" · ")}>
        <Row end>
          {item.kind === "skipped" ? null : <Button size="sm" variant="secondary" label={t("Restaurar")} onPress={() => ask({ title: t("Restaurar cambio"), message: t("¿Restaurar \"{name}\" a esta versión? Se respaldará el estado actual antes de restaurar.", { name }), confirmLabel: t("Restaurar"), run: async () => { await send("POST", snapshotPath(item.id, "/restore"), undefined, t("No se pudo restaurar")); notify(t("Cambio restaurado")); onChanged?.(); void list.reload(); } })} />}
          {item.kind === "file" ? <Button size="sm" variant="secondary" disabled={busy} label={t("Comparar")} onPress={() => void attempt(async () => { const data = await read<SnapshotDiff>(snapshotPath(item.id, "/diff"), t("No se pudo comparar")); setDiff({ title: data?.path ?? item.path ?? name, before: data?.before ?? "", after: data?.after ?? "" }); })} /> : null}
          {stored ? <Button size="sm" variant="secondary" disabled={busy} label={t("Descargar")} onPress={() => void attempt(() => saveToPhone(panelId, token, snapshotPath(item.id, "/download"), item.kind === "dir" ? `${name}.tar.gz` : name))} /> : null}
          <Button size="sm" variant="danger" label={t("Eliminar")} onPress={() => ask({ title: t("Eliminar respaldo"), message: t("¿Eliminar este punto de respaldo?"), confirmLabel: t("Eliminar"), run: async () => { await send("DELETE", snapshotPath(item.id), undefined, t("No se pudo eliminar")); notify(t("Respaldo eliminado")); void list.reload(); } })} />
        </Row>
      </FileCard>;
    })}
    {pages.total > 1 ? <Row><View style={{ flex: 1 }}><Note>{t("{from}–{to} de {total}", { from: (pages.page - 1) * 6 + 1, to: Math.min(rows.length, pages.page * 6), total: rows.length })}</Note></View>
      <IconAction icon="chevron-left" label={t("Anterior")} disabled={pages.page <= 1} onPress={() => pages.setPage(pages.page - 1)} /><Note>{t("Página {page} de {pages}", { page: pages.page, pages: pages.total })}</Note><IconAction icon="chevron-right" label={t("Siguiente")} disabled={pages.page >= pages.total} onPress={() => pages.setPage(pages.page + 1)} /></Row> : null}
  </FormDrawer>
    {diff ? <DiffDrawer request={diff} onClose={() => setDiff(null)} /> : null}{node}</>;
}

type Version = { source: "git" | "snapshot"; date: string; label: string; author?: string; subject?: string; rev?: string; snapshotId?: string; kind?: string };
export function VersionsDrawer({ panelId, token, path, onClose, onChanged }: DrawerProps & { path: string }) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const history = useLoad(() => read<{ entries?: Version[]; gitRoot?: string | null }>(`/api/files/history?${query({ path })}`, t("No se pudo cargar el historial")), [path]);
  const [diff, setDiff] = useState<DiffRequest | null>(null);
  const failure = t("No se pudo leer esa versión");
  const revision = async (rev: string) => (await read<{ content?: string }>(`/api/files/history/git-show?${query({ path, rev })}`, failure))?.content ?? "";
  const compare = (label: string, load: () => Promise<string>) => void attempt(async () => {
    const before = await load(), after = await readText(panelId, token, path, "").catch(() => "");
    setDiff({ title: `${path} (${label})`, before, after });
  });
  const entries = history.data?.entries ?? [];
  return <><FormDrawer visible onClose={onClose} title={t("Versiones del archivo")} language={language}>
    <Note>{path}</Note>
    {history.error ? <Note danger>{history.error}</Note> : !history.data ? <ModuleLoading label={t("Cargando historial…")} /> : <>
      {history.data.gitRoot ? <Note>{t("Repositorio Git:")} {history.data.gitRoot}</Note> : null}
      {!entries.length ? <Note>{t("Sin versiones registradas todavía.")}</Note> : entries.map((item, index) => {
        const when = new Date(item.date).toLocaleString(language), rev = item.rev ?? "", short = rev.slice(0, 8), id = item.snapshotId ?? "";
        return item.source === "git" ? <FileCard key={`g${rev}${index}`} leading={<Ti name="git-commit" size={15} color={tokens.brand} />} name={item.subject || "(commit)"} detail={[item.author, when, short].filter(Boolean).join(" · ")}>
          <Row end><Button size="sm" variant="secondary" disabled={busy} label={t("Ver diff")} onPress={() => compare(short, () => revision(rev))} />
            <Button size="sm" variant="secondary" disabled={busy} label={t("Restaurar")} onPress={() => void attempt(async () => {
              const content = await revision(rev);
              ask({ title: t("Restaurar versión Git"), message: t("¿Restaurar el archivo a la versión {rev}? Se respaldará el estado actual antes.", { rev: short }), confirmLabel: t("Restaurar"), run: async () => { await send("PUT", "/api/files/write", { path, content }, t("No se pudo restaurar")); notify(t("Archivo restaurado a la versión Git")); onChanged?.(); } });
            })} /></Row>
        </FileCard> : <FileCard key={`s${id}${index}`} leading={<Ti name="camera" size={15} color={tokens.textMuted} />} name={item.label} detail={when}>
          <Row end>
            {item.kind === "file" ? <Button size="sm" variant="secondary" disabled={busy} label={t("Comparar")} onPress={() => compare("snapshot", async () => (await read<SnapshotDiff>(snapshotPath(id, "/diff"), t("No se pudo comparar")))?.before ?? "")} /> : null}
            <Button size="sm" variant="secondary" label={t("Restaurar")} onPress={() => ask({ title: t("Restaurar snapshot"), message: t("¿Restaurar este snapshot? Se respaldará el estado actual antes."), confirmLabel: t("Restaurar"), run: async () => { await send("POST", snapshotPath(id, "/restore"), undefined, t("No se pudo restaurar")); notify(t("Snapshot restaurado")); onChanged?.(); void history.reload(); } })} />
            {item.kind === "file" || item.kind === "dir" ? <Button size="sm" variant="secondary" disabled={busy} label={t("Descargar")} onPress={() => void attempt(() => saveToPhone(panelId, token, snapshotPath(id, "/download"), baseName(path)))} /> : null}
          </Row>
        </FileCard>;
      })}
    </>}
  </FormDrawer>
    {diff ? <DiffDrawer request={diff} onClose={() => setDiff(null)} /> : null}{node}</>;
}

type Difference = { path: string; status: "added" | "removed" | "modified"; fromPath: string; toPath: string };
type Comparison = { entries?: Difference[]; counts?: { added: number; removed: number; modified: number; same: number }; truncated?: boolean };
export function CompareDrawer({ panelId, token, dir, onClose, onChanged }: DrawerProps & { dir: string }) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const [from, setFrom] = useState(dir), [to, setTo] = useState(""), [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [data, setData] = useState<Comparison | null>(null), [ignored, setIgnored] = useState<string[]>([]), [diff, setDiff] = useState<DiffRequest | null>(null);
  const run = () => void attempt(async () => {
    if (!from.trim() || !to.trim()) throw new Error(t("Indica ambas carpetas"));
    setData(await read<Comparison>(`/api/files/compare?${query({ from: from.trim(), to: to.trim() })}`, t("No se pudo comparar"), undefined, 600_000)); setIgnored([]);
  });
  const copy = (source: string, target: string) => ask({ title: t("Copiar archivo"), message: t("¿Copiar\n{src}\n→\n{dst}?", { src: source, dst: target }), confirmLabel: t("Copiar"), danger: false, run: async () => { await send("POST", "/api/files/copy", { from: source, to: target }, t("No se pudo copiar (¿existe la carpeta destino?)")); notify(t("Archivo copiado")); onChanged?.(); } });
  const side = (which: "from" | "to", label: string, value: string, set: (text: string) => void) => <Field label={label}><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Input value={value} onChangeText={set} placeholder={t("Selecciona una carpeta…")} autoCapitalize="none" autoCorrect={false} /></View><Button variant="secondary" label={t("Examinar")} onPress={() => setPicking(which)} /></View></Field>;
  const counts = data?.counts, entries = (data?.entries ?? []).filter(item => !ignored.includes(item.path)), pages = usePages(entries, 25);
  return <><FormDrawer visible onClose={onClose} title={t("Comparar carpetas")} language={language}>
    {side("from", t("Versión de origen"), from, setFrom)}
    {side("to", t("Contra (to)"), to, setTo)}
    <Button label={t("Comparar")} icon={icon("git-compare")} loading={busy} onPress={run} />
    {!data ? <Note>{busy ? t("Comparando (hash de cada archivo)…") : t("Indica dos carpetas y pulsa Comparar.")}</Note> : <>
      {counts ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}><Text style={{ color: tokens.success }}>+{counts.added} {t("nuevos")}</Text> · <Text style={{ color: tokens.warning }}>~{counts.modified} {t("modificados")}</Text> · <Text style={{ color: tokens.danger }}>−{counts.removed} {t("eliminados")}</Text> · {counts.same} {t("iguales")}{data.truncated ? ` · ${t("lista recortada")}` : ""}</Text> : null}
      {!data.entries?.length ? <Note>{t("✓ Sin diferencias.")}</Note> : pages.slice.map(item => <FileCard key={item.path} name={`${item.status === "added" ? "+" : item.status === "removed" ? "−" : "~"} ${item.path}`}>
        <Row end>
          {item.status === "modified" ? <Button size="sm" variant="secondary" disabled={busy} label={t("Ver diff")} onPress={() => void attempt(async () => {
            const failure = t("No se pudo leer alguno de los archivos (¿binario?)");
            const [before, after] = await Promise.all([readText(panelId, token, item.fromPath, failure), readText(panelId, token, item.toPath, failure)]).catch(() => { throw new Error(failure); });
            setDiff({ title: item.toPath, before, after });
          })} /> : null}
          {item.status !== "added" ? <Button size="sm" variant="secondary" label={t("Copiar → contra")} onPress={() => copy(item.fromPath, item.toPath)} /> : null}
          {item.status !== "removed" ? <Button size="sm" variant="secondary" label={t("Copiar ← base")} onPress={() => copy(item.toPath, item.fromPath)} /> : null}
          <Button size="sm" variant="ghost" label={t("Ignorar")} onPress={() => setIgnored(old => [...old, item.path])} />
        </Row>
      </FileCard>)}
      {pages.total > 1 ? <Row end><IconAction icon="chevron-left" label={t("Anterior")} disabled={pages.page <= 1} onPress={() => pages.setPage(pages.page - 1)} /><Note>{t("Página {page} de {pages}", { page: pages.page, pages: pages.total })}</Note><IconAction icon="chevron-right" label={t("Siguiente")} disabled={pages.page >= pages.total} onPress={() => pages.setPage(pages.page + 1)} /></Row> : null}
    </>}
  </FormDrawer>
    {picking ? <FolderPicker visible panelId={panelId} token={token} title={t("Seleccionar carpeta")} initialPath={(picking === "from" ? from : to) || dir} onClose={() => setPicking(null)} onPick={path => picking === "from" ? setFrom(path) : setTo(path)} /> : null}
    {diff ? <DiffDrawer request={diff} onClose={() => setDiff(null)} /> : null}{node}</>;
}
