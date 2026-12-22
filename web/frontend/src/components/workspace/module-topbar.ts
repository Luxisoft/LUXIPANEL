// SPDX-License-Identifier: AGPL-3.0-only
import { hasOwnModuleLayout } from "./module-presentation";
/** Mirror module navigation into the workspace header. The real controls stay
 * inside their controller scope, so existing listeners, permissions and tab
 * state continue to belong to the module. */
import { mountModuleTableLayout } from "./module-table-layout";
import { mountFilesTopbar } from "./files-topbar";
import { tabIcon } from "./module-icons";

const TAB_SELECTOR = "button.tab-btn, button.mail-main-tab, button.repo-tab-btn, button.cf-tab, button.db-tab, button[role='tab'], button[data-tab], button[data-mail-main-tab]";
const ACTION_SELECTOR = [
  "button[id^='btn-new-']", "button#btn-new", "button[id^='btn-create-']",
  "button[id^='btn-add-']", "button[data-module-topbar-action]",
  "button#btn-hosting-plans", "button#btn-backup-now", "button#btn-ban-ip",
  "button#btn-cf-allow", "button#btn-start-audit", "button#btn-ai-ufw",
  "button#btn-ai-fail2ban", "button#btn-refresh-procs",
  "button#btn-rescan-gw", "button#btn-rescan-discovered", "button#db-export-btn",
  "button#db-add-record", "button#sql-run", "button#expo-projects-refresh",
  "button#expo-history-refresh", "button#expo-create-open",
].join(", ");

function isModuleControl(button: HTMLButtonElement): boolean {
  return !button.closest("dialog, [data-view-settings-modal], [data-module-toolbar], [data-module-local-controls], [data-module-header-tabs-slot], [data-module-header-actions-slot]");
}

function visibleInModule(node: HTMLElement, root: HTMLElement): boolean {
  for (let element: HTMLElement | null = node; element && element !== root; element = element.parentElement) {
    if (element.hidden || element.getAttribute("aria-hidden") === "true" || element.classList.contains("hidden") || element.classList.contains("sr-only")) return false;
    if (element instanceof HTMLDialogElement && !element.open) return false;
    if (element.style.display === "none") return false;
    if (!element.hasAttribute("data-module-intro") && !element.hasAttribute("data-module-topbar-source") && !element.hasAttribute("data-module-topbar-source-row") && !element.hasAttribute("data-module-native-source-row") && getComputedStyle(element).display === "none") return false;
  }
  return true;
}

function primaryTabs(root: HTMLElement): HTMLButtonElement[] {
  const groups = new Map<HTMLElement, HTMLButtonElement[]>();
  for (const button of root.querySelectorAll<HTMLButtonElement>(TAB_SELECTOR)) {
    if (!isModuleControl(button) || !button.parentElement || !visibleInModule(button, root)) continue;
    const group = groups.get(button.parentElement) ?? [];
    group.push(button);
    groups.set(button.parentElement, group);
  }
  return [...groups.values()].find((group) => group.length > 1) ?? [];
}

function selected(button: HTMLButtonElement): boolean {
  // A declared state wins: some modules style their inactive tabs with bg-card.
  if (button.hasAttribute("aria-selected")) return button.getAttribute("aria-selected") === "true";
  if (button.getAttribute("aria-current") === "page") return true;
  return button.classList.contains("border-primary") || button.classList.contains("text-primary") || button.classList.contains("bg-card")
    || (button.classList.contains("bg-background") && button.classList.contains("shadow-sm"));
}

/** The tab's name without its counter badge. */
function tabTitle(button: HTMLElement): string {
  const copy = button.cloneNode(true) as HTMLElement;
  for (const node of copy.querySelectorAll("[id$='-count'], .rounded-full")) node.remove();
  return copy.textContent?.trim() || button.getAttribute("aria-label") || button.title || "";
}

