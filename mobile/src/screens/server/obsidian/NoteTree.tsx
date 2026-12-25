// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { serverObsidianApi } from "../../../api/serverApi";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { listOf, useTokens } from "../service-bits";
import { treeRows, type SearchHit, type VaultTree } from "./note-tree";

const PAGE = 300;
export function IconButton({ icon, label, danger, disabled, onPress }: { icon: TiName; label: string; danger?: boolean; disabled?: boolean; onPress: () => void }) {
  const tokens = useTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={4} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}><Ti name={icon} size={17} color={danger ? tokens.danger : tokens.textMuted} /></Pressable>;
}

/** Notes of the vault in folders, with content search. */
export function NoteTree({ panelId, token, vaultId, tree, loading, error, active, canWrite, onOpen, onNewNote, onNewFolder, onRename, onDelete }: {
  panelId: string; token: string; vaultId: string; tree: VaultTree | null; loading: boolean; error: string | null; active?: string; canWrite: boolean;
  onOpen: (path: string, line?: number) => void; onNewNote: () => void; onNewFolder: () => void; onRename: (path: string) => void; onDelete: (path: string) => void;
}) {
  const tokens = useTokens();
  const [closed, setClosed] = useState<Set<string>>(() => new Set()), [limit, setLimit] = useState(PAGE);
  const [query, setQuery] = useState(""), [search, setSearch] = useState("");
  useEffect(() => { const timer = setTimeout(() => setSearch(query.trim()), query.trim() ? 400 : 0); return () => clearTimeout(timer); }, [query]);
  const hits = useServerResource<SearchHit[]>(() => serverObsidianApi.search(panelId, token, vaultId, search), [panelId, token, vaultId, search], { enabled: !!search });
  const rows = useMemo(() => treeRows(tree, closed), [tree, closed]);
  const toggle = (path: string) => setClosed(old => { const next = new Set(old); if (!next.delete(path)) next.add(path); return next; });
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const newNote = nativeText("Nueva nota"), newFolder = nativeText("Nueva carpeta");
  return <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgCardSolid, padding: 10, gap: 8 }}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text accessibilityRole="header" style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("Notas")}</Text>
      <IconButton icon="file-plus" label={newNote} disabled={!canWrite} onPress={onNewNote} />
      <IconButton icon="folder-plus" label={newFolder} disabled={!canWrite} onPress={onNewFolder} />
    </View>
    <Input draft={false} value={query} onChangeText={setQuery} placeholder={nativeText("Buscar en las notas...")} accessibilityLabel={nativeText("Buscar en las notas...")} autoCapitalize="none" autoCorrect={false} />
    <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }}>
      {search ? <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{nativeText("Resultados de búsqueda")}</Text><Button size="sm" variant="ghost" label={nativeText("Limpiar")} onPress={() => { setQuery(""); setSearch(""); }} /></View>
        {hits.loading && !hits.data ? <Text style={muted}>{nativeText("Buscando…")}</Text> : null}
        {hits.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{hits.error}</Text> : null}
        {hits.data && !hits.data.length ? <Text style={muted}>{nativeText("Sin resultados para \"{q}\".", { q: search })}</Text> : null}
        {listOf(hits.data).map((hit, index) => <Pressable key={`${hit.path}:${hit.line}:${index}`} accessibilityRole="button" onPress={() => onOpen(hit.path, hit.line)} style={{ minHeight: 44, paddingVertical: 6, gap: 2 }}>
          <Text style={{ color: tokens.textPrimary, fontSize: 12, fontFamily: "monospace" }}>{hit.path}{hit.line ? `:${hit.line}` : ""}</Text>
          {hit.text ? <Text numberOfLines={2} style={muted}>{hit.text}</Text> : null}
        </Pressable>)}
      </View> : <>
        {loading && !tree ? <ActivityIndicator color={tokens.brand} /> : null}
        {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null}
        {tree && !rows.length ? <View style={{ alignItems: "center", gap: 10, paddingVertical: 24 }}><Text style={muted}>{nativeText("El vault no tiene notas todavía.")}</Text><Button size="sm" icon={<Ti name="file-plus" />} label={newNote} disabled={!canWrite} onPress={onNewNote} /></View> : null}
        {rows.slice(0, limit).map(row => <View key={`${row.kind}:${row.path}`} style={{ flexDirection: "row", alignItems: "center", borderRadius: 6, backgroundColor: row.kind === "note" && row.path === active ? tokens.brandDim : "transparent" }}>
          <Pressable accessibilityRole="button" accessibilityLabel={row.name} accessibilityState={row.kind === "folder" ? { expanded: row.open } : { selected: row.path === active }} onPress={() => row.kind === "folder" ? toggle(row.path) : onOpen(row.path)}
            style={{ flex: 1, minWidth: 0, minHeight: 42, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4 + Math.min(row.depth, 8) * 14 }}>
            {row.kind === "folder" ? <Ti name={row.open ? "chevron-down" : "chevron-right"} size={14} color={tokens.textMuted} /> : null}
            <Ti name={row.kind === "folder" ? "folder" : /\.canvas$/i.test(row.name) ? "layout-board" : "file-text"} size={16} color={row.kind === "folder" ? tokens.warning : tokens.textMuted} />
            <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: row.kind === "folder" ? "600" : "400" }}>{row.name}</Text>
          </Pressable>
          {row.kind === "note" && row.canWrite ? <><IconButton icon="pencil" label={`${nativeText("Renombrar")}: ${row.name}`} onPress={() => onRename(row.path)} /><IconButton icon="trash" danger label={`${nativeText("Eliminar")}: ${row.name}`} onPress={() => onDelete(row.path)} /></> : null}
        </View>)}
        {rows.length > limit ? <Button size="sm" variant="ghost" label={nativeText("Mostrar más")} onPress={() => setLimit(value => value + PAGE)} /> : null}
      </>}
    </ScrollView>
  </View>;
}
