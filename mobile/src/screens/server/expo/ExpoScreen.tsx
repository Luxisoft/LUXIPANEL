// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { callServerApi, serverExpoApi } from "../../../api/serverApi";
import { Field, InfoBox } from "../../../components/server/Form";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { RelatedModuleSettings } from "../../../components/server/RelatedModuleSettings";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { useWorkspaceModuleTab } from "../../main/use-workspace-module-tab";
import { listOf, useGet, useNotice, useTokens } from "../service-bits";
import { BuildDialog, DeviceDialog, OtaDialog, SubmitDialog, WebhookDialog } from "./expo-dialogs";
import { hasToken, type ExpoBuild, type ExpoConfig, type ExpoEnvVar, type ExpoProject, type ExpoStoreCredentials } from "./expo-types";
import { ExpoAccount } from "./ExpoAccount";
import { ExpoBuilds } from "./ExpoBuilds";
import { ExpoEnvironment } from "./ExpoEnvironment";
import { ExpoProjectCards, useInstaller, useLiveSessions } from "./ExpoProjectCards";
import { ExpoProjectList, LinkDrawer, Readiness, type ProjectAction } from "./ExpoProjectList";
import { ExpoStores } from "./ExpoStores";
import { LiveQrDrawer } from "./LiveQrDrawer";

const NO_PROJECTS: ExpoProject[] = [];
type Dialog = { kind: "build"; project: ExpoProject; profile?: "development" | "production" } | { kind: "submit"; project: ExpoProject; platform: "android" | "ios" }
  | { kind: "ota" | "qr" | "link" | "webhook" | "device"; project: ExpoProject } | { kind: "variable" };

