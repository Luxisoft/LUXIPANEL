// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Passkeys, recovery codes and second factor of the signed-in person: Settings and Preferences share them. */
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import Svg, { Path, Rect } from "react-native-svg";
import { DialogFooter, InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { qrPath } from "../../../lib/qr-matrix";
import type { useServerPreferences } from "../../../lib/use-server-preferences";
import type { ThemeTokens } from "../../../theme/colors";

export type Preferences = ReturnType<typeof useServerPreferences>;
type Setup = { secret: string; qrUri?: string };
type Look = { tokens: ThemeTokens; language: string };

export function useAccountSecurity(p: Preferences, ops: ServerActions) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [naming, setNaming] = useState<{ id?: string; label: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const change = async (method: "PATCH" | "DELETE" | "POST", path: string, done: string, body?: unknown) => {
    await ops.send(method, path, body);
    await p.refreshSecurity();
    ops.notify(done);
  };
  return {
    setup, setSetup, naming, setNaming, codes, setCodes,
    startSetup: () => ops.attempt(async () => setSetup(await ops.send<Setup>("GET", "/api/auth/totp/setup", undefined, nativeText("Error al iniciar configuración de 2FA")))),
    enable: (code: string) => change("POST", "/api/auth/totp/enable", nativeText("2FA activado correctamente"), { code }),
    activate: () => ops.attempt(() => change("PATCH", "/api/auth/totp/activate", nativeText("2FA activado para el inicio de sesión"), {})),
    disable: () => change("PATCH", "/api/auth/totp/disable", nativeText("2FA deshabilitado para el inicio de sesión")),
    remove: () => change("DELETE", "/api/auth/totp/delete", nativeText("2FA eliminado")),
    generate: async () => {
      const reply = await ops.send<{ codes: string[] }>("POST", "/api/auth/recovery/generate", undefined, nativeText("Error al generar códigos"));
      setCodes(reply?.codes ?? []);
      await p.refreshSecurity();
    },
    saveName: async (label: string) => {
      if (naming?.id) { if (label !== naming.label) await change("PATCH", `/api/auth/passkeys/${encodeURIComponent(naming.id)}`, nativeText("Nombre actualizado"), { label }); }
      else void p.register(url => WebBrowser.openBrowserAsync(url), label);
      setNaming(null);
    },
    askRemovePasskey: (id: string) => ops.ask({
      title: nativeText("Eliminar passkey"), message: nativeText("¿Eliminar esta passkey?"), confirmLabel: nativeText("Eliminar"),
      run: () => change("DELETE", `/api/auth/passkeys/${encodeURIComponent(id)}`, nativeText("Passkey eliminada")),
    }),
  };
}
export type AccountSecurity = ReturnType<typeof useAccountSecurity>;

const shortDate = (value: string | undefined, language: string) => {
  const date = new Date(value || NaN);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(language);
};

export function PasskeyList({ p, security, tokens, language, empty }: Look & { p: Preferences; security: AccountSecurity; empty: string }) {
  if (!p.passkeys.length) return <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 16 }}>{empty}</Text>;
  return <View>{p.passkeys.map((key, index) => <View key={key.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderColor: tokens.border }}>
    <Ti name="fingerprint" size={20} color={tokens.brand} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "500" }}>{key.label}</Text>
      <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText("Registrada {date}", { date: shortDate(key.createdAt, language) })}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Editar nombre")} hitSlop={6} onPress={() => security.setNaming({ id: key.id, label: key.label })} style={{ padding: 8 }}><Ti name="edit" size={18} color={tokens.textMuted} /></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Eliminar passkey")} hitSlop={6} onPress={() => security.askRemovePasskey(key.id)} style={{ padding: 8 }}><Ti name="trash" size={18} color={tokens.danger} /></Pressable>
  </View>)}</View>;
}

/** The codes are shown once, right after creating them. */
export function RecoveryCodes({ p, security, ops, tokens }: Pick<Look, "tokens"> & { p: Preferences; security: AccountSecurity; ops: ServerActions }) {
  const codes = security.codes;
  if (!codes.length) return <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{p.recovery ? nativeText("Tienes códigos de recuperación activos.") : nativeText("No tienes códigos de recuperación activos.")}</Text>;
  return <View style={{ gap: 10 }}>
    <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{nativeText("{count} códigos generados. Guárdalos en un lugar seguro.", { count: codes.length })}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{codes.map(code => <Text key={code} selectable style={{ width: "47%", color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12, textAlign: "center", paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: tokens.border }}>{code}</Text>)}</View>
    <InfoBox tone="warn">{nativeText("Guarda estos códigos en un lugar seguro. Solo se muestran una vez.")}</InfoBox>
    <Button size="sm" variant="secondary" label={nativeText("Copiar todo")} icon={<Ti name="copy" size={15} />} style={{ alignSelf: "flex-start" }}
      onPress={() => void Clipboard.setStringAsync(codes.join("\n")).then(() => ops.notify(nativeText("Códigos copiados")))} />
  </View>;
}

