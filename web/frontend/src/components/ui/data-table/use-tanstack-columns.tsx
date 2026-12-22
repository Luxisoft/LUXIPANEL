// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as React from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { formatCellValue, IndeterminateCheckbox } from "./cells";
import type {
  DataTableColumnConfig,
  DataTableI18n,
  DataTableProps,
  DataTableValueBadgeConfig,
  RowData,
} from "./types";

/** Two lines at most; the minimum width lets a name use both before "…". */
function HeaderLabel({ text }: { text: string }) {
  return <span className="lxp-th-label" title={text} style={{ minWidth: `min(12rem, ${Math.ceil(text.length / 2) + 1}ch)` }}>{text}</span>;
}

type Params = {
  columns: DataTableColumnConfig[];
  tableId: string;
  valueBadgesMap: Map<string, DataTableValueBadgeConfig>;
  renderCell: DataTableProps["renderCell"];
  tt: DataTableI18n;
};

/**
 * Construye las `ColumnDef` de TanStack a partir de la config de columnas del
 * panel: la columna centinela de selección, las
 * columnas de datos (con header ordenable + sorting numérico opcional y celda
 * con override `renderCell`) Las acciones pertenecen al menú contextual de la fila.
 */
export function useTanstackColumns({
  columns,
  tableId,
  valueBadgesMap,
  renderCell,
  tt,
}: Params): ColumnDef<RowData>[] {
  return React.useMemo<ColumnDef<RowData>[]>(() => {
    // Toda tabla tiene selección: su encabezado lleva el menú de acciones y
    // copiar/exportar siempre se aplica a las filas marcadas.
    const defs: ColumnDef<RowData>[] = [
          {
            id: "_select",
            header: ({ table }) => (
              <IndeterminateCheckbox
                checked={table.getIsAllPageRowsSelected()}
                indeterminate={table.getIsSomePageRowsSelected()}
                onChange={(checked) => table.toggleAllPageRowsSelected(checked)}
                ariaLabel={tt.selectPage}
              />
            ),
            cell: ({ row }) => (
              <IndeterminateCheckbox
                checked={row.getIsSelected()}
                onChange={(checked) => row.toggleSelected(checked)}
                ariaLabel={tt.selectRow}
              />
            ),
            enableSorting: false,
            enableHiding: false,
          },
        ];

    for (const column of columns) {
      const sortAccessor = column.sortAccessor;
      const numericSortingFn =
        sortAccessor !== undefined
          ? (rowA: { original: Record<string, unknown> }, rowB: { original: Record<string, unknown> }) => {
              const av = Number(rowA.original?.[sortAccessor]);
              const bv = Number(rowB.original?.[sortAccessor]);
              const an = Number.isFinite(av) ? av : Number.NEGATIVE_INFINITY;
              const bn = Number.isFinite(bv) ? bv : Number.NEGATIVE_INFINITY;
              return an === bn ? 0 : an < bn ? -1 : 1;
            }
          : undefined;
      defs.push({
        id: column.id,
        accessorKey: column.accessorKey,
        enableSorting: column.sortable !== false,
        enableHiding: column.hideable !== false,
        ...(numericSortingFn ? { sortingFn: numericSortingFn } : {}),
        header: ({ column: tableColumn }) => {
          if (column.sortable === false) {
            return <span className="font-medium text-muted-foreground"><HeaderLabel text={column.header} /></span>;
          }

          const sorted = tableColumn.getIsSorted();
          const iconClass =
            sorted === "asc"
              ? "ti ti-sort-ascending-2"
              : sorted === "desc"
                ? "ti ti-sort-descending-2"
                : "ti ti-selector";

          return (
            <button
              type="button"
              className="inline-flex items-center gap-1 text-left font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => tableColumn.toggleSorting(sorted === "asc")}
            >
              <HeaderLabel text={column.header} />
              <i className={`${iconClass} shrink-0 text-xs`} />
            </button>
          );
        },
        cell: ({ row, getValue }) => {
          if (column.actionId && column.actionLabel) {
            const subject = column.actionLabelAccessor ? String(row.original[column.actionLabelAccessor] ?? "") : "";
            const label = subject ? `${column.actionLabel}: ${subject}` : column.actionLabel;
            return (
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/5 text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                title={label}
                aria-label={label}
                onClick={(event) => {
                  event.stopPropagation();
                  window.dispatchEvent(new CustomEvent("lxp:data-table:row-action", {
                    detail: { tableId, actionId: column.actionId, row: row.original },
                  }));
                }}
              >
                <i className={`ti ${column.actionIcon ?? "ti-help"} text-base`} aria-hidden="true" />
              </button>
            );
          }
          const override = renderCell?.[column.id];
          if (override) return <>{override(row.original)}</>;
          return <>{formatCellValue(getValue(), valueBadgesMap, tt)}</>;
        },
      });
    }

    return defs;
  }, [columns, tableId, valueBadgesMap, renderCell, tt]);
}
