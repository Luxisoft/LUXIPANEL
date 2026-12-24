// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Correos tab: the accounts with their usage, everything a row can do and the actions on the marked ones. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { bulkDelete } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerRowAction } from "../../../components/server/server-table-logic";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { useServerResource } from "../../../hooks/useServerApi";
import { useLiveModuleData } from "../../../lib/use-live-module-data";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { BulkValueDialog, CloneDialog, EditAccountDialog, ForwardsDialog, PasswordDialog, SudoDialog } from "./account-dialogs";
import { AutoresponderDrawer, CalendarsDrawer, ContactsDrawer, DiskUsageDrawer, FiltersDrawer, SignaturesDrawer } from "./account-tools";
import { loadAccounts, MailError, type AccountsData } from "./mail-api";
import { accountUsage, formatPercent, storageSummary } from "./mail-logic";
import { ErrorNote, Muted, tx, UsageBar, useTokens, type Mail } from "./mail-parts";
import type { MailAccount } from "./mail-types";

export function useAccounts(mail: Mail) {
  const { api } = mail;
  const list = useServerResource<AccountsData>(async () => {
    try { return { ok: true, status: 200, data: { data: await loadAccounts(api, false) } }; }
    catch (cause) { const { message, status, code } = cause as MailError; return { ok: false, status, code, error: message }; }
  }, [api]);
  const [usage, setUsage] = useState<AccountsData | null>(null);
  const alive = useRef(true), busy = useRef(false), wanted = useRef("");
  useEffect(() => { alive.current = true; setUsage(null); return () => { alive.current = false; }; }, [api]);
  const readUsage = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      for (let seen: string | null = null; alive.current && seen !== wanted.current;) {
        seen = wanted.current;
        const data = await loadAccounts(api, true);
        if (alive.current) setUsage(data);
      }
    } catch { /* The list stays useful without its sizes; the next refresh asks again. */ } finally { busy.current = false; }
  }, [api]);
  useEffect(() => {
    if (!list.data) return;
    wanted.current = list.data.accounts.map(account => `${account.id}:${account.quotaMb}`).join();
    void readUsage();
  }, [list.data, readUsage]);
  useLiveModuleData(api.panelId, ["mail/accounts"], list.reload);
  const accounts = useMemo(() => {
    const used = new Map(usage?.accounts.map(account => [account.id, account.usedMb]));
    return (list.data?.accounts ?? []).map(account => ({ ...account, usedMb: used.get(account.id) ?? null }));
  }, [list.data, usage]);
  return { ...list, accounts, ready: !!list.data, usage, readUsage };
}
export type Accounts = ReturnType<typeof useAccounts>;

/** The account the person opens by default lives on this device, one per server. */
export function useDefaultAccount(panelId: string) {
  const key = `luxipanel-mail-default-account:${panelId}`;
  const [address, setAddress] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key).then(value => { if (alive) setAddress(value); }, () => { if (alive) setAddress(null); });
    return () => { alive = false; };
  }, [key]);
  const save = useCallback((value: string | null) => {
    setAddress(value);
    void (value ? AsyncStorage.setItem(key, value) : AsyncStorage.removeItem(key)).catch(() => undefined);
  }, [key]);
  return [address, save] as const;
}

type Tool = "edit" | "password" | "signatures" | "contacts" | "calendars" | "autoresponder" | "filters" | "forwards" | "diskusage" | "clone";
const ACTIONS: [id: string, label: () => string, icon: TiName][] = [
  ["edit", () => tx("Editar cuenta"), "edit"], ["depurarIa", () => tx("Depurar con IA"), "sparkles"], ["password", () => tx("Cambiar contraseña"), "key"], ["toggle", () => tx("Activar / Desactivar"), "toggle-right"],
  ["inbox", () => tx("Entrar al correo"), "mail-opened"], ["signatures", () => tx("Gestionar firmas"), "signature"], ["default", () => tx("Usar como predeterminado"), "star"], ["contacts", () => tx("Gestionar contactos"), "address-book"],
  ["calendars", () => tx("Gestionar calendarios"), "calendar-event"], ["autoresponder", () => tx("Gestionar autoresponder"), "message-reply"], ["filters", () => tx("Gestionar filtros"), "filter"], ["forwards", () => tx("Gestionar reenvíos"), "arrow-forward"],
  ["diskusage", () => tx("Gestionar disk usage"), "database-search"], ["clone", () => tx("Clonar correo"), "copy"], ["delete", () => tx("Eliminar cuenta"), "trash"],
];

