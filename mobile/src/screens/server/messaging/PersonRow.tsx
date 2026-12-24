// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { Pressable, View } from "react-native";
import { PhoneCall, UsersRound } from "lucide-react-native";
import { getInitials } from "../../../components/ui/Avatar";
import { PanelText as Text } from "../../../components/ui/PanelText";
import type { ThemeTokens } from "../../../theme/colors";

/** Initials or a group icon, with a presence dot. */
export function PersonBadge({ name, group = false, online = false, size = 36, tokens }: { name: string; group?: boolean; online?: boolean; size?: number; tokens: ThemeTokens }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandDim }}>
    {group ? <UsersRound size={size * 0.48} color={tokens.brand} /> : <Text style={{ color: tokens.brand, fontSize: size * 0.33, fontWeight: "700" }}>{getInitials(name)}</Text>}
    {online ? <View style={{ position: "absolute", bottom: -1, end: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: tokens.bgPrimary, backgroundColor: tokens.success }} /> : null}
  </View>;
}

export function PersonRow({ name, detail, trailing, unread = false, call = false, callLabel, group, online, onPress, tokens, inset = false }: {
  name: string; detail?: string; trailing?: string; unread?: boolean; /** A live call outranks the unread dot. */ call?: boolean; callLabel?: string; group?: boolean; online?: boolean; onPress: () => void; tokens: ThemeTokens; inset?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={[name, detail, call ? callLabel : ""].filter(Boolean).join(", ")} accessibilityState={{ selected: unread }} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 8, paddingEnd: 14, paddingStart: inset ? 34 : 14, backgroundColor: pressed || unread ? tokens.brandDim : "transparent" })}>
    <PersonBadge name={name} group={group} online={online} size={inset ? 30 : 36} tokens={tokens} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: unread ? "700" : "500" }}>{name}</Text>
        {trailing ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{trailing}</Text> : null}
      </View>
      {detail ? <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{detail}</Text> : null}
    </View>
    {call ? <PhoneCall size={16} color="#10b981" /> : unread ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.brand }} /> : null}
  </Pressable>;
}
