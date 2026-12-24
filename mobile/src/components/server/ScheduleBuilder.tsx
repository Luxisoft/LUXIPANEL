import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../api/serverApi";
import { Ti } from "../../features/app/Ti";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { getThemeTokens, withAlpha } from "../../theme/colors";
import { Button } from "../ui/Button";
import { TimeSelects } from "../ui/DateTimeField";
import { Input } from "../ui/Input";
import { PanelText as Text } from "../ui/PanelText";
import { Select } from "../ui/Select";
import { Field } from "./Form";
import { readSchedule, scheduleExpression, type ScheduleDraft } from "./schedule-logic";

const FREQUENCIES: { key: ScheduleDraft["frequency"]; text: string }[] = [
  { key: "none", text: "Sin programación (solo manual o encadenado)" }, { key: "minutes", text: "Cada N minutos" }, { key: "hourly", text: "Cada hora" }, { key: "daily", text: "Diario" },
  { key: "weekly", text: "Semanal" }, { key: "monthly", text: "Mensual" }, { key: "advanced", text: "Avanzado (expresión cron)" },
];
const PRESETS = [{ value: "0 * * * *", text: "Cada hora" }, { value: "0 3 * * *", text: "3am diario" }, { value: "0 3 * * 0", text: "Dom 3am" }, { value: "*/15 * * * *", text: "Cada 15m" }];

/** Friendly cron editor. `value` is the cron expression; empty means no schedule. */
export function ScheduleBuilder({ panelId, token, value, onChange, onFrequency, allowNone = false }: {
  panelId: string; token: string; value: string; onChange: (expression: string) => void; /** Tells "no schedule" apart from an unfinished one. */ onFrequency?: (frequency: ScheduleDraft["frequency"]) => void; allowNone?: boolean;
}) {
  const language = loadSessionState().language;
  const t = (text: string) => nativeText(text, undefined, language);
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const read = (expression: string) => { const next = readSchedule(expression); return next.frequency === "none" && !allowNone ? { ...next, frequency: "daily" as const } : next; };
  const [draft, setDraft] = useState(() => read(value));
  const expression = scheduleExpression(draft);
  const sent = useRef(value);
  // Another record was opened in the same form.
  useEffect(() => { if (value !== sent.current) { sent.current = value; setDraft(read(value)); } }, [value]);
  useEffect(() => { if (expression !== sent.current) { sent.current = expression; onChange(expression); } }, [expression]);
  useEffect(() => { onFrequency?.(draft.frequency); }, [draft.frequency]);
  const patch = (change: Partial<ScheduleDraft>) => setDraft(previous => ({ ...previous, ...change }));
  const [preview, setPreview] = useState<{ text: string; valid: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    setPreview(null);
    if (!expression) return;
    const timer = setTimeout(() => void callServerApi(panelId, token, "POST", "/api/cron/validate", { expression }).then(response => {
      const result = unwrap<{ valid?: boolean; description?: string; error?: string }>(response);
      if (current) setPreview(response.ok && result?.valid ? { text: result.description || t("Expresión válida"), valid: true } : { text: result?.error || t("Expresión inválida"), valid: false });
    }).catch(() => { if (current) setPreview({ text: t("Expresión inválida"), valid: false }); }), 300);
    return () => { current = false; clearTimeout(timer); };
  }, [expression, panelId, token]);
  const number = (label: string, field: "interval" | "fromHour" | "toHour" | "minute" | "day", placeholder?: string) => <View style={{ flex: 1 }}><Field label={label}>
    <Input value={draft[field]} onChangeText={text => patch({ [field]: text.replace(/\D/g, "").slice(0, 2) })} keyboardType="number-pad" placeholder={placeholder} accessibilityLabel={label} />
  </Field></View>;
  const time = <View style={{ flex: 2 }}><TimeSelects hour={draft.hour} minute={draft.minuteOfDay} onChange={(hour, minuteOfDay) => patch({ hour, minuteOfDay })} /></View>;
  const row = { flexDirection: "row", gap: 8 } as const;
  return <View testID="schedule-builder">
    <Field label={t("Frecuencia")}><Select accessibilityLabel={t("Frecuencia")} value={draft.frequency} onChange={frequency => patch({ frequency: frequency as ScheduleDraft["frequency"], ...(frequency === "advanced" ? { expression } : {}) })}
      options={FREQUENCIES.filter(item => allowNone || item.key !== "none").map(item => ({ value: item.key, label: t(item.text) }))} /></Field>
    {draft.frequency === "minutes" ? <>{number(t("Cada N minutos"), "interval")}<View style={row}>{number(t("Desde la hora"), "fromHour", t("todo el día"))}{number(t("Hasta la hora"), "toHour", "23")}</View></> : null}
    {draft.frequency === "hourly" ? number(t("En el minuto"), "minute") : null}
    {draft.frequency === "daily" ? <Field label={t("Hora")}>{time}</Field> : null}
    {draft.frequency === "weekly" ? <Field label={t("Día y hora")}><View style={row}>
      <Select style={{ flex: 1 }} accessibilityLabel={t("Día y hora")} value={draft.weekday} onChange={weekday => patch({ weekday })} options={t("domingo,lunes,martes,miércoles,jueves,viernes,sábado").split(",").map((label, index) => ({ value: String(index), label }))} />{time}
    </View></Field> : null}
    {draft.frequency === "monthly" ? <View style={row}>{number(t("Día del mes"), "day")}<View style={{ flex: 2 }}><Field label={t("Hora")}>{time}</Field></View></View> : null}
    {draft.frequency === "advanced" ? <Field label={t("Expresión cron")}>
      <Input value={draft.expression} onChangeText={text => patch({ expression: text })} autoCapitalize="none" autoCorrect={false} placeholder="*/5 * * * *" accessibilityLabel={t("Expresión cron")} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{PRESETS.map(item => <Button key={item.value} size="sm" variant="ghost" label={t(item.text)} onPress={() => patch({ expression: item.value })} />)}</View>
    </Field> : null}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 6, padding: 10, marginBottom: 14, backgroundColor: withAlpha(tokens.textMuted, 0.08) }}>
      <Ti name="calendar-time" size={15} color={tokens.textMuted} />
      <Text style={{ flex: 1, fontSize: 12, color: preview ? preview.valid ? tokens.success : tokens.danger : tokens.textMuted }}>{draft.frequency === "none" ? t("Sin programación") : preview?.text ?? "—"}</Text>
      <Text style={{ color: tokens.brand, fontSize: 11, fontFamily: "monospace" }}>{expression}</Text>
    </View>
  </View>;
}
