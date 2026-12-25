import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { callServerApi, unwrap } from "../../api/serverApi";
import { bulkRequest } from "../../components/server/bulk-presets";
import { RelatedModuleSettings } from "../../components/server/RelatedModuleSettings";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../components/server/ServerDataTable";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { PanelText as Text } from "../../components/ui/PanelText";
import { StatusBadge, type BadgeTone } from "../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../features/app/Ti";
import { runServerMutation, useServerResource } from "../../hooks/useServerApi";
import { withAlpha } from "../../theme/colors";
import { AuditDrawer, PasswordDrawer, UsageDrawer } from "./hosting/AccountDetails";
import { AccountDrawer } from "./hosting/AccountDrawer";
import { DefaultsSettings } from "./hosting/DefaultsSettings";
import { HostingApiDocs } from "./hosting/HostingApiDocs";
import { PlansDrawer } from "./hosting/PlansDrawer";
import { ProvidersSettings } from "./hosting/ProvidersSettings";
import { HOSTING_DEFAULTS, PLAN_NAMES, readAccounts, type Account, type Counts, type Defaults } from "./hosting/hosting-types";
import { useModuleKit } from "./module-kit";

type Panel = { kind: "edit" | "viewStats" | "viewAudit" | "password"; account: Account } | { kind: "new" } | { kind: "plans" };
const STATUS_TONE: Record<string, BadgeTone> = { active: "success", suspended: "warning", terminated: "danger" };
const PLAN_COLOR: Record<string, string> = { basic: "#3b82f6", pro: "#a855f7", business: "#f59e0b" };

