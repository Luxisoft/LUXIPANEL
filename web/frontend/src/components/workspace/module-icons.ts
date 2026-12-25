// SPDX-License-Identifier: AGPL-3.0-only
/** Tabler icons for the drawer title and for the tabs that do not bring one. */
const MODULE_ICONS: Record<string, string> = {
  backups: "archive", chat: "messages", cloudflare: "brand-cloudflare", "codebase-graph": "binary-tree",
  cron: "clock", databases: "database", expo: "brand-expo", files: "folder", firewall: "shield-lock",
  hosting: "building", mail: "mail", "mail/[id]/inbox": "inbox", "mail/compose": "pencil",
  "module-dev": "packages", "module-dev/logs": "report-analytics", modules: "puzzle", monitor: "activity",
  nginx: "server", obsidian: "notebook", preferences: "user-circle", "project-map": "sitemap",
  "repository-store": "brand-github", "repository-store/[owner]/[repo]": "brand-github",
  "server-alerts": "bell-ringing", settings: "settings", terminal: "terminal-2", users: "users",
  webhooks: "webhook", "docs/hosting-api": "book",
};

/** Keyed by the tab's own id; `module:tab` wins when two modules share a name. */
const TAB_ICONS: Record<string, string> = {
  access: "lock-access", account: "user-circle", all: "layout-grid", alerts: "bell", audit: "shield-search",
  builds: "hammer", cache: "refresh", cloned: "git-fork", config: "settings", console: "terminal",
  credentials: "key", discovered: "radar", dns: "world", emails: "mail", environment: "variable",
  fail2ban: "ban", general: "settings", "global-filters": "filter", "cg-show-original": "topology-star-3", "cg-show-explorer": "code", agents: "robot", history: "history", installed: "check",
  jobs: "clock-play", keys: "key", layout: "palette", logs: "file-text", luxipanel: "server-2", modules: "puzzle",
  overview: "layout-dashboard", prefs: "adjustments", processes: "cpu", projects: "folders", receive: "download",
  roles: "shield", rows: "table", rules: "list-check", saved: "bookmark", scheduled: "calendar-time",
  schedules: "calendar-time", security: "shield-lock", send: "send", servers: "server-2", services: "stack-2",
  sites: "world-www", "spam-filters": "mail-off", store: "brand-appstore", structure: "columns", system: "cpu",
  "track-delivery": "truck-delivery", update: "refresh", updates: "refresh", users: "users", webhooks: "webhook",
  "cron:history": "history", "firewall:rules": "wall",
};

export const moduleIcon = (key: string | null | undefined): string => MODULE_ICONS[key?.split(":")[0] ?? ""] ?? "layout-grid";

/** A tab is named by its data attribute or by its id without the prefix. */
export function tabIcon(module: string, tab: HTMLElement): string {
  const names = [tab.dataset.tab, tab.dataset.mailMainTab, tab.dataset.firewallTab, tab.dataset.moduleTab, tab.id]
    .filter((name): name is string => !!name)
    .map(name => name.replace(/^(?:module-section|fw-tab|(?:cron|monitor)-tab|tab)-/, ""));
  for (const name of names) {
    const icon = TAB_ICONS[`${module}:${name}`] ?? TAB_ICONS[name];
    if (icon) return icon;
  }
  return "point";
}
