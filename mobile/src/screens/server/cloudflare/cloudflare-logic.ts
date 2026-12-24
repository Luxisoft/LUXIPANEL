// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText as t } from "../../../i18n/native-text";

export type Zone = { id: string; name: string; status?: string; paused?: boolean; planName?: string; nameServers?: string[] };
export type DnsRecord = { id: string; type: string; name: string; content: string; ttl: number; proxied?: boolean; priority?: number; pointsToServer?: boolean };
export type AccessRule = { id: string; mode: string; target?: string; value: string; notes?: string };
export type ZoneSettings = { ssl?: string; alwaysUseHttps?: string | boolean; securityLevel?: string; developmentMode?: string | boolean };
export const DNS_TYPES = ["A", "AAAA", "CNAME", "TXT", "MX", "NS"];
export const zonePath = (zone: string) => `/api/cloudflare/zones/${encodeURIComponent(zone)}`;

export function zoneStatus(zone: Zone) {
  const status = zone.status === "active" ? t("Activa") : zone.status === "pending" ? t("Pendiente") : zone.status === "initializing" ? t("Inicializando") : zone.status === "moved" ? t("Trasladada") : zone.status ?? "—";
  return zone.paused ? `${status} (${t("pausada")})` : status;
}
export const zoneHint = (zone: Zone) => zone.paused ? t("Zona pausada: revisa la configuración antes de cambiar DNS.")
  : zone.status === "active" ? t("Zona activa · {count} servidores de nombres configurados.", { count: zone.nameServers?.length ?? 0 })
  : t("Zona {status}: comprueba los servidores de nombres en el registrador.", { status: zoneStatus(zone).toLowerCase() });

/** Longest zone that contains the domain. */
export const zoneOf = (zones: Zone[], domain: string) =>
  zones.filter(zone => domain === zone.name || domain.endsWith(`.${zone.name}`)).sort((a, b) => b.name.length - a.name.length)[0];

export type RecordDraft = { id?: string; type: string; ttl: string; name: string; content: string; priority: string; proxied: boolean };
export const recordDraft = (record?: Partial<DnsRecord>): RecordDraft => ({
  id: record?.id, type: record?.type ?? "A", ttl: String(record?.ttl ?? 1), name: record?.name ?? "", content: record?.content ?? "", priority: String(record?.priority ?? 10), proxied: !!record?.proxied,
});
export const canProxy = (type: string) => ["A", "AAAA", "CNAME"].includes(type);
export function recordBody(draft: RecordDraft) {
  const name = draft.name.trim(), content = draft.content.trim(), priority = Number(draft.priority);
  if (!name || !content) throw new Error(t("Completa zona, nombre y contenido."));
  if (draft.type === "MX" && (!draft.priority.trim() || !Number.isInteger(priority) || priority < 0 || priority > 65535)) throw new Error(t("La prioridad MX debe estar entre 0 y 65535."));
  return { type: draft.type, name, content, ttl: Number(draft.ttl), ...(canProxy(draft.type) ? { proxied: draft.proxied } : {}), ...(draft.type === "MX" ? { priority } : {}) };
}
export const purgeList = (text: string) => text.split(/\s+/).map(url => url.trim()).filter(Boolean);
