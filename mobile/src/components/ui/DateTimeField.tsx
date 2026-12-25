import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Ti } from "../../features/app/Ti";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { getThemeTokens } from "../../theme/colors";
import { Button } from "./Button";
import { DateRangeCalendar } from "./DateRangeCalendar";
import { FormSheet } from "./FormSheet";
import { moduleInputMetrics } from "./ModuleUi";
import { PanelText as Text } from "./PanelText";
import { Select } from "./Select";

const two = (value: number) => String(value).padStart(2, "0");
const numbers = (count: number) => Array.from({ length: count }, (_, value) => ({ value: String(value), label: two(value) }));
const HOURS = numbers(24), MINUTES = numbers(60);

export function TimeSelects({ hour, minute, onChange }: { hour: number; minute: number; onChange: (hour: number, minute: number) => void }) {
  const language = loadSessionState().language;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
    <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Hora", undefined, language)} value={String(hour)} options={HOURS} onChange={value => onChange(Number(value), minute)} />
    <Text>:</Text>
    <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Minuto", undefined, language)} value={String(minute)} options={MINUTES} onChange={value => onChange(hour, Number(value))} />
  </View>;
}

/** Date (and time) picker drawn in JavaScript: it needs no native module. Works in the phone's time zone. */
export function DateTimeField({ value, onChange, withTime = true, clearable = false, label }: {
  value: Date | null; onChange: (value: Date | null) => void; withTime?: boolean; clearable?: boolean; label?: string;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date | null>(null);
  const placeholder = nativeText(withTime ? "Elegir fecha y hora" : "Elegir fecha", undefined, language);
  const shown = value ? value.toLocaleString(language, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }) : placeholder;
  const start = () => {
    const next = value ?? new Date(Date.now() + 3600_000);
    setDraft(new Date(next.getFullYear(), next.getMonth(), next.getDate(), withTime ? next.getHours() : 0, withTime ? next.getMinutes() : 0));
    setOpen(true);
  };
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={label ? `${label}: ${shown}` : shown} onPress={start}
      style={[moduleInputMetrics, { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, borderColor: tokens.border, backgroundColor: tokens.bgPrimary }]}>
      <Ti name="calendar-time" size={16} color={tokens.textMuted} />
      <Text style={{ flex: 1, color: value ? tokens.textPrimary : tokens.textMuted, fontSize: 13 }}>{shown}</Text>
    </Pressable>
    <FormSheet visible={open} onClose={() => setOpen(false)} title={label ?? placeholder} language={language}>
      <View style={{ gap: 14 }}>
        <DateRangeCalendar language={language} start={draft} end={draft} onChange={day => setDraft(previous => day && new Date(day.getFullYear(), day.getMonth(), day.getDate(), previous?.getHours() ?? 0, previous?.getMinutes() ?? 0))} />
        {withTime && draft ? <TimeSelects hour={draft.getHours()} minute={draft.getMinutes()} onChange={(hour, minute) => setDraft(new Date(draft.getFullYear(), draft.getMonth(), draft.getDate(), hour, minute))} /> : null}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button style={{ flex: 1 }} variant="ghost" label={nativeText(clearable && value ? "Quitar" : "Cancelar", undefined, language)} onPress={() => { if (clearable && value) onChange(null); setOpen(false); }} />
          <Button style={{ flex: 1 }} disabled={!draft} label={nativeText("Aplicar", undefined, language)} onPress={() => { onChange(draft); setOpen(false); }} />
        </View>
      </View>
    </FormSheet>
  </>;
}
