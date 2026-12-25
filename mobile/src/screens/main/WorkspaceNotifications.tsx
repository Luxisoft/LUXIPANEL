import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { serverNotificationsApi } from "../../api/serverApi";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Ti, type TiName } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { listenServerData, type ServerChannelStatus } from "../../lib/server-data-events";
import { withAlpha, type ThemeTokens } from "../../theme/colors";
import { WorkspacePanel } from "./WorkspacePanel";

export type WorkspaceNotification = {
  id: string;
  source: string;
  module?: string | null;
  severity: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  link?: string | null;
  target?: { href?: string; query?: Record<string, string>; event?: { name: string; detail?: Record<string, unknown> } } | null;
};

const FILTERS = [{ key: "all", text: "Todo" }, { key: "system", text: "Sistema" }, { key: "module", text: "Módulos" }, { key: "ai", text: "IA" }, { key: "security", text: "Seguridad" }, { key: "user", text: "Chat" }];
const SOURCES = [{ key: "system", text: "Sistema" }, { key: "module", text: "Módulo" }, { key: "ai", text: "IA" }, { key: "security", text: "Seguridad" }, { key: "user", text: "Chat" }];
const SEVERITY: Record<string, { text: string; color: string; icon: TiName }> = {
  info: { text: "Info", color: "#0ea5e9", icon: "info-circle" }, success: { text: "Correcto", color: "#10b981", icon: "circle-check" },
  warning: { text: "Aviso", color: "#f59e0b", icon: "alert-triangle" }, error: { text: "Error", color: "#ef4444", icon: "alert-octagon" },
};
const MODULE_ICON: Record<string, TiName> = {
  "ai-assistant": "robot", chat: "message", ssl: "certificate", firewall: "shield-lock", backups: "database-export", cloudflare: "cloud", auth: "lock", monitor: "activity",
  mail: "mail", hosting: "server", webhooks: "webhook", "cola-escritura": "stack-2", "cache-engine": "stack-2", "module-dev": "code", nginx: "server",
};
const CHANNEL: Record<ServerChannelStatus, string> = { connecting: "Conectando...", open: "En vivo", retrying: "Reintentando...", disconnected: "Desconectado" };

export function relativeTime(iso: string, language: string, now = Date.now()): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const t = (text: string, n?: number) => nativeText(text, n === undefined ? undefined : { n }, language);
  const minutes = Math.floor((now - time) / 60_000), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24), months = Math.floor(days / 30);
  if (minutes < 1) return t("hace un momento");
  if (minutes < 60) return t("hace {n} min", minutes);
  if (hours < 24) return t("hace {n} h", hours);
  if (days < 30) return t("hace {n} d", days);
  return months < 12 ? t("hace {n} meses", months) : t("hace {n} años", Math.floor(months / 12));
}

