// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Settings per domain: routing, global redirect and default address; and the identity the panel sends with. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Checkbox, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Ti } from "../../../features/app/Ti";
import { DomainSelect, useMailDomains } from "./account-dialogs";
import { EMAIL_RE, enc } from "./mail-logic";
import { Choice, ErrorNote, Heading, ListEditor, Loading, Muted, tx, useAction, useMailData, useTokens, type Mail } from "./mail-parts";
import type { DefaultRule, DomainForward, RoutingMode } from "./mail-types";

export function RoutingSettings({ mail }: { mail: Mail }) {
  const { domains } = useMailDomains(mail);
  const { data, error, setData, reload } = useMailData<Record<string, RoutingMode>>(mail, "/api/mail/domain-routing");
  const [domain, setDomain] = useState("");
  const [draft, setDraft] = useState<RoutingMode | null>(null);
  const action = useAction();
  const options: { value: RoutingMode; label: string; hint: string }[] = [
    { value: "auto_remote", label: tx("Detectar Configuración Automáticamente: Remoto"), hint: tx("Recomendado. Detecta automáticamente y usa Remote por defecto.") },
    { value: "local", label: tx("Servidor de Correo Local"), hint: tx("Este servidor acepta correo para el dominio y lo entrega localmente.") },
    { value: "backup", label: tx("Servidor de Correo de Respaldo"), hint: tx("Servidor de respaldo de correo para el dominio.") },
    { value: "remote", label: tx("Servidor de Correo Remoto"), hint: tx("Este servidor no acepta correo del dominio; lo enruta al exchange remoto.") },
  ];
  const saved = data?.[domain] ?? "auto_remote", mode = draft ?? saved;
  const save = () => void action.run(async () => {
    if (!domain) throw new Error(tx("Selecciona un dominio válido."));
    setData(await mail.api.send("PUT", "/api/mail/domain-routing", { domain, mode }));
    setDraft(null); mail.toast(tx("Enrutamiento de correo actualizado para @{domain}", { domain }));
  });
  return <View style={{ gap: 14 }}>
    <Heading title={tx("Enrutamiento de correo")}>{tx("Configura cómo se enruta el correo entrante para cada dominio registrado en DNS.")}</Heading>
    <Muted>{tx("Nota: para gestionar registros MX, usa el módulo DNS.")}</Muted>
    <ErrorNote error={error} onRetry={() => void reload()} />
    <Field label={tx("Dominio")}><DomainSelect domains={domains} value={domain} onChange={value => { setDomain(value); setDraft(null); }} /></Field>
    {domain && data ? <>
      <Muted>{tx("Actual: {mode}", { mode: options.find(option => option.value === saved)?.label ?? saved })}</Muted>
      <Field label={tx("Configurar Enrutamiento de Correo")}><Choice label={tx("Configurar Enrutamiento de Correo")} value={mode} options={options} onChange={setDraft} /></Field>
    </> : null}
    <ErrorNote error={action.error} />
    <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Cambiar")} loading={action.busy} disabled={!domain || !data} onPress={save} />
  </View>;
}

