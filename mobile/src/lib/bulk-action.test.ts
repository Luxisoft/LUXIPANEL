import { expect, it, vi } from "vitest";
import { reuseRows, runBulk } from "./bulk-action";

const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];

it("runs one request at a time and returns only what failed", async () => {
  let active = 0, peak = 0;
  const result = await runBulk(rows, async (row) => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
    if (row.id === 3) throw new Error("offline");
    return row.id === 2 ? { ok: false, error: "denied" } : { ok: true };
  }, () => true);
  expect(peak).toBe(1);
  expect(result).toEqual({ done: 1, failed: [rows[1], rows[2]], error: "denied" });
});

it("stops writing when the table goes away", async () => {
  let alive = true;
  const request = vi.fn(async () => { alive = false; return { ok: true }; });
  expect(await runBulk(rows, request, () => alive)).toBeNull();
  expect(request).toHaveBeenCalledOnce();
});

it("keeps the identity of the rows a refresh did not change", () => {
  const before = [{ id: 1, tags: ["a"] }, { id: 2, tags: [] as string[] }];
  const key = (row: { id: number }) => String(row.id);
  expect(reuseRows(before, structuredClone(before), key)).toBe(before);
  const after = reuseRows(before, [{ id: 2, tags: ["b"] }, { id: 1, tags: ["a"] }], key);
  expect(after[1]).toBe(before[0]);
  expect(after[0]).toEqual({ id: 2, tags: ["b"] });
});
