// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../api/serverApi";
import { Field, InfoBox } from "../../components/server/Form";
import { ModuleDeps } from "../../components/server/ModuleDeps";
import { ModuleTabPanel } from "../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { useAskAi } from "../../components/server/use-ask-ai";
import { useModuleTabs } from "../../components/server/use-module-tabs";
import { useServerActions } from "../../components/server/use-server-actions";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useServerUser } from "../../hooks/useServerUser";
import { useStoredPreference } from "../../hooks/useStoredPreference";
import { useTheme } from "../../hooks/useTheme";
import { nativeText as t } from "../../i18n/native-text";
import { leaveFor } from "../../lib/module-handoff";
import { getThemeTokens } from "../../theme/colors";
import { NativeModuleContext } from "../main/native-module-visibility";
import { fetchNativeModuleAccess } from "./native-module-access";
import { HttpsDrawer, RenewalDrawer } from "./nginx/HttpsDrawers";
import { firstLogQuery, logLines, LogsSection } from "./nginx/LogsSection";
import { logsPrompt, overviewPrompt, sitePrompt } from "./nginx/nginx-prompts";
import { kindLabel, sitePath, siteTarget, type RawSite, type Site, type SiteRenewal, type Status, type Upstream } from "./nginx/nginx-types";
import { OverviewSection } from "./nginx/OverviewSection";
import { RawDrawer, SiteDrawer, type RawEdit, type SiteEdit } from "./nginx/SiteDrawer";
import { SitesTable } from "./nginx/SitesTable";
import { ProxyDrawer, TrafficTable, upstreamFile, upstreamKind } from "./nginx/TrafficSection";

type AiModules = { modules?: { moduleId: string; enabled?: boolean; tools?: { enabled?: boolean; kind?: string }[] }[] };
const icon = (name: TiName) => <Ti name={name} size={16} />;
const listOf = <Row,>(value: Row[] | null) => Array.isArray(value) ? value : [];

