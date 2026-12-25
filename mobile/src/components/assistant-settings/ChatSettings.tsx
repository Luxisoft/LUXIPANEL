import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { luxAssistantProxy } from "../../api/client";
import { Ti } from "../../features/app/Ti";
import { chatController } from "../../features/assistant/chat-controller";
import { useChatProjectVisibility } from "../../features/assistant/chat-project-visibility";
import { useAssistantHeader, useAssistantSession } from "../../features/assistant/hooks";
import { rootProjects } from "../../features/assistant/project-scope";
import { bubblePrefs, type BubblePrefs } from "../../lib/bubble-prefs";
import { nativeText } from "../../i18n/native-text";
import type { ThemeTokens } from "../../theme/colors";
import { PROVIDER_META, PROVIDER_ORDER, ProviderIcon } from "../ProviderIcon";
import { Checkbox } from "../server/Form";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { PanelText as Text } from "../ui/PanelText";
import { SettingsSection, ToggleRow } from "./parts";
import type { AssistantConfig } from "./types";

type Props = { panelId: string; token: string; language: string; tokens: ThemeTokens };

/** How full the context of the open chat is, with the option to compact it. */
export function ChatContextSettings({ panelId, language, tokens }: Omit<Props, "token">) {
  const t = (text: string, params?: Record<string, string | number>) => nativeText(text, params, language);
  const { conversationId } = useAssistantSession(panelId), { ctx, compacting } = useAssistantHeader(panelId);
  if (!conversationId || !ctx?.enabled || !(ctx.limit > 0)) return null;
  const percent = Math.round(ctx.ratio * 100), color = ctx.ratio >= 0.9 ? tokens.danger : ctx.warn ? tokens.warning : tokens.brand;
  return <SettingsSection icon="gauge" title={t("Contexto del chat")} description={t("Compactar resume los mensajes anteriores para dejar espacio a los siguientes.")} tokens={tokens} initiallyOpen>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, percent) }} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: tokens.bgInput, overflow: "hidden" }}><View style={{ height: 6, width: `${Math.min(100, percent)}%`, backgroundColor: color }} /></View>
      <Text style={{ color, fontSize: 13, fontWeight: "600" }}>{percent}%</Text>
      <Button size="sm" variant="secondary" label={t(compacting ? "Compactando…" : "Compactar")} loading={compacting} onPress={() => void chatController.compactNow(panelId)} />
    </View>
  </SettingsSection>;
}

/** Which root projects the picker of the chat offers. */
export function ChatProjectSettings({ panelId, token, language, tokens }: Props) {
  const t = (text: string, params?: Record<string, string | number>) => nativeText(text, params, language);
  const { hiddenIds, setVisible } = useChatProjectVisibility(panelId);
  const [open, setOpen] = useState(false), [attempt, setAttempt] = useState(0), [query, setQuery] = useState(""), [saveError, setSaveError] = useState(false);
  const [projects, setProjects] = useState<{ id: string; title: string; path?: string; parentId?: string | null }[] | "error" | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setProjects(previous => previous === "error" ? null : previous);
    void luxAssistantProxy<{ projects?: { id: string; title: string; path?: string; parentId?: string | null }[] }>(panelId, token, "GET", "/api/ai/projects")
      .then(body => { if (live) setProjects(previous => body?.projects ? rootProjects(body.projects) : previous ?? "error"); });
    return () => { live = false; };
  }, [open, attempt, panelId, token]);
  const rows = Array.isArray(projects) ? projects : [], needle = query.trim().toLocaleLowerCase();
  const matches = rows.filter(project => `${project.title} ${project.path ?? ""}`.toLocaleLowerCase().includes(needle));
  const update = (ids: string[], visible: boolean) => { setSaveError(false); void setVisible(ids, visible).catch(() => setSaveError(true)); };
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <SettingsSection icon="folders" title={t("Proyectos en el chat")} description={t("Elige qué proyectos aparecen en el selector del chat. Se guarda en este teléfono para tu usuario y servidor.")} tokens={tokens} onOpen={() => setOpen(true)}>
    {projects === null ? <ActivityIndicator color={tokens.brand} /> : projects === "error" ? <><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{t("No se pudieron cargar los proyectos.")}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => setAttempt(value => value + 1)} /></>
      : !rows.length ? <Text style={muted}>{t("No hay proyectos principales disponibles.")}</Text> : <>
        <Text style={muted}>{t("{visible} de {total} visibles", { visible: rows.filter(project => !hiddenIds.includes(project.id)).length, total: rows.length })}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button size="sm" variant="secondary" label={t("Mostrar todos")} onPress={() => update(rows.map(project => project.id), true)} />
          <Button size="sm" variant="secondary" label={t("Ocultar todos")} onPress={() => update(rows.map(project => project.id), false)} />
        </View>
        <Input draft={false} value={query} onChangeText={setQuery} placeholder={t("Buscar proyectos…")} />
        {matches.map(project => <Checkbox key={project.id} label={project.path ? `${project.title} · ${project.path}` : project.title} value={!hiddenIds.includes(project.id)} onChange={visible => update([project.id], visible)} />)}
        {!matches.length ? <Text style={muted}>{t("No hay proyectos que coincidan.")}</Text> : null}
        <Text style={{ ...muted, fontSize: 11 }}>{t("El proyecto del chat actual sigue visible mientras lo usas. Ocultar un proyecto conserva sus chats y subproyectos.")}</Text>
      </>}
    {saveError ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{t("No se pudo guardar la selección en este teléfono.")}</Text> : null}
  </SettingsSection>;
}

/** What each provider shows inside a message. */
export function ChatDisplaySettings({ config, language, tokens }: { config: AssistantConfig; language: string; tokens: ThemeTokens }) {
  const t = (text: string) => nativeText(text, undefined, language);
  const [, refresh] = useState(0);
  useEffect(() => bubblePrefs.subscribe(() => refresh(value => value + 1)), []);
  const active = PROVIDER_ORDER.filter(id => (config.providers as Record<string, { active?: boolean } | undefined> | undefined)?.[id]?.active);
  const toggle = (id: string, field: keyof BubblePrefs, label: string, hint?: string) => <ToggleRow key={field} label={t(label)} hint={hint ? t(hint) : undefined} value={bubblePrefs.get(id)[field]} onChange={value => bubblePrefs.set(id, { [field]: value })} tokens={tokens} />;
  return <SettingsSection icon="message" title={t("Chat")} tokens={tokens}>
    {active.map(id => <View key={id}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ProviderIcon id={id} size={16} /><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{PROVIDER_META[id].label}</Text></View>
      {toggle(id, "input", "Mostrar input en burbuja")}
      {toggle(id, "modifiedFiles", "Archivos modificados", "Muestra bajo cada respuesta la lista plegable de archivos creados, editados o eliminados por el agente.")}
      {toggle(id, "terminalLive", "Terminal en vivo", "Activado: muestra la consola de actividad en vivo mientras el agente trabaja. Desactivado: ejecuta en segundo plano (sin consola) y solo muestra el resultado final.")}
    </View>)}
    {!active.length ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Activa uno o más proveedores para chatear en paralelo.")}</Text> : null}
  </SettingsSection>;
}
