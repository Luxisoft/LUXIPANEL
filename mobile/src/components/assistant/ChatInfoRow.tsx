import React, { useState } from "react";
import * as Clipboard from "expo-clipboard";
import { Image, Pressable, View } from "react-native";
import { Ti, type TiName } from "../../features/app/Ti";
import { chatController } from "../../features/assistant/chat-controller";
import { useAssistantChat, useAssistantComposer, useAssistantHeader, useAssistantSession } from "../../features/assistant/hooks";
import { getMessages } from "../../i18n";
import { nativeText } from "../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../theme/colors";
import { AttachmentLightbox } from "../AssistantComposerExtras";
import { PanelText as Text } from "../ui/PanelText";
import { formatTokens } from "./format";
import type { AssistantStrings } from "./types";

/** Between the buttons and the selectors: way back, chat ID, tokens and what is about to be sent. */
export const ChatInfoRow = React.memo(function ChatInfoRow({ panelId, language, t, tokens }: { panelId: string; language?: string; t: AssistantStrings; tokens: ThemeTokens }) {
  const session = useAssistantSession(panelId), { leaderConv } = useAssistantChat(panelId), header = useAssistantHeader(panelId), { attachments } = useAssistantComposer(panelId);
  const [copied, setCopied] = useState(false), [preview, setPreview] = useState<number | null>(null);
  const ct = getMessages(language).assistantComposer, id = session.conversationId;
  const images = attachments.filter(file => file.mime.startsWith("image/") && file.previewUri);
  const all = !!session.projectId && (!!session.agentId || !!id);
  if (!id && !all && !attachments.length && !header.tokensTotal) return null;
  const pill = (label: string, icon: TiName, onPress: () => void, brand = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
    style={{ height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: brand ? withAlpha(tokens.brand, 0.3) : tokens.border, backgroundColor: brand ? withAlpha(tokens.brand, 0.1) : tokens.bgInput }}>
    <Ti name={icon} size={12} color={brand ? tokens.brand : tokens.textMuted} /><Text style={{ fontSize: 10, color: brand ? tokens.brand : tokens.textMuted }}>{label}</Text>
  </Pressable>;
  const copy = () => { if (id) void Clipboard.setStringAsync(id).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); };
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingBottom: 6, backgroundColor: tokens.bgPrimary }}>
    {id && leaderConv ? pill(t.backToLeader ?? "Volver al chat del líder", "arrow-back-up", () => chatController.openConversation(panelId, leaderConv.conversationId), true) : null}
    {all ? pill(nativeText("Todos los agentes", undefined, language), "arrow-back-up", () => chatController.newConversation(panelId, { projectId: session.projectId ?? undefined }), true) : null}
    {id ? pill(copied ? t.copied : nativeText("Copiar ID chat", undefined, language), copied ? "check" : "copy", copy) : null}
    {header.tokensTotal > 0 ? <Text style={{ fontSize: 10, color: tokens.textMuted }}>{`Σ${formatTokens(header.tokensTotal, language)}${header.tokensEstimated ? "~" : ""} tok · ${header.assistantTurns}`}</Text> : null}
    {attachments.map((file, index) => {
      const image = images.indexOf(file);
      return <View key={`${file.name}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 5, height: 28, maxWidth: 180, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, paddingHorizontal: 5, backgroundColor: tokens.bgInput }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${ct.viewPreview}: ${file.name}`} disabled={image < 0} onPress={() => setPreview(image)} style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
          {image >= 0 ? <Image source={{ uri: file.previewUri }} style={{ width: 20, height: 20, borderRadius: 4 }} /> : <Ti name={file.mime === "application/pdf" ? "file-type-pdf" : "file"} size={14} color={tokens.textMuted} />}
          <Text numberOfLines={1} style={{ fontSize: 11, color: tokens.textPrimary, flexShrink: 1 }}>{file.name}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${ct.removeAttachment}: ${file.name}`} hitSlop={8} onPress={() => chatController.clearAttachment(panelId, index)}><Ti name="x" size={13} color={tokens.textMuted} /></Pressable>
      </View>;
    })}
    {preview !== null ? <AttachmentLightbox images={images} index={preview} t={ct} language={language} tokens={tokens} onClose={() => setPreview(null)} onIndex={setPreview} /> : null}
  </View>;
});
