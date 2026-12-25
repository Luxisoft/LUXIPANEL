// SPDX-License-Identifier: AGPL-3.0-only
/** Turns what UFW and Fail2ban report into table rows. */
export interface UfwRule { number: number; to?: string; from?: string; action?: string; comment?: string | null }
export interface Jail { name: string; currentlyBanned?: number; totalBanned?: number; totalFailed?: number; bannedIPs?: string[] }
type Translate = (key: string, fallback: string) => string;

const V6 = /\s*\(v6\)/i;
const clean = (value: unknown) => String(value ?? "").trim();
const isAnywhere = (value: string) => !value || /^(anywhere|any)$/i.test(value);

/** `ALLOW IN` → allow. UFW appends the direction to the action. */
export const ruleAction = (rule: UfwRule) => clean(rule.action).toLowerCase().split(/\s+/)[0] || "allow";

/** UFW renumbers after each deletion, so the content is what identifies a rule. */
export function ruleRow(rule: UfwRule, t: Translate) {
  const to = clean(rule.to), from = clean(rule.from), comment = clean(rule.comment), action = clean(rule.action);
  const ipv6 = V6.test(to) || V6.test(from);
  const target = to.replace(V6, "");
  const proto = target.match(/\/(tcp|udp)\b/i)?.[1]?.toLowerCase();
  const port = target.replace(/\/(tcp|udp)\b/i, "").trim();
  // `(out)` and `(log)` are UFW's own remarks, not part of the address.
  const source = from.replace(V6, "").replace(/\s*\((?:out|log[^)]*)\)/gi, "").trim();
  const numeric = /^[\d:,]+$/.test(port);
  // An application profile (`Nginx Full`) carries its own protocol, unknown here.
  const protocol = proto ?? (numeric || isAnywhere(port) ? "any" : "");
  const direction = /\bOUT\b/i.test(action) ? t("table.out", "Salida") : /\bFWD\b/i.test(action) ? t("table.forward", "Reenvío") : t("table.in", "Entrada");
  const sourceText = isAnywhere(source) ? t("ruleDialog.optionAny", "Cualquiera") : source;
  return {
    _rowKey: JSON.stringify([to, from, action, comment]),
    _rule: rule,
    _port: isAnywhere(port) ? -1 : numeric ? parseInt(port, 10) : 65536,
    _protocol: protocol,
    _search: [to, from, sourceText, comment].join(" "),
    number: Number(rule.number),
    action: ruleAction(rule),
    port: isAnywhere(port) ? t("table.all", "Todos") : port,
    protocol: protocol === "any" ? t("table.all", "Todos") : protocol.toUpperCase() || "—",
    source: ipv6 ? `${sourceText} (IPv6)` : sourceText,
    direction,
    comment: comment || "—",
  };
}

/** Deleting this rule could cut the administrator off. */
export function opensSsh(rule: UfwRule): boolean {
  if (!["allow", "limit"].includes(ruleAction(rule))) return false;
  if (/ssh/i.test(`${clean(rule.to)} ${clean(rule.comment)}`)) return true;
  // `10.0.0.1 22/tcp on eth0` → `22`; an address alone means all its ports.
  const port = clean(rule.to).replace(V6, "").replace(/\s+on\s+\S+$/i, "").replace(/\/(tcp|udp)\b.*/i, "").trim().split(/\s+/).pop()!;
  if (/^\d+(\.\d+){3}/.test(port)) return true;
  if (isAnywhere(port)) return !/\bOUT\b/i.test(clean(rule.action));
  return port.split(",").some((part) => {
    const [first, last = first] = part.split(":").map(Number);
    return first! <= 22 && last! >= 22;
  });
}

export const banRows = (jails: Jail[]) => jails.flatMap((jail) =>
  (jail.bannedIPs ?? []).map((ip) => ({ _rowKey: `${jail.name}/${ip}`, ip, jail: jail.name })));

export const jailRows = (jails: Jail[]) => jails.map((jail) => ({
  name: jail.name,
  bannedNow: jail.currentlyBanned ?? jail.bannedIPs?.length ?? 0,
  bannedTotal: jail.totalBanned ?? 0,
  failed: jail.totalFailed ?? 0,
}));
