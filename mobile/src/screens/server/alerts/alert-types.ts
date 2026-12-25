// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export const PREF_KEYS = ["enabled", "manual", "scheduled", "rules", "web", "mobile"] as const;
export type Prefs = Partial<Record<(typeof PREF_KEYS)[number], boolean>>;
export type Scheduled = { id: string; title: string; body: string; scheduleAt?: string | null; cron?: string | null; timeZone?: string | null; recurring?: boolean; enabled?: boolean; lastFiredAt?: string | null };
export type Rule = { id: string; name: string; metric: string; op: string; threshold?: number | null; service?: string | null; enabled?: boolean; cooldownMinutes?: number; lastFiredAt?: string | null };
export type Delivery = { id: string; title: string; category?: string; panel: string; web: string; mobile: string; createdAt: string; webError?: string | null; mobileError?: string | null };
export type History = { data: Delivery[]; total: number };

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const METRICS: Record<string, string> = { cpu: "CPU", ram: "RAM", disk: "Disco", load: "Carga", "service-down": "Servicio caído" };
export const DELIVERY_STATES: Record<string, string> = { stored: "Guardado", existing: "Ya registrado", accepted: "Aceptado", failed: "Falló", unavailable: "Sin dispositivo" };
/** Up to 16 labels separated by commas. */
export const parseSignals = (text: string) => text.split(",").map(item => item.trim()).filter(Boolean).slice(0, 16);
