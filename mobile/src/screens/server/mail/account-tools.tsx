// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** What belongs to one account: signatures, contacts, calendars, filters, automatic reply and disk usage. */
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { bulkDelete } from "../../../components/server/bulk-presets";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { DomainSelect, useMailDomains } from "./account-dialogs";
import { FilterDialog } from "./filter-form";
import { htmlToText } from "./mail-html";
import { MailHtml } from "./MailHtml";
import { dayOf, EMAIL_RE, enc } from "./mail-logic";
import { ErrorNote, Heading, Loading, Muted, tx, useAction, useMailData, useTokens, ViewDrawer, type Mail } from "./mail-parts";
import type { Autoresponder, Calendar, Contact, MailAccount, MailFilter, Signature } from "./mail-types";

type Props = { mail: Mail; account: MailAccount; onClose: () => void };
type Entry = { id: string | number };
type FormProps<T> = { row?: T; onClose: () => void; onSave: (payload: unknown) => Promise<void> };
type Records<T> = {
  path: string; title: string; heading: string; addLabel: string; search?: string; matches: (row: T, text: string) => boolean;
  columns: ServerColumn<T>[]; name: (row: T) => string; deleteTitle: string; deleteMessage: string; saved: [created: string, updated: string, deleted: string];
};

/** List with search, new, edit, delete and delete of the marked rows. */
function RecordsDrawer<T extends Entry>({ mail, account, onClose, kind, Form }: Props & { kind: Records<T>; Form: React.ComponentType<FormProps<T>> }) {
  const tokens = useTokens();
  const { data, loading, error, reload } = useMailData<T[]>(mail, kind.path);
  const [form, setForm] = useState<{ row?: T } | null>(null);
  const remove = (row: T) => mail.api.send("DELETE", `${kind.path}/${enc(String(row.id))}`);
  return <>
    <ViewDrawer title={kind.title} onClose={onClose}>
      <Muted>{tx("Cuenta actual: {address}", { address: account.address })}</Muted>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Heading title={kind.heading} /><Button size="sm" label={kind.addLabel} icon={<Ti name="plus" size={14} color="#ffffff" />} onPress={() => setForm({})} /></View>
      <ErrorNote error={error} onRetry={() => void reload()} />
      <ServerDataTable title={kind.heading} rows={data ?? []} loading={loading} rowKey={row => String(row.id)} rowName={kind.name} columns={kind.columns} onRowPress={row => setForm({ row })}
        filters={kind.search ? [{ id: "search", kind: "search", placeholder: kind.search, match: kind.matches }] : undefined}
        rowActions={[{ id: "edit", label: tx("Editar"), icon: <Ti name="edit" size={16} color={tokens.textSecondary} /> }, { id: "delete", label: tx("Eliminar"), icon: <Ti name="trash" size={16} color={tokens.danger} />, danger: true }]}
        onRowAction={(id, row) => {
          if (id === "edit") setForm({ row });
          else mail.ask({ title: kind.deleteTitle, message: kind.deleteMessage.replace("{label}", () => kind.name(row)), run: async () => { await remove(row); mail.toast(kind.saved[2]); void reload(); } });
        }}
        bulkActions={[bulkDelete<T>(async row => { await remove(row); return { ok: true }; })]} onBulkDone={reload} />
    </ViewDrawer>
    {form ? <Form row={form.row} onClose={() => setForm(null)} onSave={async payload => {
      await mail.api.send(form.row ? "PUT" : "POST", form.row ? `${kind.path}/${enc(String(form.row.id))}` : kind.path, payload);
      mail.toast(kind.saved[form.row ? 1 : 0]); setForm(null); void reload();
    }} /> : null}
  </>;
}
const status = (enabled: boolean) => <StatusBadge label={enabled ? tx("Activo") : tx("Inactivo")} tone={enabled ? "success" : "neutral"} />;

