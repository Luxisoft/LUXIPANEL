import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { runServerMutation } from "../../../hooks/useServerApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { Section, useModuleKit, useModuleText } from "../module-kit";
import { SUSTAINED, watchdogBody, watchdogForm, type WatchdogConfig, type WatchdogForm, type WatchdogStatus } from "./monitor-types";

type Answer = { config: WatchdogConfig; status: WatchdogStatus };

/** One form for the card and its settings page. It can reboot the server, so enabling it is always confirmed. */
export function useWatchdog(panelId: string, token: string, admin: boolean) {
  const kit = useModuleKit(), { t, notify, ask } = kit;
  const [answer, setAnswer] = useState<Answer | null>(null), [form, setForm] = useState<WatchdogForm | null>(null), [error, setError] = useState(""), [saving, setSaving] = useState(false);
  const edited = useRef(false);
  const accept = useCallback((next: Answer) => { setAnswer(next); if (!edited.current) setForm(watchdogForm(next.config)); }, []);
  const load = useCallback(async () => {
    const response = await callServerApi(panelId, token, "GET", "/api/monitor/watchdog").catch(() => null), data = response?.ok ? unwrap<Answer>(response) : null;
    if (data?.config) { accept(data); setError(""); } else setError(t("No se pudo cargar la configuración del watchdog"));
  }, [panelId, token, accept, t]);
  const patch = (change: Partial<WatchdogForm>) => { edited.current = true; setForm(previous => previous && { ...previous, ...change }); };
  const send = async (body: WatchdogConfig) => {
    setSaving(true);
    let data: Answer | null = null;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, "PUT", "/api/monitor/watchdog", body); data = unwrap<Answer>(response); return response; });
    setSaving(false);
    if (!outcome.ok) throw new Error(outcome.error ?? t("No se pudo guardar la configuración"));
    edited.current = false;
    if ((data as Answer | null)?.config) accept(data!); else await load();
    notify(t("Configuración guardada"));
  };
  const save = async () => {
    // Without the stored configuration a save would replace it blindly.
    if (!admin || !answer || !form || saving) return;
    const body = watchdogBody(form, answer.config);
    if (body === "threshold") { notify(t("0 para desactivar este umbral."), true); return; }
    if (body === "limits") { notify(t("Revisa los límites del intervalo, la espera tras arranque y el tiempo entre reinicios."), true); return; }
    if (body.enabled) { ask({ title: t("¿Activar reinicio automático?"), message: t("El servidor se reiniciará automáticamente cuando se superen los umbrales de forma sostenida. ¿Continuar?"), confirm: t("Activar"), run: () => send(body) }); return; }
    await send(body).catch(cause => notify(cause instanceof Error ? cause.message : t("No se pudo guardar la configuración"), true));
  };
  return { answer, form, patch, save, saving, error, load, admin, overlays: kit.overlays };
}
type Watchdog = ReturnType<typeof useWatchdog>;

