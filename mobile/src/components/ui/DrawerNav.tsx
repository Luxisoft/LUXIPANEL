// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Menu, X } from "lucide-react-native";
import { ScopedNativeModal } from "../../screens/main/native-module-context";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens, readableTextOn, withAlpha } from "../../theme/colors";
import { getMessages } from "../../i18n";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { Ti } from "../../features/app/Ti";
import { PanelText as Text } from "./PanelText";

export type DrawerNavItem = { key: string; label: string; icon?: React.ReactNode; count?: number };

const COMPACT = 1024;
/** The last control can always be scrolled clear of the floating button. */
export const DRAWER_NAV_CLEARANCE = 80;
/** Phones and tablets open the sections from a floating button. */
export const useCompactDrawerNav = () => useWindowDimensions().width <= COMPACT;

/** The sections of a drawer: a side column on wide screens, a floating button below. */
export function DrawerNav({ items, value, onChange, label, settings }: {
  items: DrawerNavItem[]; value?: string; onChange: (key: string) => void; label: string;
  /** The module's own settings: last entry, under a separator. */
  settings?: { label: string; onPress: () => void };
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const compact = useCompactDrawerNav();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  if (items.length + (settings ? 1 : 0) < 2) return null;
  const language = loadSessionState().language;
  const list = <ScrollView nestedScrollEnabled accessibilityRole="tablist" accessibilityLabel={label} contentContainerStyle={styles.items} keyboardShouldPersistTaps="handled">
    {items.map(item => {
      const active = item.key === value;
      const color = active ? tokens.brand : tokens.textMuted;
      return <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active }}
        onPress={() => { Keyboard.dismiss(); setOpen(false); onChange(item.key); }}
        style={[styles.item, { backgroundColor: active ? tokens.brandDim : "transparent" }]}>
        {item.icon ? React.cloneElement(item.icon as React.ReactElement<{ color?: string; size?: number }>, { size: 18, color }) : null}
        <Text style={[styles.label, { color: active ? tokens.brand : tokens.textSecondary }]}>{item.label}</Text>
        {item.count !== undefined ? <View style={[styles.badge, { backgroundColor: withAlpha(color, 0.18) }]}><Text style={{ fontSize: 11, color }}>{item.count}</Text></View> : null}
      </Pressable>;
    })}
    {settings ? <Pressable accessibilityRole="button" accessibilityLabel={settings.label} testID="drawer-nav-settings"
      onPress={() => { Keyboard.dismiss(); setOpen(false); settings.onPress(); }} style={[styles.settings, { borderColor: tokens.border }]}>
      <Ti name="settings" size={18} color={tokens.textMuted} />
      <Text style={[styles.label, { color: tokens.textSecondary }]}>{settings.label}</Text>
    </Pressable> : null}
  </ScrollView>;
  if (!compact) return <View testID="drawer-nav-column" style={[styles.column, { backgroundColor: tokens.bgSecondary, borderEndColor: tokens.border }]}>{list}</View>;
  const bottom = Math.max(16, insets.bottom);
  const button = (close: boolean) => {
    const Icon = close ? X : Menu;
    return <Pressable testID="drawer-nav-toggle" accessibilityRole="button" accessibilityState={{ expanded: close }}
      accessibilityLabel={close ? getMessages(language).common.close : nativeText("Abrir menú", undefined, language)}
      onPress={() => { Keyboard.dismiss(); setOpen(!close); }} style={[styles.toggle, { bottom, backgroundColor: tokens.brand }]}>
      <Icon size={22} color={readableTextOn(tokens.brand)} />
    </Pressable>;
  };
  return <>
    {button(false)}
    {open ? <ScopedNativeModal visible transparent animationType="none" onRequestClose={() => setOpen(false)}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
      <View testID="drawer-nav-menu" style={[styles.menu, { bottom: bottom + 56, maxHeight: Math.max(120, height * 0.7), backgroundColor: tokens.bgCardSolid, borderColor: tokens.border }]}>{list}</View>
      {button(true)}
    </ScopedNativeModal> : null}
  </>;
}
const styles = StyleSheet.create({
  column: { width: 208, flexShrink: 0, borderEndWidth: 1 },
  items: { padding: 6, gap: 4 },
  item: { minHeight: 44, borderRadius: 8, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10 },
  settings: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10, marginTop: 2, borderTopWidth: 1 },
  label: { flex: 1, fontSize: 14, fontWeight: "500" },
  badge: { minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  toggle: { position: "absolute", end: 16, zIndex: 11, width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", elevation: 8, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 9, shadowOffset: { width: 0, height: 4 } },
  menu: { position: "absolute", end: 16, minWidth: 208, maxWidth: 320, borderWidth: 1, borderRadius: 12, elevation: 12, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
});