// ── Signatures ───────────────────────────────────────────────────────────────
export function SignaturesDrawer(props: Props) {
  const Form = React.useMemo(() => function SignatureForm({ row, onClose, onSave }: FormProps<Signature>) {
    const [form, setForm] = useState({ senderName: row?.senderName ?? "", senderEmail: row ? row.senderEmail ?? "" : props.account.address, linkToSender: row?.linkToSender === true, html: row?.html ?? "" });
    const submit = async () => {
      const senderEmail = form.senderEmail.trim().toLowerCase();
      if (senderEmail && !EMAIL_RE.test(senderEmail)) throw new Error(tx("Ingresa un correo válido."));
      await onSave({ senderName: form.senderName.trim(), linkToSender: form.linkToSender, html: form.html, ...(senderEmail ? { senderEmail } : {}) });
    };
    return <FormDrawer visible title={row ? tx("Editar firma") : tx("Añadir firma")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar")} onSubmit={submit} />}>
      <Field label={tx("Nombre del remitente")}><Input value={form.senderName} onChangeText={senderName => setForm(old => ({ ...old, senderName }))} accessibilityLabel={tx("Nombre del remitente")} /></Field>
      <Field label={tx("Correo del remitente")}><Input value={form.senderEmail} onChangeText={senderEmail => setForm(old => ({ ...old, senderEmail }))} accessibilityLabel={tx("Correo del remitente")} autoCapitalize="none" keyboardType="email-address" /></Field>
      <Field label={tx("Contenido (HTML)")}><Input value={form.html} onChangeText={html => setForm(old => ({ ...old, html }))} accessibilityLabel={tx("Contenido (HTML)")} placeholder="<p>Saludos,<br>El equipo</p>" multiline style={{ minHeight: 160, textAlignVertical: "top" }} autoCapitalize="none" /></Field>
      <Checkbox value={form.linkToSender} onChange={linkToSender => setForm(old => ({ ...old, linkToSender }))} label={tx("Enlazar al remitente")} />
      {form.html.trim() ? <Field label={tx("Vista previa")}><MailHtml html={form.html} /></Field> : null}
    </FormDrawer>;
  }, [props.account.address]);
  const sender = (row: Signature) => [row.senderName, row.senderEmail && `<${row.senderEmail}>`].filter(Boolean).join(" ") || "—";
  return <RecordsDrawer<Signature> {...props} Form={Form} kind={{
    path: `/api/accounts/${props.account.id}/signatures`, title: tx("Firmas"), heading: tx("Firmas"), addLabel: tx("Añadir firma"), search: tx("Filtrar y buscar…"),
    matches: (row, text) => `${row.senderName} ${row.senderEmail ?? ""}`.toLowerCase().includes(text), name: row => row.senderName || row.senderEmail || "—",
    columns: [{ id: "sender", header: tx("Remitente"), cell: sender, sortable: true, sortValue: sender, width: 180 }, { id: "preview", header: tx("Firma"), cell: row => htmlToText(row.html).replace(/\s+/g, " ").slice(0, 120) || "—", width: 200 }],
    deleteTitle: tx("Eliminar firma"), deleteMessage: tx("¿Eliminar la firma \"{label}\"?"), saved: [tx("Firma creada"), tx("Firma actualizada"), tx("Firma eliminada")],
  }} />;
}

// ── Contacts ─────────────────────────────────────────────────────────────────
function ContactForm({ row, onClose, onSave }: FormProps<Contact>) {
  const [email, setEmail] = useState(row?.email ?? "");
  const [name, setName] = useState(row?.displayName ?? "");
  const submit = async () => {
    const address = email.trim().toLowerCase();
    if (!address) throw new Error(tx("Debes indicar el correo del contacto."));
    if (!EMAIL_RE.test(address)) throw new Error(tx("Ingresa un correo válido."));
    await onSave({ email: address, displayName: name.trim() || null });
  };
  return <FormDrawer visible title={row ? tx("Editar contacto") : tx("Contactos")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar")} onSubmit={submit} />}>
    <Field label="Email"><Input value={email} onChangeText={setEmail} accessibilityLabel="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder={tx("correo@ejemplo.com")} /></Field>
    <Field label={tx("Nombre (opcional)")}><Input value={name} onChangeText={setName} accessibilityLabel={tx("Nombre (opcional)")} /></Field>
  </FormDrawer>;
}
export const ContactsDrawer = (props: Props) => <RecordsDrawer<Contact> {...props} Form={ContactForm} kind={{
  path: `/api/accounts/${props.account.id}/contacts`, title: tx("Contactos"), heading: tx("Contactos guardados"), addLabel: tx("Nuevo"), search: tx("Buscar email…"),
  matches: (row, text) => `${row.email} ${row.displayName ?? ""}`.toLowerCase().includes(text), name: row => row.email,
  columns: [{ id: "email", header: "Email", cell: row => row.email, sortable: true, sortValue: row => row.email, width: 190 }, { id: "name", header: tx("Nombre"), cell: row => row.displayName || "—", sortable: true, sortValue: row => row.displayName ?? "", width: 150 }],
  deleteTitle: tx("Eliminar contacto"), deleteMessage: tx("¿Eliminar contacto \"{label}\"?"), saved: [tx("Contacto creado"), tx("Contacto actualizado"), tx("Contacto eliminado")],
}} />;

// ── Calendars ────────────────────────────────────────────────────────────────
const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
function CalendarForm({ row, onClose, onSave }: FormProps<Calendar>) {
  const tokens = useTokens();
  const [form, setForm] = useState({ name: row?.name ?? "", description: row?.description ?? "", color: row?.color ?? COLORS[0], timezone: row?.timezone ?? "UTC", enabled: row?.enabled !== false });
  const patch = (next: Partial<typeof form>) => setForm(old => ({ ...old, ...next }));
  const submit = async () => {
    if (!form.name.trim()) throw new Error(tx("Debes indicar nombre de calendario."));
    await onSave({ name: form.name.trim(), description: form.description.trim() || null, color: form.color.trim() || COLORS[0], timezone: form.timezone.trim() || "UTC", enabled: form.enabled });
  };
  return <FormDrawer visible title={row ? tx("Editar calendario") : tx("Calendarios")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar")} onSubmit={submit} />}>
    <Field label={tx("Nombre")}><Input value={form.name} onChangeText={name => patch({ name })} accessibilityLabel={tx("Nombre")} /></Field>
    <Field label={tx("Descripción")}><Input value={form.description} onChangeText={description => patch({ description })} accessibilityLabel={tx("Descripción")} multiline style={{ minHeight: 70, textAlignVertical: "top" }} /></Field>
    <Field label={tx("Color")}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{COLORS.map(color => <Pressable key={color} accessibilityRole="radio" accessibilityLabel={color} accessibilityState={{ checked: color === form.color }} onPress={() => patch({ color })} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color, borderWidth: 3, borderColor: color === form.color ? tokens.textPrimary : "transparent" }} />)}</View>
      <Input value={form.color} onChangeText={color => patch({ color })} accessibilityLabel={tx("Color")} autoCapitalize="none" autoCorrect={false} />
    </Field>
    <Field label={tx("Zona horaria")}><Input value={form.timezone} onChangeText={timezone => patch({ timezone })} accessibilityLabel={tx("Zona horaria")} autoCapitalize="none" autoCorrect={false} placeholder="UTC" /></Field>
    <Checkbox value={form.enabled} onChange={enabled => patch({ enabled })} label={tx("Habilitado")} />
  </FormDrawer>;
}
export const CalendarsDrawer = (props: Props) => <RecordsDrawer<Calendar> {...props} Form={CalendarForm} kind={{
  path: `/api/accounts/${props.account.id}/calendars`, title: tx("Calendarios"), heading: tx("Calendarios guardados"), addLabel: tx("Nuevo"), search: tx("Buscar calendario…"),
  matches: (row, text) => row.name.toLowerCase().includes(text), name: row => row.name,
  columns: [
    { id: "name", header: tx("Nombre"), sortable: true, sortValue: row => row.name, width: 160, cell: row => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: row.color }} /><Text numberOfLines={1} style={{ fontSize: 11, flexShrink: 1 }}>{row.name}</Text></View> },
    { id: "timezone", header: tx("Zona horaria"), cell: row => row.timezone, sortable: true, sortValue: row => row.timezone, width: 140 },
    { id: "estado", header: tx("Estado"), cell: row => status(row.enabled), sortable: true, sortValue: row => Number(row.enabled), width: 100 },
  ],
  deleteTitle: tx("Eliminar calendario"), deleteMessage: tx("¿Eliminar calendario \"{label}\"?"), saved: [tx("Calendario creado"), tx("Calendario actualizado"), tx("Calendario eliminado")],
}} />;

