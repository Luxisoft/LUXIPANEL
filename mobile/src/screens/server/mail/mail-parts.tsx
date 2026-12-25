// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** What every Mail screen shares: texts, messages, confirmations and small fields. */
import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { ConfirmDialog, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Toast } from "../../../components/ui/Toast";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { callServerApi } from "../../../api/serverApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens, withAlpha } from "../../../theme/colors";
import { createMailApi, type MailApi } from "./mail-api";

export const tx = (text: string, params?: Record<string, string | number>) => nativeText(text, params, loadSessionState().language);
export const useTokens = () => getThemeTokens(useTheme().theme === "dark");
export const errorText = (cause: unknown) => localizeServerError(cause instanceof Error ? cause.message : String(cause));

export type Question = { title: string; message: string; label?: string; danger?: boolean; run: () => Promise<unknown> };
/** Passed down as a prop: drawers are drawn in another tree, where a context would be lost. */
export type Mail = { api: MailApi; toast: (message: string, failed?: boolean) => void; ask: (question: Question) => void };

export function useMail(panelId: string, token: string): [Mail, React.ReactNode] {
  const [toast, setToast] = useState({ visible: false, failed: false, message: "", nonce: 0 });
  const [question, setQuestion] = useState<Question | null>(null);
  const showToast = useCallback((message: string, failed = false) => setToast(old => ({ visible: true, failed, message, nonce: old.nonce + 1 })), []);
  const mail = useMemo<Mail>(() => ({ api: createMailApi(panelId, token), toast: showToast, ask: setQuestion }), [panelId, token, showToast]);
  return [mail, <>
    <ConfirmDialog visible={!!question} title={question?.title ?? ""} message={question?.message} danger={question?.danger !== false}
      confirmLabel={question?.label ?? tx("Sí, eliminar")} cancelLabel={tx("Cancelar")} onCancel={() => setQuestion(null)}
      onConfirm={async () => { await question?.run(); setQuestion(null); }} />
    <Toast visible={toast.visible} variant={toast.failed ? "error" : "success"} message={toast.message} nonce={toast.nonce} onHide={() => setToast(old => ({ ...old, visible: false }))} />
  </>];
}
export const useMailData = <T,>(mail: Mail, path: string, enabled = true) =>
  useServerResource<T>(() => callServerApi(mail.api.panelId, mail.api.token, "GET", path), [mail.api.panelId, mail.api.token, path], { enabled });

/** Runs one action at a time and shows its failure in place. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(null);
    try { await work(); } catch (cause) { setError(errorText(cause)); } finally { pending.current = false; setBusy(false); }
  }, []);
  return { busy, error, setError, run };
}

export function ErrorNote({ error, onRetry }: { error?: string | null; onRetry?: () => void }) {
  if (!error) return null;
  return <View><InfoBox tone="danger">{localizeServerError(error)}</InfoBox>{onRetry ? <Button size="sm" variant="secondary" label={tx("Reintentar")} onPress={onRetry} style={{ alignSelf: "flex-start" }} /> : null}</View>;
}
export const Loading = () => <Text style={{ color: useTokens().textMuted, fontSize: 12, paddingVertical: 16 }}>{tx("Cargando...")}</Text>;
export const Heading = ({ title, children }: { title: string; children?: React.ReactNode }) => {
  const tokens = useTokens();
  return <View style={{ gap: 4 }}><Text accessibilityRole="header" style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{title}</Text>{children ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{children}</Text> : null}</View>;
};
export const Muted = ({ children }: { children: React.ReactNode }) => <Text style={{ color: useTokens().textMuted, fontSize: 12 }}>{children}</Text>;

export function IconAction({ icon, label, onPress, disabled, danger, active }: { icon: TiName; label: string; onPress: () => void; disabled?: boolean; danger?: boolean; active?: boolean }) {
  const tokens = useTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected: !!active }} disabled={disabled} onPress={onPress} hitSlop={4}
    style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 6, borderWidth: 1, borderColor: active ? tokens.brand : tokens.border, backgroundColor: active ? tokens.brandDim : "transparent", opacity: disabled ? 0.4 : 1 }}>
    <Ti name={icon} size={17} color={danger ? tokens.danger : active ? tokens.brand : tokens.textSecondary} />
  </Pressable>;
}

/** Options with their explanation always in view, like the web's radio lists. */
export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; hint?: string }[]; onChange: (value: T) => void; label?: string }) {
  const tokens = useTokens();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 8 }}>
    {options.map(option => {
      const on = option.value === value;
      return <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: on }} onPress={() => onChange(option.value)} style={{ flexDirection: "row", gap: 10, minHeight: 32, alignItems: "center" }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: on ? tokens.brand : tokens.border, alignItems: "center", justifyContent: "center" }}>{on ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tokens.brand }} /> : null}</View>
        <View style={{ flex: 1 }}><Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{option.label}</Text>{option.hint ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{option.hint}</Text> : null}</View>
      </Pressable>;
    })}
  </View>;
}

/** One field per value, with add and remove. */
export function ListEditor({ items, onChange, placeholder, addLabel }: { items: string[]; onChange: (items: string[]) => void; placeholder: string; addLabel: string }) {
  return <View style={{ gap: 8 }}>
    {items.map((item, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><Input value={item} accessibilityLabel={`${placeholder} ${index + 1}`} placeholder={placeholder} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" onChangeText={text => onChange(items.map((old, at) => at === index ? text : old))} /></View>
      <IconAction icon="x" label={tx("Quitar")} onPress={() => onChange(items.filter((_, at) => at !== index))} />
    </View>)}
    <Button size="sm" variant="secondary" label={addLabel} style={{ alignSelf: "flex-start" }} onPress={() => onChange([...items, ""])} />
  </View>;
}

export function UsageBar({ label, percent, limited }: { label: string; percent: number; limited: boolean }) {
  const tokens = useTokens();
  const color = !limited ? withAlpha(tokens.brand, 0.7) : percent >= 100 ? tokens.danger : percent >= 85 ? tokens.warning : tokens.success;
  return <View style={{ gap: 4 }}>
    <Text numberOfLines={1} style={{ color: tokens.textSecondary, fontSize: 11 }}>{label}</Text>
    <View style={{ height: 5, borderRadius: 3, overflow: "hidden", backgroundColor: withAlpha(tokens.textMuted, 0.2) }}><View style={{ height: 5, borderRadius: 3, width: `${Math.max(0, Math.min(100, limited ? percent : 0))}%`, backgroundColor: color }} /></View>
  </View>;
}

/** Drawer that only shows things: its one button closes it. */
export const ViewDrawer = ({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) =>
  <FormDrawer visible title={title} onClose={onClose} footer={<Button style={{ flex: 1 }} variant="secondary" label={tx("Cerrar")} onPress={onClose} />}>{children}</FormDrawer>;
