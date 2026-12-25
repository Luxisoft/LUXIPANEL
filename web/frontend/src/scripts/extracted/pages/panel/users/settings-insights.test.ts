import { describe, expect, it } from "vitest";
import { accessPageOf, csvCell, summarizeVisibleUsers } from "./settings-insights";

describe("Users settings insights", () => {
  it("restricts access rows and counts to users visible to the caller", () => {
    const summary = summarizeVisibleUsers(
      [{ username: "tenant", enabled: true }, { username: "locked", enabled: false }],
      {
        tenant: { online: true, connections: 2, lastLogin: "2026-09-26T12:00:00Z" },
        locked: { online: false, connections: 0, lastLogin: null },
        outsider: { online: true, connections: 4, lastLogin: "2026-09-26T13:00:00Z" },
      },
    );
    expect(summary).toMatchObject({ users: 2, locked: 1, connections: 2 });
    expect(summary.recent.map((row) => row.username)).toEqual(["tenant"]);
  });

  it("quotes CSV cells and prevents formula execution", () => {
    expect(csvCell('=IMPORTXML("url")')).toBe('"\'=IMPORTXML(""url"")"');
    expect(csvCell("  +SUM(1,2)")).toBe('"\'  +SUM(1,2)"');
  });

  it("reaches every access ten at a time", () => {
    const rows = Array.from({ length: 32 }, (_, i) => ({ username: `u${i}`, online: false, connections: 0, lastLogin: null }));
    expect([0, 1, 2, 3].map((page) => accessPageOf(rows, page).rows.length)).toEqual([10, 10, 10, 2]);
    expect(accessPageOf(rows, 9)).toMatchObject({ page: 3, pageCount: 4 });
    expect(accessPageOf([], 2)).toMatchObject({ page: 0, pageCount: 1, rows: [] });
  });
});
