// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Mailbox of one account. On a phone its three panes (folders, messages, reader) take turns, like on the web. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View, type ViewInstance } from "react-native";
import { InfoBox } from "../../../components/server/Form";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { TableRowMenu } from "../../../components/server/TableRowMenu";
import { Button } from "../../../components/ui/Button";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { runBulk } from "../../../lib/bulk-action";
import { loadSessionState } from "../../../lib/session-state";
import { useDataAppActive } from "../../../lib/use-live-module-data";
import { useNativeModuleBack } from "../../main/native-module-context";
import { useNativeModuleVisible } from "../../main/native-module-visibility";
import { ContactsDrawer } from "./account-tools";
import { ComposeDrawer } from "./ComposeDrawer";
import { CredentialDialog, credentialReason, folderAfter, FoldersDrawer, MoveDrawer } from "./inbox-dialogs";
import { formatAddress } from "./mail-html";
import { flattenFolders, folderTree, formatDate, isCredentialError, isDraftsFolder, isImapDown, isSelectable, messagesQuery, PAGE_SIZE } from "./mail-logic";
import { ErrorNote, IconAction, Loading, Muted, tx, useAction, useTokens, type Mail } from "./mail-parts";
import type { ComposeSeed, InboxFilters, MailAccount, MailFolder, MailMessage } from "./mail-types";
import { MessageReader, type MessageAction } from "./MessageReader";

