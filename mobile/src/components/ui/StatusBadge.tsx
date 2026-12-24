import React from "react";
import { View } from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens, withAlpha } from "../../theme/colors";
import { PanelText as Text } from "./PanelText";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export function StatusBadge({ label, tone = "neutral" }: { label: string; tone?: BadgeTone }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const color = { success: tokens.success, warning: tokens.warning, danger: tokens.danger, info: tokens.brand, neutral: tokens.textMuted }[tone];
  return <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: withAlpha(color, 0.14) }}>
    <Text numberOfLines={1} style={{ color, fontSize: 11, fontWeight: "600" }}>{label}</Text>
  </View>;
}
