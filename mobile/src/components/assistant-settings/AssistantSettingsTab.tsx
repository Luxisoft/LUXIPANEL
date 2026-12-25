import React, { useState } from "react";
import { Text, View } from "react-native";
import { Bot, SlidersHorizontal, Boxes, ChartNoAxesCombined, ShieldCheck } from "lucide-react-native";
import { getMessages } from "../../i18n";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { SettingsColumns, SettingsSectionBody } from "../ui/ModuleSettingsDrawer";
import { s } from "./styles";
import { DashboardSubTab } from "./DashboardSubTab";
import { AccessSubTab } from "./AccessSubTab";
import { GeneralSubTab } from "./GeneralSubTab";
import { ModulesSubTab } from "./ModulesSubTab";
import { ServersSubTab } from "./ServersSubTab";

// Navigation follows the current AssistantSettingsModal SECTION_ORDER.
type SettingsSubTab = "general" | "modules" | "stats" | "servers" | "access";

/**
 * Tab "Ajustes del asistente". Réplica nativa del AssistantSettingsModal de
 * LUXIPANEL: General · Módulos · Estadísticas · Accesos (los agentes
 * se gestionan en el drawer de cada proyecto; los proveedores, en Ajustes → Credenciales), todas contra `/api/ai/*` por el túnel
 * SSO del panel activo (`panelId`). Sin un panel activo, muestra un placeholder.
 */
export function AssistantSettingsTab({
  panelId,
  token,
  language,
  onCloseDrawer,
  onOpenChat,
}: {
  panelId: string | null | undefined;
  token: string;
  language: string;
  /** Cierra el drawer tras "Iniciar chat" con un agente — mismo mecanismo que
   *  `onPickAgent` del drawer izquierdo (`ServerChatTab` → `onAfterNew`). */
  onCloseDrawer?: () => void;
  /** Abre la pantalla `Chat` del panel (fase A5: el chat ya no vive en el
   *  carousel; sin navegar, el agente lanzado quedaría fuera de la vista). */
  onOpenChat?: (panelId: string) => void;
}) {
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const t = getMessages(language).assistantSettings;
  const [sub, setSub] = useState<SettingsSubTab>("general");
  // Same vertical navigation/content split as the web settings drawer.
  const sections: { value: SettingsSubTab; label: string }[] = [
    { value: "general", label: t.tabGeneral },
    { value: "modules", label: t.tabModules },
    { value: "stats", label: t.tabStats },
    { value: "access", label: t.tabAccess },
  ];

  if (!panelId || !token) {
    return (
      <View style={[s.root, { padding: 14 }]}>
        <View style={s.center}>
          <View style={[s.iconBox, { backgroundColor: tokens.brandDim, width: 44, height: 44 }]}>
            <Bot size={22} color={tokens.brand} />
          </View>
          <Text style={[s.centerText, { color: tokens.textMuted }]}>{t.noServer}</Text>
        </View>
      </View>
    );
  }

  const icons = [SlidersHorizontal, Boxes, ChartNoAxesCombined, ShieldCheck];
  return (
    <SettingsColumns language={language} value={sub} onChange={key => setSub(key as SettingsSubTab)} sections={sections.map((section, index) => {
      const Icon = icons[index];
      return { key: section.value, label: section.label, icon: <Icon size={20} color={tokens.textMuted} /> };
    })}>
        <SettingsSectionBody active={sub === "general"}>
          <GeneralSubTab panelId={panelId} token={token} language={language} t={t} tokens={tokens} />
        </SettingsSectionBody>
        <SettingsSectionBody active={sub === "modules"}>
          <ModulesSubTab panelId={panelId} token={token} t={t} tokens={tokens} />
        </SettingsSectionBody>
        <SettingsSectionBody active={sub === "stats"}>
          <DashboardSubTab panelId={panelId} token={token} t={t} tokens={tokens} />
        </SettingsSectionBody>
        <SettingsSectionBody active={sub === "servers"}>
          <ServersSubTab panelId={panelId} token={token} t={t} tokens={tokens} />
        </SettingsSectionBody>
        <SettingsSectionBody active={sub === "access"}>
          <AccessSubTab panelId={panelId} token={token} t={t} tokens={tokens} />
        </SettingsSectionBody>
    </SettingsColumns>
  );
}

export default AssistantSettingsTab;
