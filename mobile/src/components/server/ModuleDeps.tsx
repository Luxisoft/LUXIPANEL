// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../api/serverApi";
import { Ti } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { getThemeTokens } from "../../theme/colors";
import { Button } from "../ui/Button";
import { PanelText as Text } from "../ui/PanelText";
import { StatusBadge } from "../ui/StatusBadge";
import { InfoBox } from "./Form";
import { InstallDrawer, type InstallRequest } from "./InstallDrawer";

type Dependency = { key: string; label: string; description?: string; optional: boolean; installed: boolean; packages?: string[] };
export type ModuleDepsStatus = { dependencies: Dependency[]; allRequiredInstalled: boolean };

/** Packages the server lacks for a module (`/api/system-deps/:module`), each with its install button. */
export function ModuleDeps({ panelId, token, module, showOptional = true, onInstalled }: { panelId: string; token: string; module: string; showOptional?: boolean; onInstalled?: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const status = useServerResource<ModuleDepsStatus>(() => callServerApi(panelId, token, "GET", `/api/system-deps/${module}`), [panelId, token, module]);
  const [request, setRequest] = useState<InstallRequest | null>(null);
  const all = Array.isArray(status.data?.dependencies) ? status.data!.dependencies : [];
  const required = all.filter(item => !item.optional), optional = all.filter(item => item.optional);
  // Any of the optional ones is enough, but there is none yet (database engines).
  const oneOf = !!status.data && !status.data.allRequiredInstalled && required.every(item => item.installed);
  const missing = !!all.length && !status.data!.allRequiredInstalled;
  const install = (keys?: string[]) => setRequest({ title: nativeText("Instalar componentes"), endpoint: `/api/system-deps/${module}/install`, body: keys ? { keys } : {}, success: nativeText("Componentes instalados correctamente.") });
  const row = (item: Dependency, button: boolean) => <View key={item.key} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, paddingVertical: 6 }}>
    <Ti name={item.installed ? "circle-check" : "circle-x"} size={16} color={item.installed ? tokens.success : tokens.warning} />
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 140 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{item.label}</Text>
      {item.description || item.packages?.length ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{[item.packages?.join(" "), item.description && nativeText(item.description)].filter(Boolean).join(" · ")}</Text> : null}
    </View>
    <StatusBadge label={item.installed ? nativeText("Instalado") : nativeText("No instalado")} tone={item.installed ? "success" : "warning"} />
    {button && !item.installed ? <Button size="sm" variant="secondary" label={nativeText("Instalar")} onPress={() => install([item.key])} /> : null}
  </View>;
  return <>
    {missing ? <InfoBox tone="warn"><View style={{ gap: 6 }}>
      <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{oneOf ? nativeText("Se requiere al menos uno de estos componentes") : nativeText("Componentes requeridos no detectados")}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{oneOf ? nativeText("Instala uno de los siguientes componentes para habilitar este módulo.") : nativeText("Este módulo necesita paquetes del sistema en el servidor conectado. El gestor de paquetes del servidor se ejecutara con privilegios elevados.")}</Text>
      {(oneOf ? optional : required).map(item => row(item, oneOf))}
      {oneOf ? null : <Button size="sm" label={nativeText("Instalar ahora")} onPress={() => install(required.filter(item => !item.installed).map(item => item.key))} style={{ alignSelf: "flex-start" }} />}
    </View></InfoBox> : null}
    {showOptional && !oneOf && optional.some(item => !item.installed) ? <View style={{ gap: 4 }}>
      <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText("Componentes opcionales")}</Text>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Estos componentes habilitan funciones extra de este módulo.")}</Text>
      {optional.map(item => row(item, true))}
    </View> : null}
    <InstallDrawer panelId={panelId} token={token} request={request} onClose={() => setRequest(null)} onDone={async () => { await status.reload(); await onInstalled?.(); }} />
  </>;
}
