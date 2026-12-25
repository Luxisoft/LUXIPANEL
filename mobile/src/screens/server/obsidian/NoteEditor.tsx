// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View, type TextInput, type TextInputInstance } from "react-native";
import { callServerApi, serverObsidianApi } from "../../../api/serverApi";
import { MarkdownView } from "../../../components/MarkdownView";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { listOf, useTokens, type Notify } from "../service-bits";
import type { EditorMode } from "./note-tree";

/** `isNew` is a note that does not exist until it is saved, as the one of today. */
export type OpenNote = { path: string; content: string; canWrite: boolean; isNew?: boolean; line?: number };
type Links = { outgoing?: string[]; backlinks?: { path: string; line?: number; text?: string }[] };
const MODES: [EditorMode, string][] = [["edit", "Editar"], ["preview", "Vista previa"], ["split", "Dividir"]];

export function NoteEditor({ panelId, token, vaultId, note, mode, fontSize, onMode, onDirty, onCreated, onOpenPath, onWikilink, onAnalyze, notify }: {
  panelId: string; token: string; vaultId: string; note: OpenNote; mode: EditorMode; fontSize: number; onMode: (mode: EditorMode) => void; onDirty: (dirty: boolean) => void; onCreated: () => void;
  onOpenPath: (path: string, line?: number) => void; onWikilink: (target: string) => void; onAnalyze?: () => void; notify: Notify;
}) {
  const tokens = useTokens();
  const [content, setContent] = useState(note.content), [saved, setSaved] = useState(note.content), [isNew, setNew] = useState(!!note.isNew);
  const [saving, setSaving] = useState(false), [showLinks, setShowLinks] = useState(false);
  const input = useRef<TextInputInstance>(null);
  const dirty = content !== saved, markdown = /\.md$/i.test(note.path);
  // A search result opens on its line, which only the text shows.
  const [jumping, setJumping] = useState(!!note.line);
  const view: EditorMode = !markdown || jumping && mode === "preview" ? "edit" : mode;
  useEffect(() => { onDirty(dirty); }, [dirty]);
  useEffect(() => () => onDirty(false), []);
  useEffect(() => {
    if (!note.line) return;
    const lines = note.content.split("\n"), start = lines.slice(0, note.line - 1).reduce((sum, line) => sum + line.length + 1, 0);
    input.current?.focus();
    input.current?.setSelection?.(start, start + (lines[note.line - 1]?.length ?? 0));
  }, []);
  const links = useServerResource<Links>(() => callServerApi(panelId, token, "GET", `/api/obsidian/vaults/${encodeURIComponent(vaultId)}/links?path=${encodeURIComponent(note.path)}`), [panelId, token, vaultId, note.path], { enabled: showLinks });
  const save = async () => {
    setSaving(true);
    const text = content;
    const result = await runServerMutation(panelId, token, () => serverObsidianApi.writeNote(panelId, token, vaultId, note.path, text));
    setSaving(false);
    if (!result.ok) { notify(result.error || nativeText("No se pudo guardar la nota"), true); return; }
    setSaved(text);
    notify(nativeText("Nota guardada"));
    if (isNew) { setNew(false); onCreated(); }
    if (showLinks) void links.reload();
  };
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const heading = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 11, fontWeight: "600" }}>{nativeText(text)}</Text>;
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Text style={{ flexShrink: 1, color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{note.path.split("/").pop()}</Text>
        {dirty ? <View accessible accessibilityLabel={nativeText("Cambios sin guardar")} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.warning }} /> : null}
        {!note.canWrite ? <StatusBadge tone="info" label={nativeText("Solo lectura")} /> : null}
      </View>
      <Text selectable style={[muted, { fontFamily: "monospace" }]}>{note.path}</Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {isNew ? null : <Button size="sm" variant="secondary" icon={<Ti name={showLinks ? "chevron-up" : "link"} />} label={nativeText("Enlaces")} onPress={() => setShowLinks(value => !value)} />}
      {isNew || !onAnalyze ? null : <Button size="sm" variant="secondary" icon={<Ti name="sparkles" />} label={nativeText("Analizar con IA")} onPress={onAnalyze} />}
      {note.canWrite ? <Button size="sm" icon={<Ti name="device-floppy" />} label={nativeText("Guardar")} loading={saving} onPress={() => void save()} /> : null}
    </View>
    {showLinks ? <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 12, gap: 8 }}>
      {links.loading && !links.data ? <Text style={muted}>{nativeText("Cargando enlaces…")}</Text> : links.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{links.error}</Text> : <>
        {heading("Salientes")}
        {listOf(links.data?.outgoing).length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{links.data!.outgoing!.map((target, index) => <Button key={`${target}:${index}`} size="sm" variant="secondary" icon={<Ti name="arrow-up-right" />} label={target} onPress={() => onWikilink(target)} />)}</View> : <Text style={muted}>{nativeText("Sin enlaces salientes.")}</Text>}
        {heading("Enlaces entrantes")}
        {listOf(links.data?.backlinks).length ? links.data!.backlinks!.map((link, index) => <Pressable key={`${link.path}:${index}`} accessibilityRole="button" onPress={() => onOpenPath(link.path, link.line)} style={{ minHeight: 40, justifyContent: "center", gap: 2 }}>
          <Text style={{ color: tokens.textPrimary, fontSize: 12, fontFamily: "monospace" }}>{link.path}{link.line ? `:${link.line}` : ""}</Text>
          {link.text ? <Text numberOfLines={2} style={muted}>{link.text}</Text> : null}
        </Pressable>) : <Text style={muted}>{nativeText("Sin backlinks.")}</Text>}
      </>}
    </View> : null}
    {markdown ? <SegmentedControl fill value={view} onChange={key => { setJumping(false); onMode(key as EditorMode); }} items={MODES.map(([key, label]) => ({ key, label: nativeText(label) }))} /> : null}
    {view !== "preview" ? <Input ref={input} value={content} onChangeText={setContent} editable={note.canWrite} accessibilityLabel={nativeText("Editor")} multiline textAlign="left" textAlignVertical="top" autoCorrect={false} style={{ minHeight: view === "split" ? 220 : 360, fontSize, fontFamily: "monospace" }} /> : null}
    {view !== "edit" ? <MarkdownView text={content} tokens={tokens} fontSize={fontSize} copyLabel={nativeText("Copiar")} copiedLabel={nativeText("Copiado")} /> : null}
  </View>;
}
