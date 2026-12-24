// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Search by name or content below a folder, and replace in several files. */
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { IconAction, Pager, usePages } from "../module-kit";
import { FileCard, icon, Note, useFiles, type DrawerProps } from "./files-ui";
import { baseName, parentOf, query, type ReplaceApplyData, type ReplacePreviewData } from "./files-types";

type Mode = "text" | "regex";
const LONG = 10 * 60_000;

export function ReplaceDrawer({ panelId, token, dir, seed = "", onClose, onChanged }: DrawerProps & { dir: string; seed?: string }) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const [search, setSearch] = useState(seed), [replacement, setReplacement] = useState(""), [mode, setMode] = useState<Mode>("text"), [caseSensitive, setCase] = useState(false), [preview, setPreview] = useState<ReplacePreviewData | null>(null);
  const body = { path: dir, search, replacement, mode, caseSensitive };
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPreview(null); };
  const files = preview?.files ?? [], pages = usePages(files, 20);
  const generate = () => void attempt(async () => {
    if (!search) throw new Error(t("Escribe el texto a buscar"));
    setPreview(await read<ReplacePreviewData>("/api/files/replace/preview", t("Error en la vista previa"), body, LONG));
  });
  const apply = () => ask({ title: t("Aplicar reemplazo"), message: t("¿Aplicar el reemplazo? Se respaldará cada archivo antes de modificarlo (recuperable desde Historial)."), confirmLabel: t("Crear respaldo y aplicar"), run: async () => {
    const result = await send<ReplaceApplyData>("POST", "/api/files/replace/apply", body, t("No se pudo aplicar el reemplazo"), LONG);
    notify(t("{total} reemplazo(s) en {files} archivo(s)", { total: result?.totalReplacements ?? 0, files: result?.filesChanged ?? 0 }));
    setPreview(null); onChanged?.();
  } });
  return <><FormDrawer visible onClose={onClose} title={t("Reemplazo masivo")} language={language} footer={<View style={{ flex: 1, flexDirection: "row", gap: 10 }}><Button style={{ flex: 1 }} variant="secondary" label={t("Vista previa")} loading={busy} disabled={!search} onPress={generate} /><Button style={{ flex: 1 }} label={t("Crear respaldo y aplicar")} disabled={busy || !files.length} onPress={apply} /></View>}>
    <Note>{dir}</Note>
    <Input value={search} onChangeText={change(setSearch)} placeholder={t("Buscar…")} autoCapitalize="none" autoCorrect={false} />
    <Input value={replacement} onChangeText={change(setReplacement)} placeholder={t("Reemplazar por… (en regex admite $1, $2)")} autoCapitalize="none" autoCorrect={false} />
    <Field label={t("Modo")}><Select value={mode} onChange={value => change(setMode)(value as Mode)} options={[{ value: "text", label: t("Texto") }, { value: "regex", label: t("Expresión regular") }]} /></Field>
    <Checkbox value={caseSensitive} onChange={change(setCase)} label={t("Distinguir mayúsculas/minúsculas")} />
    {!preview ? <Note>{busy ? t("Calculando vista previa…") : t("Define la búsqueda y el reemplazo, luego pulsa Vista previa.")}</Note> : !files.length ? <Note>{t("Sin coincidencias para reemplazar.")}</Note> : <>
      <Note>{t("{total} reemplazo(s) en {files} archivo(s)", { total: preview.totalReplacements ?? 0, files: files.length })}{preview.truncated ? ` · ${t("resultados recortados")}` : ""}</Note>
      {pages.slice.map(file => <FileCard key={file.path} name={file.name || baseName(file.path)} path={file.path}>
        {(file.replacements ?? []).slice(0, 20).map((item, index) => <View key={index}>
          <Text numberOfLines={3} style={{ color: tokens.danger, fontSize: 11, fontFamily: "monospace" }}>{item.line} − {item.before}</Text>
          <Text numberOfLines={3} style={{ color: tokens.success, fontSize: 11, fontFamily: "monospace" }}>{item.line} + {item.after}</Text>
        </View>)}
      </FileCard>)}
      <Pager {...pages} />
    </>}
  </FormDrawer>{node}</>;
}

type NameHits = { items?: { path: string; name: string; type?: string }[]; truncated?: boolean };
type ContentHits = { files?: { path: string; name?: string; matches?: { line: number; text: string }[] }[]; totalMatches?: number; truncated?: boolean };
type Hit = { path: string; name: string; dir: boolean; matches: { line: number; text: string }[] };

