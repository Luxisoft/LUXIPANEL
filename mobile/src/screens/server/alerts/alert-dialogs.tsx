// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { serverAlertsApi } from "../../../api/serverApi";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { errorOf, useTokens } from "../service-bits";
import { localTimeZone, METRICS, type Rule, type Scheduled } from "./alert-types";

type DialogProps<Row> = { panelId: string; token: string; row?: Row; onClose: () => void; onSaved: () => void };

export function ScheduledDialog({ panelId, token, row, onClose, onSaved }: DialogProps<Scheduled>) {
  const tokens = useTokens();
  const [title, setTitle] = useState(row?.title ?? "");
  const [body, setBody] = useState(row?.body ?? "");
  const [mode, setMode] = useState(row?.cron ? "cron" : "once");
  const [date, setDate] = useState<Date | null>(row?.scheduleAt ? new Date(row.scheduleAt) : null);
  const [cron, setCron] = useState(row?.cron ?? "");
  const [enabled, setEnabled] = useState(row?.enabled !== false);
  const recurring = mode === "cron";
  // Schedules created before the zone was stored run in UTC. A date is always chosen in the phone's zone.
  const timeZone = recurring && row?.cron ? row.timeZone || "UTC" : localTimeZone();
  const save = async () => {
    if (!title.trim() || !body.trim()) throw new Error(nativeText("Título y mensaje son obligatorios"));
    if (recurring && !cron.trim()) throw new Error(nativeText("Indica una expresión cron de 5 campos"));
    if (!recurring && !date) throw new Error(nativeText("Indica fecha y hora"));
    if (!recurring && date!.getTime() <= Date.now()) throw new Error(nativeText("Elige una fecha futura"));
    const payload = { title: title.trim(), body: body.trim(), enabled, recurring, ...(recurring ? { cron: cron.trim(), scheduleAt: null, timeZone } : { cron: null, scheduleAt: date!.toISOString(), timeZone: null }) };
    const result = await runServerMutation(panelId, token, () => row ? serverAlertsApi.updateScheduled(panelId, token, row.id, payload) : serverAlertsApi.createScheduled(panelId, token, payload));
    if (!result.ok) throw errorOf(result.error);
    onSaved();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText(row ? "Editar notificación programada" : "Nueva programada")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} onSubmit={save} submitLabel={nativeText("Guardar")} />}>
    <Field label={nativeText("Título")}><Input value={title} onChangeText={setTitle} maxLength={200} /></Field>
    <Field label={nativeText("Mensaje")}><Input value={body} onChangeText={setBody} maxLength={2000} multiline style={{ minHeight: 72 }} /></Field>
    <Field label={nativeText("Modo")}><SegmentedControl fill value={mode} onChange={setMode} items={[{ key: "once", label: nativeText("Una vez") }, { key: "cron", label: nativeText("Cron") }]} /></Field>
    {recurring
      ? <Field label={nativeText("Expresión cron")} hint={nativeText("5 campos: minuto hora día-mes mes día-semana (p. ej. 0 9 * * 1).")}><Input value={cron} onChangeText={setCron} placeholder="0 9 * * 1" autoCapitalize="none" autoCorrect={false} /></Field>
      : <Field label={nativeText("Fecha y hora")}><DateTimeField value={date} onChange={setDate} label={nativeText("Fecha y hora")} /></Field>}
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{`${nativeText("Zona horaria")}: ${timeZone}`}</Text>
    <Checkbox value={enabled} onChange={setEnabled} label={nativeText("Activa")} />
  </FormDrawer>;
}

export function RuleDialog({ panelId, token, row, onClose, onSaved }: DialogProps<Rule>) {
  const [name, setName] = useState(row?.name ?? "");
  const [metric, setMetric] = useState(row?.metric ?? "cpu");
  const [op, setOp] = useState(row?.op && row.op !== "down" ? row.op : ">=");
  const [threshold, setThreshold] = useState(row?.threshold != null ? String(row.threshold) : "");
  const [service, setService] = useState(row?.service ?? "");
  const [cooldown, setCooldown] = useState(String(row?.cooldownMinutes ?? 15));
  const [enabled, setEnabled] = useState(row?.enabled !== false);
  const down = metric === "service-down";
  const save = async () => {
    const limit = Number(threshold), minutes = Number(cooldown);
    if (!name.trim()) throw new Error(nativeText("Indica un nombre"));
    if (down && !service.trim()) throw new Error(nativeText("Indica el nombre del servicio (unidad systemd)"));
    if (!down && (!threshold.trim() || !Number.isFinite(limit) || limit < 0)) throw new Error(nativeText("Indica un umbral"));
    if (!cooldown.trim() || !Number.isInteger(minutes) || minutes < 0 || minutes > 10080) throw new Error(nativeText("Revisa el nombre, umbral, servicio y tiempo de espera (0 a 10080 minutos)."));
    const payload = { name: name.trim(), metric, op: down ? "down" : op, threshold: down ? null : limit, service: down ? service.trim() : null, cooldownMinutes: minutes, enabled };
    const result = await runServerMutation(panelId, token, () => row ? serverAlertsApi.updateRule(panelId, token, row.id, payload) : serverAlertsApi.createRule(panelId, token, payload));
    if (!result.ok) throw errorOf(result.error);
    onSaved();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText(row ? "Editar regla" : "Nueva regla")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} onSubmit={save} submitLabel={nativeText("Guardar")} />}>
    <Field label={nativeText("Nombre")}><Input value={name} onChangeText={setName} maxLength={120} /></Field>
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 1 }}><Field label={nativeText("Métrica")}><Select value={metric} onChange={setMetric} options={Object.entries(METRICS).map(([value, label]) => ({ value, label: nativeText(label) }))} /></Field></View>
      <View style={{ flex: 1 }}><Field label={nativeText("Operador")}>
        {down ? <Input value={nativeText("caído")} editable={false} draft={false} />
          : <Select value={op} onChange={setOp} options={[{ value: ">=", label: "≥" }, { value: "<=", label: "≤" }, { value: "==", label: "=" }]} />}
      </Field></View>
    </View>
    {down
      ? <Field label={nativeText("Servicio")} hint={nativeText("Nombre de la unidad systemd (p. ej. nginx).")}><Input value={service} onChangeText={setService} placeholder="nginx" autoCapitalize="none" autoCorrect={false} /></Field>
      : <Field label={nativeText("Umbral")} hint={nativeText("Valor de comparación (porcentaje para CPU/RAM/disco; carga para load).")}><Input value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad" /></Field>}
    <Field label={`${nativeText("Enfriamiento")} (${nativeText("min")})`}><Input value={cooldown} onChangeText={setCooldown} keyboardType="number-pad" /></Field>
    <Checkbox value={enabled} onChange={setEnabled} label={nativeText("Activa")} />
  </FormDrawer>;
}
