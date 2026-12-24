// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** One open message: header, body, attachments and the phrase of an encrypted one. */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { attachmentPath, shareContent, shareFile } from "./mail-api";
import { formatAddress } from "./mail-html";
import { enc, formatBytes, formatDate } from "./mail-logic";
import { MailHtml } from "./MailHtml";
import { ErrorNote, IconAction, Loading, Muted, tx, useAction, useTokens, type Mail } from "./mail-parts";
import type { FullMessage, MailAccount, MailAttachment, MailMessage } from "./mail-types";

export type MessageAction = "reply" | "forward" | "move" | "delete" | "draft";
type Opened = Pick<FullMessage, "html" | "text" | "attachments">;

export function MessageReader({ mail, account, folder, message, isDraft, onAction, onOpened }: { mail: Mail; account: MailAccount; folder: string; message: MailMessage; isDraft: boolean; onAction: (action: MessageAction) => void; onOpened: () => void }) {
  const tokens = useTokens();
  const [full, setFull] = useState<FullMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const pgp = useAction(), file = useAction();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const base = `/api/mail/${account.id}/messages/${message.uid}`;
  const load = useCallback(async () => {
    setError(null);
    try { const data = await mail.api.get<FullMessage>(`${base}?folder=${enc(folder)}`); if (alive.current) { setFull(data); onOpened(); } }
    catch { if (alive.current) setError(tx("No se pudo cargar el mensaje. Intenta de nuevo.")); }
  }, [mail, base, folder]);
  useEffect(() => { void load(); }, [load]);
  const decrypt = () => void pgp.run(async () => {
    const phrase = passphrase;
    setPassphrase("");
    const data = await mail.api.act<Opened>("POST", `${base}/decrypt`, { folder, passphrase: phrase });
    if (alive.current) setOpened(data);
  });
  const share = (item: MailAttachment, index: number) => void file.run(async () => {
    const name = item.filename || tx("adjunto");
    if (item.contentBase64 !== undefined) await shareContent(name, item.contentBase64, "base64", item.contentType);
    else await shareFile(await mail.api.download(attachmentPath(account.id, message.uid, index, folder), name), item.contentType);
  });
  const locked = !!full?.encrypted && !opened;
  const body: Opened | null = locked ? null : opened ?? full;
  const attachments = opened ? opened.attachments ?? [] : full?.attachments ?? [];
  const row = (label: string, value: string) => value ? <View style={{ flexDirection: "row", gap: 6 }}><Muted>{label}</Muted><Text selectable style={{ flex: 1, color: tokens.textPrimary, fontSize: 12 }}>{value}</Text></View> : null;
  const actions: [MessageAction, TiName, string][] = [...(isDraft ? [["draft", "pencil", tx("Editar borrador")] as [MessageAction, TiName, string]] : []), ["reply", "arrow-back-up", tx("Responder")], ["forward", "arrow-forward-up", tx("Reenviar")], ["delete", "trash", tx("Eliminar")], ["move", "folder", tx("Mover")]];
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", gap: 8 }}>{actions.map(([id, icon, label]) => <IconAction key={id} icon={icon} label={label} danger={id === "delete"} onPress={() => onAction(id)} />)}</View>
    <Text selectable accessibilityRole="header" style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "700" }}>{(full?.subject ?? message.subject) || `(${tx("Sin asunto")})`}</Text>
    <View style={{ gap: 3 }}>
      {row(tx("De:"), formatAddress(full?.from ?? message.from))}
      {row(tx("Para:"), formatAddress(full?.to))}
      {row(tx("CC:"), formatAddress(full?.cc))}
      <Muted>{formatDate(full?.date ?? message.date)}</Muted>
    </View>
    <ErrorNote error={error} onRetry={() => void load()} />
    {!full && !error ? <Loading /> : null}
    {locked ? <View style={moduleSection(tokens, 8)}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{tx("Mensaje cifrado con OpenPGP")}</Text>
      <Muted>{tx("Introduce la frase para abrir este mensaje.")}</Muted>
      <Input value={passphrase} onChangeText={setPassphrase} accessibilityLabel={tx("Frase de la clave privada")} placeholder={tx("Frase de la clave privada")} secureTextEntry secureToggle autoCapitalize="none" />
      <Muted>{tx("La frase se utiliza solo para abrir este mensaje y no se guarda.")}</Muted>
      <Button size="sm" style={{ alignSelf: "flex-start" }} label={tx("Descifrar")} loading={pgp.busy} disabled={!passphrase} onPress={decrypt} />
      <ErrorNote error={pgp.error} />
    </View> : null}
    {body ? <MailHtml html={body.html} text={body.text} /> : null}
    {!locked && attachments.length ? <View style={{ gap: 6 }}>
      <Muted>{tx("Archivos adjuntos")}</Muted>
      {attachments.map((item, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={item.filename || tx("adjunto")} disabled={file.busy} onPress={() => share(item, index)} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 12, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, opacity: file.busy ? 0.5 : 1 }}>
        <Ti name="paperclip" size={15} color={tokens.textMuted} /><Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 12 }}>{item.filename || tx("adjunto")}</Text>{item.size ? <Muted>{formatBytes(item.size)}</Muted> : null}
      </Pressable>)}
      <ErrorNote error={file.error} />
    </View> : null}
  </View>;
}
