// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Users } from "lucide-react-native";
import { luxAssistantProxy } from "../../api/client";
import { Select } from "../../components/ui/Select";
import { nativeText } from "../../i18n/native-text";
import { chatController } from "../../features/assistant/chat-controller";
import { chatStore } from "../../features/assistant/chat-store";
import { useAssistantSession } from "../../features/assistant/hooks";
import type { ThemeTokens } from "../../theme/colors";

type ProjectAgent = {
  id: string;
  name: string;
  context?: { projectId?: string; membership?: string } | null;
  capabilities?: { canExecute?: boolean } | null;
};

/** Same rule as the web selector: members of this project that may run. */
export function projectAgents(agents: ProjectAgent[], projectId: string, leaderId?: string | null): ProjectAgent[] {
  return agents
    .filter(({ context, capabilities }) => context?.projectId === projectId && capabilities?.canExecute === true &&
      (context.membership === "direct" || context.membership === "inherited"))
    .sort((a, b) => Number(b.id === leaderId) - Number(a.id === leaderId) || a.name.localeCompare(b.name));
}

/** Picks who answers in the active project. Without a project there is no team. */
export function WorkspaceAgentSelect({ panelId, token, language, colors, leaderId, revision }: {
  panelId: string; token: string; language: string; colors: ThemeTokens; leaderId?: string | null;
  /** Changes when projects or their teams may have changed. */
  revision?: number;
}) {
  const { projectId, agentId, agentName } = useAssistantSession(panelId);
  const [catalog, setCatalog] = useState<{ projectId: string; agents: ProjectAgent[] } | null>(null);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    void luxAssistantProxy<{ agents?: ProjectAgent[]; items?: ProjectAgent[] } | ProjectAgent[]>(
      panelId, token, "GET", `/api/ai/agents?contextProjectId=${encodeURIComponent(projectId)}`,
    ).then((res) => {
      if (!live || res == null) return;
      setCatalog({ projectId, agents: Array.isArray(res) ? res : res.agents ?? res.items ?? [] });
    });
    return () => { live = false; };
  }, [panelId, token, projectId, revision]);

  const members = projectId && catalog?.projectId === projectId ? projectAgents(catalog.agents, projectId, leaderId) : [];
  if (!projectId || (!members.length && !agentId)) return <View style={{ flex: 1 }} />;
  const current = agentId && !members.some((agent) => agent.id === agentId)
    ? [{ value: agentId, label: catalog?.agents.find((agent) => agent.id === agentId)?.name ?? agentName ?? agentId }] : [];
  return <Select compact style={{ flex: 1, minWidth: 0, minHeight: 32, borderRadius: 8 }}
    accessibilityLabel={nativeText("Agentes IA", undefined, language)}
    leading={<Users size={15} color={colors.textMuted} />}
    value={agentId ?? ""}
    options={[
      { value: "", label: nativeText("Todos los agentes", undefined, language) },
      ...current,
      ...members.map((agent) => ({ value: agent.id, label: agent.name })),
    ]}
    onChange={(id) => {
      if (id === (agentId ?? "")) return;
      chatController.newConversation(panelId, { projectId });
      chatStore.patchSession(panelId, { agentId: id || null, agentName: members.find((agent) => agent.id === id)?.name ?? null });
    }} />;
}
