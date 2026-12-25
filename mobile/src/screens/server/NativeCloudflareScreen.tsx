// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../api/serverApi";
import { Field, InfoBox } from "../../components/server/Form";
import { ModuleTabPanel } from "../../components/server/ModuleLayouts";
import { ModuleLinks } from "../../components/server/ModuleLinks";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { useModuleTabs } from "../../components/server/use-module-tabs";
import { useServerActions } from "../../components/server/use-server-actions";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useStoredPreference } from "../../hooks/useStoredPreference";
import { useTheme } from "../../hooks/useTheme";
import { nativeText as t } from "../../i18n/native-text";
import { localizeServerError } from "../../lib/server-error-localization";
import { takeHandoff } from "../../lib/module-handoff";
import { getThemeTokens } from "../../theme/colors";
import { NativeModuleContext } from "../main/native-module-visibility";
import { AccessDrawer, AccessTable } from "./cloudflare/AccessSection";
import { zoneHint, zoneOf, zonePath, zoneStatus, type AccessRule, type DnsRecord, type Zone, type ZoneSettings } from "./cloudflare/cloudflare-logic";
import { DnsTable, RecordDrawer } from "./cloudflare/DnsSection";
import { CacheSection, SecuritySection } from "./cloudflare/ZoneSections";
import { Section } from "./module-kit";

type Config = { tokenSet?: boolean; tokenPreview?: string | null };
const icon = (name: TiName) => <Ti name={name} size={16} />;

