// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { InfoBox } from "../../../components/server/Form";
import { ModuleGrid } from "../../../components/server/ModuleLayouts";
import { pillColors, type PillKind } from "../../../components/server/badges";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { useTheme } from "../../../hooks/useTheme";
import { getMessages } from "../../../i18n";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens } from "../../../theme/colors";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { IconDeviceMobile } from "./expo-icons";
import type { DevClientSession, ExpoInstallStatus, ExpoProject } from "./expo-types";
import { clientLabel, isLive, sessionClient } from "./live-session";

const POLL_MS = 15_000;
const INSTALL_POLL_MS = 3_000;
export type LiveSessions = Record<string, DevClientSession | undefined>;

/** Test servers running for the listed projects; read every 15 s while they are on screen. */
export function useLiveSessions(panelId: string, token: string, projects: ExpoProject[]) {
  const visible = useNativeModuleVisible();
  const [sessions, setSessions] = useState<LiveSessions>({});
  // A start or stop made here wins over a read that was already on its way.
  const changes = useRef(new Map<string, number>()).current;
  const set = useCallback((path: string, session: DevClientSession | null) => {
    changes.set(path, (changes.get(path) ?? 0) + 1);
    setSessions(previous => ({ ...previous, [path]: session ?? undefined }));
  }, [changes]);
  useEffect(() => {
    if (!visible || !projects.length) return;
    let alive = true, reading = false;
    const read = async () => {
      if (reading) return;
      reading = true;
      const queue = [...projects];
      const worker = async () => {
        for (let project = queue.shift(); project && alive; project = queue.shift()) {
          const { path } = project, change = changes.get(path);
          const response = await callServerApi(panelId, token, "GET", `/api/expo/dev-client/status?path=${encodeURIComponent(path)}`);
          if (alive && response.ok && changes.get(path) === change) setSessions(previous => ({ ...previous, [path]: unwrap<DevClientSession>(response) ?? undefined }));
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      reading = false;
    };
    void read();
    const timer = setInterval(() => void read(), POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [panelId, token, projects, visible, changes]);
  return { sessions, set };
}

/** Installation of the packages of one project; shared by every list that offers it. */
export function useInstaller(panelId: string, token: string, onInstalled: () => void) {
  const [installing, setInstalling] = useState<string | null>(null), [failure, setFailure] = useState<{ path: string; message: string } | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const install = async (project: ExpoProject) => {
    if (installing) return;
    setInstalling(project.path); setFailure(null);
    let response = await callServerApi(panelId, token, "POST", "/api/expo/dependencies/install", { path: project.path });
    let status = unwrap<ExpoInstallStatus>(response);
    while (alive.current && response.ok && status && !status.done) {
      await new Promise(resolve => setTimeout(resolve, INSTALL_POLL_MS));
      if (!alive.current) return;
      response = await callServerApi(panelId, token, "POST", "/api/expo/dependencies/status", { path: project.path });
      status = unwrap<ExpoInstallStatus>(response);
    }
    if (!alive.current) return;
    setInstalling(null);
    if (response.ok && status?.ok) onInstalled();
    else setFailure({ path: project.path, message: response.ok ? [nativeText("No se pudieron instalar las dependencias."), status?.log?.slice(-600).trim()].filter(Boolean).join("\n") : localizeServerError(response.error) });
  };
  return { installing, failure, install };
}
export type Installer = ReturnType<typeof useInstaller>;
/** What the project lacks. An older panel does not report it: let its own start answer. */
export const missingPackages = (project: ExpoProject) => project.runtime?.expoInstalled === false ? "Faltan dependencias del proyecto (expo)" : project.runtime?.ngrokInstalled === false ? "Falta @expo/ngrok para el QR" : null;
export function InstallNotice({ project, installer }: { project: ExpoProject; installer: Installer }) {
  const missing = missingPackages(project), { installing, failure } = installer;
  return <>
    {missing ? <><InfoBox tone="warn">{nativeText(missing)}</InfoBox><Button variant="secondary" label={nativeText(installing === project.path ? "Instalando…" : "Instalar dependencias")} loading={installing === project.path} disabled={!!installing} onPress={() => void installer.install(project)} /></> : null}
    {failure?.path === project.path ? <InfoBox tone="danger">{failure.message}</InfoBox> : null}
  </>;
}

/** One section per project with its state and a single action: the test QR. */
export function ExpoProjectCards({ projects, sessions, installer, onOpenQr }: {
  projects: ExpoProject[]; sessions: LiveSessions; installer: Installer; onOpenQr: (project: ExpoProject) => void;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark"), language = loadSessionState().language, t = getMessages(language).serverExpo;
  const text = (value: string) => nativeText(value, undefined, language);
  const pill = (label: string, kind: PillKind) => {
    const color = pillColors(tokens, kind);
    return <View style={{ borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: color.bg, borderColor: color.border }}><Text style={{ color: color.text, fontSize: 11, fontWeight: "500" }}>{label}</Text></View>;
  };
  return <ModuleGrid columns={3} breakpoint={720}>{projects.map(project => {
    const missing = missingPackages(project);
    const session = sessions[project.path], name = project.name ?? project.slug ?? project.path;
    return <View key={project.path} testID="expo-project" style={{ gap: 12, padding: 14, borderWidth: 1, borderColor: tokens.border, borderRadius: 12, backgroundColor: tokens.bgCardSolid }}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandDim }}><IconDeviceMobile size={20} color={tokens.brand} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{name}</Text>
          <Text numberOfLines={1} ellipsizeMode="head" style={{ color: tokens.textMuted, fontSize: 12 }}>{project.slug || project.path}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
            {pill(project.projectId ? t.projects.linked : t.projects.unlinked, project.projectId ? "ok" : "neutral")}
            {isLive(session) ? pill(`${text("En vivo")} · ${clientLabel(sessionClient(session), language)}`, "ok") : session?.status === "starting" ? pill(text("Iniciando…"), "amber") : null}
          </View>
        </View>
      </View>
      <InstallNotice project={project} installer={installer} />
      <Button label={text("Abrir QR de pruebas")} disabled={!!missing} onPress={() => onOpenQr(project)} />
    </View>;
  })}</ModuleGrid>;
}