export function RedirectSettings({ mail }: { mail: Mail }) {
  const tokens = useTokens();
  const { domains } = useMailDomains(mail);
  const { data, loading, error, reload } = useMailData<DomainForward[]>(mail, "/api/mail/domain-forwards");
  const [domain, setDomain] = useState("");
  const [items, setItems] = useState<string[]>([""]);
  const action = useAction();
  const clear = () => { setDomain(""); setItems([""]); action.setError(null); };
  const edit = (row: DomainForward) => { setDomain(row.domain); setItems(row.destinations); };
  const save = () => void action.run(async () => {
    if (!domain) throw new Error(tx("Debes seleccionar un dominio."));
    const destinations = [...new Set(items.map(item => item.trim().toLowerCase()).filter(Boolean))];
    if (!destinations.length) throw new Error(tx("Debes agregar al menos un correo destino."));
    if (destinations.some(item => !EMAIL_RE.test(item))) throw new Error(tx("Uno o más destinos tienen formato inválido."));
    await mail.api.send("PUT", `/api/mail/domain-forwards/${enc(domain)}`, { destinations });
    mail.toast(tx("Redirección global guardada para @{domain}", { domain })); clear(); void reload();
  });
  return <View style={{ gap: 14 }}>
    <Heading title={tx("Redirección global por dominio")}>{tx("Redirige todos los correos de un dominio a uno o varios destinos.")}</Heading>
    <Field label={tx("Dominio")}><DomainSelect domains={[...new Set([...domains, ...(domain ? [domain] : [])])]} value={domain} onChange={value => { const known = data?.find(row => row.domain === value); if (known) edit(known); else setDomain(value); }} /></Field>
    <ListEditor items={items} onChange={setItems} placeholder={tx("destino@dominio.com")} addLabel={tx("+ Añadir destino")} />
    <ErrorNote error={action.error} />
    <View style={{ flexDirection: "row", gap: 8 }}><Button size="sm" label={tx("Guardar redirección")} loading={action.busy} onPress={save} /><Button size="sm" variant="secondary" label={tx("Limpiar formulario")} onPress={clear} /></View>
    <Heading title={tx("Reglas globales por dominio")} />
    <ErrorNote error={error} onRetry={() => void reload()} />
    <ServerDataTable title={tx("Reglas globales por dominio")} rows={data ?? []} loading={loading} rowKey={row => row.domain}
      columns={[{ id: "domain", header: tx("Dominio"), cell: row => row.domain, sortable: true, sortValue: row => row.domain, width: 150 }, { id: "destinos", header: tx("Destinos"), cell: row => row.destinations.join(", "), width: 210 }]}
      filters={[{ id: "search", kind: "search", placeholder: tx("Buscar dominio…"), match: (row, text) => `${row.domain} ${row.destinations.join(" ")}`.toLowerCase().includes(text) }]}
      rowActions={[{ id: "edit", label: tx("Editar"), icon: <Ti name="edit" size={16} color={tokens.textSecondary} /> }, { id: "delete", label: tx("Eliminar"), icon: <Ti name="trash" size={16} color={tokens.danger} />, danger: true }]}
      onRowAction={(id, row) => id === "edit" ? edit(row) : mail.ask({ title: tx("Eliminar redirección global"), message: tx("¿Eliminar la redirección global de @{domain}?", { domain: row.domain }), run: async () => {
        await mail.api.send("DELETE", `/api/mail/domain-forwards/${enc(row.domain)}`); mail.toast(tx("Redirección global de @{domain} eliminada", { domain: row.domain })); if (row.domain === domain) clear(); void reload();
      } })} />
  </View>;
}

