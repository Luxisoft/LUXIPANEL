// SPDX-License-Identifier: AGPL-3.0-only
import { useLayoutEffect, useState, type RefObject } from "react";

export type DrawerSection = { title: string; icon: string };

const isActive = (item: HTMLElement) => item.getAttribute("aria-selected") === "true"
  || item.getAttribute("aria-current") === "page"
  || (!item.hasAttribute("aria-selected") && item.classList.contains("text-primary"));

/** The active entry of the drawer's own left menu, or null when it has none. */
export function readDrawerSection(nav: Element | null | undefined): DrawerSection | null {
  const items = [...nav?.querySelectorAll<HTMLElement>("button,a") ?? []];
  const item = items.find(isActive);
  if (!item) return null;
  const title = item.querySelector("span")?.textContent?.trim() || item.getAttribute("aria-label") || item.title;
  const icon = [...item.querySelector("i.ti")?.classList ?? []].find(name => name.startsWith("ti-")) ?? "";
  return title ? { title, icon } : null;
}

/** Drawers with a left menu name the section being viewed in their title bar. */
export function useDrawerSection(header: RefObject<HTMLElement | null>): DrawerSection | null {
  const [section, setSection] = useState<DrawerSection | null>(null);
  useLayoutEffect(() => {
    const nav = header.current?.closest("dialog,[role='dialog']")?.querySelector(".lxp-drawer-nav:not([data-module-menu])");
    if (!nav) return;
    const read = () => {
      const next = readDrawerSection(nav);
      setSection(previous => previous?.title === next?.title && previous?.icon === next?.icon ? previous : next);
    };
    const observer = new MutationObserver(read);
    observer.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-selected", "aria-current", "class"] });
    read();
    return () => observer.disconnect();
  }, [header]);
  return section;
}
