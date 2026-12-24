// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { callServerApi, unwrap } from "../../api/serverApi";
import { ModuleSplitLayout } from "../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { useTokens } from "./service-bits";

type Entry = { name: string; path: string; kind: "directory" | "file" };
type Listing = { path: string; entries: Entry[]; truncated: boolean };
type ProjectFile = { path: string; name: string; size: number; content: string | null; truncated: boolean; language: string; binary: boolean };
const ROOT: Entry = { name: "LUXIPANEL", path: "", kind: "directory" };
const SHORTCUTS = [["Módulos del backend", "backend/src/modules"], ["Pantallas del frontend", "frontend/src/pages/panel"], ["Datos y servicios", "backend/src/shared"], ["Rutas de la API", "backend/src/modules/module-dev/routes"], ["Secuencias de comandos", "scripts"]];
const CODE = /\.(?:ts|tsx|js|jsx|astro|py|css|html|sh|mjs|vue|svelte)$/i;
/** Every folder from the root to this path, the root included. */
export const pathTrail = (path: string) => ["", ...path.split("/").filter(Boolean).map((_, index, parts) => parts.slice(0, index + 1).join("/"))];
const nameOf = (path: string) => path.split("/").at(-1) || ROOT.name;

/** Read-only source explorer of the panel: shortcuts, tree, search and content. */
export function NativeProjectExplorerScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const [selected, setSelected] = useState<Entry>(ROOT);
  const [folders, setFolders] = useState<Record<string, Listing>>({});
  const [open, setOpen] = useState<string[]>([""]);
  const [query, setQuery] = useState(""), [search, setSearch] = useState("");
  const [error, setError] = useState(""), [refreshing, setRefreshing] = useState(false);
  const isFile = selected.kind === "file";
  // Folders of another server never enter the tree of this one.
  const generation = useRef(0);
  const cache = useRef<Record<string, Listing>>({});
  const loadFolder = useCallback(async (path: string, fresh = false) => {
    if (cache.current[path] && !fresh) return cache.current[path];
    const current = generation.current;
    const response = await callServerApi(panelId, token, "GET", `/api/module-dev/project/tree?path=${encodeURIComponent(path)}`);
    if (current !== generation.current) return null;
    const listing = unwrap<Listing>(response);
    if (!response.ok || !listing) { setError(response.error || nativeText("No se pudo abrir esta ruta.")); return null; }
    cache.current = { ...cache.current, [path]: listing };
    setFolders(cache.current);
    return listing;
  }, [panelId, token]);
  useEffect(() => {
    generation.current++;
    cache.current = {};
    setFolders({}); setSelected(ROOT); setOpen([""]); setQuery(""); setSearch(""); setError("");
    void loadFolder("");
    return () => { generation.current++; };
  }, [loadFolder]);
  useEffect(() => { const timer = setTimeout(() => setSearch(query.trim()), 250); return () => clearTimeout(timer); }, [query]);
  const file = useServerResource<ProjectFile>(() => callServerApi(panelId, token, "GET", `/api/module-dev/project/file?path=${encodeURIComponent(selected.path)}`), [panelId, token, selected.path], { enabled: isFile });
  const found = useServerResource<{ results: Entry[]; truncated: boolean }>(() => callServerApi(panelId, token, "GET", `/api/module-dev/project/search?q=${encodeURIComponent(search)}`), [panelId, token, search], { enabled: search.length >= 2 });

  /** Opens every folder down to the path and selects it. */
  const reveal = async (path: string, kind: Entry["kind"] = "directory") => {
    setQuery(""); setSearch(""); setError("");
    setSelected({ name: nameOf(path), path, kind });
    const trail = kind === "file" ? pathTrail(path).slice(0, -1) : pathTrail(path);
    setOpen(old => [...new Set([...old, ...trail])]);
    for (const folder of trail) if (!await loadFolder(folder)) return;
  };
  const press = (entry: Entry) => {
    setError(""); setSelected(entry);
    if (entry.kind !== "directory") return;
    setOpen(old => old.includes(entry.path) ? old.filter(path => path !== entry.path) : [...old, entry.path]);
    void loadFolder(entry.path);
  };
  const refresh = async () => {
    setRefreshing(true); setError("");
    const response = await callServerApi(panelId, token, "POST", "/api/module-dev/project/refresh", {});
    if (!response.ok) setError(response.error || nativeText("No se pudo actualizar el árbol."));
    else await Promise.all([...open.map(path => loadFolder(path, true)), isFile ? file.reload() : null, search.length >= 2 ? found.reload() : null]);
    setRefreshing(false);
  };

  const icon = (entry: Entry) => <Ti size={16} color={entry.kind === "directory" ? tokens.brand : tokens.textMuted} name={(entry.kind === "directory" ? "folder" : CODE.test(entry.name) ? "file-code" : "file-text") as TiName} />;
  const branch = (entry: Entry, depth: number): React.ReactNode => {
    const expanded = entry.kind === "directory" && open.includes(entry.path);
    return <View key={entry.path}>
      <Pressable accessibilityRole="button" accessibilityLabel={entry.path || entry.name} accessibilityState={{ selected: selected.path === entry.path, ...(entry.kind === "directory" ? { expanded } : null) }} onPress={() => press(entry)}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36, borderRadius: 6, paddingRight: 8, paddingLeft: 8 + depth * 14, backgroundColor: selected.path === entry.path ? tokens.brandDim : "transparent" }}>
        {icon(entry)}<Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 12 }}>{entry.name}</Text>
        {entry.kind === "directory" ? <Ti name={expanded ? "chevron-down" : "chevron-right"} size={13} color={tokens.textMuted} /> : null}
      </Pressable>
      {expanded ? folders[entry.path]?.entries.map(child => branch(child, depth + 1)) : null}
    </View>;
  };
  const row = (entry: Entry, detail: string, onPress: () => void) => <Pressable key={entry.path} accessibilityRole="button" onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, paddingHorizontal: 8 }}>
    {icon(entry)}<Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13 }}>{entry.name}</Text><Text numberOfLines={1} style={{ maxWidth: "50%", color: tokens.textMuted, fontFamily: "monospace", fontSize: 10 }}>{detail}</Text>
  </Pressable>;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const searching = search.length >= 2, results = found.data?.results ?? [], listing = folders[selected.path];
  const status = !query.trim() ? nativeText("Busca en el código del panel.") : query.trim().length < 2 ? nativeText("Escribe al menos 2 caracteres.")
    : found.error ? found.error : found.loading || search !== query.trim() ? nativeText("Buscando…") : nativeText("{count} resultados", { count: `${results.length}${found.data?.truncated ? "+" : ""}` });
  const meta = isFile
    ? file.data ? `${file.data.language} · ${new Intl.NumberFormat(language).format(file.data.size)} bytes` : file.loading ? nativeText("Cargando código…") : ""
    : listing ? nativeText("{count} elementos", { count: `${listing.entries.length}${listing.truncated ? "+" : ""}` }) : error ? "" : nativeText("Cargando carpeta…");
  const lines = (file.data?.content ?? "").split("\n").length;

  return <ServerModuleScreen title={nativeText("Mapa del proyecto")} onBack={onBack} refreshing={refreshing} onRefresh={() => void refresh()} onRetry={() => void refresh()} guardCode={file.guardCode ?? found.guardCode}
    action={{ label: nativeText("Actualizar árbol"), icon: <Ti name="refresh" />, disabled: refreshing, onPress: () => void refresh() }}>
    <View accessibilityLabel={nativeText("Rutas principales del proyecto")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{SHORTCUTS.map(([label, path]) => <Button key={path} size="sm" variant="secondary" label={nativeText(label)} onPress={() => void reveal(path)} />)}</View>
    <ModuleSplitLayout sidebar={<View style={{ gap: 8 }}>
      <Input draft={false} label={nativeText("Buscar archivo o carpeta")} value={query} onChangeText={setQuery} placeholder={nativeText("Nombre o ruta…")} autoCapitalize="none" autoCorrect={false} />
      <Text accessibilityLiveRegion="polite" style={muted}>{status}</Text>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 320, borderWidth: 1, borderRadius: 8, borderColor: tokens.border }}>
        {searching ? results.length || found.loading ? results.map(entry => row(entry, entry.path, () => void reveal(entry.path, entry.kind))) : <Text style={[muted, { padding: 16 }]}>{nativeText("No hay archivos que coincidan. Prueba otro nombre o ruta.")}</Text> : branch(ROOT, 0)}
      </ScrollView>
    </View>}>
      <View accessibilityLabel={nativeText("Ruta actual")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 }}>{pathTrail(selected.path).map((path, index, trail) => <React.Fragment key={path}>
        {index ? <Text style={muted}>/</Text> : null}
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => void reveal(path, index === trail.length - 1 ? selected.kind : "directory")}><Text style={muted}>{nameOf(path)}</Text></Pressable>
      </React.Fragment>)}</View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{selected.name}</Text><Text style={muted}>{meta}</Text></View>
      {error || (isFile && file.error) ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error || file.error}</Text> : null}
      {!isFile ? <View>
        {listing && !listing.entries.length ? <Text style={[muted, { padding: 20, textAlign: "center" }]}>{nativeText("Esta carpeta no contiene archivos visibles.")}</Text> : null}
        {listing?.entries.map(entry => row(entry, entry.kind === "directory" ? nativeText("carpeta") : entry.path, () => void reveal(entry.path, entry.kind)))}
        {listing?.truncated ? <Text style={muted}>{nativeText("Se muestran los primeros 500 elementos. Usa la búsqueda para localizar otros archivos.")}</Text> : null}
      </View> : file.data?.binary || file.data?.content === null ? <Text style={muted}>{nativeText("Este archivo no es texto UTF-8 y no tiene vista previa de código.")}</Text> : file.data ? <>
        {file.data.truncated ? <Text style={muted}>{nativeText("Vista limitada a los primeros 200 KB del archivo.")}</Text> : null}
        <ScrollView horizontal><View style={{ flexDirection: "row", gap: 14 }}>
          <Text style={{ color: tokens.textMuted, fontFamily: "monospace", fontSize: 12, lineHeight: 18 }}>{Array.from({ length: lines }, (_, index) => index + 1).join("\n")}</Text>
          <Text selectable style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12, lineHeight: 18 }}>{file.data.content}</Text>
        </View></ScrollView>
      </> : null}
    </ModuleSplitLayout>
    <Text style={muted}>{nativeText("Vista de solo lectura del proyecto local. Se omiten dependencias, compilaciones, secretos y enlaces simbólicos.")}</Text>
  </ServerModuleScreen>;
}