// ── Filters ──────────────────────────────────────────────────────────────────
const AccountFilterForm = ({ row, onClose, onSave }: FormProps<MailFilter>) => <FilterDialog title={row ? tx("Editar filtro") : tx("Filtros de Correo")} filter={row} onClose={onClose} onSave={onSave} />;
export const FiltersDrawer = (props: Props) => <RecordsDrawer<MailFilter> {...props} Form={AccountFilterForm} kind={{
  path: `/api/accounts/${props.account.id}/filters`, title: tx("Filtros de Correo"), heading: tx("Filtros guardados"), addLabel: tx("Nuevo"), search: tx("Buscar filtro…"),
  matches: (row, text) => row.name.toLowerCase().includes(text), name: row => row.name,
  columns: [{ id: "name", header: tx("Nombre"), cell: row => row.name, sortable: true, sortValue: row => row.name, width: 190 }, { id: "estado", header: tx("Estado"), cell: row => status(row.enabled !== false), sortable: true, sortValue: row => Number(row.enabled !== false), width: 100 }],
  deleteTitle: tx("Eliminar filtro"), deleteMessage: tx("¿Eliminar el filtro \"{name}\"?").replace("{name}", "{label}"), saved: [tx("Filtro creado"), tx("Filtro actualizado"), tx("Filtro eliminado")],
}} />;

