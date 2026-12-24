// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { View } from "react-native";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import type { ThemeTokens } from "../../../theme/colors";
import { auditLabel, auditOk, type AuditEntry } from "./audit-labels";

export function AuditList({ entries, tokens, language, limit = 50 }: { entries: AuditEntry[]; tokens: ThemeTokens; language: string; limit?: number }) {
  if (!entries.length) return <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 24 }}>{nativeText("Sin actividad registrada")}</Text>;
  return <View>{entries.slice(0, limit).map((entry, index) => <View key={entry.id ?? `${entry.createdAt}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderColor: tokens.border }}>
    <Ti name={auditOk(entry) ? "circle-check" : "circle-x"} size={18} color={auditOk(entry) ? tokens.success : tokens.danger} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "500" }}>{auditLabel(entry.eventType)}</Text>
      {entry.ip ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{entry.ip}</Text> : null}
    </View>
    <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{new Date(entry.createdAt).toLocaleString(language)}</Text>
  </View>)}</View>;
}
