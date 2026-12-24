// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { localizeServerError } from "../../lib/server-error-localization";
import { getThemeTokens } from "../../theme/colors";
import { Button } from "../ui/Button";
import { FormDrawer } from "../ui/FormDrawer";
import { Input } from "../ui/Input";
import { PanelText as Text } from "../ui/PanelText";
import { Field } from "./Form";
import { sendToServer } from "./use-server-actions";

export type InstallRequest = { title: string; description?: string; endpoint: string; body?: Record<string, unknown>; running?: string; success?: string };
/** A package manager can take minutes. */
const TIMEOUT_MS = 15 * 60_000;

/** Runs an installation, shows its output and asks for the sudo password when the server needs it. */
export function InstallDrawer({ panelId, token, request, onClose, onDone }: { panelId: string; token: string; request: InstallRequest | null; onClose: () => void; onDone: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [state, setState] = useState<"running" | "sudo" | "done" | "failed">("running");
  const [output, setOutput] = useState(""), [message, setMessage] = useState(""), [password, setPassword] = useState("");
  const attempt = useRef(0);
  const run = async (sudoPassword?: string) => {
    if (!request) return;
    const mine = ++attempt.current;
    setState("running"); setMessage(""); setPassword("");
    const reply = await sendToServer<{ output?: string }>(panelId, token, "POST", request.endpoint, { ...request.body, ...(sudoPassword ? { sudoPassword } : {}) }, TIMEOUT_MS);
    if (mine !== attempt.current) return;
    if (reply.code === "SUDO_PASSWORD_REQUIRED" || reply.code === "SUDO_PASSWORD_INVALID") {
      if (sudoPassword) setMessage(nativeText("Contraseña de sudo incorrecta."));
      setState("sudo");
      return;
    }
    setOutput(reply.data?.output ?? "");
    if (!reply.ok && reply.error) setMessage(localizeServerError(reply.error));
    setState(reply.ok ? "done" : "failed");
    if (reply.ok) await onDone();
  };
  useEffect(() => { setOutput(""); if (request) void run(); return () => { attempt.current++; }; }, [request]);
  const running = state === "running";
  return <FormDrawer visible={!!request} title={request?.title ?? ""} onClose={() => { if (!running) onClose(); }}
    footer={<View style={{ flex: 1, flexDirection: "row", gap: 10 }}>
      <Button label={nativeText("Cerrar")} variant="ghost" disabled={running} onPress={onClose} style={{ flex: 1 }} />
      {state === "sudo" ? <Button label={nativeText("Continuar")} disabled={!password} onPress={() => void run(password)} style={{ flex: 1 }} /> : null}
      {state === "failed" ? <Button label={nativeText("Reintentar")} onPress={() => void run()} style={{ flex: 1 }} /> : null}
    </View>}>
    {request?.description ? <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{request.description}</Text> : null}
    {running ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><ActivityIndicator color={tokens.brand} /><Text style={{ flex: 1, color: tokens.textSecondary }}>{request?.running ?? nativeText("Instalando… puede tardar unos minutos.")}</Text></View> : null}
    {state === "sudo" ? <Field label={nativeText("Contraseña de sudo")} hint={nativeText("El servidor la necesita para esta operación y no se guarda.")}>
      <Input value={password} onChangeText={setPassword} draft={false} secureToggle secureTextEntry autoCapitalize="none" autoCorrect={false} onSubmitEditing={() => { if (password) void run(password); }} />
    </Field> : null}
    {state === "done" ? <Text accessibilityRole="alert" style={{ color: tokens.success }}>{request?.success ?? nativeText("Instalación completada.")}</Text> : null}
    {state === "failed" ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{nativeText("La instalación falló. Revisa el registro.")}</Text> : null}
    {message ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{message}</Text> : null}
    {output ? <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11 }}>{output}</Text> : null}
  </FormDrawer>;
}