export function DefaultAddressSettings({ mail }: { mail: Mail }) {
  const { domains } = useMailDomains(mail);
  const { data, error, setData, reload } = useMailData<Record<string, DefaultRule>>(mail, "/api/mail/default-address");
  const [domain, setDomain] = useState("");
  const [draft, setDraft] = useState<{ mode: "fail" | "forward"; message: string; to: string }>({ mode: "fail", message: "", to: "" });
  const action = useAction();
  const rule = data?.[domain];
  const choose = (value: string) => { const next = data?.[value]; setDomain(value); action.setError(null); setDraft({ mode: next?.mode ?? "fail", message: next?.failureMessage ?? tx("No existe ese usuario aquí"), to: next?.forwardTo ?? "" }); };
  const save = () => void action.run(async () => {
    if (!domain) throw new Error(tx("Selecciona un dominio válido."));
    const forwardTo = draft.to.trim().toLowerCase();
    if (draft.mode === "forward" && !EMAIL_RE.test(forwardTo)) throw new Error(tx("Debes ingresar un correo destino válido."));
    setData(await mail.api.send("PUT", "/api/mail/default-address", { domain, mode: draft.mode, ...(draft.mode === "forward" ? { forwardTo } : { failureMessage: draft.message.trim() || tx("No existe ese usuario aquí") }) }));
    mail.toast(tx("Dirección predeterminada actualizada para @{domain}", { domain }));
  });
  return <View style={{ gap: 14 }}>
    <Heading title={tx("Dirección Predeterminada")}>{tx("Captura correos enviados a direcciones inválidas del dominio.")}</Heading>
    <ErrorNote error={error} onRetry={() => void reload()} />
    {!data ? error ? null : <Loading /> : <>
      <Field label={tx("Dominio")}><DomainSelect domains={domains} value={domain} onChange={choose} /></Field>
      {domain ? <>
        <Muted>{!rule ? tx("Configuración actual: (ninguna)") : rule.mode === "forward" ? tx("Configuración actual: {destination}", { destination: rule.forwardTo || tx("(reenvío)") }) : tx("Configuración actual: :fail: {message}", { message: rule.failureMessage ?? "" })}</Muted>
        <Choice label={tx("Dirección Predeterminada")} value={draft.mode} options={[{ value: "fail", label: tx("Rechazar en tiempo SMTP con mensaje de error") }, { value: "forward", label: tx("Reenviar a una dirección de correo") }]} onChange={mode => setDraft(old => ({ ...old, mode }))} />
        {draft.mode === "fail" ? <Field label={tx("Mensaje de Error (visible para el remitente)")}><Input value={draft.message} onChangeText={message => setDraft(old => ({ ...old, message }))} accessibilityLabel={tx("Mensaje de Error (visible para el remitente)")} /></Field>
          : <Field label={tx("Reenviar a una dirección de correo")}><Input value={draft.to} onChangeText={to => setDraft(old => ({ ...old, to }))} accessibilityLabel={tx("Reenviar a una dirección de correo")} placeholder={tx("destino@dominio.com")} autoCapitalize="none" keyboardType="email-address" /></Field>}
      </> : null}
      <ErrorNote error={action.error} />
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Cambiar")} loading={action.busy} disabled={!domain} onPress={save} />
    </>}
  </View>;
}

