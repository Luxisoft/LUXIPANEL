import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { ShieldCheck, Sparkles } from "lucide-react-native";
import { nativeChatControls } from "../../i18n/native-chat-controls";
import { getThemeTokens } from "../../theme/colors";
import { useTheme } from "../../hooks/useTheme";
import { Select } from "../ui/Select";
import { PROVIDER_META, ProviderIcon } from "../ProviderIcon";
import { useAssistantChat, useAssistantSession } from "../../features/assistant/hooks";
import type { ApprovalMode } from "../../features/assistant/types";
import { chatController } from "../../features/assistant/chat-controller";
import { PROVIDER_MODELS } from "../../features/assistant/prompt-models";
import { providerEfforts, type AiEffort } from "../../features/assistant/ai-selection";

export function NativePromptSelectors({ panelId, language, approvalMode, approvalOptions, onApprovalChange }: {
  panelId: string;
  language?: string;
  approvalMode: ApprovalMode;
  approvalOptions: { value: string; label: string }[];
  onApprovalChange: (mode: ApprovalMode) => void;
}) {
  const session = useAssistantSession(panelId);
  const chat = useAssistantChat(panelId);
  const { theme } = useTheme();
  const colors = getThemeTokens(theme === "dark");
  const t = nativeChatControls(language);
  const picker = { minWidth: 0, minHeight: 34, paddingHorizontal: 5, borderWidth: 0, borderRadius: 8 };
  const provider = session.provider;
  const [verified, setVerified] = useState<{ provider: string; models: string[] } | null>(null);
  useEffect(() => {
    let live = true;
    void chatController.loadProviderModels(panelId, provider).then(models => {
      if (live) setVerified(models ? { provider, models } : null);
    });
    return () => { live = false; };
  }, [panelId, provider]);
  const known = verified?.provider === provider ? verified.models : PROVIDER_MODELS[provider] ?? [];
  const models = session.model && !known.includes(session.model) ? [session.model, ...known] : known;
  const labels: Record<AiEffort, string> = { "": t.auto, low: t.low, medium: t.medium, high: t.high, xhigh: t.xhigh, max: t.max };
  const efforts = providerEfforts(provider, chat.activeProviderCfg?.mode);
  const providers = provider && !session.providers.includes(provider) ? [provider, ...session.providers] : session.providers;
  return <View style={{ flexDirection: "row", gap: 4, width: "100%" }}>
    <Select compact style={{ ...picker, flex: 1.3 }} placeholder={t.approval} accessibilityLabel={t.approval}
      leading={<ShieldCheck size={13} color={colors.textMuted} />}
      value={approvalMode} options={approvalOptions}
      onChange={value => onApprovalChange(value as ApprovalMode)} />
    <Select compact style={{ ...picker, flex: 1 }} placeholder={t.provider} accessibilityLabel={t.provider}
      leading={<ProviderIcon id={provider} size={13} color={colors.textMuted} />}
      value={provider}
      options={providers.map(value => ({ value, label: PROVIDER_META[value]?.label ?? value }))}
      onChange={next => { void chatController.setProvider(panelId, next); }} />
    <Select compact style={{ ...picker, flex: 1.1 }} placeholder={t.model} accessibilityLabel={t.model}
      value={session.model ?? ""}
      options={[{ value: "", label: t.auto }, ...models.map(value => ({ value, label: value }))]}
      onChange={model => { void chatController.selectAi(panelId, { model }); }} />
    {efforts.length ? <Select compact style={{ ...picker, flex: 0.95 }} placeholder={t.effort} accessibilityLabel={t.effort}
      leading={<Sparkles size={13} color={colors.textMuted} />}
      value={session.effort ?? ""} options={efforts.map(value => ({ value, label: labels[value] }))}
      onChange={effort => { void chatController.selectAi(panelId, { effort: effort as AiEffort }); }} /> : null}
  </View>;
}
