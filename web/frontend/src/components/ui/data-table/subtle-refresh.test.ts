import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import DataTable from "../DataTable";
import { reconcileRows } from "./helpers";
import { createTablePages } from "@/lib/table-pages";
import { DATATABLE_EVENTS as E } from "@/lib/datatable-events";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: ReturnType<typeof createRoot>;
afterEach(async () => { await act(async () => root?.unmount()); document.body.replaceChildren(); });

const send = (type: string, detail: object) => act(async () => { window.dispatchEvent(new CustomEvent(type, { detail: { tableId: "live", ...detail } })); });
const base = (count = 25) => Array.from({ length: count }, (_, i) => ({ id: `r${i}`, name: `Row ${i}`, uso: { __cell: "usagebar", percent: i, label: `${i}%`, barClass: "x" }, tags: ["a", String(i)] }));
const clone = (rows: any[]) => structuredClone(rows);
async function mount(extra: object = {}) {
  const host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  const render = () => act(async () => root.render(h(DataTable, {
    tableId: "live", data: [], columns: [{ id: "name", header: "Name", accessorKey: "name" }, { id: "uso", header: "Uso", accessorKey: "uso" }],
    rowActions: [{ id: "edit", label: "Edit" }], quickActions: [{ id: "bulk", label: "Bulk" }], renderCell: { name: (row: any) => h("b", null, row.name) }, ...extra,
  } as any)));
  await render();
  return { host, render, rows: () => [...host.querySelectorAll<HTMLTableRowElement>("tbody tr")], next: () => act(async () => ([...host.querySelectorAll("[data-table-page-buttons] button")].at(-1) as HTMLButtonElement).click()) };
}

it("reuses unchanged rows, including structured cells, and returns the same list when nothing changed", () => {
  const before = base(4);
  expect(reconcileRows(before, clone(before))).toBe(before);
  const next = clone(before); next[1].name = "Edited"; next.splice(2, 1); next.push({ ...clone(before)[0], id: "new" });
  const merged = reconcileRows(before, next);
  expect(merged[0]).toBe(before[0]); expect(merged[1]).toBe(next[1]); expect(merged[2]).toBe(before[3]); expect(merged[3]).toBe(next[3]);
});

it("keeps page, selection, focus, menu and DOM nodes while records are added, edited and removed", async () => {
  const table = await mount(); await send(E.SET_DATA, { data: base() }); await table.next();
  const [first, second, third] = table.rows(); expect(first.textContent).toContain("Row 10");
  await act(async () => (first.querySelector("input[type=checkbox]") as HTMLInputElement).click());
  second.focus();
  await act(async () => second.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 9, clientY: 9 })));
  const cell = first.querySelector("b");
  const data = clone(base()); data[11].name = "Edited"; data.splice(12, 1); data.push({ ...data[0], id: "added", name: "Added" });
  await send(E.SET_LOADING, { loading: true }); expect(table.rows()[0]).toBe(first);
  await send(E.SET_DATA, { data }); await table.render();
  const after = table.rows();
  expect(after[0]).toBe(first); expect(first.querySelector("b")).toBe(cell); expect(after[1]).toBe(second); expect(second.textContent).toContain("Edited");
  expect(third.isConnected).toBe(false); expect(document.activeElement).toBe(second);
  expect((first.querySelector("input[type=checkbox]") as HTMLInputElement).checked).toBe(true);
  expect(table.host.querySelector("[role=menu]")).not.toBeNull();
  data.splice(11, 1); await send(E.SET_DATA, { data: clone(data) });
  expect(table.host.querySelector("[role=menu]")).toBeNull();
});

it("shows the skeleton only for the first load or another source", async () => {
  const table = await mount(), skeleton = () => !!table.host.querySelector(".animate-pulse");
  expect(skeleton()).toBe(true); await send(E.SET_DATA, { data: [] }); expect(skeleton()).toBe(false);
  await send(E.SET_LOADING, { loading: true }); expect(skeleton()).toBe(false);
  await send(E.SET_DATA, { data: base(3) }); await send(E.SET_LOADING, { loading: true, reset: true }); expect(skeleton()).toBe(true);
  await send(E.SET_LOADING, { loading: false }); expect(table.host.textContent).not.toContain("Row 0");
});

it("drops the selection of rows without identity when their record changes", async () => {
  const table = await mount(); await send(E.SET_DATA, { data: [{ name: "same", v: 1 }, { name: "same", v: 2 }] });
  await act(async () => (table.rows()[0].querySelector("input[type=checkbox]") as HTMLInputElement).click());
  await send(E.SET_DATA, { data: [{ name: "same", v: 2 }] });
  expect((table.rows()[0].querySelector("input[type=checkbox]") as HTMLInputElement).checked).toBe(false);
});

it("survives a background reload through the shared reader", async () => {
  const table = await mount(); let rows = base(40); const seen = vi.fn(); window.addEventListener(E.SET_LOADING, seen);
  const fetch = async (params: Record<string, string>) => { const q = JSON.parse(params.tableWindow!); return { ok: true, data: clone(rows).slice(q.offset, q.offset + q.limit), meta: { tableWindow: { total: rows.length, hasMore: q.offset + q.limit < rows.length } } }; };
  const reload = async () => { const res = await pages.read<any>(fetch); window.dispatchEvent(new CustomEvent(E.SET_DATA, { detail: { tableId: "live", data: res.data } })); };
  const pages = createTablePages({ tableId: "live", events: window, scope: () => "local", reload });
  await act(reload); await table.next(); await act(async () => { await new Promise(done => setTimeout(done, 20)); });
  const first = table.rows()[0]; expect(first.textContent).toContain("Row 10");
  rows = clone(rows); rows[10].name = "Edited"; await act(reload);
  expect(table.rows()[0]).toBe(first); expect(first.textContent).toContain("Edited");
  expect(seen.mock.calls.slice(-2).every(([event]) => !event.detail.loading)).toBe(true);
  window.removeEventListener(E.SET_LOADING, seen);
});
