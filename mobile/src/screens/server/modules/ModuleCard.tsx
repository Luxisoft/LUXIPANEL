// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { View } from "react-native";
import { Checkbox } from "../../../components/server/Form";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { CORE_MODULES, LUX_MODULES } from "../../../features/app/luxipanel-modules";
import { Ti, type TiName } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { categoryLabel, moduleHue, moduleOn, type ModuleRow } from "./modules-logic";

const day = (value: string | number | undefined, language: string) => {
  const date = new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(language);
};

export function ModuleCard({ module, tokens, language, busy, onToggle, order }: {
  module: ModuleRow; tokens: ThemeTokens; language: string; busy: boolean; onToggle: (on: boolean) => void; order?: React.ReactNode;
}) {
  const on = moduleOn(module), hue = moduleHue(module.id, tokens.brand);
  const Icon = [...LUX_MODULES, ...CORE_MODULES].find(item => item.id === module.id)?.icon;
  const meta = ([
    ["tag", nativeText("Versión"), module.version && `v${module.version}`],
    ["download", nativeText("Instalaciones"), module.installs != null && module.installs.toLocaleString(language)],
    ["star", nativeText("Valoración"), module.rating != null && Number(module.rating).toFixed(1)],
    ["user", nativeText("Autor"), module.author],
    ["calendar", nativeText("Fecha de creación"), day(module.createdAt, language)],
    ["refresh", nativeText("Última actualización"), day(module.updatedAt, language)],
  ] as [TiName, string, string | false | undefined][]).filter(item => item[2]);
  return <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 16, padding: 16, gap: 12, backgroundColor: tokens.bgCardSolid }}>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(hue, 0.1) }}>
        {Icon ? <Icon size={24} color={hue} /> : <Ti name="puzzle" size={24} color={hue} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{module.name}</Text>
          <StatusBadge label={module.tag === "free" ? nativeText("Gratis") : nativeText("Licencia requerida")} tone={module.tag === "free" ? "success" : "warning"} />
          <StatusBadge label={on ? nativeText("Visible en el menú") : nativeText("Oculto")} tone={on ? "success" : "neutral"} />
        </View>
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{categoryLabel(module.category)}</Text>
      </View>
      {order}
    </View>
    {module.description ? <Text style={{ color: tokens.textMuted, fontSize: 13, lineHeight: 20 }}>{module.description}</Text> : null}
    {module.features?.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 6 }}>
      {module.features.map(feature => <View key={feature} style={{ width: "50%", flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 8 }}>
        <Ti name="check" size={13} color={tokens.success} /><Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{feature}</Text>
      </View>)}
    </View> : null}
    {meta.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 10 }}>
      {meta.map(([icon, label, value]) => <View key={label} accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Ti name={icon} size={12} color={icon === "star" ? "#f59e0b" : tokens.textMuted} /><Text style={{ color: tokens.textMuted, fontSize: 11 }}>{value}</Text>
      </View>)}
    </View> : null}
    <View style={{ borderTopWidth: 1, borderColor: tokens.border, paddingTop: 12 }}>
      <Checkbox label={nativeText("Mostrar en el menú lateral")} value={on} disabled={busy} onChange={onToggle} />
    </View>
  </View>;
}
