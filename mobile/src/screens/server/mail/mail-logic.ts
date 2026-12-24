// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
// Pure rules of the Mail module, shared with the web panel: ids, sizes, queries and the folder tree.
import type { AccountSummary, InboxFilters, MailAccount, MailFolder, TrackFilters } from "./mail-types";

export const LOCAL_PART_RE = /^[a-zA-Z0-9._%+-]+$/;
export const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
export const PAGE_SIZE = 25;
export const enc = encodeURIComponent;
export const query = (params: Record<string, string | number | null | undefined>) => {
  const parts = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "").map(([key, value]) => `${key}=${enc(String(value))}`);
  return parts.length ? `?${parts.join("&")}` : "";
};

/** The server derives the account id from its address, so it changes when the address does. */
export function accountIdOf(address: string): number {
  let hash = 2166136261;
  for (let i = 0; i < address.length; i++) hash = Math.imul(hash ^ address.charCodeAt(i), 16777619) >>> 0;
  return hash & 0x7fffffff;
}

export function formatStorage(value: number): string {
  const mb = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
}
export const formatPercent = (value: number) => !Number.isFinite(value) ? "0%" : `${value.toFixed(value >= 1000 ? 0 : value >= 100 ? 1 : 2)}%`;

export function accountUsage(account: MailAccount) {
  const quota = account.quotaMb ?? 0;
  const known = typeof account.usedMb === "number";
  const limit = quota > 0 ? formatStorage(quota) : "∞";
  const percent = !known ? 0 : quota > 0 ? (account.usedMb! / quota) * 100 : 0;
  return { known, limited: quota > 0, percent, label: known ? `${formatStorage(account.usedMb!)} / ${limit}${quota > 0 ? ` · ${formatPercent(percent)}` : ""}` : `n/d / ${limit}` };
}
/** Whole-server usage: against the disk when it is known, otherwise against the sum of quotas. */
export function storageSummary(summary: AccountSummary | null, diskTotalMb: number | null) {
  if (!summary) return null;
  const limit = diskTotalMb && diskTotalMb > 0 ? diskTotalMb : summary.hasUnlimited || summary.quotaMb <= 0 ? null : summary.quotaMb;
  return { used: formatStorage(summary.usedMb), limit: limit === null ? null : formatStorage(limit), percent: limit === null ? null : (summary.usedMb / limit) * 100 };
}

export const trackQuery = (filters: TrackFilters) => query({
  recipient: filters.recipient.trim(), mode: filters.mode, max: filters.max,
  showSuccess: filters.success ? "1" : "0", showDeferred: filters.deferred ? "1" : "0", showFailures: filters.failure ? "1" : "0", showInProgress: filters.inProgress ? "1" : "0",
});
const two = (value: number) => String(value).padStart(2, "0");
/** Calendar day of the phone, as the web date fields send it. */
export const dayOf = (date: Date | null) => date ? `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` : "";
export const messagesQuery = (folder: string, page: number, filters: InboxFilters) => query({
  folder, page, limit: PAGE_SIZE, search: filters.search.trim(), email: filters.email.trim(), dateFrom: dayOf(filters.from), dateTo: dayOf(filters.to), sort: filters.sort,
});

// ── Folders ──────────────────────────────────────────────────────────────────
const PROTECTED = new Set(["inbox", "sent", "trash", "junk", "spam", "cuarentena", "quarantine", "revisar-ia"]);
const PROTECTED_USE = new Set(["\\inbox", "\\sent", "\\trash", "\\junk"]);
const low = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();
const leafOf = (path: string, delimiter: string) => path.slice(path.lastIndexOf(delimiter) + (path.includes(delimiter) ? delimiter.length : 0));
const delimiterOf = (folder: Pick<MailFolder, "path" | "delimiter">) => folder.delimiter || (folder.path.includes("/") ? "/" : folder.path.includes(".") ? "." : "/");

