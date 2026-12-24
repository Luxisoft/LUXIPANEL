// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Inbox dialogs: folders of the mailbox, move a message and the password the panel needs to open it. */
import React, { useState } from "react";
import { View } from "react-native";
import { DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { enc, flattenFolders, folderTree, isDescendant, isProtectedFolder, isSelectable } from "./mail-logic";
import { Choice, Heading, IconAction, Muted, tx, useTokens, type Mail } from "./mail-parts";
import type { MailAccount, MailFolder, MailMessage } from "./mail-types";

/** `onChanged` gets the old and the new path; the new one is null when the folder is gone. */
export function FoldersDrawer({ mail, account, folders, onClose, onChanged }: { mail: Mail; account: MailAccount; folders: MailFolder[]; onClose: () => void; onChanged: (from?: string, to?: string | null) => void }) {
  const tokens = useTokens();
  const path = `/api/mail/${account.id}/folders`;
  const [editing, setEditing] = useState<MailFolder | null>(null);
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const rows = flattenFolders(folderTree(folders));
  const clear = () => { setEditing(null); setName(""); setParent(""); };
  const submit = async () => {
    const clean = name.trim();
    if (!clean) throw new Error(tx("Debes indicar el nombre de la carpeta."));
    if (editing) {
      const renamed = await mail.api.send<{ path?: string }>("PUT", path, { path: editing.path, name: clean });
      mail.toast(tx("Carpeta renombrada correctamente."));
      onChanged(editing.path, renamed?.path ?? editing.path.slice(0, editing.path.length - editing.name.length) + clean);
    } else {
      await mail.api.send("POST", path, { name: clean, ...(parent ? { parentPath: parent } : {}) });
      mail.toast(tx("Carpeta creada correctamente.")); onChanged();
    }
    clear();
  };
  const remove = (folder: MailFolder) => mail.ask({ title: tx("Eliminar carpeta"), message: tx("¿Eliminar carpeta \"{folder}\"?", { folder: folder.path }), run: async () => {
    await mail.api.send("DELETE", `${path}?path=${enc(folder.path)}`);
    mail.toast(tx("Carpeta eliminada correctamente.")); if (editing?.path === folder.path) clear(); onChanged(folder.path, null);
  } });
  return <FormDrawer visible title={tx("Administrar carpetas")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cerrar")} submitLabel={tx("Guardar carpeta")} onSubmit={submit} disabled={!name.trim()} />}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Muted>{editing ? tx("Renombrando {path}", { path: editing.path }) : account.address}</Muted><Button size="sm" variant="secondary" label={tx("Nuevo")} onPress={clear} /></View>
    {editing ? <Muted>{tx("Para renombrar una carpeta no se modifica su carpeta padre.")}</Muted> : <Field label={tx("Carpeta padre")} hint={tx("Selecciona la carpeta padre para anidar la nueva carpeta.")}>
      <Select value={parent} accessibilityLabel={tx("Carpeta padre")} options={[{ value: "", label: tx("Nivel principal") }, ...rows.filter(row => row.folder).map(row => ({ value: row.path, label: row.path }))]} onChange={setParent} />
    </Field>}
    <Field label={tx("Nombre de la carpeta")}><Input value={name} onChangeText={setName} accessibilityLabel={tx("Nombre de la carpeta")} /></Field>
    <Heading title={tx("Carpetas existentes")} />
    {rows.map(({ path: key, label, depth, folder }) => {
      const locked = !!folder && isProtectedFolder(folder, folders);
      return <View key={key} testID={`folder-${key}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: depth * 14, minHeight: 40 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13 }}>{label}</Text>
        {!folder ? <StatusBadge label={tx("Grupo")} tone="neutral" /> : locked ? <StatusBadge label={tx("Protegida")} tone="info" /> : <>
          <IconAction icon="pencil" label={`${tx("Renombrar carpeta")} ${key}`} onPress={() => { setEditing(folder); setName(folder.name); }} />
          <IconAction icon="trash" danger label={`${tx("Eliminar carpeta")} ${key}`} onPress={() => remove(folder)} />
        </>}
      </View>;
    })}
  </FormDrawer>;
}

export function MoveDrawer({ mail, account, folder, message, folders, onClose, onMoved }: { mail: Mail; account: MailAccount; folder: string; message: MailMessage; folders: MailFolder[]; onClose: () => void; onMoved: () => void }) {
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState("");
  const rows = flattenFolders(folderTree(folders)).filter(row => isSelectable(row.folder) && row.path !== folder && `${row.label} ${row.path}`.toLowerCase().includes(search.trim().toLowerCase()));
  const submit = async () => {
    try { await mail.api.act("POST", `/api/mail/${account.id}/messages/${message.uid}/move`, { folder, destFolder: target }); }
    catch { throw new Error(tx("No se pudo mover el mensaje. Intenta de nuevo.")); }
    onMoved();
  };
  return <FormDrawer visible title={tx("Mover mensaje")} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={tx("Mover aquí")} onSubmit={submit} disabled={!target} />}>
    <Muted>{account.address}</Muted>
    <Text style={{ fontSize: 13, fontWeight: "600" }}>{message.subject || `(${tx("Sin asunto")})`}</Text>
    <Muted>{`${tx("Origen")}: ${folder}`}</Muted>
    <Input value={search} onChangeText={setSearch} draft={false} accessibilityLabel={tx("Buscar carpeta…")} placeholder={tx("Buscar carpeta…")} autoCapitalize="none" />
    {rows.length ? <Choice label={tx("Carpeta de destino")} value={target} onChange={setTarget} options={rows.map(row => ({ value: row.path, label: row.label, ...(row.path !== row.label ? { hint: row.path } : {}) }))} /> : <Muted>{tx("No hay carpetas disponibles")}</Muted>}
  </FormDrawer>;
}

export const credentialReason = (code?: string) => code === "MAIL_CREDENTIAL_INVALID"
  ? tx("La contraseña guardada en LUXIPANEL ya no coincide con la del buzón (se cambió fuera del panel) y el acceso maestro no está disponible en este servidor. Introduce la contraseña actual o cámbiala.")
  : code === "MAIL_PASSWORD_NOT_SET" ? tx("LUXIPANEL no tiene ninguna contraseña guardada para este buzón y no pudo activar su acceso maestro en este servidor. Introduce la contraseña actual o cámbiala.")
    : tx("El panel necesita la contraseña del buzón para conectarse por IMAP.");

export function CredentialDialog({ mail, account, kind, onClose, onReady }: { mail: Mail; account: MailAccount; kind: "current" | "change"; onClose: () => void; onReady: () => void }) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const change = kind === "change";
  const submit = async () => {
    if (!password) throw new Error(tx("Ingresa la contraseña actual del buzón."));
    if (change && password.length < 6) throw new Error(tx("La contraseña debe tener al menos 6 caracteres."));
    if (change && password !== repeat) throw new Error(tx("La confirmación no coincide con la contraseña."));
    if (change) await mail.api.send("PUT", `/api/accounts/${account.id}`, { password });
    else await mail.api.send("POST", `/api/mail/${account.id}/credential`, { password });
    setPassword(""); setRepeat("");
    mail.toast(change ? tx("Contraseña actualizada. Recargando carpetas y mensajes...") : tx("Contraseña validada. Cargando carpetas y mensajes..."));
    onReady();
  };
  return <FormDrawer visible title={change ? tx("Cambiar contraseña del buzón") : tx("Usar contraseña actual")} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={tx("Cancelar")} submitLabel={change ? tx("Cambiar contraseña") : tx("Validar y usar")} onSubmit={submit} disabled={!password || (change && !repeat)} />}>
    <InfoBox tone={change ? "warn" : "info"}>{change ? `${tx("Define una nueva contraseña para el buzón.")} ${tx("Esto afectará")} ${tx("tu acceso IMAP y POP3.")}` : `${tx("Validar contraseña actual del buzón.")} ${tx("No se cambiará")} ${tx("la contraseña existente en el servidor.")} ${tx("Solo se usará para verificar")}.`}</InfoBox>
    <Muted>{account.address}</Muted>
    <Field label={change ? tx("Nueva contraseña") : tx("Contraseña actual")}><Input value={password} onChangeText={setPassword} accessibilityLabel={change ? tx("Nueva contraseña") : tx("Contraseña actual")} secureTextEntry secureToggle autoCapitalize="none" /></Field>
    {change ? <Field label={tx("Confirmar contraseña")}><Input value={repeat} onChangeText={setRepeat} accessibilityLabel={tx("Confirmar contraseña")} secureTextEntry secureToggle autoCapitalize="none" /></Field> : null}
  </FormDrawer>;
}
/** Where the person is after a folder was renamed or removed. */
export const folderAfter = (current: string, from?: string, to?: string | null) => !from || !isDescendant(current, from) ? current : to ? to + current.slice(from.length) : "INBOX";
