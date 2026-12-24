// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Forms of one mail account (create, edit, password, forwards, clone) and of the accounts marked in the table. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { runBulk } from "../../../lib/bulk-action";
import { readForwards } from "./mail-api";
import { accountIdOf, EMAIL_RE, LOCAL_PART_RE } from "./mail-logic";
import { Choice, ErrorNote, Heading, IconAction, Loading, Muted, tx, useMailData, useTokens, type Mail } from "./mail-parts";
import type { Forward, MailAccount } from "./mail-types";

type Props = { mail: Mail; onClose: () => void; onSaved: () => void };
const localOf = (account: MailAccount) => account.address.slice(0, account.address.lastIndexOf("@"));
const quotaOf = (text: string) => {
  const quota = Number(text);
  if (!text.trim() || !Number.isInteger(quota) || quota < 0) throw new Error(tx("Quota inválida"));
  return quota;
};
/** Rows left empty are ignored; anything else has to be an address. */
function checkForwards(rows: Forward[]): Forward[] {
  const filled = rows.map(row => ({ ...row, destination: row.destination.trim().toLowerCase() })).filter(row => row.destination);
  if (filled.some(row => !EMAIL_RE.test(row.destination))) throw new Error(tx("Uno o más destinos tienen formato inválido."));
  return filled.filter((row, index) => filled.findIndex(other => other.destination === row.destination) === index);
}

export function useMailDomains(mail: Mail) {
  const { data, loading } = useMailData<string[]>(mail, "/api/accounts/domains");
  return { domains: data ?? [], loading };
}
export function DomainSelect({ domains, value, onChange, label = tx("Dominio"), placeholder = tx("Selecciona dominio...") }: { domains: string[]; value: string; onChange: (domain: string) => void; label?: string; placeholder?: string }) {
  return <Select accessibilityLabel={label} value={value} placeholder={placeholder} options={domains.map(domain => ({ value: domain, label: domain }))} onChange={onChange} />;
}
function ForwardRows({ rows, onChange }: { rows: Forward[]; onChange: (rows: Forward[]) => void }) {
  const change = (index: number, patch: Partial<Forward>) => onChange(rows.map((row, at) => at === index ? { ...row, ...patch } : row));
  return <View style={{ gap: 10 }}>
    {rows.map((row, index) => <View key={index} style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}><Input value={row.destination} accessibilityLabel={`${tx("Reenviar a (correo destino)")} ${index + 1}`} placeholder={tx("destino@dominio.com")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" onChangeText={destination => change(index, { destination })} /></View>
        <IconAction icon="x" label={tx("Quitar")} onPress={() => onChange(rows.filter((_, at) => at !== index))} />
      </View>
      <Checkbox value={row.keepCopy} onChange={keepCopy => change(index, { keepCopy })} label={tx("Guardar copia")} />
    </View>)}
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("+ Añadir redirección")} onPress={() => onChange([...rows, { destination: "", keepCopy: true }])} />
  </View>;
}

