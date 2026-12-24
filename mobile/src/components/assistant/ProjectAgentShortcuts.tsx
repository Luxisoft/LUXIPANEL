import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Ti, type TiName } from "../../features/app/Ti";
import { agentRoleLabel, projectAgents, useAgentActivity, useProjectTeam, type AgentShortcutState } from "../../features/assistant/project-team";
import type { Project } from "../../features/assistant/types";
import { nativeText } from "../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../theme/colors";
import { AgentAvatar } from "../assistant-settings/agents/AgentAvatar";
import { PanelText as Text } from "../ui/PanelText";

type State = AgentShortcutState | "loading" | "unavailable";
const LABEL: Record<State, string> = { available: "Disponible", running: "En ejecución", waiting: "Necesita tu atención", failed: "Ejecución con error", done: "Respuesta lista", loading: "Cargando estado…", unavailable: "Estado no disponible" };
const ICON: Partial<Record<State, TiName>> = { waiting: "clock", failed: "alert-circle", done: "circle-check", unavailable: "cloud-off" };

/** Landing of a project: its agents, with who is busy and what is unread. */
export function ProjectAgentShortcuts({ panelId, token, language, tokens, projectId, projects, leaderId, onSelect }: {
  panelId: string; token: string; language?: string; tokens: ThemeTokens; projectId: string; projects: (Project & { teamId?: string | null })[]; leaderId?: string | null;
  onSelect: (agent: { id: string; name: string }) => void;
}) {
  const t = (text: string, params?: Record<string, string | number>) => nativeText(text, params, language);
  const team = useProjectTeam(panelId, token, projectId);
  const members = projectAgents(team.agents, projectId, leaderId);
  const { activity, loading, error } = useAgentActivity(panelId, token, projectId, projects, members, !team.loading);
  if (!members.length) return <Text accessibilityRole="text" style={{ color: tokens.textMuted, fontSize: 14, textAlign: "center", marginTop: 16 }}>{t(team.loading ? "Cargando estado…" : team.failed ? "No se pudo cargar esta información." : "Este proyecto aún no tiene agentes.")}</Text>;
  return <View accessibilityLabel={t("Agentes del proyecto")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
    {members.map(agent => {
      const value = activity.get(agent.id) ?? { state: "available" as const, unreadCount: 0 };
      const state: State = error ? "unavailable" : loading ? "loading" : value.state, icon = ICON[state];
      const role = agentRoleLabel(agent, team.roles, leaderId, { leader: t("Líder"), agent: t("Agente") });
      const color = state === "running" ? tokens.brand : state === "waiting" ? tokens.warning : state === "failed" ? tokens.danger : state === "done" ? tokens.success : tokens.textMuted;
      const unread = !loading && !error ? value.unreadCount : 0;
      return <Pressable key={agent.id} accessibilityRole="button" onPress={() => onSelect(agent)}
        accessibilityLabel={`${t("Seleccionar a {name}", { name: agent.name })} · ${role} · ${t(LABEL[state])}${unread ? ` · ${t("Mensajes sin leer: {count}", { count: unread })}` : ""}`}
        style={({ pressed }) => ({ width: "48.5%", flexGrow: 1, minHeight: 72, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderRadius: 12, borderColor: pressed ? tokens.brand : tokens.border, backgroundColor: pressed ? withAlpha(tokens.brand, 0.08) : tokens.bgCardSolid })}>
        <View>
          <AgentAvatar config={agent.avatarConfig} seed={agent.id} size={32} tokens={tokens} />
          {unread ? <View style={{ position: "absolute", top: -6, end: -5, minWidth: 19, height: 19, paddingHorizontal: 3, borderRadius: 10, borderWidth: 2, borderColor: tokens.bgCardSolid, backgroundColor: tokens.danger, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#ffffff", fontSize: 9, fontWeight: "700" }}>{unread > 99 ? "99+" : unread}</Text></View> : null}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{agent.name}</Text>
          <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 11 }}>{role}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {state === "running" ? <ActivityIndicator size={10} color={color} /> : icon ? <Ti name={icon} size={11} color={color} /> : <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: color }} />}
            <Text numberOfLines={1} style={{ color, fontSize: 10.5, flex: 1 }}>{t(LABEL[state])}</Text>
          </View>
        </View>
      </Pressable>;
    })}
  </View>;
}
