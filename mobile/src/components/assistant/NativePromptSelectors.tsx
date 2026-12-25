import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Ti } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { nativeChatControls } from "../../i18n/native-chat-controls";
import { getThemeTokens, type ThemeTokens } from "../../theme/colors";
import { useTheme } from "../../hooks/useTheme";
import { FormSheet } from "../ui/FormSheet";
import { PanelText as Text } from "../ui/PanelText";
import { Select } from "../ui/Select";
import { PROVIDER_META, ProviderIcon } from "../ProviderIcon";
import { useAssistantChat, useAssistantComposer, useAssistantSession } from "../../features/assistant/hooks";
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
  const { speed } = useAssistantComposer(panelId);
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
  const mode = approvalOptions.findIndex(option => option.value === approvalMode);
  const approval = approvalOptions[mode] ?? approvalOptions[0];
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, width: "100%" }}>
    {provider === "codex" ? <Select compact style={{ ...picker, flexBasis: "100%" }} placeholder={nativeText("Velocidad", undefined, language)} accessibilityLabel={nativeText("Velocidad", undefined, language)}
      leading={<Ti name="bolt" size={14} color={colors.textMuted} />}
      value={speed ?? "normal"} options={[{ value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }]}
      onChange={value => { void chatController.setOptions(panelId, { speed: value as "normal" | "fast" }); }} /> : null}
    <Select compact style={{ ...picker, flex: 1.25 }} placeholder={t.provider} accessibilityLabel={t.provider}
      leading={<ProviderIcon id={provider} size={13} color={colors.textMuted} />}
      value={provider}
      options={providers.map(value => ({ value, label: PROVIDER_META[value]?.label ?? value }))}
      onChange={next => { void chatController.setProvider(panelId, next); }} />
    <Pressable accessibilityRole="button" accessibilityLabel={`${t.approval}: ${approval?.label ?? ""}`}
      onPress={() => onApprovalChange(approvalOptions[(mode + 1) % approvalOptions.length]!.value as ApprovalMode)}
      style={{ ...picker, flex: 0.85, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.bgInput }}>
      <Ti name="shield-check" size={13} color={colors.textMuted} />
      <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontSize: 10, fontWeight: "500" }}>{approval?.label}</Text>
    </Pressable>
    <Select compact style={{ ...picker, flex: 1 }} placeholder={t.model} accessibilityLabel={t.model}
      value={session.model ?? ""}
      options={[{ value: "", label: t.auto }, ...models.map(value => ({ value, label: value }))]}
      onChange={model => { void chatController.selectAi(panelId, { model }); }} />
    {efforts.length ? <EffortPicker style={{ ...picker, flex: 0.65 }} colors={colors} language={language} title={t.effort} model={session.model || t.auto}
      levels={efforts.map(value => ({ value, label: labels[value] }))} value={(session.effort ?? "") as AiEffort}
      onChange={effort => { void chatController.selectAi(panelId, { effort }); }} /> : null}
  </View>;
}

/** Reasoning effort as a slider: tap a step or drag along the track. */
function EffortPicker({ levels, value, onChange, title, model, language, colors, style }: {
  levels: { value: AiEffort; label: string }[]; value: AiEffort; onChange: (value: AiEffort) => void; title: string; model: string; language?: string; colors: ThemeTokens; style: object;
}) {
  const [open, setOpen] = useState(false), [width, setWidth] = useState(0), [draft, setDraft] = useState<number | null>(null);
  const saved = Math.max(0, levels.findIndex(level => level.value === value)), index = draft ?? saved, last = levels.length - 1;
  const at = (x: number) => width ? Math.max(0, Math.min(last, Math.round(x / width * last))) : index;
  const settle = (next: number) => { setDraft(null); if (next !== saved) onChange(levels[next]!.value); };
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${levels[saved]!.label}`} onPress={() => setOpen(true)} style={[style, { flexDirection: "row", alignItems: "center", backgroundColor: colors.bgInput }]}>
      <Text numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontSize: 10, fontWeight: "500" }}>{levels[saved]!.label}</Text><Ti name="chevron-down" size={10} color={colors.textMuted} />
    </Pressable>
    <FormSheet visible={open} onClose={() => setOpen(false)} title={title} language={language}>
      <View style={{ paddingHorizontal: 20, paddingVertical: 16, gap: 14 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "700" }}>{levels[index]!.label}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{nativeText("Un nivel más alto dedica más tiempo al razonamiento antes de responder", undefined, language)}</Text>
        <View accessible accessibilityRole="adjustable" accessibilityLabel={title} accessibilityValue={{ min: 0, max: last, now: index, text: levels[index]!.label }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={event => settle(Math.max(0, Math.min(last, saved + (event.nativeEvent.actionName === "increment" ? 1 : -1))))}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
          onResponderGrant={event => setDraft(at(event.nativeEvent.locationX))} onResponderMove={event => setDraft(at(event.nativeEvent.locationX))}
          onResponderRelease={() => settle(index)} onResponderTerminate={() => setDraft(null)}
          onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ height: 44, justifyContent: "center", direction: "ltr" }}>
          <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: colors.bgInput }}><View style={{ height: 8, borderRadius: 4, width: `${last ? index / last * 100 : 100}%`, backgroundColor: colors.brand }} /></View>
          {levels.map((level, step) => <View key={level.value} pointerEvents="none" style={{ position: "absolute", left: last ? width * step / last - (step === index ? 11 : 2) : 0, width: step === index ? 22 : 4, height: step === index ? 22 : 4, borderRadius: 11, borderWidth: step === index ? 2 : 0, borderColor: colors.brand, backgroundColor: step === index ? colors.bgPrimary : colors.textMuted }} />)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", direction: "ltr" }}>{levels.map((level, step) => <Text key={level.value} style={{ color: step === index ? colors.brand : colors.textMuted, fontSize: 11 }}>{level.label}</Text>)}</View>
        <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "center" }}>{`${model} · ${levels[index]!.label}`}</Text>
      </View>
    </FormSheet>
  </>;
}