/** Hosting accounts of the connected server, their plans and the API providers. */
export function NativeHostingScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const { t, tokens, language, notify, ask, overlays } = useModuleKit();
  const [panel, setPanel] = useState<Panel | null>(null), [docs, setDocs] = useState(false);
  const list = useServerResource<{ rows: Account[]; total: number; counts: Counts }>(async () => {
    const result = await readAccounts(panelId, token);
    return "error" in result ? { ok: false, error: result.error || t("Error al cargar las cuentas"), code: result.guardCode ?? undefined } : { ok: true, data: { ok: true, data: result } };
  }, [panelId, token]);
  const defaults = useServerResource<Defaults>(() => callServerApi(panelId, token, "GET", "/api/hosting/defaults"), [panelId, token]);
  const rows = list.data?.rows ?? [], reload = useCallback(() => list.reload(), [list.reload]);
  const close = () => setPanel(null);

  const send = async (method: "POST" | "DELETE", path: string) => {
    let data: { degraded?: boolean; reason?: string } | undefined;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, method, `/api/hosting/accounts/${path}`); data = unwrap<typeof data>(response) ?? undefined; return response; });
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error desconocido"));
    void reload();
    return data;
  };
  const onRowAction = (id: string, account: Account) => {
    const path = String(account.id);
    if (id === "edit" || id === "viewStats" || id === "viewAudit" || id === "password") setPanel({ kind: id, account });
    else if (id === "suspend") ask({ title: t("Suspender cuenta"), message: t("¿Suspender esta cuenta? El cliente perderá acceso."), confirm: t("Sí, suspender"), run: async () => { await send("POST", `${path}/suspend`); } });
    else if (id === "unsuspend") void send("POST", `${path}/unsuspend`).catch(cause => notify((cause as Error).message, true));
    else if (id === "enableJail") ask({ title: t("Activar jaula"), message: t("¿Activar la jaula chroot para esta cuenta? Su terminal/SSH quedará confinado a su carpeta."), confirm: t("Activar jaula"), danger: false, run: async () => {
      const result = await send("POST", `${path}/jail`);
      if (result?.degraded) notify(t("Jaula no aplicada: {reason}", { reason: result.reason || t("jailkit no está instalado en el servidor; la jaula no quedó activa. Instala jailkit y reintenta.") }), true); else notify(t("Jaula activada correctamente."));
    } });
    else if (id === "disableJail") ask({ title: t("Desactivar jaula"), message: t("¿Desactivar la jaula chroot? La cuenta volverá a una shell normal (/bin/bash)."), confirm: t("Desactivar jaula"), run: async () => { await send("DELETE", `${path}/jail`); } });
    else if (id === "delete") ask({ title: t("Eliminar cuenta"), message: t("¿Eliminar la cuenta \"{username}\" y TODOS sus datos (correos, dominios, archivos)? Esta acción no se puede deshacer.", { username: account.username }), confirm: t("Eliminar"), run: async () => { await send("DELETE", path); } });
  };

  const statusLabel: Record<string, string> = { active: t("Activa"), suspended: t("Suspendida"), terminated: t("Terminada") };
  const columns = useMemo<ServerColumn<Account>[]>(() => {
    const date = (value?: string) => value ? new Date(value).toLocaleDateString(language, { year: "numeric", month: "short", day: "numeric" }) : "—", time = (value?: string) => value ? Date.parse(value) : 0;
    return [
      { id: "username", header: t("Usuario"), hideable: false, cell: row => row.username, sortable: true, sortValue: row => row.username, width: 150 },
      { id: "plan", header: t("Plan"), cell: row => { const color = PLAN_COLOR[row.plan] ?? tokens.textMuted; return <View style={{ alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: withAlpha(color, 0.12) }}><Text style={{ color, fontSize: 11, fontWeight: "600" }}>{row.plan.toUpperCase()}</Text></View>; }, sortable: true, sortValue: row => row.plan, width: 110 },
      { id: "estado", header: t("Estado"), hideable: false, cell: row => <StatusBadge label={statusLabel[row.status] ?? row.status} tone={STATUS_TONE[row.status]} />, sortable: true, sortValue: row => row.status, width: 120 },
      { id: "modulos", header: t("Módulos"), cell: row => t("{count} módulos", { count: row.allowedModules?.length ?? 0 }), width: 110 },
      { id: "tenantGroup", header: t("Grupo"), cell: row => row.tenantGroup || "—", sortable: true, sortValue: row => row.tenantGroup ?? "", width: 140 },
      { id: "homeRoot", header: "Home", cell: row => row.homeRoot || "—", width: 180 },
      { id: "creado", header: t("Creado"), cell: row => date(row.createdAt), sortable: true, sortValue: row => time(row.createdAt), width: 120 },
      { id: "actualizado", header: t("Actualizado"), cell: row => date(row.updatedAt), sortable: true, sortValue: row => time(row.updatedAt), width: 120 },
    ];
  }, [t, language, tokens]);
  const filters = useMemo<ServerFilter<Account>[]>(() => [
    { id: "search", kind: "search", placeholder: t("Buscar por usuario…"), match: (row, query) => row.username.toLowerCase().includes(query) },
    { id: "estado", kind: "select", placeholder: t("Estado"), options: Object.entries(statusLabel).map(([value, label]) => ({ value, label })), match: (row, value) => row.status === value },
    { id: "plan", kind: "select", placeholder: t("Plan"), options: PLAN_NAMES.map(value => ({ value, label: value.toUpperCase() })), match: (row, value) => row.plan === value },
  ], [t]);
  const rowActions = useMemo<ServerRowAction<Account>[]>(() => {
    const action = (id: string, label: string, icon: TiName, applies?: (row: Account) => boolean, danger = false): ServerRowAction<Account> => ({ id, label, icon: <Ti name={icon} size={18} color={danger ? tokens.danger : tokens.textMuted} />, danger, applies });
    return [
      action("edit", t("Editar"), "pencil"), action("viewStats", t("Ver uso"), "chart-bar"), action("viewAudit", t("Ver auditoría"), "history"), action("password", t("Cambiar contraseña"), "key"),
      action("suspend", t("Suspender"), "player-pause", row => row.status === "active"), action("unsuspend", t("Reactivar"), "player-play", row => row.status === "suspended"),
      action("enableJail", t("Activar jaula"), "lock", row => row.jailEnabled !== true), action("disableJail", t("Desactivar jaula"), "lock-open", row => row.jailEnabled === true),
      action("delete", t("Eliminar"), "trash", undefined, true),
    ];
  }, [t, tokens]);
  if (docs) return <HostingApiDocs onBack={() => setDocs(false)} />;

  const counts = list.data?.counts, stats: [string, number | undefined, TiName, string][] = [
    [t("Total cuentas"), list.data?.total, "server", tokens.brand], [t("Activas"), counts ? counts.active ?? 0 : undefined, "circle-check", tokens.success],
    [t("Suspendidas"), counts ? counts.suspended ?? 0 : undefined, "ban", tokens.warning], [t("Terminadas"), counts ? counts.terminated ?? 0 : undefined, "trash", tokens.danger],
  ];
  const props = { panelId, token };
  return <>
    <ServerModuleScreen title={t("Hosting compartido")} subtitle={t("Gestiona las cuentas de hosting de tus clientes · WHM-style multi-tenant")} onBack={onBack}
      action={{ label: t("Guía API"), onPress: () => setDocs(true) }} headerActions={[{ label: t("Planes de hosting"), onPress: () => setPanel({ kind: "plans" }) }, { label: t("Nueva cuenta"), onPress: () => setPanel({ kind: "new" }) }]}
      settingsPages={[{ key: "Proveedores de hosting", label: t("Proveedores API"), icon: <Ti name="plug" />, content: <ProvidersSettings {...props} onSaved={() => void reload()} /> }]}
      error={list.error} guardCode={list.guardCode} onRetry={() => void reload()} onRefresh={() => { void reload(); void defaults.reload(); }} refreshing={list.loading}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>{stats.map(([label, value, icon, color]) => <View key={label} testID="hosting-stat" style={{ width: "48.5%", flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 10, padding: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(tokens.textMuted, 0.12) }}><Ti name={icon} size={20} color={color} /></View>
        <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 11 }}>{label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: "700" }}>{value ?? "—"}</Text></View>
      </View>)}</View>
      <ServerDataTable settingsBulkActions settingsId="accounts" title={t("cuentas")} rows={rows} rowKey={row => String(row.id)} rowName={row => row.username} loading={list.loading && !list.data} columns={columns} filters={filters}
        settingsBeforeActions={<><DefaultsSettings {...props} defaults={defaults.data} loadError={defaults.error} onSaved={defaults.setData} /><RelatedModuleSettings modules={["users", "databases", "dns"]} /></>}
        rowActions={rowActions as ServerRowAction[]} onRowAction={onRowAction} onBulkDone={reload} bulkActions={[
          { id: "suspend", label: t("Suspender"), applies: row => row.status === "active", run: row => bulkRequest(panelId, token, "POST", `/api/hosting/accounts/${row.id}/suspend`) },
          { id: "unsuspend", label: t("Reactivar"), applies: row => row.status === "suspended", run: row => bulkRequest(panelId, token, "POST", `/api/hosting/accounts/${row.id}/unsuspend`) },
        ]} />
    </ServerModuleScreen>
    {panel?.kind === "new" || panel?.kind === "edit" ? <AccountDrawer {...props} account={panel.kind === "edit" ? panel.account : null} defaults={defaults.data ?? HOSTING_DEFAULTS} onClose={close} onSaved={reload} />
      : panel?.kind === "plans" ? <PlansDrawer {...props} onClose={close} onChanged={() => void reload()} />
      : panel?.kind === "viewStats" ? <UsageDrawer {...props} account={panel.account} onClose={close} />
      : panel?.kind === "viewAudit" ? <AuditDrawer {...props} account={panel.account} onClose={close} />
      : panel?.kind === "password" ? <PasswordDrawer {...props} account={panel.account} onClose={close} onSaved={() => notify(t("Contraseña actualizada"))} /> : null}
    {overlays}
  </>;
}
