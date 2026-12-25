// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { expect, it, vi } from "vitest";
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string, params?: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, key) => String(params?.[key])) }));
import { hasFile, isPicking, lastSuccess, localCopies, missingDatabases, sourcesBody, sourcesDraft, whenDraft, whenExpression, type Backup, type DbGroup } from "./backups/backup-logic";
import { canProxy, purgeList, recordBody, recordDraft, zoneOf } from "./cloudflare/cloudflare-logic";
import { cellValue, exportTables, formatBytes, recordValues, whereOf } from "./databases/database-logic";
import { opensSsh, ruleRequest, ruleRow } from "./native-firewall-logic";
import { renewalActionable, siteDraft, siteForm } from "./nginx/nginx-types";

const groups: DbGroup[] = [{ type: "mysql", label: "MariaDB", installed: true, running: true, databases: ["shop"] }, { type: "postgresql", label: "PostgreSQL", installed: true, running: false, databases: [] }];
it("never sends an empty database choice, which the server reads as every database", () => {
  const draft = { ...sourcesDraft(), pick: true };
  expect(() => sourcesBody(draft, groups)).toThrow("Marca al menos una base de datos.");
  expect(() => sourcesBody({ ...draft, selected: [{ engine: "mysql", name: "gone" }] }, groups)).toThrow("ya no está disponible");
  expect(sourcesBody({ ...draft, selected: [{ engine: "mysql", name: "shop" }] }, groups)).toMatchObject({ includeDatabases: true, databaseSelections: [{ engine: "mysql", name: "shop" }] });
  // Not the databases at all, or all of them on purpose.
  expect(sourcesBody({ ...draft, databases: false }, groups)).toMatchObject({ includeDatabases: false, databaseSelections: [] });
  expect(sourcesBody(sourcesDraft(), groups)).toEqual({ fullServer: false, includeDatabases: true, databaseSelections: [], includeMail: false, includePanelConfig: true, includePaths: [] });
  expect(sourcesBody({ ...draft, full: true }, groups)).toEqual({ fullServer: true });
});
it("keeps a chosen database whose engine is stopped", () => {
  const draft = sourcesDraft({ includeDatabases: true, databaseSelections: [{ engine: "postgresql", name: "crm" }] });
  expect(isPicking(draft)).toBe(true);
  expect(missingDatabases(draft, groups)).toEqual([]);
});
it("turns schedules into guided fields and leaves the others as a custom expression", () => {
  expect(whenExpression(whenDraft())).toBe("0 3 * * *");
  expect(whenDraft("30 4 * * 1")).toMatchObject({ guided: { frequency: "weekly", weekday: "1" }, custom: "" });
  for (const cron of ["*/5 2 * * *", "0 3 31 * *"]) { expect(whenDraft(cron).custom).toBe(cron); expect(whenExpression(whenDraft(cron))).toBe(cron); }
});
it("counts only finished local copies and dates the last one by its end", () => {
  const backup = (patch: Partial<Backup>): Backup => ({ id: 1, label: "x", provider: "local", status: "completed", destination: "/b", ...patch });
  const items = [backup({ completedAt: "2026-12-02T01:00:00Z", startedAt: "2026-12-01T00:00:00Z" }), backup({ status: "failed", startedAt: "2026-12-09T00:00:00Z" }), backup({ provider: "r2" })];
  expect(lastSuccess({ items, meta: {} })).toBe("2026-12-02T01:00:00Z");
  expect(localCopies({ items, meta: {} })).toBe(1);
  expect(localCopies({ items, meta: { localCount: 9 } })).toBe(9);
  expect(items.map(hasFile)).toEqual([true, false, false]);
});
it("identifies a row by its original key and tells NULL from an empty text", () => {
  expect(whereOf(["7", "NULL", ""], ["id", "name", "note"], ["id"])).toEqual({ id: "7" });
  expect(["NULL", "", undefined].map(cellValue)).toEqual([null, "", null]);
  const columns = [{ name: "id", dataType: "int", nullable: false }, { name: "note", dataType: "text", nullable: true, default: null }, { name: "state", dataType: "text", nullable: false, default: "new" }];
  expect(recordValues(columns, ["id", "note", "state"], ["7", "NULL", "old"])).toEqual({ id: "7", note: null, state: "old" });
  // A new record leaves out what the database fills in.
  expect(recordValues(columns, [])).toEqual({ note: null });
  expect(exportTables(["a", "b"], ["a", "b"])).toEqual([]);
  expect(exportTables(["a", "b"], ["b"])).toEqual(["b"]);
  expect([formatBytes(null), formatBytes(0), formatBytes(1536), formatBytes(20 * 1024 ** 2)]).toEqual(["—", "0 B", "1.5 KB", "20 MB"]);
});
it("splits what UFW prints and warns only about rules that open SSH", () => {
  expect(ruleRow({ number: 3, to: "443/tcp (v6)", from: "Anywhere (v6)", action: "ALLOW IN", comment: "web" })).toMatchObject({ port: "443", protocol: "tcp", ipv6: true, direction: "in", action: "allow" });
  expect(ruleRow({ number: 4, to: "Anywhere", from: "10.0.0.8", action: "DENY OUT" })).toMatchObject({ port: "", source: "10.0.0.8", direction: "out", action: "deny" });
  expect([{ to: "22/tcp", action: "ALLOW IN" }, { to: "20:25/tcp", action: "ALLOW IN" }, { to: "OpenSSH", action: "LIMIT IN" }, { to: "443/tcp", action: "ALLOW IN" }, { to: "22/tcp", action: "DENY IN" }].map((rule, i) => opensSsh({ number: i + 1, ...rule }))).toEqual([true, true, true, false, false]);
});
it("accepts a rule without port only with a source, and asks the protocol of a range", () => {
  const draft = { action: "deny", proto: "tcp", port: "", from: "", comment: "" };
  expect(ruleRequest(draft)).toEqual({ error: "Indica un puerto o una IP de origen." });
  expect(ruleRequest({ ...draft, from: "1.2.3.4" })).toEqual({ body: { action: "deny", proto: "any", port: "", from: "1.2.3.4" } });
  expect(ruleRequest({ ...draft, port: "8000:8100", proto: "any" })).toHaveProperty("error");
  expect(ruleRequest({ ...draft, port: "8000:8100" })).toHaveProperty("body.proto", "tcp");
});
it("writes Cloudflare records with only the fields of their type", () => {
  expect(recordBody({ ...recordDraft({ type: "TXT" }), name: "a", content: "b", proxied: true })).toEqual({ type: "TXT", name: "a", content: "b", ttl: 1 });
  expect(recordBody({ ...recordDraft({ type: "MX" }), name: "a", content: "b" })).toHaveProperty("priority", 10);
  expect(() => recordBody({ ...recordDraft({ type: "MX" }), name: "a", content: "b", priority: "" })).toThrow();
  expect(["A", "CNAME", "MX"].map(canProxy)).toEqual([true, true, false]);
  expect(zoneOf([{ id: "1", name: "luxi.test" }, { id: "2", name: "shop.luxi.test" }], "www.shop.luxi.test")?.id).toBe("2");
  expect(zoneOf([{ id: "1", name: "luxi.test" }], "notluxi.test")).toBeUndefined();
  expect(purgeList("https://a\n\n https://b ")).toEqual(["https://a", "https://b"]);
});
it("keeps an Nginx site unchanged when its form is only opened", () => {
  const form = { kind: "proxy" as const, domain: "a.test", aliases: ["www.a.test"], proxyPass: "http://127.0.0.1:3000", websocket: true, forceHttps: true, extraDirectives: "client_max_body_size 20m;" };
  expect(siteForm(siteDraft(form))).toMatchObject(form);
  expect(renewalActionable({ name: "a", ssl: true }, { state: "attention", reason: "scheduler_missing" })).toBe(true);
  expect(renewalActionable({ name: "a", ssl: true }, { state: "external" })).toBe(false);
});
