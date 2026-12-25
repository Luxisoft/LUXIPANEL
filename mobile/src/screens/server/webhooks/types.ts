// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export type GatewayField = { name: string; description?: string; type: string; defaultValue?: string; required?: boolean; multiline?: boolean };
export type Gateway = {
  id: number; name: string; enabled: boolean; ingestUrl?: string; ipRestrictions?: string;
  apiKeys?: { id: string; name: string; keyPrefix?: string }[];
  dataStructure?: { name?: string; strict?: boolean; fields?: GatewayField[] } | null;
  getRequestHeaders?: boolean; getRequestHttpMethod?: boolean; jsonPassThrough?: boolean;
  receivedCount?: number; lastReceivedAt?: string | null;
  recentPayloads?: { id?: string; method?: string; ip?: string; receivedAt?: string; data?: unknown }[];
};
export type Hook = { id: number; name: string; url: string; events: string[]; enabled: boolean; failureCount?: number };
export type ApiKey = { id: number; name: string; prefix?: string; keyPrefix?: string; createdAt?: string | null; expiresAt?: string | null };
export type Detected = { id: string; source: string; category?: string; name?: string; target?: string; location?: string; detail?: string; raw?: string; enabled: boolean | null; managed?: boolean };

export const when = (value: string | null | undefined, language: string, withTime = true) => {
  const date = value ? new Date(value) : null;
  return !date || Number.isNaN(date.getTime()) ? "—" : withTime ? date.toLocaleString(language) : date.toLocaleDateString(language);
};
