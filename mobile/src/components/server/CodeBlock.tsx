// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { ScrollView } from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { Input } from "../ui/Input";
import { PanelText as Text } from "../ui/PanelText";

/** Read-only output or configuration with its own scroll. */
export function CodeBlock({ text, maxHeight = 260 }: { text: string; maxHeight?: number }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  return <ScrollView nestedScrollEnabled style={{ maxHeight, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgSecondary }} contentContainerStyle={{ padding: 10 }}>
    <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11, lineHeight: 16, writingDirection: "ltr" }}>{text}</Text>
  </ScrollView>;
}

export function CodeInput({ value, onChangeText, label, placeholder, minHeight = 120, maxLength }: { value: string; onChangeText: (value: string) => void; label?: string; placeholder?: string; minHeight?: number; maxLength?: number }) {
  return <Input value={value} onChangeText={onChangeText} accessibilityLabel={label} placeholder={placeholder} maxLength={maxLength} multiline autoCapitalize="none" autoCorrect={false} spellCheck={false}
    style={{ minHeight, textAlignVertical: "top", fontFamily: "monospace", fontSize: 12, textAlign: "left" }} />;
}
