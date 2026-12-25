// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DRAWER_NAV_CLEARANCE } from "../../../components/ui/DrawerNav";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { IconButton } from "../obsidian/NoteTree";
import { listOf, useTokens } from "../service-bits";
import { graphApi, graphTool, indexLabel, projectIndexes, rootProjects, type GraphIndex, type GraphLayout, type GraphNode, type GraphProject } from "./graph-model";
import { GraphCanvas } from "./GraphCanvas";
import { GraphTools } from "./GraphTools";

/** The web asks for 50 000; a phone turns this many without dropping frames. */
const MAX_NODES = 3000;

/** Visual graph of one index, with the tools of the graph service. */
export function GraphView({ panelId, token, projects: visible, loading, active }: { panelId: string; token: string; projects: GraphProject[]; loading: boolean; active: boolean }) {
  const insets = useSafeAreaInsets();
  const tokens = useTokens(), language = loadSessionState().language;
  const [projectId, setProjectId] = useState(""), [index, setIndex] = useState(""), [query, setQuery] = useState(""), [tools, setTools] = useState(false), [selected, setSelected] = useState<GraphNode | null>(null);
  const projects = useMemo(() => rootProjects(visible), [visible]);
  const catalog = useServerResource<{ projects?: GraphIndex[] }>(() => graphTool(panelId, token, "list_projects", {}), [panelId, token], { enabled: active });
  const project = projects.find(item => item.id === projectId), indexes = projectIndexes(project, listOf(catalog.data?.projects));
  const chosen = indexes.some(item => item.name === index) ? index : "";
  const graph = useServerResource<GraphLayout>(async () => {
    const response = await graphApi<Partial<GraphLayout>>(panelId, token, "GET", `api/layout?project=${encodeURIComponent(chosen)}&max_nodes=${MAX_NODES}`);
    return { ...response, data: response.ok ? { nodes: listOf(response.data?.nodes), edges: listOf(response.data?.edges) } : undefined };
  }, [panelId, token, chosen], { enabled: active && !!chosen });
  const layout = chosen ? graph.data : null, busy = loading || catalog.loading && !catalog.data;
  const code = useServerResource<{ source?: string }>(() => graphTool(panelId, token, "get_code_snippet", { project: chosen, qualified_name: selected?.qualified_name, include_neighbors: true }), [panelId, token, chosen, selected?.qualified_name], { enabled: active && !!chosen && !!selected?.qualified_name });
  const error = catalog.error ? "No se pudieron cargar los proyectos." : graph.error || code.error ? "El servidor activo no tiene disponible codebase-memory-mcp." : "";
  const message = busy ? "Cargando proyectos…" : graph.loading ? "Cargando el grafo…" : !projects.length ? "No hay proyectos visibles. Crea uno en el Asistente y activa su índice de código." : !projectId ? "Selecciona un proyecto indexado para explorar su grafo."
    : !chosen ? indexes.length ? "Selecciona una indexación para ver su grafo." : "Este proyecto no tiene indexaciones" : "No hay nodos en esta indexación.";
  const count = (value: number) => value.toLocaleString(language);
  return <View style={{ flex: 1 }}>
    <View style={{ padding: 12, gap: 8, borderBottomWidth: 1, borderColor: tokens.border }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Proyecto")} value={projectId} onChange={id => { setProjectId(id); setIndex(""); setSelected(null); }} options={[{ value: "", label: nativeText(busy ? "Cargando proyectos…" : "Selecciona un proyecto") }, ...projects.map(item => ({ value: item.id, label: item.title }))]} />
        <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Indexación")} disabled={!indexes.length} value={chosen} onChange={name => { setIndex(name); setSelected(null); }} options={[{ value: "", label: nativeText(projectId && !indexes.length ? "Este proyecto no tiene indexaciones" : "Selecciona una indexación") }, ...indexes.map(item => ({ value: item.name, label: indexLabel(project!, item) }))]} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Input draft={false} editable={!!chosen} value={query} onChangeText={setQuery} placeholder={nativeText("Nombre o patrón del símbolo")} accessibilityLabel={nativeText("Nombre o patrón del símbolo")} autoCapitalize="none" autoCorrect={false} /></View>
        <IconButton icon="refresh" label={nativeText("Actualizar grafo")} disabled={!chosen || graph.loading} onPress={() => { setSelected(null); void graph.reload(); }} />
        <Button size="sm" variant={tools ? "primary" : "secondary"} label={nativeText("Arquitectura")} onPress={() => setTools(value => !value)} />
      </View>
    </View>
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13, padding: 12 }}>{nativeText(error)}</Text> : null}
    {tools ? <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, borderBottomWidth: 1, borderColor: tokens.border }} contentContainerStyle={{ padding: 12, paddingBottom: DRAWER_NAV_CLEARANCE + insets.bottom }}><GraphTools panelId={panelId} token={token} project={chosen} active={active} onChange={() => void catalog.reload()} /></ScrollView> : null}
    <View style={{ flex: 1, minHeight: 0 }}>
      {layout?.nodes.length ? <>
        <GraphCanvas key={chosen} layout={layout} query={query.trim()} selected={selected} onSelect={setSelected} />
        <Text style={{ position: "absolute", left: 8, top: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: tokens.border, borderRadius: 6, backgroundColor: tokens.bgCardSolid, color: tokens.textMuted, fontSize: 12 }}>{`${count(layout.nodes.length)} ${nativeText("Símbolos")} · ${count(layout.edges.length)} ${nativeText("relaciones")}`}</Text>
      </> : error ? null : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 }}>
        {busy || graph.loading ? <ActivityIndicator color={tokens.brand} /> : null}
        <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{nativeText(message)}</Text>
      </View>}
      {selected && layout ? <View style={{ position: "absolute", left: 8, right: 8, bottom: DRAWER_NAV_CLEARANCE + insets.bottom, maxHeight: "55%", borderWidth: 1, borderColor: tokens.border, borderRadius: 10, backgroundColor: tokens.bgCardSolid, padding: 12, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{selected.name || selected.qualified_name}</Text><IconButton icon="x" label={nativeText("Cerrar")} onPress={() => setSelected(null)} /></View>
        <Text selectable style={{ color: tokens.textMuted, fontSize: 12 }}>{selected.file_path}</Text>
        {code.loading && !code.data ? <ActivityIndicator color={tokens.brand} /> : code.data ? <ScrollView style={{ flexShrink: 1 }}><Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11, lineHeight: 16 }}>{typeof code.data.source === "string" ? code.data.source : JSON.stringify(code.data, null, 2)}</Text></ScrollView> : null}
      </View> : null}
    </View>
  </View>;
}
