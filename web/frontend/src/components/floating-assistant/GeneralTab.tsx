// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useState } from "react";
import {
  assistantApi,
  type AssistantConfigState,
} from "./assistant-api";
import { useAssistantI18n } from "./i18n";
import { AssistantPreferences } from "./AssistantPreferences";
import { uiPrefs, type AgentsTabPref, type ConversationsTabPref } from "./ui-prefs";

interface GeneralTabProps {
  config: AssistantConfigState | null;
  onConfigChange(next: AssistantConfigState): void;
}

/**
 * "General" section of the assistant settings. Holds per-server presentation
 * defaults for the panel: which tab starts active in the Agents / Conversations
 * lists. The AI (provider, model and reasoning) is chosen only in the chat.
 *
 * Defaults are persisted in the assistant configuration for the current user
 * and target, and mirrored into uiPrefs.
 */
export function GeneralTab({ config, onConfigChange }: GeneralTabProps) {
  const t = useAssistantI18n();
  const ct = t.chatTab as Record<string, any>;
  const sm = t.settingsModal as Record<string, any>;

  const [prefs, setPrefs] = useState(() => uiPrefs.get());

  // The persisted server value (config) is authoritative; fall back to the
  // localStorage mirror only while the backend hasn't returned the field yet.
  const agentsTabValue = config?.defaultAgentsTab ?? prefs.defaultAgentsTab;
  const conversationsTabValue = config?.defaultConversationsTab ?? prefs.defaultConversationsTab;
  const setAgentsTabPref = (v: AgentsTabPref) => {
    uiPrefs.set({ defaultAgentsTab: v });
    setPrefs(uiPrefs.get());
    void assistantApi
      .patchConfig({ defaultAgentsTab: v })
      .then(onConfigChange)
      .catch(() => { /* backend persistence pending; localStorage keeps it */ });
  };
  const setConversationsTabPref = (v: ConversationsTabPref) => {
    uiPrefs.set({ defaultConversationsTab: v });
    setPrefs(uiPrefs.get());
    void assistantApi
      .patchConfig({ defaultConversationsTab: v })
      .then(onConfigChange)
      .catch(() => { /* backend persistence pending; localStorage keeps it */ });
  };
  const selectClass =
    "mt-2 w-full rounded-[0.3rem] border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="space-y-6 px-3 @xl:px-0">
      {/* Default tabs (dashboard + chat sidebar). */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
        <div>
          <label htmlFor="lxp-assistant-default-agents-tab" className="text-sm font-semibold text-foreground">
            {sm.defaultTabs?.agentsTitle}
          </label>
          <p className="mt-1 text-xs text-muted-foreground">{sm.defaultTabs?.agentsDescription}</p>
          <select
            id="lxp-assistant-default-agents-tab"
            value={agentsTabValue}
            onChange={(e) => setAgentsTabPref(e.currentTarget.value as AgentsTabPref)}
            className={selectClass}
          >
            <option value="leaders">{ct.projectLeaders ?? "Líderes"}</option>
            <option value="projects">{ct.projectsTab ?? "Proyectos"}</option>
          </select>
        </div>
        <div>
          <label htmlFor="lxp-assistant-default-conversations-tab" className="text-sm font-semibold text-foreground">
            {sm.defaultTabs?.conversationsTitle}
          </label>
          <p className="mt-1 text-xs text-muted-foreground">{sm.defaultTabs?.conversationsDescription}</p>
          <select
            id="lxp-assistant-default-conversations-tab"
            value={conversationsTabValue}
            onChange={(e) => setConversationsTabPref(e.currentTarget.value as ConversationsTabPref)}
            className={selectClass}
          >
            <option value="agents">{ct.chatsWithAgents ?? "Agentes IA"}</option>
            <option value="loose">{ct.chatsLoose ?? "Sueltos / Proyectos"}</option>
          </select>
        </div>
      </div>

      {config && (
        <>
          <div className="border-t border-border" role="separator" />
          <AssistantPreferences config={config} onChange={onConfigChange} />
        </>
      )}
    </div>
  );
}