const REFRESH_MS = 30_000;
const NO_FILTERS: InboxFilters = { search: "", email: "", from: null, to: null, sort: "desc" };
export const isUnread = (message: MailMessage) => !message.seen && !message.flags?.includes("\\Seen");
type Place = { folder: string; page: number; filters: InboxFilters };
type Page = { messages: MailMessage[]; total: number };
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function InboxScreen({ mail, accounts, account, onAccount, onBack, dialogs }: { mail: Mail; accounts: MailAccount[]; account: MailAccount; onAccount: (account: MailAccount) => void; onBack: () => void; dialogs: React.ReactNode }) {
  const tokens = useTokens();
  const { api } = mail;
  const base = `/api/mail/${account.id}`;
  const [pane, setPane] = useState<"folders" | "list" | "reader">("list");
  const [folders, setFolders] = useState<MailFolder[] | null>(null);
  const [place, setPlace] = useState<Place>({ folder: "INBOX", page: 1, filters: NO_FILTERS });
  const [page, setPage] = useState<Page | null>(null);
  const [failure, setFailure] = useState<{ message: string; status?: number; code?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reading, setReading] = useState<MailMessage | null>(null);
  const [moving, setMoving] = useState<MailMessage | null>(null);
  const [compose, setCompose] = useState<ComposeSeed | null>(null);
  const [drawer, setDrawer] = useState<"folders" | "contacts" | "current" | "change" | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<{ message: MailMessage; anchor: { x: number; y: number; width: number; height: number } } | null>(null);
  const marking = useAction();
  const alive = useRef(true), sequence = useRef(0), here = useRef(place);
  here.current = place;
  const shown = useRef(false); shown.current = !!page;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const loadFolders = useCallback(async () => {
    const list = await api.get<MailFolder[]>(`${base}/folders`);
    if (alive.current) setFolders(list ?? []);
  }, [api, base]);
  /** Rows stay in view while the next ones arrive; an answer that is no longer wanted is dropped. */
  const loadMessages = useCallback(async (quiet = false) => {
    const turn = ++sequence.current, wanted = here.current;
    if (!quiet) setLoading(true);
    try {
      const data = await api.get<Page>(`${base}/messages${messagesQuery(wanted.folder, wanted.page, wanted.filters)}`);
      if (!alive.current || turn !== sequence.current) return true;
      const total = data.total ?? data.messages?.length ?? 0, last = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (wanted.page > last) { setPlace(old => ({ ...old, page: last })); return true; }
      setPage({ messages: data.messages ?? [], total }); setFailure(null);
      return true;
    } catch (cause) {
      if (alive.current && turn === sequence.current && !(quiet && shown.current && !isCredentialError(cause))) setFailure(cause as { message: string });
      return !isCredentialError(cause);
    } finally { if (alive.current && turn === sequence.current) setLoading(false); }
  }, [api, base]);
  const refresh = useCallback(async (quiet = false) => {
    const [ok] = await Promise.all([loadMessages(quiet), loadFolders().catch((cause: { message: string }) => { if (alive.current && !quiet) setFailure(cause); })]);
    return ok;
  }, [loadMessages, loadFolders]);
  const { search, email, from, to, sort } = place.filters;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; void loadMessages(); return; }
    const timer = setTimeout(() => void loadMessages(), 400);
    return () => clearTimeout(timer);
  }, [loadMessages, place.folder, place.page, search, email, from, to, sort]);

  // Older quarantine folders are joined into one, in steps, as soon as the mailbox opens.
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        await loadFolders();
        for (let step = 0; step < 1000 && current; step++) {
          const result = await api.act<{ folder: string; complete: boolean }>("POST", `${base}/folders/normalize-quarantine`, {});
          if (!current || typeof result?.complete !== "boolean") return;
          if (!result.complete) continue;
          if (here.current.folder !== result.folder && /(^|[./])(quarantine|revisar-ia|cuarentena)$/i.test(here.current.folder)) { setReading(null); setPlace(old => ({ ...old, folder: result.folder, page: 1 })); }
          await loadFolders();
          return;
        }
      } catch (cause) {
        if (current && !isCredentialError(cause) && (cause as { status?: number }).status !== 404) setNotice((cause as Error).message || "Cuarentena");
      }
    })();
    return () => { current = false; };
  }, [api, base, loadFolders]);

  const visible = useNativeModuleVisible(), active = useDataAppActive();
  useEffect(() => {
    if (!visible || !active) return;
    const timer = setInterval(() => void refresh(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [visible, active, refresh]);

  const blocked = isCredentialError(failure);
  const go = (patch: Partial<Place>) => { setReading(null); setPane("list"); setPlace(old => ({ ...old, page: 1, ...patch })); };
  const filter = (patch: Partial<InboxFilters>) => setPlace(old => ({ ...old, page: 1, filters: { ...old.filters, ...patch } }));
  const openFolder = (folder: string) => { if (folder === place.folder) setPane("list"); else { setPage(null); go({ folder }); } };
  const seen = (uid: number) => setPage(old => old && { ...old, messages: old.messages.map(item => item.uid === uid ? { ...item, seen: true, flags: [...new Set([...(item.flags ?? []), "\\Seen"])] } : item) });
  const leave = () => { setReading(null); setPane("list"); void refresh(true); };
  const current = folders?.find(folder => folder.path === place.folder);
  const drafts = isDraftsFolder(current ?? { path: place.folder, name: place.folder });
  const act = (action: MessageAction | "open", message: MailMessage) => {
    const { folder } = place;
    if (action === "open") { setReading(message); setPane("reader"); }
    else if (action === "move") setMoving(message);
    else if (action === "delete") mail.ask({ title: tx("Eliminar mensaje"), message: tx("¿Eliminar este mensaje?"), run: async () => { await api.act("DELETE", `${base}/messages/${message.uid}?folder=${encodeURIComponent(folder)}`); leave(); } });
    else setCompose({ from: account.id, mode: action, uid: message.uid, folder });
  };
  /** Marks every unread message of the folder, page by page, not only the ones in view. */
  const markAll = () => mail.ask({ title: tx("Marcar como leídos"), message: tx("¿Marcar todos como leídos en \"{folder}\"?", { folder: place.folder }), label: tx("Sí, marcar todos"), danger: false, run: async () => {
    const { folder } = place;
    let failed: string | null = null;
    for (let number = 1, pages = 1; number <= pages && alive.current; number++) {
      const data = await api.get<Page>(`${base}/messages${messagesQuery(folder, number, NO_FILTERS)}`);
      pages = Math.ceil((data.total ?? 0) / PAGE_SIZE);
      const result = await runBulk(data.messages.filter(isUnread), async message => { await api.act("POST", `${base}/messages/${message.uid}/flag`, { flag: "\\Seen", set: true, folder }); return { ok: true }; }, () => alive.current);
      if (result?.failed.length) failed = result.error;
    }
    void refresh(true);
    if (failed) throw new Error(failed);
  } });
  /** The mail server may need a moment to accept a password that has just changed. */
  const unlocked = async () => {
    setDrawer(null); setFailure(null);
    for (let attempt = 1; attempt <= 4 && alive.current; attempt++) { if (await refresh()) return; await wait(1500 * attempt); }
  };
  const back = () => { if (pane === "list") onBack(); else { setReading(null); setPane("list"); } };
  useNativeModuleBack(true, back);
  const tree = useMemo(() => folderTree(folders ?? []), [folders]);
  const total = page?.total ?? 0, start = total ? (place.page - 1) * PAGE_SIZE + 1 : 0, pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = !!(search || email || from || to || sort !== "desc");
  const menuActions: [MessageAction | "open", TiName, string][] = [["open", "mail-opened", tx("Abrir")], ...(drafts ? [["draft", "pencil", tx("Editar borrador")] as [MessageAction, TiName, string]] : []), ["reply", "arrow-back-up", tx("Responder")], ["forward", "arrow-forward-up", tx("Reenviar")], ["move", "folder", tx("Mover")], ["delete", "trash", tx("Eliminar")]];
  const icon = (name: TiName) => <Ti name={name} size={17} color={tokens.textSecondary} />;

  return <ServerModuleScreen title={tx("Buzón")} subtitle={account.address} onBack={back}
    action={{ label: tx("Redactar"), icon: <Ti name="plus" size={16} color="#ffffff" />, showLabel: true, onPress: () => setCompose({ from: account.id, mode: "new" }) }}
    headerActions={[
      { label: tx("Administrar carpetas"), icon: icon("folder-cog"), onPress: () => setDrawer("folders"), disabled: !folders || blocked },
      { label: tx("Contactos"), icon: icon("address-book"), onPress: () => setDrawer("contacts") },
      { label: tx("Actualizar"), icon: icon("refresh"), onPress: () => void refresh(), disabled: loading },
      { label: tx("Marcar todos como leídos"), icon: icon("checks"), onPress: markAll, disabled: !total || marking.busy || blocked },
    ]}>
    <View style={{ gap: 12 }}>
      <Select value={String(account.id)} accessibilityLabel={tx("Cuenta")} options={accounts.map(item => ({ value: String(item.id), label: item.address }))} onChange={id => { const next = accounts.find(item => String(item.id) === id); if (next) onAccount(next); }} />
      {notice ? <InfoBox tone="warn">{notice}</InfoBox> : null}
      {blocked ? <View style={moduleSection(tokens, 10)}>
        <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{tx("No se pueden cargar mensajes")}</Text>
        <Muted>{credentialReason(failure?.code)}</Muted>
        {failure?.message ? <Muted>{failure.message}</Muted> : null}
        <Button size="sm" icon={<Ti name="login" size={15} color="#ffffff" />} label={tx("Usar contraseña actual")} onPress={() => setDrawer("current")} />
        <Button size="sm" variant="secondary" icon={icon("key")} label={tx("Cambiar contraseña")} onPress={() => setDrawer("change")} />
      </View> : pane === "folders" ? <View style={{ gap: 4 }}>
        {!folders ? <Loading /> : !tree.length ? <Muted>{tx("Sin carpetas disponibles")}</Muted> : flattenFolders(tree, collapsed).map(node => {
          const on = node.path === place.folder, usable = isSelectable(node.folder);
          return <View key={node.path} style={{ flexDirection: "row", alignItems: "center", paddingLeft: node.depth * 14, borderRadius: 8, backgroundColor: on ? tokens.brandDim : "transparent" }}>
            <Pressable accessibilityRole="button" accessibilityLabel={node.label} accessibilityState={{ selected: on, disabled: !usable }} disabled={!usable} onPress={() => openFolder(node.path)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 42, paddingHorizontal: 10, opacity: usable ? 1 : 0.6 }}>
              <Ti name={/^inbox$/i.test(node.path) ? "inbox" : "folder"} size={17} color={on ? tokens.brand : tokens.textMuted} />
              <Text numberOfLines={1} style={{ flex: 1, color: on ? tokens.brand : tokens.textPrimary, fontSize: 13 }}>{node.label}</Text>
              {node.folder?.unseen ? <Text style={{ color: tokens.brand, fontSize: 11, fontWeight: "700" }}>{node.folder.unseen}</Text> : null}
            </Pressable>
            {node.children.length ? <Pressable accessibilityRole="button" accessibilityLabel={`${tx("Mostrar u ocultar subcarpetas")} ${node.label}`} accessibilityState={{ expanded: !collapsed.has(node.path) }} hitSlop={6} style={{ width: 40, height: 42, alignItems: "center", justifyContent: "center" }}
              onPress={() => setCollapsed(old => { const next = new Set(old); if (!next.delete(node.path)) next.add(node.path); return next; })}><Ti name={collapsed.has(node.path) ? "chevron-right" : "chevron-down"} size={16} color={tokens.textMuted} /></Pressable> : null}
          </View>;
        })}
      </View> : pane === "reader" && reading ? <MessageReader key={`${place.folder}:${reading.uid}`} mail={mail} account={account} folder={place.folder} message={reading} isDraft={drafts} onAction={action => act(action, reading)} onOpened={() => seen(reading.uid)} />
        : <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Button size="sm" variant="secondary" icon={icon("folders")} label={current?.name ?? place.folder} onPress={() => setPane("folders")} style={{ flexShrink: 1 }} />
            <Muted>{page ? String(total) : ""}</Muted>
            <View style={{ flex: 1 }} />
            <IconAction icon="adjustments" label={tx("Filtros")} active={filtersOpen || filtered} onPress={() => setFiltersOpen(!filtersOpen)} />
          </View>
          <Input value={search} onChangeText={value => filter({ search: value })} draft={false} accessibilityLabel={tx("Buscar mensajes...")} placeholder={tx("Buscar mensajes...")} autoCapitalize="none" returnKeyType="search" />
          {filtersOpen ? <View style={moduleSection(tokens, 10)}>
            <Input value={email} onChangeText={value => filter({ email: value })} draft={false} accessibilityLabel={tx("Filtrar por correo")} placeholder={tx("Filtrar por correo")} autoCapitalize="none" keyboardType="email-address" />
            <Muted>{tx("Rango de fechas")}</Muted>
            <DateTimeField withTime={false} clearable label={tx("Desde")} value={from} onChange={value => filter({ from: value })} />
            <DateTimeField withTime={false} clearable label={tx("Hasta")} value={to} onChange={value => filter({ to: value })} />
            <Select value={sort} accessibilityLabel={tx("Más recientes")} options={[{ value: "desc", label: tx("Más recientes") }, { value: "asc", label: tx("Más antiguos") }]} onChange={value => filter({ sort: value as "asc" | "desc" })} />
            <Button size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} label={tx("Limpiar filtros")} disabled={!filtered} onPress={() => filter(NO_FILTERS)} />
          </View> : null}
          <ErrorNote error={failure ? isImapDown(failure) ? tx("No se pudo conectar al servidor IMAP para cargar mensajes.") : failure.message || tx("Error al cargar mensajes") : null} onRetry={() => void refresh()} />
          {!page ? failure ? null : <Loading /> : !page.messages.length ? <Muted>{tx("Sin mensajes")}</Muted> : <View style={{ opacity: loading ? 0.6 : 1 }}>
            {page.messages.map(message => <MessageRow key={message.uid} message={message} onOpen={() => act("open", message)} onMenu={anchor => setMenu({ message, anchor })} />)}
          </View>}
          {total ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Muted>{`${start}–${Math.min(total, start + PAGE_SIZE - 1)} ${tx("de")} ${total}`}</Muted>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <IconAction icon="chevron-left" label={tx("Anterior")} disabled={place.page <= 1} onPress={() => go({ page: place.page - 1 })} />
              <IconAction icon="chevron-right" label={tx("Siguiente")} disabled={place.page >= pages} onPress={() => go({ page: place.page + 1 })} />
            </View>
          </View> : null}
        </>}
    </View>
    {menu ? <TableRowMenu anchor={menu.anchor} heading={menu.message.subject || tx("Sin asunto")} tokens={tokens} language={loadSessionState().language} actions={menuActions.map(([id, name, label]) => ({ id, label, danger: id === "delete", icon: <Ti name={name} size={16} color={id === "delete" ? tokens.danger : tokens.textSecondary} /> }))}
      onSelect={id => { const { message } = menu; setMenu(null); act(id as MessageAction, message); }} onClose={() => setMenu(null)} /> : null}
    {drawer === "folders" && folders ? <FoldersDrawer mail={mail} account={account} folders={folders} onClose={() => setDrawer(null)} onChanged={(old, next) => { const folder = folderAfter(place.folder, old, next); if (folder !== place.folder) go({ folder }); void loadFolders().catch(() => undefined); }} /> : null}
    {drawer === "contacts" ? <ContactsDrawer mail={mail} account={account} onClose={() => setDrawer(null)} /> : null}
    {drawer === "current" || drawer === "change" ? <CredentialDialog mail={mail} account={account} kind={drawer} onClose={() => setDrawer(null)} onReady={() => void unlocked()} /> : null}
    {moving && folders ? <MoveDrawer mail={mail} account={account} folder={place.folder} message={moving} folders={folders} onClose={() => setMoving(null)} onMoved={() => { setMoving(null); leave(); }} /> : null}
    {compose ? <ComposeDrawer mail={mail} accounts={accounts} seed={compose} onClose={() => setCompose(null)} onSaved={() => void refresh(true)} /> : null}
    {dialogs}
  </ServerModuleScreen>;
}

