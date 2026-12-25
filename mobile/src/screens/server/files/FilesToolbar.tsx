// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View, type ScrollViewInstance, type ViewInstance } from "react-native";
import { TableRowMenu, type TableMenuAnchor } from "../../../components/server/TableRowMenu";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { withAlpha } from "../../../theme/colors";
import { IconAction, useModuleText } from "../module-kit";
import { readServer, type Panel } from "./files-ui";
import { baseName, parentOf, query } from "./files-types";
import type { ToolAction, toolMenu } from "./files-menu";
import type { FolderTab, Layout } from "./use-folder-tabs";

type Can = (action: string) => boolean;

/** Folder tabs, "+" and the files open in the editor. */
export function FolderTabs({ tabs, active, openFiles, can, onSelect, onClose, onNew, onOpenFiles }: { tabs: FolderTab[]; active: string; openFiles: number; can: Can; onSelect: (id: string) => void; onClose: (id: string) => void; onNew: () => void; onOpenFiles: () => void }) {
  const { t, tokens } = useModuleText();
  return <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: tokens.border }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={t("Pestañas de carpetas")} style={{ flex: 1 }}>
      {tabs.map(tab => {
        const on = tab.id === active, name = tab.path === "/" ? t("Raíz") : baseName(tab.path);
        return <View key={tab.id} style={{ flexDirection: "row", alignItems: "center", maxWidth: 190, borderBottomWidth: 2, borderColor: on ? tokens.brand : "transparent" }}>
          <Pressable accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => onSelect(tab.id)} style={{ minHeight: 46, flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 }}>
            <Ti name="folder" size={16} color={on ? tokens.brand : tokens.textMuted} />
            <View style={{ flexShrink: 1 }}><Text numberOfLines={1} style={{ color: on ? tokens.textPrimary : tokens.textMuted, fontSize: 13, fontWeight: "600" }}>{name}</Text>
              {tab.path === "/" ? null : <Text numberOfLines={1} ellipsizeMode="head" style={{ color: tokens.textMuted, fontSize: 10 }}>{parentOf(tab.path)}</Text>}</View>
          </Pressable>
          {tabs.length > 1 ? <IconAction icon="x" label={t("Cerrar pestaña de carpeta")} onPress={() => onClose(tab.id)} /> : null}
        </View>;
      })}
      {can("files.tabs") ? <IconAction icon="plus" label={t("Nueva pestaña de carpeta")} onPress={onNew} /> : null}
    </ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel={t("Archivos abiertos")} accessibilityState={{ disabled: !openFiles }} disabled={!openFiles} onPress={onOpenFiles} style={{ minHeight: 44, minWidth: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center", opacity: openFiles ? 1 : 0.4 }}>
      <Ti name="files" size={18} color={tokens.textMuted} />{openFiles ? <Text style={{ color: tokens.brand, fontSize: 12, fontWeight: "700" }}>{openFiles}</Text> : null}
    </Pressable>
  </View>;
}

/** Path in steps; a tap on the free part turns it into a field with suggestions. */
export function PathBar({ panelId, token, path, root, canBack, can, onOpen, onBack, onCopy }: Panel & { path: string; root: string; canBack: boolean; can: Can; onOpen: (path: string) => void; onBack: () => void; onCopy: () => void }) {
  const { t, tokens } = useModuleText();
  const [draft, setDraft] = useState<string | null>(null), [hints, setHints] = useState<string[]>([]), scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => { setDraft(null); }, [path]);
  useEffect(() => {
    if (draft === null || !draft.startsWith("/")) { setHints([]); return; }
    let alive = true;
    const timer = setTimeout(() => void readServer<{ suggestions?: { path: string }[] }>(panelId, token, `/api/files/path-suggest?${query({ path: draft })}`).then(data => { if (alive) setHints((data?.suggestions ?? []).slice(0, 8).map(item => item.path)); }, () => { if (alive) setHints([]); }), 200);
    return () => { alive = false; clearTimeout(timer); };
  }, [draft, panelId, token]);
  const go = (target: string) => { const clean = target.trim().replace(/\/+$/, "") || "/"; setDraft(null); if (clean.startsWith("/") && clean !== path) onOpen(clean); };
  const inside = root === "/" || path === root || path.startsWith(`${root}/`), base = inside ? root : "/";
  const steps = path.slice(base === "/" ? 0 : base.length).split("/").filter(Boolean);
  const step = (label: string, target: string, last: boolean) => <Pressable key={target} accessibilityRole="button" accessibilityLabel={target} onPress={() => last ? edit() : go(target)} style={{ minHeight: 38, justifyContent: "center", paddingHorizontal: 5 }}><Text style={{ color: last ? tokens.textPrimary : tokens.textMuted, fontSize: 13, fontWeight: last ? "600" : "400" }}>{label}</Text></Pressable>;
  const edit = () => { if (can("files.editpath")) setDraft(path); };
  return <View style={{ borderBottomWidth: 1, borderColor: tokens.border }}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <IconAction icon="arrow-left" label={t("Carpeta anterior")} disabled={!canBack} onPress={onBack} />
      {draft === null ? <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}>
        {step(t("raíz"), base, !steps.length)}
        {steps.map((name, index) => <React.Fragment key={index}><Text style={{ color: tokens.textMuted }}>/</Text>{step(name, `${base === "/" ? "" : base}/${steps.slice(0, index + 1).join("/")}`, index === steps.length - 1)}</React.Fragment>)}
        {can("files.editpath") ? <Pressable accessibilityRole="button" accessibilityLabel={t("Editar la ruta")} onPress={edit} style={{ flex: 1, minWidth: 24, minHeight: 38 }} /> : null}
      </ScrollView> : <TextInput autoFocus selectTextOnFocus value={draft} onChangeText={setDraft} onSubmitEditing={() => go(draft)} accessibilityLabel={t("Editar la ruta")} placeholder={t("/ruta/al/directorio")} placeholderTextColor={tokens.textMuted} autoCapitalize="none" autoCorrect={false} returnKeyType="go"
        style={{ flex: 1, height: 38, padding: 0, paddingHorizontal: 6, color: tokens.textPrimary, fontSize: 13, writingDirection: "ltr" }} />}
      {draft !== null ? <IconAction icon="x" label={t("Cancelar")} onPress={() => setDraft(null)} /> : can("files.copypath") ? <IconAction icon="copy" label={t("Copiar ruta actual")} onPress={onCopy} /> : null}
    </View>
    {draft !== null && hints.length ? <View accessibilityLabel={t("Sugerencias de ruta")} style={{ borderTopWidth: 1, borderColor: tokens.border }}>
      {hints.map(hint => <Pressable key={hint} accessibilityRole="button" accessibilityLabel={hint} onPress={() => go(hint)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 }}><Ti name="folder" size={15} color={tokens.warning} /><Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textSecondary, fontSize: 13 }}>{hint}</Text></Pressable>)}
    </View> : null}
  </View>;
}

