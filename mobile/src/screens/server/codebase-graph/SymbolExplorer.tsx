// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { NativeGraphResult } from "../NativeGraphResult";
import { Card, useTokens } from "../service-bits";
import type { Catalog } from "./graph-model";

/** Query, its name and what it asks for. */
const QUERIES: [string, string, string?][] = [
  ["get_architecture", "Arquitectura"], ["search_graph", "Buscar símbolo", "Nombre o patrón del símbolo"], ["trace_path", "Trazar llamadas", "Nombre de la función"],
  ["get_code_snippet", "Leer símbolo", "Nombre completo del símbolo"], ["index_status", "Estado del índice"], ["detect_changes", "Cambios desde el índice"],
];
/** Arguments of the web for each query; the direction is only of the app. */
export const queryArgs = (tool: string, text: string, limit: number, direction = "") => tool === "search_graph" ? { name_pattern: text, limit } : tool === "trace_path" ? { function_name: text, depth: 3, ...(direction ? { direction } : {}) } : tool === "get_code_snippet" ? { qualified_name: text } : {};

/** Questions to the index of a project, for anyone who may see it. */
export function SymbolExplorer({ panelId, token, catalog, loading, limit }: { panelId: string; token: string; catalog: Catalog | null; loading: boolean; limit: number }) {
  const tokens = useTokens(), language = loadSessionState().language, storageKey = `luxipanel:graph-project:${panelId}`;
  const [projectId, setProjectId] = useState(""), [tool, setTool] = useState("get_architecture"), [text, setText] = useState(""), [direction, setDirection] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [result, setResult] = useState<{ tool: string; value: unknown } | null>(null);
  const run = useRef(0);
  useEffect(() => { void AsyncStorage.getItem(storageKey).then(id => { if (id) setProjectId(old => old || id); }, () => {}); }, [storageKey]);
  const projects = Array.isArray(catalog?.projects) ? catalog.projects : [], project = projects.find(item => item.id === projectId), asks = QUERIES.find(([id]) => id === tool)?.[2];
  const reset = () => { run.current++; setBusy(false); setError(""); setResult(null); };
  const query = async (selected = tool, value = text.trim()) => {
    if (!project) return;
    if (QUERIES.find(([id]) => id === selected)?.[2] && !value) { setError(nativeText("Escribe un término para continuar.")); return; }
    const current = ++run.current;
    setBusy(true); setError(""); setResult(null);
    const response = await callServerApi(panelId, token, "POST", `/api/codebase-graph/projects/${encodeURIComponent(project.id)}/query`, { tool: selected, args: queryArgs(selected, value, limit, direction) });
    if (current !== run.current) return;
    setBusy(false);
    if (response.ok) setResult({ tool: selected, value: unwrap(response) }); else setError(response.error || nativeText("No se pudo consultar el grafo."));
  };
  const index = project?.graphIndex, ready = !!index?.enabled && (index.status === undefined || index.status === "ready");
  const notice = catalog && !catalog.availability?.available ? "El servidor activo no tiene disponible codebase-memory-mcp." : catalog && !projects.length ? "No hay proyectos visibles. Crea uno en el Asistente y activa su índice de código." : "";
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <>
    {notice || error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13 }}>{notice ? nativeText(notice) : error}</Text> : null}
    <Card>
      <Field label={nativeText("Proyecto")}><Select value={project?.id ?? ""} onChange={id => { setProjectId(id); reset(); void AsyncStorage.setItem(storageKey, id).catch(() => {}); }} options={[{ value: "", label: nativeText(loading && !catalog ? "Cargando proyectos…" : "Selecciona un proyecto") }, ...projects.map(item => ({ value: item.id, label: item.title || item.path || item.id }))]} /></Field>
      <Field label={nativeText("Consulta")}><Select value={tool} onChange={next => { setTool(next); setText(""); reset(); }} options={QUERIES.map(([value, label]) => ({ value, label: nativeText(label) }))} /></Field>
      {asks ? <Field label={nativeText("Término de búsqueda")}><Input draft={false} value={text} onChangeText={setText} onSubmitEditing={() => void query()} placeholder={nativeText(asks)} autoCapitalize="none" autoCorrect={false} returnKeyType="search" /></Field> : null}
      {tool === "trace_path" ? <Field label={nativeText("Dirección")}><Select value={direction} onChange={setDirection} options={[{ value: "", label: nativeText("Ambas") }, { value: "inbound", label: nativeText("Quién llama") }, { value: "outbound", label: nativeText("Qué llama") }]} /></Field> : null}
      <Button label={nativeText("Consultar grafo")} loading={busy} disabled={!ready} onPress={() => void query()} />
      {project ? <Text style={muted}>{`${nativeText("Índice: {status}", { status: index?.status || nativeText("sin crear") })}${index?.lastIndexedAt ? ` · ${new Date(index.lastIndexedAt).toLocaleString(language)}` : ""}`}</Text> : null}
    </Card>
    <Card>
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("Resultado")}</Text>
      {busy ? <><ActivityIndicator color={tokens.brand} /><Text style={muted}>{nativeText("Consultando el índice…")}</Text></>
        : result ? <NativeGraphResult limit={limit} value={result.value} tool={result.tool} onCode={name => { setTool("get_code_snippet"); setText(name); void query("get_code_snippet", name); }} /> : <Text style={muted}>{nativeText("Selecciona un proyecto indexado para explorar su grafo.")}</Text>}
    </Card>
  </>;
}
