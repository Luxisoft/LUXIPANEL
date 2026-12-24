// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Small forms of the Files module: names, copy, owner, archives, sharing and tags. */
import React, { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ConfirmDialog, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { sendToServer } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { withAlpha } from "../../../theme/colors";
import { useModuleText } from "../module-kit";
import { archiveKeyExtractor } from "./files-list-logic";
import { FileCard, icon, Note, Pill, readServer, Row, useLoad, type Notify, type Panel } from "./files-ui";
import { baseName, extForFormat, fmtBytes, joinPath, parentOf, query, stripArchiveExt, type Entry, type OpKind, type ShareItem, type SharePolicy, type ShareRoot } from "./files-types";

const LONG = 10 * 60_000;

/** New file, new folder and rename. The new file opens in the editor. */
export function NameDialog({ panelId, token, kind, dir, entry, onClose, onDone }: Panel & { kind: "file" | "folder" | "rename"; dir: string; entry?: Entry; onClose: () => void; onDone: (path: string) => void }) {
  const { t, language } = useModuleText();
  const [name, setName] = useState(entry?.name ?? "");
  const submit = async () => {
    const clean = name.trim(), path = joinPath(entry ? parentOf(entry.path) : dir, clean);
    if (!clean || clean === "." || clean === ".." || clean.includes("/")) throw new Error(t("El nombre no puede estar vacío ni contener /."));
    if (entry && path === entry.path) { onClose(); return; }
    if (kind === "file") {
      const exists = await readServer(panelId, token, `/api/files/stat?${query({ path })}`).then(() => true, () => false);
      if (exists) throw new Error(t("Ya existe un archivo o carpeta con ese nombre"));
    }
    const reply = kind === "file" ? await sendToServer(panelId, token, "PUT", "/api/files/write", { path, content: "" })
      : kind === "folder" ? await sendToServer(panelId, token, "POST", "/api/files/mkdir", { path })
      : await sendToServer(panelId, token, "PUT", "/api/files/rename", { from: entry!.path, to: path });
    if (!reply.ok) throw new Error(reply.error ?? (kind === "file" ? t("Error al crear archivo") : kind === "folder" ? t("Error al crear carpeta") : t("Error al renombrar")));
    onDone(path);
  };
  const title = kind === "file" ? t("Nuevo archivo") : kind === "folder" ? t("Nueva carpeta") : t("Renombrar");
  return <FormDrawer visible onClose={onClose} title={title} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} disabled={!name.trim()} onSubmit={submit} submitLabel={kind === "file" ? t("Crear y editar") : kind === "folder" ? t("Crear") : t("Renombrar")} />}>
    <Note>{entry ? entry.path : dir}</Note>
    <Input value={name} onChangeText={setName} placeholder={kind === "folder" ? t("nueva-carpeta") : t("archivo.txt")} accessibilityLabel={title} autoCapitalize="none" autoCorrect={false} />
    {kind === "file" ? <Note>{t("Se abrirá en el editor lateral derecho cuando lo crees.")}</Note> : null}
  </FormDrawer>;
}

