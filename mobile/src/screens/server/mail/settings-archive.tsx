// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Archivado: what is kept of each domain, for how long, and the kept messages. */
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { DomainSelect, useMailDomains } from "./account-dialogs";
import { shareFile } from "./mail-api";
import { enc, formatBytes, formatDate } from "./mail-logic";
import { ErrorNote, Heading, Loading, Muted, tx, useAction, useMailData, useTokens, type Mail } from "./mail-parts";
import type { ArchiveDomain, ArchivedMessage, ArchiveFlags, ArchiveSettings as Settings } from "./mail-types";

const PATH = "/api/mail/archive";
const RETENTION = () => [["32", tx("1 mes")], ["93", tx("3 meses")], ["181", tx("6 meses")], ["366", tx("1 año")], ["731", tx("2 años")], ["1826", tx("5 años")], ["3651", tx("10 años")], ["0", tx("Para siempre")], ["custom", tx("Personalizado")]];
type DomainForm = ArchiveFlags & { retention: string; days: string };
/** Days that are not in the list are shown as a custom period, never replaced by another one. */
export function archiveForm(rule: ArchiveDomain | undefined, defaults: ArchiveFlags): DomainForm {
  const { incoming, outgoingMailingList, outgoing } = rule ?? defaults;
  const retention = String(rule?.retentionDays ?? 0), known = RETENTION().some(([value]) => value === retention);
  return { incoming, outgoingMailingList, outgoing, retention: known ? retention : "custom", days: String(rule?.customRetentionDays ?? (known ? "" : retention)) };
}
export function archivePayload(domain: string, form: DomainForm) {
  const { incoming, outgoingMailingList, outgoing } = form, days = Number(form.days), custom = form.retention === "custom";
  if (custom && (!Number.isInteger(days) || days < 1 || days > 36500)) throw new Error(tx("Indica entre 1 y 36500 días."));
  return { domain, incoming, outgoingMailingList, outgoing, retentionDays: custom ? "custom" as const : Number(form.retention), customRetentionDays: custom ? days : null };
}
const Flags = ({ value, onChange }: { value: ArchiveFlags; onChange: (patch: Partial<ArchiveFlags>) => void }) => <>
  <Checkbox value={value.incoming} onChange={incoming => onChange({ incoming })} label={tx("Mensajes de correo entrantes")} />
  <Checkbox value={value.outgoingMailingList} onChange={outgoingMailingList => onChange({ outgoingMailingList })} label={tx("Mensajes de correo de listas de distribución salientes")} />
  <Checkbox value={value.outgoing} onChange={outgoing => onChange({ outgoing })} label={tx("Mensajes de correo salientes")} />
</>;

export function ArchiveSettings({ mail }: { mail: Mail }) {
  const tokens = useTokens();
  const { domains } = useMailDomains(mail);
  const { data, error, reload } = useMailData<Settings>(mail, PATH);
  const [defaults, setDefaults] = useState<ArchiveFlags | null>(null);
  const action = useAction();
  if (!data) return error ? <ErrorNote error={error} onRetry={() => void reload()} /> : <Loading />;
  const flags = defaults ?? data.defaults;
  const status = data.legacyConfigured ? tx("La configuración anterior solo se guardó en el panel y está inactiva. Activa de nuevo las reglas que necesites.")
    : data.active ? tx("Reglas aplicadas a Postfix. El archivo guarda copias nuevas; no recupera mensajes anteriores.")
      : data.integration?.available ? tx("Archivo inactivo. Guarda una regla para aplicarla al servidor.") : data.integration?.reason || tx("Archivo no disponible.");
  return <View style={{ gap: 14 }}>
    <InfoBox tone={data.active ? "info" : "warn"}>{status}</InfoBox>
    <ErrorNote error={error} />
    <View style={moduleSection(tokens, 10)}>
      <Heading title={tx("Configuración de archivado predeterminada")}>{tx("Aplicado a nuevos dominios creados en la cuenta.")}</Heading>
      <Flags value={flags} onChange={patch => setDefaults({ ...flags, ...patch })} />
      <ErrorNote error={action.error} />
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Aplicar a todos mis dominios")} loading={action.busy} onPress={() => void action.run(async () => {
        const { incoming, outgoingMailingList, outgoing } = flags;
        await mail.api.send("PUT", `${PATH}/defaults`, { incoming, outgoingMailingList, outgoing });
        await reload(); setDefaults(null); mail.toast(tx("Configuración default de archivo actualizada."));
      })} />
    </View>
    <Heading title={tx("Gestionar archivado")} />
    {!domains.length ? <Muted>{tx("Sin dominios")}</Muted> : domains.map(domain => <DomainRule key={domain} mail={mail} domain={domain} rule={data.domains[domain]} defaults={data.defaults} onSaved={() => void reload()} />)}
    <ArchiveBrowser mail={mail} domains={domains} />
  </View>;
}

