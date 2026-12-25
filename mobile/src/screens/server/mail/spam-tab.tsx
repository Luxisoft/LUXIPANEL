// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Antispam tab: the switches of the server filter and one view per setting. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { Select } from "../../../components/ui/Select";
import { ErrorNote, Heading, IconAction, ListEditor, Loading, Muted, tx, useAction, useMailData, useTokens, type Mail } from "./mail-parts";
import type { SpamScore, SpamSettings } from "./mail-types";

const PATH = "/api/mail/spam-filters";
const PATTERN = /^[A-Za-z0-9_.+*%-]+@[A-Za-z0-9.-]+$/;
type View_ = "overview" | "threshold" | "spamBox" | "autoDelete" | "whitelist" | "blacklist" | "calculated";
export type SpamPatch = Partial<Omit<SpamSettings, "integration" | "applied" | "legacyConfigured">>;

export function spamStatus(settings: SpamSettings) {
  if (settings.legacyConfigured) return { tone: "warn" as const, text: tx("Los ajustes antiguos no se aplicaron al servidor. Guárdalos de nuevo cuando el filtro esté conectado.") };
  if (settings.integration?.available) return { tone: "info" as const, text: settings.applied ? tx("Reglas aplicadas en SpamAssassin y Sieve.") : tx("Filtro disponible. Guarda los ajustes para activarlos.") };
  return { tone: "warn" as const, text: settings.integration?.reason || tx("No se pudo comprobar el filtro antispam del servidor.") };
}
export function listPatch(field: "whitelistFrom" | "blacklistFrom", items: string[]): SpamPatch {
  const clean = [...new Set(items.map(item => item.trim().toLowerCase()).filter(Boolean))];
  const wrong = clean.find(item => !PATTERN.test(item));
  if (wrong) throw new Error(tx("Elemento no válido: {item}", { item: wrong }));
  return { [field]: clean };
}
export function thresholdPatch(select: string, custom: string): SpamPatch {
  if (select !== "custom") return { requiredScoreSelect: select };
  const score = Number(custom);
  if (!custom.trim() || !Number.isFinite(score) || score <= 0) throw new Error(tx("Puntuación personalizada inválida."));
  return { requiredScoreSelect: select, customRequiredScore: score, requiredScore: score };
}

