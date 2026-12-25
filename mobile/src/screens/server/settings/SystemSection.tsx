// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { InfoBox } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import type { PanelReleaseStatus } from "../../../features/app/panel-releases";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { formatMessage, getMessages } from "../../../i18n";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { fmtBytes, fmtUptime, RESTART_SERVICES, type SysInfo } from "./settings-types";

type Look = { ops: ServerActions; tokens: ThemeTokens; language: string };
type Operation = { tag?: string; branch?: string; status: string; stage?: string; error?: string; rollbackError?: string };
type Backup = { id: string | number; label?: string; status?: string; size?: number; sizeBytes?: number; createdAt?: string };
const RELEASE_POLL_MS = 10_000;

function Heading({ icon, title, hint, tokens }: { icon: TiName; title: string; hint?: string; tokens: ThemeTokens }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
    <Ti name={icon} size={20} color={tokens.brand} />
    <View style={{ flex: 1 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{title}</Text>
      {hint ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  </View>;
}

export function ReleaseCard({ ops, tokens }: Look) {
  const status = useServerResource<PanelReleaseStatus>(() => callServerApi(ops.panelId, ops.token, "GET", "/api/ui/releases"), [ops.panelId, ops.token]);
  const [tag, setTag] = useState("");
  const reload = useRef(status.reload);
  reload.current = status.reload;
  useEffect(() => { const timer = setInterval(() => void reload.current(), RELEASE_POLL_MS); return () => clearInterval(timer); }, []);
  const data = status.data, installed = data?.installed?.tag ?? (data?.currentVersion ? `v${data.currentVersion}` : "—"), commit = data?.installed?.commit?.slice(0, 12);
  const operation = data?.operation as Operation | null | undefined, running = operation?.status === "running";
  const line = (text: string) => <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{text}</Text>;
  const install = () => ops.ask({ title: nativeText("Cambiar o restaurar versión"), message: `${nativeText("Instalar versión")}: ${tag}`, confirmLabel: nativeText("Instalar versión"), danger: false, run: async () => {
    await ops.send("POST", "/api/admin/system/releases/install", { tag }, nativeText("No se pudo iniciar la instalación."));
    await status.reload();
  } });
  return <View style={moduleSection(tokens, 12)}>
    <Heading icon="versions" title={nativeText("Versión de LUXIPANEL")} tokens={tokens} />
    {!data && status.loading ? <ModuleLoading /> : null}
    {status.error || data?.error ? <InfoBox tone="warn">{nativeText("No se pudo consultar GitHub.")}</InfoBox> : null}
    {data ? <>
      {line(nativeText("Instalada: {version}", { version: [installed, commit].filter(Boolean).join(" · ") }))}
      {data.latest ? line(nativeText("Última publicada: {version}", { version: [data.latest.tag, data.latest.name].filter(Boolean).join(" · ") })) : null}
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Cambiar o restaurar versión")}</Text>
      <Select value={tag} onChange={setTag} placeholder={nativeText("Selecciona una Release")} showPlaceholderWhenEmpty disabled={running} options={(data.releases ?? []).filter(row => row.tag !== installed).map(row => ({ value: row.tag, label: [row.tag, row.name].filter(Boolean).join(" · ") }))} />
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={running ? nativeText("En curso…") : nativeText("Instalar versión")} icon={<Ti name="download" size={15} />} disabled={!tag || running || ops.busy} onPress={install} />
      {operation ? line([
        nativeText("Operación {tag}: {status}", { tag: operation.tag ?? operation.branch ?? "—", status: operation.status }), operation.stage, operation.error,
        operation.rollbackError ? nativeText("Restauración fallida: {error}", { error: operation.rollbackError }) : "",
      ].filter(Boolean).join(" · ")) : null}
    </> : null}
  </View>;
}

function BackupList({ rows, selected, onSelect, tokens, language }: { rows: Backup[]; selected: string; onSelect: (id: string) => void; tokens: ThemeTokens; language: string }) {
  if (!rows.length) return <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{nativeText("No hay backups disponibles.")}</Text>;
  return <View accessibilityRole="radiogroup">{rows.map((row, index) => {
    const id = String(row.id), on = id === selected, date = new Date(row.createdAt ?? NaN), size = row.size ?? row.sizeBytes;
    return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onSelect(id)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderColor: tokens.border }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: on ? 5 : 1, borderColor: on ? tokens.brand : tokens.textMuted }} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{row.label ?? `Backup #${id}`}</Text>
        <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{[Number.isNaN(date.getTime()) ? "" : date.toLocaleString(language), row.status, size != null ? fmtBytes(size) : ""].filter(Boolean).join(" · ")}</Text>
      </View>
    </Pressable>;
  })}</View>;
}

