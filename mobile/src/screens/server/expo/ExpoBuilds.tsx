// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { callServerApi, serverExpoApi } from "../../../api/serverApi";
import { Checkbox, ConfirmDialog, InfoBox } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { actionIcon, errorOf, useTokens, type Notify } from "../service-bits";
import { buildCancellable, buildHasLogs, buildStatusLabel, filterBuilds, filterLogs, fmtDate, logText, NO_BUILD_FILTERS, profileLabel, statusKind, type BuildFilters, type BuildLogs, type ExpoBuild, type ExpoProject } from "./expo-types";
import { Qr } from "./LiveQrDrawer";

const TONES = { ok: "success", danger: "danger", amber: "warning", sky: "info", neutral: "neutral" } as const;
export const toneOf = (kind: string) => TONES[kind as keyof typeof TONES] ?? "neutral";
type Common = { panelId: string; token: string; project: ExpoProject; notify: Notify };

/** Build history of the project, with its filters and row menu. */
export function ExpoBuilds({ panelId, token, project, builds, loading, notify, onReload }: Common & { builds: ExpoBuild[]; loading: boolean; onReload: () => void }) {
  const [filters, setFilters] = useState<BuildFilters>(NO_BUILD_FILTERS);
  const [open, setOpen] = useState<{ action: string; build: ExpoBuild } | null>(null);
  const close = () => setOpen(null);
  const select = (key: "status" | "platform" | "profile", all: string, label: (value: string) => string) => <Select style={{ flexGrow: 1, flexBasis: 140 }} accessibilityLabel={nativeText(all)} value={filters[key]} onChange={value => setFilters(old => ({ ...old, [key]: value }))}
    options={[{ value: "", label: nativeText(all) }, ...[...new Set(builds.map(build => build[key]).filter((value): value is string => !!value))].sort().map(value => ({ value, label: label(value) }))]} />;
  const cancel = (build: ExpoBuild) => runServerMutation(panelId, token, () => serverExpoApi.buildCancel(panelId, token, { path: project.path, buildId: build.id }));
  const active = Object.values(filters).some(Boolean);
  return <>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {select("status", "Estado: todos", buildStatusLabel)}
      {select("platform", "Plataforma: todas", value => value)}
      {select("profile", "Perfil: todos", profileLabel)}
      <View style={{ flexGrow: 1, flexBasis: 140 }}><DateTimeField withTime={false} clearable label={nativeText("Desde")} value={filters.from} onChange={from => setFilters(old => ({ ...old, from }))} /></View>
      <View style={{ flexGrow: 1, flexBasis: 140 }}><DateTimeField withTime={false} clearable label={nativeText("Hasta")} value={filters.to} onChange={to => setFilters(old => ({ ...old, to }))} /></View>
      <Button size="sm" variant="ghost" icon={<Ti name="filter-off" />} label={nativeText("Limpiar")} disabled={!active} onPress={() => setFilters(NO_BUILD_FILTERS)} />
    </View>
    <ServerDataTable settingsId="builds" title={nativeText("Historial de builds")} rows={filterBuilds(builds, filters)} rowKey={build => build.id} rowName={build => `${build.appName ?? project.name ?? ""} ${build.id.slice(0, 8)}`.trim()} loading={loading}
      columns={[
        { id: "app", header: nativeText("App"), cell: build => build.appName ?? project.name ?? "—", sortable: true, sortValue: build => build.appName ?? project.name ?? "", hideable: false, width: 150 },
        { id: "status", header: nativeText("Estado"), cell: build => <StatusBadge tone={toneOf(statusKind(build.status))} label={buildStatusLabel(build.status)} />, sortable: true, sortValue: build => buildStatusLabel(build.status), hideable: false, width: 130 },
        { id: "platform", header: nativeText("Plataforma"), cell: build => build.platform ?? "—", sortable: true, sortValue: build => build.platform ?? "", width: 110 },
        { id: "profile", header: nativeText("Perfil"), cell: build => profileLabel(build.profile), sortable: true, sortValue: build => profileLabel(build.profile), width: 120 },
        { id: "date", header: nativeText("Fecha"), cell: build => fmtDate(build.createdAt), sortable: true, sortValue: build => build.createdAt ?? "", width: 150 },
      ]}
      rowActions={[
        { id: "logs", label: nativeText("Registros"), icon: actionIcon("file-text"), applies: buildHasLogs },
        { id: "qr", label: nativeText("QR"), icon: actionIcon("qrcode"), applies: build => !!(build.url || build.artifactUrl) },
        { id: "open", label: nativeText("Abrir enlace"), icon: actionIcon("external-link"), applies: build => !!build.url },
        { id: "cancel", label: nativeText("Cancelar build"), icon: actionIcon("player-stop"), danger: true, applies: buildCancellable },
      ]}
      onRowAction={(action, build) => { if (action === "open") void Linking.openURL(build.url!); else setOpen({ action, build }); }}
      bulkActions={[{ id: "cancel", label: nativeText("Cancelar build"), icon: actionIcon("player-stop"), danger: true, applies: buildCancellable, run: cancel }]} onBulkDone={onReload} />
    {open?.action === "logs" ? <LogsDrawer key={open.build.id} panelId={panelId} token={token} project={project} build={open.build} notify={notify} onClose={close} /> : null}
    {open?.action === "qr" ? <InstallDrawer build={open.build} onClose={close} /> : null}
    <ConfirmDialog visible={open?.action === "cancel"} danger title={nativeText("Cancelar build")} message={nativeText("¿Cancelar este build?")} confirmLabel={nativeText("Cancelar build")} cancelLabel={nativeText("Cancelar")} onCancel={close}
      onConfirm={async () => {
        const result = await cancel(open!.build);
        if (!result.ok) throw errorOf(result.error);
        close(); notify(nativeText("Build cancelado")); onReload();
      }} />
  </>;
}

