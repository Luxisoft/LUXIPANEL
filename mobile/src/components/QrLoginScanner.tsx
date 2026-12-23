import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { QrCode } from "lucide-react-native";
import { answerQrLogin, inspectQrLogin, readLoginQr, type QrLoginError, type QrLoginRequest } from "../api/qrLogin";
import { useTheme } from "../hooks/useTheme";
import { nativeText } from "../i18n/native-text";
import { getThemeTokens } from "../theme/colors";
import { Button } from "./ui/Button";
import { ModuleSettingsDrawer } from "./ui/ModuleSettingsDrawer";
import { PanelText as Text } from "./ui/PanelText";

type Step = { name: "scan" } | { name: "checking" } | { name: "confirm"; request: QrLoginRequest }
  | { name: "done"; approved: boolean } | { name: "error"; error: QrLoginError | "invalid" };

const errorText: Record<QrLoginError | "invalid", string> = {
  invalid: "Este código no es de acceso a LUXIPANEL.",
  expired: "El código venció o es de otro servidor. Actualízalo en el PC y vuelve a escanear.",
  forbidden: "Esta sesión no puede autorizar ingresos. Entra en la app con tu contraseña.",
  disabled: "El acceso con código QR está desactivado en este servidor.",
  connection: "No se pudo contactar con el servidor. Inténtalo de nuevo.",
};

/** Authorize a computer that is showing the QR code of this server's login. */
export function QrLoginScanner({ visible, onClose, panelId, token, language }: {
  visible: boolean; onClose: () => void; panelId: string; token: string; language: string;
}) {
  const colors = getThemeTokens(useTheme().theme === "dark");
  const t = (text: string) => nativeText(text, undefined, language);
  const [permission, requestPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>({ name: "scan" });
  const [sending, setSending] = useState<"approve" | "reject" | null>(null);
  // The camera reports the same code many times a second: only the first counts.
  const busy = useRef(false);
  const session = useRef(0);

  const restart = () => { session.current += 1; busy.current = false; setSending(null); setStep({ name: "scan" }); };
  useEffect(() => { restart(); }, [visible, panelId]);
  useEffect(() => { if (visible && permission && !permission.granted && permission.canAskAgain) void requestPermission(); }, [visible, permission?.granted, permission?.canAskAgain]);

  const scanned = async (text: string) => {
    if (busy.current) return;
    busy.current = true;
    const requestId = readLoginQr(text), current = session.current;
    if (!requestId) { setStep({ name: "error", error: "invalid" }); return; }
    setStep({ name: "checking" });
    const result = await inspectQrLogin(panelId, token, requestId);
    if (current !== session.current) return;
    setStep(result.ok ? { name: "confirm", request: result.data } : { name: "error", error: result.error });
  };
  const answer = async (request: QrLoginRequest, approve: boolean) => {
    if (sending) return;
    const current = session.current;
    setSending(approve ? "approve" : "reject");
    const result = await answerQrLogin(panelId, token, request.requestId, approve);
    if (current !== session.current) return;
    setSending(null);
    setStep(result.ok ? { name: "done", approved: approve } : { name: "error", error: result.error });
  };

  const text = { color: colors.textPrimary, fontSize: 15, textAlign: "center" as const };
  const body = () => {
    if (step.name === "checking") return <ActivityIndicator color={colors.brand} />;
    if (step.name === "error") return <>
      <Text accessibilityRole="alert" style={text}>{t(errorText[step.error])}</Text>
      <Button label={t("Escanear de nuevo")} onPress={restart} />
    </>;
    if (step.name === "done") return <>
      <Text accessibilityRole="alert" style={text}>{t(step.approved ? "Ingreso autorizado. El PC ya está entrando." : "Ingreso rechazado.")}</Text>
      <Button label={t("Cerrar")} onPress={onClose} />
    </>;
    if (step.name === "confirm") {
      const { request } = step;
      const rows = [["Servidor", request.origin.replace(/^https?:\/\//, "")], ["Usuario", request.username], ["Navegador", request.browser], ["IP", request.ip]];
      return <>
        <Text style={text}>{t("¿Autorizar el ingreso en este PC?")}</Text>
        <Text testID="qr-login-match" style={{ color: colors.textPrimary, fontSize: 44, fontWeight: "800", letterSpacing: 6, textAlign: "center" }}>{request.match}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: "center" }}>{t("Debe ser el mismo número que aparece en el PC. Si no coincide, recházalo.")}</Text>
        <View style={{ alignSelf: "stretch" }}>
          {rows.filter(([, value]) => value).map(([label, value]) => <View key={label} style={[styles.row, { borderColor: colors.border }]}>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>{t(label!)}</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 14, flex: 1, textAlign: "right" }}>{value}</Text>
          </View>)}
        </View>
        <View style={styles.actions}>
          <Button style={styles.fill} variant="secondary" label={t("Rechazar")} loading={sending === "reject"} disabled={!!sending} onPress={() => void answer(request, false)} />
          <Button style={styles.fill} label={t("Autorizar")} loading={sending === "approve"} disabled={!!sending} onPress={() => void answer(request, true)} />
        </View>
      </>;
    }
    if (!permission) return <ActivityIndicator color={colors.brand} />;
    if (!permission.granted) return <>
      <Text style={text}>{t("Permite usar la cámara para escanear el código.")}</Text>
      <Button label={t(permission.canAskAgain ? "Permitir cámara" : "Abrir ajustes del teléfono")} onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())} />
    </>;
    return <>
      <View style={[styles.camera, { borderColor: colors.border }]}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => void scanned(data)} />
      </View>
      <Text style={text}>{t("Abre el panel en el PC, elige «Código QR» y apunta aquí.")}</Text>
    </>;
  };
  return <ModuleSettingsDrawer visible={visible} onClose={onClose} title={t("Escanear QR para entrar en PC")} language={language} headerIcon={<QrCode size={20} color={colors.brand} />}>
    {visible ? <ScrollView contentContainerStyle={styles.body}>{body()}</ScrollView> : null}
  </ModuleSettingsDrawer>;
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 18, padding: 20, width: "100%", maxWidth: 480, alignSelf: "center" },
  camera: { width: "100%", maxWidth: 360, aspectRatio: 1, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", gap: 16, paddingVertical: 12, borderBottomWidth: 1 },
  actions: { flexDirection: "row", gap: 10, alignSelf: "stretch" },
  fill: { flex: 1 },
});
