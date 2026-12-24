// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { View } from "react-native";
import { InfoBox, Field } from "../../components/server/Form";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { useServerActions } from "../../components/server/use-server-actions";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { moduleSection } from "../../components/ui/ModuleUi";
import { PanelText as Text } from "../../components/ui/PanelText";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Select } from "../../components/ui/Select";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerUser } from "../../hooks/useServerUser";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { serverUserText } from "../../i18n/server-user-messages";
import { localizeServerError } from "../../lib/server-error-localization";
import { loadSessionState } from "../../lib/session-state";
import { PANEL_LANGUAGE_NAMES, PANEL_LANGUAGES, useServerPreferences } from "../../lib/use-server-preferences";
import { getThemeTokens, withAlpha } from "../../theme/colors";
import { useNativeModuleVisible } from "../main/native-module-visibility";
import { WorkspaceModuleSection } from "../main/WorkspaceModuleSection";
import { ChatPreferenceFields } from "./messaging/ChatPreferenceFields";
import { AccountSecurityDrawers, PasskeyList, RecoveryCodes, useAccountSecurity } from "./settings/account-security";
import { AuditList } from "./settings/AuditList";

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(word => word[0] ?? "").join("").toUpperCase() || "?";

export function NativePreferencesScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const p = useServerPreferences(panelId, useNativeModuleVisible());
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language;
  const chat = serverUserText(language);
  const user = useServerUser(panelId, token);
  const ops = useServerActions(panelId, token);
  const security = useAccountSecurity(p, ops);
  const muted = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 13, lineHeight: 19 }}>{text}</Text>;
  const card = (icon: TiName, title: string, subtitle: string, right: React.ReactNode, children: React.ReactNode) => <View style={moduleSection(tokens, 12)}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(tokens.brand, 0.1) }}><Ti name={icon} size={18} color={tokens.brand} /></View>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{title}</Text>
        {subtitle ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
    {children}
  </View>;
  const saved = async (operation: Promise<boolean>) => { if (await operation) ops.notify(nativeText("Perfil actualizado")); };
  const askRegenerate = () => ops.ask({ title: nativeText("¿Regenerar códigos?"), message: nativeText("Los códigos anteriores quedarán invalidados. Esta acción no se puede deshacer."), confirmLabel: nativeText("Regenerar"), run: security.generate });
  const askDisable = () => ops.ask({ title: nativeText("¿Desactivar 2FA?"), message: nativeText("Tu cuenta será menos segura. Podrás volver a activarlo en cualquier momento."), confirmLabel: nativeText("Desactivar 2FA"), run: security.disable });

  return <>
    <ServerModuleScreen title={nativeText("Preferencias")} onBack={onBack} onRetry={() => void p.refreshSecurity()}
      // Theme, language and messages have their own place in the web too, away from the profile.
      settingsPages={[
        { key: "appearance", label: nativeText("Tema e idioma"), icon: <Ti name="palette" size={20} color={tokens.textMuted} />, content: <View style={{ gap: 14 }}>
          <SegmentedControl value={p.ui.theme} onChange={theme => p.setUi(last => ({ ...last, theme }))} items={[
            { key: "light", label: nativeText("Claro") }, { key: "dark", label: nativeText("Oscuro") }, { key: "system", label: nativeText("Sistema") }]} />
          <Field label={nativeText("Idioma")}><Select value={p.ui.language} onChange={next => p.setUi(last => ({ ...last, language: next }))} options={PANEL_LANGUAGES.map(value => ({ value, label: PANEL_LANGUAGE_NAMES[value] }))} /></Field>
          <Button label={nativeText("Guardar")} loading={p.busy} onPress={() => void saved(p.saveUi())} />
          {p.error ? <InfoBox tone="danger">{localizeServerError(p.error)}</InfoBox> : null}
        </View> },
        { key: "chat", label: chat("chat.settings.title"), icon: <Ti name="messages" size={20} color={tokens.textMuted} />, content: <ChatPreferenceFields p={p} /> },
      ]}>
      {p.error ? <InfoBox tone="danger">{localizeServerError(p.error)}</InfoBox> : null}
      <WorkspaceModuleSection views={["profile"]}>
        <View style={{ alignItems: "center", gap: 8, paddingVertical: 8 }}>
          <View style={{ width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(tokens.brand, 0.12) }}>
            <Text style={{ color: tokens.brand, fontSize: 28, fontWeight: "700" }}>{initials(p.displayName || p.username)}</Text>
          </View>
          <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{p.username}</Text>
        </View>
        <Input label={nativeText("Nombre para mostrar")} value={p.displayName} onChangeText={p.setDisplayName} />
        <Input label={nativeText("Teléfono")} value={p.phone} onChangeText={p.setPhone} placeholder="+34 600 000 000" keyboardType="phone-pad" />
        <Input label={nativeText("Nombre de usuario")} value={p.username} editable={false} style={{ opacity: 0.6 }} />
        <Input label={nativeText("Rol")} value={user.role || "user"} editable={false} style={{ opacity: 0.6 }} />
        <Button label={nativeText("Guardar perfil")} loading={p.busy} onPress={() => void saved(p.saveProfile())} />
      </WorkspaceModuleSection>
      <WorkspaceModuleSection views={["security"]}>
        {card("lock", nativeText("Cambiar contraseña"), "", null, muted(nativeText("El cambio de contraseña está deshabilitado en LUXIPANEL. Debes contactar a un administrador del servidor.")))}
        {card("fingerprint", "Passkeys", nativeText("Autenticación biométrica / FIDO2"),
          <Button size="sm" label={nativeText("Agregar passkey")} icon={<Ti name="plus" size={15} />} loading={!!p.enrollment} onPress={() => security.setNaming({ label: "" })} />,
          <PasskeyList p={p} security={security} tokens={tokens} language={language} empty={nativeText("No tienes passkeys registradas aún")} />)}
        {card("key", nativeText("Códigos de recuperación"), nativeText("Úsalos si pierdes acceso a tu dispositivo"),
          <Button size="sm" variant="secondary" label={nativeText("Regenerar")} icon={<Ti name="refresh" size={15} />} onPress={askRegenerate} />,
          <RecoveryCodes p={p} security={security} ops={ops} tokens={tokens} />)}
        {card("shield-lock", nativeText("Autenticación de dos factores (2FA)"), nativeText("Protege tu cuenta con un código adicional"),
          <StatusBadge label={p.totp.enabled ? nativeText("Activado") : nativeText("Desactivado")} tone={p.totp.enabled ? "success" : "neutral"} />,
          <>
            {p.totp.enabled ? muted(nativeText("Tu cuenta está protegida con autenticación en dos pasos. Necesitarás un código de tu aplicación de autenticación cada vez que inicies sesión.")) : null}
            <Button size="sm" style={{ alignSelf: "flex-start" }} variant={p.totp.enabled ? "danger" : "primary"} disabled={ops.busy} label={p.totp.enabled ? nativeText("Desactivar 2FA") : nativeText("Activar 2FA")}
              onPress={p.totp.enabled ? askDisable : () => void security.startSetup()} />
          </>)}
      </WorkspaceModuleSection>
      <WorkspaceModuleSection views={["audit"]}>
        {card("activity", nativeText("Actividad reciente"), "", null, <AuditList entries={p.audit} tokens={tokens} language={language} limit={20} />)}
      </WorkspaceModuleSection>
    </ServerModuleScreen>
    <AccountSecurityDrawers security={security} ops={ops} tokens={tokens} language={language} texts={{
      title: nativeText("Activar autenticación en dos pasos"), subtitle: nativeText("Escanea este código QR con tu app de autenticación (Google Authenticator, Authy, etc.)"),
      secret: nativeText("Si no puedes escanear, ingresa manualmente:"), code: nativeText("Ingresa el código de 6 dígitos para confirmar:"),
    }} />
    {ops.node}
  </>;
}
