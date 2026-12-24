// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Cifrado: OpenPGP keys of the mail module. A private key is never shown, only its public part. */
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { shareContent } from "./mail-api";
import { EMAIL_RE, enc, formatDate } from "./mail-logic";
import { ErrorNote, Heading, tx, useAction, useMailData, useTokens, ViewDrawer, type Mail } from "./mail-parts";
import type { EncryptionKey } from "./mail-types";

const PATH = "/api/mail/encryption";
type Keys = { keys: EncryptionKey[] };
type Backup = { name: string; content: string };
export const isPrivateKey = (key: EncryptionKey) => key.privateKeyMasked === "Protegida";
export const splitKeys = (keys: EncryptionKey[]) => {
  const valid = keys.filter(key => key.status !== "legacy_invalid");
  return { publicKeys: valid.filter(key => !isPrivateKey(key)), privateKeys: valid.filter(isPrivateKey), legacy: keys.length - valid.length };
};
const START = { name: "", email: "", comment: "", passphrase: "", confirmPassphrase: "", value: "1", unit: "y", noExpire: false, keySize: "4096" };
export function keyPayload(form: typeof START) {
  const name = form.name.trim(), email = form.email.trim().toLowerCase(), expirationValue = Number(form.value);
  if (name.length < 2) throw new Error(tx("Debes indicar un nombre."));
  if (!EMAIL_RE.test(email)) throw new Error(tx("Ingresa un correo válido."));
  if (form.passphrase.length < 12) throw new Error(tx("La contraseña debe tener al menos 12 caracteres."));
  if (form.passphrase !== form.confirmPassphrase) throw new Error(tx("La confirmación no coincide con la contraseña."));
  if (!form.noExpire && (!Number.isInteger(expirationValue) || expirationValue < 1 || expirationValue > 100)) throw new Error(tx("La caducidad debe estar entre 1 y 100."));
  return { name, email, comment: form.comment.trim(), passphrase: form.passphrase, confirmPassphrase: form.confirmPassphrase, expirationValue: form.noExpire ? 1 : expirationValue, expirationUnit: form.unit, noExpire: form.noExpire, keySize: Number(form.keySize) };
}

export function EncryptionSettings({ mail }: { mail: Mail }) {
  const { data, loading, error, reload } = useMailData<Keys>(mail, PATH);
  const [form, setForm] = useState(START);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [importing, setImporting] = useState<"public" | "private" | null>(null);
  const [shown, setShown] = useState<EncryptionKey | null>(null);
  const create = useAction(), sharing = useAction();
  const patch = (next: Partial<typeof START>) => setForm(old => ({ ...old, ...next }));
  const { publicKeys, privateKeys, legacy } = splitKeys(data?.keys ?? []);
  const share = (item: Backup) => sharing.run(async () => { await shareContent(item.name, item.content, "utf8", "text/plain"); });
  const generate = () => void create.run(async () => {
    const payload = keyPayload(form);
    const saved = await mail.api.send<Keys & { backup?: { privateKey: string; revocationCertificate: string } }>("POST", `${PATH}/keys`, payload);
    setForm(START); mail.toast(tx("Llave generada.")); void reload();
    if (!saved?.backup) return;
    const item = { name: `${payload.email.replace(/[^a-z0-9@._-]/gi, "_")}-pgp-backup.asc`, content: `${saved.backup.privateKey}\n${saved.backup.revocationCertificate}` };
    setBackup(item); await share(item);
  });
  const remove = (key: EncryptionKey) => mail.ask({ title: tx("Eliminar clave"), message: isPrivateKey(key) ? tx("Eliminar esta clave impedirá abrir correos antiguos. Guarda antes su respaldo. ¿Eliminar?") : tx("¿Eliminar esta clave?"), run: async () => {
    await mail.api.send("DELETE", `${PATH}/keys/${enc(key.keyId)}${isPrivateKey(key) ? "?confirm=true" : ""}`); mail.toast(tx("Llave eliminada.")); void reload();
  } });
  const field = (key: "name" | "email" | "comment", label: string) => <Input value={form[key]} onChangeText={value => patch({ [key]: value })} accessibilityLabel={label} placeholder={label} autoCapitalize={key === "name" ? "words" : "none"} keyboardType={key === "email" ? "email-address" : undefined} />;
  const secret = (key: "passphrase" | "confirmPassphrase", label: string) => <Input value={form[key]} onChangeText={value => patch({ [key]: value })} accessibilityLabel={label} placeholder={label} secureTextEntry secureToggle autoCapitalize="none" />;
  return <View style={{ gap: 14 }}>
    <Heading title={tx("Crear una nueva clave")}>{tx("Genera e importa llaves GnuPG para cifrado de correo.")}</Heading>
    {field("name", tx("Tu nombre"))}{field("email", tx("Tu correo electrónico"))}{field("comment", tx("Comentario o apodo"))}
    {secret("passphrase", tx("Contraseña de la clave"))}{secret("confirmPassphrase", tx("Confirmar contraseña"))}
    <Field label={tx("Caduca")}><View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}><Input value={form.value} onChangeText={value => patch({ value })} editable={!form.noExpire} accessibilityLabel={tx("Caduca")} keyboardType="number-pad" /></View>
      <View style={{ flex: 1 }}><Select value={form.unit} options={[["d", tx("Días")], ["w", tx("Semanas")], ["m", tx("Meses")], ["y", tx("Años")]].map(([value, label]) => ({ value, label }))} onChange={unit => patch({ unit })} /></View>
    </View></Field>
    <Checkbox value={form.noExpire} onChange={noExpire => patch({ noExpire })} label={tx("No caduca")} />
    <Field label={tx("Tamaño de clave")}><Select value={form.keySize} accessibilityLabel={tx("Tamaño de clave")} options={["3072", "4096"].map(value => ({ value, label: value }))} onChange={keySize => patch({ keySize })} /></Field>
    <ErrorNote error={create.error} />
    <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Generar clave")} loading={create.busy} onPress={generate} />
    {backup ? <View><InfoBox tone="warn">{tx("Guarda el respaldo de la clave privada en un lugar seguro. No se volverá a mostrar.")}</InfoBox><ErrorNote error={sharing.error} /><View style={{ flexDirection: "row", gap: 8 }}><Button size="sm" label={tx("Guardar respaldo")} loading={sharing.busy} onPress={() => void share(backup)} /><Button size="sm" variant="secondary" label={tx("Cerrar")} onPress={() => setBackup(null)} /></View></View> : null}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="secondary" label={tx("Importar clave GPG pública")} onPress={() => setImporting("public")} />
      <Button size="sm" variant="secondary" label={tx("Importar clave privada protegida")} onPress={() => setImporting("private")} />
    </View>
    <ErrorNote error={error} onRetry={() => void reload()} />
    {legacy ? <InfoBox tone="warn">{tx("{count} claves antiguas no son OpenPGP válido y no se utilizarán. Genera o importa claves reales.", { count: legacy })}</InfoBox> : null}
    <KeysTable title={tx("Claves públicas")} rows={publicKeys} loading={loading} onView={setShown} onDelete={remove} />
    <KeysTable title={tx("Claves privadas")} rows={privateKeys} loading={loading} onView={setShown} onDelete={remove} />
    {importing ? <ImportDialog mail={mail} kind={importing} onClose={() => setImporting(null)} onSaved={() => { setImporting(null); void reload(); }} /> : null}
    {shown ? <ViewDrawer title={tx("Cifrado")} onClose={() => setShown(null)}><Heading title={shown.keyId}>{`${shown.name} <${shown.email}>`}</Heading><Text selectable style={{ fontFamily: "monospace", fontSize: 11 }}>{shown.publicKey || "—"}</Text></ViewDrawer> : null}
  </View>;
}

