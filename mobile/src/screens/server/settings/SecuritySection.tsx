// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import type { ThemeTokens } from "../../../theme/colors";
import { AccountSecurityDrawers, PasskeyList, RecoveryCodes, useAccountSecurity, type Preferences } from "./account-security";
import type { PanelSettings } from "./use-panel-settings";

type Method = { key: string; icon: TiName; name: string; desc: string; status: string; ready: boolean; action?: { label: string; run: () => void } };
/** Whether a method starts allowed, and the ones of which at least one must stay (QR needs another one). */
export const LOGIN_DEFAULTS: Record<string, boolean> = { login_allow_passkey: true, login_allow_password: true, login_allow_recovery: false, login_allow_qr: true };
export const isLastMethod = (key: string, on: (key: string) => boolean) => key !== "login_allow_qr" && on(key)
  && Object.keys(LOGIN_DEFAULTS).filter(other => other !== "login_allow_qr" && on(other)).length === 1;

/** `settings` is missing for people who cannot change how the panel lets everyone in. */
export function SecuritySection({ settings, p, ops, tokens, language }: { settings?: PanelSettings; p: Preferences; ops: ServerActions; tokens: ThemeTokens; language: string }) {
  const security = useAccountSecurity(p, ops);
  const [open, setOpen] = useState<"passkeys" | "recovery" | null>(null);
  const wait = nativeText("Verificando...");
  const on = (key: string) => settings?.on(key, LOGIN_DEFAULTS[key]) ?? true;
  const text = (value: string, size = 13) => <Text style={{ color: tokens.textMuted, fontSize: size, lineHeight: size + 6 }}>{value}</Text>;
  const methods: Method[] = [
    { key: "login_allow_passkey", icon: "fingerprint", name: "Passkey", desc: nativeText("Autenticación biométrica / FIDO2. Los usuarios deben registrar su dispositivo."),
      ready: p.passkeys.length > 0, status: !p.securityLoaded ? wait : p.passkeys.length ? nativeText("{count} passkey(s) registrada(s)", { count: p.passkeys.length }) : nativeText("Sin passkeys registradas"),
      action: { label: p.passkeys.length ? nativeText("Administrar") : nativeText("Configurar"), run: () => setOpen("passkeys") } },
    { key: "login_allow_password", icon: "lock", name: nativeText("Contraseña"), desc: nativeText("Login con usuario y contraseña. Siempre disponible sin configuración previa."), ready: true, status: nativeText("Configurado") },
    { key: "login_allow_recovery", icon: "key", name: nativeText("Recuperación"), desc: nativeText("Códigos de un solo uso como respaldo de emergencia."),
      ready: p.recovery, status: !p.securityLoaded ? wait : p.recovery ? nativeText("Códigos de recuperación generados") : nativeText("Sin códigos generados"),
      action: { label: p.recovery ? nativeText("Ver / regenerar") : nativeText("Generar"), run: () => setOpen("recovery") } },
    { key: "login_allow_qr", icon: "qrcode", name: nativeText("Código QR"), desc: nativeText("Entra en el PC escaneando un código con la app LUXIPANEL, si ya tiene la sesión abierta en este servidor."), ready: false, status: nativeText("Necesita otro método activo.") },
  ];
  const { enabled, configured } = p.totp;
  const askDisable = () => ops.ask({ title: nativeText("¿Desactivar 2FA?"), message: nativeText("2FA quedará desactivado, pero el secreto se conservará para volver a activarlo después."), confirmLabel: nativeText("Deshabilitar 2FA"), run: security.disable });
  const askRemove = () => ops.ask({ title: nativeText("¿Eliminar 2FA?"), message: nativeText("Se borrará el secreto almacenado y tendrás que configurarlo de nuevo para volver a usar 2FA."), confirmLabel: nativeText("Eliminar 2FA"), run: security.remove });
  return <View style={{ gap: 14 }}>
    {p.error ? <InfoBox tone="danger">{localizeServerError(p.error)}</InfoBox> : null}
    <View style={moduleSection(tokens, 12)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("Métodos de inicio de sesión permitidos")}</Text>
      {text(nativeText("Al menos un método debe permanecer activo. Los métodos desactivados no aparecerán en la pantalla de login."), 12)}
      {methods.map(method => {
        const last = isLastMethod(method.key, on);
        return <View key={method.key} style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: tokens.border }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ti name={method.icon} size={20} color={tokens.brand} />
            <Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{method.name}</Text>
            {settings ? <View accessibilityLabel={method.name}><Checkbox value={on(method.key)} disabled={last || !settings.data} onChange={next => settings.set(method.key, next)} /></View> : null}
          </View>
          {text(method.desc, 12)}
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: method.ready ? tokens.success : tokens.textMuted, fontSize: 12 }}>{method.status}</Text>
            {method.action ? <Button size="sm" variant="secondary" label={method.action.label} onPress={method.action.run} /> : null}
          </View>
          {settings && last ? <Text style={{ color: tokens.warning, fontSize: 12 }}>{nativeText("Debe quedar al menos un método activo.")}</Text> : null}
        </View>;
      })}
    </View>
    <View style={moduleSection(tokens, 12)}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ti name="shield-lock" size={20} color={enabled ? tokens.success : tokens.textMuted} />
        <Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("Estado 2FA para esta cuenta")}</Text>
        <StatusBadge label={enabled ? nativeText("Activado") : nativeText("Desactivado")} tone={enabled ? "success" : "neutral"} />
      </View>
      {text(enabled ? nativeText("Se pedirá este 2FA en el siguiente inicio de sesión. Puedes deshabilitarlo sin borrar el secreto.")
        : configured ? nativeText("El secreto sigue guardado, pero no se pedirá en login hasta que lo actives de nuevo.")
        : nativeText("Activa 2FA para proteger esta cuenta administrativa."))}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {enabled || configured ? <>
          <Button size="sm" variant="danger" label={nativeText("Eliminar")} icon={<Ti name="trash" size={15} />} disabled={ops.busy} onPress={askRemove} />
          <Button size="sm" variant="secondary" disabled={ops.busy} label={enabled ? nativeText("Deshabilitar") : nativeText("Activar")} onPress={enabled ? askDisable : () => void security.activate()} />
        </> : <Button size="sm" label={nativeText("Configurar")} disabled={ops.busy || !p.securityLoaded} onPress={() => void security.startSetup()} />}
      </View>
    </View>
    {open === "passkeys" ? <FormDrawer visible title={nativeText("Gestionar Passkeys")} language={language} onClose={() => setOpen(null)}>
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={nativeText("Agregar passkey")} icon={<Ti name="plus" size={15} />} loading={!!p.enrollment} onPress={() => security.setNaming({ label: "" })} />
      <PasskeyList p={p} security={security} tokens={tokens} language={language} empty={nativeText("No hay passkeys registradas")} />
    </FormDrawer> : null}
    {/* The codes go away with the drawer: they are shown once. */}
    {open === "recovery" ? <FormDrawer visible title={nativeText("Códigos de recuperación")} language={language} onClose={() => { setOpen(null); security.setCodes([]); }}>
      <RecoveryCodes p={p} security={security} ops={ops} tokens={tokens} />
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={nativeText("Generar / regenerar")} icon={<Ti name="refresh" size={15} />} disabled={ops.busy} onPress={() => p.recovery
        ? ops.ask({ title: nativeText("¿Regenerar códigos?"), message: nativeText("Los códigos anteriores quedarán invalidados. Esta acción no se puede deshacer."), confirmLabel: nativeText("Regenerar"), run: security.generate })
        : void ops.attempt(security.generate)} />
    </FormDrawer> : null}
    <AccountSecurityDrawers security={security} ops={ops} tokens={tokens} language={language} texts={{
      title: nativeText("Configurar 2FA"), subtitle: nativeText("Escanea este código QR con tu app de autenticación."), secret: nativeText("Secret manual:"), code: nativeText("Ingresa el código de 6 dígitos:"),
    }} />
  </View>;
}
