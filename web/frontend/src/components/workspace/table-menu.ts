// SPDX-License-Identifier: AGPL-3.0-only
/**
 * The visible main table owns the module's actions: its selection header opens
 * the topbar "actions" popover, which keeps every control's node and listeners.
 * The drawer header announces it with `data-table-menu="<owner>"`.
 */
export const TABLE_MENU_ATTRIBUTE = "data-table-menu";
const anchors = new WeakMap<HTMLElement, HTMLElement>();

export const popoverAnchor = (popup: HTMLElement): HTMLElement | null => {
  const anchor = anchors.get(popup);
  return anchor?.isConnected && anchor.getClientRects().length ? anchor : null;
};

/** Keep an open dropdown in the viewport, including after a drawer resize. */
export function positionPopover(node: HTMLElement, trigger: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const values = {
    left: `${Math.max(8, Math.min(rect.left, window.innerWidth - Math.min(360, window.innerWidth - 16) - 8))}px`,
    top: `${rect.bottom + 6}px`,
    maxHeight: `${Math.max(80, window.innerHeight - rect.bottom - 14)}px`,
  };
  for (const key of ["left", "top", "maxHeight"] as const) if (node.style[key] !== values[key]) node.style[key] = values[key];
}

/** Claim the header's actions; the returned release ignores a newer owner. */
export function claimTableMenu(header: Element | null | undefined, owner: string): () => void {
  if (!header) return () => {};
  header.setAttribute(TABLE_MENU_ATTRIBUTE, owner);
  return () => { if (header.getAttribute(TABLE_MENU_ATTRIBUTE) === owner) header.removeAttribute(TABLE_MENU_ATTRIBUTE); };
}

const popupFor = (anchor: HTMLElement) => anchor.closest(".lxp-workspace-quick-drawer")
  ?.querySelector<HTMLElement>(`[${TABLE_MENU_ATTRIBUTE}] [data-topbar-group="actions"] [data-topbar-content]`) ?? null;

export const isTableMenuOpen = (anchor: HTMLElement) => !!popupFor(anchor)?.matches(":popover-open");

export function openTableMenu(anchor: HTMLElement): boolean {
  const popup = popupFor(anchor);
  if (!popup) return false;
  anchors.set(popup, anchor);
  positionPopover(popup, anchor);
  popup.showPopover();
  popup.querySelector<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary")?.focus();
  return true;
}