export function isProtectedFolder(folder: MailFolder, all: MailFolder[] = []): boolean {
  return folder.protected === true
    || all.some(child => child.path.startsWith(folder.path + (folder.delimiter || "/")) && isProtectedFolder(child))
    || [folder.name, folder.path, leafOf(folder.path, folder.delimiter || "/")].some(name => PROTECTED.has(low(name)))
    || [folder.specialUse, ...(folder.flags ?? [])].some(flag => PROTECTED_USE.has(low(flag)));
}
export const isDraftsFolder = (folder: MailFolder | undefined) => !!folder && (low(folder.specialUse) === "\\drafts" || /^drafts$/i.test(folder.path));
export const isDescendant = (path: string, ancestor: string) => path === ancestor || path.startsWith(`${ancestor}/`) || path.startsWith(`${ancestor}.`);
export const isSelectable = (folder: MailFolder | null) => !!folder && !(folder.flags ?? []).some(flag => low(flag) === "\\noselect");

export type FolderNode = { path: string; label: string; depth: number; folder: MailFolder | null; children: FolderNode[] };
const ORDER: [number, string[], string?][] = [
  [0, ["inbox"], "\\inbox"], [1, ["drafts", "borradores"], "\\drafts"], [2, ["sent", "enviados"], "\\sent"], [3, ["archive", "archivo"], "\\archive"],
  [5, ["trash", "papelera"], "\\trash"], [6, ["junk", "spam"], "\\junk"], [7, ["cuarentena", "quarantine", "revisar-ia"]],
];
const rank = (node: FolderNode) => {
  const uses = [node.folder?.specialUse, ...(node.folder?.flags ?? [])].map(low);
  const names = [low(node.label), low(leafOf(node.path, delimiterOf(node.folder ?? { path: node.path })))];
  return ORDER.find(([, known, use]) => (use && uses.includes(use)) || names.some(name => known.includes(name)))?.[0] ?? 4;
};
/** Parents the server does not list are added as groups, so no folder is left out. */
export function folderTree(folders: MailFolder[]): FolderNode[] {
  const nodes = new Map<string, FolderNode>();
  const roots: FolderNode[] = [];
  const ensure = (path: string, delimiter: string): FolderNode => {
    const known = nodes.get(path);
    if (known) return known;
    const node: FolderNode = { path, label: leafOf(path, delimiter), depth: 0, folder: null, children: [] };
    nodes.set(path, node);
    const cut = path.lastIndexOf(delimiter);
    if (cut > 0) ensure(path.slice(0, cut), delimiter).children.push(node);
    else roots.push(node);
    return node;
  };
  for (const folder of folders) {
    const node = ensure(folder.path, delimiterOf(folder));
    node.folder = folder;
    node.label = folder.name || node.label;
  }
  const arrange = (list: FolderNode[], depth: number) => {
    list.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
    for (const node of list) { node.depth = depth; arrange(node.children, depth + 1); }
  };
  arrange(roots, 0);
  return roots;
}
export const flattenFolders = (nodes: FolderNode[], collapsed: ReadonlySet<string> = new Set()): FolderNode[] =>
  nodes.flatMap(node => [node, ...(collapsed.has(node.path) ? [] : flattenFolders(node.children, collapsed))]);

// ── Credentials ──────────────────────────────────────────────────────────────
const CREDENTIAL_CODES = ["MAIL_PASSWORD_NOT_SET", "MAIL_CREDENTIAL_INVALID", "MAIL_CREDENTIAL_UNRECOVERABLE", "MAIL_CREDENTIAL_DECRYPT_FAILED"];
/** The mailbox cannot open until the person enters or changes its password. */
export const isCredentialError = (error: unknown): error is { code: string; message: string } => CREDENTIAL_CODES.includes((error as { code?: string } | null)?.code ?? "");
export const isImapDown = (error: unknown) => {
  const { status, message } = (error ?? {}) as { status?: number; message?: string };
  return [500, 502, 503].includes(status ?? 0) && /imap/i.test(message ?? "");
};

export function formatDate(value: string | number | null | undefined): string {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" }) : typeof value === "string" && value ? value : "—";
}
export const formatBytes = (size: number | undefined) => { const bytes = size ?? 0; return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; };