/** Install page of a build, to open it on another phone. */
function InstallDrawer({ build, onClose }: { build: ExpoBuild; onClose: () => void }) {
  const tokens = useTokens();
  const url = (build.url ?? build.artifactUrl)!;
  const note = { color: tokens.textMuted, fontSize: 13, textAlign: "center" } as const;
  return <FormDrawer visible onClose={onClose} title={nativeText("Instalar build")}>
    <View style={{ gap: 12 }}>
      <Text style={note}>{nativeText("Escanea para abrir la página de instalación de este build en tu dispositivo.")}</Text>
      <Qr value={url} label={nativeText("QR para instalar/descargar este build")} />
      <Text style={note}>{build.status === "finished" ? nativeText("Build listo para instalar.") : nativeText("Estado: {status} — el enlace funcionará cuando termine.", { status: buildStatusLabel(build.status) })}</Text>
      <Text selectable style={[note, { fontSize: 12 }]}>{url}</Text>
      <Button variant="secondary" icon={<Ti name="external-link" />} label={nativeText("Abrir enlace")} onPress={() => void Linking.openURL(url)} />
      {build.artifactUrl ? <Button variant="secondary" icon={<Ti name="download" />} label={nativeText("Descargar artefacto")} onPress={() => void Linking.openURL(build.artifactUrl!)} /> : null}
    </View>
  </FormDrawer>;
}

/** Question for the assistant: warnings and errors when there are any, or the end of the log. */
export function logPrompt(project: ExpoProject, build: ExpoBuild, logs: BuildLogs): string {
  const important = filterLogs(logs.lines, "", true);
  return nativeText("Analiza el fallo de este build de EAS (Expo) y dime la causa raíz y los pasos concretos para resolverlo en el servidor conectado.\n\nProyecto: {projectName} ({projectPath})\nBuild: {buildId} · {platform} · perfil {profile} · estado {status}\n{expoLine}\n{errorBlock}\n\nRegistro relevante:\n```\n{logText}\n```\n", {
    projectName: project.name ?? build.appName ?? "?", projectPath: project.path, buildId: build.id, platform: build.platform ?? "?", profile: build.profile ?? "?", status: build.status ?? "?", expoLine: build.url ? `Expo: ${build.url}` : "",
    errorBlock: logs.error ? nativeText("Error EAS: {code} — {message}", { code: logs.error.errorCode ?? "", message: logs.error.message ?? "" }) : nativeText("El build no expone un error estructurado; deduce la causa del registro."),
    logText: (important.length ? important : logs.lines).slice(-300).map(logText).join("\n"),
  });
}

