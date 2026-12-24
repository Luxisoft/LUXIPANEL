// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Filter form of one account and of the whole server: name, rules and actions. */
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { Select } from "../../../components/ui/Select";
import { Heading, IconAction, tx, useTokens } from "./mail-parts";
import type { FilterAction, FilterRule, MailFilter } from "./mail-types";

const parts = () => [
  ["from", tx("De")], ["subject", tx("Asunto")], ["to", tx("Para")], ["any_recipient", tx("Cualquier destinatario")], ["reply", tx("Responder")], ["body", tx("Cuerpo")], ["any_header", tx("Cualquier encabezado")],
  ["not_delivered", tx("No ha sido entregado previamente")], ["error_message", tx("Es un mensaje de error")], ["list_id", "List ID"], ["spam_status", tx("Estado de spam")], ["spam_bar", tx("Barra de spam")], ["spam_score", tx("Puntuación de spam")],
];
const matches = () => [
  ["contains", tx("contiene")], ["matches", tx("coincide con regex")], ["does_not_contain", tx("no contiene")], ["is", tx("es igual a")], ["begins", tx("comienza con")], ["ends", tx("termina con")],
  ["does_not_begin", tx("no comienza con")], ["does_not_end", tx("no termina con")], ["does_not_match", tx("no coincide")],
];
/** The server does not apply these yet: they are only shown when a saved filter already has one. */
const numeric = () => [["is_above", tx("es mayor que (solo números)")], ["is_not_above", tx("no es mayor que (solo números)")], ["is_below", tx("es menor que (solo números)")], ["is_not_below", tx("no es menor que (solo números)")]];
const actionTypes = () => [["discard", tx("Descartar mensaje")], ["redirect", tx("Redirigir a email")], ["fail", tx("Rechazar con mensaje")], ["stop", tx("Detener el procesamiento de reglas")], ["deliver_to_folder", tx("Entregar en carpeta")], ["pipe", tx("Canalizar a un programa")]];
const options = (rows: string[][]) => rows.map(([value, label]) => ({ value, label }));
const NO_VALUE = new Set(["discard", "stop"]);

export type FilterPayload = { name: string; enabled: boolean; rules: FilterRule[]; actions: FilterAction[] };
export function filterPayload(name: string, enabled: boolean, rules: FilterRule[], actions: FilterAction[]): FilterPayload {
  return {
    name: name.trim(), enabled,
    rules: rules.map((rule, index) => ({ part: rule.part, match: rule.match, value: rule.value.trim(), ...(index ? { joinWithPrevious: rule.joinWithPrevious ?? "and" } : {}) })),
    actions: actions.map(({ type, value }) => ({ type, ...(value?.trim() && !NO_VALUE.has(type) ? { value: value.trim() } : {}) })),
  };
}

export function FilterDialog({ title, filter, onClose, onSave }: { title: string; filter?: MailFilter; onClose: () => void; onSave: (payload: FilterPayload) => Promise<void> }) {
  const tokens = useTokens();
  const [name, setName] = useState(filter?.name ?? "");
  const [enabled, setEnabled] = useState(filter?.enabled !== false);
  const [rules, setRules] = useState<FilterRule[]>(filter?.rules?.length ? filter.rules.map(rule => ({ ...rule, value: rule.value ?? "" })) : [{ part: "from", match: "contains", value: "" }]);
  const [actions, setActions] = useState<FilterAction[]>(filter?.actions?.length ? filter.actions : [{ type: "discard" }]);
  const rule = (index: number, patch: Partial<FilterRule>) => setRules(old => old.map((item, at) => at === index ? { ...item, ...patch } : item));
  const action = (index: number, patch: Partial<FilterAction>) => setActions(old => old.map((item, at) => at === index ? { ...item, ...patch } : item));
  const submit = async () => {
    if (!name.trim()) throw new Error(tx("Debes indicar un nombre de filtro."));
    if (!rules.length) throw new Error(tx("Debes agregar al menos una regla."));
    if (!actions.length) throw new Error(tx("Debes agregar al menos una acción."));
    await onSave(filterPayload(name, enabled, rules, actions));
  };
  return <FormDrawer visible title={title} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar filtro")} onSubmit={submit} />}>
    <Field label={tx("Nombre del filtro")}><Input value={name} onChangeText={setName} accessibilityLabel={tx("Nombre del filtro")} placeholder={tx("Ej: reenviar-facturas")} /></Field>
    <Checkbox value={enabled} onChange={setEnabled} label={tx("Habilitado")} />
    <Heading title={tx("Reglas")} />
    {rules.map((item, index) => <View key={index} style={moduleSection(tokens, 8)}>
      {index ? <Select value={item.joinWithPrevious ?? "and"} options={[{ value: "and", label: tx("y") }, { value: "or", label: tx("o") }]} onChange={join => rule(index, { joinWithPrevious: join as "and" | "or" })} /> : null}
      <Select value={item.part} options={options(parts())} onChange={part => rule(index, { part })} />
      <Select value={item.match} options={options([...matches(), ...numeric().filter(([value]) => value === item.match)])} onChange={match => rule(index, { match })} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Input value={item.value} onChangeText={value => rule(index, { value })} accessibilityLabel={`${tx("Valor")} ${index + 1}`} placeholder={tx("Valor")} autoCapitalize="none" /></View>
        <IconAction icon="trash" danger label={tx("Quitar")} onPress={() => setRules(old => old.filter((_, at) => at !== index))} />
      </View>
    </View>)}
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("+ Regla")} onPress={() => setRules(old => [...old, { part: "from", match: "contains", value: "", joinWithPrevious: "and" }])} />
    <Heading title={tx("Acciones")} />
    {actions.map((item, index) => <View key={index} style={moduleSection(tokens, 8)}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Select value={item.type} options={options(actionTypes())} onChange={type => action(index, { type })} /></View>
        <IconAction icon="trash" danger label={tx("Quitar")} onPress={() => setActions(old => old.filter((_, at) => at !== index))} />
      </View>
      <Input value={item.value ?? ""} onChangeText={value => action(index, { value })} accessibilityLabel={`${tx("Valor (si aplica)")} ${index + 1}`} placeholder={tx("Valor (si aplica)")} autoCapitalize="none" editable={!NO_VALUE.has(item.type)} />
    </View>)}
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("+ Acción")} onPress={() => setActions(old => [...old, { type: "discard" }])} />
  </FormDrawer>;
}
