import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { runServerMutation } from "../../../hooks/useServerApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { useModuleText } from "../module-kit";
import { TextField } from "./PolicyFields";
import { PLAN_NAMES, QUOTAS, accountBody, accountForm, accountProblem, quotaRange, toggle, withPlan, type Account, type Defaults, type Plan, type Quota } from "./hosting-types";

type Tab = "account" | "resources" | "security";
// Parts of the panel itself, never granted to an account.
const HIDDEN = new Set(["admin", "modules", "search", "server-switcher", "notifications", "hosting"]);

export function useHostingLabels() {
  const { t } = useModuleText();
  const plans: Record<string, string> = { basic: t("Básico"), pro: "Pro", business: t("Empresa"), custom: t("Personalizado") };
  const quotas: Record<Quota, string> = { diskQuotaMb: t("Disco (MB)"), bandwidthQuotaMb: t("Ancho de banda (MB)"), maxDomains: t("Dominios"), maxEmailAccounts: t("Cuentas email"), maxDatabases: t("Bases de datos"), maxSubUsers: t("Sub-usuarios") };
  return { plans, quotas, planOptions: PLAN_NAMES.map(value => ({ value, label: plans[value] })) };
}

/** One form with three tabs, to create an account or to edit it. */
export function AccountDrawer({ panelId, token, account, defaults, onClose, onSaved }: { panelId: string; token: string; account: Account | null; defaults: Defaults; onClose: () => void; onSaved: () => void | Promise<void> }) {
  const { t, tokens, language } = useModuleText(), labels = useHostingLabels(), creating = !account;
  const [tab, setTab] = useState<Tab>("account"), [form, setForm] = useState(() => accountForm(account, defaults));
  const [plans, setPlans] = useState<Plan[] | null>(null), [planError, setPlanError] = useState(""), [modules, setModules] = useState<{ id: string; name?: string }[] | null>(null), [retrying, setRetrying] = useState(false);
  const patch = (change: Partial<typeof form>) => setForm(previous => ({ ...previous, ...change }));
  const loadPlans = useCallback(async () => {
    const response = await callServerApi(panelId, token, "GET", "/api/roles/templates").catch(() => null), list = response?.ok ? unwrap<Plan[]>(response) : null;
    if (Array.isArray(list)) { setPlans(list); setPlanError(""); } else setPlanError(response?.error ?? t("No se pudo cargar la configuración"));
  }, [panelId, token, t]);
  useEffect(() => {
    let current = true;
    void loadPlans();
    void callServerApi(panelId, token, "GET", "/api/modules/installed").then(response => { const list = response.ok ? unwrap<{ id: string; name?: string }[]>(response) : null; if (current && Array.isArray(list)) setModules(list.filter(module => !HIDDEN.has(module.id))); }).catch(() => {});
    return () => { current = false; };
  }, [loadPlans, panelId, token]);
  const plan = plans?.find(item => item.id === form.templateId), linked = !!form.templateId;
  const save = async () => {
    const problem = accountProblem(form, creating, plan);
    if (problem) {
      setTab(problem.tab);
      if (problem.field === "username") throw new Error(t("El usuario debe empezar por letra y tener entre 3 y 32 caracteres: minúsculas, números, - y _."));
      if (problem.field === "password") throw new Error(t("La contraseña debe tener al menos 8 caracteres."));
      const { min, max } = quotaRange(problem.field, plan);
      throw new Error(Number.isFinite(max) ? t("{field}: el valor debe estar entre {min} y {max}.", { field: labels.quotas[problem.field], min, max }) : t("{field}: el valor mínimo es {min}.", { field: labels.quotas[problem.field], min }));
    }
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, creating ? "POST" : "PUT", creating ? "/api/hosting/accounts" : `/api/hosting/accounts/${account.id}`, accountBody(form, creating)));
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error desconocido"));
    onClose(); await onSaved();
  };
  const reconcile = async () => {
    setRetrying(true);
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", `/api/hosting/accounts/${account!.id}/reconcile`, {}));
    setRetrying(false);
    if (!outcome.ok) { setPlanError(outcome.error ?? t("No se pudo cargar la configuración")); return; }
    onClose(); await onSaved();
  };
  const muted = { color: tokens.textMuted, fontSize: 12, lineHeight: 17 } as const;
  const fixed = (label: string, value: string | undefined, hint: string) => <View style={{ gap: 3 }}><Text style={{ ...muted, fontWeight: "600" }}>{label}</Text><Text selectable style={{ color: tokens.textPrimary, fontSize: 13, fontFamily: "monospace" }}>{value || "—"}</Text><Text style={muted}>{hint}</Text></View>;
  return <FormDrawer visible title={account ? t("Editar: {username}", { username: account.username }) : t("Nueva cuenta de hosting")} language={language} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={creating ? t("Crear cuenta") : t("Guardar cambios")} onSubmit={save} />}>
    <SegmentedControl items={[{ key: "account", label: t("Cuenta") }, { key: "resources", label: t("Recursos") }, { key: "security", label: t("Módulos y seguridad") }]} value={tab} onChange={key => setTab(key as Tab)} scroll />
    {tab === "account" ? <>
      <TextField label={t("Usuario *")} hint={t("Solo minúsculas, números, - y _")} value={form.username} onChange={username => patch({ username })} editable={creating} maxLength={32} placeholder={t("clienteejemplo")} />
      {/* The password of an existing account changes in its own drawer. */}
      {creating ? <TextField label={t("Contraseña *")} value={form.password} onChange={password => patch({ password })} secureTextEntry secureToggle maxLength={128} placeholder={t("mínimo 8 caracteres")} /> : null}
      <TextField label={t("Nombre")} value={form.displayName} onChange={displayName => patch({ displayName })} maxLength={128} placeholder={t("Empresa S.A.")} />
      <TextField label="Email" value={form.email} onChange={email => patch({ email })} keyboardType="email-address" placeholder="admin@empresa.com" />
      <Field label={t("Planes de hosting")}>
        {/* A linked account cannot go back to an individual configuration. */}
        <Select accessibilityLabel={t("Planes de hosting")} disabled={!plans} value={form.templateId} onChange={id => setForm(previous => withPlan(previous, plans?.find(item => item.id === id)))}
          options={[...(account?.templateId ? [] : [{ value: "", label: t("Configuración individual") }]), ...(plans ?? []).map(item => ({ value: item.id, label: `${item.name} · v${item.revision}` })), ...(plans && linked && !plan ? [{ value: form.templateId, label: form.templateId }] : [])]} />
      </Field>
      {planError ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(planError, language)}</Text> : null}
      {account?.templateId ? <View style={{ gap: 8 }}>{account.policyState ? <Text style={muted}>{account.policyState === "pending" ? t("Aplicación pendiente") : t("Aplicado")}</Text> : null}<Button size="sm" variant="secondary" loading={retrying} label={t("Reintentar aplicación")} onPress={() => void reconcile()} /></View> : null}
      <Field label={t("Plan")}><Select accessibilityLabel={t("Plan")} value={form.plan} onChange={value => patch({ plan: value })} options={labels.planOptions} /></Field>
      <Field label={t("Fecha de expiración")} hint={t("Dejar vacío para sin vencimiento")}><DateTimeField withTime={false} clearable={!account?.expiresAt} label={t("Fecha de expiración")} value={form.expiresAt ? new Date(`${form.expiresAt}T00:00:00`) : null}
        onChange={value => patch({ expiresAt: value ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}` : "" })} /></Field>
      {account ? <>{fixed(t("Grupo del tenant"), account.tenantGroup, t("Grupo Linux dedicado de la cuenta (solo lectura)."))}{fixed(t("Carpeta raíz (home)"), account.homeRoot, t("Raíz del tenant en el VPS (solo lectura)."))}</> : null}
    </> : tab === "resources" ? <>
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Límites de recursos")}</Text>
      {QUOTAS.map(key => <TextField key={key} numeric label={labels.quotas[key]} hint={plan && key !== "bandwidthQuotaMb" ? `≤ ${plan.limits[key]}` : undefined} value={form[key]} onChange={value => patch({ [key]: value })} />)}
    </> : <>
      <View style={{ gap: 10 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Módulos permitidos")}</Text><Text style={muted}>{t("Define los módulos del panel a los que tendrá acceso este cliente.")}</Text>
        {modules ? modules.map(module => <Checkbox key={module.id} disabled={linked} label={module.name || module.id} value={form.allowedModules.includes(module.id)} onChange={on => patch({ allowedModules: toggle(form.allowedModules, module.id, on) })} />) : <Text style={muted}>{t("Cargando módulos…")}</Text>}</View>
      <View style={{ gap: 6 }}><Checkbox disabled={linked} label={t("Aislar shell (chroot)")} value={form.jailEnabled} onChange={jailEnabled => patch({ jailEnabled })} /><Text style={muted}>{t("Confina la terminal/SSH de esta cuenta a su carpeta (jaula chroot).")}</Text></View>
      <TextField multiline label={t("Notas internas")} value={form.notes} onChange={notes => patch({ notes })} maxLength={1000} placeholder={t("Observaciones opcionales…")} />
    </>}
  </FormDrawer>;
}
