import { localizeServerError } from '../../lib/server-error-localization';
import { nativeText } from "../../i18n/native-text";
/**
 * ServerModuleScreen — scaffold común de las pantallas de módulos NATIVAS.
 * Marco común del panel web: barra de título con la vista activa, ajustes y
 * cierre; las secciones se abren desde el botón flotante y las acciones pasan
 * al menú de la tabla cuando hay una a la vista.
 * El cuerpo mantiene su scroll, guardas, errores y pull-to-refresh.
 */
import React, { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { NativeModuleContext } from "../../screens/main/native-module-visibility";
import { NativeModuleExtras } from "../../screens/server/native-extras/NativeModuleExtras";
import { PanelText as Text } from "../ui/PanelText";
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { getMessages } from "../../i18n";
import { loadSessionState } from "../../lib/session-state";
import type { SegmentItem } from "../ui/SegmentedControl";
import { Button } from "../ui/Button";
import { DRAWER_NAV_CLEARANCE, DrawerNav, useCompactDrawerNav } from "../ui/DrawerNav";
import { createModuleActionsStore, ModuleActionsContext, type ModuleAction } from "./module-actions";
import { NativeModuleHeader } from "./NativeModuleHeader";
import { ModuleUiContext, moduleSpacing } from "../ui/ModuleUi";
import { workspaceModuleViews } from "../../screens/main/workspace-module-views";
import { ModuleSettingsDrawer, SettingsColumns, SettingsSectionBody } from "../ui/ModuleSettingsDrawer";
import { createModuleSettingsStore, ModuleSettingsPagesContext, RegisteredModuleSettingsPage, type ModuleSettingsPage } from "./module-settings-pages";
import { settingsSections } from "./module-settings-layout";
import { Ti } from "../../features/app/Ti";
import { moduleIcon, tabIcon } from "./module-icons";
import { ModuleAiBar, type ModuleAiBarOptions } from "./ModuleAiBar";
import type { GatewayGuardCode } from "../../api/serverApi";

export function ServerModuleScreen({
  title,
  subtitle,
  onBack,
  tabs,
  activeTab,
  onTabChange,
  action,
  titleAction,
  fill = false,
  error,
  guardCode,
  onRetry,
  refreshing = false,
  onRefresh,
  onSettings,
  headerActions,
  settingsPages = [],
  contentContainerStyle,
  showExtras = true,
  aiBar,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  tabs?: SegmentItem[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  action?: ModuleAction | null;
  /** Icon button of the title bar, for a module without a table or button row. */
  titleAction?: ModuleAction | null;
  /** The content manages its own scrolling and fills the module (a conversation). */
  fill?: boolean;
  error?: string | null;
  guardCode?: GatewayGuardCode | null;
  onRetry?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  onSettings?: () => void;
  /** Secondary module actions, after `action`. */
  headerActions?: ModuleAction[];
  settingsPages?: ModuleSettingsPage[];
  contentContainerStyle?: StyleProp<ViewStyle>;
  showExtras?: boolean;
  /** Question to the assistant at the foot of the module; the marked rows travel with it. */
  aiBar?: ModuleAiBarOptions | null;
  children: React.ReactNode;
}) {
  const moduleContext = useContext(NativeModuleContext);
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const insets = useSafeAreaInsets();
  const language = loadSessionState().language;
  const t = getMessages(language).serverTable;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState("");
  const settingsStore = useMemo(() => createModuleSettingsStore(key => { setSettingsPage(key); setSettingsOpen(true); }), []);
  const registeredPages = useSyncExternalStore(settingsStore.subscribe, settingsStore.pages);
  const sourcePages = [...settingsPages, ...registeredPages.filter(page => !settingsPages.some(own => own.key === page.key))];
  const layout = settingsSections(moduleContext?.moduleId ?? "", sourcePages.map(page => page.key));
  const renderSource = (key: string) => {
    const page = sourcePages.find(source => source.key === key)!;
    return "content" in page ? page.content : <RegisteredModuleSettingsPage store={settingsStore} pageKey={key} />;
  };
  const pages: ModuleSettingsPage[] = layout ? layout.map(section => ({
    key: section.key, label: nativeText(section.es, undefined, language),
    icon: sourcePages.find(page => page.key === section.sources[0])?.icon,
    content: <View style={{ gap: 20 }}>{section.sources.map(key => <View key={key} style={{gap:12}}>{section.sources.length > 1 && key.startsWith("table:") ? <Text style={{color:tokens.textPrimary,fontWeight:"700"}}>{sourcePages.find(page=>page.key===key)?.label}</Text> : null}{renderSource(key)}</View>)}</View>,
  })) : sourcePages.map(page => ({ ...page, content: renderSource(page.key) }));
  const selectedPage = layout?.find(section => section.key === settingsPage || section.sources.includes(settingsPage))?.key ?? settingsPage;
  const pageKey = pages.some(page => page.key === selectedPage) ? selectedPage : pages[0]?.key ?? "";
  // These screens consume selectedView directly (including their operation groups).
  const navigationModules = ["firewall", "dns", "cloudflare", "webhooks", "preferences", "files", "codebase-graph"];
  const views = moduleContext?.selectView && navigationModules.includes(moduleContext.moduleId ?? "")
    ? workspaceModuleViews[moduleContext!.moduleId!] : undefined;
  const headerTabs: SegmentItem[] | undefined = tabs ?? views?.map(view => ({ key: view.id, label: nativeText(view.es, undefined, language) }));
  const selectedView = moduleContext?.selectedView ?? views?.[0]?.id;
  const contentContext = views && moduleContext ? { ...moduleContext, selectedView } : moduleContext;
  const activeKey = activeTab ?? selectedView;
  const compactNav = useCompactDrawerNav();
  const moduleId = moduleContext?.moduleId;
  const navItems: SegmentItem[] = headerTabs?.length
    ? headerTabs.map(tab => ({ ...tab, icon: tab.icon ?? <Ti name={tabIcon(moduleId, tab.key)} /> }))
    : [{ key: "", label: title, icon: <Ti name={moduleIcon(moduleId)} /> }];
  const currentTab = navItems.find(tab => tab.key === activeKey) ?? navItems[0];
  const openSettings = onSettings ?? (pages.length ? () => setSettingsOpen(true) : undefined);
  const hasNav = navItems.length + (openSettings ? 1 : 0) > 1;
  const nav = hasNav ? <DrawerNav label={title} items={navItems} value={currentTab.key} onChange={key => { if (key) (onTabChange ?? moduleContext?.selectView)?.(key); }}
    settings={openSettings ? { label: nativeText("Configuración", undefined, language), onPress: openSettings } : undefined} /> : null;
  const actionsStore = useMemo(createModuleActionsStore, []);
  const tableOwnsActions = !!useSyncExternalStore(actionsStore.subscribe, actionsStore.owner);
  const scroll = useRef<ScrollView>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [activeTab, selectedView]);

  const guardMessage = guardCode
    ? guardCode === "DIRECT_AUTH_REQUIRED"
      ? nativeText("Conecta este servidor para gestionar sus módulos.", undefined, language)
      : guardCode === "NO_CREDENTIALS"
      ? t.guardNoCredentials
      : guardCode === "FINGERPRINT_PENDING"
        ? t.guardFingerprintPending
        : t.guardPanelUnavailable
    : null;

  const actions = guardMessage ? [] : [...(action ? [action] : []), ...(headerActions ?? [])];
  actionsStore.setActions(actions);
  const body = guardMessage ? (
    <View style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 14, textAlign: "center" }}>{guardMessage}</Text>
      {onRetry ? <Button label={t.retry} variant="secondary" size="sm" onPress={onRetry} /> : null}
    </View>
  ) : (
    <>
      {error ? (
        <View style={{ alignItems: "center", paddingVertical: 12, gap: 10 }}>
          <Text style={{ color: tokens.danger, fontSize: 13, textAlign: "center" }}>{localizeServerError(error)}</Text>
          {onRetry ? <Button label={t.retry} variant="secondary" size="sm" onPress={onRetry} /> : null}
        </View>
      ) : null}

      {children}
      {showExtras && moduleContext?.panelId && moduleContext.moduleId && <NativeModuleExtras panelId={moduleContext.panelId} token={moduleContext.token ?? ""} moduleId={moduleContext.moduleId} onSaved={onRefresh} />}
    </>
  );

  return (
    <ModuleUiContext.Provider value={true}>
    <ModuleSettingsPagesContext.Provider value={settingsStore}>
    <View style={{ flex: 1, minHeight: 0, backgroundColor: tokens.bgPrimary, paddingTop: moduleContext?.insideWorkspace || moduleContext?.insideModuleDrawer ? 0 : insets.top }}>
      <NativeModuleHeader title={currentTab.label} icon={currentTab.icon} onClose={onBack}
        backButton={!moduleContext?.insideModuleDrawer && !moduleContext?.insideWorkspace}
        onRefresh={fill ? onRefresh : undefined} refreshing={refreshing}
        actions={tableOwnsActions ? undefined : actions} titleAction={guardMessage ? null : titleAction}
      />
      <View style={{ flex: 1, minHeight: 0, flexDirection: "row" }}>
      {compactNav ? null : nav}
      <NativeModuleContext.Provider value={contentContext}>
      <ModuleActionsContext.Provider value={actionsStore}>
      {fill ? <View testID="native-module-content" style={{ flex: 1, minHeight: 0 }}>{body}</View> : <ScrollView
        ref={scroll}
        testID="native-module-content"
        style={{ flex: 1 }}
        contentContainerStyle={[moduleContext?.moduleId === "files" ? { padding: 0, gap: 14 } : moduleSpacing, { paddingBottom: insets.bottom + (hasNav && compactNav ? DRAWER_NAV_CLEARANCE : 24) }, contentContainerStyle]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tokens.brand} /> : undefined
        }
      >
        {body}
      </ScrollView>}
      </ModuleActionsContext.Provider>
      {compactNav ? nav : null}
      {pages.length ? <ModuleSettingsDrawer visible={settingsOpen} onClose={() => setSettingsOpen(false)} title={pages.find(page => page.key === pageKey)?.label ?? nativeText("Configuración", undefined, language)} language={language}>
        <SettingsColumns sections={pages} value={pageKey} onChange={setSettingsPage} language={language}>
          {pages.map(page => <SettingsSectionBody key={page.key} active={page.key === pageKey}>
            <ModuleSettingsPagesContext.Provider value={null}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16 }}>
              {error ? <Text accessibilityRole="alert" style={{color:tokens.danger}}>{localizeServerError(error)}</Text> : null}
              {page.content}
            </ScrollView></ModuleSettingsPagesContext.Provider>
          </SettingsSectionBody>)}
        </SettingsColumns>
      </ModuleSettingsDrawer> : null}
      </NativeModuleContext.Provider>
      </View>
      {aiBar && !guardMessage ? <ModuleAiBar {...aiBar} moduleTitle={title} selection={actionsStore.selection} /> : null}
    </View>
    </ModuleSettingsPagesContext.Provider>
    </ModuleUiContext.Provider>
  );
}
