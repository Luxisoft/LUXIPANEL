import { nativeText } from '../../i18n/native-text';
import React from "react";
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ChevronLeft, RefreshCw, Settings, X } from "lucide-react-native";
import { PanelText as Text } from "../ui/PanelText";
import { Button } from "../ui/Button";
import { ModuleUiContext } from "../ui/ModuleUi";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { getMessages } from "../../i18n";
import { loadSessionState } from "../../lib/session-state";
import type { ModuleAction } from "./module-actions";

/** Title bar shared by every module: the active view, its settings and close. */
export function NativeModuleHeader({ title, icon, onClose, closeLabel, onSettings, onRefresh, refreshing, actions = [], titleAction, backButton = false }: {
  title: string; icon?: React.ReactNode; onClose: () => void; closeLabel?: string; onSettings?: () => void;
  onRefresh?: () => void; refreshing?: boolean; actions?: ModuleAction[]; titleAction?: ModuleAction | null; backButton?: boolean;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language;
  const CloseIcon = backButton ? ChevronLeft : X;
  const close = <Pressable accessibilityRole="button" accessibilityLabel={closeLabel ?? getMessages(language).common.close} onPress={() => { Keyboard.dismiss(); onClose(); }} style={styles.button}><CloseIcon size={20} color={tokens.textMuted} /></Pressable>;
  return <ModuleUiContext.Provider value={true}><View testID="native-module-header" style={[styles.header, { backgroundColor: tokens.bgCardSolid, borderBottomColor: tokens.border }]}>
    <View style={styles.row}>
      {backButton ? close : null}
      {icon ? React.cloneElement(icon as React.ReactElement<{ color?: string; size?: number }>, { size: 18, color: tokens.brand }) : null}
      <Text numberOfLines={1} accessibilityRole="header" style={[styles.title, { color: tokens.textPrimary }]}>{title}</Text>
      {onRefresh ? <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Actualizar", undefined, language)} accessibilityState={{ disabled: !!refreshing, busy: !!refreshing }} disabled={refreshing} onPress={onRefresh} style={styles.button}>{refreshing ? <ActivityIndicator size="small" color={tokens.brand} /> : <RefreshCw size={17} color={tokens.textMuted} />}</Pressable> : null}
      {onSettings ? <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Configuración", undefined, language)} onPress={onSettings} style={styles.button}><Settings size={18} color={tokens.textMuted} /></Pressable> : null}
      {titleAction?.showLabel ? <Button label={titleAction.label} icon={titleAction.icon} disabled={titleAction.disabled} onPress={titleAction.onPress} size="sm" />
        : titleAction ? <Pressable accessibilityRole="button" accessibilityLabel={titleAction.label} accessibilityState={{ disabled: !!titleAction.disabled }} disabled={titleAction.disabled} onPress={titleAction.onPress} style={styles.button}>{React.cloneElement(titleAction.icon as React.ReactElement<{ color?: string; size?: number }>, { size: 19, color: tokens.textMuted })}</Pressable> : null}
      {!backButton ? close : null}
    </View>
    {actions.length ? <ScrollView testID="module-header-actions" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.actions}>
      {actions.map((action, index) => <Button key={action.label} label={action.label} icon={action.icon} variant={index ? "secondary" : "primary"} disabled={action.disabled} onPress={action.onPress} size="sm" />)}
    </ScrollView> : null}
  </View></ModuleUiContext.Provider>;
}
const styles = StyleSheet.create({
  header: { flexShrink: 0, borderBottomWidth: 1, paddingHorizontal: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48 },
  title: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: "600" },
  button: { width: 40, height: 40, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 8 },
});
