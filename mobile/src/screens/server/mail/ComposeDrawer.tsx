// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** New message, reply, forward or draft. The original of a reply is kept as it came, below the text. */
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View, type TextInput, type TextInputInstance } from "react-native";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { addRecipients, draftFiles, filesError, FORM_TEXT_LIMIT, letterContent, sendLetter, type Letter } from "./compose-api";
import { addressOf, applyList, applyMark, MARKS, quoteHtml, splitDraft, type Selection } from "./mail-html";
import { enc, formatBytes, formatDate } from "./mail-logic";
import { MailHtml } from "./MailHtml";
import { ErrorNote, IconAction, Loading, Muted, tx, useAction, useTokens, type Mail } from "./mail-parts";
import type { ComposeSeed, FullMessage, MailAccount, MailAddress } from "./mail-types";

const addresses = (value: MailAddress[] | MailAddress | null | undefined) => (Array.isArray(value) ? value : value ? [value] : []).map(addressOf).filter(Boolean).map(item => item.toLowerCase());
const prefixed = (prefix: string, subject: string) => subject.toLowerCase().startsWith(prefix.toLowerCase()) ? subject : `${prefix} ${subject}`.trim();

function Recipients({ label, list, onChange }: { label: string; list: string[]; onChange: (list: string[]) => void }) {
  const tokens = useTokens();
  const [text, setText] = useState("");
  const add = (value: string) => { onChange(addRecipients(list, value)); setText(""); };
  return <Field label={label}>
    {list.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{list.map(item => <Pressable key={item} accessibilityRole="button" accessibilityLabel={`${tx("Quitar")} ${item}`} onPress={() => onChange(list.filter(other => other !== item))} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32, maxWidth: "100%", paddingHorizontal: 10, borderRadius: 16, backgroundColor: tokens.brandDim }}>
      <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 12, flexShrink: 1 }}>{item}</Text><Ti name="x" size={13} color={tokens.textMuted} />
    </Pressable>)}</View> : null}
    <Input value={text} accessibilityLabel={label} placeholder={tx("correo@ejemplo.com")} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" blurOnSubmit={false}
      onChangeText={value => /[,;\s]/.test(value) ? add(value) : setText(value)} onSubmitEditing={() => add(text)} onBlur={() => add(text)} />
  </Field>;
}