function DomainRule({ mail, domain, rule, defaults, onSaved }: { mail: Mail; domain: string; rule?: ArchiveDomain; defaults: ArchiveFlags; onSaved: () => void }) {
  const tokens = useTokens();
  const [draft, setDraft] = useState<DomainForm | null>(null);
  const action = useAction();
  const form = draft ?? archiveForm(rule, defaults), patch = (next: Partial<DomainForm>) => setDraft({ ...form, ...next });
  return <View testID={`archive-${domain}`} style={moduleSection(tokens, 10)}>
    <Heading title={domain} />
    <Flags value={form} onChange={patch} />
    <Select value={form.retention} accessibilityLabel={`${tx("Archivado")}: ${domain}`} options={RETENTION().map(([value, label]) => ({ value, label }))} onChange={retention => patch({ retention })} />
    {form.retention === "custom" ? <Input value={form.days} onChangeText={days => patch({ days })} accessibilityLabel={`${tx("Días")}: ${domain}`} placeholder={tx("Días")} keyboardType="number-pad" /> : null}
    <ErrorNote error={action.error} />
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={tx("Guardar")} loading={action.busy} onPress={() => void action.run(async () => {
      await mail.api.send("PUT", `${PATH}/domain`, archivePayload(domain, form)); mail.toast(tx("Archivo actualizado para {domain}.", { domain })); onSaved();
    })} />
  </View>;
}

type Shown = { domain: string; direction: string; messages: ArchivedMessage[] };
function ArchiveBrowser({ mail, domains }: { mail: Mail; domains: string[] }) {
  const tokens = useTokens();
  const accounts = useMailData<{ id: number; address: string }[]>(mail, "/api/accounts?catalog=1");
  const [chosen, setDomain] = useState("");
  const [direction, setDirection] = useState("incoming");
  const [shown, setShown] = useState<Shown | null>(null);
  const [mailbox, setMailbox] = useState("");
  const load = useAction(), action = useAction();
  const domain = chosen || domains[0] || "";
  const mailboxes = (accounts.data ?? []).filter(account => account.address.toLowerCase().endsWith(`@${shown?.domain.toLowerCase()}`));
  const read = () => void load.run(async () => {
    const messages = await mail.api.get<ArchivedMessage[]>(`${PATH}/${enc(domain)}/messages?direction=${direction}&limit=100`);
    setMailbox(""); setShown({ domain, direction, messages });
  });
  const pathOf = (item: ArchivedMessage) => `${PATH}/${enc(shown!.domain)}/messages/${shown!.direction}/${item.folder}/${enc(item.name)}`;
  return <View style={moduleSection(tokens, 10)}>
    <Heading title={tx("Consultar archivo")} />
    <Field label={tx("Dominio")}><DomainSelect domains={domains} value={domain} onChange={setDomain} /></Field>
    <Field label={tx("Dirección")}><Select value={direction} accessibilityLabel={tx("Dirección")} options={[{ value: "incoming", label: tx("Entrantes") }, { value: "outgoing", label: tx("Salientes") }]} onChange={setDirection} /></Field>
    <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Consultar archivo")} loading={load.busy} disabled={!domain} onPress={read} />
    <ErrorNote error={load.error ?? action.error} />
    {!shown ? null : !shown.messages.length ? <Muted>{tx("No hay mensajes archivados en esta vista.")}</Muted> : <>
      <Field label={tx("Buzón de restauración")}><DomainSelect label={tx("Buzón de restauración")} placeholder={tx("Selecciona un buzón del dominio")} domains={mailboxes.map(account => account.address)} value={mailbox} onChange={setMailbox} /></Field>
      {shown.messages.map(item => <View key={`${item.folder}/${item.name}`} style={{ gap: 4, borderTopWidth: 1, borderTopColor: tokens.border, paddingTop: 10 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{item.subject || tx("(sin asunto)")}</Text>
        <Muted>{`${item.sender || "—"} → ${item.recipient || "—"}`}</Muted>
        <Muted>{`${formatDate(item.receivedAt * 1000)} · ${formatBytes(item.size)}`}</Muted>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button size="sm" variant="secondary" label={tx("Descargar .eml")} disabled={action.busy} onPress={() => void action.run(async () => { await shareFile(await mail.api.download(`${pathOf(item)}/raw`, "archived-message.eml"), "message/rfc822"); })} />
          <Button size="sm" variant="secondary" label={tx("Restaurar")} disabled={action.busy} onPress={() => void action.run(async () => {
            const account = mailboxes.find(row => row.address === mailbox);
            if (!account) throw new Error(tx("Selecciona un buzón del dominio"));
            await mail.api.act("POST", `${pathOf(item)}/restore`, { accountId: account.id }); mail.toast(tx("Mensaje restaurado en la carpeta Archive Restored"));
          })} />
        </View>
      </View>)}
    </>}
  </View>;
}
