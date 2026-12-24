// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { callServerApi, getDirect, invalidateServerCache, unwrap, withFreshGateway, withJob, type GatewayResponse, type HttpMethod } from "../../../api/serverApi";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { enc, query } from "./mail-logic";
import type { AccountSummary, Forward, MailAccount } from "./mail-types";

export class MailError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) { super(message); }
}
const failure = (res: GatewayResponse) => {
  const panel = res.data as { error?: string; message?: string; code?: string } | undefined;
  return new MailError(panel?.error ?? panel?.message ?? res.error ?? res.code ?? `HTTP ${res.status ?? "?"}`, res.status, panel?.code ?? res.code);
};

export type MailApi = ReturnType<typeof createMailApi>;
export function createMailApi(panelId: string, token: string) {
  const get = async <T,>(path: string): Promise<T> => {
    const res = await withFreshGateway(() => callServerApi(panelId, token, "GET", path));
    if (!res.ok) throw failure(res);
    return unwrap<T>(res) as T;
  };
  /** Waits for the queued job, so what is read next already has the change. `act` saves no form, so what is being typed stays as a draft. */
  const act = async <T = unknown,>(method: Exclude<HttpMethod, "GET">, path: string, body?: unknown): Promise<T | null> => {
    const res = await callServerApi(panelId, token, method, path, body);
    if (!res.ok) throw failure(res);
    const job = await withJob(res, panelId, token);
    if (job && job.state !== "done") throw new MailError(job.error ?? "No se confirmó la operación en el servidor");
    return unwrap<T>(res);
  };
  const send: typeof act = async (method, path, body) => { const result = await act(method, path, body); clearSavedChanges(panelId); return result as never; };
  const target = () => {
    const direct = getDirect(panelId);
    if (!direct) throw new MailError("DIRECT_AUTH_REQUIRED", 0, "DIRECT_AUTH_REQUIRED");
    return direct;
  };
  const headersOf = (direct: NonNullable<ReturnType<typeof getDirect>>, write: boolean): Record<string, string> => ({
    Authorization: `Bearer ${direct.jwt}`, "x-client-platform": "app",
    ...(direct.bridgeSessionId ? { "X-Bridge-Session-Id": direct.bridgeSessionId } : {}),
    ...(write && direct.csrf ? { "X-CSRF-Token": direct.csrf.value, Cookie: `${direct.csrf.name}=${direct.csrf.value}` } : {}),
  });
  /** Text fields and files of a message, as the web form sends them. */
  const sendForm = async <T,>(method: "POST" | "PUT", path: string, fields: Record<string, string>, files: LocalFile[]): Promise<T> => {
    const attempt = async (direct: NonNullable<ReturnType<typeof getDirect>>) => {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.append(name, value);
      for (const file of files) form.append("attachments", { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
      return fetch(`${direct.baseUrl}${path}`, { method, credentials: "omit", headers: headersOf(direct, true), body: form });
    };
    const direct = target();
    let response = await attempt(direct);
    if (response.status === 401 && direct.relogin) {
      const fresh = await direct.relogin();
      if (fresh) response = await attempt(fresh);
    }
    const data = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; code?: string };
    invalidateServerCache(panelId);
    if (!response.ok || !data.ok) throw new MailError(data.error ?? `HTTP ${response.status}`, response.status, data.code);
    clearSavedChanges(panelId);
    return data as T;
  };
  /** Saves a binary answer in the app cache and returns its place. */
  const download = async (path: string, name: string): Promise<string> => {
    const direct = target();
    const uri = await cacheFile(name);
    const transfer = (current: typeof direct) => FileSystem.downloadAsync(`${current.baseUrl}${path}`, uri, { headers: headersOf(current, false) });
    let result = await transfer(direct);
    if (result.status === 401 && direct.relogin) {
      const fresh = await direct.relogin();
      if (fresh) result = await transfer(fresh);
    }
    if (result.status >= 200 && result.status < 300) return result.uri;
    await FileSystem.deleteAsync(uri, { idempotent: true });
    throw new MailError(`HTTP ${result.status}`, result.status);
  };
  return { panelId, token, get, act, send, sendForm, download };
}

export type LocalFile = { uri: string; name: string; type: string; size: number };
let sequence = 0;
/** Its own folder per file, so two attachments with the same name never mix. */
async function cacheFile(name: string): Promise<string> {
  if (!FileSystem.cacheDirectory) throw new MailError(nativeText("No se puede compartir el archivo en este dispositivo."));
  const folder = `${FileSystem.cacheDirectory}mail-${Date.now()}-${++sequence}/`;
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
  return folder + (name.replace(/[^\p{L}\p{N}_.@-]+/gu, "_").replace(/^\.+/, "").slice(-120) || "file");
}
export async function shareFile(uri: string, mimeType?: string): Promise<void> {
  if (!await Sharing.isAvailableAsync()) throw new MailError(nativeText("No se puede compartir el archivo en este dispositivo."));
  await Sharing.shareAsync(uri, mimeType ? { mimeType } : undefined);
}
/** Content already in memory (a decrypted attachment, a key backup): the copy is removed once shared. */
export async function shareContent(name: string, content: string, encoding: "utf8" | "base64", mimeType?: string): Promise<void> {
  const uri = await cacheFile(name);
  try {
    await FileSystem.writeAsStringAsync(uri, content, { encoding });
    await shareFile(uri, mimeType);
  } finally { await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined); }
}

type AccountsPage = { items: MailAccount[]; summary?: AccountSummary; total: number; totalPages?: number; sudoRequired?: boolean; diskTotalMb?: number | null };
export type AccountsData = { accounts: MailAccount[]; summary: AccountSummary | null; diskTotalMb: number | null; sudoRequired: boolean };
/** The list first; the usage of every mailbox takes longer and arrives in a second read. */
export async function loadAccounts(api: MailApi, includeUsage: boolean): Promise<AccountsData> {
  const page = (number: number) => api.get<AccountsPage>(`/api/accounts${query({ page: number, limit: 100, includeUsage: String(includeUsage) })}`);
  const first = await page(1);
  const accounts = [...first.items];
  for (let number = 2; number <= Math.ceil(first.total / 100); number++) accounts.push(...(await page(number)).items);
  return { accounts, summary: first.summary ?? null, diskTotalMb: first.diskTotalMb ?? null, sudoRequired: first.sudoRequired === true };
}
export async function readForwards(api: MailApi, account: number): Promise<Forward[]> {
  const rows = await api.get<Forward[] | { forwards?: Forward[] }>(`/api/accounts/${account}/forwards`);
  return (Array.isArray(rows) ? rows : rows?.forwards ?? []).map(({ destination, keepCopy }) => ({ destination, keepCopy: keepCopy !== false }));
}
export const attachmentPath = (account: number, uid: number, index: number, folder: string) => `/api/mail/${account}/messages/${uid}/attachments/${index}?folder=${enc(folder)}`;