function MessageRow({ message, onOpen, onMenu }: { message: MailMessage; onOpen: () => void; onMenu: (anchor: { x: number; y: number; width: number; height: number }) => void }) {
  const tokens = useTokens();
  const button = useRef<ViewInstance>(null);
  const unread = isUnread(message), weight = unread ? "700" as const : "400" as const;
  return <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: tokens.border }}>
    <Pressable accessibilityRole="button" accessibilityLabel={message.subject || tx("Sin asunto")} onPress={onOpen} style={{ flex: 1, minWidth: 0, paddingVertical: 10, gap: 3 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        {unread ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tokens.brand }} /> : null}
        <Text numberOfLines={1} style={{ flex: 1, color: unread ? tokens.textPrimary : tokens.textSecondary, fontSize: 13, fontWeight: weight }}>{formatAddress(message.from) || tx("Sin remitente")}</Text>
        {message.flags?.includes("\\Flagged") ? <Ti name="star" size={13} color={tokens.warning} /> : null}
        {message.hasAttachments ? <Ti name="paperclip" size={13} color={tokens.textMuted} /> : null}
        <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{formatDate(message.date)}</Text>
      </View>
      <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: weight }}>{message.subject || `(${tx("Sin asunto")})`}</Text>
      {message.preview ? <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{message.preview}</Text> : null}
    </Pressable>
    <Pressable ref={button} collapsable={false} accessibilityRole="button" accessibilityLabel={`${tx("Acciones")}: ${message.subject || tx("Sin asunto")}`} hitSlop={4} style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}
      onPress={() => button.current?.measureInWindow((x, y, width, height) => onMenu({ x, y, width, height }))}><Ti name="dots-vertical" size={18} color={tokens.textMuted} /></Pressable>
  </View>;
}
