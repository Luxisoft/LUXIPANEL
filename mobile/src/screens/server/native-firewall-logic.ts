// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../i18n/native-text";

export type FirewallRule = { number: number; to?: string; from?: string; action?: string; comment?: string };
export type Jail = { name: string; currentlyBanned?: number; totalBanned?: number; totalFailed?: number; bannedIPs?: string[] };

const V6 = /\s*\(v6\)/i;
const clean = (value: unknown) => String(value ?? "").trim();
export const isAnywhere = (value: string) => !value || /^(anywhere|any)$/i.test(value);
/** First word of "ALLOW IN", in lower case. */
export const ruleAction = (rule: FirewallRule) => clean(rule.action).toLowerCase().split(/\s+/)[0] || "allow";

export type RuleRow = {
  key: string; rule: FirewallRule; number: number; action: string; port: string; portOrder: number; protocol: "tcp" | "udp" | "any" | "";
  /** Address without "Anywhere", empty when it is any address. */
  source: string; ipv6: boolean; direction: "in" | "out" | "forward"; comment: string; search: string;
};

/** Splits what `ufw status numbered` prints in a single cell, the same way as the web table. */
export function ruleRow(rule: FirewallRule): RuleRow {
  const to = clean(rule.to), from = clean(rule.from), comment = clean(rule.comment), action = clean(rule.action);
  const target = to.replace(V6, "");
  const proto = target.match(/\/(tcp|udp)\b/i)?.[1]?.toLowerCase() as "tcp" | "udp" | undefined;
  const port = target.replace(/\/(tcp|udp)\b/i, "").trim();
  const source = from.replace(V6, "").replace(/\s*\((?:out|log[^)]*)\)/gi, "").trim();
  const numeric = /^[\d:,]+$/.test(port), any = isAnywhere(port);
  return {
    key: JSON.stringify([to, from, action, comment]), rule, number: rule.number, action: ruleAction(rule),
    port: any ? "" : port, portOrder: any ? -1 : numeric ? parseInt(port, 10) : 65536,
    protocol: proto ?? (numeric || any ? "any" : ""), source: isAnywhere(source) ? "" : source, ipv6: V6.test(to) || V6.test(from),
    direction: /\bOUT\b/i.test(action) ? "out" : /\bFWD\b/i.test(action) ? "forward" : "in", comment, search: [to, from, comment].join(" ").toLowerCase(),
  };
}

/** True when deleting the rule could cut the SSH connection. */
export function opensSsh(rule: FirewallRule): boolean {
  if (!["allow", "limit"].includes(ruleAction(rule))) return false;
  if (/ssh/i.test(`${clean(rule.to)} ${clean(rule.comment)}`)) return true;
  const port = clean(rule.to).replace(V6, "").replace(/\s+on\s+\S+$/i, "").replace(/\/(tcp|udp)\b.*/i, "").trim().split(/\s+/).pop() ?? "";
  if (/^\d+(\.\d+){3}/.test(port)) return true;
  if (isAnywhere(port)) return !/\bOUT\b/i.test(clean(rule.action));
  return port.split(",").some(part => { const [first, last = first] = part.split(":").map(Number); return first <= 22 && last >= 22; });
}

export type BanRow = { key: string; ip: string; jail: string };
export const banRows = (jails: Jail[]): BanRow[] => jails.flatMap(jail => (jail.bannedIPs ?? []).map(ip => ({ key: `${jail.name}/${ip}`, ip, jail: jail.name })));
export const bannedNow = (jail: Jail) => jail.currentlyBanned ?? jail.bannedIPs?.length ?? 0;

/** The live rule must still have this content: its number moves when another one is deleted. */
export function firewallRuleDeletePath(rule: FirewallRule): string {
  if (!Number.isInteger(rule.number) || rule.number < 1) throw new Error(nativeText("Invalid firewall rule number"));
  if (!clean(rule.to) || !clean(rule.action)) throw new Error(nativeText("Firewall rule content is incomplete"));
  const signature = new URLSearchParams();
  for (const key of ["to", "from", "action", "comment"] as const) signature.set(key, rule[key] ?? "");
  return `/api/firewall/rules/${rule.number}?${signature}`;
}

export type RuleDraft = { action: string; proto: string; port: string; from: string; comment: string };
/** Error of the draft, or the body of the request. */
export function ruleRequest(draft: RuleDraft): { error: string } | { body: { action: string; proto: string; port: string; from: string; comment?: string } } {
  const port = draft.port.trim(), from = draft.from.trim() || "any", comment = draft.comment.trim();
  if (!port && isAnywhere(from)) return { error: nativeText("Indica un puerto o una IP de origen.") };
  if (port.includes(":") && !port.includes("/") && draft.proto === "any") return { error: nativeText("Para un rango de puertos elige TCP o UDP.") };
  return { body: { action: draft.action, proto: port ? draft.proto : "any", port, from, ...(comment ? { comment } : {}) } };
}
