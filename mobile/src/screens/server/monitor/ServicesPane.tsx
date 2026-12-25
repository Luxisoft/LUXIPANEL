import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { localizeServerError } from "../../../lib/server-error-localization";
import { useDataAppActive } from "../../../lib/use-live-module-data";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { SudoPasswordModal } from "../cron/cron-dialogs";
import { Choices, useModuleKit } from "../module-kit";
import type { ServiceRow } from "./monitor-types";

type Filter = "all" | "active" | "inactive" | "uninstalled";
export const serviceMatches = (service: ServiceRow, filter: Filter) => filter === "all" || (filter === "active" ? service.active : filter === "inactive" ? !service.active && service.installed : !service.installed);
const ICONS: [string, TiName][] = [["postfix", "mail"], ["dovecot", "inbox"], ["opendkim", "key"], ["nginx", "server"], ["apache", "server"], ["mysql", "database"], ["mariadb", "database"], ["postgresql", "database"], ["redis", "database"], ["memcached", "database"], ["fail2ban", "shield"], ["ufw", "flame"], ["ssh", "terminal-2"], ["cron", "clock"], ["resolved", "route"], ["docker", "brand-docker"], ["containerd", "package"]];
const REFRESH = 30_000;

export function ServicesPane({ panelId, token, admin }: { panelId: string; token: string; admin: boolean }) {
  const { t, tokens, language, notify, ask, overlays } = useModuleKit();
  const active = useDataAppActive(), visible = useNativeModuleVisible() && active;
  const [services, setServices] = useState<ServiceRow[] | null>(null), [failed, setFailed] = useState(false), [filter, setFilter] = useState<Filter>("all"), [busy, setBusy] = useState("");
  const [sudo, setSudo] = useState<{ service: ServiceRow; action: "start" | "install"; error: string | null } | null>(null);
  const load = useCallback(async () => {
    const response = await callServerApi(panelId, token, "GET", "/api/monitor/services").catch(() => null);
    const data = response?.ok ? unwrap<ServiceRow[] | { services?: ServiceRow[] }>(response) : null, list = Array.isArray(data) ? data : data?.services;
    setFailed(!list); if (list) setServices(list);
  }, [panelId, token]);
  useEffect(() => { if (!visible) return; void load(); const timer = setInterval(() => void load(), REFRESH); return () => clearInterval(timer); }, [load, visible]);

  // The panel answers `ok:false` with a code when sudo asks for a password.
  const run = async (service: ServiceRow, action: "start" | "install", sudoPassword?: string) => {
    setBusy(service.name);
    const response = await callServerApi(panelId, token, "POST", `/api/monitor/services/${encodeURIComponent(service.name)}/${action}`, sudoPassword ? { sudoPassword } : {}, { timeoutMs: 600_000 }).catch(() => null);
    setBusy("");
    const panel = response?.data as { ok?: boolean; code?: string; error?: string; data?: { started?: boolean } } | undefined;
    if (panel?.code === "SUDO_PASSWORD_REQUIRED" || panel?.code === "SUDO_PASSWORD_INVALID") { setSudo({ service, action, error: sudoPassword ? localizeServerError(panel.error ?? "", language) || t("Contraseña incorrecta") : null }); return; }
    setSudo(null);
    const name = service.name;
    if (!response?.ok || panel?.ok === false) notify(panel?.error ?? (action === "install" ? t("No se pudo instalar {name}.", { name }) : t("No se pudo activar {name}.", { name })), true);
    else notify(action === "start" ? t("Servicio {name} activado.", { name }) : panel?.data?.started ? t("{name} instalado y activado.", { name }) : t("{name} instalado (detenido).", { name }));
    await load();
  };
  const install = (service: ServiceRow) => ask({ title: t("Instalar {name}", { name: service.name }), message: t("Se instalará el paquete de “{name}” en el servidor (apt/dnf/…) y se intentará iniciarlo. Esto puede tardar varios minutos.", { name: service.name }), confirm: t("Instalar"), danger: false, run: () => run(service, "install") });
  const all = services ?? [], rows = all.filter(service => serviceMatches(service, filter)), muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const label = (key: Filter, text: string) => ({ value: key, label: `${text} ${all.filter(service => serviceMatches(service, key)).length}` });
  return <View style={{ gap: 10 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Estado de servicios")}</Text>
    {failed ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{t("No se pudo consultar el estado de los servicios.")}</Text> : null}
    {all.length ? <Choices value={filter} onChange={setFilter} options={[label("all", t("Todos")), label("active", t("Activos")), label("inactive", t("Inactivos")), label("uninstalled", t("No instalados"))]} /> : null}
    {services && !rows.length ? <Text style={muted}>{all.length ? t("Sin servicios en este filtro.") : t("Sin servicios reportados.")}</Text> : !services && !failed ? <Text style={muted}>{t("Cargando…")}</Text> : null}
    <View>{rows.map(service => <View key={service.name} style={{ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: tokens.border, paddingVertical: 6 }}>
      <Ti name={ICONS.find(([key]) => service.name.toLowerCase().includes(key))?.[1] ?? "circle"} size={17} color={tokens.textMuted} />
      <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13 }}>{service.name}</Text>
      {/* The server only lets administrators start or install a service. */}
      {!admin || service.active ? null : service.installed ? <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === service.name} label={t("Activar")} onPress={() => void run(service, "start")} />
        : service.installable ? <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === service.name} label={t("Instalar")} onPress={() => install(service)} /> : null}
      <StatusBadge label={service.active ? t("Activo") : service.installed ? t("Inactivo") : t("No instalado")} tone={service.active ? "success" : service.installed ? "danger" : "warning"} />
    </View>)}</View>
    {sudo ? <SudoPasswordModal busy={!!busy} error={sudo.error} onSubmit={password => void run(sudo.service, sudo.action, password)} onClose={() => setSudo(null)} /> : null}
    {overlays}
  </View>;
}
