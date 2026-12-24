// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { BadgeTone } from "../../../components/ui/StatusBadge";

export type DevModule = { id?: string; code: string; name?: string; scope?: string; version?: string | null; reviewStatus: string; prUrl?: string | null; updatedAt?: string };
export type DevList = { modules?: DevModule[]; stale?: boolean; fetchedAt?: string | null; marketplaceAvailable?: boolean };
export type ProjectLink = { projectId: string; moduleId: string; projectPath?: string; provider?: string };
export type Preview = { moduleId: string; projectId?: string; installedAt: string };
export type Issue = { path: string; message: string };
export type Validation = { valid?: boolean; errors?: Issue[]; warnings?: Issue[] };

export const REVIEW: Record<string, [string, BadgeTone]> = {
  enviado: ["Enviado", "info"], revision: ["En revisión", "info"], correccion: ["Corrección", "warning"], aprobado: ["Aprobado; pendiente de versión", "info"],
  publico: ["Público", "success"], inactivo: ["Inactivo", "neutral"], suspendido: ["Suspendido", "danger"],
};
/** What each action needs, as the web decides it. */
export function moduleActionApplies(action: string, module: DevModule, linked: boolean): boolean {
  if (action === "resubmit") return module.reviewStatus === "correccion";
  if (action === "unpublish") return module.reviewStatus === "publico";
  if (action === "republish") return module.reviewStatus === "inactivo";
  return ["checks", "test", "preview"].includes(action) ? linked : true;
}