export function WorkspaceNotifications({ panelId, token, language, colors, onClose, onCount, onOpen }: {
  panelId: string; token: string; language: string; colors: ThemeTokens; onClose: () => void;
  onCount: (count: number) => void;
  onOpen: (notification: WorkspaceNotification) => void;
}) {
  const t = (text: string) => nativeText(text, undefined, language);
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<WorkspaceNotification[] | null>(null);
  const [filter, setFilter] = useState("all");
  const [failed, setFailed] = useState(false);
  const [channel, setChannel] = useState<ServerChannelStatus>("connecting");
  const revision = useRef(0);
  const show = (rows: WorkspaceNotification[], unread?: number) => { setItems(rows); onCount(unread ?? rows.filter(row => !row.read).length); };
  const load = async () => {
    const current = ++revision.current;
    const result = await serverNotificationsApi.list(panelId, token, "?pageSize=50");
    if (current !== revision.current) return;
    const data = result.data as { data?: WorkspaceNotification[]; unread?: number } | undefined;
    if (!result.ok || !Array.isArray(data?.data)) { setFailed(true); return; }
    setFailed(false);
    show(data.data, typeof data.unread === "number" ? data.unread : undefined);
  };
  const reload = useRef(load);
  reload.current = load;
  useEffect(() => {
    setItems(null);
    void reload.current();
    const release = listenServerData(panelId, [], () => {}, { status: setChannel, event: type => { if (type === "ui:notifications-changed") void reload.current(); } });
    return () => { revision.current++; release(); };
  }, [panelId]);
  // The list changes at once; if the server refuses, it goes back to what the server has.
  const change = (rows: WorkspaceNotification[], request: Promise<{ ok: boolean }>) => {
    revision.current++;
    show(rows);
    void request.then(result => { if (!result.ok) void reload.current(); });
  };
  const rows = items ?? [], visible = filter === "all" ? rows : rows.filter(row => row.source === filter);
  const read = (row: WorkspaceNotification) => {
    if (!row.read) change(rows.map(item => item.id === row.id ? { ...item, read: true } : item), serverNotificationsApi.markRead(panelId, token, row.id));
    onOpen(row);
  };
  const live = channel === "open" ? colors.success : channel === "disconnected" ? colors.textMuted : colors.warning;
  const notice = (icon: React.ReactNode, text: string, color = colors.textMuted) => <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 }}>
    <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: colors.bgInput }}>{icon}</View>
    <Text style={{ color, fontSize: 14, fontWeight: "500", textAlign: "center" }}>{text}</Text>
  </View>;
  return <WorkspacePanel colors={colors} language={language} icon="bell" title={t("Notificaciones")} onClose={onClose}
    actions={<Pressable accessibilityRole="button" accessibilityLabel={t("Marcar todas como leídas")} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
      onPress={() => change(rows.map(row => ({ ...row, read: true })), serverNotificationsApi.readAll(panelId, token))}><Ti name="checks" size={19} color={colors.textMuted} /></Pressable>}>
    <Text style={{ color: colors.textMuted, fontSize: 11, paddingHorizontal: 16, paddingTop: 12 }}>{t("Mensajes del sistema, módulos e IA")}</Text>
    <View accessibilityRole="tablist" style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 8, paddingTop: 8, borderBottomWidth: 1, borderColor: colors.border }}>
      {FILTERS.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={t(item.text)} accessibilityState={{ selected: filter === item.key }} onPress={() => setFilter(item.key)}
        style={{ paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 2, borderColor: filter === item.key ? colors.brand : "transparent" }}>
        <Text style={{ color: filter === item.key ? colors.brand : colors.textMuted, fontSize: 12, fontWeight: "500" }}>{t(item.text)}</Text>
      </Pressable>)}
    </View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingVertical: 4 }}>
      {!items && !failed ? notice(<ActivityIndicator color={colors.textMuted} />, t("Cargando...")) : null}
      {!items && failed ? <Pressable accessibilityRole="button" onPress={() => void load()} style={{ flex: 1 }}>{notice(<Ti name="alert-triangle" size={30} color={colors.danger} />, `${t("No se pudieron cargar las notificaciones.")} ${t("Reintentar")}`, colors.danger)}</Pressable> : null}
      {items && !visible.length ? notice(<Ti name="bell-off" size={30} color={colors.textMuted} />, t(filter === "all" ? "Sin notificaciones." : "Sin notificaciones en este filtro.")) : null}
      {visible.map(row => {
        const severity = SEVERITY[row.severity] ?? SEVERITY.info, source = SOURCES.find(item => item.key === row.source);
        const chip = (icon: TiName, label: string, color: string, background: string) => <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: background }}>
          <Ti name={icon} size={11} color={color} /><Text style={{ color, fontSize: 10, fontWeight: "500" }}>{label}</Text>
        </View>;
        return <Pressable key={row.id} accessibilityRole="button" accessibilityLabel={row.title} onPress={() => read(row)}
          style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 12, opacity: row.read ? 0.7 : 1, backgroundColor: row.read ? "transparent" : withAlpha(colors.brand, 0.05) }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(severity.color, 0.15) }}><Ti name={severity.icon} size={15} color={severity.color} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "600" }}>{row.title}</Text>
            <Text numberOfLines={3} style={{ color: colors.textMuted, fontSize: 12 }}>{row.message}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 2 }}>
              {chip(severity.icon, t(severity.text), severity.color, withAlpha(severity.color, 0.1))}
              {row.module ? chip(MODULE_ICON[row.module.toLowerCase()] ?? "puzzle", row.module, colors.textMuted, colors.bgInput) : null}
              <Text style={{ color: colors.textMuted, fontSize: 10 }}>{source ? t(source.text) : row.source} · {relativeTime(row.createdAt, language)}</Text>
            </View>
          </View>
          {row.read ? null : <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: severity.color }} />}
          <Pressable accessibilityRole="button" accessibilityLabel={t("Eliminar notificación")} hitSlop={8} style={{ alignSelf: "flex-start", padding: 4 }}
            onPress={event => { event?.stopPropagation?.(); change(rows.filter(item => item.id !== row.id), serverNotificationsApi.remove(panelId, token, row.id)); }}><Ti name="x" size={14} color={colors.textMuted} /></Pressable>
        </Pressable>;
      })}
    </ScrollView>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(8, insets.bottom) }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Vaciar")} disabled={!rows.length} onPress={() => change([], serverNotificationsApi.clear(panelId, token))} style={{ minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, opacity: rows.length ? 1 : 0.5 }}>
        <Ti name="trash" size={14} color={colors.textMuted} /><Text style={{ color: colors.textMuted, fontSize: 12 }}>{t("Vaciar")}</Text>
      </Pressable>
      <View testID="notifications-channel" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Ti name="plug" size={14} color={live} /><Text style={{ color: live, fontSize: 12 }}>{t(CHANNEL[channel])}</Text></View>
    </View>
  </WorkspacePanel>;
}
