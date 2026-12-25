// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { Card, errorOf, useTokens } from "../service-bits";
import type { Gateway, GatewayField } from "./types";

type KeyRow = { id?: string; name: string; value: string };
const TYPES = ["text", "number", "boolean", "date", "array", "collection"].map(value => ({ value, label: value }));
const emptyField = (): GatewayField => ({ name: "", description: "", type: "text", defaultValue: "", required: false, multiline: false });

/** Webhook that receives data: the same form creates and edits it. */
export function GatewayForm({ panelId, token, gateway, onClose, onSaved }: {
  panelId: string; token: string; gateway?: Gateway; onClose: () => void; onSaved: (created?: Gateway | null) => void;
}) {
  const tokens = useTokens();
  const structure = gateway?.dataStructure;
  const [name, setName] = useState(gateway?.name ?? "");
  const [keys, setKeys] = useState<KeyRow[]>(() => (gateway?.apiKeys ?? []).map(key => ({ id: key.id, name: key.name, value: "" })));
  const [ips, setIps] = useState(gateway?.ipRestrictions ?? "");
  const [validate, setValidate] = useState(!!structure?.fields?.length);
  const [strict, setStrict] = useState(!!structure?.strict);
  const [fields, setFields] = useState<GatewayField[]>(() => (structure?.fields ?? []).map(field => ({ ...emptyField(), ...field })));
  const [headers, setHeaders] = useState(!!gateway?.getRequestHeaders);
  const [method, setMethod] = useState(!!gateway?.getRequestHttpMethod);
  const [passThrough, setPassThrough] = useState(!!gateway?.jsonPassThrough);
  const [enabled, setEnabled] = useState(gateway ? !!gateway.enabled : true);
  const patchKey = (index: number, patch: Partial<KeyRow>) => setKeys(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const patchField = (index: number, patch: Partial<GatewayField>) => setFields(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const remove = (onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Quitar")} hitSlop={6} onPress={onPress} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><Ti name="x" size={16} color={tokens.textMuted} /></Pressable>;
  const note = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText(text)}</Text>;

  const save = async () => {
    if (!name.trim()) throw new Error(nativeText("Debe tener entre 1 y 128 caracteres."));
    const body = {
      name: name.trim(), category: "receive-data", enabled, ipRestrictions: ips.trim(),
      apiKeys: keys.map(key => ({ id: key.id, name: key.name.trim(), value: key.value || undefined })).filter(key => key.name),
      dataStructure: validate ? {
        ...(structure?.name ? { name: structure.name } : null), strict,
        fields: fields.map(field => ({ name: field.name.trim(), description: field.description?.trim() ?? "", type: field.type, defaultValue: field.defaultValue ?? "", required: !!field.required, multiline: !!field.multiline })).filter(field => field.name),
      } : null,
      getRequestHeaders: headers, getRequestHttpMethod: method, jsonPassThrough: passThrough,
    };
    const response = await callServerApi(panelId, token, gateway ? "PUT" : "POST", gateway ? `/api/webhooks/gateways/${gateway.id}` : "/api/webhooks/gateways", body);
    if (!response.ok) throw errorOf(response.error, "Error al guardar");
    clearSavedChanges(panelId);
    onSaved(gateway ? undefined : unwrap<Gateway>(response));
  };

  return <FormDrawer visible onClose={onClose} title={nativeText(gateway ? "Editar webhook" : "Crear un webhook")}
    footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} onSubmit={save} />}>
    <Field label={`${nativeText("Nombre del webhook")} *`} hint={nativeText("Debe tener entre 1 y 128 caracteres.")}>
      <Input value={name} onChangeText={setName} maxLength={128} placeholder={nativeText("Mi webhook gateway")} />
    </Field>
    <Field label={nativeText("Autenticación por clave API")} hint={nativeText("Envía la clave API en la cabecera x-make-apikey. Añade una o más; si alguna coincide, se concede el acceso.")}>
      {keys.map((key, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ flex: 2 }}><Input value={key.name} onChangeText={value => patchKey(index, { name: value })} placeholder={nativeText("Nombre")} accessibilityLabel={nativeText("Nombre")} /></View>
        <View style={{ flex: 3 }}><Input value={key.value} onChangeText={value => patchKey(index, { value })} secureTextEntry autoCapitalize="none" autoCorrect={false}
          placeholder={nativeText(key.id ? "(guardada — deja vacío para conservar)" : "Valor de la clave API")} accessibilityLabel={nativeText("Valor de la clave API")} /></View>
        {remove(() => setKeys(rows => rows.filter((_, i) => i !== index)))}
      </View>)}
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="plus" />} label={nativeText("Añadir clave API")} disabled={keys.length >= 20} onPress={() => setKeys(rows => [...rows, { name: "", value: "" }])} />
    </Field>
    <Field label={nativeText("Restricciones de IP")} hint={nativeText("Lista de IPs separadas por coma. Puedes usar notación CIDR. Vacío = sin comprobación.")}>
      <Input value={ips} onChangeText={setIps} autoCapitalize="none" autoCorrect={false} placeholder="203.0.113.4, 10.0.0.0/8" />
    </Field>
    <View style={{ gap: 8 }}>
      <Checkbox value={validate} label={nativeText("Validar estructura de datos")} onChange={on => { setValidate(on); if (on && !fields.length) setFields([emptyField()]); }} />
      {note("Validación de los datos entrantes. Vacío = se aceptan sin validar.")}
      {validate ? <>
        <Checkbox value={strict} onChange={setStrict} label={nativeText("Estricto (rechazar campos no especificados)")} />
        {fields.map((field, index) => <Card key={index}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Input value={field.name} onChangeText={value => patchField(index, { name: value })} placeholder={nativeText("Nombre")} accessibilityLabel={nativeText("Nombre")} autoCapitalize="none" /></View>
            <Select style={{ flex: 1 }} value={field.type} options={TYPES} accessibilityLabel={nativeText("Tipo")} onChange={type => patchField(index, { type })} />
          </View>
          <Input value={field.description} onChangeText={value => patchField(index, { description: value })} placeholder={nativeText("Descripción")} accessibilityLabel={nativeText("Descripción")} />
          <Input value={field.defaultValue} onChangeText={value => patchField(index, { defaultValue: value })} placeholder={nativeText("Valor por defecto")} accessibilityLabel={nativeText("Valor por defecto")} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <Checkbox value={!!field.required} onChange={required => patchField(index, { required })} label={nativeText("Requerido")} />
            <Checkbox value={!!field.multiline} onChange={multiline => patchField(index, { multiline })} label={nativeText("Multilínea")} />
            {remove(() => setFields(rows => rows.filter((_, i) => i !== index)))}
          </View>
        </Card>)}
        <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="plus" />} label={nativeText("Añadir campo")} onPress={() => setFields(rows => [...rows, emptyField()])} />
      </> : null}
    </View>
    <View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{nativeText("Ajustes avanzados")}</Text>
      <Checkbox value={headers} onChange={setHeaders} label={nativeText("Obtener cabeceras de la petición")} />
      {note("Las cabeceras se añadirán al cuerpo.")}
      <Checkbox value={method} onChange={setMethod} label={nativeText("Obtener método HTTP")} />
      {note("El método (verbo) se añadirá al cuerpo.")}
      <Checkbox value={passThrough} onChange={setPassThrough} label={nativeText("Guardar JSON como texto")} />
      {note("Si se activa, el contenido JSON se guarda como texto.")}
    </View>
    <Checkbox value={enabled} onChange={setEnabled} label={nativeText("Webhook activo")} />
  </FormDrawer>;
}