function Qr({ value }: { value: string }) {
  const code = useMemo(() => { try { return qrPath(value); } catch { return null; } }, [value]);
  if (!code) return <InfoBox tone="danger">{nativeText("No se pudo generar el QR")}</InfoBox>;
  return <View accessible accessibilityRole="image" accessibilityLabel={nativeText("Escanea este código QR con tu app de autenticación.")} style={{ alignSelf: "center", width: 200, height: 200, borderRadius: 10, overflow: "hidden", backgroundColor: "#ffffff" }}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${code.size} ${code.size}`}><Rect width={code.size} height={code.size} fill="#ffffff" /><Path d={code.path} fill="#000000" /></Svg>
  </View>;
}

export type SetupTexts = { title: string; subtitle: string; secret: string; code: string };
function SetupDrawer({ setup, security, ops, texts, tokens, language }: Look & { setup: Setup; security: AccountSecurity; ops: ServerActions; texts: SetupTexts }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { if (!busy) security.setSetup(null); };
  const submit = async (value = code) => {
    if (busy) return;
    if (!/^\d{6}$/.test(value)) { setError(nativeText("Ingresa los 6 dígitos del código")); return; }
    setBusy(true); setError("");
    try { await security.enable(value); security.setSetup(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : nativeText("Código inválido")); }
    finally { setBusy(false); }
  };
  return <FormDrawer visible title={texts.title} language={language} onClose={close}
    footer={<DialogFooter onCancel={close} cancelLabel={nativeText("Cancelar")} onSubmit={() => submit()} submitLabel={nativeText("Activar 2FA")} submitting={busy} />}>
    <View style={{ gap: 14 }}>
      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{texts.subtitle}</Text>
      {setup.qrUri ? <Qr value={setup.qrUri} /> : null}
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{texts.secret}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text selectable style={{ flex: 1, color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12, padding: 10, borderRadius: 6, borderWidth: 1, borderColor: tokens.border }}>{setup.secret}</Text>
        <Button size="sm" variant="secondary" label={nativeText("Copiar")} icon={<Ti name="copy" size={15} />} onPress={() => void Clipboard.setStringAsync(setup.secret).then(() => ops.notify(nativeText("Secret copiado")))} />
      </View>
      <Input label={texts.code} value={code} error={error} placeholder="000000" keyboardType="number-pad" maxLength={6}
        onChangeText={value => { const digits = value.replace(/\D/g, ""); setCode(digits); if (digits.length === 6) void submit(digits); }} />
    </View>
  </FormDrawer>;
}

function NameDrawer({ security, tokens, language }: Look & { security: AccountSecurity }) {
  const [label, setLabel] = useState(security.naming?.label ?? "");
  const close = () => security.setNaming(null);
  return <FormDrawer visible title={nativeText("Nombre de la passkey")} language={language} onClose={close}
    footer={<DialogFooter onCancel={close} cancelLabel={nativeText("Cancelar")} submitLabel={security.naming?.id ? nativeText("Guardar nombre") : nativeText("Continuar")} onSubmit={async () => {
      const name = label.trim();
      if (!name || name.length > 128) throw new Error(nativeText("Escribe un nombre de 1 a 128 caracteres."));
      await security.saveName(name);
    }} />}>
    <View style={{ gap: 12 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{nativeText("Usa un nombre que te ayude a reconocer el dispositivo.")}</Text>
      <Input autoFocus value={label} onChangeText={setLabel} placeholder={nativeText("Ej. Portátil personal")} maxLength={128} accessibilityLabel={nativeText("Nombre de la passkey")} />
    </View>
  </FormDrawer>;
}

export function AccountSecurityDrawers({ security, ops, texts, ...look }: Look & { security: AccountSecurity; ops: ServerActions; texts: SetupTexts }) {
  return <>
    {security.setup ? <SetupDrawer setup={security.setup} security={security} ops={ops} texts={texts} {...look} /> : null}
    {security.naming ? <NameDrawer security={security} {...look} /> : null}
  </>;
}
