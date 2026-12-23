// SPDX-License-Identifier: AGPL-3.0-only
import { useChatI18n } from "./i18n";
import { MemberRow } from "./MemberRow";
import type { DirectoryUser } from "./messenger-api";

/** The people of the server without a conversation above, already filtered. */
export function PeopleSection({ people, onOpen }: { people: DirectoryUser[]; onOpen: (member: DirectoryUser) => void }) {
  const t = useChatI18n();
  if (!people.length) return null;
  return (
    <section data-search-target="chat-people">
      <h2 className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t.newChat.tabDirect}</h2>
      <ul className="flex flex-col">
        {people.map((person) => <li key={person.username}><MemberRow member={person} onOpen={onOpen} large /></li>)}
      </ul>
    </section>
  );
}
