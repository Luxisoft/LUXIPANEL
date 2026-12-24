// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo } from "react";
import { bulkDelete, bulkRequest, bulkState } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { StatusBadge, type BadgeTone } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { nativeText as t } from "../../../i18n/native-text";
import { kindLabel, renewalLabel, sitePath, siteTarget, type Site, type SiteRenewal } from "./nginx-types";

const tones: Record<string, BadgeTone> = { active: "success", attention: "warning", external: "info" };
const icon = (name: TiName) => <Ti name={name} size={16} />;

export function SitesTable({ sites, renewals, loading, actions, onEdit, onHttps, onRenewal, onChanged }: {
  sites: Site[]; renewals: Record<string, SiteRenewal>; loading: boolean; actions: ServerActions;
  onEdit: (site: Site) => void; onHttps: (site: Site) => void; onRenewal: (site: Site) => void; onChanged: () => unknown;
}) {
  const { panelId, token } = actions;
  const rows = useMemo(() => sites.map(site => ({ ...site, renewal: renewals[site.name]?.state ?? "unknown" })), [sites, renewals]);
  const toggle = (site: Site) => actions.attempt(async () => {
    await actions.send("POST", `${sitePath(site.name)}/${site.enabled ? "disable" : "enable"}`, {}, t("No se pudo cambiar el estado"));
    actions.notify(site.enabled ? t("Sitio desactivado") : t("Sitio activado"));
    await onChanged();
  });
  const remove = (site: Site) => actions.ask({
    title: t("Eliminar sitio"), message: t("Se eliminará el server block \"{name}\" y su symlink. Esta acción no se puede deshacer.", { name: site.name }), confirmLabel: t("Eliminar"),
    run: async () => { await actions.send("DELETE", sitePath(site.name), undefined, t("No se pudo eliminar")); actions.notify(t("Sitio eliminado")); await onChanged(); },
  });
  const run: Record<string, (site: Site) => unknown> = { edit: onEdit, toggle, ssl: onHttps, renewal: onRenewal, delete: remove };
  return <ServerDataTable title={t("Sitios NGINX")} settingsId="sites" rows={rows} loading={loading} rowKey={site => site.name} rowName={site => site.name} columns={[
    { id: "name", header: t("Sitio"), cell: site => site.name, sortable: true, sortValue: site => site.name, width: 180 },
    { id: "domains", header: t("Dominios"), cell: site => site.domains?.join(", ") || "—", sortable: true, sortValue: site => site.domains?.join(" ") ?? "", width: 200 },
    { id: "kind", header: t("Tipo"), cell: site => <StatusBadge label={kindLabel(site.kind)} />, sortable: true, sortValue: site => site.kind ?? "", width: 120 },
    { id: "target", header: t("Root / Proxy"), cell: siteTarget, width: 220 },
    { id: "ssl", header: "SSL", cell: site => <StatusBadge label={site.ssl ? t("Sí") : t("No")} tone={site.ssl ? "success" : "neutral"} />, sortable: true, sortValue: site => site.ssl ? 1 : 0, width: 70 },
    { id: "renewal", header: t("Renovación HTTPS"), cell: site => <StatusBadge label={renewalLabel(site.renewal)} tone={tones[site.renewal] ?? "neutral"} />, sortable: true, sortValue: site => site.renewal, width: 140 },
    { id: "enabled", header: t("Estado"), cell: site => <StatusBadge label={site.enabled ? t("Activo") : t("Inactivo")} tone={site.enabled ? "success" : "neutral"} />, sortable: true, sortValue: site => site.enabled ? 1 : 0, width: 100 },
  ]} filters={[
    { id: "search", kind: "search", placeholder: t("Buscar sitio…"), match: (site, query) => [site.name, ...(site.domains ?? [])].join(" ").toLowerCase().includes(query.trim().toLowerCase()) },
    { id: "enabled", kind: "select", placeholder: t("Estado"), options: [{ value: "on", label: t("Activo") }, { value: "off", label: t("Inactivo") }], match: (site, value) => !!site.enabled === (value === "on") },
    { id: "kind", kind: "select", placeholder: t("Tipo"), options: ["static", "php", "proxy", "redirect", "unknown"].map(value => ({ value, label: kindLabel(value) })), match: (site, value) => (site.kind || "unknown") === value },
  ]} rowActions={[
    { id: "edit", label: t("Editar"), icon: icon("edit") }, { id: "toggle", label: t("Activar / Desactivar"), icon: icon("toggle-left") }, { id: "ssl", label: t("Habilitar HTTPS"), icon: icon("lock") },
    { id: "renewal", label: t("Ver renovación HTTPS"), icon: icon("refresh") }, { id: "delete", label: t("Eliminar"), icon: icon("trash"), danger: true },
  ]} onRowAction={(id, site) => void run[id]?.(site)} onBulkDone={onChanged} bulkActions={[
    ...bulkState<typeof rows[number]>(site => !!site.enabled, (site, on) => bulkRequest(panelId, token, "POST", `${sitePath(site.name)}/${on ? "enable" : "disable"}`, {})),
    bulkDelete<typeof rows[number]>(site => bulkRequest(panelId, token, "DELETE", sitePath(site.name))),
  ]} />;
}
