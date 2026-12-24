// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { useServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useServerUser } from "../../../hooks/useServerUser";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { useServerPreferences } from "../../../lib/use-server-preferences";
import { getThemeTokens } from "../../../theme/colors";
import { NativeModuleContext, useNativeModuleVisible } from "../../main/native-module-visibility";
import { CacheModulesTab } from "./CacheModulesTab";
import { credentialOfView } from "./credential-catalog";
import { CredentialsSection } from "./CredentialsSection";
import { GeneralSection } from "./GeneralSection";
import { LayoutSection } from "./LayoutSection";
import { SecuritySection } from "./SecuritySection";
import { ServersSection, type PanelServer } from "./ServersSection";
import { SystemSection } from "./SystemSection";
import { useCredentialState } from "./use-credential-state";
import { usePanelSettings } from "./use-panel-settings";

export type SettingsTab = "general" | "layout" | "security" | "credentials" | "servers" | "modules" | "system";
const EVERYONE: SettingsTab[] = ["security", "credentials", "servers"];
const ALL: SettingsTab[] = ["general", "layout", "security", "credentials", "servers", "modules", "system"];

/** View asked by another module: a tab, or `credentials:<card>` to fill in that credential. */
export function settingsTabOfView(view: string | undefined): SettingsTab | null {
  const name = view?.split(":")[0];
  return name === "appearance" ? "layout" : ALL.includes(name as SettingsTab) ? name as SettingsTab : null;
}

export function SettingsViewScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const context = useContext(NativeModuleContext), visible = useNativeModuleVisible();
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language;
  const user = useServerUser(panelId, token), admin = user.admin;
  const [chosen, setChosen] = useState<SettingsTab | null>(() => settingsTabOfView(context?.selectedView));
  const [asked, setAsked] = useState<{ id: string; revision: number } | null>(null);
  const [visited, setVisited] = useState<SettingsTab[]>([]);
  const [editing, setEditing] = useState<PanelServer | "new" | null>(null);
  const [cacheRefresh, setCacheRefresh] = useState(0);
  const allowed = useMemo(() => admin ? ALL : EVERYONE, [admin]);
  const tab = chosen && allowed.includes(chosen) ? chosen : allowed[0]!;

  useEffect(() => {
    const next = settingsTabOfView(context?.selectedView), card = credentialOfView(context?.selectedView);
    if (next) setChosen(next);
    if (card) setAsked({ id: card, revision: context?.viewRevision ?? Date.now() });
  }, [context?.selectedView, context?.viewRevision]);
  useEffect(() => { if (user.ready) setVisited(last => last.includes(tab) ? last : [...last, tab]); }, [tab, user.ready]);

  const ops = useServerActions(panelId, token);
  const settings = usePanelSettings(panelId, token, admin, message => ops.notify(message, true));
  const preferences = useServerPreferences(panelId, visible);
  const credentials = useCredentialState(panelId, token, admin, user.ready);
  const servers = useServerResource<PanelServer[]>(() => callServerApi(panelId, token, "GET", "/api/servers"), [panelId, token], { enabled: visited.includes("servers") });

  const refresh = useCallback(async () => {
    if (!user.ready || !visited.length) { await user.reload(); return; }
    if (tab === "security") await Promise.all([preferences.refreshSecurity(), admin ? settings.reload() : null]);
    else if (tab === "credentials") await credentials.reload();
    else if (tab === "servers") await servers.reload();
    else if (tab === "modules") setCacheRefresh(count => count + 1);
    else await settings.reload();
  }, [user, visited, tab, admin, preferences, settings, credentials, servers]);

  const icon = (name: TiName) => <Ti name={name} />;
  const securityCount = preferences.securityLoaded ? preferences.passkeys.length + (preferences.totp.configured ? 1 : 0) : null;
  const labels: Record<SettingsTab, { label: string; icon: TiName; count?: number }> = {
    general: { label: nativeText("General"), icon: "settings" },
    layout: { label: nativeText("Layout/UI"), icon: "palette" },
    security: { label: nativeText("Seguridad"), icon: "shield-lock", count: securityCount ?? undefined },
    credentials: { label: nativeText("Credenciales"), icon: "key", count: credentials.count ?? undefined },
    servers: { label: nativeText("Servidores"), icon: "server" },
    modules: { label: nativeText("Módulos"), icon: "bolt" },
    system: { label: nativeText("Sistema"), icon: "refresh" },
  };
  const failed = () => <View style={{ alignItems: "center", gap: 10, paddingVertical: 32 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText("No se pudo cargar Ajustes")}</Text>
    <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{nativeText("No se pudo cargar Ajustes. Revisa tu conexión e inténtalo de nuevo.")}</Text>
    <Button size="sm" variant="secondary" label={nativeText("Reintentar")} onPress={() => void settings.reload()} />
  </View>;
  /** Nothing is editable until its current value is known, or it could be replaced by a default. */
  const withSettings = (content: React.ReactNode) => settings.data ? content : settings.error ? failed() : <ModuleLoading />;
  const look = { ops, tokens, language };
  const content = (key: SettingsTab) => {
    switch (key) {
      case "general": return withSettings(<GeneralSection settings={settings} {...look} />);
      case "layout": return withSettings(<LayoutSection settings={settings} {...look} />);
      case "security": return <SecuritySection settings={admin ? settings : undefined} p={preferences} {...look} />;
      case "credentials": return <CredentialsSection state={credentials} settings={settings} admin={admin} asked={asked} {...look} />;
      case "servers": return <ServersSection list={servers} editing={editing} onEditing={setEditing} {...look} />;
      case "modules": return <CacheModulesTab panelId={panelId} token={token} tokens={tokens} refreshKey={cacheRefresh} onSaved={ops.notify} onError={message => ops.notify(message ?? nativeText("No se pudo completar la operación."), true)} onOpenModules={() => context?.openModule?.("modules")} />;
      case "system": return <SystemSection hasBackups={!!credentials.enabled?.has("backups")} onReset={() => void settings.reload()} {...look} />;
    }
  };
  return <>
    <ServerModuleScreen title={nativeText("Ajustes")} onBack={onBack} guardCode={tab === "servers" ? servers.guardCode : tab === "credentials" ? credentials.guardCode : settings.guardCode}
      tabs={user.ready ? allowed.map(key => ({ key, ...labels[key], icon: icon(labels[key].icon) })) : undefined} activeTab={tab} onTabChange={key => setChosen(key as SettingsTab)}
      action={tab === "servers" ? { label: nativeText("Añadir servidor"), icon: icon("plus"), onPress: () => setEditing("new") } : null}
      error={tab === "servers" ? servers.error : null} onRetry={() => void refresh()} refreshing={tab === "servers" ? servers.loading : tab === "credentials" ? credentials.loading : settings.loading && admin} onRefresh={() => void refresh()}>
      {!user.ready ? <ModuleLoading /> : allowed.filter(key => key === tab || visited.includes(key)).map(key =>
        // Visited tabs stay mounted: leaving one never loses what was being written.
        <NativeModuleContext.Provider key={key} value={context ? { ...context, visible: context.visible && key === tab } : null}>
          <View style={[{ gap: 14 }, key !== tab && { display: "none" }]}>{content(key)}</View>
        </NativeModuleContext.Provider>)}
    </ServerModuleScreen>
    {ops.node}
  </>;
}