// ── Automatic reply ──────────────────────────────────────────────────────────
type ReplyForm = { enabled: boolean; charset: string; interval: string; localPart: string; domain: string; from: string; subject: string; body: string; isHtml: boolean; startAt: Date | null; stopAt: Date | null };
export function replyForm(account: MailAccount, saved: Autoresponder | null): ReplyForm {
  const date = (value?: string | null) => { const parsed = value ? new Date(value) : null; return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null; };
  return {
    enabled: saved?.enabled ?? true, charset: saved?.charset ?? "utf-8", interval: String(saved?.intervalHours ?? 24), localPart: saved?.localPart ?? account.address.split("@")[0], domain: saved?.domain ?? account.domain,
    from: saved ? saved.fromName ?? "" : account.address, subject: saved?.subject ?? "Autoresponder", body: saved?.body ?? "", isHtml: saved?.isHtml === true, startAt: date(saved?.startAt), stopAt: date(saved?.stopAt),
  };
}
export const replyPayload = (form: ReplyForm) => ({
  enabled: form.enabled, charset: form.charset, intervalHours: Math.min(8760, Math.max(0, Math.floor(Number(form.interval) || 0))), localPart: form.localPart.trim(), domain: form.domain, fromName: form.from.trim() || null,
  subject: form.subject.trim(), body: form.body, isHtml: form.isHtml, startAt: form.startAt?.toISOString() ?? null, stopAt: form.stopAt?.toISOString() ?? null,
});
export function AutoresponderDrawer({ mail, account, onClose }: Props) {
  const path = `/api/accounts/${account.id}/autoresponder`;
  const { domains } = useMailDomains(mail);
  const charsets = useMailData<string[]>(mail, "/api/accounts/autoresponder/charsets");
  const [saved, setSaved] = useState<Autoresponder | null>(null);
  const [form, setForm] = useState<ReplyForm | null>(null);
  const { error, run } = useAction();
  const load = () => void run(async () => { const data = await mail.api.get<Autoresponder | null>(path); setSaved(data); setForm(replyForm(account, data)); });
  useEffect(load, [path]);
  const patch = (next: Partial<ReplyForm>) => setForm(old => old && ({ ...old, ...next }));
  const submit = async () => {
    if (!form) return;
    const payload = replyPayload(form);
    if (!payload.subject) throw new Error(tx("Debes ingresar un asunto."));
    if (!payload.body.trim()) throw new Error(tx("Debes ingresar el contenido del mensaje."));
    await mail.api.send("PUT", path, payload);
    mail.toast(tx("Autoresponder guardado")); onClose();
  };
  const remove = () => saved ? mail.ask({ title: tx("Eliminar autoresponder"), message: tx("¿Eliminar autoresponder de esta cuenta?"), run: async () => { await mail.api.send("DELETE", path); mail.toast(tx("Autoresponder eliminado")); onClose(); } }) : mail.toast(tx("No hay autoresponder para eliminar"), true);
  const charsetOptions = [...new Set([form?.charset ?? "utf-8", ...(charsets.data ?? [])])].map(value => ({ value, label: value }));
  return <FormDrawer visible title="Autoresponder" onClose={onClose} footer={<View style={{ flex: 1, gap: 8 }}>
    <Button size="sm" variant="danger" label={tx("Eliminar")} disabled={!form} onPress={remove} style={{ alignSelf: "flex-start" }} />
    <DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar")} onSubmit={submit} disabled={!form} />
  </View>}>
    <Muted>{account.address}</Muted>
    <ErrorNote error={error} onRetry={load} />
    {!form ? error ? null : <Loading /> : <>
      <Checkbox value={form.enabled} onChange={enabled => patch({ enabled })} label={tx("Habilitado")} />
      <Muted>{tx("Tags disponibles: `%subject%`, `%from%`, `%email%`").replace(/`/g, "")}</Muted>
      <Field label={tx("Juego de caracteres")}><Select value={form.charset} options={charsetOptions} accessibilityLabel={tx("Juego de caracteres")} onChange={charset => patch({ charset })} /></Field>
      <Field label={tx("Intervalo (horas)")}><Input value={form.interval} onChangeText={interval => patch({ interval })} accessibilityLabel={tx("Intervalo (horas)")} keyboardType="number-pad" /></Field>
      <Field label={tx("Email (antes de @)")}><Input value={form.localPart} onChangeText={localPart => patch({ localPart })} accessibilityLabel={tx("Email (antes de @)")} autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={tx("Dominio")}><DomainSelect domains={[...new Set([form.domain, ...domains])]} value={form.domain} onChange={domain => patch({ domain })} /></Field>
      <Field label={tx("De")}><Input value={form.from} onChangeText={from => patch({ from })} accessibilityLabel={tx("De")} placeholder={tx("Nombre o correo remitente")} /></Field>
      <Field label={tx("Asunto")}><Input value={form.subject} onChangeText={subject => patch({ subject })} accessibilityLabel={tx("Asunto")} /></Field>
      <Checkbox value={form.isHtml} onChange={isHtml => patch({ isHtml })} label={tx("Este mensaje contiene HTML.")} />
      <Field label={tx("Cuerpo")}><Input value={form.body} onChangeText={body => patch({ body })} accessibilityLabel={tx("Cuerpo")} multiline style={{ minHeight: 160, textAlignVertical: "top" }} /></Field>
      <Field label={tx("Inicio (opcional)")}><DateTimeField clearable label={tx("Inicio (opcional)")} value={form.startAt} onChange={startAt => patch({ startAt })} /></Field>
      <Field label={tx("Fin (opcional)")}><DateTimeField clearable label={tx("Fin (opcional)")} value={form.stopAt} onChange={stopAt => patch({ stopAt })} /></Field>
    </>}
  </FormDrawer>;
}

// ── Disk usage ───────────────────────────────────────────────────────────────
type UsageFolder = { path: string; name: string; messageCount: number; sizeFormatted: string };
type Range = { from: Date | null; to: Date | null };
const lastMonth = (): Range => { const from = new Date(); from.setMonth(from.getMonth() - 1); return { from, to: new Date() }; };
export function DiskUsageDrawer({ mail, account, accounts, onClose, onChanged }: Props & { accounts: MailAccount[]; onChanged: () => void }) {
  const tokens = useTokens();
  const path = `/api/mail/${account.id}/disk-usage`;
  const { data, loading, error, reload } = useMailData<{ totalFormatted: string; folders: UsageFolder[] }>(mail, path);
  const others = accounts.filter(item => item.id !== account.id);
  const [target, setTarget] = useState(others[0] ? String(others[0].id) : "");
  const [folder, setFolder] = useState("");
  const [ranges, setRanges] = useState<Record<string, Range>>({});
  const [initial] = useState(lastMonth);
  const action = useAction();
  const dates = (path: string) => {
    const range = ranges[path] ?? initial;
    if (!range.from || !range.to) throw new Error(tx("Debes seleccionar fecha inicial y final"));
    return { folder: path, dateFrom: dayOf(range.from), dateTo: dayOf(range.to) };
  };
  const copy = (item: UsageFolder) => void action.run(async () => {
    const body = dates(item.path);
    if (!target) throw new Error(tx("Selecciona una cuenta destino"));
    const result = await mail.api.send<{ copied?: number }>("POST", `${path}/copy-by-date`, { ...body, destinationAccountId: Number(target), ...(folder.trim() ? { destinationFolder: folder.trim() } : {}) });
    mail.toast(tx("Copiados {count} correos de {folder}", { count: result?.copied ?? 0, folder: item.path }));
  });
  const remove = (item: UsageFolder) => void action.run(async () => {
    const body = dates(item.path);
    mail.ask({ title: tx("Eliminar correos por fecha"), message: tx("Se eliminarán correos de {folder} entre {from} y {to}. ¿Continuar?", { folder: item.path, from: body.dateFrom, to: body.dateTo }), run: async () => {
      const result = await mail.api.send<{ deleted?: number }>("POST", `${path}/delete-by-date`, body);
      mail.toast(tx("Eliminados {count} correos de {folder}", { count: result?.deleted ?? 0, folder: item.path }));
      void reload(); onChanged();
    } });
  });
  return <ViewDrawer title={tx("Uso de disco del correo")} onClose={onClose}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <Muted>{[account.address, data && `${tx("Total")}: ${data.totalFormatted}`].filter(Boolean).join(" · ")}</Muted>
      <Button size="sm" variant="secondary" label={tx("Actualizar")} loading={loading && !!data} onPress={() => void reload()} />
    </View>
    <Field label={tx("Copiar hacia cuenta destino")}>{others.length ? <Select value={target} accessibilityLabel={tx("Copiar hacia cuenta destino")} options={others.map(item => ({ value: String(item.id), label: item.address }))} onChange={setTarget} /> : <Muted>{tx("No hay otra cuenta disponible")}</Muted>}</Field>
    <Field label={tx("Carpeta destino (opcional)")}><Input value={folder} onChangeText={setFolder} accessibilityLabel={tx("Carpeta destino (opcional)")} placeholder={tx("Ej: Archive/2026")} autoCapitalize="none" /></Field>
    <ErrorNote error={error} onRetry={() => void reload()} />
    <ErrorNote error={action.error} />
    <Heading title={tx("Carpetas del buzón")} />
    {!data ? error ? null : <Loading /> : !data.folders.length ? <Muted>{tx("No se encontraron carpetas para esta cuenta.")}</Muted> : data.folders.map(item => {
      const range = ranges[item.path] ?? initial, change = (next: Partial<Range>) => setRanges(old => ({ ...old, [item.path]: { ...range, ...next } }));
      return <View key={item.path} testID={`disk-${item.path}`} style={moduleSection(tokens, 8)}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{item.path}</Text>
        <Muted>{`${tx("N.º de mensajes")}: ${item.messageCount} · ${tx("Uso de disco")}: ${item.sizeFormatted}`}</Muted>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ flex: 1 }}><DateTimeField withTime={false} label={tx("Desde")} value={range.from} onChange={from => change({ from })} /></View>
          <Muted>{tx("a")}</Muted>
          <View style={{ flex: 1 }}><DateTimeField withTime={false} label={tx("Hasta")} value={range.to} onChange={to => change({ to })} /></View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button size="sm" variant="secondary" label={tx("Copiar")} disabled={action.busy || !others.length} onPress={() => copy(item)} />
          <Button size="sm" variant="danger" label={tx("Eliminar")} disabled={action.busy} onPress={() => remove(item)} />
        </View>
      </View>;
    })}
  </ViewDrawer>;
}