export function SystemSection({ ops, tokens, language, hasBackups, onReset }: Look & { hasBackups: boolean; onReset: () => void }) {
  const t = getMessages(language).serverSettings.system;
  const { panelId, token } = ops;
  const [service, setService] = useState(RESTART_SERVICES[0]!);
  const [backup, setBackup] = useState("");
  const info = useServerResource<SysInfo>(() => callServerApi(panelId, token, "GET", "/api/admin/system/info"), [panelId, token]);
  const backups = useServerResource<Backup[] | { items?: Backup[] }>(() => callServerApi(panelId, token, "GET", "/api/backups"), [panelId, token], { enabled: hasBackups });
  const rows = Array.isArray(backups.data) ? backups.data : backups.data?.items ?? [];
  // The server only restores the assistant's defaults, so the warning says exactly that.
  const resetHint = nativeText("Devuelve el asistente de IA a su proveedor y modelo de fábrica y lo deja activado. Los demás ajustes, los usuarios y los módulos no cambian.");
  const askReset = () => ops.ask({ title: nativeText("Restablecer ajustes"), message: resetHint, confirmLabel: nativeText("Sí, restablecer"), run: async () => { await ops.send("POST", "/api/settings/reset", {}); ops.notify(nativeText("Ajustes restablecidos")); onReset(); } });
  const askRestore = () => ops.ask({ title: nativeText("Restaurar backup"), message: nativeText("¿Restaurar el backup \"{id}\"?", { id: backup }), confirmLabel: nativeText("Continuar"),
    run: async () => ops.notify(nativeText("La restauracion de backups aun no esta disponible desde este panel."), true) });
  const askRestart = () => ops.ask({ title: t.restartConfirmTitle, message: formatMessage(t.restartConfirm, { service }), confirmLabel: t.confirm, run: async () => { await ops.send("POST", "/api/admin/tools/restart-service", { service }); ops.notify(t.restartedToast); } });
  const askRebuild = () => ops.ask({ title: t.rebuildConfirmTitle, message: t.rebuildConfirm, confirmLabel: t.confirm, danger: false, run: async () => { await ops.send("POST", "/api/admin/tools/rebuild-maps"); ops.notify(t.rebuiltToast); } });
  const s = info.data;
  const facts: [string, string][] = s ? [
    [t.hostname, s.hostname ?? "—"], [t.os, [s.platform, s.release, s.arch].filter(Boolean).join(" ") || "—"], [t.cpu, s.cpu?.model ?? "—"], [t.cores, String(s.cpu?.cores ?? "—")], [t.load, String(s.cpu?.loadAvg?.["1m"] ?? "—")],
    [t.memory, `${fmtBytes(s.memory?.used)} / ${fmtBytes(s.memory?.total)} (${s.memory?.usagePercent ?? "0"}%)`], [t.disk, `${fmtBytes(s.disk?.used)} / ${fmtBytes(s.disk?.total)} (${s.disk?.percent ?? "0"}%)`], [t.uptime, fmtUptime(s.uptime)],
  ] : [];
  return <View style={{ gap: 14 }}>
    <ReleaseCard ops={ops} tokens={tokens} language={language} />
    <View style={moduleSection(tokens, 12)}>
      <Heading icon="refresh" title={nativeText("Restablecer ajustes")} hint={nativeText("Restaura los ajustes del panel a los valores de fábrica.")} tokens={tokens} />
      <View style={{ gap: 4, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: withAlpha(tokens.warning, 0.3), backgroundColor: withAlpha(tokens.warning, 0.1) }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText("Advertencia")}</Text>
        <Text style={{ color: tokens.textSecondary, fontSize: 12, lineHeight: 18 }}>{resetHint}</Text>
      </View>
    </View>
    {hasBackups ? <View style={moduleSection(tokens, 12)}>
      <Heading icon="history" title={nativeText("Restaurar desde backup")} hint={nativeText("Restaura el panel desde un backup previo (módulo Backups requerido).")} tokens={tokens} />
      {backups.error ? <Text style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(backups.error)}</Text> : !backups.data ? <ModuleLoading /> : <BackupList rows={rows} selected={backup} onSelect={setBackup} tokens={tokens} language={language} />}
    </View> : <View style={moduleSection(tokens, 6)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText("Restauración desde backup no disponible")}</Text>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Instala el módulo Copias de seguridad desde el panel de módulos para habilitar esta función.")}</Text>
    </View>}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="danger" label={nativeText("Restablecer ajustes de fábrica")} icon={<Ti name="refresh" size={15} />} onPress={askReset} />
      {hasBackups ? <Button size="sm" variant="secondary" label={nativeText("Restaurar backup seleccionado")} icon={<Ti name="history" size={15} />} disabled={!backup} onPress={askRestore} /> : null}
    </View>
    {/* The two cards below only exist in the app. */}
    <View style={moduleSection(tokens, 10)}>
      <Heading icon="server" title={t.infoTitle} tokens={tokens} />
      {info.error ? <Text style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(info.error)}</Text> : !s ? <ModuleLoading /> : null}
      {facts.map(([label, value]) => <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text><Text style={{ flexShrink: 1, color: tokens.textSecondary, fontSize: 12, textAlign: "right" }}>{value}</Text>
      </View>)}
    </View>
    <View style={moduleSection(tokens, 10)}>
      <Heading icon="settings" title={t.toolsTitle} tokens={tokens} />
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t.restartService}</Text>
      <Select value={service} onChange={setService} options={RESTART_SERVICES.map(value => ({ value, label: value }))} />
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={t.run} icon={<Ti name="refresh" size={15} />} onPress={askRestart} />
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t.rebuildHint}</Text>
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={t.rebuild} icon={<Ti name="mail" size={15} />} onPress={askRebuild} />
    </View>
  </View>;
}
