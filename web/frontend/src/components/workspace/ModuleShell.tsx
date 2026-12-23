// SPDX-License-Identifier: AGPL-3.0-only
import { DrawerNav } from "@/components/ui/DrawerNav";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { moduleIcon } from "./module-icons";
import { hasOwnModuleLayout } from "./module-presentation";
import { TopbarItem } from "./topbar-items";
import { ModuleTopbarGroup, useUniformTopbar } from "./ModuleTopbarGroup";

type ActiveTab = { title: string; icon: string };

/** The inbox folders already are its left menu; composing is a single task. */
const WITHOUT_MENU = ["mail/[id]/inbox", "mail/compose"];

/** The module owns its tabs; the title follows whichever one is selected. */
function useActiveTab(menu: RefObject<HTMLElement | null>, moduleKey: string | null): ActiveTab | null {
  const [active, setActive] = useState<ActiveTab | null>(null);
  useLayoutEffect(() => {
    const slot = menu.current?.querySelector<HTMLElement>("[data-module-header-tabs-slot]");
    if (!slot) { setActive(null); return; }
    const read = () => {
      const tabs = [...slot.querySelectorAll<HTMLElement>('[data-module-header-proxy="tab"]')];
      const tab = tabs.find(item => item.dataset.active === "true") ?? tabs[0];
      const next = tab ? { title: tab.dataset.tabTitle ?? "", icon: tab.dataset.tabIcon ?? "" } : null;
      setActive(previous => previous?.title === next?.title && previous?.icon === next?.icon ? previous : next);
    };
    const observer = new MutationObserver(read);
    observer.observe(slot, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-active", "data-tab-title", "data-tab-icon"] });
    read();
    return () => observer.disconnect();
  }, [menu, moduleKey]);
  return active;
}

/**
 * The frame every module drawer shares: a title bar with the active view, a
 * left menu with the module's tabs and settings, and a bar above the content
 * for that view's search, filters and actions. Controls keep reaching their
 * `data-module-header-*-slot`, wherever the frame places it.
 *
 * Files and Terminal own their layout: on desktop their single bar also holds
 * settings and close, with no title bar or left menu around it.
 */
export default function ModuleShell({ title, moduleKey, labels, context, settingsAvailable = false, onSettings, onClose, footer, children }: {
  title: string; moduleKey: string | null;
  labels: { search?: string; filters: string; actions: string; settings: string; close: string };
  context?: ReactNode; settingsAvailable?: boolean; onSettings?: () => void; onClose: () => void;
  footer?: ReactNode; children?: ReactNode;
}) {
  const menu = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const moduleId = moduleKey?.split(":")[0] ?? "";
  const ownLayout = hasOwnModuleLayout(moduleKey);
  const withMenu = !WITHOUT_MENU.includes(moduleId);
  const active = useActiveTab(menu, moduleKey);
  useUniformTopbar(bar, moduleKey);
  const icon = active?.icon || `ti-${moduleIcon(moduleKey)}`;
  const heading = active?.title || title;
  const settings = (className: string) => <button id="workspace-quick-settings" type="button" title={labels.settings} aria-label={labels.settings}
    hidden={!settingsAvailable} className={className} onClick={onSettings}>
    <i className="ti ti-settings" aria-hidden="true" /><span className="lxp-drawer-nav-label">{labels.settings}</span>
  </button>;
  return <>
    <header className="lxp-workspace-quick-header" data-module-title-bar data-own-layout-frame={ownLayout ? "" : undefined}>
      <i className={`ti ${icon}`} aria-hidden="true" />
      <h2 id="workspace-quick-title" title={heading}>{heading}</h2>
      {/* Filled by the visible module; empty for the rest. */}
      <div data-module-title-actions className="lxp-module-title-actions" />
      <button type="button" className="lxp-workspace-quick-close" data-close-drawer onClick={onClose} aria-label={labels.close}>
        <i className="ti ti-x text-lg" aria-hidden="true" />
      </button>
    </header>
    <div className="lxp-module-shell" data-own-layout-frame={ownLayout ? "" : undefined}>
      {withMenu && <DrawerNav ref={menu} data-module-menu aria-label={title}>
        {!ownLayout && <div key="tabs" data-module-header-tabs-slot className="lxp-module-menu-tabs" />}
        {!active && moduleKey && <div key="view" className="lxp-module-menu-tabs"><button type="button" className="lxp-drawer-nav-item" aria-current="page" title={title} aria-label={title}>
          <i className={`ti ti-${moduleIcon(moduleKey)}`} aria-hidden="true" /><span className="lxp-drawer-nav-label">{title}</span>
        </button></div>}
        {settings("lxp-drawer-nav-item lxp-module-menu-settings")}
      </DrawerNav>}
      <div className="lxp-module-main">
        {ownLayout ? <div key={moduleId} ref={bar} className="lxp-module-bar" data-own-layout-bar={moduleId}>
          <div data-module-header-tabs-slot className="lxp-workspace-header-tabs" />
          <div data-module-header-controls-slot className="lxp-workspace-header-controls" />
          <div data-module-header-actions-slot className="lxp-workspace-header-actions" />
          <div data-module-header-status-slot className="lxp-workspace-header-status" />
          {/* Desktop only: there this bar replaces the title bar and the menu. */}
          <div data-own-layout-controls className="lxp-own-layout-controls">
            <button type="button" title={labels.settings} hidden={!settingsAvailable} className="lxp-workspace-header-settings" onClick={onSettings}>
              <i className="ti ti-settings text-sm" aria-hidden="true" />{labels.settings}
            </button>
            <button type="button" className="lxp-workspace-quick-close" data-close-drawer onClick={onClose} aria-label={labels.close}>
              <i className="ti ti-x text-lg" aria-hidden="true" />
            </button>
          </div>
        </div> : <div key="uniform" ref={bar} className="lxp-module-bar" data-uniform-topbar>
          {!withMenu && <div data-module-header-tabs-slot hidden />}
          <ModuleTopbarGroup kind="query" icon="adjustments-horizontal" label={labels.search ?? labels.filters}>
            <div data-topbar-search><div data-module-header-search-slot /></div>
            <div data-module-header-filters-slot /><div data-module-header-table-slot /><div data-module-header-native-slot />
          </ModuleTopbarGroup>
          <ModuleTopbarGroup kind="actions" icon="dots" label={labels.actions}>
            <div data-module-header-table-actions-slot /><div data-module-header-native-actions-slot />
            <div data-module-header-actions-slot className="lxp-workspace-header-actions" />
            <div data-module-header-controls-slot className="lxp-workspace-header-controls" />
            <div data-module-header-status-slot className="lxp-workspace-header-status" /><TopbarItem>{context}</TopbarItem>
            <div data-module-header-tools-slot />
            {!withMenu && <TopbarItem>{settings("lxp-workspace-header-settings")}</TopbarItem>}
          </ModuleTopbarGroup>
        </div>}
        {children}
      </div>
    </div>
    {footer}
  </>;
}
