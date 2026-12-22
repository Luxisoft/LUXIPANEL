import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { PromptBarPicker } from "./reactbits/PromptBar";
import { ContextSelect } from "./ContextSelect";

export interface ChatNavbarProps {
  target: HTMLElement;
  agent?: PromptBarPicker;
  terminalAvailable: boolean;
  terminalLabel: string;
  multimediaLabel: string;
  onTerminal: () => void;
  onMultimedia: () => void;
}

/** Button row of the mobile chat. It is absent outside the assistant workspace. */
export function useChatNavbarTarget(): HTMLElement | null {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const sync = () => {
      // The same Astro host moves above the input on mobile; keep its portal
      // mounted when the host is outside the topbar and after route swaps.
      setTarget(document.querySelector("[data-assistant-topbar]")
        ? document.getElementById("workspace-chat-navbar-controls") : null);
    };
    sync();
    document.addEventListener("astro:after-swap", sync);
    document.addEventListener("astro:page-load", sync);
    return () => {
      document.removeEventListener("astro:after-swap", sync);
      document.removeEventListener("astro:page-load", sync);
    };
  }, []);
  return target;
}

/** The active chat owns the controls even though the navbar belongs to Astro. */
export function ChatNavbar({ target, agent, terminalAvailable, terminalLabel, multimediaLabel, onTerminal, onMultimedia }: ChatNavbarProps) {
  return createPortal(<>
    {agent ? <ContextSelect picker={agent} /> : <span className="lxp-navbar-gap" aria-hidden="true" />}
    {terminalAvailable && <button type="button" className="lxp-navbar-tool" data-search-target="chat-navbar-terminal" aria-label={terminalLabel} title={terminalLabel} onClick={onTerminal}>
      <i className="ti ti-terminal-2" aria-hidden="true" />
    </button>}
    <button type="button" className="lxp-navbar-tool" data-search-target="chat-navbar-multimedia" aria-label={multimediaLabel} title={multimediaLabel} onClick={onMultimedia}>
      <i className="ti ti-photo" aria-hidden="true" />
    </button>
  </>, target);
}
