// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { View } from "react-native";
import { Ti } from "../../features/app/Ti";
import { agentRoleLabel, historicalAgents, projectAgents, useProjectTeam } from "../../features/assistant/project-team";
import { Select } from "../../components/ui/Select";
import { nativeText } from "../../i18n/native-text";
import { chatController } from "../../features/assistant/chat-controller";
import { chatStore } from "../../features/assistant/chat-store";
import { useAssistantSession } from "../../features/assistant/hooks";
import type { ThemeTokens } from "../../theme/colors";

/** Picks who answers in the active project. Without a project there is no team. */
export function WorkspaceAgentSelect({ panelId, token, language, colors, leaderId, revision }: {
  panelId: string; token: string; language: string; colors: ThemeTokens; leaderId?: string | null;
  /** Changes when projects or their teams may have changed. */
  revision?: number;
}) {
  const { projectId, agentId, agentName } = useAssistantSession(panelId);
  const team = useProjectTeam(panelId, token, projectId, revision);
  const label = (text: string) => nativeText(text, undefined, language);
  const members = projectId ? projectAgents(team.agents, projectId, leaderId) : [];
  const former = projectId ? historicalAgents(team.agents, projectId, agentId) : [];
  if (!projectId || (!members.length && !agentId)) return <View style={{ flex: 1 }} />;
  // The selected agent is always listed, even while the team is loading.
  const current = agentId && ![...members, ...former].some((agent) => agent.id === agentId) ? [{ value: agentId, label: agentName ?? agentId }] : [];
  return <Select compact style={{ flex: 1, minWidth: 0, minHeight: 36, borderRadius: 9 }}
    accessibilityLabel={nativeText("Agentes IA", undefined, language)}
    leading={<Ti name="users" size={18} color={colors.textMuted} />}
    value={agentId ?? ""}
    options={[
      { value: "", label: nativeText("Todos los agentes", undefined, language) },
      ...current,
      ...members.map((agent) => ({ value: agent.id, label: `[${agentRoleLabel(agent, team.roles, leaderId, { leader: label("Líder"), agent: label("Agente") })}] ${agent.name}` })),
      ...former.map((agent) => ({ value: agent.id, label: `${agent.name} · ${label("Histórico: no disponible para nuevos chats")}` })),
    ]}
    onChange={(id) => {
      if (id === (agentId ?? "")) return;
      chatController.newConversation(panelId, { projectId });
      chatStore.patchSession(panelId, { agentId: id || null, agentName: team.agents.find((agent) => agent.id === id)?.name ?? null });
    }} />;
}
