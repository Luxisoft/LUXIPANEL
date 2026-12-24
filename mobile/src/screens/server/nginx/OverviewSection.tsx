// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { CodeBlock } from "../../../components/server/CodeBlock";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { ModuleGrid } from "../../../components/server/ModuleLayouts";
import { sendToServer, type ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { Section } from "../module-kit";
import { useRenewalActions } from "./HttpsDrawers";
import { serverRenewal, type Renewal, type Site, type Status } from "./nginx-types";

type Performance = { gzip: boolean; gzipLevel: number; sendfile: boolean; openFileCache: boolean; proxyCache: boolean; staticCacheDays: number; keepaliveTimeout: number; workerProcesses: "auto" | number; workerConnections: number };
type Draft = Record<"gzipLevel" | "staticCacheDays" | "keepaliveTimeout" | "workerProcesses" | "workerConnections", string> & Record<"gzip" | "sendfile" | "openFileCache" | "proxyCache", boolean>;
const icon = (name: TiName) => <Ti name={name} size={16} />;
const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
const number = (value: string, fallback: number) => Number.isFinite(Number(value)) && value.trim() ? Number(value) : fallback;
const draftOf = (data: Partial<Performance> | null): Draft => ({
  gzip: !!data?.gzip, sendfile: !!data?.sendfile, openFileCache: !!data?.openFileCache, proxyCache: !!data?.proxyCache, gzipLevel: String(data?.gzipLevel ?? 5), staticCacheDays: String(data?.staticCacheDays ?? 30),
  keepaliveTimeout: String(data?.keepaliveTimeout ?? 65), workerProcesses: String(data?.workerProcesses ?? "auto"), workerConnections: String(data?.workerConnections ?? 1024),
});
export function performanceBody(draft: Draft): Performance {
  const workers = draft.workerProcesses.trim();
  return { gzip: draft.gzip, gzipLevel: number(draft.gzipLevel, 5), sendfile: draft.sendfile, openFileCache: draft.openFileCache, proxyCache: draft.proxyCache, staticCacheDays: number(draft.staticCacheDays, 30),
    keepaliveTimeout: number(draft.keepaliveTimeout, 65), workerProcesses: !workers || workers === "auto" ? "auto" : number(workers, 1), workerConnections: number(draft.workerConnections, 1024) };
}

export function OverviewSection({ actions, admin, visible, status, statusError, sites, canCreate, onNewSite, onOpenSites, onHttps, onEditConf, onDiagnose, onStatus, revision }: {
  actions: ServerActions; admin: boolean; visible: boolean; status: Status | null; statusError?: string | null; sites: Site[]; canCreate: boolean; onNewSite: () => void; onOpenSites: () => void; onHttps: () => void;
  onEditConf: (content: string) => void; onDiagnose?: (site: string) => void; onStatus: () => unknown; revision: number;
}) {
  const { panelId, token } = actions;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const [output, setOutput] = useState(""), [aiSite, setAiSite] = useState("");
  const renewal = useServerResource<Renewal>(() => callServerApi(panelId, token, "GET", "/api/nginx/ssl/renewal"), [panelId, token], { enabled: visible });
  const config = useServerResource<{ content?: string }>(() => callServerApi(panelId, token, "GET", "/api/nginx/config"), [panelId, token, revision], { enabled: visible && admin });
  const certbot = useRenewalActions(actions, renewal.reload);
  const run = (action: string) => actions.attempt(async () => {
    setOutput("…");
    const reply = await sendToServer<{ output?: string }>(panelId, token, "POST", "/api/nginx/service", { action });
    setOutput(reply.data?.output || (reply.error ? localizeServerError(reply.error) : ""));
    if (reply.ok) actions.notify(t("nginx: acción «{action}» completada", { action })); else actions.notify(reply.error ?? t("Falló la acción «{action}»", { action }), true);
    await onStatus();
  });
  const service = (action: string) => action === "stop" || action === "restart"
    ? actions.ask({ title: `nginx ${action}`, message: t("¿Ejecutar «{action}» sobre el servicio nginx?", { action }), confirmLabel: action === "stop" ? t("Parar") : t("Reiniciar"), danger: action === "stop", run: () => run(action) })
    : void run(action);
  const health: [string, string, boolean][] = status ? [
    [t("Servicio"), status.running ? t("Activo") : t("Detenido"), !!status.running], [t("Versión"), status.version || "—", true], ["nginx -t", status.configTest?.ok ? t("OK") : t("Error"), !!status.configTest?.ok],
    [t("Sitios activos"), `${status.enabledSites ?? 0} / ${status.availableSites ?? 0}`, true], ["HTTPS", `${sites.filter(site => site.ssl).length} / ${sites.length}`, true],
  ] : [];
  return <>
    {status ? <ModuleGrid columns={3} breakpoint={300}>{health.map(([label, value, good]) => <View key={label} style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 10, padding: 12, gap: 4 }}>
      <Text style={muted}>{label}</Text><Text style={{ color: good ? tokens.textPrimary : tokens.danger, fontSize: 15, fontWeight: "700" }}>{value}</Text>
    </View>)}</ModuleGrid> : <Text style={muted}>{statusError ? t("No se pudo obtener el estado") : t("Comprobando NGINX…")}</Text>}
    {status?.configTest?.ok === false && status.configTest.output ? <InfoBox tone="danger">{status.configTest.output}</InfoBox> : null}
    {admin ? <Section title={t("Control del servicio")}>
      <View style={row}>
        <Button size="sm" variant="secondary" label={t("Iniciar")} icon={icon("player-play")} disabled={actions.busy} onPress={() => service("start")} />
        <Button size="sm" variant="danger" label={t("Parar")} icon={icon("player-stop")} disabled={actions.busy} onPress={() => service("stop")} />
        <Button size="sm" variant="secondary" label={t("Reiniciar")} icon={icon("refresh")} disabled={actions.busy} onPress={() => service("restart")} />
        <Button size="sm" variant="secondary" label={t("Recargar")} icon={icon("reload")} disabled={actions.busy} onPress={() => service("reload")} />
        <Button size="sm" variant="secondary" label="nginx -t" icon={icon("checkup-list")} disabled={actions.busy} onPress={() => service("test")} />
      </View>
      {output ? <CodeBlock text={output} maxHeight={190} /> : null}
    </Section> : null}
    <Section title={t("Sitios")}>
      <View style={row}>
        {canCreate ? <Button size="sm" label={t("Nuevo sitio")} icon={icon("plus")} onPress={onNewSite} /> : null}
        <Button size="sm" variant="secondary" label={t("Ver sitios")} icon={icon("world")} onPress={onOpenSites} />
      </View>
      {onDiagnose ? <View style={{ gap: 8 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Investigar un sitio")}</Text>
        <Text style={muted}>{t("Elige un sitio para revisar su configuración y errores recientes con el asistente.")}</Text>
        <Select value={aiSite || sites[0]?.name || ""} onChange={setAiSite} accessibilityLabel={t("Sitio")} disabled={!sites.length} options={sites.map(site => ({ value: site.name, label: site.name }))} />
        <Button size="sm" variant="secondary" label={t("Diagnosticar con IA")} icon={icon("sparkles")} disabled={!sites.length} style={{ alignSelf: "flex-start" }} onPress={() => onDiagnose(aiSite || sites[0]!.name)} />
      </View> : null}
    </Section>
    <Section title={t("Certificados SSL/TLS")} hint={t("Emite un certificado Let's Encrypt y activa HTTPS en el sitio. Comprueba abajo que la renovación esté programada.")}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Renovación automática")}</Text>
      <Text style={{ color: renewal.data?.automatic ? tokens.success : tokens.textSecondary, fontSize: 12 }}>{renewal.error && !renewal.data ? t("No se pudo comprobar o configurar la renovación.") : serverRenewal(renewal.data)}</Text>
      <View style={row}>
        {admin ? <><Button size="sm" variant="secondary" label={t("Configurar renovación")} loading={actions.busy} onPress={() => void certbot.configure()} /><Button size="sm" variant="secondary" label={t("Probar renovación")} loading={actions.busy} onPress={() => void certbot.test()} /></> : null}
        <Button size="sm" label={t("Habilitar HTTPS en un sitio")} icon={icon("lock")} onPress={onHttps} />
      </View>
      {certbot.output ? <CodeBlock text={certbot.output} maxHeight={190} /> : null}
    </Section>
    {admin ? <PerformanceSection actions={actions} visible={visible} /> : null}
    {admin ? <Section title={t("nginx.conf global")} right={<Button size="sm" variant="secondary" label={t("Editar (avanzado)")} disabled={!config.data?.content} onPress={() => onEditConf(config.data?.content ?? "")} />}>
      <CodeBlock text={config.data?.content ?? (config.error ? t("No se pudo leer nginx.conf") : t("Cargando…"))} />
    </Section> : null}
  </>;
}

function PerformanceSection({ actions, visible }: { actions: ServerActions; visible: boolean }) {
  const { panelId, token } = actions;
  const state = useServerResource<Performance>(() => callServerApi(panelId, token, "GET", "/api/nginx/performance"), [panelId, token], { enabled: visible });
  const [draft, setDraft] = useState<Draft | null>(null);
  const tokens = getThemeTokens(useTheme().theme === "dark");
  useEffect(() => setDraft(null), [panelId]);
  const values = draft ?? draftOf(state.data);
  const set = (patch: Partial<Draft>) => setDraft({ ...values, ...patch });
  const check = (key: "gzip" | "sendfile" | "openFileCache" | "proxyCache", label: string) => <Checkbox label={label} value={values[key]} onChange={value => set({ [key]: value })} />;
  const field = (key: "gzipLevel" | "staticCacheDays" | "keepaliveTimeout" | "workerConnections", label: string) => <Field label={label}><Input value={values[key]} onChangeText={value => set({ [key]: value.replace(/\D/g, "") })} keyboardType="number-pad" /></Field>;
  const title = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{text}</Text>;
  return <Section title={t("Mejorar rendimiento")}>
    {state.error && !state.data ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{t("No se pudo leer el rendimiento")}</Text> : null}
    {title(t("Compresión y caché"))}
    {check("gzip", t("Compresión gzip"))}
    {field("gzipLevel", t("Nivel gzip (1–9)"))}
    {check("sendfile", t("Servir estáticos rápido (sendfile, tcp_nopush)"))}
    {check("openFileCache", t("open_file_cache (descriptores de archivo)"))}
    {check("proxyCache", t("Caché de respuestas proxied (proxy_cache)"))}
    {field("staticCacheDays", t("Validez de caché proxied (días)"))}
    {title(t("Conexiones"))}
    {field("keepaliveTimeout", "keepalive_timeout (s)")}
    <Field label="worker_processes"><Input value={values.workerProcesses} onChangeText={workerProcesses => set({ workerProcesses })} placeholder={t("auto o un número")} autoCapitalize="none" autoCorrect={false} /></Field>
    {field("workerConnections", t("worker_connections (concurrencia por worker)"))}
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Conexiones simultáneas aprox. = worker_processes × worker_connections.")}</Text>
    <Button label={t("Aplicar y validar")} loading={actions.busy} disabled={!state.data} style={{ alignSelf: "flex-start" }} onPress={() => void actions.attempt(async () => {
      await actions.send("PUT", "/api/nginx/performance", performanceBody(values), t("nginx -t falló o no se pudo aplicar"));
      actions.notify(t("Rendimiento aplicado y validado"));
      await state.reload(); setDraft(null);
    })} />
  </Section>;
}
