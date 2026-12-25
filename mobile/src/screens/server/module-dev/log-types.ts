// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export type LogEvent = { id: string; timestamp: string; requestId?: string };
export type Repair = {
  id: string; status: string; branch?: string; commit?: string; prUrl?: string; createdAt: string; error?: string; result?: string; tokens?: number; progress?: string[];
  pendingApproval?: { id: string; path: string; preview?: string }; publication?: string; releaseTag?: string; checks?: { name: string; passed: boolean; output: string }[];
};
export type Incident = { id: string; severity: string; source: string; module: string; message: string; firstSeen: string; lastSeen: string; count: number; repair?: Repair };
export type LogPage = { items: Incident[]; total: number; modules?: string[]; sources?: string[]; summary?: { error: number; warn: number; fatal: number } };
export type IncidentDetail = { incident: Incident; events: LogEvent[]; total: number; repairs: Repair[] };
export type LogHealth = { accepted?: number; dropped?: number; error?: string; capture?: boolean; history?: Record<string, { status: string }> };
export type LogConfig = {
  enabled: boolean; retentionDays: number; maxStorageMiB: number; agentId: string; providerId: string; model: string; effort: string; instructions: string; approvalMode: string;
  tokenBudget: number; timeoutMinutes: number; credentialId: string; baseBranch: string; concurrency: number; checks: string[]; repairPolicies?: Record<string, { enabled: boolean; severities: string[] }>;
};
export type LogSetup = {
  config: LogConfig; ready: boolean; issues: string[]; repository?: string; components?: string[]; policyPrefix?: string; authenticated?: boolean;
  agents?: { id: string; name: string; providerId: string; model: string }[]; providers?: { id: string; model: string; ready: boolean }[]; credentials?: { id: string; label: string }[];
};
export type LogFilters = { q: string; severity: string; source: string; module: string; state: string; from: string; to: string; page: number };

export const emptyFilters: LogFilters = { q: "", severity: "", source: "", module: "", state: "", from: "", to: "", page: 1 };
export const logQuery = (filters: LogFilters, view: string) => `/api/module-dev/logs?${Object.entries(filters).map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join("&")}&view=${view}`;
export const FINISHED = new Set(["pr-created", "failed", "canceled", "interrupted", "manual-action"]);
export const SEVERITIES: Record<string, string> = { warn: "Advertencia", error: "Error", fatal: "Fatal" };
export const STATES: Record<string, string> = {
  new: "Nueva", queued: "En cola", fixing: "Preparando arreglo", approval: "Aprobación pendiente", testing: "Verificando", publishing: "Publicando",
  "pr-created": "PR disponible · pendiente de aplicar", failed: "Falló", interrupted: "Interrumpida", "manual-action": "Requiere acción manual", canceled: "Cancelada",
};
export const stateName = (state: string) => state === "diagnosing" ? "Diagnosticando" : STATES[state] ?? state;
export const PUBLICATIONS: Record<string, string> = {
  open: "PR abierta", "changes-requested": "Cambios solicitados", closed: "PR cerrada", merged: "Aporte aceptado",
  "release-pending": "Pendiente de entrega", available: "Arreglo disponible", installed: "Versión instalada",
};
export const CHECKS: Record<string, string> = { "backend-types": "Tipos del backend", "backend-tests": "Pruebas del backend", "frontend-tests": "Pruebas del frontend", "frontend-build": "Compilación del frontend" };
export const DELIVERY_HINT = "El arreglo se entrega mediante una rama y un Pull Request. Queda pendiente de revisión y aplicación.";