function NumberField({ label, hint, value, onChange, disabled }: { label: string; hint: string; value: string; onChange: (value: string) => void; disabled: boolean }) {
  return <Field label={label} hint={hint}><Input value={value} editable={!disabled} onChangeText={text => onChange(text.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="—" maxLength={4} accessibilityLabel={label} /></Field>;
}

export function WatchdogCard({ watchdog }: { watchdog: Watchdog }) {
  const { t, tokens, language } = useModuleText();
  const { answer, form, patch, save, saving, error, load, admin } = watchdog, visible = useNativeModuleVisible();
  useEffect(() => { if (visible) void load(); }, [load, visible]);
  const running = !!answer?.config.enabled && !!answer.status?.active, last = answer?.status?.lastTriggeredAt, reason = answer?.status?.lastReason;
  const minutes = (seconds: number) => ({ 60: t("1 minuto"), 120: t("2 minutos"), 300: t("5 minutos"), 600: t("10 minutos"), 1800: t("30 minutos") }[seconds] ?? String(seconds));
  return <Section title={t("Reinicio automático por recursos")} hint={t("Reinicia el servidor automáticamente si la CPU o la RAM superan un umbral de forma sostenida.")}
    right={answer ? <StatusBadge label={running ? t("Activo") : t("Inactivo")} tone={running ? "success" : "neutral"} /> : null}>
    {error ? <View style={{ gap: 8 }}><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(error)}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => void load()} /></View> : null}
    {form ? <>
      <Checkbox value={form.enabled} disabled={!admin} onChange={enabled => patch({ enabled })} label={t("Activar reinicio automático")} />
      <NumberField label={t("Umbral de CPU (%)")} hint={t("0 para desactivar este umbral.")} value={form.cpu} disabled={!admin} onChange={cpu => patch({ cpu })} />
      <NumberField label={t("Umbral de RAM (%)")} hint={t("0 para desactivar este umbral.")} value={form.mem} disabled={!admin} onChange={mem => patch({ mem })} />
      <Field label={t("Muestras consecutivas")} hint={t("Lecturas seguidas por encima del umbral antes de reiniciar (evita falsos positivos).")}>
        <View pointerEvents={admin ? "auto" : "none"} style={{ opacity: admin ? 1 : 0.5 }}><Select accessibilityLabel={t("Muestras consecutivas")} value={form.sustained} onChange={sustained => patch({ sustained })} options={SUSTAINED.map(value => ({ value: String(value), label: minutes(value) }))} /></View></Field>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Último disparo:")} {last ? `${new Date(last * 1000).toLocaleString(language)}${reason ? ` (${reason})` : ""}` : t("Nunca")}</Text>
      <InfoBox tone="warn">{t("Advertencia: esto reiniciará el servidor completo. Úsalo con cuidado.")}</InfoBox>
      {admin ? <Button label={t("Guardar")} loading={saving} onPress={() => void save()} /> : <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Solo los administradores pueden cambiar esta configuración.")}</Text>}
    </> : null}
  </Section>;
}

/** Settings page: limits of the automatic restart and the RAM limit for new AI agents. */
export function WatchdogSettings({ panelId, token, watchdog }: { panelId: string; token: string; watchdog: Watchdog }) {
  const { t, tokens, notify, overlays } = useModuleKit();
  const { form, patch, save, saving, error, load, admin } = watchdog;
  const [memory, setMemory] = useState(""), [usage, setUsage] = useState(""), [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false);
  const note = { color: tokens.textMuted, fontSize: 12, lineHeight: 17 } as const;
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let current = true;
    void callServerApi(panelId, token, "GET", "/api/monitor/assistant-admission").then(response => {
      const value = response.ok ? unwrap<{ config?: { memPercent?: number } }>(response)?.config?.memPercent : undefined;
      if (current && value !== undefined) { setMemory(String(value)); setLoaded(true); }
    }).catch(() => {});
    void callServerApi(panelId, token, "GET", "/api/monitor/system").then(response => { const value = response.ok ? unwrap<{ memory?: { usagePercent?: string | number } }>(response)?.memory?.usagePercent : undefined; if (current && value !== undefined) setUsage(String(value)); }).catch(() => {});
    return () => { current = false; };
  }, [panelId, token]);
  const saveMemory = async () => {
    const memPercent = Number(memory);
    if (!Number.isInteger(memPercent) || memPercent < 50 || memPercent > 90) { notify(t("Introduce un número entero entre 50 y 90."), true); return; }
    setBusy(true);
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "PUT", "/api/monitor/assistant-admission", { memPercent }));
    setBusy(false);
    notify(outcome.ok ? t("Límite de agentes guardado") : outcome.error ?? t("No se pudo guardar el límite"), !outcome.ok);
  };
  return <View style={{ gap: 16 }}>
    <Section title={t("Protección del reinicio automático")} hint={t("Complementa los umbrales de CPU y RAM de la tarjeta «Reinicio automático». Solo un administrador puede guardar cambios.")}>
      {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(error)}</Text> : null}
      {form ? <>
        <NumberField label={t("Comprobar cada (segundos)")} hint={t("Entre 5 y 300 segundos.")} value={form.interval} disabled={!admin} onChange={interval => patch({ interval })} />
        <NumberField label={t("Esperar después de arrancar (minutos)")} hint={t("Evita un ciclo de reinicios durante el arranque.")} value={form.grace} disabled={!admin} onChange={grace => patch({ grace })} />
        <NumberField label={t("Tiempo mínimo entre reinicios (minutos)")} hint={t("Se conserva aunque el servidor se reinicie.")} value={form.cooldown} disabled={!admin} onChange={cooldown => patch({ cooldown })} />
        <Button label={t("Guardar protección")} disabled={!admin} loading={saving} onPress={() => void save()} />
        <Text style={note}>{t("Al guardar se aplica la configuración completa del reinicio automático, incluidos los umbrales de la tarjeta.")}</Text>
      </> : null}
    </Section>
    <Section title={t("Admisión de agentes IA")} hint={t("Permite iniciar varios agentes mientras la RAM del servidor esté por debajo del umbral. Los builds y despliegues siguen en serie.")}>
      <NumberField label={t("Límite de RAM para nuevos agentes (%)")} hint={usage ? `${t("RAM actual")}: ${usage}%` : ""} value={memory} disabled={!admin || !loaded} onChange={setMemory} />
      <Button label={t("Guardar límite")} disabled={!admin || !loaded} loading={busy} onPress={() => void saveMemory()} />
    </Section>
    {overlays}
  </View>;
}
