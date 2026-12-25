// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { callServerApi, unwrap, type GatewayResponse } from "../../../api/serverApi";
import { useServerResource } from "../../../hooks/useServerApi";
import { visibleCredentials, type TokenCredential } from "./credential-catalog";
import type { StorageCred } from "./settings-types";

type Snapshot = { enabledModules: string[] | null; statuses: Record<string, unknown> };
const STORAGE = "/api/backups/provider-creds";
const enabledIds = (rows: unknown): string[] | null => Array.isArray(rows)
  ? (rows as { id?: string; enabled?: boolean; installed?: boolean }[]).filter(row => row?.id && (!("enabled" in row || "installed" in row) || row.enabled === true || row.installed === true)).map(row => row.id!) : null;

/** One request with everything; panels without it, or people who may not read it, are asked piece by piece. */
export async function loadCredentials(panelId: string, token: string, admin: boolean): Promise<GatewayResponse> {
  const read = (path: string) => callServerApi(panelId, token, "GET", path);
  if (admin) {
    const all = await read("/api/settings/connector-status");
    if (all.ok || all.status !== 404) return all;
  }
  let modules: string[] | null = null;
  for (const path of admin ? ["/api/admin/modules", "/api/modules/installed"] : ["/api/modules/installed"]) {
    const reply = await read(path);
    modules = reply.ok ? enabledIds(unwrap(reply)) : null;
    if (modules) break;
  }
  const cards = visibleCredentials(modules ? new Set(modules) : null, admin);
  const paths = [...cards.flatMap(card => card.kind === "token" ? [card.base] : []), ...(cards.some(card => card.kind === "storage") ? [STORAGE] : [])];
  const replies = await Promise.all(paths.map(read));
  const statuses = Object.fromEntries(paths.map((path, index) => [path, replies[index]!.ok ? unwrap(replies[index]!) : null]));
  return { ok: true, status: 200, data: { ok: true, data: { enabledModules: modules, statuses } } };
}

export function useCredentialState(panelId: string, token: string, admin: boolean, enabled: boolean) {
  const resource = useServerResource<Snapshot>(() => loadCredentials(panelId, token, admin), [panelId, token, admin], { enabled });
  const statuses = resource.data?.statuses ?? {};
  const token_ = (card: TokenCredential) => {
    const data = (statuses[card.base] ?? {}) as Record<string, unknown>, preview = card.previewField ? data[card.previewField] : undefined;
    return { data, configured: !!data[card.setField], preview: typeof preview === "string" && preview ? preview : undefined };
  };
  const rows = Array.isArray(statuses[STORAGE]) ? statuses[STORAGE] as StorageCred[] : [];
  const modules = resource.data?.enabledModules ? new Set(resource.data.enabledModules) : null;
  const configured = visibleCredentials(modules, admin).filter(card => card.kind === "token" ? token_(card).configured : card.kind === "storage" && rows.find(row => row.provider === card.provider)?.configured).length;
  return {
    ready: !!resource.data || !!resource.error, enabled: modules, reload: resource.reload, loading: resource.loading, guardCode: resource.guardCode,
    count: resource.data ? configured : null, token: token_, storage: (provider: string) => rows.find(row => row.provider === provider),
  };
}
export type CredentialState = ReturnType<typeof useCredentialState>;
