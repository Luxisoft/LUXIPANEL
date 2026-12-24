import React, { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap, type HttpMethod } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { runServerMutation } from "../../../hooks/useServerApi";
import { localizeServerError } from "../../../lib/server-error-localization";
import { withAlpha } from "../../../theme/colors";
import { useModuleKit } from "../module-kit";
import { CommandGroups, LinesField, PolicyMatrix, TextField } from "./PolicyFields";
import { PLAN_LIMITS, PLAN_SECURITY, planBody, planForm, planProblem, planSurfaces, type Plan, type PlanForm, type Policy, type PolicyCatalog } from "./hosting-types";

/** Reusable plans: the list with New, and the form of the chosen one. */
export function PlansDrawer({ panelId, token, onClose, onChanged }: { panelId: string; token: string; onClose: () => void; onChanged: () => void }) {
  const { t, tokens, language, ask, overlays } = useModuleKit();
  const [plans, setPlans] = useState<Plan[]>([]), [catalog, setCatalog] = useState<PolicyCatalog | null>(null), [ready, setReady] = useState<boolean | null>(null), [form, setForm] = useState<PlanForm | null>(null);
  const [status, setStatus] = useState({ text: "", failed: false }), [busy, setBusy] = useState(false);
  const read = useCallback(async <T,>(path: string): Promise<T> => { const response = await callServerApi(panelId, token, "GET", path); const data = response.ok ? unwrap<T>(response) : null; if (!data) throw new Error(response.error ?? t("No se pudo cargar la configuración")); return data; }, [panelId, token, t]);
  const load = useCallback(async () => {
    setStatus({ text: "", failed: false });
    try {
      const [list, permissions, capabilities] = await Promise.all([read<Plan[]>("/api/roles/templates"), read<PolicyCatalog>("/api/roles/permission-catalog"), read<Record<string, boolean>>("/api/roles/templates/capabilities")]);
      setPlans(list); setCatalog(permissions); setReady(["cpu", "memory", "processes", "jail", "disk"].every(key => !!capabilities[key]));
      setForm(previous => previous ?? planForm(list[0] ?? null));
    } catch (cause) { setStatus({ text: cause instanceof Error ? cause.message : String(cause), failed: true }); }
  }, [read]);
  useEffect(() => { void load(); }, [load]);
  const patch = (change: Partial<PlanForm>) => setForm(previous => previous && { ...previous, ...change });
  const permissions = (change: Partial<Policy>) => setForm(previous => previous && { ...previous, permissions: { ...previous.permissions, ...change } });
  const files = (change: Partial<Policy["fileAccess"]>) => permissions({ fileAccess: { ...form!.permissions.fileAccess, ...change } });
  const commands = (change: Partial<Policy["commandPolicy"]>) => permissions({ commandPolicy: { ...form!.permissions.commandPolicy, ...change } });
  const send = async <T,>(method: HttpMethod, path: string, body?: unknown): Promise<T | undefined> => {
    let data: T | undefined;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, method, path, body); data = unwrap<T>(response) ?? undefined; return response; });
    if (!outcome.ok) throw new Error(outcome.error ?? t("No se pudo guardar el plan."));
    return data;
  };
  const save = async () => {
    if (!form || !catalog || busy) return;
    if (form.name.trim().length < 2) { setStatus({ text: t("El nombre del plan debe tener al menos 2 caracteres."), failed: true }); return; }
    const problem = planProblem(form);
    if (problem) { setStatus({ text: t("Revisa {p0}.", { p0: t(problem) }), failed: true }); return; }
    setBusy(true); setStatus({ text: t("Guardando…"), failed: false });
    try {
      const result = await send<Plan & { template?: Plan; accounts?: { state: string }[] }>(form.id ? "PUT" : "POST", `/api/roles/templates${form.id ? `/${encodeURIComponent(form.id)}` : ""}`, planBody(form, catalog));
      const saved = result?.template ?? result;
      if (saved?.id) { setPlans(previous => previous.some(plan => plan.id === saved.id) ? previous.map(plan => plan.id === saved.id ? saved : plan) : [...previous, saved]); setForm(planForm(saved)); } else await load();
      setStatus({ text: result?.accounts?.some(account => account.state !== "ready") ? t("Aplicación pendiente") : t("Guardado"), failed: false });
      onChanged();
    } catch (cause) { setStatus({ text: cause instanceof Error ? cause.message : String(cause), failed: true }); } finally { setBusy(false); }
  };
  const remove = () => ask({ title: t("Eliminar {p0}", { p0: form!.name }), message: t("Eliminar este plan. El servidor rechazará la operación si lo utiliza alguna cuenta."), confirm: t("Eliminar"), run: async () => {
    const id = form!.id!; await send("DELETE", `/api/roles/templates/${encodeURIComponent(id)}`);
    const left = plans.filter(plan => plan.id !== id); setPlans(left); setForm(planForm(left[0] ?? null)); setStatus({ text: "", failed: false }); onChanged();
  } });
  const muted = { color: tokens.textMuted, fontSize: 12, lineHeight: 17 } as const;
  const number = ([key, label]: [string, string, number, number]) => <TextField key={key} numeric decimal={key === "sessionHours"} label={t(label)} value={form!.numbers[key]} onChange={value => patch({ numbers: { ...form!.numbers, [key]: value } })} />;
  const pick = (plan: Plan | null) => { if (!busy) { setForm(planForm(plan)); setStatus({ text: "", failed: false }); } };
  return <FormDrawer visible title={t("Planes de hosting")} language={language} onClose={onClose} footer={form && catalog ? <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
    <Button variant="danger" label={t("Eliminar")} disabled={!form.id || busy} onPress={remove} /><Button label={t("Guardar")} loading={busy} onPress={() => void save()} />
  </View> : undefined}>
    <Text style={muted}>{t("Cada cuenta conserva su grupo propio. Los cambios del plan se aplican a las cuentas vinculadas; los ajustes individuales solo pueden restringirlo.")}</Text>
    <Button variant="secondary" label={t("Nuevo plan")} disabled={!catalog || busy} onPress={() => pick(null)} />
    <View style={{ gap: 8 }}>{plans.map(plan => { const on = plan.id === form?.id; return <Pressable key={plan.id} accessibilityRole="button" accessibilityLabel={plan.name} accessibilityState={{ selected: on }} onPress={() => pick(plan)} style={{ borderWidth: 1, borderColor: on ? tokens.brand : tokens.border, backgroundColor: on ? withAlpha(tokens.brand, 0.08) : "transparent", borderRadius: 8, padding: 12 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 14 }}>{plan.name}</Text><Text style={{ ...muted, fontFamily: "monospace" }}>v{plan.revision}</Text></Pressable>; })}</View>
    {ready === null ? null : <Text style={{ ...muted, ...(ready ? {} : { color: tokens.warning }) }}>{ready ? t("Aplicado") : t("El servidor necesita cgroups v2, Jailkit y cuotas de proyecto activas para vincular cuentas.")}</Text>}
    {status.text ? <Text accessibilityRole={status.failed ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ color: status.failed ? tokens.danger : tokens.textMuted, fontSize: 12 }}>{localizeServerError(status.text, language)}</Text> : null}
    {status.failed && !catalog ? <Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => void load()} /> : null}
    {form && catalog ? <View key={form.id ?? "new"} pointerEvents={busy ? "none" : "auto"} style={{ gap: 14 }}>
      <TextField label={t("Nombre del plan")} value={form.name} onChange={name => patch({ name })} maxLength={100} />
      <Collapsible initiallyOpen title={t("Permisos por módulo")}><PolicyMatrix surfaces={planSurfaces(catalog)} catalog={catalog} policy={form.permissions} onChange={(field, ids) => permissions({ [field]: ids })} /></Collapsible>
      <Collapsible title={t("Límites de la cuenta")}><View style={{ gap: 12 }}>{PLAN_LIMITS.map(number)}</View></Collapsible>
      <Collapsible title={t("Rutas relativas a la cuenta, una por línea")}><View style={{ gap: 12 }}>
        <LinesField label={t("Permitidas")} value={form.permissions.fileAccess.allowPaths} onChange={allowPaths => files({ allowPaths })} /><LinesField label={t("Denegadas")} value={form.permissions.fileAccess.denyPaths} onChange={denyPaths => files({ denyPaths })} /><LinesField label={t("Solo lectura")} value={form.permissions.fileAccess.readOnlyPaths} onChange={readOnlyPaths => files({ readOnlyPaths })} />
        <TextField label={t("Carpeta inicial")} value={form.permissions.fileAccess.defaultPath ?? ""} onChange={defaultPath => files({ defaultPath })} /></View></Collapsible>
      <Collapsible title={t("Grupos de comandos")}><View style={{ gap: 12 }}><CommandGroups catalog={catalog} value={form.permissions.commandPolicy.groups} onChange={groups => commands({ groups })} />
        <LinesField label={t("Comandos permitidos")} value={form.permissions.commandPolicy.allowCommands} onChange={allowCommands => commands({ allowCommands })} /><LinesField label={t("Comandos denegados")} value={form.permissions.commandPolicy.denyCommands} onChange={denyCommands => commands({ denyCommands })} /></View></Collapsible>
      <Collapsible title={t("Seguridad")}><View style={{ gap: 12 }}>
        <Field label={t("Terminal")}><Select accessibilityLabel={t("Terminal")} value={form.shell} onChange={shell => patch({ shell })} options={[{ value: "disabled", label: t("Deshabilitado") }, { value: "jailed", label: t("Solo en jaula") }]} /></Field>
        {PLAN_SECURITY.map(number)}<Checkbox label={t("Exigir autenticación MFA")} value={form.requireMfa} onChange={requireMfa => patch({ requireMfa })} /><LinesField label={t("Servidores de correo autorizados (IDs)")} value={form.mailTargetIds} onChange={mailTargetIds => patch({ mailTargetIds })} /></View></Collapsible>
    </View> : null}
    {overlays}
  </FormDrawer>;
}
