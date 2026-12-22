// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * DrawerSectionNav — the left section menu of the panel's "wide" drawers
 * (Ajustes de Agentes IA, Nuevo/Editar proyecto). One shared component so the
 * two drawers never drift apart: `.lxp-drawer-nav` (modal-drawer.css), icon-only until
 * the drawer is wide enough for labels, `aria-current` on the active item and
 * the panel's 200ms ease-out colour transition.
 *
 * Usage: the drawer body is `flex h-full min-h-0` → `<DrawerSectionNav …>` +
 * a `min-w-0 flex-1 overflow-y-auto … @container` content column.
 */
import { cn } from "@/lib/utils";

export type DrawerSectionItem = {
  id: string;
  label: string;
  /** Tabler icon class (e.g. "ti-settings"). */
  icon: string;
  /** Native tooltip / header description of the section. */
  description?: string;
};

export type DrawerSectionNavProps = {
  items: DrawerSectionItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
};

export function DrawerSectionNav({ items, activeId, onSelect, className }: DrawerSectionNavProps) {
  return (
    <nav data-rubber-tabs aria-orientation="vertical" className={cn("lxp-drawer-nav", className)}>
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={isActive ? "page" : undefined}
            title={item.description ?? item.label}
            className="lxp-drawer-nav-item"
          >
            <i className={cn("ti", item.icon)} aria-hidden></i>
            <span className="lxp-drawer-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
