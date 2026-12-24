// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText as t } from "../../../i18n/native-text";

export type Site = { name: string; domains?: string[]; enabled?: boolean; root?: string | null; proxyPass?: string | null; ssl?: boolean; kind?: string };
export type SiteForm = { kind: "static" | "php" | "proxy"; domain: string; aliases: string[]; root?: string; phpSocket?: string; proxyPass?: string; websocket: boolean; forceHttps: boolean; extraDirectives?: string };
export type RawSite = { content: string; revision: string; editableForm?: SiteForm | null };
export type Status = { installed?: boolean; running?: boolean; version?: string | null; enabledSites?: number; availableSites?: number; configTest?: { ok?: boolean; output?: string } };
export type Renewal = { installed?: boolean; automatic?: boolean; scheduler?: string | boolean | null; reloadHook?: boolean; error?: string | null };
export type SiteRenewal = { state?: "active" | "attention" | "external" | "no_https" | "unknown"; reason?: string | null; lineages?: string[] };
export type Upstream = { name: string; kind?: string; servers?: string[]; balance?: string | null; ssl?: boolean; site?: string | null; file?: string };

export const sitePath = (name: string) => `/api/nginx/sites/${encodeURIComponent(name)}`;
export const siteTarget = (site: Site) => site.proxyPass || site.root || "—";
export const kindLabel = (kind?: string) => kind === "static" ? t("Estático") : kind === "php" ? "PHP" : kind === "proxy" ? t("Proxy inverso") : kind === "redirect" ? t("Redirección") : kind || "—";

export function renewalLabel(state?: string) {
  return state === "active" ? t("Activa") : state === "attention" ? t("Revisar") : state === "external" ? t("Externo") : state === "no_https" ? t("Sin HTTPS") : t("Sin datos");
}
export function renewalDetail(status?: SiteRenewal): string {
  if (status?.state === "active") return t("El certificado de este sitio tiene renovación automática activa.");
  if (status?.state === "no_https") return t("Este sitio todavía no tiene HTTPS. Habilítalo para emitir un certificado.");
  if (status?.state === "external") return t("Este sitio usa un certificado que no está gestionado por Certbot. Revisa su renovación con el proveedor correspondiente.");
  if (status?.reason === "renewal_config_missing") return t("Certbot no tiene un archivo de renovación para este certificado. Configurar la tarea global no resolverá este caso.");
  if (status?.reason === "certificate_missing") return t("El archivo del certificado configurado en este sitio no existe en el servidor. Revisa la configuración HTTPS antes de renovar.");
  if (status?.reason === "certbot_missing") return t("Certbot no está instalado en este servidor.");
  if (status?.reason === "scheduler_missing") return t("El certificado está registrado en Certbot, pero la tarea automática o la recarga de NGINX requieren atención.");
  return t("No se pudo comprobar la renovación de este sitio.");
}
/** Configuring or testing Certbot cannot help these sites. */
export const renewalActionable = (site?: Site, status?: SiteRenewal) =>
  !!status && !!site?.ssl && status.state !== "external" && status.reason !== "renewal_config_missing" && status.reason !== "certificate_missing";
export function serverRenewal(status: Renewal | null): string {
  if (!status) return t("Comprobando la renovación…");
  if (status.automatic) return t("Renovación automática activa. NGINX se recargará tras renovar.");
  if (!status.installed) return t("Certbot no está instalado en este servidor.");
  if (status.scheduler && !status.reloadHook) return t("La tarea está activa, pero falta recargar NGINX tras renovar.");
  if (status.reloadHook && !status.scheduler) return t("La recarga está preparada, pero falta programar la renovación.");
  return t("La renovación automática aún no está activa en este servidor.");
}

export type SiteDraft = { kind: SiteForm["kind"]; domain: string; aliases: string; root: string; phpSocket: string; proxyPass: string; websocket: boolean; forceHttps: boolean; extraDirectives: string };
export const siteDraft = (form?: SiteForm | null): SiteDraft => ({
  kind: form?.kind ?? "static", domain: form?.domain ?? "", aliases: (form?.aliases ?? []).join(" "), root: form?.root ?? "", phpSocket: form?.phpSocket ?? "unix:/run/php/php-fpm.sock",
  proxyPass: form?.proxyPass ?? "", websocket: !!form?.websocket, forceHttps: !!form?.forceHttps, extraDirectives: form?.extraDirectives ?? "",
});
export function siteForm(draft: SiteDraft): SiteForm {
  const text = (key: "root" | "phpSocket" | "proxyPass" | "extraDirectives") => draft[key].trim() ? { [key]: draft[key].trim() } : {};
  return { kind: draft.kind, domain: draft.domain.trim(), aliases: draft.aliases.split(/[\s,]+/).filter(Boolean), ...text("root"), ...text("phpSocket"), ...text("proxyPass"), websocket: draft.websocket, forceHttps: draft.forceHttps, ...text("extraDirectives") };
}
