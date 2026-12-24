// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { Card, errorOf, useTokens } from "../service-bits";
import { InstallNotice, missingPackages, type Installer, type LiveSessions } from "./ExpoProjectCards";
import type { ExpoProject } from "./expo-types";
import { Qr } from "./LiveQrDrawer";
import { isLive } from "./live-session";

export type ProjectAction = "select" | "build-dev" | "build-prod" | "qr" | "stop" | "submit-android" | "submit-ios" | "ota";

/** Detected projects with everything that can be done with each one. */
export function ExpoProjectList({ projects, selected, sessions, stopping, installer, onAction }: {
  projects: ExpoProject[]; selected: ExpoProject | null; sessions: LiveSessions; stopping: string; installer: Installer; onAction: (action: ProjectAction, project: ExpoProject) => void;
}) {
  const tokens = useTokens();
  return <>{projects.map(project => {
    const chosen = selected?.path === project.path, noExpo = project.runtime?.expoInstalled === false, session = sessions[project.path];
    const button = (action: ProjectAction, label: string, icon: TiName, disabled = noExpo) => <Button key={action} size="sm" variant="secondary" icon={<Ti name={icon} />} label={nativeText(label)} disabled={disabled} onPress={() => onAction(action, project)} />;
    return <Card key={project.path} style={chosen ? { borderColor: tokens.brand } : undefined}>
      <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{project.name ?? project.slug ?? project.path}</Text>
      <Text selectable style={{ color: tokens.textMuted, fontSize: 12, fontFamily: "monospace" }}>{project.projectId || project.path}</Text>
      <View style={{ flexDirection: "row" }}><StatusBadge tone={project.projectId ? "success" : "neutral"} label={nativeText(project.projectId ? "Vinculado" : "Sin vincular")} /></View>
      <InstallNotice project={project} installer={installer} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" variant={chosen ? "primary" : "secondary"} label={nativeText(chosen ? "Seleccionado" : "Ver proyecto")} onPress={() => onAction("select", project)} />
        {button("build-dev", "Build dev", "hammer")}
        {button("build-prod", "Build prod", "rocket")}
        {isLive(session) ? null : session?.status === "starting" ? <StatusBadge tone="warning" label={nativeText("Iniciando…")} /> : button("qr", "QR", "qrcode", !!missingPackages(project))}
        {button("submit-android", "Play", "brand-google-play")}
        {button("submit-ios", "App Store", "brand-apple")}
        {button("ota", "OTA", "cloud-upload")}
      </View>
      {isLive(session) ? <View style={{ gap: 8, width: 164, maxWidth: "100%" }}>
        <Qr value={session.url} label={`QR — ${project.name ?? project.path}`} />
        {button("qr", "Probar en vivo", "device-mobile", false)}
      </View> : null}
      {isLive(session) || session?.status === "starting" ? <Button size="sm" variant="danger" style={{ alignSelf: "flex-start" }} icon={<Ti name="player-stop" />} label={nativeText("Detener")} loading={stopping === project.path} onPress={() => onAction("stop", project)} /> : null}
    </Card>;
  })}</>;
}

/** What the chosen project already has for its builds. */
export function Readiness({ project, tokenSet }: { project: ExpoProject | null; tokenSet: boolean }) {
  const tokens = useTokens();
  const step = (label: string, done: boolean) => <StatusBadge key={label} tone={done ? "success" : "warning"} label={`${done ? "✓" : "○"} ${nativeText(label)}`} />;
  if (!project) return <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Selecciona un proyecto para ver su preparación.")}</Text>;
  return <Card>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{project.name ?? project.path}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{step("Token de Expo", tokenSet)}{step("Proyecto EAS vinculado", !!project.projectId)}{step("Identificador de Android", !!project.androidPackage)}{step("Identificador de iOS", !!project.iosBundleIdentifier)}</View>
  </Card>;
}

export function LinkDrawer({ panelId, token, project, onClose, onLinked }: { panelId: string; token: string; project: ExpoProject; onClose: () => void; onLinked: () => void }) {
  const tokens = useTokens();
  const [projectId, setProjectId] = useState("");
  const link = async () => {
    const result = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", "/api/expo/link", { path: project.path, ...(projectId.trim() ? { projectId: projectId.trim() } : {}) }, { timeoutMs: 5 * 60_000 }));
    if (!result.ok) throw errorOf(result.error);
    onLinked();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Vincular proyecto")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Vincular")} onSubmit={link} />}>
    <Text style={{ color: tokens.textSecondary, fontSize: 13, marginBottom: 14 }}>{nativeText("Vincular \"{name}\" a un EAS Project ID (deja vacío para crear uno nuevo con eas init).", { name: project.name ?? project.path })}</Text>
    <Field label={nativeText("ID del proyecto EAS")}><Input value={projectId} onChangeText={setProjectId} placeholder="00000000-0000-0000-0000-000000000000" autoCapitalize="none" autoCorrect={false} /></Field>
  </FormDrawer>;
}
