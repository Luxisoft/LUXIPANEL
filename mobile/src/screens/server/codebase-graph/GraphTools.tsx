// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { ConfirmDialog } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { Card, listOf, useTokens } from "../service-bits";
import { graphApi, graphTool, type GraphIndex } from "./graph-model";

type Tab = "projects" | "folders" | "schema" | "adr" | "processes" | "logs";
const TABS: [Tab, string][] = [["projects", "Proyectos"], ["folders", "Carpetas"], ["schema", "Esquema"], ["adr", "ADR"], ["processes", "Procesos"], ["logs", "Registros"]];
type Process = { pid: number; command?: string; cpu?: number; rss_mb?: number };
type Data = { projects?: GraphIndex[]; path?: string; parent?: string; dirs?: string[]; content?: string; processes?: Process[]; lines?: string[] };
const UNAVAILABLE = "El servidor activo no tiene disponible codebase-memory-mcp.";

/** Indexes, folders, schema, decisions, processes and log of the graph service. */
export function GraphTools({ panelId, token, project, active, onChange }: { panelId: string; token: string; project: string; active: boolean; onChange: () => void }) {
  const tokens = useTokens();
  const [tab, setTab] = useState<Tab>("projects"), [path, setPath] = useState(""), [draftPath, setDraftPath] = useState(""), [roots, setRoots] = useState("");
  const [adr, setAdr] = useState<{ project: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState<{ text: string; run: () => ReturnType<typeof graphApi> } | null>(null);
  const needsProject = tab === "schema" || tab === "adr";
  const read = useServerResource<{ tab: Tab; value: Data }>(async () => {
    const response = tab === "projects" ? await graphTool<Data>(panelId, token, "list_projects", {}) : tab === "schema" ? await graphTool<Data>(panelId, token, "get_graph_schema", { project })
      : await graphApi<Data>(panelId, token, "GET", tab === "adr" ? `api/adr?project=${encodeURIComponent(project)}` : tab === "folders" ? `api/browse?path=${encodeURIComponent(path)}` : tab === "logs" ? "api/logs?lines=200" : "api/processes");
    return { ...response, data: response.ok ? { tab, value: response.data ?? {} } : undefined } as typeof response & { data?: { tab: Tab; value: Data } };
  }, [panelId, token, tab, needsProject ? project : "", tab === "folders" ? path : ""], { enabled: active && (!needsProject || !!project) });
  const data = read.data?.tab === tab ? read.data.value : null;
  const reload = useRef(read.reload);
  reload.current = read.reload;
  useEffect(() => {
    if (!active || tab !== "processes" && tab !== "logs") return;
    const timer = setInterval(() => void reload.current(), 3000);
    return () => clearInterval(timer);
  }, [active, tab]);
  // The text of the person survives a refresh; another project brings its own.
  useEffect(() => { if (tab === "adr" && data && adr?.project !== project) setAdr({ project, text: data.content ?? "" }); }, [tab, data, project, adr?.project]);
  const go = (next: string) => { setPath(next); setDraftPath(next); };
  const perform = async (run: () => ReturnType<typeof graphApi>) => {
    setBusy(true); setFailed(false);
    const response = await run();
    setBusy(false);
    if (!response.ok) { setFailed(true); return false; }
    clearSavedChanges(panelId);
    void read.reload(); onChange();
    return true;
  };
  const index = async () => {
    for (const root of (roots.trim() || data?.path || path).split("\n").map(value => value.trim()).filter(Boolean)) if (!(await perform(() => graphApi(panelId, token, "POST", "api/index", { root_path: root })))) return;
    setRoots("");
  };
  const mono = { color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11 } as const, muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const row = (key: string | number, title: string, detail: string, action: string, run: () => ReturnType<typeof graphApi>) => <Card key={key}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{title}</Text>
    <Text selectable style={mono}>{detail}</Text>
    <Button size="sm" variant="danger" style={{ alignSelf: "flex-start" }} disabled={busy} label={nativeText(action)} onPress={() => setConfirm({ text: `${nativeText(action)} · ${title}`, run })} />
  </Card>;
  return <View style={{ gap: 10 }}>
    <SegmentedControl scroll value={tab} onChange={key => { setTab(key as Tab); setFailed(false); }} items={TABS.map(([key, label]) => ({ key, label: nativeText(label) }))} />
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="refresh" />} label={nativeText("Actualizar")} loading={read.loading && !!data} onPress={() => void read.reload()} />
    {failed || read.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13 }}>{nativeText(UNAVAILABLE)}</Text> : null}
    {needsProject && !project ? <Text style={muted}>{nativeText("Selecciona un proyecto indexado para explorar su grafo.")}</Text> : read.loading && !data ? <ActivityIndicator color={tokens.brand} /> : null}
    {tab === "projects" ? listOf(data?.projects).map(item => row(item.name, item.name, item.root_path, "Eliminar índice", () => graphApi(panelId, token, "DELETE", `api/project?name=${encodeURIComponent(item.name)}`))) : null}
    {tab === "folders" ? <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Input draft={false} value={draftPath} onChangeText={setDraftPath} onSubmitEditing={() => setPath(draftPath.trim())} accessibilityLabel={nativeText("Ruta")} placeholder={data?.path ?? "/"} autoCapitalize="none" autoCorrect={false} returnKeyType="go" /></View>
        <Button size="sm" variant="secondary" icon={<Ti name="arrow-up" />} label={nativeText("Subir")} onPress={() => go(data?.parent ?? "/")} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{listOf(data?.dirs).map(dir => <Button key={dir} size="sm" variant="secondary" icon={<Ti name="folder" />} label={dir} onPress={() => go(`${data?.path ?? path}/${dir}`.replace(/\/+/g, "/"))} />)}</View>
      <Input value={roots} onChangeText={setRoots} multiline accessibilityLabel={nativeText("Ruta")} placeholder={data?.path ?? path} autoCapitalize="none" autoCorrect={false} style={{ minHeight: 76, fontFamily: "monospace" }} />
      <Button size="sm" label={nativeText("Indexar")} loading={busy} disabled={!roots.trim() && !path} onPress={() => void index()} />
    </> : null}
    {tab === "schema" && project && data ? <Text selectable style={mono}>{JSON.stringify(data, null, 2)}</Text> : null}
    {tab === "adr" && project && adr?.project === project ? <>
      <Input value={adr.text} onChangeText={text => setAdr({ project, text })} multiline textAlignVertical="top" accessibilityLabel="ADR" style={{ minHeight: 220, fontFamily: "monospace" }} />
      <Button size="sm" label={nativeText("Guardar")} loading={busy} onPress={() => void perform(() => graphApi(panelId, token, "POST", "api/adr", { project, content: adr.text }))} />
    </> : null}
    {tab === "processes" ? listOf(data?.processes).map(item => row(item.pid, String(item.pid), `${item.command ?? ""} · ${item.cpu ?? 0}% · ${item.rss_mb ?? 0} MB`, "Detener proceso", () => graphApi(panelId, token, "POST", "api/process-kill", { pid: item.pid }))) : null}
    {tab === "logs" && data ? <Text selectable style={mono}>{listOf(data.lines).join("\n")}</Text> : null}
    <ConfirmDialog visible={!!confirm} danger title={nativeText("Confirmar")} message={confirm?.text ?? ""} confirmLabel={nativeText("Confirmar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setConfirm(null)}
      onConfirm={async () => { if (!(await perform(confirm!.run))) throw new Error(nativeText(UNAVAILABLE)); setConfirm(null); }} />
  </View>;
}