/** Copy with another name, owner, compress and extract. `sources` compresses several at once. */
export function OpDialog({ panelId, token, kind, entry, sources, dir, onClose, onDone }: Panel & {
  kind: OpKind; entry: Entry; sources?: Entry[]; dir?: string; onClose: () => void; onDone: (message: string) => void; onError?: (message: string) => void;
}) {
  const { t, language } = useModuleText();
  const items = sources ?? [entry], folder = dir ?? parentOf(entry.path);
  const [value, setValue] = useState(kind === "copy" ? entry.path : kind === "chown" ? entry.owner ?? "" : kind === "compress" ? joinPath(folder, `${items.length > 1 ? baseName(folder) || "archivos" : entry.name}.zip`) : parentOf(entry.path));
  const [group, setGroup] = useState(entry.group ?? ""), [format, setFormat] = useState("zip");
  const submit = async () => {
    const text = value.trim();
    if (!text) throw new Error(t("Completa los campos obligatorios."));
    if (kind === "copy" && text === entry.path) throw new Error(t("Elige una ruta distinta de la original."));
    const reply = kind === "copy" ? await sendToServer(panelId, token, "POST", "/api/files/copy", { from: entry.path, to: text }, LONG)
      : kind === "chown" ? await sendToServer(panelId, token, "PUT", "/api/files/chown", { path: entry.path, owner: text, ...(group.trim() ? { group: group.trim() } : {}) })
      : kind === "compress" ? await sendToServer(panelId, token, "POST", "/api/files/compress", { sources: items.map(item => item.path), dest: text, format }, LONG)
      : await sendToServer(panelId, token, "POST", "/api/files/extract", { archive: entry.path, destDir: text }, LONG);
    if (!reply.ok) throw new Error(reply.error ?? (kind === "copy" ? t("Error al copiar") : kind === "compress" ? t("Error al comprimir") : kind === "extract" ? t("Error al extraer archivo") : t("No se pudo guardar")));
    onDone(kind === "copy" ? t("Archivo copiado") : kind === "chown" ? t("Propietario cambiado") : kind === "compress" ? t("Archivo ZIP creado: {name}", { name: baseName(text) }) : t("Archivo extraído: {name}", { name: entry.name }));
  };
  const title = kind === "copy" ? t("Copiar") : kind === "chown" ? t("Cambiar propietario") : kind === "compress" ? t("Comprimir a ZIP") : t("Extraer en otra carpeta");
  const path = <Input value={value} onChangeText={setValue} autoCapitalize="none" autoCorrect={false} />;
  return <FormDrawer visible onClose={onClose} title={title} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={kind === "copy" ? t("Copiar") : kind === "compress" ? t("Comprimir") : kind === "extract" ? t("Extraer") : t("Guardar")} />}>
    {kind === "compress" ? null : <Note>{entry.path}</Note>}
    {kind === "copy" ? <Field label={t("Ruta de la copia")}>{path}</Field> : null}
    {kind === "extract" ? <Field label={t("Carpeta destino")}>{path}</Field> : null}
    {kind === "chown" ? <>
      <Field label={t("Propietario")}><Input value={value} onChangeText={setValue} placeholder="www-data" autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={t("Grupo")}><Input value={group} onChangeText={setGroup} placeholder="www-data" autoCapitalize="none" autoCorrect={false} /></Field>
    </> : null}
    {kind === "compress" ? <>
      <Field label={t("Archivo")}>{path}</Field>
      <Field label={t("Formato")}><Select value={format} onChange={next => { setFormat(next); setValue(old => stripArchiveExt(old) + extForFormat(next)); }} options={["zip", "tar.gz", "tar.bz2"].map(item => ({ value: item, label: item }))} /></Field>
      <Note>{t("Se creará {archiveName} con: {items}", { archiveName: baseName(value), items: items.map(item => item.name).join(", ") })}</Note>
    </> : null}
  </FormDrawer>;
}

// ── Temporary links ──────────────────────────────────────────────────────────
const EXPIRIES = [["60", "1 hora"], ["1440", "24 horas"], ["10080", "7 días"], ["43200", "30 días"]] as const;
/** The public folder that contains the file, or the first one. */
export const bestRoot = (roots: ShareRoot[], path: string) => [...roots].sort((a, b) => b.root.length - a.root.length).find(item => path === item.root || path.startsWith(`${item.root.replace(/\/+$/, "")}/`))?.root ?? roots[0]?.root ?? "";
export const shareState = (item: ShareItem, now = Date.now()) => item.revoked ? "revoked" as const : item.expiresAt && Date.parse(item.expiresAt) <= now ? "expired" as const : "active" as const;

