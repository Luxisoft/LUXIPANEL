// SPDX-License-Identifier: AGPL-3.0-only
import { expect, it } from "vitest";
import { buildRulesBadges, buildRulesFilters } from "@/config/tables/firewall-table-config";
import { BADGE } from "@/config/tables/badges";
import { opensSsh, ruleRow } from "./rows";

const t = (_key: string, fallback: string) => fallback;
const row = (to: string, action = "ALLOW IN", from = "Anywhere", comment: string | null = null) => ruleRow({ number: 1, to, action, from, comment }, t);

it("splits what UFW prints into columns", () => {
  expect(row("80,443/tcp")).toMatchObject({ port: "80,443", protocol: "TCP", _protocol: "tcp", source: "Cualquiera", _port: 80 });
  expect(row("Anywhere", "DENY IN", "203.0.113.4")).toMatchObject({ action: "deny", port: "Todos", protocol: "Todos", source: "203.0.113.4" });
  expect(row("22/tcp (v6)", "LIMIT IN", "Anywhere (v6)")).toMatchObject({ action: "limit", port: "22", source: "Cualquiera (IPv6)" });
  expect(row("53/udp", "ALLOW OUT")).toMatchObject({ direction: "Salida", protocol: "UDP" });
  expect(row("Nginx Full")).toMatchObject({ port: "Nginx Full", protocol: "—", _protocol: "" });
  expect(row("Anywhere/tcp", "DENY IN", "203.0.113.4")).toMatchObject({ port: "Todos", protocol: "TCP" });
});

it("paints allow green, limit amber and what blocks red, with a filter for each", () => {
  const colors = Object.fromEntries(buildRulesBadges().map(({ value, className }) => [value, className]));
  expect(colors).toEqual({ allow: BADGE.okPill, limit: BADGE.warnPill, deny: BADGE.dangerPill, reject: BADGE.dangerPill });
  expect(colors[row("22/tcp").action]).toBe(BADGE.okPill);
  const [search, action, protocol] = buildRulesFilters();
  expect(action!.options!.map(({ value }) => value)).toEqual(Object.keys(colors));
  expect(protocol!.options!.map(({ value }) => value)).toEqual(["tcp", "udp", "any"]);
  const found = row("25/tcp", "ALLOW IN", "203.0.113.4", "SMTP") as Record<string, unknown>;
  for (const term of ["25", "203.0.113", "SMTP"]) expect(String(found[search!.accessorKey])).toContain(term);
});

it("recognizes the rules that keep SSH open", () => {
  const opens = (to: string, action = "ALLOW IN", comment = "") => opensSsh({ number: 1, to, action, comment });
  for (const to of ["22/tcp", "22/tcp (v6)", "OpenSSH", "20:25/tcp", "80,22/tcp", "Anywhere"]) expect(opens(to), to).toBe(true);
  expect(opens("2222/tcp", "LIMIT IN", "SSH")).toBe(true);
  for (const to of ["80/tcp", "2222/tcp", "Nginx Full"]) expect(opens(to), to).toBe(false);
  expect(opens("22/tcp", "DENY IN")).toBe(false);
});