/** Zones of the Cloudflare account: DNS, cache, security and IP rules. The token is kept in Settings. */
export function NativeCloudflareScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const context = useContext(NativeModuleContext), visible = context?.visible ?? true;
  const actions = useServerActions(panelId, token);
  const { tabs, tab: chosenTab, setTab } = useModuleTabs("cloudflare");
  const get = <T,>(path: string) => callServerApi<T>(panelId, token, "GET", path);
  const config = useServerResource<Config>(() => get("/api/cloudflare/config"), [panelId, token]);
  const tokenSet = !!config.data?.tokenSet, noToken = !!config.data && !tokenSet;
  const zones = useServerResource<Zone[]>(() => get("/api/cloudflare/zones"), [panelId, token, config.data?.tokenPreview], { enabled: tokenSet });
  const serverIp = useServerResource<{ ip?: string }>(() => get("/api/cloudflare/server-ip"), [panelId, token], { enabled: tokenSet });
  const [picked, setPicked] = useStoredPreference(`cloudflare-zone:${panelId}`, "");
  const zoneList = tokenSet && Array.isArray(zones.data) ? zones.data : [];
  const zone = zoneList.find(item => item.id === picked) ?? (zoneList.length === 1 ? zoneList[0] : undefined), zoneId = zone?.id ?? "";
  // Without a token only the configuration makes sense, as on the web.
  const tab = noToken ? "config" : chosenTab;
  const records = useServerResource<{ records?: DnsRecord[] }>(() => get(`${zonePath(zoneId)}/dns`), [panelId, token, zoneId], { enabled: !!zoneId && tab === "dns" });
  const settings = useServerResource<ZoneSettings>(() => get(`${zonePath(zoneId)}/settings`), [panelId, token, zoneId], { enabled: !!zoneId && (tab === "cache" || tab === "security") });
  const rules = useServerResource<AccessRule[]>(() => get(`${zonePath(zoneId)}/access-rules`), [panelId, token, zoneId], { enabled: !!zoneId && tab === "access" });
  const [record, setRecord] = useState<Partial<DnsRecord> | null>(null), [ruleIp, setRuleIp] = useState<string | null>(null);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const [handoff, setHandoff] = useState<{ ip?: string; domain?: string } | null>(null);
  const credentials = () => context?.openModule?.("settings", "credentials:cloudflare");
  const reload = () => Promise.all([config.reload(), tokenSet && zones.reload(), zoneId && tab === "dns" && records.reload(), zoneId && (tab === "cache" || tab === "security") && settings.reload(), zoneId && tab === "access" && rules.reload()]);

  // The token may have changed in Settings while this module was hidden.
  const seen = useRef(true), reloadConfig = useRef(config.reload);
  reloadConfig.current = config.reload;
  useEffect(() => {
    if (!visible) { seen.current = false; return; }
    if (!seen.current) { seen.current = true; void reloadConfig.current(); }
    const data = takeHandoff<{ ip?: string; domain?: string }>(panelId, "cloudflare");
    if (data) setHandoff(data);
  }, [visible, panelId]);
  // What the firewall or Nginx left for this module, once the zones are known.
  const ip = serverIp.data?.ip ?? "", ipReady = !!serverIp.data || !!serverIp.error;
  useEffect(() => {
    if (!handoff || !zones.data) return;
    if (handoff.ip) {
      setTab("access");
      if (!zoneId) return;
      setRuleIp(handoff.ip);
    } else if (handoff.domain) {
      const match = zoneOf(zoneList, handoff.domain);
      if (match && !ipReady) return;
      if (match) { setPicked(match.id); setTab("dns"); setRecord({ type: "A", name: handoff.domain, content: ip, ttl: 1, proxied: false }); }
      else actions.notify(t("El dominio {domain} no pertenece a ninguna zona del token", { domain: handoff.domain }), true);
    }
    setHandoff(null);
  }, [handoff, zones.data, zoneId, ipReady, ip]);

  const probe = () => actions.attempt(async () => {
    const result = await actions.send<{ valid?: boolean; status?: string; message?: string }>("POST", "/api/cloudflare/test", undefined, t("No se pudo probar el token."));
    setTest({ ok: !!result?.valid, text: result?.message ? localizeServerError(result.message) : result?.status ?? (result?.valid ? t("Conexión correcta.") : t("El token no es válido.")) });
    if (result?.valid) await zones.reload();
  });
  const main = !zoneId ? undefined : tab === "dns" ? { label: t("Añadir registro"), icon: icon("plus"), onPress: () => setRecord({}) } : tab === "access" ? { label: t("Añadir regla"), icon: icon("plus"), onPress: () => setRuleIp("") } : undefined;
  const text = { color: tokens.textMuted, fontSize: 12 } as const;
  const shown = { zone: zoneId, settings: zoneId ? settings.data : null, actions, onReload: settings.reload };

  return <ServerModuleScreen title="Cloudflare" onBack={onBack} tabs={tabs} activeTab={tab} onTabChange={setTab} action={main}
    error={config.error ?? zones.error ?? (tab === "dns" ? records.error : tab === "access" ? rules.error : tab === "config" ? null : settings.error)} guardCode={config.guardCode} onRetry={() => void reload()}
    refreshing={!!config.data && config.loading} onRefresh={() => void reload()}
    settingsPages={[{ key: "links", label: t("Credenciales y conexiones"), icon: icon("link"), content: <ModuleLinks links={[
      { label: t("Token de Cloudflare"), icon: "key", module: "settings", view: "credentials:cloudflare" }, { label: t("Firewall del servidor"), icon: "shield-lock", module: "firewall" }, { label: t("Eventos DNS en Webhooks"), icon: "webhook", module: "webhooks" },
    ]} /> }]}>
    {noToken ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{t("Configura el token de API de Cloudflare en la pestaña Configuración.")}</Text>
      {context?.openModule ? <Button size="sm" label={t("Configuración")} icon={icon("settings")} style={{ alignSelf: "flex-start" }} onPress={credentials} /> : null}
    </View></InfoBox> : null}
    <Field label={t("Zona")}><Select value={zoneId} onChange={setPicked} disabled={!tokenSet} placeholder={t("Selecciona una zona")} options={zoneList.map(item => ({ value: item.id, label: item.name }))} /></Field>
    {tokenSet && zones.data && !zoneList.length ? <Text style={text}>{t("No hay zonas visibles con este token.")}</Text> : null}
    {zone ? <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <StatusBadge label={`${t("Estado")}: ${zoneStatus(zone)}`} tone={zone.status === "active" && !zone.paused ? "success" : "warning"} />
        {zone.planName ? <StatusBadge label={`${t("Plan")}: ${zone.planName}`} /> : null}
      </View>
      <Text style={text}>{zoneHint(zone)}</Text>
    </View> : null}
    <ModuleTabPanel active={tab === "dns"}><DnsTable zone={zoneId} records={zoneId ? records.data?.records ?? [] : []} loading={records.loading && !records.data} actions={actions} onEdit={setRecord} onChanged={records.reload} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "cache"}><CacheSection {...shown} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "security"}><SecuritySection {...shown} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "access"}><AccessTable zone={zoneId} rules={zoneId && Array.isArray(rules.data) ? rules.data : []} loading={rules.loading && !rules.data} actions={actions} onChanged={rules.reload} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "config"}><Section title={t("Conexión con Cloudflare")}>
      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{tokenSet ? [t("Token configurado"), config.data?.tokenPreview].filter(Boolean).join(" · ") : config.data ? t("Configura un token de API para empezar") : t("Cargando…")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" label={t("Probar conexión")} disabled={!tokenSet} loading={actions.busy} onPress={() => void probe()} />
        {context?.openModule ? <Button size="sm" variant="secondary" label={t("Credenciales")} icon={icon("key")} onPress={credentials} /> : null}
      </View>
      {test ? <Text accessibilityRole="alert" style={{ color: test.ok ? tokens.success : tokens.danger, fontSize: 12 }}>{test.text}</Text> : null}
    </Section></ModuleTabPanel>
    <RecordDrawer record={record} zone={zoneId} serverIp={ip} onClose={() => setRecord(null)} actions={actions} onSaved={records.reload} />
    <AccessDrawer ip={ruleIp} zone={zoneId} onClose={() => setRuleIp(null)} actions={actions} onSaved={rules.reload} />
    {actions.node}
  </ServerModuleScreen>;
}
