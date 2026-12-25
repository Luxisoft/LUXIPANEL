// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type {
  DataTableColumnConfig,
  DataTableFilterConfig,
  DataTableQuickActionConfig,
  DataTableRowActionConfig,
  DataTableValueBadgeConfig,
} from "@/components/ui/DataTable";
import { BADGE } from "./badges";
import { deleteAction } from "./table-actions";
import { pick, type TableMessages } from "./table-i18n";

export const FW_RULES_TABLE_ID = "firewall-rules-table";
export const FW_BANS_TABLE_ID = "firewall-bans-table";
export const FW_JAILS_TABLE_ID = "firewall-jails-table";

/** Subtrees of the `firewall` namespace these builders read. */
export type FirewallTableMessages = TableMessages<
  "table" | "ruleDialog" | "banDialog" | "settingsUi" | "ufwRules" | "actions" | "aiAssistant" | "fail2ban"
>;

export function buildRulesColumns(t?: FirewallTableMessages): DataTableColumnConfig[] {
  const c = t?.table, d = t?.ruleDialog;
  return [
    { id: "number", header: pick(c, "number", "Nº"), accessorKey: "number", sortable: true, hideable: true },
    { id: "action", header: pick(d, "labelAction", "Acción"), accessorKey: "action", sortable: true, hideable: false },
    { id: "port", header: pick(d, "labelPort", "Puerto"), accessorKey: "port", sortAccessor: "_port", sortable: true, hideable: false },
    { id: "protocol", header: pick(d, "labelProtocol", "Protocolo"), accessorKey: "protocol", sortable: true, hideable: true },
    { id: "source", header: pick(c, "source", "Origen"), accessorKey: "source", sortable: true, hideable: true },
    { id: "direction", header: pick(c, "direction", "Dirección"), accessorKey: "direction", sortable: true, hideable: true },
    { id: "comment", header: pick(c, "comment", "Comentario"), accessorKey: "comment", sortable: true, hideable: true },
  ];
}

const actionLabels = (t?: FirewallTableMessages) => ({
  allow: pick(t?.ruleDialog, "optionAllow", "Permitir"),
  limit: pick(t?.settingsUi, "limit", "Limitar"),
  deny: pick(t?.ruleDialog, "optionDeny", "Denegar"),
  reject: pick(t?.ruleDialog, "optionReject", "Rechazar"),
});

export function buildRulesFilters(t?: FirewallTableMessages): DataTableFilterConfig[] {
  return [
    { id: "searchFirewallRule", label: pick(t?.ufwRules, "searchPlaceholder", "Buscar puerto, IP o comentario…"), accessorKey: "_search", type: "text" },
    { id: "filterFirewallAction", label: pick(t?.ruleDialog, "labelAction", "Acción"), accessorKey: "action", type: "select",
      options: Object.entries(actionLabels(t)).map(([value, label]) => ({ value, label })) },
    { id: "filterFirewallProtocol", label: pick(t?.ruleDialog, "labelProtocol", "Protocolo"), accessorKey: "_protocol", type: "select",
      options: [{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }, { value: "any", label: pick(t?.table, "all", "Todos") }] },
  ];
}

export function buildRulesBadges(t?: FirewallTableMessages): DataTableValueBadgeConfig[] {
  const label = actionLabels(t);
  return [
    { value: "allow", label: label.allow, className: BADGE.okPill },
    { value: "limit", label: label.limit, className: BADGE.warnPill },
    { value: "deny", label: label.deny, className: BADGE.dangerPill },
    { value: "reject", label: label.reject, className: BADGE.dangerPill },
  ];
}

export function buildRulesRowActions(t?: FirewallTableMessages, deleteLabel = "Eliminar"): DataTableRowActionConfig[] {
  return [
    { id: "analyze", label: pick(t?.aiAssistant, "analyzeRule", "Analizar con IA"), icon: "ti-sparkles" },
    deleteAction(deleteLabel),
  ];
}

export function buildBansColumns(t?: FirewallTableMessages): DataTableColumnConfig[] {
  const d = t?.banDialog;
  return [
    { id: "ip", header: pick(d, "labelIp", "Dirección IP"), accessorKey: "ip", sortable: true, hideable: false },
    { id: "jail", header: pick(d, "labelJail", "Jaula"), accessorKey: "jail", sortable: true, hideable: true },
  ];
}
export function buildBansFilters(t?: FirewallTableMessages): DataTableFilterConfig[] {
  return [{ id: "searchBannedIp", label: pick(t?.table, "searchIp", "Buscar IP…"), accessorKey: "ip", type: "text" }];
}
/** Same action for one row and for a selection. */
export function buildUnbanAction(t?: FirewallTableMessages): DataTableRowActionConfig & DataTableQuickActionConfig {
  return { id: "unban", label: pick(t?.actions, "unban", "Desbloquear"), icon: "ti-lock-open" };
}

export function buildJailsColumns(t?: FirewallTableMessages): DataTableColumnConfig[] {
  const c = t?.table;
  return [
    { id: "name", header: pick(t?.banDialog, "labelJail", "Jaula"), accessorKey: "name", sortable: true, hideable: false },
    { id: "bannedNow", header: pick(c, "bannedNow", "Bloqueadas ahora"), accessorKey: "bannedNow", sortable: true, hideable: true },
    { id: "bannedTotal", header: pick(c, "bannedTotal", "Total bloqueadas"), accessorKey: "bannedTotal", sortable: true, hideable: true },
    { id: "failed", header: pick(c, "failed", "Intentos fallidos"), accessorKey: "failed", sortable: true, hideable: true },
  ];
}
export function buildJailsFilters(t?: FirewallTableMessages): DataTableFilterConfig[] {
  return [{ id: "searchJail", label: pick(t?.table, "searchJail", "Buscar jaula…"), accessorKey: "name", type: "text" }];
}
export function buildJailsRowActions(t?: FirewallTableMessages): DataTableRowActionConfig[] {
  return [{ id: "ban", label: pick(t?.fail2ban, "btnBanIp", "Bloquear IP"), icon: "ti-lock" }];
}
