// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { useTokens } from "../service-bits";
import { CHECKS, DELIVERY_HINT, SEVERITIES, type LogConfig, type LogSetup } from "./log-types";

const ALL = ["warn", "error", "fatal"];
const EFFORTS: Record<string, string> = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Máximo" };
type Policy = { enabled: boolean; severities: string[] };
const toggled = (list: string[], item: string, on: boolean) => on ? [...list, item] : list.filter(value => value !== item);

/** One form and one Save. Drafts are kept over the last values read, so a refresh does not erase them. */
export function LogSettings({ panelId, token, setup, error, onReload }: { panelId: string; token: string; setup: LogSetup | null; error?: string | null; onReload: () => Promise<void> }) {
  const tokens = useTokens();
  const context = useContext(NativeModuleContext);
  const [draft, setDraft] = useState<Partial<LogConfig>>({});
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [component, setComponent] = useState("luxipanel");
  const [policyDraft, setPolicyDraft] = useState<Policy | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const hint = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText(text)}</Text>;
  const heading = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{text}</Text>;
  if (!setup?.config) return <View style={{ gap: 10 }}><Text style={{ color: tokens.textMuted }}>{error || nativeText("Cargando…")}</Text><Button variant="secondary" label={nativeText("Actualizar")} onPress={() => void onReload()} /></View>;

  const config: LogConfig = { ...setup.config, ...draft };
  const saved = setup.config.repairPolicies?.[component === "luxipanel" ? component : `${setup.policyPrefix}${component}`];
  const policy = policyDraft ?? { enabled: saved?.enabled ?? false, severities: saved?.severities ?? ALL };
  const agents = setup.agents ?? [], providers = setup.providers ?? [];
  const provider = config.providerId || agents.find(agent => agent.id === config.agentId)?.providerId || "";
  const models = [...new Set([providers.find(item => item.id === provider)?.model, ...agents.filter(agent => agent.providerId === provider).map(agent => agent.model), config.model])].filter((model): model is string => !!model);
  const set = (patch: Partial<LogConfig>) => setDraft(old => ({ ...old, ...patch }));
  const save = async () => {
    setBusy(true);
    const response = await callServerApi(panelId, token, "PUT", "/api/module-dev/logs/config", { ...config, automation: { component, ...policy } });
    setBusy(false);
    if (!response.ok) { setMessage(response.error || nativeText("No se pudo completar la operación")); return; }
    await onReload();
    clearSavedChanges(panelId);
    setDraft({}); setNumbers({}); setPolicyDraft(null);
    setMessage(nativeText("Configuración guardada"));
  };
  const pick = (label: string, value: string, options: [string, string][], onChange: (value: string) => void) =>
    <Field label={nativeText(label)}><Select accessibilityLabel={nativeText(label)} value={value} onChange={onChange} options={options.map(([id, text]) => ({ value: id, label: text }))} /></Field>;
  const LIMITS: Record<string, [string, number, number]> = {
    tokenBudget: ["Presupuesto de tokens", 1000, 2_000_000], timeoutMinutes: ["Tiempo máximo (minutos)", 1, 120], concurrency: ["Reparaciones simultáneas", 1, 4],
    retentionDays: ["Retención (días)", 1, 365], maxStorageMiB: ["Límite de eventos (MiB)", 16, 4096],
  };
  const wrong = Object.entries(numbers).some(([key, text]) => !/^\d+$/.test(text) || Number(text) < LIMITS[key][1] || Number(text) > LIMITS[key][2]);
  const number = (key: "tokenBudget" | "timeoutMinutes" | "concurrency" | "retentionDays" | "maxStorageMiB") => <Field key={key} label={nativeText(LIMITS[key][0])} hint={`${LIMITS[key][1]} – ${LIMITS[key][2]}`}>
    <Input value={numbers[key] ?? String(config[key])} keyboardType="number-pad" onChangeText={text => { setNumbers(old => ({ ...old, [key]: text })); set({ [key]: Number(text) }); }} />
  </Field>;
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 4 }}>{heading(nativeText("Logs y agente IA"))}{hint("El agente trabaja en una copia aislada del código. Configura el asistente y GitHub en el servidor local del panel.")}</View>
    <View style={{ gap: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 12 }}>
      {pick("Componente", component, (setup.components ?? ["luxipanel"]).map(id => [id, id === "luxipanel" ? "LUXIPANEL" : id]), next => { setComponent(next); setPolicyDraft(null); })}
      <Checkbox value={policy.enabled} label={nativeText("Reparación automática")} onChange={enabled => setPolicyDraft({ ...policy, enabled })} />
      {hint("Inicia reparaciones nuevas con límites de tiempo y tokens. Los aportes requieren revisión y la instalación es manual.")}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>{ALL.map(item => <Checkbox key={item} value={policy.severities.includes(item)} label={nativeText(SEVERITIES[item])} onChange={on => setPolicyDraft({ ...policy, severities: toggled(policy.severities, item, on) })} />)}</View>
    </View>
    {pick("Agente IA", config.agentId, [["", nativeText("Seleccionar agente")], ...agents.map((agent): [string, string] => [agent.id, agent.name])], agentId => set({ agentId }))}
    {pick("Proveedor IA", config.providerId, [["", nativeText("Usar el proveedor del agente")], ...providers.filter(item => item.ready).map((item): [string, string] => [item.id, item.id])], providerId => set({ providerId, model: "" }))}
    {pick("Modelo", config.model, [["", nativeText("Usar modelo predeterminado")], ...models.map((model): [string, string] => [model, model])], model => set({ model }))}
    {pick("Razonamiento", config.effort, Object.entries(EFFORTS).map(([id, text]) => [id, nativeText(text)]), effort => set({ effort }))}
    <Field label={nativeText("ID de modelo personalizado (opcional)")}><Input value={config.model} onChangeText={model => set({ model })} maxLength={128} autoCapitalize="none" autoCorrect={false} /></Field>
    {pick("Permisos de escritura", config.approvalMode, [["auto", nativeText("Automático dentro del worktree")], ["manual", nativeText("Aprobar cada escritura desde Logs")]], approvalMode => set({ approvalMode }))}
    <Field label={nativeText("Instrucciones para el agente")}><Input value={config.instructions} onChangeText={instructions => set({ instructions })} multiline maxLength={12000} style={{ minHeight: 96 }} /></Field>
    {number("tokenBudget")}{number("timeoutMinutes")}{number("concurrency")}
    {heading(`GitHub · ${setup.repository ?? ""}`)}
    {pick("Credencial GitHub", config.credentialId, [["", nativeText(setup.authenticated ? "Sesión de GitHub CLI del panel" : "GitHub CLI sin sesión configurada")], ...(setup.credentials ?? []).map((item): [string, string] => [item.id, item.label])], credentialId => set({ credentialId }))}
    <Field label={nativeText("Rama base")} hint={nativeText(DELIVERY_HINT)}><Input value={config.baseBranch} onChangeText={baseBranch => set({ baseBranch })} maxLength={128} placeholder={nativeText("Rama predeterminada de GitHub")} autoCapitalize="none" autoCorrect={false} /></Field>
    {Object.entries(CHECKS).map(([id, label]) => <Checkbox key={id} value={config.checks.includes(id)} label={nativeText(label)} onChange={on => set({ checks: toggled(config.checks, id, on) })} />)}
    {heading(nativeText("Recogida y almacenamiento"))}
    <Checkbox value={config.enabled} label={nativeText("Recoger errores y advertencias")} onChange={enabled => set({ enabled })} />
    {number("retentionDays")}{number("maxStorageMiB")}
    {setup.issues?.length ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      {setup.issues.map(issue => <Text key={issue} style={{ color: tokens.textSecondary, fontSize: 12 }}>{issue}</Text>)}
      {context?.openModule ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" variant="secondary" label={nativeText("Configurar asistente IA")} onPress={() => context.openModule?.("assistant")} />
        <Button size="sm" variant="secondary" label={nativeText("Configurar credenciales Git")} onPress={() => context.openModule?.("files")} />
      </View> : null}
    </View></InfoBox> : null}
    {message ? <Text accessibilityRole="alert" style={{ color: tokens.textMuted, fontSize: 12 }}>{message}</Text> : null}
    <Button label={nativeText(busy ? "Guardando…" : "Guardar configuración")} loading={busy} disabled={wrong || !config.checks.length || !policy.severities.length} onPress={() => void save()} />
  </View>;
}
