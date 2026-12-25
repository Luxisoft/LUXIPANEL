import React, { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { PanelText as Text } from "./PanelText";
import { moduleSection } from "./ModuleUi";

/** Section that opens on its title row; the badge stays in that row, before the arrow. */
export function Collapsible({ title, subtitle, icon, badge, initiallyOpen = false, open: shown, onToggle, children }: {
  title: string; subtitle?: string; icon?: React.ReactNode; badge?: React.ReactNode; initiallyOpen?: boolean; children: React.ReactNode;
  /** With both, the owner decides which section is open (one at a time). */
  open?: boolean; onToggle?: () => void;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [ownOpen, setOpen] = useState(initiallyOpen);
  const open = shown ?? ownOpen;
  const visited = useRef(false);
  visited.current ||= open;
  const Arrow = open ? ChevronUp : ChevronDown;
  return <View style={moduleSection(tokens, 12)}>
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={() => (onToggle ? onToggle() : setOpen(value => !value))}
      style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 10 }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{title}</Text>
        {subtitle ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{subtitle}</Text> : null}
      </View>
      {badge}
      <Arrow size={18} color={tokens.textMuted} />
    </Pressable>
    {/* Stays mounted once opened, so closing it never loses what was typed. */}
    {visited.current ? <View style={[{ gap: 12 }, !open && { display: "none" }]}>{children}</View> : null}
  </View>;
}
