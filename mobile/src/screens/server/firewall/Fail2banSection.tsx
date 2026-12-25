// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { bulkRequest } from "../../../components/server/bulk-presets";
import { DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import type { InstallRequest } from "../../../components/server/InstallDrawer";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { bannedNow, banRows, type BanRow, type Jail } from "../native-firewall-logic";

export type Fail2ban = { installed?: boolean; running?: boolean; error?: string | null; jails?: Jail[] };
export const useFail2ban = (panelId: string, token: string, enabled: boolean) =>
  useServerResource<Fail2ban>(() => callServerApi(panelId, token, "GET", "/api/firewall/fail2ban"), [panelId, token], { enabled });

const icon = (name: "lock-open" | "ban") => <Ti name={name} size={16} />;
const matches = (value: string, query: string) => value.toLowerCase().includes(query.trim().toLowerCase());
const count = (id: string, header: string, value: (jail: Jail) => number) => ({ id, header, cell: (jail: Jail) => String(value(jail)), sortable: true, sortValue: value, width: 120 });

export function Fail2banSection({ state, actions, canBan, canManage, onInstall, onBan }: {
  state: ReturnType<typeof useFail2ban>; actions: ServerActions; canBan: boolean; canManage: boolean; onInstall: (request: InstallRequest) => void; onBan: (jail: string) => void;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [view, setView] = useState("bans");
  const data = state.data, jails = data?.jails ?? [];
  const notice = !data ? null : data.installed === false
    ? { title: t("Fail2ban no está instalado"), text: t("Bloquea las IP que fallan muchas veces al iniciar sesión. Instálalo para proteger este servidor."), button: t("Instalar"),
        request: { title: t("Fail2ban no está instalado"), endpoint: "/api/firewall/install", body: { ufw: false, fail2ban: true }, running: t("Instalando Fail2ban… puede tardar unos minutos.") } }
    : data.error ? { title: t("No se pudo consultar Fail2ban"), text: localizeServerError(data.error), button: "", request: null }
    : data.running === false ? { title: t("Fail2ban está detenido"), text: t("Mientras no esté en marcha no bloquea ninguna IP."), button: t("Iniciar"),
        request: { title: t("Fail2ban está detenido"), endpoint: "/api/firewall/fail2ban/start", running: t("Iniciando Fail2ban…"), success: t("Fail2ban está en marcha.") } } : null;
  const unban = (row: BanRow) => actions.ask({
    title: t("Desbloquear"), confirmLabel: t("Desbloquear"), danger: false, message: t("¿Desbloquear {ip} en {jail}?", { ip: row.ip, jail: row.jail }),
    run: async () => { await actions.send("POST", "/api/firewall/fail2ban/unban", { jail: row.jail, ip: row.ip }, t("Error al desbloquear")); actions.notify(t("{ip} desbloqueada", { ip: row.ip })); await state.reload(); },
  });
  const loading = state.loading && !data;
  return <>
    {notice ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{notice.title}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{notice.text}</Text>
      {notice.request && canManage ? <Button size="sm" label={notice.button} style={{ alignSelf: "flex-start" }} onPress={() => onInstall(notice.request as InstallRequest)} /> : null}
    </View></InfoBox> : null}
    <SegmentedControl items={[{ key: "bans", label: t("IPs bloqueadas") }, { key: "jails", label: t("Jaulas") }]} value={view} onChange={setView} />
    {view === "bans" ? <ServerDataTable title={t("IPs bloqueadas")} settingsId="bans" rows={banRows(jails)} loading={loading} rowKey={row => row.key} rowName={row => row.ip} columns={[
      { id: "ip", header: t("Dirección IP"), cell: row => row.ip, sortable: true, sortValue: row => row.ip, width: 170 },
      { id: "jail", header: t("Jaula"), cell: row => row.jail, sortable: true, sortValue: row => row.jail, width: 130 },
    ]} filters={[
      { id: "ip", kind: "search", placeholder: t("Buscar IP…"), match: (row, query) => matches(row.ip, query) },
      { id: "jail", kind: "select", placeholder: t("Jaula"), options: jails.map(jail => ({ value: jail.name, label: jail.name })), match: (row, value) => row.jail === value },
    ]} rowActions={canBan ? [{ id: "unban", label: t("Desbloquear"), icon: icon("lock-open") }] : []} onRowAction={(_, row) => unban(row)}
      bulkActions={canBan ? [{ id: "unban", label: t("Desbloquear"), icon: icon("lock-open"), run: row => bulkRequest(actions.panelId, actions.token, "POST", "/api/firewall/fail2ban/unban", { jail: row.jail, ip: row.ip }) }] : []} onBulkDone={state.reload} />
    : <ServerDataTable title={t("Jaulas")} settingsId="jails" rows={jails} loading={loading} rowKey={jail => jail.name} columns={[
      { id: "name", header: t("Jaula"), cell: jail => jail.name, sortable: true, sortValue: jail => jail.name, width: 140 },
      count("now", t("Bloqueadas ahora"), bannedNow), count("total", t("Total bloqueadas"), jail => jail.totalBanned ?? 0), count("failed", t("Intentos fallidos"), jail => jail.totalFailed ?? 0),
    ]} filters={[{ id: "name", kind: "search", placeholder: t("Buscar jaula…"), match: (jail, query) => matches(jail.name, query) }]}
      rowActions={canBan ? [{ id: "ban", label: t("Bloquear IP"), icon: icon("ban") }] : []} onRowAction={(_, jail) => onBan(jail.name)} />}
  </>;
}

/** Fail2ban rejects any jail that this server does not have, so they are chosen from a list. */
export function BanDrawer({ jail, jails, actions, onClose, onDone }: { jail: string | null; jails: Jail[]; actions: ServerActions; onClose: () => void; onDone: () => unknown }) {
  const [ip, setIp] = useState(""), [picked, setPicked] = useState<{ from: string | null; jail: string }>({ from: null, jail: "" });
  const chosen = (picked.from === jail && picked.jail) || jail || jails[0]?.name || "";
  const save = async () => {
    const address = ip.trim();
    await actions.send("POST", "/api/firewall/fail2ban/ban", { jail: chosen, ip: address }, t("Error al bloquear"));
    onClose(); setIp("");
    actions.notify(t("{ip} bloqueada en {jail}", { ip: address, jail: chosen }));
    await onDone();
  };
  return <FormDrawer visible={jail !== null} onClose={onClose} title={t("Bloquear IP")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Bloquear")} danger disabled={!ip.trim() || !chosen} onSubmit={save} />}>
    <Field label={t("Dirección IP")}><Input value={ip} onChangeText={setIp} placeholder="192.168.1.100" autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Jaula")}><Select value={chosen} onChange={value => setPicked({ from: jail, jail: value })} options={jails.map(item => ({ value: item.name, label: item.name }))} /></Field>
  </FormDrawer>;
}
