// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Toast, type ToastVariant } from "../../components/ui/Toast";
import { Ti, type TiName } from "../../features/app/Ti";
import { callServerApi } from "../../api/serverApi";
import { useServerResource } from "../../hooks/useServerApi";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { getThemeTokens, withAlpha } from "../../theme/colors";

export type Notify = (message: string, failed?: boolean) => void;

/** Short message of the result, as the web toasts. */
export function useNotice() {
  const [state, setState] = useState<{ visible: boolean; variant: ToastVariant; message: string; nonce: number }>({ visible: false, variant: "success", message: "", nonce: 0 });
  const notify = useCallback<Notify>((message, failed = false) => setState(old => ({ visible: true, variant: failed ? "error" : "success", message, nonce: old.nonce + 1 })), []);
  const hide = useCallback(() => setState(old => ({ ...old, visible: false })), []);
  return { notify, notice: <Toast {...state} onHide={hide} /> };
}

/** Resource of the module, read while its section is in use. */
export const useGet = <T,>(panelId: string, token: string, path: string, enabled = true) =>
  useServerResource<T>(() => callServerApi(panelId, token, "GET", path), [panelId, token, path], { enabled });
export const listOf = <T,>(value: T[] | null | undefined): T[] => Array.isArray(value) ? value : [];

/** Last value read, kept on screen while a filter or a page loads. Another scope starts empty. */
export function useKept<T>(value: T | null, scope: string): T | null {
  const kept = useRef<{ scope: string; value: T | null }>({ scope, value });
  if (kept.current.scope !== scope) kept.current = { scope, value };
  else if (value !== null) kept.current.value = value;
  return kept.current.value;
}

export const useTokens = () => getThemeTokens(useTheme().theme === "dark");
export const actionIcon = (name: TiName) => <Ti name={name} size={16} />;
export const errorOf = (error: string | null | undefined, fallback = "No se pudo completar la operación.") => new Error(error || nativeText(fallback));

/** Value shown once after creating it (URL, secret, key), with its Copy button. */
export function RevealBox({ title, hint, value, onHide }: { title: string; hint?: string; value: string; onHide: () => void }) {
  const tokens = useTokens();
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return <View style={{ borderWidth: 1, borderRadius: 8, padding: 12, gap: 8, borderColor: withAlpha(tokens.success, 0.4), backgroundColor: withAlpha(tokens.success, 0.08) }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{title}</Text>
    {hint ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{hint}</Text> : null}
    <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 12 }}>{value}</Text>
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Button size="sm" label={nativeText(copied ? "Copiado" : "Copiar")} icon={<Ti name={copied ? "check" : "copy"} />} onPress={() => void Clipboard.setStringAsync(value).then(() => setCopied(true))} />
      <Button size="sm" variant="ghost" label={nativeText("Ocultar")} onPress={onHide} />
    </View>
  </View>;
}

/** Label over its value, for read-only details. */
export function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const tokens = useTokens();
  return <View style={{ gap: 4 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    <Text selectable style={{ color: tokens.textPrimary, fontSize: mono ? 12 : 13, ...(mono ? { fontFamily: "monospace" } : null) }}>{value}</Text>
  </View>;
}

/** Card of the lists that the web draws without a table. */
export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const tokens = useTokens();
  return <View style={[{ borderWidth: 1, borderRadius: 8, padding: 12, gap: 8, borderColor: tokens.border, backgroundColor: tokens.bgCardSolid }, style]}>{children}</View>;
}