export function SpamTab({ mail, onCount }: { mail: Mail; onCount: (count: number) => void }) {
  const tokens = useTokens();
  const { data, error, reload, setData } = useMailData<SpamSettings>(mail, PATH);
  const types = useMailData<string[]>(mail, `${PATH}/score-types`);
  const [view, setView] = useState<View_>("overview");
  const [more, setMore] = useState(false);
  const action = useAction();
  useEffect(() => { if (data) onCount(data.whitelistFrom.length + data.blacklistFrom.length); }, [data, onCount]);
  const save = (patch: SpamPatch, message: string) => action.run(async () => {
    const saved = await mail.api.send<SpamSettings>("PUT", PATH, patch);
    if (saved && typeof saved === "object" && "whitelistFrom" in saved) setData(saved); else await reload();
    mail.toast(message);
  });
  const open = (next: View_) => { action.setError(null); setView(next); };
  if (!data) return <View style={{ gap: 12 }}><Heading title={tx("Filtros de spam")} />{error ? <ErrorNote error={error} onRetry={() => void reload()} /> : <Loading />}</View>;
  const status = spamStatus(data);
  const names: Record<View_, string> = { overview: tx("Resumen"), threshold: tx("Ajustar umbral de puntuación de spam"), spamBox: tx("Carpeta de spam"), autoDelete: tx("Auto-eliminar"), whitelist: tx("Lista blanca"), blacklist: tx("Lista negra"), calculated: tx("Configuración de puntuación de spam calculada") };
  const props = { settings: data, busy: action.busy, onSave: (work: () => SpamPatch, message: string) => { let patch: SpamPatch; try { patch = work(); } catch (cause) { action.setError((cause as Error).message); return; } void save(patch, message); } };
  return <View style={{ gap: 12 }}>
    <Heading title={tx("Filtros de spam")}>{tx("Gestiona reglas anti-spam para nuevas cuentas de correo (estilo SpamAssassin).")}</Heading>
    <InfoBox tone={status.tone}>{status.text}</InfoBox>
    <Muted>{tx("Filtros de spam / {view}", { view: names[view] })}</Muted>
    <ErrorNote error={action.error ?? error} />
    {view === "overview" ? <>
      <View style={moduleSection(tokens, 6)}>
        <Checkbox disabled={action.busy} value={data.enabled} label={tx("Procesar nuevos correos y marcarlos como spam")} onChange={enabled => void save({ enabled }, enabled ? tx("Filtros de spam habilitados") : tx("Filtros de spam deshabilitados"))} />
        <Muted>{tx("Marca correos nuevos como spam cuando el puntaje supera el umbral de spam.")}</Muted>
      </View>
      <View style={moduleSection(tokens, 6)}>
        <Checkbox disabled={action.busy} value={data.spamBoxEnabled} label={tx("Mover el spam nuevo a una carpeta aparte")} onChange={spamBoxEnabled => void save({ spamBoxEnabled }, spamBoxEnabled ? tx("Carpeta de spam habilitada") : tx("Carpeta de spam deshabilitada"))} />
        <Muted>{tx("Envía correos marcados como spam al folder `spam`.").replace(/`/g, "")}</Muted>
        <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("Configurar la carpeta de spam")} onPress={() => open("spamBox")} />
      </View>
      <View style={moduleSection(tokens, 6)}>
        <Checkbox disabled={action.busy} value={data.autoDeleteEnabled} label={tx("Eliminar automáticamente el nuevo spam (Auto-Eliminar)")} onChange={autoDeleteEnabled => void save({ autoDeleteEnabled }, autoDeleteEnabled ? tx("Auto-eliminación habilitada") : tx("Auto-eliminación deshabilitada"))} />
        <Muted>{tx("Elimina correos que superen el umbral de auto-delete.")}</Muted>
        <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("Configurar ajustes de auto-eliminación")} onPress={() => open("autoDelete")} />
      </View>
      <Heading title={tx("Configuraciones adicionales")} />
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={more ? tx("Ocultar configuraciones adicionales") : tx("Mostrar configuraciones adicionales")} onPress={() => setMore(!more)} />
      {more ? ([
        ["threshold", tx("Umbral de puntuación de spam"), tx("Ajustar umbral de puntuación de spam")], ["whitelist", tx("Lista blanca"), tx("Editar ajustes de lista blanca de spam")],
        ["blacklist", tx("Lista negra"), tx("Editar ajustes de lista negra de spam")], ["calculated", tx("Ajustes de puntuación de spam calculada"), tx("Configurar ajustes de puntuación de spam calculada")],
      ] as [View_, string, string][]).map(([id, title, label]) => <View key={id} style={moduleSection(tokens, 8)}><Heading title={title} /><Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={label} onPress={() => open(id)} /></View>) : null}
    </> : <View style={moduleSection(tokens, 12)}>
      {view === "threshold" ? <Threshold {...props} /> : view === "spamBox" ? <SpamBox {...props} /> : view === "autoDelete" ? <AutoDelete {...props} />
        : view === "whitelist" ? <SenderList key="whitelist" {...props} field="whitelistFrom" title={tx("Lista blanca")} note={tx("Items permitidos siempre (ej: `*@dominio.com`).")} add={tx("Agregar nuevo elemento whitelist_from")} save={tx("Actualizar lista blanca")} done={tx("Lista blanca actualizada")} />
          : view === "blacklist" ? <SenderList key="blacklist" {...props} field="blacklistFrom" title={tx("Lista negra")} note={tx("Items bloqueados siempre (ej: `*@dominio.com`).")} add={tx("Agregar nuevo elemento blacklist_from")} save={tx("Actualizar lista negra")} done={tx("Lista negra actualizada")} />
            : <Calculated {...props} types={types.data?.length ? types.data : ["BAYES_50", "RCVD_IN_PBL", "SPF_FAIL", "DKIM_VALID"]} />}
      <Button size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} label={tx("Volver al resumen")} onPress={() => open("overview")} />
    </View>}
  </View>;
}

type Section = { settings: SpamSettings; busy: boolean; onSave: (work: () => SpamPatch, message: string) => void };
const Save = ({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) => <Button size="sm" style={{ alignSelf: "flex-start" }} label={label} loading={busy} onPress={onPress} />;

function Threshold({ settings, busy, onSave }: Section) {
  const [select, setSelect] = useState(settings.requiredScoreSelect || "5");
  const [custom, setCustom] = useState(String(settings.customRequiredScore ?? settings.requiredScore ?? 5));
  const options = [["1", tx("Agresivo, muchos falsos positivos (1)")], ["4", tx("Recomendado para servidores bien probados (4)")], ["5", tx("Predeterminado (5)")], ["8", tx("Recomendado para proveedores de internet (8)")], ["10", tx("Pasivo, solo spam muy evidente (10)")], ["custom", tx("Personalizado")]];
  return <>
    <Heading title={tx("Ajustar umbral de puntuación de spam")}>{tx("Configura el puntaje para marcar un mensaje como spam.")}</Heading>
    <Field label={tx("Umbral de puntuación de spam")}><Select value={select} accessibilityLabel={tx("Umbral de puntuación de spam")} options={options.map(([value, label]) => ({ value, label }))} onChange={setSelect} /></Field>
    {select === "custom" ? <Field label={tx("Puntuación personalizada")}><Input value={custom} onChangeText={setCustom} accessibilityLabel={tx("Puntuación personalizada")} keyboardType="decimal-pad" /></Field> : null}
    <Save busy={busy} label={tx("Actualizar opciones de puntuación")} onPress={() => onSave(() => thresholdPatch(select, custom), tx("Umbral de spam actualizado"))} />
  </>;
}
function SpamBox({ settings, busy, onSave }: Section) {
  const [on, setOn] = useState(settings.spamBoxEnabled);
  return <>
    <Heading title={tx("Carpeta de spam")} />
    <Checkbox value={on} onChange={setOn} label={tx("La carpeta de spam está habilitada")} />
    <Muted>{tx("El sistema enviará mensajes marcados como spam al folder `spam`.").replace(/`/g, "")}</Muted>
    <Save busy={busy} label={tx("Guardar carpeta de spam")} onPress={() => onSave(() => ({ spamBoxEnabled: on }), tx("Carpeta de spam actualizada"))} />
  </>;
}
function AutoDelete({ settings, busy, onSave }: Section) {
  const [on, setOn] = useState(settings.autoDeleteEnabled);
  const [score, setScore] = useState(String(settings.autoDeleteThresholdScore));
  return <>
    <Heading title={tx("Auto-Eliminar")} />
    <Checkbox value={on} onChange={setOn} label={tx("La auto-eliminación de spam está habilitada")} />
    <Field label={tx("Puntuación límite para auto-eliminar")}><Input value={score} onChangeText={setScore} accessibilityLabel={tx("Puntuación límite para auto-eliminar")} keyboardType="number-pad" /></Field>
    <Save busy={busy} label={tx("Actualizar puntuación de auto-eliminar")} onPress={() => onSave(() => {
      const value = Number(score);
      if (!Number.isInteger(value) || value < 1 || value > 999) throw new Error(tx("Umbral de auto-eliminación inválido."));
      return { autoDeleteEnabled: on, autoDeleteThresholdScore: value };
    }, tx("Auto-eliminación actualizada"))} />
  </>;
}
function SenderList({ settings, busy, onSave, field, title, note, add, save, done }: Section & { field: "whitelistFrom" | "blacklistFrom"; title: string; note: string; add: string; save: string; done: string }) {
  const [items, setItems] = useState(settings[field]);
  return <>
    <Heading title={title}>{note.replace(/`/g, "")}</Heading>
    <ListEditor items={items} onChange={setItems} placeholder="*@dominio.com" addLabel={add} />
    <Save busy={busy} label={save} onPress={() => onSave(() => listPatch(field, items), done)} />
  </>;
}
function Calculated({ settings, busy, onSave, types }: Section & { types: string[] }) {
  const [rows, setRows] = useState<{ type: string; score: string }[]>(settings.calculatedScores.map(row => ({ type: row.type, score: String(row.score) })));
  const change = (index: number, patch: Partial<{ type: string; score: string }>) => setRows(old => old.map((row, at) => at === index ? { ...row, ...patch } : row));
  return <>
    <Heading title={tx("Configuración de puntuación de spam calculada")}>{tx("Define ajustes por test/rule de SpamAssassin.")}</Heading>
    <InfoBox tone="warn">{tx("Advertencia: ciertas palabras clave pueden ser sensibles.")}</InfoBox>
    {rows.map((row, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 2 }}><Select value={row.type} options={[...new Set([row.type, ...types])].map(value => ({ value, label: value }))} onChange={type => change(index, { type })} /></View>
      <View style={{ flex: 1 }}><Input value={row.score} onChangeText={score => change(index, { score })} accessibilityLabel={`${tx("Puntuación de spam")} ${index + 1}`} keyboardType="numbers-and-punctuation" /></View>
      <IconAction icon="trash" danger label={tx("Quitar")} onPress={() => setRows(old => old.filter((_, at) => at !== index))} />
    </View>)}
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("Agregar nuevo elemento de puntuación")} onPress={() => setRows(old => [...old, { type: types[0], score: "5" }])} />
    <Save busy={busy} label={tx("Actualizar opciones de puntuación")} onPress={() => onSave(() => ({ calculatedScores: rows.map((row): SpamScore => {
      const score = Number(row.score);
      if (!row.score.trim() || !Number.isFinite(score) || Math.abs(score) > 1000) throw new Error(tx("Puntuación personalizada inválida."));
      return { type: row.type, score };
    }) }), tx("Puntuaciones calculadas actualizadas"))} />
  </>;
}
