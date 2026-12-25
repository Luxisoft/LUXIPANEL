// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { ChevronDown, ChevronLeft, ChevronRight, MessageCircle, MessageCircleOff, UsersRound } from "lucide-react-native";
import type { Conversation, Directory, DirectoryUser } from "../../../api/serverUserApi";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DRAWER_NAV_CLEARANCE } from "../../../components/ui/DrawerNav";
import { moduleInputMetrics } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { formatMessage } from "../../../i18n";
import { serverUserText } from "../../../i18n/server-user-messages";
import { groupMembers, messageStamp, viewOf, type MessagingView } from "../../../lib/messaging-format";
import type { ThemeTokens } from "../../../theme/colors";
import { PersonRow } from "./PersonRow";

/** Direct chats and people, or group chats and Linux groups with their members. */
export function MessagingList({ view, conversations, directory, me, loading, pageSize, groupsCollapsed, calls, onSelect, onOpenPerson, onOpenGroup, tokens, language }: {
  view: MessagingView; conversations: Conversation[]; directory: Directory; me: string; loading: boolean; pageSize: number; groupsCollapsed: boolean; calls: ReadonlySet<string>;
  onSelect: (id: string) => void; onOpenPerson: (user: DirectoryUser) => void; onOpenGroup: (name: string) => void; tokens: ThemeTokens; language: string;
}) {
  const t = serverUserText(language);
  const [query, setQuery] = useState(""), [page, setPage] = useState(0);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const insets = useSafeAreaInsets();
  const q = query.trim().toLowerCase();
  const matches = (name: string | undefined) => !q || (name ?? "").toLowerCase().includes(q);
  // Usernames are never shown, so they are not searchable either.
  const recent = conversations.filter(row => viewOf(row) === view && matches(row.displayTitle));
  const pages = Math.max(1, Math.ceil(recent.length / pageSize)), current = Math.min(page, pages - 1);
  const shown = q ? recent : recent.slice(current * pageSize, (current + 1) * pageSize);
  const talking = new Set(conversations.filter(row => row.kind === "dm").map(row => row.otherUser));
  const people = view === "people" ? directory.users.filter(user => user.username !== me && !talking.has(user.username) && matches(user.displayName)) : [];
  const groups = view === "groups" ? directory.groups.map(group => {
    const members = groupMembers(group.members, directory.users).filter(user => user.username !== me);
    return { name: group.name, members, found: matches(group.name) ? members : members.filter(user => matches(user.displayName)) };
  }).filter(group => matches(group.name) || group.found.length) : [];
  const preview = (row: Conversation) => {
    if (!row.lastMessagePreview) return undefined;
    const from = row.lastMessageFrom;
    const author = from === me ? t("chat.you") : row.kind !== "dm" && from ? row.memberNames?.[from] || t("chat.unknownUser") : "";
    return author ? `${author}: ${row.lastMessagePreview}` : row.lastMessagePreview;
  };
  const heading = (label: string) => <Text accessibilityRole="header" style={{ color: tokens.textMuted, fontSize: 11, fontWeight: "600", textTransform: "uppercase", paddingHorizontal: 14, paddingTop: 14, paddingBottom: 4 }}>{label}</Text>;
  const person = (user: DirectoryUser, inset = false) => <PersonRow key={user.username} inset={inset} name={user.displayName || t("chat.unknownUser")} online={user.online}
    detail={user.status?.trim() || t(user.online ? "chat.online" : "chat.offline")} onPress={() => onOpenPerson(user)} tokens={tokens} />;
  const pager = (label: string, step: -1 | 1, Icon: typeof ChevronLeft) => {
    const disabled = current + step < 0 || current + step >= pages;
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => setPage(current + step)} style={{ width: 44, height: 40, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}><Icon size={18} color={tokens.textSecondary} /></Pressable>;
  };
  const empty = !recent.length && !people.length && !groups.length;
  const EmptyIcon = view === "people" ? MessageCircleOff : UsersRound;
  return <View style={{ flex: 1, minHeight: 0 }}>
    <View style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
      <TextInput value={query} onChangeText={value => { setQuery(value); setPage(0); }} placeholder={t("chat.searchPlaceholder")} placeholderTextColor={tokens.textMuted} accessibilityLabel={t("chat.searchPlaceholder")}
        style={{ ...moduleInputMetrics, color: tokens.textPrimary, borderColor: tokens.border, backgroundColor: tokens.bgInput }} />
    </View>
    <ScrollView testID="messaging-list" keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: DRAWER_NAV_CLEARANCE + insets.bottom }}>
      {empty ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 32 }}>
        {loading ? <ActivityIndicator color={tokens.brand} /> : <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: tokens.bgSecondary }}><EmptyIcon size={30} color={tokens.textMuted} /></View>}
        <Text style={{ color: tokens.textMuted, fontSize: 14, textAlign: "center" }}>{t(loading ? "chat.loading" : q ? "chat.noResults" : view === "people" ? "chat.emptyConversations" : "chat.newChat.noGroups")}</Text>
      </View> : null}
      {shown.length ? <>{heading(t("chat.sections.latest"))}{shown.map(row => <PersonRow key={row.id} name={row.displayTitle} group={row.kind !== "dm"} online={row.online} unread={row.unread} call={calls.has(row.id)} callLabel={t("chat.call.rowActive")}
        detail={preview(row)} trailing={messageStamp(row.lastMessageAt, language)} onPress={() => onSelect(row.id)} tokens={tokens} />)}</> : null}
      {!q && pages > 1 ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        {pager(t("chat.pager.prev"), -1, ChevronLeft)}<Text style={{ color: tokens.textMuted, fontSize: 12 }}>{`${current + 1}/${pages}`}</Text>{pager(t("chat.pager.next"), 1, ChevronRight)}
      </View> : null}
      {people.length ? <>{heading(t("chat.newChat.tabDirect"))}{people.map(user => person(user))}</> : null}
      {groups.length ? <>{heading(t("chat.sections.groups"))}{groups.map((group, index) => {
        const open = q ? group.found.length > 0 : toggled[group.name] ?? (!groupsCollapsed && index === 0);
        const Chevron = open ? ChevronDown : ChevronRight;
        return <View key={group.name}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Pressable accessibilityRole="button" accessibilityLabel={group.name} accessibilityState={{ expanded: open }} onPress={() => setToggled(previous => ({ ...previous, [group.name]: !open }))} style={{ flex: 1, minWidth: 0, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 }}>
              <Chevron size={16} color={tokens.textMuted} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "500" }}>{group.name}</Text>
                <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{group.members.length ? formatMessage(t("chat.groups.onlineCount"), { online: group.members.filter(user => user.online).length, total: group.members.length }) : t("chat.groups.noMembers")}</Text>
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t("chat.groups.openChat")}: ${group.name}`} onPress={() => onOpenGroup(group.name)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><MessageCircle size={18} color={tokens.textMuted} /></Pressable>
          </View>
          {open ? group.found.map(user => person(user, true)) : null}
        </View>;
      })}</> : null}
    </ScrollView>
  </View>;
}
