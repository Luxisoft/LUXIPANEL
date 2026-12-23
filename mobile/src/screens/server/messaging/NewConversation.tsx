// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import type { Directory, DirectoryUser } from "../../../api/serverUserApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { serverUserText } from "../../../i18n/server-user-messages";
import { groupMembers } from "../../../lib/messaging-format";
import { localizeServerError } from "../../../lib/server-error-localization";
import type { ThemeTokens } from "../../../theme/colors";
import { PersonRow } from "./PersonRow";

/** Start a direct chat, open a Linux group or create a group. The callbacks close it on success. */
export function NewConversation({ visible, directory, me, error, busy, onPerson, onGroup, onCreate, onClose, tokens, language }: {
  visible: boolean; directory: Directory; me: string; error: string; busy: boolean; onPerson: (user: DirectoryUser) => void; onGroup: (name: string) => void;
  onCreate: (title: string, members: string[]) => void; onClose: () => void; tokens: ThemeTokens; language: string;
}) {
  const t = serverUserText(language);
  const [tab, setTab] = useState("direct"), [title, setTitle] = useState(""), [members, setMembers] = useState<string[]>([]);
  useEffect(() => { if (visible) { setTab("direct"); setTitle(""); setMembers([]); } }, [visible]);
  const people = directory.users.filter(user => user.username !== me);
  const hint = (key: string) => <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{t(key)}</Text>;
  return <FormDrawer visible={visible} onClose={onClose} title={t("chat.newChat.title")} language={language}
    footer={tab === "custom" ? <Button label={t("chat.newChat.create")} loading={busy} disabled={!title.trim() || !members.length} onPress={() => onCreate(title.trim(), members)} /> : undefined}>
    <SegmentedControl scroll value={tab} onChange={setTab} items={[{ key: "direct", label: t("chat.newChat.tabDirect") }, { key: "group", label: t("chat.newChat.tabGroup") }, { key: "custom", label: t("chat.newChat.tabCustom") }]} />
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{localizeServerError(error)}</Text> : null}
    {tab === "direct" ? <>{hint(people.length ? "chat.newChat.directHint" : "chat.newChat.noUsers")}{people.map(user => <PersonRow key={user.username} name={user.displayName || t("chat.unknownUser")} online={user.online} detail={user.status?.trim() || t(user.online ? "chat.online" : "chat.offline")} onPress={() => onPerson(user)} tokens={tokens} />)}</> : null}
    {tab === "group" ? <>{hint(directory.groups.length ? "chat.newChat.groupHint" : "chat.newChat.noGroups")}{directory.groups.map(group => <PersonRow key={group.name} group name={group.name} detail={`${groupMembers(group.members, directory.users).length} ${t("chat.newChat.membersLabel")}`} onPress={() => onGroup(group.name)} tokens={tokens} />)}</> : null}
    {tab === "custom" ? <>
      <Input label={t("chat.newChat.customName")} value={title} onChangeText={setTitle} placeholder={t("chat.newChat.customNamePlaceholder")} />
      <Field label={t("chat.newChat.customMembers")}>{people.length ? people.map(user => <Checkbox key={user.username} label={user.displayName || t("chat.unknownUser")} value={members.includes(user.username)} onChange={on => setMembers(previous => on ? [...previous, user.username] : previous.filter(id => id !== user.username))} />) : hint("chat.newChat.noUsers")}</Field>
    </> : null}
  </FormDrawer>;
}
