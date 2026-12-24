// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo } from "react";
import { FlatList, View } from "react-native";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { withAlpha } from "../../../theme/colors";
import { useModuleText } from "../module-kit";
import { diffLines, type DiffLine } from "./files-editor-logic";
import { Note } from "./files-ui";

export type DiffRequest = { title: string; before: string; after: string };

export function DiffDrawer({ request, onClose }: { request: DiffRequest; onClose: () => void }) {
  const { t, tokens, language } = useModuleText();
  const lines = useMemo(() => diffLines(request.before, request.after), [request]);
  const line = ({ item }: { item: DiffLine }) => {
    const color = item.kind === "add" ? tokens.success : item.kind === "del" ? tokens.danger : tokens.textMuted;
    return <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 10, paddingVertical: 1, backgroundColor: item.kind === "add" || item.kind === "del" ? withAlpha(color, 0.1) : "transparent" }}>
      <Text style={{ width: 34, textAlign: "right", color: tokens.textMuted, fontSize: 10, lineHeight: 17, fontFamily: "monospace" }}>{item.after ?? item.before ?? ""}</Text>
      <Text style={{ width: 8, color, fontSize: 11, lineHeight: 17, fontFamily: "monospace" }}>{item.kind === "add" ? "+" : item.kind === "del" ? "−" : ""}</Text>
      <Text selectable style={{ flex: 1, color: item.kind === "same" ? tokens.textSecondary : color, fontSize: 11, lineHeight: 17, fontFamily: "monospace", writingDirection: "ltr" }}>{item.text || " "}</Text>
    </View>;
  };
  return <FormDrawer visible onClose={onClose} title={t("Vista diff")} language={language} scrollable={false}>
    <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}><Note>{request.title}</Note></View>
    <FlatList data={lines} keyExtractor={(_, index) => String(index)} renderItem={line} initialNumToRender={40} contentContainerStyle={{ paddingBottom: 24 }}
      ListEmptyComponent={<View style={{ padding: 16 }}><Note>{t("✓ Sin diferencias.")}</Note></View>} />
  </FormDrawer>;
}