export function AccountsTab({ mail, data, defaultAddress, onDefault, onInbox }: { mail: Mail; data: Accounts; defaultAddress: string | null | undefined; onDefault: (address: string | null) => void; onInbox: (account: MailAccount) => void }) {
  const tokens = useTokens();
  const context = useContext(NativeModuleContext);
  const { accounts, usage, reload } = data;
  const [open, setOpen] = useState<{ tool: Tool; account: MailAccount } | null>(null);
  const [bulk, setBulk] = useState<{ kind: "forward" | "quota"; rows: MailAccount[] } | null>(null);
  const [sudo, setSudo] = useState<"unasked" | "open" | "asked">("unasked");
  useEffect(() => { if (usage?.sudoRequired && sudo === "unasked") setSudo("open"); }, [usage, sudo]);
  const close = () => setOpen(null), refresh = () => void reload();
  const saved = () => { close(); refresh(); };
  const remove = async (account: MailAccount) => {
    await mail.api.send("DELETE", `/api/accounts/${account.id}`);
    if (account.address === defaultAddress) onDefault(null);
  };
  const act = (id: string, account: MailAccount) => {
    const { address } = account;
    if (id === "inbox") onInbox(account);
    else if (id === "default") { onDefault(address); mail.toast(tx("{address} ahora es el correo predeterminado", { address })); }
    else if (id === "toggle") void mail.api.act("PUT", `/api/accounts/${account.id}`, { enabled: !account.enabled }).then(() => { mail.toast(account.enabled ? tx("Cuenta desactivada") : tx("Cuenta activada")); refresh(); }, (cause: Error) => mail.toast(cause.message, true));
    else if (id === "delete") mail.ask({ title: tx("Eliminar cuenta"), message: tx("¿Eliminar la cuenta {address}? Esta acción no se puede deshacer.", { address }), run: async () => { await remove(account); mail.toast(tx("Cuenta eliminada")); refresh(); } });
    else if (id === "depurarIa") {
      context?.openModule?.("assistant");
      void askAssistant(mail.api.panelId, mail.api.token, tx("Depura INBOX de {account} (accountId: {id}). Recorre todos los mensajes por páginas. Lee los dudosos y revisa SPF, DKIM, DMARC, Return-Path y adjuntos. Clasifica spam, phishing y malware sin tocar correo legítimo, contactos conocidos, respuestas ni facturas. Mueve lo sospechoso a Cuarentena; no borres nada. Resume cuántos moviste y por qué.", { account: address, id: account.id }), "prefill").catch((cause: Error) => mail.toast(cause.message, true));
    } else setOpen({ tool: id as Tool, account });
  };
  const rowActions: ServerRowAction<MailAccount>[] = ACTIONS.filter(([id]) => id !== "depurarIa" || (context?.canAsk && context.openModule)).map(([id, label, icon]) => ({
    id, label: label(), icon: <Ti name={icon} size={16} color={id === "delete" ? tokens.danger : tokens.textSecondary} />, danger: id === "delete",
  }));
  const totals = storageSummary(usage?.summary ?? null, usage?.diskTotalMb ?? null);
  const domains = [...new Set(accounts.map(account => account.domain))].sort();
  const props = open ? { mail, account: open.account, onClose: close } : null;
  return <View style={{ gap: 12 }}>
    <ErrorNote error={data.guardCode ? null : data.error} onRetry={refresh} />
    <View style={moduleSection(tokens, 6)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{tx("Uso total de almacenamiento")}</Text>
      {totals ? <UsageBar limited={totals.percent !== null} percent={totals.percent ?? 0} label={`${totals.used} / ${totals.limit ?? tx("Sin límite global")}${totals.percent === null ? "" : ` · ${formatPercent(totals.percent)}`}`} /> : <Muted>—</Muted>}
    </View>
    <ServerDataTable title={tx("Cuentas de correo")} settingsId="accounts" settingsIcon={<Ti name="mail" size={16} color={tokens.textSecondary} />} rows={accounts} loading={data.loading} rowKey={account => String(account.id)} rowName={account => account.address}
      columns={[
        { id: "address", header: tx("Dirección"), cell: account => account.address === defaultAddress ? `★ ${account.address}` : account.address, sortable: true, sortValue: account => account.address, width: 200, hideable: false },
        { id: "domain", header: tx("Dominio"), cell: account => account.domain, sortable: true, sortValue: account => account.domain, width: 140 },
        { id: "uso", header: tx("Quota / Uso"), cell: account => <UsageBar {...accountUsage(account)} />, sortable: true, sortValue: account => accountUsage(account).percent, width: 190 },
        { id: "reenvios", header: tx("Reenvíos"), cell: account => account.forwards?.map(row => row.destination).join(", ") || "—", width: 170 },
        { id: "estado", header: tx("Estado"), cell: account => <StatusBadge label={account.enabled ? tx("Activo") : tx("Desactivado")} tone={account.enabled ? "success" : "neutral"} />, sortable: true, sortValue: account => Number(account.enabled), width: 110 },
      ]}
      filters={[
        { id: "search", kind: "search", placeholder: tx("Buscar dirección o dominio…"), match: (account, text) => `${account.address} ${account.domain}`.toLowerCase().includes(text) },
        { id: "domain", kind: "select", placeholder: tx("Dominio"), options: domains.map(domain => ({ value: domain, label: domain })), match: (account, domain) => account.domain === domain },
        { id: "estado", kind: "select", placeholder: tx("Estado"), options: [{ value: "on", label: tx("Activo") }, { value: "off", label: tx("Desactivado") }], match: (account, value) => account.enabled === (value === "on") },
      ]}
      rowActions={rowActions} onRowAction={act} onRowPress={onInbox}
      bulkActions={[
        { id: "bulkForward", label: tx("Añadir reenvío"), icon: <Ti name="arrow-forward" size={16} color={tokens.textSecondary} />, open: rows => setBulk({ kind: "forward", rows }), run: async () => ({ ok: true }) },
        { id: "bulkQuota", label: tx("Cambiar quota"), icon: <Ti name="database-edit" size={16} color={tokens.textSecondary} />, open: rows => setBulk({ kind: "quota", rows }), run: async () => ({ ok: true }) },
        { ...bulkDelete<MailAccount>(async account => { await remove(account); return { ok: true }; }), id: "bulkDelete", label: tx("Eliminar cuentas") },
      ]} onBulkDone={reload} />
    {props && open?.tool === "edit" ? <EditAccountDialog {...props} onSaved={saved} /> : null}
    {props && open?.tool === "password" ? <PasswordDialog {...props} onSaved={saved} /> : null}
    {props && open?.tool === "forwards" ? <ForwardsDialog {...props} onSaved={refresh} /> : null}
    {props && open?.tool === "clone" ? <CloneDialog {...props} accounts={accounts} onSaved={refresh} /> : null}
    {props && open?.tool === "signatures" ? <SignaturesDrawer {...props} /> : null}
    {props && open?.tool === "contacts" ? <ContactsDrawer {...props} /> : null}
    {props && open?.tool === "calendars" ? <CalendarsDrawer {...props} /> : null}
    {props && open?.tool === "autoresponder" ? <AutoresponderDrawer {...props} /> : null}
    {props && open?.tool === "filters" ? <FiltersDrawer {...props} /> : null}
    {props && open?.tool === "diskusage" ? <DiskUsageDrawer {...props} accounts={accounts} onChanged={() => void data.readUsage()} /> : null}
    {bulk ? <BulkValueDialog mail={mail} kind={bulk.kind} accounts={bulk.rows} onClose={() => setBulk(null)} onSaved={refresh} /> : null}
    {sudo === "open" ? <SudoDialog mail={mail} onClose={() => setSudo("asked")} onSaved={() => { setSudo("asked"); void data.readUsage(); }} /> : null}
  </View>;
}