export function SearchDrawer({ panelId, token, dir, canReplace, onClose, onOpenFile, onOpenFolder, onReplace }: DrawerProps & {
  dir: string; canReplace: boolean; onOpenFile: (path: string, line?: number) => void; onOpenFolder: (path: string) => void; onReplace: (text: string) => void;
}) {
  const { t, tokens, language, read, attempt, busy, node } = useFiles(panelId, token);
  const [kind, setKind] = useState<"name" | "content">("name"), [text, setText] = useState(""), [mode, setMode] = useState("text"), [caseSensitive, setCase] = useState(false);
  const [hits, setHits] = useState<Hit[] | null>(null), [summary, setSummary] = useState("");
  const pages = usePages(hits ?? [], 30);
  const needsText = kind === "name" || mode === "text" || mode === "regex";
  // The phone looks for the same patterns that the server knows by name.
  const modes = [["text", t("Texto")], ["regex", t("Expresión regular")], ["email", t("Correos")], ["url", t("Direcciones web")], ["apikey", t("Claves y tokens")], ["import", t("Importaciones")], ["function", t("Funciones")], ["endpoint", t("Rutas de API")], ["variable", t("Variables")]];
  const run = () => void attempt(async () => {
    if (needsText && !text.trim()) throw new Error(t("Escribe el texto a buscar"));
    if (kind === "name") {
      const data = await read<NameHits>(`/api/files/search?${query({ base: dir, q: text.trim(), limit: 500 })}`, t("Error al buscar"), undefined, LONG);
      const items = data?.items ?? [];
      setHits(items.map(item => ({ path: item.path, name: item.name, dir: item.type === "dir", matches: [] })));
      setSummary(items.length === 1 ? t("{n} coincidencia", { n: 1 }) : t("{n} coincidencias", { n: items.length }) + (data?.truncated ? ` · ${t("resultados recortados")}` : ""));
    } else {
      const data = await read<ContentHits>(`/api/files/grep?${query({ path: dir, q: text, mode, caseSensitive })}`, t("Error al buscar"), undefined, LONG);
      const files = data?.files ?? [];
      setHits(files.map(file => ({ path: file.path, name: file.name || baseName(file.path), dir: false, matches: file.matches ?? [] })));
      setSummary(t("{total} coincidencia(s) en {files} archivo(s)", { total: data?.totalMatches ?? 0, files: files.length }) + (data?.truncated ? ` · ${t("resultados recortados")}` : ""));
    }
  });
  const open = (hit: Hit, line?: number) => { onClose(); if (hit.dir) onOpenFolder(hit.path); else onOpenFile(hit.path, line); };
  return <><FormDrawer visible onClose={onClose} title={t("Buscar carpetas y archivos")} language={language}>
    <SegmentedControl fill value={kind} onChange={value => { setKind(value as "name" | "content"); setHits(null); }} items={[{ key: "name", label: t("Nombre") }, { key: "content", label: t("Contenido") }]} />
    <Note>{dir}</Note>
    {kind === "content" ? <><Select value={mode} onChange={value => { setMode(value); setHits(null); }} options={modes.map(([value, label]) => ({ value, label }))} /><Checkbox value={caseSensitive} onChange={setCase} label={t("Distinguir mayúsculas/minúsculas")} /></> : null}
    <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Input draft={false} value={text} onChangeText={setText} onSubmitEditing={run} returnKeyType="search" placeholder={kind === "name" ? t("Buscar carpetas y archivos") : t("Buscar texto en los archivos…")} autoCapitalize="none" autoCorrect={false} /></View><Button label={t("Buscar")} loading={busy} disabled={needsText && !text.trim()} onPress={run} /></View>
    {canReplace && kind === "content" ? <Button size="sm" variant="ghost" icon={icon("replace")} label={t("Reemplazo masivo")} onPress={() => onReplace(mode === "text" ? text : "")} style={{ alignSelf: "flex-start" }} /> : null}
    {!hits ? null : <><Note>{hits.length ? summary : t("Sin coincidencias.")}</Note>
      {pages.slice.map(hit => <Pressable key={hit.path} accessibilityRole="button" accessibilityLabel={hit.path} onPress={() => open(hit, hit.matches[0]?.line)}><FileCard leading={<Ti name={hit.dir ? "folder" : "file"} size={16} color={hit.dir ? tokens.warning : tokens.textMuted} />} name={hit.name} path={hit.path} badge={hit.dir ? null : <IconAction icon="folder-open" label={t("Abrir carpeta")} onPress={() => { onClose(); onOpenFolder(parentOf(hit.path)); }} />}>
        {hit.matches.slice(0, 8).map((match, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`L${match.line}`} onPress={() => open(hit, match.line)}><Text numberOfLines={2} style={{ color: tokens.textSecondary, fontSize: 11, fontFamily: "monospace", paddingVertical: 3 }}>{match.line}: {match.text.trim()}</Text></Pressable>)}
      </FileCard></Pressable>)}
      <Pager {...pages} />
    </>}
  </FormDrawer>{node}</>;
}
