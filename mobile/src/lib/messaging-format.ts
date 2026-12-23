// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { formatBytes } from "../features/app/metrics-format";
import type { Attachment, Conversation, Directory, DirectoryUser } from "../api/serverUserApi";

export type MessagingView = "people" | "groups";
export const viewOf = (conversation: Pick<Conversation, "kind">): MessagingView => (conversation.kind === "dm" ? "people" : "groups");

/** Older panels list group members as plain usernames; a username is never shown. */
export function groupMembers(members: Directory["groups"][number]["members"], users: DirectoryUser[]): DirectoryUser[] {
  const known = new Map(users.map((user) => [user.username, user]));
  return members.map((member) => typeof member === "string" ? known.get(member) ?? { username: member, displayName: "", online: false } : member);
}

export type FileKind = "images" | "videos" | "audio" | "pdf" | "documents" | "others";
export const FILE_KINDS: readonly FileKind[] = ["images", "videos", "audio", "pdf", "documents", "others"];
const DOCUMENTS = new Set("doc docx odt rtf txt md csv tsv xls xlsx ods ppt pptx odp json xml yaml yml log".split(" "));
export function fileKind({ name, mimeType }: Pick<Attachment, "name" | "mimeType">): FileKind {
  const mime = mimeType.split(";")[0].trim().toLowerCase(), extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "application/pdf" || extension === "pdf") return "pdf";
  if (mime.startsWith("image/")) return "images";
  if (mime.startsWith("video/")) return "videos";
  if (mime.startsWith("audio/")) return "audio";
  return mime.startsWith("text/") || mime.startsWith("application/vnd.") || mime === "application/msword" || DOCUMENTS.has(extension) ? "documents" : "others";
}
/** The panel only serves raster images inline; the rest are downloads. */
export const isViewableImage = (file: Pick<Attachment, "mimeType">) => /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.mimeType.split(";")[0].trim());

/** Today shows the time; older dates add the day. */
export function messageStamp(iso: string | null | undefined, language: string): string {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString(language, { day: "numeric", month: "short" })}, ${time}`;
}
export function callDuration(seconds = 0): string {
  const total = Math.max(0, Math.floor(seconds)), hours = Math.floor(total / 3600);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${hours ? `${hours}:` : ""}${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
}
export const fileSize = (size: number | null | undefined) => (typeof size === "number" && size >= 0 ? formatBytes(size) : "");