/** Menu entries are an icon followed by their label; narrow menus hide the latter. */
function menuContent(copy: HTMLButtonElement, icon: string): Node[] {
  const own = copy.querySelector(":scope > i.ti, :scope > svg");
  const mark = document.createElement("i");
  mark.className = `ti ${icon}`;
  mark.setAttribute("aria-hidden", "true");
  own?.remove();
  const label = document.createElement("span");
  label.className = "lxp-drawer-nav-label";
  for (const node of [...copy.childNodes]) {
    if (node.nodeType !== Node.TEXT_NODE) { label.append(node); continue; }
    if (!node.textContent?.trim()) continue;
    const text = document.createElement("span");
    text.textContent = node.textContent.trim();
    label.append(text);
  }
  return [mark, label];
}

function setAttr(node: HTMLElement, name: string, value: string | null) {
  if (value === null) { if (node.hasAttribute(name)) node.removeAttribute(name); }
  else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

/** Bring an existing header copy in line with its source button. Only changed
 * attributes are written and the cloned content is rebuilt only when the
 * source markup changed, so the header does not repaint (or restart the tab
 * indicator) on every unrelated module mutation. */
function updateProxy(copy: HTMLButtonElement, button: HTMLButtonElement, kind: "tab" | "action", markup: WeakMap<HTMLButtonElement, string>, module: string) {
  if (copy.disabled !== button.disabled) copy.disabled = button.disabled;
  setAttr(copy, "aria-label", button.getAttribute("aria-label") || button.textContent?.trim() || null);
  const title = kind === "tab" ? tabTitle(button) : "";
  const icon = kind === "tab" ? [...button.querySelector(":scope > i.ti")?.classList ?? []].find(name => name.startsWith("ti-")) ?? `ti-${tabIcon(module, button)}` : "";
  setAttr(copy, "title", button.title || title || null);
  if (kind === "tab") {
    setAttr(copy, "data-tab-title", title);
    setAttr(copy, "data-tab-icon", icon);
    const active = String(selected(button));
    setAttr(copy, "aria-selected", active);
    setAttr(copy, "data-active", active);
  } else setAttr(copy, "data-primary", button.classList.contains("bg-primary") ? "true" : null);
  const html = button.innerHTML;
  if (markup.get(copy) === html) return;
  markup.set(copy, html);
  copy.replaceChildren(...[...button.childNodes].map((child) => child.cloneNode(true)));
  for (const element of copy.querySelectorAll<HTMLElement>("[id], [aria-controls], [aria-labelledby]")) {
    element.removeAttribute("id");
    element.removeAttribute("aria-controls");
    element.removeAttribute("aria-labelledby");
  }
  if (kind === "tab") copy.replaceChildren(...menuContent(copy, icon));
}

/** True when `container` already shows exactly `next` in this order (the
 * proxies may have been relocated by the uniform topbar overflow layout). */
function samePlacement(previous: readonly HTMLButtonElement[], next: readonly HTMLButtonElement[]): boolean {
  return previous.length === next.length && next.every((node, index) => node === previous[index] && node.isConnected);
}

export function mountModuleTopbar(root: HTMLElement, drawer: HTMLElement): () => void {
  const tabsSlot = drawer.querySelector<HTMLElement>("[data-module-header-tabs-slot]");
  const actionsSlot = drawer.querySelector<HTMLElement>("[data-module-header-actions-slot]");
  const controlsSlot = drawer.querySelector<HTMLElement>("[data-module-header-controls-slot]");
  if (!tabsSlot || !actionsSlot) return () => {};
  if (root.dataset.internalModule === "mail/[id]/inbox") return () => {};
  if (root.dataset.internalModule === "files") return mountFilesTopbar(root, tabsSlot, actionsSlot);
  const disposeTableLayout = hasOwnModuleLayout(root.dataset.internalModule) ? () => {} : root.querySelector("[data-module-content-root]") ? () => {} : mountModuleTableLayout(root, drawer);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  let ownsSummary = false;
  // Terminal tabs are live DOM nodes (rename/close/status listeners). Move the
  // complete row instead of cloning it. Mobile owns its existing tabs drawer.
  const desktopTerminal = root.dataset.internalModule === "terminal"
    ? window.matchMedia("(min-width: 1025px)") : null;
  let terminalRow: HTMLElement | null = null;
  let terminalHome: Comment | null = null;
  let terminalSidebarTabs: HTMLElement | null = null;
  const restoreTerminal = () => {
    if (terminalRow && terminalHome?.parentNode) terminalHome.replaceWith(terminalRow);
    terminalRow?.removeAttribute("data-terminal-header-toolbar");
    terminalRow = null;
    terminalHome = null;
  };
  const tabProxies = new WeakMap<HTMLButtonElement, HTMLButtonElement>();
  const actionProxies = new WeakMap<HTMLButtonElement, HTMLButtonElement>();
  const markup = new WeakMap<HTMLButtonElement, string>();
  let placedTabs: HTMLButtonElement[] = [];
  let placedTabsIn: HTMLElement | null = null;
  let placedActions: HTMLButtonElement[] = [];
  const proxyFor = (button: HTMLButtonElement, kind: "tab" | "action"): HTMLButtonElement => {
    const proxies = kind === "tab" ? tabProxies : actionProxies;
    let copy = proxies.get(button);
    if (!copy) {
      const created = document.createElement("button");
      created.type = "button";
      created.className = kind === "tab" ? "lxp-drawer-nav-item" : "lxp-workspace-header-action";
      created.dataset.moduleHeaderProxy = kind;
      if (kind === "tab") created.setAttribute("role", "tab");
      created.addEventListener("click", () => {
        // Select the header tab immediately so its indicator moves on this
        // frame; the next sync confirms it, or reverts it if the module
        // refused the change.
        if (kind === "tab" && !created.disabled) for (const tab of placedTabs) {
          const active = String(tab === created);
          setAttr(tab, "aria-selected", active);
          setAttr(tab, "data-active", active);
        }
        button.click();
        if (kind === "tab") schedule();
      });
      proxies.set(button, created);
      copy = created;
    }
    updateProxy(copy, button, kind, markup, root.dataset.internalModule ?? "");
    return copy;
  };
  const sync = () => {
    if (disposed) return;
    if (!desktopTerminal?.matches) restoreTerminal();
    else if (!terminalRow) {
      // The mobile controller restores its row on the next animation frame.
      // Wait for that hand-off before recording the desktop home position.
      terminalRow = root.querySelector<HTMLElement>("[data-terminal-toolbar]:not(.lxp-terminal-tabs-controls)");
      if (terminalRow) {
        terminalHome = document.createComment("terminal-toolbar-home");
        terminalRow.before(terminalHome);
        terminalRow.setAttribute("data-terminal-header-toolbar", "");
        terminalSidebarTabs = null;
        tabsSlot.replaceChildren(terminalRow);
      }
    }
    const tabs = terminalRow
      ? [...root.querySelectorAll<HTMLButtonElement>("[data-terminal-sidebar-tab]")]
      : desktopTerminal ? [] : primaryTabs(root);
    const group = tabs[0]?.parentElement;
    const actions = [...root.querySelectorAll<HTMLButtonElement>(ACTION_SELECTOR)]
      .filter((button) => isModuleControl(button) && visibleInModule(button, root));
    const summaryRow = controlsSlot ? root.querySelector<HTMLElement>("[data-module-topbar-summary-row]") : null;
    const summary = summaryRow && visibleInModule(summaryRow, root)
      ? summaryRow.querySelector<HTMLElement>("[data-module-topbar-summary]") : null;
    if (summary && controlsSlot) {
      const copy = summary.cloneNode(true) as HTMLElement;
      copy.className = "lxp-module-header-summary";
      for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
      controlsSlot.replaceChildren(copy);
      ownsSummary = true;
    } else if (ownsSummary) controlsSlot?.replaceChildren();
    const wanted = new Set<HTMLElement>([...actions, ...(group ? [group] : []), ...(summary && summaryRow ? [summaryRow] : [])]);
    for (const source of root.querySelectorAll<HTMLElement>("[data-module-topbar-source]")) {
      if (!wanted.has(source)) source.removeAttribute("data-module-topbar-source");
    }
    for (const source of wanted) source.setAttribute("data-module-topbar-source", "");

    // The Users and Mail top rows contain only tabs and their action buttons.
    // Hide the now empty row as well, avoiding a blank divider in the body.
    const moduleId = root.dataset.internalModule;
    const row = group?.parentElement;
    const sourceRow = moduleId === "firewall" ? group?.closest<HTMLElement>("[data-firewall-tabs-row]")
      : (moduleId === "users" || moduleId === "mail" || (row?.children.length === 1 && row.firstElementChild === group)) ? row : null;
    for (const oldRow of root.querySelectorAll<HTMLElement>("[data-module-topbar-source-row]")) {
      if (oldRow !== sourceRow) oldRow.removeAttribute("data-module-topbar-source-row");
    }
    sourceRow?.setAttribute("data-module-topbar-source-row", "");

    const tabButtons = tabs.map((button) => proxyFor(button, "tab"));
    const tabsContainer = terminalRow ? terminalSidebarTabs ??= (() => {
      const list = document.createElement("div");
      list.className = "lxp-terminal-header-sidebar-tabs";
      list.setAttribute("role", "tablist");
      tabsSlot.append(list);
      return list;
    })() : tabsSlot;
    if (!terminalRow) terminalSidebarTabs = null;
    // Reused proxies keep their node, focus, rubber-segment state and the
    // indicator thumb; only a real change of the tab set touches the slot.
    if (tabsContainer !== placedTabsIn || !samePlacement(placedTabs, tabButtons)) {
      const focusedTab = tabButtons.includes(document.activeElement as HTMLButtonElement) ? document.activeElement as HTMLButtonElement : null;
      tabsContainer.replaceChildren(...tabButtons);
      focusedTab?.focus();
      placedTabsIn = tabsContainer;
    }
    placedTabs = tabButtons;
    const menu = !terminalRow && tabButtons.length > 0;
    setAttr(tabsSlot, "role", menu ? "tablist" : "presentation");
    setAttr(tabsSlot, "aria-orientation", menu ? "vertical" : null);
    tabsSlot.toggleAttribute("data-rubber-tabs", menu);
    tabsSlot.onkeydown = (event) => {
      if (event.defaultPrevented) return;
      const index = tabButtons.indexOf(document.activeElement as HTMLButtonElement);
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (index < 0 || (!step && event.key !== "Home" && event.key !== "End")) return;
      event.preventDefault();
      const next = tabButtons[event.key === "Home" ? 0 : event.key === "End" ? tabButtons.length - 1 : (index + step! + tabButtons.length) % tabButtons.length];
      next.focus();
      next.click();
    };
    const actionButtons = actions.map((button) => proxyFor(button, "action"));
    if (!samePlacement(placedActions, actionButtons)) actionsSlot.replaceChildren(...actionButtons);
    placedActions = actionButtons;
  };
  const schedule = () => {
    if (timer || disposed) return;
    timer = setTimeout(() => { timer = undefined; sync(); }, 60);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-selected", "aria-current", "disabled"] });
  desktopTerminal?.addEventListener("change", sync);
  sync();
  return () => {
    disposeTableLayout();
    disposed = true;
    clearTimeout(timer);
    observer.disconnect();
    desktopTerminal?.removeEventListener("change", sync);
    restoreTerminal();
    tabsSlot.replaceChildren();
    tabsSlot.removeAttribute("data-rubber-tabs");
    actionsSlot.replaceChildren();
    if (ownsSummary) controlsSlot?.replaceChildren();
    tabsSlot.onkeydown = null;
    for (const source of root.querySelectorAll<HTMLElement>("[data-module-topbar-source]")) source.removeAttribute("data-module-topbar-source");
    for (const row of root.querySelectorAll<HTMLElement>("[data-module-topbar-source-row]")) row.removeAttribute("data-module-topbar-source-row");
  };
}
