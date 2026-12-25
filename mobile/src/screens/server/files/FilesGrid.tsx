// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View, type ViewInstance } from "react-native";
import { Image } from "expo-image";
import { Checkbox } from "../../../components/server/Form";
import { ModuleActionsContext } from "../../../components/server/module-actions";
import type { ServerBulkAction, ServerRowAction } from "../../../components/server/server-table-logic";
import { TableRowMenu, type TableMenuAnchor } from "../../../components/server/TableRowMenu";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { serverMediaSource } from "../../../lib/server-media-source";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { EmptyState, IconAction, Pager, useModuleText, usePages } from "../module-kit";
import { rawPath } from "./FilesMedia";
import { mediaKind, type Entry } from "./files-types";

/** Colour of a name in a repository, like the web. */
export const gitColor = (entry: Entry, tokens: ThemeTokens) => entry.gitStatus === "new" ? tokens.success : entry.gitStatus === "modified" ? tokens.warning : entry.gitStatus === "staged" ? tokens.brand : entry.gitStatus === "deleted" ? tokens.danger : tokens.textPrimary;
export function EntryIcon({ entry, size = 18 }: { entry: Entry; size?: number }) {
  const { tokens } = useModuleText();
  const kind = mediaKind(entry.name);
  return <Ti name={entry.isDir ? "folder" : kind === "image" ? "photo" : kind === "video" ? "video" : kind === "audio" ? "music" : "file"} size={size} color={entry.isDir ? entry.hasGit ? tokens.success : tokens.warning : tokens.textMuted} />;
}

export function FilesGrid({ panelId, rows, actions, bulkActions, onOpen, onAction }: { panelId: string; rows: Entry[]; actions: ServerRowAction<Entry>[]; bulkActions: ServerBulkAction<Entry>[]; onOpen: (entry: Entry) => void; onAction: (id: string, entry: Entry) => void }) {
  const { t, tokens, language } = useModuleText();
  const store = useContext(ModuleActionsContext), owner = useRef(Symbol("files-grid")).current;
  const [marked, setMarked] = useState<Set<string>>(new Set()), [menu, setMenu] = useState<{ anchor: TableMenuAnchor; entry: Entry | null } | null>(null);
  const selected = useMemo(() => rows.filter(entry => marked.has(entry.path)), [rows, marked]), latest = useRef(selected);
  latest.current = selected;
  useEffect(() => store?.claim(owner, () => latest.current), [store, owner]);
  const pages = usePages(rows, 60), views = useRef(new Map<string, ViewInstance | null>());
  const toggle = (path: string) => setMarked(old => { const next = new Set(old); if (!next.delete(path)) next.add(path); return next; });
  const openMenu = (key: string, entry: Entry | null) => views.current.get(key)?.measureInWindow((x, y, width, height) => setMenu({ anchor: { x, y, width, height }, entry }));
  if (!rows.length) return <EmptyState icon="folder" text={t("Carpeta vacía")} />;
  const all = selected.length === rows.length;
  return <View style={{ padding: 10, gap: 10 }}>
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 40 }}>
      <View style={{ flex: 1 }}><Checkbox value={all} onChange={() => setMarked(new Set(all ? [] : rows.map(entry => entry.path)))} label={selected.length === 1 ? t("{n} elemento seleccionado", { n: 1 }) : selected.length ? t("{n} elementos seleccionados", { n: selected.length }) : t("Seleccionar todo")} /></View>
      {selected.length ? <View ref={view => { views.current.set("bulk", view); }} collapsable={false}><IconAction icon="dots-vertical" label={t("Acciones")} onPress={() => openMenu("bulk", null)} /></View> : null}
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 }}>
      {pages.slice.map(entry => {
        const on = marked.has(entry.path), source = !entry.isDir && mediaKind(entry.name) === "image" ? serverMediaSource(panelId, rawPath(entry.path)) : undefined;
        return <View key={entry.path} style={{ width: "33.333%", padding: 4, opacity: entry.isHidden ? 0.4 : 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={entry.name} accessibilityState={{ selected: on }} onPress={() => selected.length ? toggle(entry.path) : onOpen(entry)} onLongPress={() => toggle(entry.path)} style={{ borderWidth: 1, borderColor: on ? tokens.brand : tokens.border, backgroundColor: on ? withAlpha(tokens.brand, 0.08) : "transparent", borderRadius: 8, paddingBottom: 8, alignItems: "center", gap: 4 }}>
            <View style={{ alignSelf: "stretch", flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingLeft: 6 }}>
              <Checkbox value={on} onChange={() => toggle(entry.path)} />
              {actions.length ? <View ref={view => { views.current.set(entry.path, view); }} collapsable={false}><IconAction icon="dots-vertical" label={t("Acciones de {name}", { name: entry.name })} onPress={() => openMenu(entry.path, entry)} /></View> : null}
            </View>
            {source ? <Image source={source} contentFit="cover" recyclingKey={entry.path} style={{ width: 52, height: 44, borderRadius: 4 }} /> : <View style={{ height: 44, justifyContent: "center" }}><EntryIcon entry={entry} size={36} /></View>}
            <Text numberOfLines={2} style={{ color: gitColor(entry, tokens), fontSize: 11, textAlign: "center", paddingHorizontal: 6 }}>{entry.name}</Text>
          </Pressable>
        </View>;
      })}
    </View>
    <Pager {...pages} />
    {menu ? <TableRowMenu anchor={menu.anchor} tokens={tokens} language={language} actions={menu.entry ? actions.filter(action => action.applies?.(menu.entry!) ?? true) : bulkActions.map(({ id, label, icon, danger }) => ({ id, label, icon, danger }))} onClose={() => setMenu(null)}
      onSelect={id => { const { entry } = menu; setMenu(null); if (entry) onAction(id, entry); else bulkActions.find(action => action.id === id)?.open?.(selected); }} /> : null}
  </View>;
}
