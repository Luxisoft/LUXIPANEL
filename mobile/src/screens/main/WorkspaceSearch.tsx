import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { luxAssistantProxy } from "../../api/client";
import { PanelText as Text } from "../../components/ui/PanelText";
import type { Conversation } from "../../features/assistant/types";
import { nativeText } from "../../i18n/native-text";
import { localizeServerError } from "../../lib/server-error-localization";
import type { ThemeTokens } from "../../theme/colors";
import { WorkspacePanel } from "./WorkspacePanel";

export type WorkspaceSearchItem = { id: string; label: string; description?: string; kind: "module" | "conversation"; moduleId?: string; viewId?: string };

/** Modules everywhere; conversations only in the project (or loose chats) selected in the chat. */
export function WorkspaceSearch({ panelId, token, language, colors, onClose, modules, scope, onModule, onConversation }: {
  panelId: string; token: string; language: string; colors: ThemeTokens; onClose: () => void;
  modules: WorkspaceSearchItem[];
  scope: { label: string; projectIds: string[] };
  onModule: (moduleId: string, viewId?: string) => void;
  onConversation: (id: string) => void;
}) {
  const t = (text: string) => nativeText(text, undefined, language);
  const [query, setQuery] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const projectIds = scope.projectIds.join(",");
  const local = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return q ? modules.filter(row => `${row.label} ${row.description ?? ""} ${row.moduleId ?? ""}`.toLocaleLowerCase().includes(q)) : modules.filter(row => !row.viewId);
  }, [modules, query]);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setConversations([]); setBusy(false); setError(""); return; }
    let current = true;
    const timer = setTimeout(() => {
      setBusy(true);
      void luxAssistantProxy<{ items?: Conversation[]; conversations?: Conversation[] } | Conversation[]>(panelId, token, "GET", `/api/ai/conversations?q=${encodeURIComponent(q)}&limit=15&paged=1&projectIds=${encodeURIComponent(projectIds)}`)
        .then(result => {
          if (!current) return;
          if (result == null) { setError(t("No se pudo cargar esta información.")); return; }
          setConversations(Array.isArray(result) ? result : result.items ?? result.conversations ?? []); setError("");
        })
        .catch(cause => { if (current) setError(String(cause)); })
        .finally(() => { if (current) setBusy(false); });
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [panelId, token, query, projectIds]);
  const section = (label: string) => <Text style={{ color: colors.textMuted, paddingVertical: 9, fontWeight: "700", fontSize: 11, textTransform: "uppercase" }}>{label}</Text>;
  const result = (key: string, title: string, detail: string | undefined, onPress: () => void) => <Pressable key={key} accessibilityRole="button" onPress={onPress} style={{ borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 12, gap: 3 }}>
    <Text style={{ color: colors.textPrimary, fontWeight: "600" }}>{title}</Text>
    {detail ? <Text numberOfLines={2} style={{ color: colors.textMuted, fontSize: 11 }}>{detail}</Text> : null}
  </Pressable>;
  return <WorkspacePanel colors={colors} language={language} icon="search" title={t("Buscar en LUXIPANEL")} onClose={onClose}>
    <TextInput autoFocus value={query} onChangeText={setQuery} placeholder={t("Módulos, herramientas, conversaciones…")} placeholderTextColor={colors.textMuted}
      style={{ margin: 12, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 46, fontSize: 15, color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.bgInput }} />
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30, gap: 5 }} keyboardShouldPersistTaps="handled">
      {local.length ? section(t("Módulos y vistas")) : null}
      {local.map(row => result(row.id, row.label, row.description, () => { if (row.moduleId) onModule(row.moduleId, row.viewId); }))}
      {query.trim().length > 1 ? section(`${t("Conversaciones")} · ${scope.label}`) : null}
      {busy ? <ActivityIndicator color={colors.brand} /> : null}
      {conversations.map(row => result(row.id, row.title || t("Sin título"), row.preview, () => onConversation(row.id)))}
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{localizeServerError(error)}</Text> : null}
      {query.trim().length > 1 && !busy && !error && !conversations.length ? <Text style={{ color: colors.textMuted }}>{t("Sin resultados")}</Text> : null}
    </ScrollView>
  </WorkspacePanel>;
}
