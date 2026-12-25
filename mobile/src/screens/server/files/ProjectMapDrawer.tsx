// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NativeFlowchart } from "../../../components/NativeFlowchart";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { icon, Note, reasonOf, useFiles, useLoad, type DrawerProps } from "./files-ui";
import { query } from "./files-types";

type ProviderState = { mode?: string; api?: { hasApiKey?: boolean }; cli?: { installed?: boolean; loggedIn?: boolean } };
export type AssistantConfig = { activeProvider?: string; providers?: Record<string, ProviderState | undefined> };
type ProjectMap = { project: { name: string; type?: string; summary?: string }; tabs: { id: string; title: string; plainExplanation?: string; mermaid: string }[]; provider?: string; generatedAt?: string };
const NAMES: Record<string, string> = { claude: "Claude", codex: "Codex", gemini: "Gemini", deepseek: "DeepSeek", grok: "Grok", minimax: "MiniMax" };
/** Providers that can answer now: with a key, or with their CLI signed in. */
export const usableProviders = (config: AssistantConfig | null) => Object.keys(NAMES).filter(id => {
  const slot = config?.providers?.[id];
  return !!slot && ((slot.mode === "api" && !!slot.api?.hasApiKey) || (slot.mode === "cli" && !!slot.cli?.installed && !!slot.cli.loggedIn));
});

export function ProjectMapDrawer({ panelId, token, dir, onClose }: DrawerProps & { dir: string }) {
  const { t, tokens, language, read, send } = useFiles(panelId, token);
  const visible = useNativeModuleVisible();
  const config = useLoad(async () => { const data = await read<{ config?: AssistantConfig } & AssistantConfig>("/api/ai/config", t("No se pudo cargar la configuración de Agentes IA.")); return data?.config ?? data; }, []);
  const saved = useLoad(async () => (await read<{ map?: ProjectMap | null }>(`/api/ai/project-map?${query({ path: dir })}`))?.map ?? null, [dir]);
  const [provider, setProvider] = useState(""), [tab, setTab] = useState(""), [job, setJob] = useState(""), [starting, setStarting] = useState(false), [error, setError] = useState(""), [explained, setExplained] = useState(true);
  const providers = usableProviders(config.data);
  useEffect(() => { if (!provider && providers.length) setProvider(providers.includes(config.data?.activeProvider ?? "") ? config.data!.activeProvider! : providers[0]); }, [config.data]);
  const generate = async () => {
    setStarting(true); setError("");
    try {
      const failure = t("No se pudo iniciar la generación."), data = await send<{ jobId?: string }>("POST", "/api/ai/project-map/generate", { path: dir, providerId: provider }, failure);
      if (!data?.jobId) throw new Error(failure);
      setJob(data.jobId);
    } catch (cause) { setError(reasonOf(cause)); } finally { setStarting(false); }
  };
  useEffect(() => {
    if (!job || !visible) return;
    let stopped = false, timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const state = await read<{ state?: string; error?: string }>(`/api/ai/project-map/status?${query({ jobId: job })}`).catch(() => null);
      if (stopped) return;
      if (state?.state === "done") { await saved.reload(); if (!stopped) setJob(""); return; }
      if (state?.state === "error" || state?.state === "unknown") { setError(state.error || t("La generación falló.")); setJob(""); return; }
      timer = setTimeout(() => void poll(), 2500);
    };
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [job, visible]);
  const map = saved.data, selected = map?.tabs.find(item => item.id === tab) ?? map?.tabs[0], working = starting || !!job;
  return <FormDrawer visible onClose={onClose} title={t("Mapa del proyecto")} language={language}>
    <Note>{dir}</Note>
    <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Select value={provider} onChange={setProvider} accessibilityLabel={t("Proveedor IA")} placeholder={t("Sin proveedores")} options={providers.map(value => ({ value, label: NAMES[value] }))} /></View>
      <Button icon={icon("sparkles")} label={map ? t("Regenerar") : t("Generar mapa")} loading={working} disabled={!provider} onPress={() => void generate()} /></View>
    {config.error ? <Note danger>{config.error}</Note> : config.data && !providers.length ? <Note>{t("No hay proveedores de IA habilitados. Configura uno en el módulo Agentes IA.")}</Note> : null}
    {error || saved.error ? <Note danger>{error || saved.error}</Note> : null}
    {working ? <View style={{ alignItems: "center", gap: 10, paddingVertical: 20 }}><ActivityIndicator color={tokens.brand} /><Note>{t("La IA está leyendo el proyecto y dibujando el mapa. Esto puede tardar un poco…")}</Note></View> : null}
    {!map ? saved.loading ? <ActivityIndicator color={tokens.brand} /> : working ? null : <Note>{t("Genera un mapa visual y sencillo de este proyecto. Elige un proveedor de IA y pulsa «Generar mapa».")}</Note> : <>
      <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: "700" }}>{map.project?.name || t("Proyecto")}{map.project?.type ? ` · ${map.project.type}` : ""}</Text>
      {map.project?.summary ? <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{map.project.summary}</Text> : null}
      {map.generatedAt ? <Note>{t("Generado {date}", { date: new Date(map.generatedAt).toLocaleString(language) })}</Note> : null}
      <SegmentedControl scroll value={selected?.id ?? ""} onChange={setTab} items={map.tabs.map(item => ({ key: item.id, label: item.title }))} />
      {selected ? <><NativeFlowchart source={selected.mermaid} />
        <Button size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} label={explained ? t("Ocultar explicación") : t("Mostrar explicación")} onPress={() => setExplained(!explained)} />
        {explained && selected.plainExplanation ? <Text style={{ color: tokens.textSecondary, fontSize: 13, lineHeight: 19 }}>{selected.plainExplanation}</Text> : null}</> : null}
    </>}
  </FormDrawer>;
}
