// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../../i18n/native-text";

export type ModuleRow = {
  id: string; name: string; description?: string; category?: string; enabled?: boolean; installed?: boolean; position?: number;
  features?: string[]; tag?: string; version?: string; installs?: number; rating?: number; author?: string; createdAt?: string | number; updatedAt?: string | number;
};
export type ModuleFilter = { tab: "all" | "visible"; query: string; category: string; status: "all" | "installed" | "not-installed" };

export const moduleOn = (module: ModuleRow) => Boolean(module.enabled ?? module.installed);
const plain = (value?: string) => (value ?? "").toLowerCase().trim();

export const CATEGORIES = ["communication", "infrastructure", "security", "developer"] as const;
export function categoryLabel(category = ""): string {
  switch (category) {
    case "communication": return nativeText("Comunicación");
    case "infrastructure": return nativeText("Infraestructura");
    case "security": return nativeText("Seguridad");
    case "developer": return nativeText("Desarrollador");
    default: return category;
  }
}

/** Names and descriptions of the panel's own modules; the rest come translated from the server. */
function ownTexts(id: string): [string, string] | null {
  switch (id) {
    case "users": return [nativeText("Usuarios"), nativeText("Gestión de usuarios del panel, roles y permisos.")];
    case "mail": return [nativeText("Correo"), nativeText("SMTP / IMAP, dominios y buzones de usuario.")];
    case "monitor": return [nativeText("Monitor"), nativeText("Métricas en vivo de CPU, RAM, disco y procesos.")];
    case "files": return [nativeText("Archivos"), nativeText("Explorador de archivos remoto con editor integrado.")];
    case "firewall": return ["Firewall", nativeText("Gestión de reglas UFW y bloqueo de IPs.")];
    case "assistant": return [nativeText("Agentes IA"), nativeText("Asistente con IA para diagnóstico y automatización.")];
    case "repository-store": return ["GitHub", nativeText("Catálogo de repositorios e instalación guiada.")];
    case "dns": return ["Nginx", nativeText("Gestión de Nginx: sitios, reverse proxy, SSL, logs y estado.")];
    case "backups": return [nativeText("Copias de seguridad"), nativeText("Backups programados con cifrado y múltiples destinos.")];
    case "cron": return ["Cron", nativeText("Tareas programadas con editor visual.")];
    case "databases": return [nativeText("Bases de datos"), nativeText("Gestor de bases de datos (MySQL/MariaDB y PostgreSQL): explorar esquemas y consola SQL.")];
    case "obsidian": return ["Obsidian", nativeText("Vaults de notas Obsidian en tu servidor: editor markdown, wikilinks y notas operadas por los agentes IA del asistente.")];
    case "cloudflare": return ["Cloudflare", nativeText("Gestión de Cloudflare para el servidor: DNS, caché, SSL/TLS, modo desarrollo y reglas de acceso IP.")];
    case "server-alerts": return [nativeText("Notificaciones"), nativeText("Notificaciones del servidor para el dueño del panel: preferencias de alertas, avisos inmediatos, programados/recurrentes y reglas por métricas (CPU/RAM/disco/carga/servicio caído), entregados a sus dispositivos vía LP.")];
    case "expo": return ["Expo", nativeText("Gestiona apps Expo/React Native: builds EAS, envíos a tiendas, OTA updates, QR de dev-client y cuotas, con un access token del cliente.")];
    case "webhooks": return ["Webhooks", nativeText("Notificaciones HTTP de eventos del panel.")];
    case "hosting": return ["Hosting", nativeText("Sitios, vhosts y despliegues asistidos.")];
    case "terminal": return ["Terminal", nativeText("Terminal flotante accesible desde cualquier vista del panel. Activa o desactiva el botón flotante.")];
    case "module-dev": return [nativeText("Mis módulos"), nativeText("Ciclo de vida de tus módulos del marketplace: estado de revisión, envíos, tests y preview privada.")];
    default: return null;
  }
}

/** Menu order first, then by name. `pending` is an order changed here and not saved yet. */
export function readModules(rows: ModuleRow[], pending?: string[] | null): ModuleRow[] {
  const at = (row: ModuleRow) => { const index = pending ? pending.indexOf(row.id) : row.position ?? -1; return index < 0 ? Number.MAX_SAFE_INTEGER : index; };
  return rows.filter(Boolean).map(row => {
    const own = ownTexts(row.id), on = moduleOn(row);
    return { ...row, name: own?.[0] ?? row.name ?? row.id, description: own?.[1] ?? row.description ?? "", enabled: on, installed: on };
  }).sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name));
}

export function filterModules(rows: ModuleRow[], { tab, query, category, status }: ModuleFilter): ModuleRow[] {
  const text = plain(query);
  return rows.filter(row => (!text || plain(row.name).includes(text) || plain(row.description).includes(text))
    && (category === "all" || row.category === category)
    && (status === "all" || moduleOn(row) === (status === "installed"))
    && (tab === "all" || moduleOn(row)));
}

/** The server may also turn on the modules this one needs. */
export function applyToggle(rows: ModuleRow[], id: string, enabled: boolean, affected?: { id: string; enabled: boolean }[]) {
  const changes = affected?.length ? affected : [{ id, enabled }];
  const next = rows.map(row => { const change = changes.find(item => item.id === row.id); return change ? { ...row, enabled: change.enabled, installed: change.enabled } : row; });
  const name = (key: string) => rows.find(row => row.id === key)?.name ?? key;
  const on = changes.find(item => item.id === id)?.enabled ?? enabled;
  const deps = changes.filter(item => item.id !== id && item.enabled).map(item => name(item.id)).join(", ");
  const message = deps
    ? on ? nativeText("{name} visible (también activado: {deps})", { name: name(id), deps }) : nativeText("{name} oculto (también activado: {deps})", { name: name(id), deps })
    : on ? nativeText("{name} visible", { name: name(id) }) : nativeText("{name} oculto", { name: name(id) });
  return { next, message };
}

const HUES: Record<string, string> = {
  users: "#3b82f6", mail: "#0ea5e9", webhooks: "#8b5cf6", dns: "#10b981", backups: "#f59e0b", cron: "#f97316", ssl: "#22c55e", monitor: "#10b981", files: "#f59e0b", firewall: "#ef4444",
  assistant: "#8b5cf6", "repository-store": "#64748b", hosting: "#3b82f6", terminal: "#64748b", databases: "#06b6d4", obsidian: "#a855f7", cloudflare: "#f97316", "server-alerts": "#ef4444", expo: "#64748b", "security-audit": "#f43f5e",
};
export const moduleHue = (id: string, fallback: string) => HUES[id] ?? fallback;
