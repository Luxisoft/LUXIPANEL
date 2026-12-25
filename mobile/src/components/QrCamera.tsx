import React, { useEffect } from "react";
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useTheme } from "../hooks/useTheme";
import { getThemeTokens } from "../theme/colors";
import { Button } from "./ui/Button";
import { PanelText as Text } from "./ui/PanelText";

/** The only file that touches the camera, with its permission. */
export default function QrCamera({ onScanned, t }: { onScanned: (text: string) => void; t: (text: string) => string }) {
  const colors = getThemeTokens(useTheme().theme === "dark");
  const [permission, requestPermission] = useCameraPermissions();
  const text = { color: colors.textPrimary, fontSize: 15, textAlign: "center" as const };
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain) void requestPermission(); }, [permission?.granted, permission?.canAskAgain]);
  if (!permission) return <ActivityIndicator color={colors.brand} />;
  if (!permission.granted) return <>
    <Text style={text}>{t("Permite usar la cámara para escanear el código.")}</Text>
    <Button label={t(permission.canAskAgain ? "Permitir cámara" : "Abrir ajustes del teléfono")} onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())} />
  </>;
  return <>
    <View style={[styles.camera, { borderColor: colors.border }]}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => onScanned(data)} />
    </View>
    <Text style={text}>{t("Abre el panel en el PC, elige «Código QR» y apunta aquí.")}</Text>
  </>;
}

const styles = StyleSheet.create({
  camera: { width: "100%", maxWidth: 360, aspectRatio: 1, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
});