export function CreateAccountDialog({ mail, onClose, onSaved }: Props) {
  const { domains, loading } = useMailDomains(mail);
  const [form, setForm] = useState({ localPart: "", domain: "", password: "", quota: "1024", enabled: true });
  const [forwards, setForwards] = useState<Forward[]>([]);
  const patch = (next: Partial<typeof form>) => setForm(old => ({ ...old, ...next }));
  const submit = async () => {
    const localPart = form.localPart.trim();
    if (!LOCAL_PART_RE.test(localPart)) throw new Error(tx("El usuario antes de @ tiene un formato inválido."));
    if (!form.domain) throw new Error(tx("Debes seleccionar un dominio."));
    await mail.api.send("POST", "/api/accounts", { localPart, domain: form.domain, password: form.password, quotaMb: quotaOf(form.quota), enabled: form.enabled, forwards: checkForwards(forwards) });
    mail.toast(tx("Cuenta creada correctamente"));
    onSaved();
  };
  return <FormDrawer visible title={tx("Nueva cuenta de correo")} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Crear cuenta")} onSubmit={submit} disabled={!form.localPart.trim() || !form.domain || !form.password} />}>
    <Field label={tx("Cuenta de correo")} hint={!loading && !domains.length ? tx("Sin dominios") : tx("Los dominios se cargan desde el módulo DNS.")}>
      <Input value={form.localPart} onChangeText={localPart => patch({ localPart })} accessibilityLabel={tx("Usuario (antes de @)")} placeholder={tx("usuario")} autoCapitalize="none" autoCorrect={false} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Muted>@</Muted><View style={{ flex: 1 }}><DomainSelect domains={domains} value={form.domain} onChange={domain => patch({ domain })} /></View></View>
    </Field>
    <Field label={tx("Contraseña")}><Input value={form.password} onChangeText={password => patch({ password })} accessibilityLabel={tx("Contraseña")} placeholder={tx("Mínimo 8 caracteres")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
    <Field label={`${tx("Cuota (MB)")} ${tx("(0 = ilimitado)")}`}><Input value={form.quota} onChangeText={quota => patch({ quota })} accessibilityLabel={tx("Cuota (MB)")} keyboardType="number-pad" /></Field>
    <Checkbox value={form.enabled} onChange={enabled => patch({ enabled })} label={tx("Cuenta activa al crear")} />
    <Field label={tx("Redirecciones")} hint={tx("Opcional. Puedes redirigir este buzón a uno o más correos.")}><ForwardRows rows={forwards} onChange={setForwards} /></Field>
  </FormDrawer>;
}

export function EditAccountDialog({ mail, account, onClose, onSaved }: Props & { account: MailAccount }) {
  const [form, setForm] = useState({
    localPart: localOf(account), incomingMode: account.incomingMode ?? "allow", outgoingMode: account.outgoingMode ?? "allow", loginMode: account.loginMode ?? "allow",
    plus: account.plusAddressingAutoFolder === false ? "no" : "yes", quota: String(account.quotaMb ?? 0),
  });
  const [forwards, setForwards] = useState<Forward[] | null>(account.forwards ?? null);
  const [error, setError] = useState<string | null>(null);
  const patch = (next: Partial<typeof form>) => setForm(old => ({ ...old, ...next }));
  useEffect(() => { // The table may be older than the rules of the server.
    let alive = true;
    readForwards(mail.api, account.id).then(rows => { if (alive) setForwards(rows); }, (cause: Error) => { if (alive) setError(cause.message); });
    return () => { alive = false; };
  }, [mail, account.id]);
  const submit = async () => {
    const localPart = form.localPart.trim();
    if (!LOCAL_PART_RE.test(localPart)) throw new Error(tx("El usuario antes de @ tiene un formato inválido."));
    const rows = forwards && checkForwards(forwards), quotaMb = quotaOf(form.quota);
    await mail.api.send("PUT", `/api/accounts/${account.id}`, {
      localPart, incomingMode: form.incomingMode, outgoingMode: form.outgoingMode, loginMode: form.loginMode, plusAddressingAutoFolder: form.plus === "yes", ...(quotaMb !== (account.quotaMb ?? 0) ? { quotaMb } : {}),
    });
    if (rows) {
      try { await mail.api.send("PUT", `/api/accounts/${accountIdOf(`${localPart}@${account.domain}`.toLowerCase())}/forwards`, { forwards: rows }); }
      catch { mail.toast(tx("La cuenta se actualizó, pero falló la actualización de redirecciones"), true); onSaved(); return; }
    }
    mail.toast(tx("Cuenta actualizada ({localPart}@{domain})", { localPart, domain: account.domain }));
    onSaved();
  };
  const allow = { value: "allow", label: tx("Permitir") }, suspend = { value: "suspend", label: tx("Suspender") };
  return <FormDrawer visible title={tx("Editar cuenta de correo")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Guardar cambios")} onSubmit={submit} />}>
    <Field label={tx("Usuario (antes de @)")} hint={`@${account.domain}`}><Input value={form.localPart} onChangeText={localPart => patch({ localPart })} accessibilityLabel={tx("Usuario (antes de @)")} placeholder={tx("usuario")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Heading title={tx("Restricciones")} />
    <Field label={tx("Recepción de correo entrante")}><Choice label={tx("Recepción de correo entrante")} value={form.incomingMode} options={[allow, suspend]} onChange={incomingMode => patch({ incomingMode })} /></Field>
    <Field label={tx("Envío de correo saliente")}><Choice label={tx("Envío de correo saliente")} value={form.outgoingMode} options={[allow, suspend, { value: "hold", label: tx("Retener") }]} onChange={outgoingMode => patch({ outgoingMode })} /></Field>
    <Field label={tx("Inicio de sesión")}><Choice label={tx("Inicio de sesión")} value={form.loginMode} options={[allow, suspend]} onChange={loginMode => patch({ loginMode })} /></Field>
    <Heading title={tx("Direccionamiento plus")}>{tx("Crear carpetas automáticamente para direccionamiento plus")}</Heading>
    <Choice label={tx("Direccionamiento plus")} value={form.plus} options={[{ value: "yes", label: tx("Crear carpetas automáticamente") }, { value: "no", label: tx("No crear carpetas automáticamente") }]} onChange={plus => patch({ plus })} />
    <Field label={`${tx("Cuota (MB)")} ${tx("(0 = ilimitado)")}`}><Input value={form.quota} onChangeText={quota => patch({ quota })} accessibilityLabel={tx("Cuota (MB)")} keyboardType="number-pad" /></Field>
    <Field label={tx("Redirecciones")} hint={tx("Las redirecciones se aplican al guardar.")}>
      <ErrorNote error={error} />
      {forwards ? <ForwardRows rows={forwards} onChange={setForwards} /> : error ? null : <Loading />}
    </Field>
  </FormDrawer>;
}

export function PasswordDialog({ mail, account, onClose, onSaved }: Props & { account: MailAccount }) {
  const [password, setPassword] = useState("");
  const submit = async () => {
    await mail.api.send("PUT", `/api/accounts/${account.id}`, { password });
    mail.toast(tx("Contraseña actualizada"));
    onSaved();
  };
  return <FormDrawer visible title={tx("Cambiar contraseña")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Cambiar")} onSubmit={submit} disabled={!password} />}>
    <Muted>{account.address}</Muted>
    <Field label={tx("Nueva contraseña")}><Input value={password} onChangeText={setPassword} accessibilityLabel={tx("Nueva contraseña")} placeholder={tx("Mínimo 8 caracteres")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
  </FormDrawer>;
}

/** Every change is saved at once, as the whole list. */
export function ForwardsDialog({ mail, account, onClose, onSaved }: Props & { account: MailAccount }) {
  const tokens = useTokens();
  const [rows, setRows] = useState<Forward[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Forward>({ destination: "", keepCopy: true });
  const load = () => { setError(null); readForwards(mail.api, account.id).then(setRows, (cause: Error) => setError(cause.message)); };
  useEffect(load, [mail, account.id]);
  const clear = () => { setEditing(null); setDraft({ destination: "", keepCopy: true }); };
  const save = async (next: Forward[], message: string) => {
    await mail.api.send("PUT", `/api/accounts/${account.id}/forwards`, { forwards: next });
    setRows(next); clear(); mail.toast(message); onSaved();
  };
  const submit = async () => {
    const destination = draft.destination.trim().toLowerCase(), current = rows ?? [];
    if (!EMAIL_RE.test(destination)) throw new Error(tx("Correo destino inválido"));
    if (current.some(row => row.destination === destination && row.destination !== editing)) throw new Error(tx("Ya existe un reenvío a {destination}", { destination }));
    const next = { destination, keepCopy: draft.keepCopy };
    await save(editing ? current.map(row => row.destination === editing ? next : row) : [...current, next], tx("Reenvíos actualizados"));
  };
  const remove = (row: Forward) => mail.ask({ title: tx("Eliminar reenvío"), message: tx("¿Eliminar el reenvío a {destination}?", { destination: row.destination }), run: () => save((rows ?? []).filter(item => item.destination !== row.destination), tx("Reenvío eliminado")) });
  return <FormDrawer visible title={tx("Gestionar reenvíos")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cerrar")} submitLabel={tx("Guardar")} onSubmit={submit} disabled={!rows || !draft.destination.trim()} />}>
    <Muted>{account.address}</Muted>
    <ErrorNote error={error} onRetry={load} />
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Heading title={tx("Añadir / editar reenvío")} /><Button size="sm" variant="secondary" label={tx("Nuevo")} onPress={clear} /></View>
    <Field label={tx("Reenviar a (correo destino)")}><Input value={draft.destination} onChangeText={destination => setDraft(old => ({ ...old, destination }))} accessibilityLabel={tx("Reenviar a (correo destino)")} placeholder={tx("destino@dominio.com")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" /></Field>
    <Checkbox value={draft.keepCopy} onChange={keepCopy => setDraft(old => ({ ...old, keepCopy }))} label={tx("Guardar copia en esta cuenta")} />
    <Muted>{`${tx("Los cambios se guardan en")} /etc/postfix/virtual ${tx("de inmediato.")}`}</Muted>
    <Heading title={tx("Reenvíos configurados")} />
    {rows && !rows.length ? <Muted>{tx("Esta cuenta no tiene reenvíos configurados.")}</Muted> : !rows ? error ? null : <Loading /> : <ServerDataTable title={tx("Reenvíos configurados")} rows={rows} rowKey={row => row.destination}
      columns={[
        { id: "destination", header: tx("Reenvía a"), cell: row => row.destination, width: 190 },
        { id: "keepCopy", header: tx("Guarda copia"), cell: row => row.keepCopy ? tx("Sí") : tx("No"), width: 100 },
      ]}
      rowActions={[{ id: "edit", label: tx("Editar"), icon: <Ti name="edit" size={16} color={tokens.textSecondary} /> }, { id: "delete", label: tx("Eliminar"), icon: <Ti name="trash" size={16} color={tokens.danger} />, danger: true }]}
      onRowAction={(id, row) => { if (id === "delete") remove(row); else { setEditing(row.destination); setDraft(row); } }} />}
  </FormDrawer>;
}

export function CloneDialog({ mail, account, accounts, onClose, onSaved }: Props & { account: MailAccount; accounts: MailAccount[] }) {
  const { domains } = useMailDomains(mail);
  const [mode, setMode] = useState("existing");
  const [target, setTarget] = useState("");
  const [form, setForm] = useState({ localPart: "", domain: account.domain, password: "" });
  const others = accounts.filter(item => item.id !== account.id);
  const patch = (next: Partial<typeof form>) => setForm(old => ({ ...old, ...next }));
  const submit = async () => {
    let destinationAccountId = Number(target);
    if (mode === "new") {
      const localPart = form.localPart.trim();
      if (!localPart || !form.domain) throw new Error(tx("Indica parte local y dominio."));
      if (!LOCAL_PART_RE.test(localPart)) throw new Error(tx("El usuario antes de @ tiene un formato inválido."));
      if (form.password.length < 6) throw new Error(tx("La contraseña debe tener al menos 6 caracteres."));
      const created = await mail.api.send<{ id?: number }>("POST", "/api/accounts", { localPart, domain: form.domain, password: form.password, quotaMb: 0 });
      destinationAccountId = created?.id ?? accountIdOf(`${localPart}@${form.domain}`.toLowerCase());
      // Already created: a retry must clone into it instead of creating it again.
      setMode("existing"); setTarget(String(destinationAccountId)); onSaved();
    } else if (!target) throw new Error(tx("Selecciona una cuenta destino"));
    await mail.api.send("POST", `/api/mail/${account.id}/clone`, { destinationAccountId });
    mail.toast(tx("Clonación iniciada — te notificaremos al terminar"));
    onClose();
  };
  const options = others.map(item => ({ value: String(item.id), label: item.address }));
  if (target && !options.some(option => option.value === target)) options.push({ value: target, label: `${form.localPart.trim()}@${form.domain}` });
  return <FormDrawer visible title={tx("Clonar correo")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Clonar")} onSubmit={submit} />}>
    <Muted>{tx("Origen: {addr}", { addr: account.address })}</Muted>
    <InfoBox>{`${tx("Copia")} ${tx("todas las carpetas y correos")} ${tx("a la cuenta destino. Se omiten los duplicados por")} Message-ID${tx(", así que es seguro reintentar.")}`}</InfoBox>
    <SegmentedControl value={mode} onChange={setMode} items={[{ key: "existing", label: tx("Cuenta existente") }, { key: "new", label: tx("Cuenta nueva") }]} />
    {mode === "existing" ? <Field label={tx("Cuenta destino")}>{options.length ? <Select value={target} accessibilityLabel={tx("Cuenta destino")} placeholder={tx("Selecciona una cuenta destino")} options={options} onChange={setTarget} /> : <Muted>{tx("No hay otra cuenta disponible")}</Muted>}</Field> : <>
      <Field label={tx("Parte local")}><Input value={form.localPart} onChangeText={localPart => patch({ localPart })} accessibilityLabel={tx("Parte local")} placeholder={tx("usuario")} autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={tx("Dominio")}><DomainSelect domains={domains} value={form.domain} onChange={domain => patch({ domain })} /></Field>
      <Field label={tx("Contraseña del buzón")}><Input value={form.password} onChangeText={password => patch({ password })} accessibilityLabel={tx("Contraseña del buzón")} placeholder={tx("mín. 6 caracteres")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
    </>}
  </FormDrawer>;
}

/** One value for every marked account; what fails is named and can be tried again. */
export function BulkValueDialog({ mail, kind, accounts, onClose, onSaved }: Props & { kind: "forward" | "quota"; accounts: MailAccount[] }) {
  const [value, setValue] = useState(kind === "quota" ? "1024" : "");
  const [left, setLeft] = useState(accounts);
  const submit = async () => {
    const destination = value.trim().toLowerCase();
    if (kind === "forward" && !EMAIL_RE.test(destination)) throw new Error(tx("Correo destino inválido"));
    const quotaMb = kind === "quota" ? quotaOf(value) : 0;
    const result = await runBulk(left, async account => {
      if (kind === "quota") await mail.api.send("PUT", `/api/accounts/${account.id}`, { quotaMb });
      else {
        const forwards = await readForwards(mail.api, account.id);
        if (!forwards.some(row => row.destination.toLowerCase() === destination)) await mail.api.send("PUT", `/api/accounts/${account.id}/forwards`, { forwards: [...forwards, { destination, keepCopy: true }] });
      }
      return { ok: true };
    }, () => true);
    if (!result) return;
    onSaved();
    if (result.failed.length) { setLeft(result.failed); throw new Error(`${result.failed.map(account => account.address).join(", ")}: ${result.error}`); }
    const counts = { ok: accounts.length, count: accounts.length };
    mail.toast(kind === "quota" ? tx("{ok}/{count} cuenta(s) actualizada(s)", counts) : tx("Reenvío añadido en {ok}/{count} cuenta(s)", counts));
    onClose();
  };
  const label = kind === "quota" ? tx("Nueva quota en MB para {count} cuenta(s). Usa 0 para ilimitado.", { count: left.length }) : tx("Correo destino del reenvío a añadir en {count} cuenta(s):", { count: left.length });
  return <FormDrawer visible title={kind === "quota" ? tx("Cambiar quota") : tx("Añadir reenvío")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Aceptar")} onSubmit={submit} disabled={!value.trim()} />}>
    <Field label={label}><Input value={value} onChangeText={setValue} accessibilityLabel={label} placeholder={kind === "forward" ? tx("destino@dominio.com") : "1024"} autoCapitalize="none" keyboardType={kind === "quota" ? "number-pad" : "email-address"} /></Field>
    <Muted>{left.map(account => account.address).join(", ")}</Muted>
  </FormDrawer>;
}

/** The sizes of the mailboxes need sudo on some servers; the password is kept there, encrypted. */
export function SudoDialog({ mail, onClose, onSaved }: Props) {
  const [password, setPassword] = useState("");
  const submit = async () => { await mail.api.send("POST", "/api/mail/sudo/credential", { password }); setPassword(""); onSaved(); };
  return <FormDrawer visible title="sudo" onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Aceptar")} onSubmit={submit} disabled={!password} />}>
    <InfoBox tone="warn">{tx("No se puede leer el uso de las casillas sin privilegios en el servidor. Introduce la contraseña sudo del usuario SSH (se guarda cifrada en el servidor).")}</InfoBox>
    <Field label={tx("Contraseña")}><Input value={password} onChangeText={setPassword} accessibilityLabel={tx("Contraseña")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
  </FormDrawer>;
}