function KeysTable({ title, rows, loading, onView, onDelete }: { title: string; rows: EncryptionKey[]; loading: boolean; onView: (key: EncryptionKey) => void; onDelete: (key: EncryptionKey) => void }) {
  const tokens = useTokens();
  return <View style={{ gap: 8 }}><Heading title={title} />
    <ServerDataTable title={title} rows={rows} loading={loading} rowKey={row => row.keyId} onRowPress={onView}
      columns={[
        { id: "keyId", header: "Key ID", cell: row => row.keyId, width: 170 },
        { id: "label", header: tx("Identidad"), cell: row => `${row.name} <${row.email}>`, sortable: true, sortValue: row => row.name, width: 210 },
        { id: "keySize", header: tx("Tamaño de clave"), cell: row => row.keySize || "—", sortable: true, sortValue: row => row.keySize ?? 0, width: 110 },
        { id: "created", header: tx("Creada"), cell: row => formatDate(row.createdAt), sortable: true, sortValue: row => row.createdAt ?? "", width: 140 },
        { id: "expires", header: tx("Caduca"), cell: row => row.expiresAt ? formatDate(row.expiresAt) : tx("Nunca"), sortable: true, sortValue: row => row.expiresAt ?? "9999", width: 140 },
      ]}
      filters={[{ id: "search", kind: "search", placeholder: tx("Buscar key…"), match: (row, text) => `${row.keyId} ${row.name} ${row.email}`.toLowerCase().includes(text) }]}
      rowActions={[{ id: "view", label: tx("Ver"), icon: <Ti name="eye" size={16} color={tokens.textSecondary} /> }, { id: "delete", label: tx("Eliminar"), icon: <Ti name="trash" size={16} color={tokens.danger} />, danger: true }]}
      onRowAction={(id, row) => id === "view" ? onView(row) : onDelete(row)} />
  </View>;
}

function ImportDialog({ mail, kind, onClose, onSaved }: { mail: Mail; kind: "public" | "private"; onClose: () => void; onSaved: () => void }) {
  const [armored, setArmored] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const secret = kind === "private";
  const submit = async () => {
    await mail.api.send("POST", secret ? `${PATH}/import-private` : `${PATH}/import`, secret ? { armoredPrivateKey: armored.trim(), passphrase } : { armoredPublicKey: armored.trim() });
    setArmored(""); setPassphrase("");
    mail.toast(secret ? tx("Clave privada importada") : tx("Llave pública importada.")); onSaved();
  };
  const block = `-----BEGIN PGP ${secret ? "PRIVATE" : "PUBLIC"} KEY BLOCK-----`, title = secret ? tx("Importar clave privada protegida") : tx("Importar clave GPG pública");
  return <FormDrawer visible title={title} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={secret ? tx("Importar clave privada") : tx("Importar clave")} onSubmit={submit} disabled={armored.trim().length < 80 || (secret && !passphrase)} />}>
    <Input value={armored} onChangeText={setArmored} draft={false} accessibilityLabel={title} placeholder={block} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 180, textAlignVertical: "top" }} />
    {secret ? <Field label={tx("Frase de la clave privada")}><Input value={passphrase} onChangeText={setPassphrase} accessibilityLabel={tx("Frase de la clave privada")} secureTextEntry secureToggle autoCapitalize="none" /></Field> : null}
  </FormDrawer>;
}