type External = { host?: string; port?: number; secure?: boolean; user?: string; fromAddress?: string; fromName?: string; hasPassword?: boolean };
type Outbound = { mode?: "disabled" | "account" | "external"; accountAddress?: string | null; external?: External | null };
type OutboundForm = { mode: "disabled" | "account" | "external"; accountAddress: string; host: string; port: string; secure: boolean; user: string; password: string; fromAddress: string; fromName: string };
export function outboundForm(saved: Outbound): OutboundForm {
  const external = saved.external ?? {};
  return { mode: saved.mode ?? "disabled", accountAddress: saved.accountAddress ?? "", host: external.host ?? "", port: String(external.port ?? 587), secure: external.secure === true, user: external.user ?? "", password: "", fromAddress: external.fromAddress ?? "", fromName: external.fromName ?? "" };
}
/** An empty password keeps the saved one. */
export function outboundPayload(form: OutboundForm) {
  if (form.mode !== "external") return { mode: form.mode, ...(form.mode === "account" ? { accountAddress: form.accountAddress } : {}) };
  return { mode: form.mode, external: { host: form.host.trim(), port: Number(form.port), secure: form.secure, user: form.user.trim(), ...(form.password ? { password: form.password } : {}), fromAddress: form.fromAddress.trim(), ...(form.fromName.trim() ? { fromName: form.fromName.trim() } : {}) } };
}
export function OutboundSettings({ mail }: { mail: Mail }) {
  const { data, error, reload } = useMailData<Outbound>(mail, "/api/mail/outbound");
  const catalog = useMailData<{ id: number; address: string }[]>(mail, "/api/accounts?catalog=1");
  const [form, setForm] = useState<OutboundForm | null>(null);
  const [to, setTo] = useState("");
  const save = useAction(), test = useAction();
  useEffect(() => { if (data) setForm(old => old ?? outboundForm(data)); }, [data]);
  const patch = (next: Partial<OutboundForm>) => setForm(old => old && ({ ...old, ...next }));
  if (!form) return error ? <ErrorNote error={error} onRetry={() => void reload()} /> : <Loading />;
  const input = (key: "host" | "port" | "user" | "fromAddress" | "fromName", label: string, placeholder?: string) => <Field label={label}><Input value={form[key]} onChangeText={value => patch({ [key]: value })} accessibilityLabel={label} placeholder={placeholder} autoCapitalize="none" autoCorrect={false} keyboardType={key === "port" ? "number-pad" : undefined} /></Field>;
  const addresses = [...new Set([...(form.accountAddress ? [form.accountAddress] : []), ...(catalog.data ?? []).map(account => account.address)])];
  return <View style={{ gap: 14 }}>
    <Heading title={tx("Envío del panel (SMTP)")}>{tx("Identidad con la que LUXIPANEL envía correos del sistema (reportes de agentes cron, enlaces de aprobación, pruebas). Puede ser una cuenta de correo de este servidor o un SMTP externo que no pertenezca al servidor.")}</Heading>
    <Field label={tx("Modo de envío")}><Choice label={tx("Modo de envío")} value={form.mode} options={[{ value: "disabled", label: tx("Deshabilitado") }, { value: "account", label: tx("Cuenta de correo del servidor (por defecto)") }, { value: "external", label: tx("SMTP externo") }]} onChange={mode => patch({ mode })} /></Field>
    {form.mode === "account" ? <Field label={tx("Cuenta de envío por defecto")} hint={tx("Usa la credencial SMTP almacenada de esa cuenta.")}><DomainSelect label={tx("Cuenta de envío por defecto")} placeholder={tx("Selecciona una cuenta")} value={form.accountAddress} domains={addresses} onChange={accountAddress => patch({ accountAddress })} /></Field> : null}
    {form.mode === "external" ? <>
      {input("host", tx("Servidor SMTP"), "smtp.example.com")}{input("port", tx("Puerto"), "587")}{input("user", tx("Usuario"))}
      <Field label={tx("Contraseña")}><Input value={form.password} onChangeText={password => patch({ password })} accessibilityLabel={tx("Contraseña")} placeholder={data?.external?.hasPassword ? tx("•••••••• (sin cambios)") : ""} secureTextEntry secureToggle autoCapitalize="none" /></Field>
      {input("fromAddress", tx("Remitente (email)"), "sender@example.com")}{input("fromName", tx("Nombre del remitente"), tx("Mi Empresa"))}
      <Checkbox value={form.secure} onChange={secure => patch({ secure })} label={tx("TLS directo (puerto 465)")} />
    </> : null}
    <ErrorNote error={save.error} />
    <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Guardar")} loading={save.busy} onPress={() => void save.run(async () => { await mail.api.send("PUT", "/api/mail/outbound", outboundPayload(form)); patch({ password: "" }); mail.toast(tx("Configuración guardada ✓")); void reload(); })} />
    <Input value={to} onChangeText={setTo} draft={false} accessibilityLabel={tx("Indica el email de destino de la prueba.")} placeholder={tx("destino@prueba.com")} autoCapitalize="none" keyboardType="email-address" />
    <ErrorNote error={test.error} />
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("Enviar prueba")} loading={test.busy} onPress={() => void test.run(async () => {
      if (!to.trim()) throw new Error(tx("Indica el email de destino de la prueba."));
      await mail.api.act("POST", "/api/mail/outbound/test", { to: to.trim() }); mail.toast(tx("Correo de prueba enviado ✓"));
    })} />
  </View>;
}
