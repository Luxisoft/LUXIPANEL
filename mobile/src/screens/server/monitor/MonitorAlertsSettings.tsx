import React, { useCallback, useContext, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { runServerMutation } from "../../../hooks/useServerApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { Section, useModuleKit } from "../module-kit";

type Rule = { id: number; name: string; metric: string; operator: string; threshold: number; sustainedSamples: number; enabled: boolean; mutedUntil?: string | null; firing?: boolean };
type AlertEvent = { id: number; ruleId: number; state: "firing" | "resolved"; triggerValue: number; firedAt: string };
const SYMBOLS: Record<string, string> = { gt: ">", gte: "≥", lt: "<", lte: "≤" };
const EMPTY = { id: 0, name: "", metric: "cpu_usage_percent", operator: "gt", threshold: "", samples: "3" };

export function MonitorAlertsSettings({ panelId, token }: { panelId: string; token: string }) {
  const { t, tokens, language, ask, overlays } = useModuleKit();
  const module = useContext(NativeModuleContext);
  const [rules, setRules] = useState<Rule[] | null>(null), [events, setEvents] = useState<AlertEvent[] | null>(null), [form, setForm] = useState(EMPTY), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  const metrics: Record<string, string> = { cpu_usage_percent: t("CPU %"), memory_usage_percent: t("RAM %"), disk_usage_percent: t("Disco %"), load_avg_1m: t("Carga 1 min"), load_avg_5m: t("Carga 5 min"), rx_bytes_per_sec: t("Red recibida B/s"), tx_bytes_per_sec: t("Red enviada B/s") };
  const load = useCallback(async () => {
    const [list, recent] = await Promise.all(["/api/monitor/alerts/rules", "/api/monitor/alerts/events?limit=10"].map(path => callServerApi(panelId, token, "GET", path).catch(() => null)));
    const data = list?.ok ? unwrap<Rule[] | { items?: Rule[] }>(list) : null, found = Array.isArray(data) ? data : data?.items;
    if (found) { setRules([...found].sort((a, b) => a.name.localeCompare(b.name))); setStatus(""); } else setStatus(list?.error ?? t("No se pudieron cargar las reglas."));
    const history = recent?.ok ? unwrap<AlertEvent[]>(recent) : null;
    if (Array.isArray(history)) setEvents(history);
  }, [panelId, token, t]);
  useEffect(() => { void load(); }, [load]);
  const request = async (method: "POST" | "PUT" | "DELETE", id: number, failure: string, body?: unknown) => {
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, method, `/api/monitor/alerts/rules${id ? `/${id}` : ""}`, body));
    if (!outcome.ok) throw new Error(outcome.error ?? failure);
    await load();
  };
  const attempt = async (run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setStatus("");
    try { await run(); } catch (cause) { setStatus(cause instanceof Error ? cause.message : t("No se pudo guardar la regla.")); } finally { setBusy(false); }
  };
  const submit = () => {
    const name = form.name.trim(), threshold = Number(form.threshold.replace(",", ".")), sustainedSamples = Number(form.samples);
    if (name.length < 2 || !form.threshold.trim() || !Number.isFinite(threshold) || !Number.isInteger(sustainedSamples) || sustainedSamples < 1 || sustainedSamples > 60) { setStatus(t("Revisa el nombre, el umbral y las muestras consecutivas.")); return; }
    void attempt(async () => { await request(form.id ? "PUT" : "POST", form.id, t("No se pudo guardar la regla."), { name, metric: form.metric, operator: form.operator, threshold, sustainedSamples }); setForm(EMPTY); });
  };
  const update = (rule: Rule, patch: Record<string, unknown>) => void attempt(() => request("PUT", rule.id, t("No se pudo guardar la regla."), patch));
  const remove = (rule: Rule) => ask({ title: t("Eliminar regla"), message: t("¿Eliminar la regla «{name}»?", { name: rule.name }), confirm: t("Eliminar"), run: async () => { await request("DELETE", rule.id, t("No se pudo eliminar la regla.")); if (form.id === rule.id) setForm(EMPTY); } });
  const later = (hours: number) => ({ mutedUntil: new Date(Date.now() + hours * 3600_000).toISOString() });
  const date = (value: string) => new Date(value).toLocaleString(language), muted = { color: tokens.textMuted, fontSize: 12, lineHeight: 17 } as const;
  return <View style={{ gap: 14 }}>
    <Section title={t("Reglas de alerta")} hint={t("Configura umbrales para el servidor conectado. Silenciar una regla detiene sus avisos, pero conserva su evaluación y sus eventos.")}>
      <Field label={t("Nombre")}><Input value={form.name} maxLength={128} onChangeText={name => setForm({ ...form, name })} placeholder={t("CPU alta")} accessibilityLabel={t("Nombre")} /></Field>
      <Field label={t("Métrica")}><Select accessibilityLabel={t("Métrica")} value={form.metric} onChange={metric => setForm({ ...form, metric })} options={Object.entries(metrics).map(([value, label]) => ({ value, label }))} /></Field>
      <Field label={t("Condición")}><Select accessibilityLabel={t("Condición")} value={form.operator} onChange={operator => setForm({ ...form, operator })} options={[{ value: "gt", label: t("Mayor que (>)") }, { value: "gte", label: t("Mayor o igual (≥)") }, { value: "lt", label: t("Menor que (<)") }, { value: "lte", label: t("Menor o igual (≤)") }]} /></Field>
      <Field label={t("Umbral")}><Input value={form.threshold} onChangeText={threshold => setForm({ ...form, threshold })} keyboardType="decimal-pad" accessibilityLabel={t("Umbral")} /></Field>
      <Field label={t("Muestras consecutivas")}><Input value={form.samples} onChangeText={samples => setForm({ ...form, samples: samples.replace(/\D/g, "") })} keyboardType="number-pad" maxLength={2} accessibilityLabel={t("Muestras consecutivas")} /></Field>
      <View style={{ flexDirection: "row", gap: 8 }}><Button label={form.id ? t("Guardar regla") : t("Crear regla")} loading={busy} onPress={submit} />{form.id ? <Button variant="ghost" label={t("Cancelar edición")} onPress={() => setForm(EMPTY)} /> : null}</View>
      {status ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(status, language)}</Text> : <Text style={muted}>{!rules ? t("Cargando reglas...") : rules.length === 1 ? t("{count} regla en este servidor.", { count: 1 }) : t("{count} reglas en este servidor.", { count: rules.length })}</Text>}
      {rules && !rules.length ? <Text style={muted}>{t("Sin reglas. Crea una para recibir avisos cuando un recurso supere su umbral.")}</Text> : null}
      {(rules ?? []).map(rule => {
        const silent = !!rule.mutedUntil && Date.parse(rule.mutedUntil) > Date.now(), action = (label: string, onPress: () => void, danger = false) => <Button key={label} size="sm" variant={danger ? "danger" : "secondary"} disabled={busy} label={label} onPress={onPress} />;
        return <View key={rule.id} testID="alert-rule" style={{ gap: 8, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "700" }}>{rule.name}</Text><StatusBadge label={rule.firing ? t("Disparada") : rule.enabled ? t("Activa") : t("Pausada")} tone={rule.firing ? "danger" : rule.enabled ? "success" : "neutral"} /></View>
          <Text style={muted}>{metrics[rule.metric] ?? rule.metric} {SYMBOLS[rule.operator] ?? rule.operator} {rule.threshold} · {t("{count} muestras consecutivas", { count: rule.sustainedSamples })}</Text>
          {silent ? <Text style={{ color: tokens.warning, fontSize: 12 }}>{t("Avisos silenciados hasta {time}", { time: date(rule.mutedUntil!) })}</Text> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {action(t("Editar"), () => { setStatus(""); setForm({ id: rule.id, name: rule.name, metric: rule.metric, operator: rule.operator, threshold: String(rule.threshold), samples: String(rule.sustainedSamples) }); })}
            {action(rule.enabled ? t("Pausar") : t("Activar"), () => update(rule, { enabled: !rule.enabled }))}
            {silent ? action(t("Reanudar avisos"), () => update(rule, { mutedUntil: null })) : [action(t("Silenciar 1 h"), () => update(rule, later(1))), action(t("Silenciar 24 h"), () => update(rule, later(24)))]}
            {action(t("Eliminar"), () => remove(rule), true)}
          </View>
        </View>;
      })}
      <Text style={muted}>{t("Las reglas disparadas pueden enviarse a destinos configurados para el evento «alert.firing».")}</Text>
      {module?.openModule ? <Button size="sm" variant="ghost" label={t("Configurar destinatarios en Webhooks")} onPress={() => module.openModule!("webhooks")} /> : null}
    </Section>
    <Section title={t("Eventos recientes")}>
      {(events ?? []).slice(0, 10).map(event => <Text key={event.id} style={muted}>{date(event.firedAt)} · {rules?.find(rule => rule.id === event.ruleId)?.name ?? t("Regla {id}", { id: event.ruleId })} · {event.state === "firing" ? t("Disparada") : t("Resuelta")} · {event.triggerValue}</Text>)}
      {events && !events.length ? <Text style={muted}>{t("Sin eventos registrados.")}</Text> : null}
    </Section>
    {overlays}
  </View>;
}
