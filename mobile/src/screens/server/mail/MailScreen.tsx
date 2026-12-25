// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Mail module: accounts, spam filter, deliveries and global filters. The inbox opens from an account. */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useWorkspaceModuleTab } from "../../main/use-workspace-module-tab";
import { CreateAccountDialog } from "./account-dialogs";
import { AccountsTab, useAccounts, useDefaultAccount } from "./accounts-tab";
import { DeliveryTab } from "./delivery-tab";
import { GlobalFiltersTab, type FilterForm } from "./global-filters-tab";
import { InboxScreen } from "./InboxScreen";
import { tx, useMail, useTokens } from "./mail-parts";
import type { MailAccount, MailFilter } from "./mail-types";
import { ArchiveSettings } from "./settings-archive";
import { DefaultAddressSettings, OutboundSettings, RedirectSettings, RoutingSettings } from "./settings-domains";
import { EncryptionSettings } from "./settings-encryption";
import { SpamTab } from "./spam-tab";

type Tab = "emails" | "spam-filters" | "track-delivery" | "global-filters";

export function MailScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens();
  const [mail, dialogs] = useMail(panelId, token);
  const [tab, setTab] = useWorkspaceModuleTab<Tab>("emails");
  const [visited, setVisited] = useState<Partial<Record<Tab, boolean>>>({ [tab]: true });
  useEffect(() => { setVisited(old => old[tab] ? old : { ...old, [tab]: true }); }, [tab]);
  const accounts = useAccounts(mail);
  const [defaultAddress, setDefaultAddress] = useDefaultAccount(panelId);
  const [counts, setCounts] = useState<Partial<Record<Tab, number>>>({});
  const onSpam = useCallback((count: number) => setCounts(old => ({ ...old, "spam-filters": count })), []);
  const onDelivery = useCallback((count: number) => setCounts(old => ({ ...old, "track-delivery": count })), []);
  const onFilters = useCallback((count: number) => setCounts(old => ({ ...old, "global-filters": count })), []);
  const [creating, setCreating] = useState(false);
  const [filterForm, setFilterForm] = useState<FilterForm>(null);
  const [inbox, setInbox] = useState<MailAccount | null>(null);

  // The chosen account opens by itself, once, when the accounts are first shown.
  const greeted = useRef(false);
  const { ready, accounts: rows } = accounts;
  useEffect(() => {
    if (greeted.current || !ready || defaultAddress === undefined || tab !== "emails") return;
    greeted.current = true;
    const account = rows.find(row => row.address === defaultAddress);
    if (account) setInbox(account);
  }, [ready, rows, defaultAddress, tab]);

  if (inbox) return <InboxScreen key={inbox.id} mail={mail} accounts={rows.some(row => row.id === inbox.id) ? rows : [inbox, ...rows]} account={inbox} onAccount={setInbox} onBack={() => setInbox(null)} dialogs={dialogs} />;
  const icon = (name: TiName) => <Ti name={name} size={20} color={tokens.textSecondary} />;
  const plus = <Ti name="plus" size={16} color="#ffffff" />;
  const tabs = ([["emails", tx("Correos")], ["spam-filters", tx("Antispam")], ["track-delivery", tx("Entrega")], ["global-filters", tx("Filtros")]] as [Tab, string][])
    .map(([key, label]) => ({ key, label, count: key === "emails" ? ready ? rows.length : undefined : counts[key] }));
  const enabled = (row: MailFilter) => row.enabled !== false ? tx("Activo") : tx("Inactivo");
  return <ServerModuleScreen title={tx("Cuentas de Correo")} onBack={onBack} tabs={tabs} activeTab={tab} onTabChange={key => setTab(key as Tab)}
    guardCode={accounts.guardCode} onRetry={() => void accounts.reload()} refreshing={tab === "emails" && accounts.loading && ready} onRefresh={tab === "emails" ? () => void accounts.reload() : undefined}
    action={tab === "emails" ? { label: tx("Nueva cuenta"), icon: plus, showLabel: true, onPress: () => setCreating(true) } : tab === "global-filters" ? { label: tx("Crear un nuevo filtro"), icon: plus, showLabel: true, onPress: () => setFilterForm({}) } : undefined}
    aiBar={tab === "emails" ? { section: tx("Correos"), describe: (row: MailAccount) => [row.id, row.address] } : tab === "global-filters" ? { section: tx("Filtros globales"), describe: (row: MailFilter) => [row.name, enabled(row)] } : { section: tab === "spam-filters" ? tx("Filtros de spam") : tx("Seguimiento de entrega") }}
    settingsPages={[
      { key: "routing", label: tx("Enrutamiento de correo"), icon: icon("route"), content: <RoutingSettings mail={mail} /> },
      { key: "forwards", label: tx("Redirección Global"), icon: icon("arrow-forward"), content: <RedirectSettings mail={mail} /> },
      { key: "encryption", label: tx("Cifrado"), icon: icon("key"), content: <EncryptionSettings mail={mail} /> },
      { key: "archive", label: tx("Archivado"), icon: icon("archive"), content: <ArchiveSettings mail={mail} /> },
      { key: "default", label: tx("Dirección Predeterminada"), icon: icon("mail-question"), content: <DefaultAddressSettings mail={mail} /> },
      { key: "outbound", label: tx("Envío del panel (SMTP)"), icon: icon("send"), content: <OutboundSettings mail={mail} /> },
    ]}>
    <View>
      <ModuleTabPanel active={tab === "emails"}><AccountsTab mail={mail} data={accounts} defaultAddress={defaultAddress} onDefault={setDefaultAddress} onInbox={setInbox} /></ModuleTabPanel>
      {visited["spam-filters"] ? <ModuleTabPanel active={tab === "spam-filters"}><SpamTab mail={mail} onCount={onSpam} /></ModuleTabPanel> : null}
      {visited["track-delivery"] ? <ModuleTabPanel active={tab === "track-delivery"}><DeliveryTab mail={mail} onCount={onDelivery} /></ModuleTabPanel> : null}
      {visited["global-filters"] ? <ModuleTabPanel active={tab === "global-filters"}><GlobalFiltersTab mail={mail} form={filterForm} onForm={setFilterForm} onCount={onFilters} /></ModuleTabPanel> : null}
    </View>
    {creating ? <CreateAccountDialog mail={mail} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); void accounts.reload(); }} /> : null}
    {dialogs}
  </ServerModuleScreen>;
}
