import { DrawerScroll } from "../ui/DrawerScroll";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { luxAssistantProxy } from "../../api/client";
import type { ThemeTokens } from "../../theme/colors";
import type { Messages } from "../../i18n/messages";
import { Select } from "../ui/Select";
import { s } from "./styles";
import { SectionHead, LoadState } from "./parts";
import { AutoRoutingSettings } from "./AutoRoutingSettings";
import { ChatContextSettings, ChatDisplaySettings, ChatProjectSettings } from "./ChatSettings";
import { NotifySettings } from "./NotifySettings";
import { SkillsSettings } from "./SkillsSettings";
import { VoiceSettings } from "./VoiceSettings";
import type { AssistantConfig, AgentsTabPref, ConversationsTabPref } from "./types";

type T = Messages["assistantSettings"];

/** Everything about the chat of this server. The AI itself is chosen only in the chat. */
export function GeneralSubTab({
  panelId,
  token,
  language,
  t,
  tokens,
}: {
  panelId: string;
  token: string;
  language: string;
  t: T;
  tokens: ThemeTokens;
}) {
  const gt = t.generalTabs;
  const [config, setConfig] = useState<AssistantConfig | null>(null);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [busy, setBusy] = useState(false);

  const load = React.useCallback(() => {
    let cancelled = false;
    setStatus("loading");
    void luxAssistantProxy<{ config?: AssistantConfig }>(panelId, token, "GET", "/api/ai/config").then((body) => {
      if (cancelled) return;
      if (body?.config) { setConfig(body.config); setStatus("ready"); }
      else setStatus("error");
    });
    return () => { cancelled = true; };
  }, [panelId, token]);

  useEffect(() => load(), [load]);

  /**
   * Aplica un patch al backend con actualización OPTIMISTA local: fusiona las
   * claves en el config visible de inmediato (así los selects reaccionan aunque
   * el backend aún no acepte los campos `default*`, contrato en despliegue
   * paralelo) y adopta el config devuelto si llega.
   */
  const patch = async (body: Record<string, unknown>, optimistic?: Partial<AssistantConfig>) => {
    if (busy) return;
    setBusy(true);
    if (optimistic) setConfig((cur) => (cur ? { ...cur, ...optimistic } : cur));
    try {
      const res = await luxAssistantProxy<{ config?: AssistantConfig }>(panelId, token, "PUT", "/api/ai/config", body);
      if (res?.config) setConfig(res.config);
    } finally {
      setBusy(false);
    }
  };

  if (status !== "ready" || !config) {
    return <LoadState t={t} tokens={tokens} mode={status === "error" ? "error" : "loading"} onRetry={load} />;
  }

  const agentsTab: AgentsTabPref = config.defaultAgentsTab ?? "leaders";
  const conversationsTab: ConversationsTabPref = config.defaultConversationsTab ?? "agents";
  return (
    <DrawerScroll style={s.scroll} contentContainerStyle={s.scrollContent} nestedScrollEnabled>
      <SectionHead title={t.generalTitle} desc={t.generalDescription} tokens={tokens} />

      {/* Tabs por defecto (dashboard + barra de conversaciones) */}
      <View style={[s.card, { backgroundColor: tokens.bgInput, borderColor: tokens.border }]}>
        <SectionHead title={gt.agentsTabTitle} desc={gt.agentsTabDescription} tokens={tokens} />
        <Select
          options={[
            { value: "leaders", label: gt.agentsTabLeaders },
            { value: "projects", label: gt.agentsTabProjects },
          ]}
          value={agentsTab}
          onChange={(k) => void patch({ defaultAgentsTab: k }, { defaultAgentsTab: k as AgentsTabPref })}
        />
      </View>

      <View style={[s.card, { backgroundColor: tokens.bgInput, borderColor: tokens.border }]}>
        <SectionHead title={gt.convTabTitle} desc={gt.convTabDescription} tokens={tokens} />
        <Select
          options={[
            { value: "agents", label: gt.convTabAgents },
            { value: "loose", label: gt.convTabLoose },
          ]}
          value={conversationsTab}
          onChange={(k) => void patch({ defaultConversationsTab: k }, { defaultConversationsTab: k as ConversationsTabPref })}
        />
      </View>

      <ChatContextSettings panelId={panelId} language={language} tokens={tokens} />
      <ChatProjectSettings panelId={panelId} token={token} language={language} tokens={tokens} />
      <AutoRoutingSettings panelId={panelId} token={token} t={t} tokens={tokens} />
      <VoiceSettings panelId={panelId} token={token} t={t} tokens={tokens} />
      <ChatDisplaySettings config={config} language={language} tokens={tokens} />
      <NotifySettings panelId={panelId} token={token} t={t} tokens={tokens} />
      <SkillsSettings panelId={panelId} token={token} t={t} tokens={tokens} />
    </DrawerScroll>
  );
}

export default GeneralSubTab;
