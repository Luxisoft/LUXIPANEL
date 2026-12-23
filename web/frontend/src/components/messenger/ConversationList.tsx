// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * One view of the messenger at a time: "people" (direct chats and everybody
 * else on the server) or "groups" (group chats and the Linux groups with their
 * members). The module's menu switches between them; the title bar owns
 * Ajustes and Nueva conversación.
 *
 * The search filters the current view; it never matches on a Linux username
 * (bloque B: usernames are not rendered, so they are not searchable either).
 */
import { useMemo, useState } from "react";
import { useChatI18n } from "./i18n";
import { LatestConversations } from "./LatestConversations";
import { GroupsSection } from "./GroupsSection";
import { PeopleSection } from "./PeopleSection";
import { EMPTY_DIRECTORY, normalizeGroupMembers, type ConversationView, type Directory, type DirectoryUser } from "./messenger-api";

export type MessengerView = "people" | "groups";
export const viewOf = (conversation: Pick<ConversationView, "kind">): MessengerView => conversation.kind === "dm" ? "people" : "groups";

export function ConversationList({
  view,
  conversations,
  activeId,
  me,
  locale,
  loading,
  directory = EMPTY_DIRECTORY,
  directoryLoading = false,
  displayNames,
  latestPageSize,
  groupsCollapsedByDefault,
  callConvIds,
  onSelect,
  onOpenGroup,
  onOpenMember,
}: {
  view: MessengerView;
  conversations: ConversationView[];
  activeId: string | null;
  me: string;
  locale: string;
  loading: boolean;
  directory?: Directory;
  directoryLoading?: boolean;
  /** username → display name, shared by ChatModule. */
  displayNames?: ReadonlyMap<string, string>;
  latestPageSize: number;
  groupsCollapsedByDefault: boolean;
  /** Bloque F — conversation ids with a live call. */
  callConvIds?: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onOpenGroup: (group: string) => void;
  onOpenMember: (member: DirectoryUser) => void;
}) {
  const t = useChatI18n();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const inView = useMemo(() => conversations.filter((c) => viewOf(c) === view), [conversations, view]);
  const filtered = useMemo(() => (q ? inView.filter((c) => c.displayTitle.toLowerCase().includes(q)) : inView), [inView, q]);
  const people = useMemo(() => {
    const talking = new Set(conversations.filter((c) => c.kind === "dm").map((c) => c.otherUser));
    return directory.users.filter((u) => u.username !== me && !talking.has(u.username) && (!q || (u.displayName || "").toLowerCase().includes(q)));
  }, [directory.users, conversations, me, q]);
  const hasGroups = useMemo(() => directory.groups.some((g) => !q || g.name.toLowerCase().includes(q)
    || normalizeGroupMembers(g.members, new Map(directory.users.map((u) => [u.username, u]))).some((m) => m.username !== me && (m.displayName || "").toLowerCase().includes(q))), [directory, me, q]);

  const empty = !filtered.length && !(view === "people" ? people.length : hasGroups);
  const pending = empty && (loading || directoryLoading);

  return (
    <aside className="flex h-full min-w-0 w-full flex-col border-border bg-card/40 min-[1025px]:w-72 min-[1025px]:shrink-0 min-[1025px]:border-r">
      <div className="shrink-0 border-b border-border px-3 py-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
        />
      </div>
      <div data-messenger-list className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-20 min-[1025px]:pb-2">
        {empty ? (
          <div role="status" className="m-auto flex flex-col items-center gap-4 px-6 py-10 text-center text-muted-foreground">
            <span className="grid size-16 place-items-center rounded-full bg-muted">
              <i className={`ti text-3xl ${pending ? "ti-loader-2 animate-spin" : view === "people" ? "ti-message-off" : "ti-users-group"}`} aria-hidden />
            </span>
            <span className="text-sm font-medium">{pending ? t.loading : q ? t.noResults : view === "people" ? t.emptyConversations : t.newChat.noGroups}</span>
          </div>
        ) : (
          <>
            <LatestConversations
              conversations={filtered}
              activeId={activeId}
              me={me}
              locale={locale}
              query={query}
              pageSize={latestPageSize}
              directory={displayNames}
              callConvIds={callConvIds}
              onSelect={onSelect}
            />
            {view === "people" ? <PeopleSection people={people} onOpen={onOpenMember} /> : (
              <GroupsSection
                directory={directory}
                me={me}
                query={query}
                collapsedByDefault={groupsCollapsedByDefault}
                onOpenGroup={onOpenGroup}
                onOpenMember={onOpenMember}
              />
            )}
          </>
        )}
      </div>
    </aside>
  );
}