export function ComposeDrawer({ mail, accounts, seed, onClose, onSaved }: { mail: Mail; accounts: Pick<MailAccount, "id" | "address">[]; seed: ComposeSeed; onClose: () => void; onSaved: () => void }) {
  const tokens = useTokens();
  const [letter, setLetter] = useState<Letter>({ from: seed.from, to: [], cc: [], bcc: [], subject: "", body: "", quote: "", plain: false, encrypted: false, files: [], draft: null });
  const latest = useRef(letter); latest.current = letter;
  const [state, setState] = useState<"loading" | "ready" | "failed">(seed.mode === "new" ? "ready" : "loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shown, setShown] = useState({ cc: false, bcc: false });
  const [selection, setSelection] = useState<Selection>({ start: 0, end: 0 });
  const [forced, setForced] = useState<Selection | undefined>();
  const [sending, setSending] = useState<"draft" | "send" | null>(null);
  const editor = useRef<TextInputInstance>(null);
  const action = useAction();
  const patch = (next: Partial<Letter>) => { latest.current = { ...latest.current, ...next }; setLetter(latest.current); };

  const load = async () => {
    if (seed.mode === "new" || !seed.uid || !seed.folder) { setState("ready"); return; }
    const { uid, folder } = seed;
    setState("loading"); setLoadError(null);
    try {
      const message = await mail.api.get<FullMessage>(`/api/mail/${seed.from}/messages/${uid}?folder=${enc(folder)}`);
      const subject = message.subject ?? "";
      if (seed.mode === "draft") {
        const cc = addresses(message.cc), bcc = addresses(message.bcc), html = message.html ? splitDraft(message.html) : null;
        patch({ to: addresses(message.to), cc, bcc, subject, body: html ? html.body : message.text ?? "", quote: html?.rest ?? "", plain: !message.html && !!message.text, draft: { uid, folder } });
        setShown({ cc: cc.length > 0, bcc: bcc.length > 0 });
        try { patch({ files: await draftFiles(mail.api, seed.from, { uid, folder }, message.attachments ?? []) }); }
        catch { throw new Error(tx("No se pudieron recuperar todos los adjuntos del borrador")); }
      } else {
        const labels = { from: tx("De:"), to: tx("Para:"), date: tx("Fecha:"), subject: tx("Asunto:"), forwarded: tx("-------- Mensaje reenviado --------") };
        patch({ to: seed.mode === "reply" ? addresses(message.from) : [], subject: prefixed(seed.mode === "reply" ? tx("Re:") : tx("Fwd:"), subject), quote: quoteHtml(message, seed.mode, labels, formatDate(message.date)) });
      }
      setState("ready");
    } catch (cause) { setLoadError((cause as Error).message || tx("No se pudo abrir el borrador")); setState("failed"); }
  };
  useEffect(() => { void load(); }, []);

  const attach = () => void action.run(async () => {
    const picked = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (picked.canceled) return;
    const files = [...latest.current.files, ...picked.assets.map(file => ({ uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream", size: file.size ?? 0 }))];
    const wrong = filesError(files);
    if (wrong) throw new Error(wrong === "count" ? tx("Puedes adjuntar hasta 10 archivos.") : wrong === "each" ? tx("Cada archivo puede ocupar hasta 10 MB.") : tx("Los adjuntos pueden ocupar hasta 25 MB en total."));
    patch({ files });
  });
  const deliver = async (isDraft: boolean) => {
    setSending(isDraft ? "draft" : "send");
    try {
      const current = latest.current, result = await sendLetter(mail.api, current, isDraft);
      onSaved();
      if (isDraft) {
        patch({ draft: result.draft ?? null });
        mail.toast(result.previousDraftRemoved === false ? tx("Borrador guardado; el anterior sigue visible") : tx("Borrador guardado"));
        return;
      }
      mail.toast(result.sentCopySaved === false ? tx("Correo enviado; no se pudo guardar en Enviados") : result.previousDraftRemoved === false ? tx("Correo enviado; el borrador anterior sigue visible") : tx("Mensaje enviado correctamente"));
      onClose();
    } finally { setSending(null); }
  };
  const submit = (isDraft: boolean) => void action.run(async () => {
    const current = latest.current;
    if (!current.from) throw new Error(tx("Selecciona una cuenta remitente"));
    if (!isDraft && !current.to.length) throw new Error(tx("Agrega al menos un destinatario"));
    const content = letterContent(current);
    if (current.files.length && [content.text, content.html ?? ""].some(value => utf8Length(value) > FORM_TEXT_LIMIT)) throw new Error(tx("El mensaje es demasiado largo para enviarlo con adjuntos."));
    if (isDraft || current.subject.trim()) await deliver(isDraft);
    else mail.ask({ title: tx("Confirmar envío"), message: tx("¿Enviar sin asunto?"), label: tx("Sí, enviar"), danger: false, run: () => deliver(false) });
  });
  const edit = (result: { text: string; selection: Selection }) => { patch({ body: result.text }); setSelection(result.selection); setForced(result.selection); editor.current?.focus(); };
  const mark = (value: string) => () => edit(applyMark(letter.body, selection, value));
  const tools: [TiName, string, () => void][] = [
    ["bold", tx("Negrita"), mark(MARKS.bold)], ["italic", tx("Cursiva"), mark(MARKS.italic)], ["underline", tx("Subrayado"), mark(MARKS.underline)], ["strikethrough", tx("Tachado"), mark(MARKS.strike)],
    ["list", tx("Lista"), () => edit(applyList(letter.body, selection, false))], ["list-numbers", tx("Lista numerada"), () => edit(applyList(letter.body, selection, true))],
  ];
  const busy = state !== "ready" || action.busy || sending !== null;
  return <FormDrawer visible title={seed.mode === "reply" ? tx("Responder") : seed.mode === "forward" ? tx("Reenviar") : tx("Nuevo mensaje")} onClose={() => { if (!sending) onClose(); }}
    footer={<View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
      <Button style={{ flex: 1 }} variant="secondary" label={tx("Guardar borrador")} loading={sending === "draft"} disabled={busy} onPress={() => submit(true)} />
      <Button style={{ flex: 1 }} label={tx("Enviar")} icon={<Ti name="send" size={15} color="#ffffff" />} loading={sending === "send"} disabled={busy} onPress={() => submit(false)} />
    </View>}>
    <ErrorNote error={loadError} onRetry={() => void load()} />
    <ErrorNote error={action.error} />
    {state === "loading" ? <Loading /> : <>
      <Checkbox value={letter.encrypted} onChange={encrypted => patch({ encrypted })} label={tx("Cifrar con OpenPGP al enviar")} />
      <Muted>{tx("Requiere claves válidas de todos los destinatarios y del remitente.")}</Muted>
      <Field label={tx("De")}>{letter.draft ? <Muted>{accounts.find(account => account.id === letter.from)?.address ?? ""}</Muted> : <Select value={String(letter.from)} accessibilityLabel={tx("De")} options={accounts.map(account => ({ value: String(account.id), label: account.address }))} onChange={from => patch({ from: Number(from) })} />}</Field>
      <Recipients label={tx("Para")} list={letter.to} onChange={to => patch({ to })} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" variant={shown.cc ? "primary" : "secondary"} label="CC" onPress={() => setShown(old => ({ ...old, cc: !old.cc }))} />
        <Button size="sm" variant={shown.bcc ? "primary" : "secondary"} label={tx("Cco")} onPress={() => setShown(old => ({ ...old, bcc: !old.bcc }))} />
      </View>
      {shown.bcc || letter.bcc.length ? <Recipients label={tx("Cco")} list={letter.bcc} onChange={bcc => patch({ bcc })} /> : null}
      {shown.cc || letter.cc.length ? <Recipients label="CC" list={letter.cc} onChange={cc => patch({ cc })} /> : null}
      <Field label={tx("Asunto")}><Input value={letter.subject} onChangeText={subject => patch({ subject })} accessibilityLabel={tx("Asunto")} placeholder={tx("Asunto del mensaje")} /></Field>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        {letter.plain ? null : tools.map(([icon, label, press]) => <IconAction key={icon} icon={icon} label={label} onPress={press} />)}
        <IconAction icon="paperclip" label={tx("Adjuntar archivo")} disabled={action.busy} onPress={attach} />
        <Button size="sm" variant="secondary" label={letter.plain ? tx("Texto enriquecido") : tx("Texto plano")} onPress={() => patch({ plain: !letter.plain })} />
      </View>
      <Input ref={editor} value={letter.body} selection={forced} onSelectionChange={event => { setSelection(event.nativeEvent.selection); setForced(undefined); }} onChangeText={body => patch({ body })}
        accessibilityLabel={tx("Escribe tu mensaje...")} placeholder={tx("Escribe tu mensaje...")} multiline style={{ minHeight: 200, textAlignVertical: "top" }} />
      {letter.files.length ? <View style={{ gap: 6 }}>
        <Muted>{tx("Archivos adjuntos")}</Muted>
        {letter.files.map((file, index) => <View key={file.uri} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ti name="paperclip" size={15} color={tokens.textMuted} /><Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 12 }}>{file.name}</Text><Muted>{formatBytes(file.size)}</Muted>
          <IconAction icon="x" label={`${tx("Quitar")} ${file.name}`} onPress={() => patch({ files: letter.files.filter((_, at) => at !== index) })} />
        </View>)}
      </View> : null}
      {letter.quote ? <View style={moduleSection(tokens, 8)}><MailHtml html={letter.quote} /></View> : null}
    </>}
  </FormDrawer>;
}
const utf8Length = (value: string) => { let size = 0; for (const char of value) { const code = char.codePointAt(0)!; size += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4; } return size; };
