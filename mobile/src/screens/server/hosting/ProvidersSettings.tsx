import * as Clipboard from "expo-clipboard";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap, type HttpMethod } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { getPermissionLabelMessages } from "../../../lib/permission-label-messages";
import { formatPermissionLabel, permissionModuleLabel } from "../../../lib/permission-labels";
import { localizeServerError } from "../../../lib/server-error-localization";
import { useModuleKit } from "../module-kit";
import { baseGroupTemplate, setModuleSelection, type GroupTemplate } from "../native-hosting-policy";
import { useHostingLabels } from "./AccountDrawer";
import { CommandGroups, LinesField, SurfacePermissions, TextField } from "./PolicyFields";
import { HOSTING_DEFAULTS, QUOTAS, cleanLines, toggle, type PolicyCatalog, type Quota } from "./hosting-types";

export type Provider = Record<Quota, number> & { id: string; name: string; enabled: boolean; targetId: string; frontendTargetId?: string; panelUrl: string; upstreamUrl: string; templateId?: string | null; plan: string; jailEnabled?: boolean; allowedModules: string[]; operations: string[]; groupTemplate?: GroupTemplate | null };
export type ProviderForm = Record<Quota, string> & { name: string; targetId: string; frontendTargetId: string; panelUrl: string; upstreamUrl: string; templateId: string; plan: string; jailEnabled: boolean; allowedModules: string[]; operations: string[]; policy: GroupTemplate };
export const OPERATIONS = ["accounts.read", "accounts.write", "accounts.status", "usage.read", "sites.write", "access.issue", "accounts.delete", "expo.read", "expo.write", "expo.build", "expo.submit", "deployments.read", "deployments.write", "deployments.build", "deployments.publish"];
const MODULES = ["files", "mail", "dns", "backups", "cron"];
const MIN: Record<Quota, number> = { diskQuotaMb: 256, bandwidthQuotaMb: 1024, maxDomains: 1, maxEmailAccounts: 0, maxDatabases: 0, maxSubUsers: 0 };

export function providerForm(catalog: PolicyCatalog, provider?: Provider): ProviderForm {
  const allowedModules = [...(provider?.allowedModules ?? MODULES)], policy = provider?.groupTemplate ? JSON.parse(JSON.stringify(provider.groupTemplate)) as GroupTemplate : baseGroupTemplate();
  if (!provider) for (const surface of catalog.modules) if (allowedModules.includes(surface.module)) setModuleSelection(policy, allowedModules, surface, true, catalog.modules);
  return {
    ...(Object.fromEntries(QUOTAS.map(key => [key, String(provider?.[key] ?? HOSTING_DEFAULTS[key])])) as Record<Quota, string>),
    name: provider?.name ?? "", targetId: provider?.targetId ?? "local", frontendTargetId: provider?.frontendTargetId ?? provider?.targetId ?? "local", panelUrl: provider?.panelUrl ?? "", upstreamUrl: provider?.upstreamUrl ?? "http://127.0.0.1:3400",
    templateId: provider?.templateId ?? "", plan: provider?.plan ?? "basic", jailEnabled: provider?.jailEnabled === true, allowedModules, operations: [...(provider?.operations ?? OPERATIONS.slice(0, 6))], policy,
  };
}
/** A plan replaces the permissions of the group; the backend server is fixed once created. */
export function providerBody(form: ProviderForm, catalog: PolicyCatalog, creating: boolean): Record<string, unknown> {
  const { fileAccess, commandPolicy } = form.policy;
  return {
    name: form.name.trim(), panelUrl: form.panelUrl.trim(), upstreamUrl: form.upstreamUrl.trim(), plan: form.plan, jailEnabled: form.jailEnabled, allowedModules: form.allowedModules, operations: form.operations, frontendTargetId: form.frontendTargetId,
    ...Object.fromEntries(QUOTAS.map(key => [key, Number(form[key])])), templateId: form.templateId || null, ...(creating ? { targetId: form.targetId } : {}),
    ...(form.templateId ? {} : { groupTemplate: {
      ...form.policy, actions: form.policy.actions.filter(id => !catalog.actionMetadata?.[id]?.adminOnly),
      fileAccess: { allowAll: false, allowPaths: cleanLines(fileAccess.allowPaths), denyPaths: cleanLines(fileAccess.denyPaths), readOnlyPaths: cleanLines(fileAccess.readOnlyPaths), defaultPath: fileAccess.defaultPath?.trim() || null },
      commandPolicy: { ...commandPolicy, allowCommands: cleanLines(commandPolicy.allowCommands), denyCommands: cleanLines(commandPolicy.denyCommands) },
    } }),
  };
}

