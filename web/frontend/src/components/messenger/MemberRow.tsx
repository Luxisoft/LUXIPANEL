// SPDX-License-Identifier: AGPL-3.0-only
import { useChatI18n } from "./i18n";
import { initials } from "./format";
import type { DirectoryUser } from "./messenger-api";

/** A person of the server: a click opens the direct chat. Never shows the Linux username. */
export function MemberRow({ member: m, onOpen, large = false }: { member: DirectoryUser; onOpen: (member: DirectoryUser) => void; large?: boolean }) {
  const t = useChatI18n();
  return (
    <button
      type="button"
      onClick={() => onOpen(m)}
      className={`flex w-full items-center text-left transition-colors hover:bg-accent [[data-density=compact]_&]:py-1 ${large ? "gap-3 px-3 py-2.5" : "gap-2 rounded-md px-2 py-1.5"}`}
    >
      <span className={`relative flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-bold text-primary ${large ? "h-9 w-9 text-xs" : "h-7 w-7 text-[10px]"}`}>
        {initials(m.displayName || t.unknownUser)}
        {m.online && (
          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-card bg-emerald-500" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{m.displayName || t.unknownUser}</span>
        <span className="block truncate text-[10px] text-muted-foreground">
          {m.status?.trim() || (m.online ? t.online : t.offline)}
        </span>
      </span>
    </button>
  );
}
