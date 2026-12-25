// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerSort } from "../../../components/server/server-table-logic";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { PAGE_SIZES, recordValues, whereOf, type ColumnInfo, type RecordValues, type TableRef } from "./database-logic";
import { RecordDrawer } from "./RecordDrawer";
import type { useTableRows } from "./use-table-rows";

type Row = { values: (string | null)[]; index: number };

export function RowsTable({ target, columns, rows, onSort, pageSize, onPageSize, inserting, onInsertClose, actions }: {
  target: TableRef; columns: ColumnInfo[]; rows: ReturnType<typeof useTableRows>; onSort: (sort: ServerSort) => void;
  pageSize: number; onPageSize: (size: number) => void; inserting: boolean; onInsertClose: () => void; actions: ServerActions;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [editing, setEditing] = useState<{ initial: RecordValues; where: RecordValues } | null>(null);
  const names = rows.data?.columns ?? [], keys = columns.filter(column => column.isPrimaryKey).map(column => column.name);
  // Without the whole key in the row, an update could reach another record.
  const editable = keys.length > 0 && keys.every(key => names.includes(key));
  const where = (row: Row) => whereOf(row.values, names, keys);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const remove = (row: Row) => {
    const body = { ...target, where: where(row) };
    actions.ask({ title: t("Eliminar registro"), message: t("¿Eliminar este registro? Esta acción no se puede deshacer."), confirmLabel: t("Eliminar"),
      run: async () => { await actions.send("DELETE", "/api/databases/records", body, t("No se pudo eliminar el registro")); actions.notify(t("Registro eliminado")); await rows.reload(); } });
  };
  const save = async (values: RecordValues) => {
    await actions.send(editing ? "PATCH" : "POST", "/api/databases/records", { ...target, values, ...(editing ? { where: editing.where } : {}) }, t("No se pudo guardar el registro"));
    actions.notify(editing ? t("Registro actualizado") : t("Registro creado"));
    close();
    await rows.reload();
  };
  const close = () => { setEditing(null); onInsertClose(); };
  return <View style={{ gap: 10 }}>
    {columns.length && !keys.length ? <Text style={muted}>{t("Esta tabla no tiene clave primaria; no se pueden editar/eliminar filas.")}</Text> : null}
    {rows.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(rows.error)}</Text> : null}
    <ServerDataTable<Row> title={t("Filas")} settingsId="rows" rows={(rows.data?.rows ?? []).map((values, index) => ({ values, index }))} loading={rows.loading && !rows.data}
      rowKey={row => editable ? JSON.stringify(where(row)) : String(row.index)} rowName={row => editable ? Object.values(where(row)).join(" · ") : `#${row.index + 1}`}
      columns={names.map((name, index) => ({ id: String(index), header: name, width: 160, sortable: true, sortValue: (row: Row) => row.values[index] ?? "", cell: (row: Row) => row.values[index] ?? "NULL" }))}
      onSortChange={onSort} pageSizeOptions={PAGE_SIZES} pageSizeOverride={pageSize} onPageSizeUpdate={onPageSize}
      rowActions={editable ? [{ id: "edit", label: t("Editar"), icon: <Ti name="pencil" size={16} /> }, { id: "delete", label: t("Eliminar"), icon: <Ti name="trash" size={16} />, danger: true }] : []}
      onRowAction={(id, row) => id === "edit" ? setEditing({ initial: recordValues(columns, names, row.values), where: where(row) }) : remove(row)}
      bulkActions={editable ? [bulkDelete<Row>(row => bulkRequest(actions.panelId, actions.token, "DELETE", "/api/databases/records", { ...target, where: where(row) }))] : []} onBulkDone={rows.reload} />
    {rows.data ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ ...muted, flex: 1 }}>{t("Mostrando {shown} de {total}", { shown: rows.data.rows.length, total: rows.data.total })}</Text>
      {rows.data.hasMore ? <Button size="sm" variant="secondary" label={t("Cargar más")} loading={rows.loading} onPress={() => void rows.loadMore()} /> : null}
    </View> : null}
    <RecordDrawer open={inserting || !!editing} title={editing ? t("Editar registro · {table}", { table: target.table }) : t("Nuevo registro · {table}", { table: target.table })}
      columns={columns} initial={editing?.initial ?? null} onClose={close} onSave={save} />
  </View>;
}

export function StructureTable({ columns, loading }: { columns: ColumnInfo[]; loading: boolean }) {
  return <ServerDataTable<ColumnInfo> title={t("Estructura")} settingsId="structure" rows={columns} loading={loading} rowKey={column => column.name} pageSizeOptions={PAGE_SIZES} columns={[
    { id: "name", header: t("Columna"), cell: column => column.isPrimaryKey || column.key === "PRI" ? `🔑 ${column.name}` : column.name, sortable: true, sortValue: column => column.name, width: 160 },
    { id: "type", header: t("Tipo"), cell: column => column.dataType, sortable: true, sortValue: column => column.dataType, width: 140 },
    { id: "nullable", header: t("Nulo"), cell: column => column.nullable ? t("Sí") : t("No"), sortable: true, sortValue: column => String(column.nullable), width: 80 },
    { id: "key", header: t("Clave"), cell: column => column.key ?? "", sortable: true, sortValue: column => column.key ?? "", width: 80 },
    { id: "default", header: t("Por defecto"), cell: column => column.default ?? "—", sortable: true, sortValue: column => column.default ?? "", width: 140 },
  ]} />;
}
