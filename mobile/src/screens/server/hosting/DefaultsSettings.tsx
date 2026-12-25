import React, { useEffect, useRef, useState } from "react";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { runServerMutation } from "../../../hooks/useServerApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { Section, useModuleText } from "../module-kit";
import { useHostingLabels } from "./AccountDrawer";
import { TextField } from "./PolicyFields";
import { QUOTAS, quotaRange, type Defaults, type Quota } from "./hosting-types";

type Form = Record<Quota, string> & { plan: string; jailEnabled: boolean; modules: string };
const toForm = (value: Defaults): Form => ({ ...(Object.fromEntries(QUOTAS.map(key => [key, String(value[key])])) as Record<Quota, string>), plan: value.plan, jailEnabled: value.jailEnabled, modules: (value.allowedModules ?? []).join(", ") });

/** Values offered in the form of a new account. */
export function DefaultsSettings({ panelId, token, defaults, loadError, onSaved }: { panelId: string; token: string; defaults: Defaults | null; loadError: string | null; onSaved: (value: Defaults) => void }) {
  const { t, tokens, language } = useModuleText(), labels = useHostingLabels();
  const [form, setForm] = useState<Form | null>(() => defaults && toForm(defaults)), [status, setStatus] = useState({ text: "", failed: false }), [busy, setBusy] = useState(false);
  const edited = useRef(false);
  useEffect(() => { if (defaults && !edited.current) setForm(toForm(defaults)); }, [defaults]);
  const patch = (change: Partial<Form>) => { edited.current = true; setForm(previous => previous && { ...previous, ...change }); };
  const save = async () => {
    if (!form) return;
    const wrong = QUOTAS.find(key => { const value = Number(form[key]); return !form[key].trim() || !Number.isInteger(value) || value < quotaRange(key).min; });
    if (wrong) { setStatus({ text: t("{field}: el valor mínimo es {min}.", { field: labels.quotas[wrong], min: quotaRange(wrong).min }), failed: true }); return; }
    const body = { plan: form.plan, ...Object.fromEntries(QUOTAS.map(key => [key, Number(form[key])])), jailEnabled: form.jailEnabled, allowedModules: form.modules.split(",").map(id => id.trim()).filter(Boolean) } as Defaults;
    setBusy(true);
    let saved: Defaults | undefined;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, "PUT", "/api/hosting/defaults", body); saved = unwrap<Defaults>(response) ?? undefined; return response; });
    setBusy(false);
    if (!outcome.ok) { setStatus({ text: outcome.error ?? t("No se pudieron guardar los valores."), failed: true }); return; }
    edited.current = false; onSaved(saved?.plan ? saved : body); setStatus({ text: t("Valores guardados en el servidor activo."), failed: false });
  };
  const text = status.text || (!form && loadError ? loadError : "");
  return <Section title={t("Valores para nuevas cuentas")} hint={t("Se guardan en el servidor activo. No modifican cuentas existentes.")}>
    {form ? <>
      <Field label={t("Plan")}><Select accessibilityLabel={t("Plan")} value={form.plan} onChange={plan => patch({ plan })} options={labels.planOptions} /></Field>
      {QUOTAS.map(key => <TextField key={key} numeric label={key === "maxEmailAccounts" ? t("Correos") : key === "maxSubUsers" ? t("Subusuarios") : labels.quotas[key]} value={form[key]} onChange={value => patch({ [key]: value })} />)}
      <Checkbox label={t("Activar jaula por defecto")} value={form.jailEnabled} onChange={jailEnabled => patch({ jailEnabled })} />
      <TextField label={t("Módulos predeterminados (IDs separados por comas)")} value={form.modules} onChange={modules => patch({ modules })} placeholder="files, databases" />
      <Button label={t("Guardar valores")} loading={busy} onPress={() => void save()} />
    </> : null}
    {text ? <Text accessibilityLiveRegion="polite" style={{ color: status.failed || !form ? tokens.danger : tokens.success, fontSize: 12 }}>{localizeServerError(text, language)}</Text> : null}
  </Section>;
}
