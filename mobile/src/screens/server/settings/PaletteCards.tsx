// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { activePaletteId, LAYOUT_PALETTES, normalizeHexColor, paletteIntensity, paletteSettings, parsePrismaColors, pickPalette, pickPrismaColors } from "./layout-palettes";
import { LAYOUT_DEFAULTS } from "./layout-theme";
import { ColorField, Slider } from "./SettingControls";
import type { PanelSettings } from "./use-panel-settings";

/** Small sample of the panel with the palette's own colours. */
function Preview({ colors, mode }: { colors: Record<string, string>; mode: "light" | "dark" }) {
  const c = (key: string) => colors[`layout_${mode}_${key}`]!;
  return <View style={{ flex: 1, gap: 6, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: c("border"), backgroundColor: c("background") }}>
    <Text style={{ color: c("foreground"), fontSize: 11 }}>{mode === "light" ? nativeText("Tema claro") : nativeText("Tema oscuro")}</Text>
    <View style={{ gap: 5, padding: 6, borderRadius: 6, backgroundColor: c("card") }}>
      <View style={{ width: "70%", height: 4, borderRadius: 2, backgroundColor: withAlpha(c("foreground"), 0.7) }} />
      <View style={{ width: "45%", height: 4, borderRadius: 2, backgroundColor: withAlpha(c("foreground"), 0.3) }} />
      <View style={{ flexDirection: "row", gap: 5 }}>
        <View style={{ width: 24, height: 10, borderRadius: 3, backgroundColor: c("primary") }} />
        <View style={{ width: 24, height: 10, borderRadius: 3, backgroundColor: c("primary_accent") }} />
      </View>
    </View>
  </View>;
}

function PrismaColors({ colors, onChange, tokens }: { colors: string[]; onChange: (colors: string[]) => void; tokens: ThemeTokens }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [added, setAdded] = useState("#7c3aed");
  const move = (index: number, step: number) => { const next = [...colors]; [next[index], next[index + step]] = [next[index + step]!, next[index]!]; setEditing(null); onChange(next); };
  const icon = (name: TiName, label: string, run: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={4} onPress={run} style={{ padding: 6, opacity: disabled ? 0.4 : 1 }}><Ti name={name} size={16} color={tokens.textMuted} /></Pressable>;
  return <View style={{ gap: 8 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{nativeText("Colores")}</Text>
    {colors.map((color, index) => <View key={color} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: tokens.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
      {editing === index ? <View style={{ flex: 1 }}><ColorField label="" value={color} tokens={tokens} onChange={next => { setEditing(null); if (next !== color) onChange(colors.map((item, at) => at === index ? next : item)); }} /></View> : <>
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: color }} />
        <Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 12 }}>{color.toUpperCase()}</Text>
      </>}
      {icon("pencil", nativeText("Editar color"), () => setEditing(editing === index ? null : index))}
      {icon("chevron-up", nativeText("Mover color arriba"), () => move(index, -1), index === 0)}
      {icon("chevron-down", nativeText("Mover color abajo"), () => move(index, 1), index === colors.length - 1)}
      {icon("x", nativeText("Quitar color"), () => { setEditing(null); onChange(colors.filter((_item, at) => at !== index)); })}
    </View>)}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><ColorField label="" value={added} onChange={setAdded} tokens={tokens} /></View>
      <Button size="sm" variant="secondary" label={nativeText("Añadir color")} icon={<Ti name="plus" size={15} />} disabled={colors.length >= 8 || colors.includes(normalizeHexColor(added))} onPress={() => onChange([...colors, added])} />
    </View>
    <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText("Reordena la lista con las flechas. Cada color define la secuencia del efecto.")}</Text>
  </View>;
}

export function PaletteCards({ settings, tokens }: { settings: PanelSettings; tokens: ThemeTokens }) {
  const values = { ...LAYOUT_DEFAULTS, ...settings.values };
  const active = activePaletteId(values), custom = values.layout_palette_custom_color!, prisma = parsePrismaColors(values.layout_tornasol_colors);
  const names: Record<string, { name: string; hint: string }> = {
    luxisoft: { name: "Luxisoft", hint: nativeText("Azul marino y menta en claro; grafito y menta en oscuro.") },
    custom: { name: nativeText("Personalizado"), hint: nativeText("Elige tu color base y ajusta su intensidad.") },
    prisma: { name: "Prisma", hint: nativeText("Combina los colores de todas las paletas en una transición continua e infinita.") },
  };
  return <View accessibilityRole="radiogroup" style={{ gap: 12 }}>{LAYOUT_PALETTES.map(({ id }) => {
    const on = id === active, colors = paletteSettings(id, custom), level = paletteIntensity(id, values);
    return <View key={id} style={{ gap: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: on ? tokens.brand : tokens.border, backgroundColor: on ? withAlpha(tokens.brand, 0.05) : "transparent" }}>
      <Pressable accessibilityRole="radio" accessibilityLabel={names[id]!.name} accessibilityState={{ checked: on }} onPress={() => settings.setMany(pickPalette(id, 50, id === "custom" ? custom : undefined))} style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {id === "prisma" && prisma.length > 1 ? <LinearGradient colors={prisma as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 16, height: 16, borderRadius: 8 }} />
            : <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: id === "prisma" ? prisma[0] : colors.layout_light_primary }} />}
          <Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{names[id]!.name}</Text>
          {on ? <Ti name="circle-check" size={18} color={tokens.brand} /> : null}
        </View>
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{names[id]!.hint}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}><Preview colors={colors} mode="light" /><Preview colors={colors} mode="dark" /></View>
      </Pressable>
      {id === "custom" ? <ColorField label={nativeText("Color base")} value={custom} tokens={tokens} onChange={color => settings.setMany(pickPalette("custom", level, color), false)} /> : null}
      {id === "prisma" ? <PrismaColors colors={prisma} tokens={tokens} onChange={next => settings.setMany(pickPrismaColors(next))} /> : null}
      <Slider label={nativeText("Intensidad")} value={level} min={0} max={100} step={1} tokens={tokens} leading={<Ti name="sun" size={15} color={tokens.textMuted} />} trailing={<Ti name="moon" size={15} color={tokens.textMuted} />}
        onChange={value => settings.setMany(id === "prisma" ? { ...(on ? null : pickPalette("prisma", 50)), layout_palette_id: "prisma", layout_tornasol_intensity: String(value) } : pickPalette(id, value, id === "custom" ? custom : undefined))} />
    </View>;
  })}</View>;
}