/** Settings page: hosting managers that use the API, each with its key and its limits. */
export function ProvidersSettings({ panelId, token, onSaved }: { panelId: string; token: string; onSaved?: () => void }) {
  const { t, tokens, language, ask, overlays } = useModuleKit(), labels = useHostingLabels(), messages = getPermissionLabelMessages(language);
  const providers = useServerResource<Provider[]>(() => callServerApi(panelId, token, "GET", "/api/hosting/providers"), [panelId, token]);
  const catalog = useServerResource<PolicyCatalog>(() => callServerApi(panelId, token, "GET", "/api/hosting/providers/permission-catalog"), [panelId, token]);
  const servers = useServerResource<{ id: string; name: string; enabled: boolean; hostFingerprint?: string }[]>(() => callServerApi(panelId, token, "GET", "/api/servers"), [panelId, token]);
  const [editing, setEditing] = useState<Provider | null>(null), [form, setForm] = useState<ProviderForm | null>(null), [status, setStatus] = useState({ text: "", failed: false }), [busy, setBusy] = useState(false), [key, setKey] = useState("");
  const target = form?.targetId ?? "local";
  const plans = useServerResource<{ id: string; name: string; revision: number }[]>(() => callServerApi(panelId, token, "GET", `/api/hosting/providers/templates?targetId=${encodeURIComponent(target)}`), [panelId, token, target]);
  const fill = useCallback((provider: Provider | null) => { if (!catalog.data) return; setEditing(provider); setForm(providerForm(catalog.data, provider ?? undefined)); setKey(""); }, [catalog.data]);
  useEffect(() => { if (catalog.data) setForm(previous => previous ?? providerForm(catalog.data!)); }, [catalog.data]);
  const patch = (change: Partial<ProviderForm>) => setForm(previous => previous && { ...previous, ...change });
  const files = (change: Partial<GroupTemplate["fileAccess"]>) => patch({ policy: { ...form!.policy, fileAccess: { ...form!.policy.fileAccess, ...change } } });
  const commands = (change: Partial<GroupTemplate["commandPolicy"]>) => patch({ policy: { ...form!.policy, commandPolicy: { ...form!.policy.commandPolicy, ...change } } });
  const send = async (method: HttpMethod, path: string, body: unknown, done: string) => {
    let data: { key?: string; provider?: Provider } & Partial<Provider> | undefined;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, method, `/api/hosting/providers${path}`, body); data = unwrap<NonNullable<typeof data>>(response) ?? undefined; return response; });
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error desconocido"));
    setStatus({ text: done, failed: false });
    void providers.reload(); onSaved?.();
    return data;
  };
  const attempt = async (run: () => Promise<void>) => { if (busy) return; setBusy(true); try { await run(); } catch (cause) { setStatus({ text: cause instanceof Error ? cause.message : String(cause), failed: true }); } finally { setBusy(false); } };
  const save = () => attempt(async () => {
    if (!form || !catalog.data) return;
    if (form.name.trim().length < 2 || !form.panelUrl.trim() || !form.upstreamUrl.trim()) throw new Error(t("Completa nombre, URL pública y servidor."));
    const wrong = QUOTAS.find(quota => { const value = Number(form[quota]); return !form[quota].trim() || !Number.isInteger(value) || value < MIN[quota]; });
    if (wrong) throw new Error(t("{field}: el valor mínimo es {min}.", { field: labels.quotas[wrong], min: MIN[wrong] }));
    setStatus({ text: t("Guardando…"), failed: false });
    const data = await send(editing ? "PATCH" : "POST", editing ? `/${encodeURIComponent(editing.id)}` : "", providerBody(form, catalog.data, !editing), editing ? t("Proveedor guardado. Se aplicará a cuentas nuevas.") : t("Proveedor creado."));
    const saved = editing ? data as Provider | undefined : data?.provider;
    fill(saved?.id ? saved : null);
    if (data?.key) setKey(data.key);
  });
  const rotate = (provider: Provider) => ask({ title: t("Rotar clave"), message: t("La clave anterior dejará de funcionar."), confirm: t("Rotar clave"), run: async () => { const data = await send("POST", `/${encodeURIComponent(provider.id)}/rotate`, undefined, t("Clave rotada. Copia la nueva clave.")); if (data?.key) setKey(data.key); } });
  const access = (provider: Provider) => { const run = async () => { await send("PATCH", `/${encodeURIComponent(provider.id)}`, { enabled: !provider.enabled }, t("Acceso actualizado.")); }; if (provider.enabled) ask({ title: t("Revocar acceso"), message: t("El proveedor perderá acceso a la API."), confirm: t("Revocar acceso"), run }); else void attempt(run); };
  const card = moduleSection(tokens, 10), muted = { color: tokens.textMuted, fontSize: 12, lineHeight: 17 } as const, strong = { color: tokens.textPrimary, fontSize: 14, fontWeight: "700" } as const;
  const loadError = providers.error || catalog.error || servers.error || plans.error;
  // A provider may point to a server that is no longer offered.
  const targets = (current: string) => { const list = [{ value: "local", label: t("Servidor local") }, ...(servers.data ?? []).filter(server => server.id !== "local" && server.enabled && server.hostFingerprint).map(server => ({ value: server.id, label: server.name }))]; return list.some(option => option.value === current) ? list : [...list, { value: current, label: current }]; };
  const operations = [t("Leer cuentas"), t("Crear cuentas"), t("Estado y datos de cuenta"), t("Consultar consumo"), t("Vincular sitios"), t("Acceso al panel"), t("Eliminar cuentas")];
  const titles = { sidebar: t("Menús"), views: t("Vistas"), actions: t("Acciones") };
  return <View style={{ gap: 16 }}>
    <View style={{ gap: 4 }}><Text style={strong}>{t("Conexiones de gestores de hosting")}</Text><Text style={muted}>{t("LUXIPANEL ofrece la API. Cada gestor recibe una clave y acceso limitado a un servidor, módulos y operaciones.")}</Text></View>
    {(providers.data ?? []).map(provider => <View key={provider.id} style={card}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{provider.name} · {provider.enabled ? t("Activo") : t("Revocado")}</Text>
      <Text style={muted}>{t("Servidor backend")}: {provider.targetId} · {provider.allowedModules.join(", ")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Button size="sm" variant="secondary" disabled={busy || !catalog.data} label={t("Editar proveedor")} onPress={() => { fill(provider); setStatus({ text: "", failed: false }); }} /><Button size="sm" variant="secondary" disabled={busy} label={t("Rotar clave")} onPress={() => rotate(provider)} /><Button size="sm" variant="secondary" disabled={busy} label={provider.enabled ? t("Revocar acceso") : t("Reactivar")} onPress={() => access(provider)} /></View>
    </View>)}
    {providers.data && !providers.data.length ? <Text style={muted}>{t("Todavía no hay proveedores configurados.")}</Text> : null}
    {status.text || loadError || !form ? <Text accessibilityRole={status.failed || loadError ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ ...muted, ...(status.failed || (!status.text && loadError) ? { color: tokens.danger } : {}) }}>{localizeServerError(status.text || loadError || t("Cargando proveedores y permisos…"), language)}</Text> : null}
    {loadError ? <Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => { void providers.reload(); void catalog.reload(); void servers.reload(); void plans.reload(); }} /> : null}
    {form && catalog.data ? <View pointerEvents={busy ? "none" : "auto"} style={{ gap: 14, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 16 }}>
      <Text style={strong}>{editing ? `${t("Editar proveedor")} · ${editing.name}` : t("Nuevo proveedor")}</Text>
      <TextField label={t("Nombre")} value={form.name} onChange={name => patch({ name })} maxLength={120} placeholder="Luxisoft" />
      <Field label={t("Servidor backend")}><Select disabled={!!editing} accessibilityLabel={t("Servidor backend")} value={form.targetId} onChange={targetId => patch({ targetId, templateId: "" })} options={targets(form.targetId)} /></Field>
      <Field label={t("Servidor frontend / publicación")}><Select accessibilityLabel={t("Servidor frontend / publicación")} value={form.frontendTargetId} onChange={frontendTargetId => patch({ frontendTargetId })} options={targets(form.frontendTargetId)} /></Field>
      <TextField label={t("Origen HTTPS de LUXIPANEL")} value={form.panelUrl} onChange={panelUrl => patch({ panelUrl })} keyboardType="url" placeholder="https://panel.example.org" />
      <TextField label={t("Motor del sitio en el servidor")} value={form.upstreamUrl} onChange={upstreamUrl => patch({ upstreamUrl })} keyboardType="url" />
      <Field label={t("Planes de hosting")} hint={t("Cada cuenta conserva su grupo propio. Los cambios del plan se aplican a las cuentas vinculadas; los ajustes individuales solo pueden restringirlo.")}><Select accessibilityLabel={t("Planes de hosting")} disabled={plans.loading && !plans.data} value={form.templateId} onChange={templateId => patch({ templateId })}
        options={[{ value: "", label: t("Configuración individual") }, ...(plans.data ?? []).map(plan => ({ value: plan.id, label: `${plan.name} · v${plan.revision}` })), ...(form.templateId && !plans.data?.some(plan => plan.id === form.templateId) ? [{ value: form.templateId, label: form.templateId }] : [])]} /></Field>
      <View style={{ gap: 8 }}><Text style={strong}>{t("Permisos del grupo inicial")}</Text><Text style={muted}>{t("Cada cuenta nueva recibe estos permisos en su propio grupo. Para cuentas existentes, edita el grupo en Usuarios.")}</Text>
        {catalog.data.modules.map(surface => <View key={surface.module} style={{ gap: 8 }}>
          <Checkbox label={permissionModuleLabel(surface.module, catalog.data!, messages)} value={form.allowedModules.includes(surface.module)} onChange={on => { const policy = JSON.parse(JSON.stringify(form.policy)) as GroupTemplate; patch({ allowedModules: setModuleSelection(policy, form.allowedModules, surface, on, catalog.data!.modules), policy }); }} />
          {form.allowedModules.includes(surface.module) ? <Collapsible title={t("Permisos detallados")}><SurfacePermissions surface={surface} catalog={catalog.data!} policy={form.policy} titles={titles} onChange={(field, ids) => patch({ policy: { ...form.policy, [field]: ids } })} /></Collapsible> : null}
        </View>)}</View>
      <Collapsible title={t("Acceso a archivos")}><View style={{ gap: 12 }}><Text style={muted}>{t("Una ruta por línea, relativa a la carpeta de cada cuenta. Usa . para toda su carpeta.")}</Text>
        <LinesField label={t("Carpetas permitidas")} value={form.policy.fileAccess.allowPaths} onChange={allowPaths => files({ allowPaths })} /><LinesField label={t("Carpetas bloqueadas")} value={form.policy.fileAccess.denyPaths} onChange={denyPaths => files({ denyPaths })} /><LinesField label={t("Carpetas de solo lectura")} value={form.policy.fileAccess.readOnlyPaths} onChange={readOnlyPaths => files({ readOnlyPaths })} />
        <TextField label={t("Carpeta inicial")} value={form.policy.fileAccess.defaultPath ?? ""} onChange={defaultPath => files({ defaultPath })} placeholder="." /></View></Collapsible>
      <Collapsible title={t("Comandos de terminal")}><View style={{ gap: 12 }}><Checkbox label={t("Permitir todos los comandos del usuario")} value={form.policy.commandPolicy.allowAll} onChange={allowAll => commands({ allowAll })} />
        <Text style={{ ...muted, fontWeight: "600" }}>{t("Grupos de comandos")}</Text><CommandGroups catalog={catalog.data} value={form.policy.commandPolicy.groups} onChange={groups => commands({ groups })} />
        <LinesField label={t("Comandos permitidos, uno por línea")} value={form.policy.commandPolicy.allowCommands} onChange={allowCommands => commands({ allowCommands })} /><LinesField label={t("Comandos bloqueados, uno por línea")} value={form.policy.commandPolicy.denyCommands} onChange={denyCommands => commands({ denyCommands })} /></View></Collapsible>
      <Collapsible title={t("Límites de recursos")}><View style={{ gap: 12 }}><Field label={t("Plan")}><Select accessibilityLabel={t("Plan")} value={form.plan} onChange={plan => patch({ plan })} options={labels.planOptions} /></Field>
        {QUOTAS.map(quota => <TextField key={quota} numeric label={quota === "maxEmailAccounts" ? t("Correos") : quota === "maxSubUsers" ? t("Subusuarios") : labels.quotas[quota]} value={form[quota]} onChange={value => patch({ [quota]: value })} />)}<Checkbox label={t("Aislar shell (chroot)")} value={form.jailEnabled} onChange={jailEnabled => patch({ jailEnabled })} /></View></Collapsible>
      <View style={card}><Text style={strong}>{t("Operaciones de la API")}</Text>{OPERATIONS.map((id, index) => <Checkbox key={id} label={operations[index] ?? formatPermissionLabel(id, catalog.data!, messages, "actions")} value={form.operations.includes(id)} onChange={on => patch({ operations: toggle(form.operations, id, on) })} />)}</View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Button label={editing ? t("Guardar proveedor") : t("Crear proveedor y clave")} loading={busy} onPress={() => void save()} />{editing ? <Button variant="ghost" label={t("Cancelar")} onPress={() => fill(null)} /> : null}</View>
    </View> : null}
    {key ? <View testID="provider-key" style={card}><Text style={strong}>{t("Copia la clave ahora: se muestra una sola vez.")}</Text><Text selectable style={{ color: tokens.textPrimary, fontSize: 12, fontFamily: "monospace" }}>{key}</Text><Button size="sm" variant="secondary" label={t("Copiar")} onPress={() => void Clipboard.setStringAsync(key)} /></View> : null}
    {overlays}
  </View>;
}
