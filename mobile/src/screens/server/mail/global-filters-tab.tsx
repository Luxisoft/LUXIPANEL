// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Filtros tab: rules for every account of the server and their test. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { bulkDelete } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { FilterDialog } from "./filter-form";
import { enc } from "./mail-logic";
import { ErrorNote, Heading, Muted, tx, useAction, useMailData, useTokens, type Mail } from "./mail-parts";
import type { MailFilter } from "./mail-types";

const PATH = "/api/mail/global-filters";
type TestResult = { total: number; matched: number; items: { name: string; matched: boolean; actions?: (string | { type: string })[] }[] };
export type FilterForm = { filter?: MailFilter } | null;

export function GlobalFiltersTab({ mail, form, onForm, onCount }: { mail: Mail; form: FilterForm; onForm: (form: FilterForm) => void; onCount: (count: number) => void }) {
  const tokens = useTokens();
  const { data, loading, error, reload } = useMailData<MailFilter[]>(mail, PATH);
  const [message, setMessage] = useState("To: test@localhost\nFrom: test@localhost\nSubject: test\n\nThis is a test message.");
  const [result, setResult] = useState<TestResult | null>(null);
  const test = useAction();
  useEffect(() => { if (data) onCount(data.length); }, [data, onCount]);
  const remove = (filter: MailFilter) => mail.api.send("DELETE", `${PATH}/${enc(String(filter.id))}`);
  return <View style={{ gap: 12 }}>
    <Heading title={tx("Filtros globales de correo")}>{tx("Crea reglas globales que se aplican a todo el correo de tu cuenta.")}</Heading>
    <ErrorNote error={error} onRetry={() => void reload()} />
    <ServerDataTable title={tx("Filtros actuales")} settingsId="global-filters" settingsIcon={<Ti name="filter" size={16} color={tokens.textSecondary} />} rows={data ?? []} loading={loading} rowKey={row => String(row.id)} rowName={row => row.name} onRowPress={filter => onForm({ filter })}
      columns={[
        { id: "name", header: tx("Filtro"), cell: row => row.name, sortable: true, sortValue: row => row.name, width: 190, hideable: false },
        { id: "estado", header: tx("Estado"), cell: row => <StatusBadge label={row.enabled !== false ? tx("Activo") : tx("Inactivo")} tone={row.enabled !== false ? "success" : "neutral"} />, sortable: true, sortValue: row => Number(row.enabled !== false), width: 110 },
        { id: "rules", header: tx("Reglas"), cell: row => row.rules?.length ?? 0, sortable: true, sortValue: row => row.rules?.length ?? 0, width: 90 },
        { id: "actionsCount", header: tx("Acciones"), cell: row => row.actions?.length ?? 0, sortable: true, sortValue: row => row.actions?.length ?? 0, width: 90 },
      ]}
      filters={[{ id: "search", kind: "search", placeholder: tx("Buscar filtro…"), match: (row, text) => row.name.toLowerCase().includes(text) }]}
      rowActions={[{ id: "edit", label: tx("Editar"), icon: <Ti name="edit" size={16} color={tokens.textSecondary} /> }, { id: "delete", label: tx("Eliminar"), icon: <Ti name="trash" size={16} color={tokens.danger} />, danger: true }]}
      onRowAction={(id, filter) => id === "edit" ? onForm({ filter }) : mail.ask({ title: tx("Eliminar filtro global"), message: tx("¿Eliminar filtro global \"{label}\"?", { label: filter.name }), run: async () => { await remove(filter); mail.toast(tx("Filtro global eliminado")); void reload(); } })}
      bulkActions={[bulkDelete<MailFilter>(async row => { await remove(row); return { ok: true }; })]} onBulkDone={reload} />
    <View style={moduleSection(tokens, 10)}>
      <Heading title={tx("Prueba de filtro")}>{tx("Prueba un mensaje completo (incluyendo headers) contra los filtros globales actuales.")}</Heading>
      <Input value={message} onChangeText={setMessage} draft={false} accessibilityLabel={tx("Prueba de filtro")} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 130, textAlignVertical: "top" }} />
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Probar filtro")} loading={test.busy} onPress={() => void test.run(async () => {
        if (!message.trim()) throw new Error(tx("Debes ingresar un mensaje de prueba."));
        setResult(await mail.api.act<TestResult>("POST", `${PATH}/test`, { message }));
      })} />
      <ErrorNote error={test.error} />
      {result ? <View style={{ gap: 6 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{tx("Coincidió {matched} de {total} filtros", { matched: result.matched, total: result.total })}</Text>
        {!result.items.length ? <Muted>{tx("No hay filtros configurados.")}</Muted> : result.items.map((item, index) => <Muted key={index}>{`${item.name}: ${item.matched ? tx("coincide") : tx("sin coincidencia")}${item.matched && item.actions?.length ? ` (${item.actions.map(action => typeof action === "string" ? action : action.type).join(", ")})` : ""}`}</Muted>)}
      </View> : null}
    </View>
    {form ? <FilterDialog title={form.filter ? tx("Editar filtro global: {name}", { name: form.filter.name }) : tx("Crear filtro global de correo")} filter={form.filter} onClose={() => onForm(null)} onSave={async payload => {
      await mail.api.send(form.filter ? "PUT" : "POST", form.filter ? `${PATH}/${enc(String(form.filter.id))}` : PATH, payload);
      mail.toast(form.filter ? tx("Filtro global actualizado") : tx("Filtro global creado")); onForm(null); void reload();
    }} /> : null}
  </View>;
}