export function ViewBar({ layout, hidden, loading, can, tools, onLayout, onRefresh, onHidden, onTool }: { layout: Layout; hidden: boolean; loading: boolean; can: Can; tools: ReturnType<typeof toolMenu>; onLayout: (layout: Layout) => void; onRefresh: () => void; onHidden: () => void; onTool: (action: ToolAction) => void }) {
  const { t, tokens, language } = useModuleText();
  const [anchor, setAnchor] = useState<TableMenuAnchor | null>(null), button = useRef<ViewInstance>(null);
  const toggle = (on: boolean, glyph: React.ComponentProps<typeof Ti>["name"], label: string, press: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={press} style={{ width: 38, height: 38, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: on ? withAlpha(tokens.brand, 0.14) : "transparent" }}><Ti name={glyph} size={18} color={on ? tokens.brand : tokens.textMuted} /></Pressable>;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 8, paddingVertical: 4, borderBottomWidth: 1, borderColor: tokens.border }}>
    {toggle(layout === "list", "list", t("Vista lista"), () => onLayout("list"))}
    {toggle(layout === "grid", "layout-grid", t("Vista cuadrícula"), () => onLayout("grid"))}
    <IconAction icon="refresh" label={t("Actualizar")} disabled={loading} onPress={onRefresh} />
    {can("files.hidden") ? toggle(hidden, hidden ? "eye" : "eye-off", t("Mostrar archivos ocultos (dotfiles)"), onHidden) : null}
    <View style={{ flex: 1 }} />
    {tools.length ? <Pressable ref={button} accessibilityRole="button" accessibilityLabel={t("Abrir menú de acciones")} accessibilityState={{ expanded: !!anchor }} onPress={() => button.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))} style={{ minHeight: 38, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, paddingHorizontal: 12 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{t("Acciones")}</Text><Ti name="dots-vertical" size={16} color={tokens.textMuted} />
    </Pressable> : null}
    {anchor ? <TableRowMenu anchor={anchor} tokens={tokens} language={language} actions={tools.map(item => ({ id: item.action, label: t(item.text), icon: <Ti name={item.icon} size={16} color={tokens.textMuted} /> }))} onSelect={id => { setAnchor(null); onTool(id as ToolAction); }} onClose={() => setAnchor(null)} /> : null}
  </View>;
}