/** Expo apps of the server: account, projects, EAS builds, stores and variables. */
export function ExpoScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens(), { notify, notice } = useNotice();
  const [tab, setTab] = useWorkspaceModuleTab<string>("account");
  const [dialog, setDialog] = useState<Dialog | null>(null), [chosen, setChosen] = useState(""), [stopping, setStopping] = useState("");
  const config = useGet<ExpoConfig>(panelId, token, "/api/expo/config");
  const read = useGet<ExpoProject[]>(panelId, token, "/api/expo/projects");
  const projects = Array.isArray(read.data) ? read.data : NO_PROJECTS;
  // The last project used on this server, a linked one, or the first.
  const selected = projects.find(item => item.path === chosen) ?? projects.find(item => item.projectId) ?? projects[0] ?? null;
  const storageKey = `luxipanel:expo-project:${panelId}`;
  useEffect(() => { void AsyncStorage.getItem(storageKey).then(path => { if (path) setChosen(old => old || path); }, () => {}); }, [storageKey]);
  const choose = (project: ExpoProject) => { setChosen(project.path); void AsyncStorage.setItem(storageKey, project.path).catch(() => {}); };

  const body = { path: selected?.path ?? "", ...(selected?.projectId ? { projectId: selected.projectId } : {}) };
  const scope = [panelId, token, body.path, selected?.projectId];
  const builds = useServerResource<ExpoBuild[]>(() => serverExpoApi.buildList(panelId, token, { ...body, limit: 50 }), scope, { enabled: !!selected });
  const variables = useServerResource<ExpoEnvVar[]>(() => serverExpoApi.envList(panelId, token, body), scope, { enabled: !!selected && tab === "environment" });
  const stores = useServerResource<ExpoStoreCredentials>(() => callServerApi(panelId, token, "POST", "/api/expo/store-credentials", body), scope, { enabled: !!selected && tab === "store" });
  const live = useLiveSessions(panelId, token, projects);
  const installer = useInstaller(panelId, token, () => { notify(nativeText("Dependencias instaladas")); void read.reload(); });
  // EAS takes a few seconds to list a new build.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]), reloadBuilds = useRef(builds.reload);
  reloadBuilds.current = builds.reload;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const launched = () => {
    done("Build lanzado — aparecerá en el historial en unos segundos");
    void builds.reload();
    timers.current = [8000, 20000].map(delay => setTimeout(() => void reloadBuilds.current(), delay));
  };
  const reload = async () => { await Promise.all([config.reload(), read.reload(), selected ? builds.reload() : null, selected && tab === "environment" ? variables.reload() : null, selected && tab === "store" ? stores.reload() : null]); };

  const close = () => setDialog(null);
  const done = (message: string) => { close(); notify(nativeText(message)); };
  const stop = async (project: ExpoProject) => {
    setStopping(project.path);
    const result = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", "/api/expo/dev-client/stop", { path: project.path }));
    setStopping("");
    if (result.ok) live.set(project.path, null);
    notify(result.ok ? nativeText("Servidor de pruebas detenido") : result.error || nativeText("No se pudo detener"), !result.ok);
  };
  const act = (action: ProjectAction, project: ExpoProject) => {
    if (action === "stop") { void stop(project); return; }
    if (action !== "qr") choose(project);
    if (action === "build-dev" || action === "build-prod") setDialog({ kind: "build", project, profile: action === "build-dev" ? "development" : "production" });
    else if (action === "submit-android" || action === "submit-ios") setDialog({ kind: "submit", project, platform: action === "submit-ios" ? "ios" : "android" });
    else if (action !== "select") setDialog({ kind: action, project });
  };
  const empty = <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{nativeText("No se han detectado proyectos Expo en este servidor.")}</Text>;
  const spinner = <ActivityIndicator color={tokens.brand} />;
  const list = (content: React.ReactNode) => read.loading && !read.data ? spinner : projects.length ? content : read.error ? null : empty;
  const picker = projects.length ? <Field label={nativeText("Proyecto seleccionado")}>
    <Select value={selected?.path ?? ""} onChange={path => { const project = projects.find(item => item.path === path); if (project) choose(project); }} options={projects.map(item => ({ value: item.path, label: item.name ?? item.slug ?? item.path }))} />
  </Field> : null;
  const sectionError = tab === "builds" ? builds.error : tab === "environment" ? variables.error : tab === "store" ? stores.error : null;
  const common = { panelId, token, onClose: close };

  return <>
    <ServerModuleScreen title="Expo" subtitle={nativeText("Gestiona tus apps Expo / React Native desde el panel: builds EAS, envíos a las tiendas, actualizaciones OTA, QR de dev-client y cuotas.")} onBack={onBack}
      settingsPages={[{ key: "related", label: nativeText("Relacionados"), content: <RelatedModuleSettings modules={["files", "assistant", "repository-store"]} /> }]}
      tabs={[{ key: "account", label: nativeText("Cuenta de Expo") }, { key: "projects", label: nativeText("Proyectos"), count: projects.length }, { key: "builds", label: nativeText("Historial de builds") }, { key: "store", label: nativeText("Cuentas de tiendas") }, { key: "environment", label: nativeText("Variables y secretos") }]}
      activeTab={tab} onTabChange={setTab} guardCode={read.guardCode ?? config.guardCode} error={read.error ?? config.error ?? sectionError} onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={read.loading || config.loading}
      action={tab === "builds" && selected ? { label: nativeText("Lanzar build"), icon: <Ti name="rocket" />, onPress: () => setDialog({ kind: "build", project: selected }) } : tab === "environment" && selected ? { label: nativeText("Añadir variable"), icon: <Ti name="plus" />, onPress: () => setDialog({ kind: "variable" }) } : null}>
      <ModuleTabPanel active={tab === "account"}>
        <ExpoAccount panelId={panelId} token={token} config={config.data} path={selected?.path} notify={notify} onChanged={() => void reload()} />
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{nativeText("Probar proyectos")}</Text>
          <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Abre el QR del servidor de pruebas y escanéalo con la app de desarrollo instalada en tu teléfono.")}</Text>
        </View>
        {list(<ExpoProjectCards projects={projects} sessions={live.sessions} installer={installer} onOpenQr={project => setDialog({ kind: "qr", project })} />)}
      </ModuleTabPanel>
      <ModuleTabPanel active={tab === "projects"}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button size="sm" variant="secondary" icon={<Ti name="link" />} label={nativeText("Vincular proyecto")} onPress={() => selected ? setDialog({ kind: "link", project: selected }) : notify(nativeText("Crea o detecta primero un proyecto Expo en el servidor"), true)} />
          <Button size="sm" variant="secondary" icon={<Ti name="refresh" />} label={nativeText("Actualizar")} loading={read.loading && !!read.data} onPress={() => void read.reload()} />
        </View>
        {list(<ExpoProjectList projects={projects} selected={selected} sessions={live.sessions} stopping={stopping} installer={installer} onAction={act} />)}
        <Readiness project={selected} tokenSet={!!config.data && hasToken(config.data)} />
      </ModuleTabPanel>
      {tab === "account" || tab === "projects" ? null : picker}
      <ModuleTabPanel active={tab === "builds"}>{selected ? <ExpoBuilds key={selected.path} panelId={panelId} token={token} project={selected} builds={listOf(builds.data)} loading={builds.loading} notify={notify} onReload={() => void builds.reload()} />
        : <InfoBox tone="info">{nativeText("Crea o vincula un proyecto Expo para ver su historial de builds.")}</InfoBox>}</ModuleTabPanel>
      <ModuleTabPanel active={tab === "store"}>{selected ? <ExpoStores key={selected.path} panelId={panelId} token={token} project={selected} credentials={stores.data} loading={stores.loading} notify={notify} onSaved={() => void stores.reload()} onWebhook={() => setDialog({ kind: "webhook", project: selected })} onDevice={() => setDialog({ kind: "device", project: selected })} />
        : <InfoBox tone="info">{nativeText("Crea o vincula un proyecto Expo para gestionar sus cuentas de tienda.")}</InfoBox>}</ModuleTabPanel>
      <ModuleTabPanel active={tab === "environment"}>{selected ? <ExpoEnvironment key={selected.path} panelId={panelId} token={token} project={selected} variables={listOf(variables.data)} loading={variables.loading} creating={dialog?.kind === "variable"} notify={notify} onCloseCreate={close} onReload={() => void variables.reload()} />
        : <InfoBox tone="info">{nativeText("Crea o vincula un proyecto Expo para gestionar sus variables.")}</InfoBox>}</ModuleTabPanel>
      {dialog?.kind === "build" ? <BuildDialog {...common} path={dialog.project.path} name={dialog.project.name ?? dialog.project.path} profile={dialog.profile} onLaunched={launched} /> : null}
      {dialog?.kind === "submit" ? <SubmitDialog {...common} path={dialog.project.path} platform={dialog.platform} onSubmitted={() => done("Envío iniciado")} /> : null}
      {dialog?.kind === "ota" ? <OtaDialog {...common} path={dialog.project.path} onPublished={() => done("Update publicado")} onToast={notify} /> : null}
      {dialog?.kind === "link" ? <LinkDrawer {...common} project={dialog.project} onLinked={() => { done("Proyecto vinculado"); void read.reload(); }} /> : null}
      {dialog?.kind === "webhook" ? <WebhookDialog {...common} path={dialog.project.path} onSaved={() => done("Webhook registrado")} onToast={notify} /> : null}
      {dialog?.kind === "device" ? <DeviceDialog {...common} path={dialog.project.path} onToast={notify} /> : null}
      {dialog?.kind === "qr" ? <LiveQrDrawer key={dialog.project.path} {...common} project={dialog.project} session={live.sessions[dialog.project.path]} onSession={session => live.set(dialog.project.path, session)} /> : null}
    </ServerModuleScreen>
    {notice}
  </>;
}