/** Nginx service, sites, traffic and logs, as the web module. */
export function NativeNginxScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const context = useContext(NativeModuleContext);
  const user = useServerUser(panelId, token), actions = useServerActions(panelId, token), assistant = useAskAi(actions);
  const { attempt, notify } = actions, { admin } = user;
  const { tabs, tab, setTab } = useModuleTabs("dns", id => id !== "proxy" || admin);
  const get = <T,>(path: string) => callServerApi<T>(panelId, token, "GET", path);
  const status = useServerResource<Status>(() => get("/api/nginx/status"), [panelId, token]);
  const sites = useServerResource<Site[]>(() => get("/api/nginx/sites"), [panelId, token]);
  const renewals = useServerResource<Record<string, SiteRenewal>>(() => get("/api/nginx/ssl/renewal/sites"), [panelId, token], { enabled: tab === "sites" });
  const upstreams = useServerResource<Upstream[]>(() => get("/api/nginx/upstreams"), [panelId, token], { enabled: tab === "proxy" });
  const [submit, setSubmit] = useStoredPreference("nginx-ai-submit", "auto"), [lines, setLines] = useStoredPreference("nginx-ai-lines", "50");
  const [siteEdit, setSiteEdit] = useState<SiteEdit | null>(null), [rawEdit, setRawEdit] = useState<RawEdit | null>(null);
  const [httpsSite, setHttpsSite] = useState<string | null>(null), [renewalSite, setRenewalSite] = useState("");
  const [proxyOpen, setProxyOpen] = useState(false), [dnsDomain, setDnsDomain] = useState("");
  const [logs, setLogs] = useState(firstLogQuery), [revision, setRevision] = useState(0);
  const siteList = listOf(sites.data), mode = submit === "prefill" ? "prefill" as const : "auto" as const;

  const reloadSites = () => Promise.all([sites.reload(), status.reload(), tab === "sites" ? renewals.reload() : undefined]);
  const reload = () => { setRevision(value => value + 1); return Promise.all([reloadSites(), tab === "proxy" ? upstreams.reload() : undefined]); };
  /** The assistant can only diagnose with its read tools of this module. */
  const diagnose = assistant && ((prompt: string) => void attempt(async () => {
    const nginx = unwrap<AiModules>(await get("/api/ai/modules"))?.modules?.find(entry => entry.moduleId === "nginx");
    if (!nginx?.enabled || !nginx.tools?.some(tool => tool.enabled && tool.kind === "read")) throw new Error(t("Activa Agentes IA y las herramientas NGINX de lectura para usar el diagnóstico."));
    assistant(prompt, mode);
  }));
  const edit = (site: Site) => attempt(async () => {
    const data = await actions.send<RawSite>("GET", `${sitePath(site.name)}/raw`, undefined, t("No se pudo leer la configuración"));
    if (data?.editableForm) setSiteEdit({ name: site.name, form: data.editableForm, revision: data.revision });
    else if (user.hosting) notify(t("Este sitio tiene directivas personalizadas. Pide a un administrador que lo edite sin perderlas."), true);
    else setRawEdit({ name: site.name, content: data?.content ?? "", revision: data?.revision });
  });
  const siteSaved = async (created: string) => {
    void reloadSites();
    if (!/^[a-z0-9.-]{1,255}$/i.test(created) || !context?.openModule) return;
    if ((await fetchNativeModuleAccess(panelId).catch(() => new Set<string>())).has("cloudflare")) setDnsDomain(created.toLowerCase());
  };
  const createDns = () => { leaveFor(panelId, "cloudflare", { domain: dnsDomain }); setDnsDomain(""); context?.openModule?.("cloudflare", "dns"); };
  const newSite = () => setSiteEdit({ name: "" });

  const main = tab === "sites" ? { label: t("Nuevo sitio"), icon: icon("plus"), onPress: newSite } : tab === "proxy" ? { label: t("Nuevo reverse proxy"), icon: icon("plus"), onPress: () => setProxyOpen(true) }
    : tab === "overview" && diagnose ? { label: t("Diagnosticar con IA"), icon: icon("sparkles"), onPress: () => diagnose(overviewPrompt()) } : undefined;
  const aiBar = tab === "sites" ? { section: t("Sitios"), submit: mode, describe: (site: Site) => [site.name, site.domains?.join(", "), kindLabel(site.kind), siteTarget(site), site.enabled ? t("Activo") : t("Inactivo")] }
    : tab === "proxy" ? { section: t("Tráfico"), submit: mode, describe: (row: Upstream) => [row.name, upstreamKind(row), row.servers?.join(", "), upstreamFile(row)] }
    : tab === "logs" ? { section: "Logs", submit: mode, details: () => `${t("Sitio")}: ${logs.site || t("— Global —")} · ${t("Tipo")}: ${logs.type} · ${t("Líneas")}: ${logLines(logs)}` } : null;
  const hint = { color: tokens.textMuted, fontSize: 12 } as const;

  return <ServerModuleScreen title="NGINX" onBack={onBack} tabs={tabs} activeTab={tab} onTabChange={setTab} action={main} aiBar={aiBar}
    error={tab === "sites" ? sites.error : tab === "proxy" ? upstreams.error : null} guardCode={status.guardCode ?? sites.guardCode} onRetry={() => void reload()}
    refreshing={!!status.data && status.loading} onRefresh={() => void reload()}
    settingsPages={[{ key: "ai", label: t("Asistente IA"), icon: icon("sparkles"), content: <View style={{ gap: 12 }}>
      <Text style={hint}>{t("El asistente lee datos limitados y depurados para proponer pasos. Estos botones nunca aplican cambios.")}</Text>
      <Field label={t("Al abrir un diagnóstico")}><Select value={mode} onChange={setSubmit} options={[{ value: "auto", label: t("Enviar la consulta") }, { value: "prefill", label: t("Dejarla lista para revisar") }]} /></Field>
      <Field label={t("Máximo de líneas de log")}><Select value={lines} onChange={setLines} options={["50", "200", "500"].map(value => ({ value, label: value }))} /></Field>
      <Text style={hint}>{t("Las cabeceras sensibles, los parámetros de URL y las IP se ocultan antes de enviar extractos al asistente.")}</Text>
    </View> }]}>
    <ModuleDeps panelId={panelId} token={token} module="nginx" onInstalled={reload} />
    {dnsDomain ? <InfoBox><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{t("Sitio creado. ¿Apuntar {domain} a este servidor en Cloudflare?", { domain: dnsDomain })}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}><Button size="sm" label={t("Crear registro DNS")} onPress={createDns} /><Button size="sm" variant="ghost" label={t("Cerrar")} onPress={() => setDnsDomain("")} /></View>
    </View></InfoBox> : null}
    <ModuleTabPanel active={tab === "overview"}><OverviewSection actions={actions} admin={admin} visible={tab === "overview"} status={status.data} statusError={status.error} sites={siteList} canCreate onNewSite={newSite} onOpenSites={() => setTab("sites")}
      onHttps={() => setHttpsSite("")} onEditConf={content => setRawEdit({ name: "nginx.conf", content, global: true })} onDiagnose={diagnose && (site => diagnose(sitePrompt(site, lines)))} onStatus={status.reload} revision={revision} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "sites"}><SitesTable sites={siteList} renewals={renewals.data ?? {}} loading={sites.loading && !sites.data} actions={actions} onEdit={site => void edit(site)}
      onHttps={site => setHttpsSite(site.name)} onRenewal={site => setRenewalSite(site.name)} onChanged={reloadSites} /></ModuleTabPanel>
    {admin ? <ModuleTabPanel active={tab === "proxy"}><TrafficTable rows={listOf(upstreams.data)} loading={upstreams.loading && !upstreams.data} /></ModuleTabPanel> : null}
    <ModuleTabPanel active={tab === "logs"}><LogsSection panelId={panelId} token={token} admin={admin} sites={siteList} query={logs} onQuery={setLogs} visible={tab === "logs" && (context?.visible ?? true)}
      onDiagnose={diagnose && (() => diagnose(logsPrompt(logs.type, logs.site, lines)))} /></ModuleTabPanel>
    <SiteDrawer site={siteEdit} onClose={() => setSiteEdit(null)} actions={actions} canProxy={admin} canAdvanced={!user.hosting} onAdvanced={setRawEdit} onSaved={siteSaved} />
    <RawDrawer edit={rawEdit} onClose={() => setRawEdit(null)} actions={actions} onSaved={reload} />
    <ProxyDrawer visible={proxyOpen} onClose={() => setProxyOpen(false)} actions={actions} onDone={reload} />
    <HttpsDrawer site={httpsSite} sites={siteList} onClose={() => setHttpsSite(null)} actions={actions} onDone={reloadSites} />
    <RenewalDrawer site={siteList.find(site => site.name === renewalSite) ?? null} status={renewals.data?.[renewalSite]} onClose={() => setRenewalSite("")} actions={actions} admin={admin} onHttps={setHttpsSite} onDone={reloadSites} />
    {actions.node}
  </ServerModuleScreen>;
}
