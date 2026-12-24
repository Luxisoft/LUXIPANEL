import React, { useCallback, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Checkbox, ConfirmDialog } from "../../components/server/Form";
import { moduleSection } from "../../components/ui/ModuleUi";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Toast } from "../../components/ui/Toast";
import { Ti, type TiName } from "../../features/app/Ti";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { localizeServerError } from "../../lib/server-error-localization";
import { loadSessionState } from "../../lib/session-state";
import { getThemeTokens, withAlpha } from "../../theme/colors";

export type Translate = (text: string, params?: Record<string, string | number>) => string;
type Question = { title: string; message: string; confirm: string; danger?: boolean; run: () => void | Promise<void> };

export function useModuleText() {
  const language = loadSessionState().language;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const t = useCallback<Translate>((text, params) => nativeText(text, params, language), [language]);
  return { language, tokens, t };
}

/** Texts, colours, notices and one confirmation. An error thrown by `run` stays in the dialog. */
export function useModuleKit() {
  const base = useModuleText();
  const { t, language } = base;
  const [toast, setToast] = useState({ visible: false, variant: "success" as "success" | "error", message: "", nonce: 0 });
  const [question, setQuestion] = useState<Question | null>(null);
  const notify = useCallback((message: string, failed = false) => setToast(previous => ({
    visible: true, variant: failed ? "error" : "success", message: failed ? localizeServerError(message, language) : message, nonce: previous.nonce + 1,
  })), [language]);
  const ask = useCallback((next: Question) => setQuestion(next), []);
  const overlays = <>
    {question ? <ConfirmDialog visible title={question.title} message={question.message} confirmLabel={question.confirm} cancelLabel={t("Cancelar")}
      danger={question.danger ?? true} onCancel={() => setQuestion(null)} onConfirm={async () => { await question.run(); setQuestion(null); }} /> : null}
    <Toast {...toast} onHide={() => setToast(previous => ({ ...previous, visible: false }))} />
  </>;
  return { ...base, notify, ask, overlays };
}

export function IconAction({ icon, label, onPress, danger, disabled }: { icon: TiName; label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const { tokens } = useModuleText();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : 1 }}>
    <Ti name={icon} size={18} color={danger ? tokens.danger : tokens.textMuted} />
  </Pressable>;
}

/** Small exclusive choices shown side by side. */
export function Choices<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string; color?: string; icon?: TiName }[]; onChange: (value: T) => void; label?: string;
}) {
  const { tokens } = useModuleText();
  return <View accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
    {options.map(option => {
      const on = option.value === value;
      return <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label} accessibilityState={{ selected: on }} onPress={() => onChange(option.value)}
        style={{ minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, borderColor: on ? tokens.brand : tokens.border, backgroundColor: on ? withAlpha(tokens.brand, 0.12) : "transparent" }}>
        {option.color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.color }} /> : null}
        {option.icon ? <Ti name={option.icon} size={15} color={on ? tokens.brand : tokens.textMuted} /> : null}
        <Text style={{ color: on ? tokens.brand : tokens.textSecondary, fontSize: 12, fontWeight: "600" }}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

/** A closed list of checkboxes that shows how many are marked. */
export function CheckList({ label, options, value, onChange, empty = "—", initiallyOpen = false }: {
  label: string; options: { value: string; label: string }[]; value: string[]; onChange: (value: string[]) => void; empty?: string; initiallyOpen?: boolean;
}) {
  const { tokens } = useModuleText();
  const [open, setOpen] = useState(initiallyOpen);
  return <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} onPress={() => setOpen(shown => !shown)}
      style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 }}>
      <Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 13 }}>{label}{value.length ? ` (${value.length})` : ""}</Text>
      <Ti name={open ? "chevron-up" : "chevron-down"} size={16} color={tokens.textMuted} />
    </Pressable>
    {open ? <View style={{ gap: 12, padding: 10, borderTopWidth: 1, borderColor: tokens.border }}>
      {options.length ? options.map(option => <Checkbox key={option.value} label={option.label} value={value.includes(option.value)}
        onChange={on => onChange(on ? [...value, option.value] : value.filter(item => item !== option.value))} />)
        : <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{empty}</Text>}
    </View> : null}
  </View>;
}

export function EmptyState({ icon, text }: { icon: TiName; text: string }) {
  const { tokens } = useModuleText();
  return <View style={{ alignItems: "center", gap: 8, paddingVertical: 32 }}>
    <Ti name={icon} size={28} color={withAlpha(tokens.textMuted, 0.5)} />
    <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{text}</Text>
  </View>;
}

export function Section({ title, hint, right, children }: { title?: string; hint?: string; right?: React.ReactNode; children?: React.ReactNode }) {
  const { tokens } = useModuleText();
  return <View style={moduleSection(tokens, 10)}>
    {title ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{title}</Text>{right}
    </View> : null}
    {hint ? <Text style={{ color: tokens.textMuted, fontSize: 12, lineHeight: 17 }}>{hint}</Text> : null}
    {children}
  </View>;
}

export const PAGE_SIZE = 10;
export function usePages<Row>(rows: Row[], size = PAGE_SIZE) {
  const [wanted, setPage] = useState(1);
  const total = Math.max(1, Math.ceil(rows.length / size)), page = Math.min(wanted, total);
  const slice = useMemo(() => rows.slice((page - 1) * size, page * size), [rows, page, size]);
  return { slice, page, total, count: rows.length, size, setPage };
}
export function Pager({ page, total, count, size, setPage }: Omit<ReturnType<typeof usePages>, "slice">) {
  const { tokens, t } = useModuleText();
  if (total <= 1) return null;
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{(page - 1) * size + 1}–{Math.min(count, page * size)} / {count}</Text>
    <IconAction icon="chevron-left" label={t("Anterior")} disabled={page <= 1} onPress={() => setPage(page - 1)} />
    <IconAction icon="chevron-right" label={t("Siguiente")} disabled={page >= total} onPress={() => setPage(page + 1)} />
  </View>;
}
