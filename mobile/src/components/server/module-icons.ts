import type { TiName } from "../../features/app/Ti";

/** Mirrors `web/frontend/src/components/workspace/module-icons.ts`; keys are the app's module ids. */
const MODULE_ICONS: Record<string, TiName> = {
  backups: "archive", chat: "messages", cloudflare: "brand-cloudflare", "codebase-graph": "binary-tree",
  cron: "clock", databases: "database", dns: "server", expo: "device-mobile", files: "folder", firewall: "shield-lock",
  hosting: "building", mail: "mail", "module-dev": "packages", modules: "puzzle", monitor: "activity",
  obsidian: "notebook", preferences: "user-circle", "project-map": "sitemap", "repository-store": "brand-github",
  "server-alerts": "bell-ringing", settings: "settings", terminal: "terminal-2", users: "users", webhooks: "webhook",
};

/** By the tab's own key; `module:tab` wins when two modules share a name. */
const TAB_ICONS: Record<string, TiName> = {
  access: "lock-access", account: "user-circle", all: "layout-grid", alerts: "bell", audit: "shield-search",
  builds: "hammer", cache: "refresh", cloned: "git-fork", config: "settings", console: "terminal",
  credentials: "key", discovered: "radar", dns: "world", emails: "mail", environment: "variable",
  fail2ban: "ban", general: "settings", "global-filters": "filter", graph: "topology-star-3", symbols: "code",
  agents: "robot", history: "history", installed: "check", jobs: "clock-play", keys: "key", layout: "palette",
  logs: "file-text", luxipanel: "server-2", modules: "puzzle", overview: "layout-dashboard", prefs: "adjustments",
  processes: "cpu", profile: "user", projects: "folders", receive: "download", roles: "shield", rows: "table",
  rules: "list-check", saved: "bookmark", scheduled: "calendar-time", schedules: "calendar-time",
  security: "shield-lock", send: "send", servers: "server-2", services: "stack-2", sites: "world-www",
  "spam-filters": "mail-off", store: "brand-appstore", structure: "columns", system: "cpu",
  "track-delivery": "truck-delivery", updates: "refresh", users: "users", webhooks: "webhook",
  "firewall:rules": "wall", "dns:proxy": "arrows-shuffle", "my-modules": "packages", "project-map": "sitemap",
};

export const moduleIcon = (moduleId?: string): TiName => MODULE_ICONS[moduleId ?? ""] ?? "layout-grid";
export const tabIcon = (moduleId: string | undefined, key: string): TiName => TAB_ICONS[`${moduleId}:${key}`] ?? TAB_ICONS[key] ?? "point";
