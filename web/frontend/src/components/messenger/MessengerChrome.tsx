// SPDX-License-Identifier: AGPL-3.0-only
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useChatI18n } from "./i18n";
import type { MessengerView } from "./ConversationList";

/** Source tabs: the drawer mirrors them in its menu (floating on phone and tablet). */
export function MessengerTabs({ view, unread, onChange }: { view: MessengerView; unread: Record<MessengerView, number>; onChange: (view: MessengerView) => void }) {
  const t = useChatI18n();
  const tabs = [["people", t.newChat.tabDirect, "ti-user"], ["groups", t.sections.groups, "ti-users-group"]] as const;
  return (
    <div role="tablist" className="flex shrink-0 gap-1 border-b border-border p-2">
      {tabs.map(([id, label, icon]) => (
        <button key={id} type="button" role="tab" data-tab={id} aria-selected={view === id} onClick={() => onChange(id)} className="inline-flex items-center gap-1.5 px-2 py-1 text-xs"
          aria-label={unread[id] ? `${label} (${unread[id]})` : label}>
          <i className={`ti ${icon}`} aria-hidden />{label}
          {unread[id] > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{unread[id]}</span>}
        </button>
      ))}
    </div>
  );
}

/** Ajustes and Nueva conversación, in the drawer's title bar while Mensajes is on screen. */
export function MessengerActions({ visible, onOpenSettings, onNew }: { visible: boolean; onOpenSettings: () => void; onNew: () => void }) {
  const t = useChatI18n();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => { setSlot(visible ? document.querySelector<HTMLElement>("[data-module-title-actions]") : null); }, [visible]);
  if (!slot) return null;
  const button = "lxp-workspace-quick-close";
  return createPortal(<>
    <button type="button" onClick={onOpenSettings} data-search-target="chat-settings" title={t.header.settings} aria-label={t.header.settings} className={button}>
      <i className="ti ti-settings text-lg" aria-hidden />
    </button>
    <button type="button" onClick={onNew} data-search-target="chat-new" title={t.newConversation} aria-label={t.newConversation} className="lxp-workspace-header-settings">
      <i className="ti ti-message-plus text-base" aria-hidden />{t.newShort}
    </button>
  </>, slot);
}
