import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { withAlpha } from "../../../theme/colors";
import { Checkbox } from "../../../components/server/Form";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { IconAction, useModuleText } from "../module-kit";

export type ListView = "grid" | "list";
/** Cards or compact rows, remembered on this device for each list. */
export function useListView(pane: string) {
  const [view, setView] = useState<ListView>("grid"), key = `lxp:cron:${pane}:view`;
  useEffect(() => { void AsyncStorage.getItem(key).then(saved => { if (saved === "list") setView("list"); }).catch(() => {}); }, [key]);
  return [view, (next: ListView) => { setView(next); void AsyncStorage.setItem(key, next).catch(() => {}); }] as const;
}

export function ListViewToggle({ view, onChange }: { view: ListView; onChange: (view: ListView) => void }) {
  const { t, tokens } = useModuleText();
  return <View style={{ flexDirection: "row" }}>
    {([["list", t("Vista lista")], ["grid", t("Vista cuadrícula")]] as const).map(([value, label]) => <View key={value} style={{ borderRadius: 8, backgroundColor: view === value ? withAlpha(tokens.brand, 0.12) : "transparent" }}>
      <IconAction icon={value === "list" ? "list" : "layout-grid"} label={label} onPress={() => onChange(value)} />
    </View>)}
  </View>;
}

/** Shared structure of a job and an agent: heading, content and its row of actions. */
export function CronCard({ name, active, selected, onSelect, compact, badges, schedule, detail, contentLabel, content, mono, metadata, actions }: {
  name: string; active: boolean; selected: boolean; onSelect: (on: boolean) => void; compact: boolean; badges?: React.ReactNode; schedule: React.ReactNode; detail?: React.ReactNode;
  contentLabel: string; content: string; mono?: boolean; metadata?: React.ReactNode; actions: React.ReactNode;
}) {
  const { t, tokens } = useModuleText();
  return <View testID="cron-card" style={moduleSection(tokens, compact ? 8 : 12)}>
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View accessibilityLabel={name}><Checkbox value={selected} onChange={onSelect} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700", flexShrink: 1 }}>{name}</Text>
          <StatusBadge label={active ? t("Activo") : t("Pausado")} tone={active ? "success" : "neutral"} />{badges}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>{schedule}{detail}</View>
      </View>
    </View>
    <View style={{ gap: 6 }}>
      {compact ? null : <Text style={{ color: tokens.textMuted, fontSize: 11, fontWeight: "600", textTransform: "uppercase" }}>{contentLabel}</Text>}
      <Text numberOfLines={compact ? 1 : mono ? undefined : 3} style={{ color: tokens.textSecondary, fontSize: 12, lineHeight: 18, ...(mono ? { fontFamily: "monospace" } : {}) }}>{content}</Text>
      {metadata ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>{metadata}</View> : null}
    </View>
    <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>{actions}</View>
  </View>;
}
