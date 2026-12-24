// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { useTheme } from "../../../hooks/useTheme";
import { getMessages } from "../../../i18n";
import { nativeText } from "../../../i18n/native-text";
import { qrPath } from "../../../lib/qr-matrix";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens } from "../../../theme/colors";
import { IconDeviceMobile, IconPlayerStop } from "./expo-icons";
import type { DevClientKind, DevClientSession, ExpoProject } from "./expo-types";
import { clientLabel, isLive, preferredClient, rememberClient, sessionClient, startError } from "./live-session";

export function Qr({ value, label }: { value: string; label: string }) {
  const code = useMemo(() => { try { return qrPath(value); } catch { return null; } }, [value]);
  if (!code) return <InfoBox tone="danger">{nativeText("No se pudo generar el QR.")}</InfoBox>;
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignSelf: "center", width: "100%", maxWidth: 260, aspectRatio: 1, borderRadius: 10, overflow: "hidden", backgroundColor: "#ffffff" }}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${code.size} ${code.size}`}><Rect width={code.size} height={code.size} fill="#ffffff" /><Path d={code.path} fill="#000000" /></Svg>
  </View>;
}

/** QR of the project's test server, for Expo Go or for the installed development app. */
export function LiveQrDrawer({ panelId, token, project, session, onSession, onClose }: {
  panelId: string; token: string; project: ExpoProject; session: DevClientSession | undefined;
  onSession: (session: DevClientSession | null) => void; onClose: () => void;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark"), language = loadSessionState().language, t = getMessages(language).serverExpo.devClient;
  const [client, setClient] = useState<DevClientKind>(session && isLive(session) ? sessionClient(session) : "expoGo");
  const [busy, setBusy] = useState<"start" | "stop" | null>(null), [error, setError] = useState("");
  const alive = useRef(true), working = useRef(false);
  const live = isLive(session) && sessionClient(session) === client ? session : null;

  const start = async (next: DevClientKind) => {
    if (working.current) return;
    working.current = true;
    setClient(next); setBusy("start"); setError("");
    void rememberClient(panelId, project.path, next);
    // The server replaces a session that was serving the other app.
    const response = await callServerApi(panelId, token, "POST", "/api/expo/dev-client", { path: project.path, client: next });
    working.current = false;
    const result = unwrap<DevClientSession>(response);
    if (response.ok && result?.url) onSession({ status: "running", url: result.url, client: result.client });
    if (!alive.current) return;
    setBusy(null);
    if (response.ok && result?.url) setClient(sessionClient(result));
    else setError(response.ok ? startError(result, t.startError, language) : localizeServerError(response.error));
  };
  useEffect(() => {
    alive.current = true;
    if (!isLive(session)) void preferredClient(panelId, project.path).then(next => { if (alive.current) void start(next); });
    return () => { alive.current = false; };
  }, []);
  const choose = (next: DevClientKind) => {
    if (working.current || next === client && live) return;
    if (isLive(session) && sessionClient(session) === next) { void rememberClient(panelId, project.path, next); setClient(next); setError(""); }
    else void start(next);
  };
  const stop = async () => {
    if (working.current) return;
    working.current = true;
    setBusy("stop"); setError("");
    const response = await callServerApi(panelId, token, "POST", "/api/expo/dev-client/stop", { path: project.path });
    working.current = false;
    if (response.ok) onSession(null);
    if (!alive.current) return;
    setBusy(null);
    if (response.ok) onClose(); else setError(response.error ? localizeServerError(response.error) : t.stopError);
  };
  const go = client === "expoGo";
  return <FormDrawer visible onClose={onClose} title={nativeText(go ? "Probar en vivo (Expo Go)" : "Probar en vivo (dev-client)", undefined, language)} language={language}
    footer={isLive(session) ? <Button label={t.stop} variant="danger" icon={<IconPlayerStop size={16} />} loading={busy === "stop"} disabled={busy === "start"} onPress={() => void stop()} /> : undefined}>
    <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{project.name ?? project.slug ?? project.path}</Text>
    <Field label={nativeText("Abrir con", undefined, language)}>
      <SegmentedControl fill value={client} onChange={key => choose(key as DevClientKind)} items={(["expoGo", "devClient"] as const).map(key => ({ key, label: clientLabel(key, language) }))} />
    </Field>
    {busy === "start" ? <View style={{ alignItems: "center", gap: 10, paddingVertical: 32 }}><ActivityIndicator color={tokens.brand} /><Text style={{ color: tokens.textSecondary, fontSize: 13, textAlign: "center" }}>{t.starting}</Text></View> : null}
    {error ? <><InfoBox tone="danger">{error}</InfoBox>{busy ? null : <Button label={t.start} variant="secondary" onPress={() => void start(client)} />}</> : null}
    {live && busy !== "start" ? <>
      <Qr value={live.url} label={`QR — ${project.name ?? project.path}`} />
      <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{nativeText(go ? "Escanea el QR con la cámara o con Expo Go. Lo que Expo Go no incluye (por ejemplo llamadas o pagos nativos) solo funciona en la app instalada." : "Escanea el QR con tu app de desarrollo (dev-client) para probar en vivo con recarga en caliente.", undefined, language)}</Text>
      <Text selectable style={{ color: tokens.textSecondary, fontSize: 12, textAlign: "center" }}>{live.url}</Text>
      <Button label={nativeText("Abrir en este teléfono", undefined, language)} variant="secondary" icon={<IconDeviceMobile size={16} />} onPress={() => { Linking.openURL(live.url).catch(cause => setError(localizeServerError(cause))); }} />
    </> : null}
  </FormDrawer>;
}
