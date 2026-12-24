// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { PanResponder, View } from "react-native";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { normalizeHexColor } from "./layout-palettes";

/** Nearest step, without the noise of decimals. */
export const stepped = (value: number, min: number, max: number, step: number) =>
  Number(Math.max(min, Math.min(max, min + Math.round((value - min) / step) * step)).toFixed(4));

/** Slider that saves on release. A vertical movement still scrolls the page. */
export function Slider({ label, value, min, max, step, onChange, tokens, unit = "", leading, trailing }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; tokens: ThemeTokens; unit?: string; leading?: React.ReactNode; trailing?: React.ReactNode;
}) {
  const [moving, setMoving] = useState<number | null>(null);
  const width = useRef(1), start = useRef(0);
  const live = useRef({ min, max, step, onChange });
  live.current = { min, max, step, onChange };
  const at = (x: number) => { const now = live.current; return stepped(now.min + (Math.max(0, Math.min(width.current, x)) / width.current) * (now.max - now.min), now.min, now.max, now.step); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, move) => Math.abs(move.dx) > Math.abs(move.dy),
    onPanResponderGrant: event => { start.current = event.nativeEvent.locationX; },
    onPanResponderMove: (_event, move) => { if (Math.abs(move.dx) > Math.abs(move.dy)) setMoving(at(start.current + move.dx)); },
    onPanResponderRelease: (_event, move) => { setMoving(null); live.current.onChange(at(start.current + move.dx)); },
    onPanResponderTerminate: () => setMoving(null),
    onPanResponderTerminationRequest: (_event, move) => Math.abs(move.dy) > Math.abs(move.dx),
  })).current;
  const shown = moving ?? value, part = Math.max(0, Math.min(1, (shown - min) / (max - min || 1)));
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
      <Text style={{ flexShrink: 1, color: tokens.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{shown}{unit}</Text>
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {leading}
      <View {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: shown }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={event => onChange(stepped(value + (event.nativeEvent.actionName === "increment" ? step : -step), min, max, step))}
        onLayout={event => { width.current = Math.max(1, event.nativeEvent.layout.width); }} style={{ flex: 1, height: 32, justifyContent: "center" }}>
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: withAlpha(tokens.textMuted, 0.25) }}><View style={{ height: 4, borderRadius: 2, width: `${part * 100}%`, backgroundColor: tokens.brand }} /></View>
        <View pointerEvents="none" style={{ position: "absolute", left: `${part * 100}%`, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: tokens.brand, borderWidth: 2, borderColor: tokens.bgCardSolid }} />
      </View>
      {trailing}
    </View>
  </View>;
}

/** Text that keeps what is being typed and follows the saved value the rest of the time. */
export function useDraftText(value: string, accept: (text: string) => void, valid: (text: string) => boolean = () => true) {
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => { setDraft(last => last !== null && valid(last) ? null : last); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return { value: draft ?? value, onChangeText: (text: string) => { setDraft(text); if (valid(text)) accept(text); }, onBlur: () => setDraft(null) };
}

export function ColorField({ label, value, onChange, tokens }: { label: string; value: string; onChange: (color: string) => void; tokens: ThemeTokens }) {
  const field = useDraftText(value.toUpperCase(), text => onChange(text.trim().toLowerCase()), text => /^#[0-9a-f]{6}$/i.test(text.trim()));
  return <View style={{ gap: 6 }}>
    {label ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text> : null}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 32, height: 32, borderRadius: 6, borderWidth: 1, borderColor: tokens.border, backgroundColor: normalizeHexColor(value, "#000000") }} />
      <View style={{ flex: 1 }}><Input {...field} accessibilityLabel={label} placeholder="#000000" maxLength={7} autoCapitalize="characters" autoCorrect={false} /></View>
    </View>
  </View>;
}
