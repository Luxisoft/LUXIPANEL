import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import DataTable from "../DataTable";
import { DATATABLE_EVENTS } from "@/lib/datatable-events";
import components from "@/i18n/es/components";
import { rowsToCells, toClipboardText, toCsv } from "./export-rows";
import { claimTableMenu } from "@/components/workspace/table-menu";

let root: Root, host: HTMLElement;
beforeAll(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const columns = [{ id: "name", header: "Nombre larguísimo de la columna principal", accessorKey: "name" }];
const data = [{ id: 1, name: "a" }, { id: 2, name: "b" }];
const render = (props = {}) => act(async () => root.render(h(DataTable, { tableId: "t", columns, data, ...props })));
const items = () => [...document.querySelectorAll<HTMLButtonElement>("[role=menuitem]")];
const open = () => act(async () => host.querySelector<HTMLButtonElement>("[data-table-actions-trigger]")!.click());

it("every table has checkboxes and an actions menu, disabled without a selection", async () => {
  await render();
  expect(host.querySelectorAll("input[type=checkbox]")).toHaveLength(3);
  await open();
  expect(items().map((item) => [item.textContent, item.disabled])).toEqual([["Copiar filas", true], ["Exportar CSV", true], ["Configurar tabla", false]]);
});

it("runs a translated shared action on the selection and keeps only the failed rows", async () => {
  await render({ quickActions: [{ id: "delete", variant: "danger" }] });
  const seen = vi.fn();
  window.addEventListener(DATATABLE_EVENTS.QUICK_ACTION, seen, { once: true });
  await act(async () => host.querySelector<HTMLInputElement>("thead input")!.click());
  await open();
  expect(document.querySelector(".lxp-table-menu-heading")?.textContent).toBe("Con la selección (2)");
  await act(async () => items()[0]!.click());
  const detail = seen.mock.calls[0]![0].detail;
  expect(detail).toMatchObject({ tableId: "t", actionId: "delete", label: "Eliminar", danger: true, rows: data });
  await act(async () => detail.keepSelected([detail.rows[1]]));
  expect([...host.querySelectorAll<HTMLInputElement>("tbody input")].map((box) => box.checked)).toEqual([false, true]);
});

it("headers carry their full name", async () => {
  await render();
  const label = host.querySelector<HTMLElement>(".lxp-th-label")!;
  expect(label.title).toBe(columns[0]!.header);
});

it("exports what the table shows and neutralizes formulas", () => {
  const cells = rowsToCells([{ name: '=1+1, "x"', on: true, bar: { __cell: "usagebar", label: "5 MB" }, secret: "s" }, { name: "-5", on: false, bar: null }],
    [{ id: "name", header: "Nombre", accessorKey: "name" }, { id: "on", header: "On", accessorKey: "on" }, { id: "bar", header: "Uso", accessorKey: "bar" }], new Map(), components.dataTable);
  expect(toCsv(cells)).toBe('\uFEFFNombre,On,Uso\r\n"\'=1+1, ""x""",Sí,5 MB\r\n-5,No,');
  for (const sign of ["+a", "-a", "@a"]) expect(toCsv([[sign]])).toBe(`\uFEFF'${sign}`);
  expect(toClipboardText([["a\tb", "c\nd"]])).toBe("a b\tc d");
});

it("a released table does not drop the claim of the next one", () => {
  const header = document.createElement("header");
  const first = claimTableMenu(header, "a"), second = claimTableMenu(header, "b");
  first(); expect(header.getAttribute("data-table-menu")).toBe("b");
  second(); expect(header.hasAttribute("data-table-menu")).toBe(false);
});
