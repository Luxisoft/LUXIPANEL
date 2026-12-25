// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Turns what was written into the request the panel expects, for a draft or to send. */
import { attachmentPath, type LocalFile, type MailApi } from "./mail-api";
import { escapeHtml, htmlToText, markupToHtml, markupToText } from "./mail-html";
import { enc } from "./mail-logic";

const MB = 1024 * 1024;
export const FILE_LIMITS = { files: 10, each: 10 * MB, total: 25 * MB };
/** The upload form cuts longer text fields. */
export const FORM_TEXT_LIMIT = 64 * 1024;
export type Draft = { uid: number; folder: string };
export type Letter = { from: number; to: string[]; cc: string[]; bcc: string[]; subject: string; body: string; quote: string; plain: boolean; encrypted: boolean; files: LocalFile[]; draft: Draft | null };

/** Addresses separated by comma, semicolon or space; anything without @ is left out, like on the web. */
export function addRecipients(list: string[], text: string): string[] {
  const added = text.split(/[,;\s]+/).map(item => item.trim().toLowerCase()).filter(item => item.includes("@"));
  return [...new Set([...list, ...added])];
}
export function filesError(files: Pick<LocalFile, "size">[]): "count" | "each" | "total" | null {
  if (files.length > FILE_LIMITS.files) return "count";
  if (files.some(file => file.size > FILE_LIMITS.each)) return "each";
  return files.reduce((sum, file) => sum + file.size, 0) > FILE_LIMITS.total ? "total" : null;
}
export function letterContent(letter: Letter) {
  const text = [letter.plain ? letter.body : markupToText(letter.body), letter.quote ? htmlToText(letter.quote) : ""].filter(Boolean).join("\n\n");
  return { text, html: letter.plain ? undefined : `${letter.body ? markupToHtml(letter.body) : ""}${letter.quote}` || `<div>${escapeHtml(text)}</div>` };
}

export type SendResult = { sentCopySaved?: boolean; draft?: Draft; previousDraftRemoved?: boolean };
export async function sendLetter(api: MailApi, letter: Letter, isDraft: boolean): Promise<SendResult> {
  const { text, html } = letterContent(letter);
  const { draft } = letter, base = `/api/mail/${letter.from}`;
  const replacing = isDraft && draft;
  const path = replacing ? `${base}/drafts/${draft.uid}?folder=${enc(draft.folder)}` : `${base}/send`;
  const method = replacing ? "PUT" : "POST";
  const fields: Record<string, string> = { subject: letter.subject.trim(), text, ...(html ? { html } : {}) };
  if (isDraft && !replacing) fields.draft = "true";
  if (!isDraft && draft) { fields.draftUid = String(draft.uid); fields.draftFolder = draft.folder; }
  if (!isDraft && letter.encrypted) fields.encrypted = "true";
  const people = { to: letter.to, cc: letter.cc, bcc: letter.bcc };
  // Without files the message goes as JSON, which has no limit per field.
  const result = letter.files.length
    ? await api.sendForm<{ sentCopySaved?: boolean; data?: Partial<Draft> & { previousDraftRemoved?: boolean } }>(method, path, { ...fields, to: JSON.stringify(people.to), cc: JSON.stringify(people.cc), bcc: JSON.stringify(people.bcc) }, letter.files)
    : await api.send<{ sentCopySaved?: boolean } & Partial<Draft> & { previousDraftRemoved?: boolean }>(method, path, { ...fields, ...people });
  const saved = (result && "data" in result ? result.data : result) as (Partial<Draft> & { previousDraftRemoved?: boolean }) | null | undefined;
  if (isDraft) return { draft: saved?.uid ? { uid: saved.uid, folder: saved.folder ?? draft?.folder ?? "Drafts" } : draft ?? undefined, previousDraftRemoved: saved?.previousDraftRemoved };
  let previousDraftRemoved = true;
  if (draft) previousDraftRemoved = await api.act("DELETE", `${base}/messages/${draft.uid}?folder=${enc(draft.folder)}`).then(() => true, () => false);
  return { sentCopySaved: (result as { sentCopySaved?: boolean } | null)?.sentCopySaved, previousDraftRemoved };
}

/** The files of a draft come back to the phone, so saving it again does not lose them. */
export async function draftFiles(api: MailApi, account: number, draft: Draft, attachments: { filename?: string; contentType?: string; size?: number }[]): Promise<LocalFile[]> {
  const files: LocalFile[] = [];
  for (const [index, item] of attachments.entries()) {
    const name = item.filename || "adjunto";
    files.push({ uri: await api.download(attachmentPath(account, draft.uid, index, draft.folder), name), name, type: item.contentType || "application/octet-stream", size: item.size ?? 0 });
  }
  return files;
}
