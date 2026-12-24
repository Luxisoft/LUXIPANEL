import React from "react";
import { Pressable, View } from "react-native";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Ti, type TiName } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import type { ThemeTokens } from "../../theme/colors";

/** Full-height panel opened from the top bar: icon, title, actions and close. */
export function WorkspacePanel({ colors, language, icon, title, actions, onClose, children }: {
  colors: ThemeTokens; language: string; icon: TiName; title?: React.ReactNode; actions?: React.ReactNode; onClose: () => void; children: React.ReactNode;
}) {
  return <View accessibilityViewIsModal style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 120, backgroundColor: colors.bgPrimary }}>
    <View style={{ minHeight: 56, paddingHorizontal: 16, gap: 12, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: colors.border }}>
      <Ti name={icon} size={20} color={colors.textPrimary} />
      {typeof title === "string" ? <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, fontWeight: "700", fontSize: 16 }}>{title}</Text> : <View style={{ flex: 1, minWidth: 0 }}>{title}</View>}
      {actions}
      <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Cerrar", undefined, language)} onPress={onClose} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}><Ti name="x" size={20} color={colors.textMuted} /></Pressable>
    </View>
    {children}
  </View>;
}
