// SPDX-License-Identifier: AGPL-3.0-only
import { useLayoutEffect, useRef, useState } from "react";
import { RowActionsMenu } from "@/components/ui/data-table/RowActionsMenu";
import { moduleElementVisible } from "./module-table-layout";
import { claimTableMenu, isTableMenuOpen, openTableMenu } from "./table-menu";
import { TopbarItem } from "./topbar-items";

export type ListAction = { control: string; label: string; icon: string; danger?: boolean };

/**
 * The DataTable header menu for lists painted by a page script. Each entry
 * clicks the script's own control, so the selection logic stays in one place.
 * `bar` is the element the script hides while nothing is selected.
 */
export function ListActionsMenu({ owner, bar, label, heading, actions, className = "" }: {
  owner: string; bar?: string; label: string; heading: string; actions: ListAction[]; className?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const closedAt = useRef(0);
  const ignoreClick = useRef(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState(false);
  const [menu, setMenu] = useState<{ trigger: HTMLElement; point: { clientX: number; clientY: number }; keyboard: boolean } | null>(null);
  const find = (id: string) => (button.current?.closest("[data-internal-module]") ?? document).querySelector<HTMLElement>(`#${id}`);

  useLayoutEffect(() => {
    const node = button.current!;
    const root = node.closest<HTMLElement>("[data-internal-module]");
    const header = root?.closest(".lxp-workspace-quick-drawer")?.querySelector("[data-uniform-topbar]");
    let release: (() => void) | undefined;
    const sync = () => {
      const state = bar ? find(bar) : null;
      setSelected(!!state && !state.classList.contains("hidden"));
      const visible = !!root && !!header && !root.hidden && root.getAttribute("aria-hidden") !== "true" && moduleElementVisible(node, root);
      if (visible && !release) release = claimTableMenu(header, owner);
      if (!visible) { release?.(); release = undefined; }
      setSlot(visible ? header!.querySelector<HTMLElement>("[data-module-header-table-actions-slot]") : null);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root ?? document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"] });
    return () => { observer.disconnect(); release?.(); };
  }, [owner, bar]);

  const run = (control: string) => find(control)?.click();
  return <>
    <button ref={button} type="button" data-table-actions-trigger={owner} aria-haspopup="menu" aria-expanded={!!menu} title={label} aria-label={label}
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground ${className}`}
      onPointerDown={(event) => { ignoreClick.current = !!menu || isTableMenuOpen(event.currentTarget) || performance.now() - closedAt.current < 50; }}
      onClick={(event) => {
        const trigger = event.currentTarget, keyboard = event.detail === 0, closing = ignoreClick.current && !keyboard;
        ignoreClick.current = false;
        if (closing || (slot && openTableMenu(trigger))) return;
        const rect = trigger.getBoundingClientRect();
        setMenu({ trigger, point: { clientX: rect.left, clientY: rect.bottom + 6 }, keyboard });
      }}><i className="ti ti-dots-vertical text-base" aria-hidden="true" /></button>
    {slot && actions.length ? <>
      <TopbarItem target={slot}><p data-table-menu-item className="lxp-table-menu-heading">{heading}</p></TopbarItem>
      {actions.map((action) => <TopbarItem key={action.control} target={slot}>
        <button type="button" data-table-bulk-action={action.control} disabled={!selected} onClick={() => run(action.control)}
          className={action.danger ? "text-destructive hover:bg-destructive/10" : "hover:bg-accent"}>
          <i className={`ti ${action.icon} text-base`} aria-hidden="true" />{action.label}
        </button>
      </TopbarItem>)}
    </> : null}
    {menu ? <RowActionsMenu trigger={menu.trigger} point={menu.point} focusFirst={menu.keyboard} heading={heading}
      actions={actions.map((action) => ({ id: action.control, label: action.label, icon: action.icon, variant: action.danger ? "danger" as const : undefined, disabled: !selected }))}
      onClose={() => { closedAt.current = performance.now(); setMenu(null); }}
      onSelect={(control) => { setMenu(null); run(control); }} /> : null}
  </>;
}
