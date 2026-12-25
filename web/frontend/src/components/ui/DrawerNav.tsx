// SPDX-License-Identifier: AGPL-3.0-only
import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type Ref } from "react";

/** Same width at which panel-workspace.css and modal-drawer.css go full width. */
const COMPACT = "(max-width: 1024px)";
const OPEN_MENU: Record<string, string> = {
  ar: "فتح القائمة", bn: "মেনু খুলুন", de: "Menü öffnen", en: "Open menu", es: "Abrir menú", fr: "Ouvrir le menu",
  hi: "मेनू खोलें", it: "Apri menu", ja: "メニューを開く", ko: "메뉴 열기", pt: "Abrir menu", ru: "Открыть меню",
};

const options = (nav: HTMLElement) => [...nav.querySelectorAll<HTMLElement>("button,a[href]")].filter(item => {
  for (let node: HTMLElement | null = item; node && node !== nav; node = node.parentElement) {
    if (node.hidden || node.classList.contains("hidden") || node.style.display === "none") return false;
  }
  return true;
});

/**
 * The left menu of a drawer. On tablet and phone the very same `<nav>` becomes
 * a dropdown opened from a floating button, so its entries keep their ids,
 * listeners and state and the content uses the whole width.
 */
export function DrawerNav({ ref, className, children, ...props }: ComponentPropsWithoutRef<"nav"> & { ref?: Ref<HTMLElement> }) {
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const fallbackId = useId();
  const id = props.id ?? fallbackId;
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState(0);
  const [label, setLabel] = useState(OPEN_MENU.en);
  useImperativeHandle(ref, () => nav.current!, []);

  useLayoutEffect(() => {
    setLabel(OPEN_MENU[document.documentElement.lang.slice(0, 2)] ?? OPEN_MENU.en);
    const query = window.matchMedia(COMPACT);
    const apply = () => setCompact(query.matches);
    apply();
    query.addEventListener("change", apply);
    const count = () => setChoices(options(nav.current!).length);
    const observer = new MutationObserver(count);
    observer.observe(nav.current!, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "style", "class"] });
    count();
    return () => { query.removeEventListener("change", apply); observer.disconnect(); };
  }, []);

  useLayoutEffect(() => {
    const menu = nav.current!, button = toggle.current;
    if (!compact || !button) { setOpen(false); return; }
    // The declarative invoker also handles a press on the button while open.
    button.popoverTargetElement = menu;
    const place = () => {
      const rect = button.getBoundingClientRect();
      menu.style.setProperty("--drawer-menu-right", `${Math.max(8, window.innerWidth - rect.right)}px`);
      menu.style.setProperty("--drawer-menu-bottom", `${Math.max(8, window.innerHeight - rect.top + 8)}px`);
      menu.style.setProperty("--drawer-menu-height", `${Math.max(120, rect.top - 16)}px`);
    };
    const onBeforeToggle = (event: Event) => { if ((event as ToggleEvent).newState === "open") place(); };
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (!isOpen) return;
      const items = options(menu);
      (items.find(item => item.matches('[aria-selected="true"],[aria-current="page"],[data-active="true"]')) ?? items[0])?.focus();
    };
    // Let the entry's own handlers run before its menu goes away.
    const onChoose = (event: Event) => {
      if ((event.target as Element).closest("button,a[href]")) setTimeout(() => { if (menu.matches(":popover-open")) menu.hidePopover(); });
    };
    menu.addEventListener("beforetoggle", onBeforeToggle);
    menu.addEventListener("toggle", onToggle);
    menu.addEventListener("click", onChoose);
    return () => {
      menu.removeEventListener("beforetoggle", onBeforeToggle);
      menu.removeEventListener("toggle", onToggle);
      menu.removeEventListener("click", onChoose);
    };
  }, [compact, choices > 1]);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = nav.current!;
    const hide = () => { if (menu.isConnected && menu.matches(":popover-open")) menu.hidePopover(); };
    // Escape belongs to the menu while it is open, never to the drawer below.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", hide);
    return () => { window.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", hide); };
  }, [open]);

  return <>
    <nav {...props} ref={nav} id={id} popover={compact ? "auto" : undefined} className={className ? `lxp-drawer-nav ${className}` : "lxp-drawer-nav"}>{children}</nav>
    {compact && choices > 1 && <button ref={toggle} type="button" className="lxp-drawer-nav-toggle" aria-label={label} title={label}
      aria-expanded={open} aria-controls={id}>
      <i className={`ti ${open ? "ti-x" : "ti-menu-2"}`} aria-hidden="true" />
    </button>}
  </>;
}