export function ShareDialog({ panelId, token, seedPath, onClose, onToast }: Panel & { seedPath: string; onClose: () => void; onToast: Notify }) {
  const { t, tokens, language } = useModuleText();
  const policy = useLoad(() => readServer<SharePolicy>(panelId, token, "/api/files/config/effective").catch(() => ({}) as SharePolicy), []);
  const roots = useLoad(async () => { const data = await readServer<ShareRoot[]>(panelId, token, "/api/files/share/roots"); return Array.isArray(data) ? data : []; }, []);
  const links = useLoad(async () => { const data = await readServer<ShareItem[]>(panelId, token, "/api/files/share"); return Array.isArray(data) ? data : []; }, []);
  const [root, setRoot] = useState(""), [expires, setExpires] = useState("1440"), [password, setPassword] = useState(""), [limit, setLimit] = useState("0"), [url, setUrl] = useState(""), [revoking, setRevoking] = useState<ShareItem | null>(null);
  const ceiling = policy.data?.shareMaxExpiryMin || Infinity, off = policy.data?.sharingEnabled === false;
  useEffect(() => { if (roots.data?.length) setRoot(old => old || bestRoot(roots.data!, seedPath)); }, [roots.data, seedPath]);
  useEffect(() => { const allowed = EXPIRIES.filter(([minutes]) => Number(minutes) <= ceiling); if (Number(expires) > ceiling && allowed.length) setExpires(allowed[allowed.length - 1][0]); }, [ceiling]);
  const create = async () => {
    if (!root) throw new Error(t("Selecciona una raíz pública"));
    const reply = await sendToServer<{ url?: string }>(panelId, token, "POST", "/api/files/share", { path: seedPath, root, expiresInMin: Math.min(Number(expires), ceiling), maxDownloads: Math.max(0, Math.round(Number(limit)) || 0), ...(password ? { password } : {}) });
    if (!reply.ok) throw new Error(reply.error ?? t("No se pudo crear el enlace"));
    setUrl(reply.data?.url ?? ""); setPassword(""); onToast(t("Enlace creado")); void links.reload();
  };
  const copy = (value: string) => void Clipboard.setStringAsync(value).then(() => onToast(t("Enlace copiado")), () => onToast(t("No se pudo copiar"), true));
  const names = { active: t("activo"), expired: t("expirado"), revoked: t("revocado") };
  return <><FormDrawer visible onClose={onClose} title={t("Compartir con enlace temporal")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cerrar")} onSubmit={create} submitLabel={t("Crear enlace")} disabled={off || !root} />}>
    <Note>{seedPath}</Note>
    {off ? <InfoBox tone="warn">{t("Los enlaces compartidos están desactivados en este servidor")}</InfoBox> : null}
    <Field label={t("Servir desde (dominio/raíz pública)")}><Select value={root} onChange={setRoot} placeholder={roots.loading ? t("Cargando…") : t("(sin raíces públicas NGINX)")} options={(roots.data ?? []).map(item => ({ value: item.root, label: `${item.domain} — ${item.root}` }))} /></Field>
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label={t("Expira en")}><Select value={expires} onChange={setExpires} options={EXPIRIES.filter(([minutes]) => Number(minutes) <= ceiling).map(([value, label]) => ({ value, label: value === "60" ? t("1 hora") : value === "1440" ? t("24 horas") : value === "10080" ? t("7 días") : value === "43200" ? t("30 días") : label }))} /></Field></View>
      <View style={{ flex: 1 }}><Field label={t("Máx. descargas (0 = ∞)")}><Input value={limit} onChangeText={setLimit} keyboardType="number-pad" /></Field></View>
    </View>
    <Field label={policy.data?.sharePasswordRequired ? t("Contraseña") : t("Contraseña (opcional)")}><Input value={password} onChangeText={setPassword} placeholder={t("Sin contraseña")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
    {url ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text selectable style={{ flex: 1, color: tokens.brand, fontSize: 12 }}>{url}</Text><Button size="sm" variant="secondary" label={t("Copiar")} onPress={() => copy(url)} /></View> : null}
    <Row><Text style={{ flex: 1, color: tokens.textPrimary, fontWeight: "700" }}>{t("Enlaces activos")}</Text><Button size="sm" variant="ghost" label={t("Actualizar")} onPress={() => void links.reload()} /></Row>
    {links.error ? <Note danger>{links.error}</Note> : !links.data ? <ModuleLoading label={t("Cargando…")} /> : !links.data.length ? <Note>{t("Sin enlaces.")}</Note> : links.data.map(item => {
      const state = shareState(item);
      return <FileCard key={item.id} name={item.filename || baseName(item.path ?? item.id)} path={item.url} badge={<Pill kind={state === "active" ? "ok" : state === "expired" ? "warn" : "neutral"} label={names[state]} />}
        detail={`${item.maxDownloads ? `${item.downloadCount ?? 0}/${item.maxDownloads}` : item.downloadCount ?? 0} ${t("desc.")}${item.expiresAt ? ` · ${new Date(item.expiresAt).toLocaleString(language)}` : ""}${item.hasPassword ? " · 🔒" : ""}`}>
        {state === "revoked" ? null : <Row end>{item.url ? <Button size="sm" variant="secondary" label={t("Copiar")} onPress={() => copy(item.url!)} /> : null}<Button size="sm" variant="danger" label={t("Revocar")} onPress={() => setRevoking(item)} /></Row>}
      </FileCard>;
    })}
  </FormDrawer>
    {revoking ? <ConfirmDialog visible title={t("Revocar enlace")} message={t("¿Revocar este enlace? Dejará de funcionar de inmediato.")} confirmLabel={t("Revocar")} cancelLabel={t("Cancelar")} submitting={false} onCancel={() => setRevoking(null)} onConfirm={async () => {
      const reply = await sendToServer(panelId, token, "POST", `/api/files/share/${encodeURIComponent(revoking.id)}/revoke`);
      if (!reply.ok) throw new Error(reply.error ?? t("No se pudo revocar"));
      setRevoking(null); onToast(t("Enlace revocado")); void links.reload();
    }} /> : null}</>;
}

// ── Archive viewer (only in the app) ─────────────────────────────────────────
export function ArchiveContentsDialog({ panelId, token, entry, onClose, onExtract }: Panel & { entry: Entry; onClose: () => void; onExtract?: () => void }) {
  const { t, tokens, language } = useModuleText();
  const list = useLoad(async () => { const data = await readServer<string[]>(panelId, token, `/api/files/archive-contents?${query({ path: entry.path })}`); return Array.isArray(data) ? data : []; }, [entry.path]);
  return <FormDrawer visible onClose={onClose} title={t("Contenido del archivo comprimido")} language={language} scrollable={false} footer={onExtract ? <Button label={t("Extraer en otra carpeta")} icon={icon("package")} variant="secondary" onPress={onExtract} style={{ flex: 1 }} /> : undefined}>
    <FlatList data={list.data ?? []} keyExtractor={archiveKeyExtractor} initialNumToRender={24} contentContainerStyle={{ padding: 16 }}
      ListHeaderComponent={<View style={{ gap: 6, paddingBottom: 10 }}><Note>{entry.name}</Note>{list.data ? <Note>{t("{n} elementos", { n: list.data.length })}</Note> : null}</View>}
      ListEmptyComponent={list.error ? <Note danger>{list.error}</Note> : list.data ? <Note>{t("Carpeta vacía")}</Note> : <ModuleLoading label={t("Cargando…")} />}
      renderItem={({ item }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34, borderTopWidth: 1, borderColor: tokens.border }}><Ti name={item.endsWith("/") ? "folder" : "file"} size={15} color={tokens.textMuted} /><Text numberOfLines={1} ellipsizeMode="middle" style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{item}</Text></View>} />
  </FormDrawer>;
}

// ── Tags and note ────────────────────────────────────────────────────────────
export function MetaDialog({ panelId, token, entry, onClose, onDone }: Panel & { entry: Entry; onClose: () => void; onDone: (message: string) => void }) {
  const { t, tokens, language } = useModuleText();
  const [tags, setTags] = useState<string[]>([]), [comment, setComment] = useState(""), [custom, setCustom] = useState("");
  const saved = useLoad(() => readServer<{ tags?: string[]; comment?: string }>(panelId, token, `/api/files/meta?${query({ path: entry.path })}`), [entry.path]);
  const stat = useLoad(() => readServer<Partial<Entry>>(panelId, token, `/api/files/stat?${query({ path: entry.path })}`), [entry.path]);
  useEffect(() => { if (saved.data) { setTags(Array.isArray(saved.data.tags) ? saved.data.tags : []); setComment(saved.data.comment ?? ""); } }, [saved.data]);
  const quick = [t("Cliente"), t("Producción"), t("Copia de seguridad"), t("Importante"), t("No borrar"), t("Sensible"), t("Revisar")];
  const toggle = (tag: string) => setTags(old => old.includes(tag) ? old.filter(item => item !== tag) : [...old, tag]);
  const add = () => { const tag = custom.trim().slice(0, 40); if (tag && !tags.includes(tag)) setTags([...tags, tag]); setCustom(""); };
  const chip = (tag: string, applied: boolean) => <Pressable key={tag} accessibilityRole="button" accessibilityLabel={applied ? t("Quitar {name}", { name: tag }) : tag} accessibilityState={{ selected: tags.includes(tag) }} onPress={() => toggle(tag)} style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 32, borderRadius: 16, borderWidth: 1, paddingHorizontal: 11, borderColor: tags.includes(tag) ? tokens.brand : tokens.border, backgroundColor: tags.includes(tag) ? withAlpha(tokens.brand, 0.12) : "transparent" }}>
    <Text style={{ color: tags.includes(tag) ? tokens.brand : tokens.textSecondary, fontSize: 12 }}>{tag}</Text>{applied ? <Ti name="x" size={12} color={tokens.brand} /> : null}
  </Pressable>;
  const info = stat.data ? [entry.isDir ? "" : fmtBytes(stat.data.size ?? entry.size), [stat.data.owner, stat.data.group].filter(Boolean).join(":"), stat.data.mode, stat.data.mtime ? new Date(stat.data.mtime).toLocaleString(language) : ""].filter(Boolean).join(" · ") : "";
  return <FormDrawer visible onClose={onClose} title={t("Etiquetas y nota")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} disabled={!saved.data} submitLabel={t("Guardar")} onSubmit={async () => {
    const reply = await sendToServer(panelId, token, "PUT", "/api/files/meta", { path: entry.path, tags, comment });
    if (!reply.ok) throw new Error(reply.error ?? t("No se pudo guardar"));
    onDone(t("Etiquetas guardadas"));
  }} />}>
    <Note>{entry.path}</Note>
    {info ? <Note>{info}</Note> : null}
    {saved.error ? <Note danger>{saved.error}</Note> : !saved.data ? <ModuleLoading label={t("Cargando…")} /> : <>
      <Field label={t("Etiquetas rápidas")}><Row>{quick.map(tag => chip(tag, false))}</Row></Field>
      <Field label={t("Aplicadas")}>{tags.length ? <Row>{tags.map(tag => chip(tag, true))}</Row> : <Note>{t("Sin etiquetas")}</Note>}</Field>
      <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Input value={custom} onChangeText={setCustom} onSubmitEditing={add} maxLength={40} placeholder={t("Etiqueta personalizada…")} /></View><Button variant="secondary" label={t("Añadir")} disabled={!custom.trim()} onPress={add} /></View>
      <Field label={t("Comentario interno")}><Input value={comment} onChangeText={setComment} multiline placeholder={t("Nota para el equipo (no afecta al archivo)…")} /></Field>
    </>}
  </FormDrawer>;
}