const SHOWN_LINES = 500;
function LogsDrawer({ panelId, token, project, build, notify, onClose }: Common & { build: ExpoBuild; onClose: () => void }) {
  const tokens = useTokens(), context = useContext(NativeModuleContext);
  const [query, setQuery] = useState(""), [errorsOnly, setErrorsOnly] = useState(build.status === "errored");
  const read = useServerResource<BuildLogs>(() => callServerApi(panelId, token, "POST", "/api/expo/build-logs", { buildId: build.id }), [panelId, token, build.id]);
  const logs = read.data, lines = filterLogs(logs?.lines ?? [], query, errorsOnly);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const copy = () => void Clipboard.setStringAsync(logs!.lines.map(logText).join("\n")).then(() => notify(nativeText("Registro copiado")), () => notify(nativeText("No se pudo copiar"), true));
  const analyze = () => {
    const prompt = logPrompt(project, build, logs!);
    onClose();
    notify(nativeText("Abriendo el asistente IA para analizar el error…"));
    context?.openModule?.("assistant");
    void askAssistant(panelId, token, prompt);
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Registro del build")} footer={<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {build.url ? <Button size="sm" variant="ghost" label={nativeText("Abrir en Expo ↗")} onPress={() => void Linking.openURL(build.url!)} /> : null}
    <Button size="sm" variant="secondary" icon={<Ti name="copy" />} label={nativeText("Copiar")} disabled={!logs} onPress={copy} />
    {build.status === "errored" && context?.openModule && context.canAsk !== false ? <Button size="sm" icon={<Ti name="sparkles" />} label={nativeText("Analizar con IA")} disabled={!logs} onPress={analyze} /> : null}
  </View>}>
    <View style={{ gap: 10 }}>
      <Text style={muted}>{[build.appName ?? project.name, build.platform, build.profile && profileLabel(build.profile), buildStatusLabel(build.status)].filter(Boolean).join(" · ")}</Text>
      {logs?.error ? <InfoBox tone="danger">{[logs.error.errorCode, logs.error.message].filter(Boolean).join("\n")}</InfoBox> : null}
      {logs?.error?.docsUrl ? <Button size="sm" variant="ghost" label={nativeText("Documentación ↗")} onPress={() => void Linking.openURL(logs.error!.docsUrl!)} /> : null}
      <Input draft={false} value={query} onChangeText={setQuery} placeholder={nativeText("Filtrar líneas…")} autoCapitalize="none" autoCorrect={false} />
      <Checkbox value={errorsOnly} onChange={setErrorsOnly} label={nativeText("Solo errores/avisos")} />
      {read.loading && !logs ? <View style={{ flexDirection: "row", gap: 8 }}><ActivityIndicator color={tokens.brand} /><Text style={muted}>{nativeText("Cargando registro…")}</Text></View> : null}
      {read.error ? <InfoBox tone="danger">{read.error || nativeText("No se pudo obtener el registro")}</InfoBox> : null}
      {logs ? <>
        {logs.truncated ? <Text style={{ color: tokens.warning, fontSize: 12 }}>{nativeText("Registro recortado: mostrando las últimas {count} líneas.", { count: logs.lines.length })}</Text> : null}
        <Text style={muted}>{lines.length ? nativeText("{visible} / {total} líneas", { visible: Math.min(lines.length, SHOWN_LINES), total: logs.lines.length }) : nativeText("Sin líneas que coincidan.")}</Text>
        <ScrollView nestedScrollEnabled style={{ maxHeight: 420, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgInput }} contentContainerStyle={{ padding: 10 }}>
          {lines.slice(-SHOWN_LINES).map((line, index) => <Text selectable key={index} style={{ fontFamily: "monospace", fontSize: 11, lineHeight: 16, color: (line.level ?? 0) >= 50 ? tokens.danger : line.level === 40 ? tokens.warning : tokens.textSecondary }}>{logText(line)}</Text>)}
        </ScrollView>
      </> : null}
    </View>
  </FormDrawer>;
}
