import { callServerApi, type GatewayGuardCode } from "../../../api/serverApi";

/** Types and pure rules of the Hosting module (no React). */
export type PlanName = "basic" | "pro" | "business" | "custom";
export const PLAN_NAMES: PlanName[] = ["basic", "pro", "business", "custom"];
export const QUOTAS = ["diskQuotaMb", "bandwidthQuotaMb", "maxDomains", "maxEmailAccounts", "maxDatabases", "maxSubUsers"] as const;
export type Quota = (typeof QUOTAS)[number];
export type Quotas = Record<Quota, number>;
export type Defaults = Quotas & { plan: string; jailEnabled: boolean; allowedModules: string[] };
export type Account = Quotas & {
  id: number; username: string; displayName?: string | null; email?: string | null; plan: string; status: string; tenantGroup?: string; homeRoot?: string; allowedModules?: string[]; jailEnabled?: boolean;
  templateId?: string | null; policyState?: string | null; notes?: string | null; expiresAt?: string | null; createdAt?: string; updatedAt?: string;
};
export type Counts = { active?: number; suspended?: number; terminated?: number };
export type Surface = { module: string; label: string; sidebar: string[]; views: string[]; actions: string[] };
export type PolicyCatalog = { modules: Surface[]; commandGroups: string[]; descriptions?: Record<string, string>; actionMetadata?: Record<string, { adminOnly?: boolean }> };
export type Policy = {
  version?: number; sidebar: string[]; views: string[]; actions: string[];
  fileAccess: { allowAll: boolean; allowPaths: string[]; denyPaths: string[]; readOnlyPaths: string[]; defaultPath: string | null };
  commandPolicy: { allowAll: boolean; groups: string[]; allowCommands: string[]; denyCommands: string[] };
};
export type Plan = { id: string; revision: number; name: string; permissions: Policy; limits: Record<string, number>; security: PlanSecurity };
export type PlanSecurity = { shell: string; maxTerminalSessions: number; commandTimeoutSeconds: number; sessionHours: number; requireMfa: boolean; mailTargetIds: string[] };

export const HOSTING_DEFAULTS: Defaults = { plan: "basic", diskQuotaMb: 10240, bandwidthQuotaMb: 102400, maxDomains: 10, maxEmailAccounts: 20, maxDatabases: 0, maxSubUsers: 0, jailEnabled: false, allowedModules: [] };
export const toggle = (items: string[], id: string, on: boolean) => on ? [...new Set([...items, id])] : items.filter(item => item !== id);
export const cleanLines = (lines: string[]) => lines.map(line => line.trim()).filter(Boolean);
const PAGE = 100;

/** Every account, in the largest pages the server serves, so filters and order cover all of them. */
export async function readAccounts(panelId: string, token: string): Promise<{ rows: Account[]; total: number; counts: Counts } | { error: string; guardCode: GatewayGuardCode | null }> {
  const rows = new Map<number, Account>();
  let total = 0, counts: Counts = {};
  for (let page = 1; ; page++) {
    const response = await callServerApi(panelId, token, "GET", `/api/hosting/accounts?page=${page}&limit=${PAGE}`);
    const body = response.data as { ok?: boolean; error?: string; data?: Account[]; total?: number; counts?: Counts } | undefined;
    if (!response.ok || body?.ok === false || !Array.isArray(body?.data)) return { error: response.error ?? body?.error ?? "", guardCode: (response.code as GatewayGuardCode | undefined) ?? null };
    const known = rows.size;
    for (const account of body.data) rows.set(account.id, account);
    total = body.total ?? rows.size; counts = body.counts ?? {};
    // No new rows: the list changed while it was being read.
    if (rows.size >= total || rows.size === known) return { rows: [...rows.values()], total, counts };
  }
}

// ── Account form ───────────────────────────────────────────────────────────
export type AccountForm = Record<Quota, string> & { username: string; password: string; displayName: string; email: string; templateId: string; plan: string; expiresAt: string; allowedModules: string[]; jailEnabled: boolean; notes: string };
export function accountForm(account: Account | null, defaults: Defaults): AccountForm {
  const source = account ?? defaults;
  return {
    ...(Object.fromEntries(QUOTAS.map(key => [key, String(source[key] ?? 0)])) as Record<Quota, string>),
    username: account?.username ?? "", password: "", displayName: account?.displayName ?? "", email: account?.email ?? "", templateId: account?.templateId ?? "", plan: source.plan,
    expiresAt: account?.expiresAt ? account.expiresAt.slice(0, 10) : "", allowedModules: [...(source.allowedModules ?? [])], jailEnabled: source.jailEnabled === true, notes: account?.notes ?? "",
  };
}
const MIN: Quotas = { diskQuotaMb: 256, bandwidthQuotaMb: 1024, maxDomains: 1, maxEmailAccounts: 1, maxDatabases: 0, maxSubUsers: 0 };
/** Limits of a quota; a plan sets the maximum of the account. */
export const quotaRange = (key: Quota, plan?: Plan) => key === "bandwidthQuotaMb" || !plan ? { min: MIN[key], max: Infinity } : { min: key === "diskQuotaMb" ? 256 : 0, max: plan.limits[key] ?? Infinity };
export const withPlan = (form: AccountForm, plan?: Plan): AccountForm => !plan ? { ...form, templateId: "" } : {
  ...form, templateId: plan.id, jailEnabled: plan.security.shell === "jailed",
  ...Object.fromEntries(QUOTAS.filter(key => key !== "bandwidthQuotaMb").map(key => [key, String(plan.limits[key] ?? 0)])),
};
/** The first field with a wrong value, and the tab that holds it. */
export function accountProblem(form: AccountForm, creating: boolean, plan?: Plan): { tab: "account" | "resources"; field: "username" | "password" | Quota } | null {
  if (creating && !/^[a-z][a-z0-9_-]{2,31}$/.test(form.username.trim())) return { tab: "account", field: "username" };
  if (creating && form.password.length < 8) return { tab: "account", field: "password" };
  const field = QUOTAS.find(key => { const value = Number(form[key]), { min, max } = quotaRange(key, plan); return !form[key].trim() || !Number.isInteger(value) || value < min || value > max; });
  return field ? { tab: "resources", field } : null;
}
/** Same body as the web: a linked plan decides the modules and the shell, so they are not sent. */
export function accountBody(form: AccountForm, creating: boolean): Record<string, unknown> {
  const displayName = form.displayName.trim(), email = form.email.trim(), notes = form.notes.trim();
  return {
    ...(displayName ? { displayName } : {}), ...(email ? { email } : {}), plan: form.plan,
    ...Object.fromEntries(QUOTAS.map(key => [key, Number(form[key])])),
    ...(form.templateId ? { templateId: form.templateId } : { allowedModules: form.allowedModules, jailEnabled: form.jailEnabled }),
    ...(notes ? { notes } : {}), ...(form.expiresAt ? { expiresAt: `${form.expiresAt}T00:00:00.000Z` } : {}),
    ...(creating ? { username: form.username.trim(), password: form.password } : {}),
  };
}

// ── Plans ──────────────────────────────────────────────────────────────────
export const PLAN_LIMITS: [string, string, number, number][] = [
  ["diskQuotaMb", "Disco (MB)", 256, 10_000_000], ["maxDomains", "Dominios", 0, 100_000], ["maxEmailAccounts", "Cuentas de correo", 0, 100_000], ["maxDatabases", "Bases de datos", 0, 100_000],
  ["maxSubUsers", "Subusuarios", 0, 10_000], ["cpuPercent", "CPU (%)", 1, 10_000], ["memoryMb", "RAM (MB)", 64, 1_048_576], ["maxProcesses", "Procesos", 8, 65_536],
];
export const PLAN_SECURITY: [string, string, number, number][] = [["maxTerminalSessions", "Terminales por cuenta", 1, 20], ["commandTimeoutSeconds", "Tiempo máximo del comando (s)", 1, 3600], ["sessionHours", "Duración de sesión (h)", 0.1, 720]];
export type PlanForm = { id: string | null; revision: number; name: string; permissions: Policy; numbers: Record<string, string>; shell: string; requireMfa: boolean; mailTargetIds: string[] };
export function planForm(plan: Plan | null): PlanForm {
  const limits = plan?.limits ?? { diskQuotaMb: 10240, maxDomains: 10, maxEmailAccounts: 20, maxDatabases: 5, maxSubUsers: 10, cpuPercent: 100, memoryMb: 1024, maxProcesses: 128 };
  const security = plan?.security ?? { shell: "disabled", maxTerminalSessions: 2, commandTimeoutSeconds: 120, sessionHours: 24, requireMfa: false, mailTargetIds: [] };
  return {
    id: plan?.id ?? null, revision: plan?.revision ?? 0, name: plan?.name ?? "", shell: security.shell, requireMfa: security.requireMfa, mailTargetIds: security.mailTargetIds,
    permissions: plan?.permissions ?? { sidebar: [], views: [], actions: [], fileAccess: { allowAll: false, allowPaths: ["."], denyPaths: [], readOnlyPaths: [], defaultPath: "." }, commandPolicy: { allowAll: false, groups: [], allowCommands: [], denyCommands: [] } },
    numbers: Object.fromEntries([...PLAN_LIMITS.map(([key]) => [key, String(limits[key] ?? "")]), ...PLAN_SECURITY.map(([key]) => [key, String((security as unknown as Record<string, unknown>)[key] ?? "")])]),
  };
}
/** Modules whose actions only an administrator may use cannot be given to a plan. */
export const planSurfaces = (catalog: PolicyCatalog) => catalog.modules.filter(surface => surface.module !== "admin" && !(surface.actions.length > 0 && surface.actions.every(id => catalog.actionMetadata?.[id]?.adminOnly)));
/** The label of the first wrong number, or null. */
export const planProblem = (form: PlanForm): string | null => [...PLAN_LIMITS, ...PLAN_SECURITY].find(([key, , min, max]) => { const value = Number(form.numbers[key].replace(",", ".")); return !form.numbers[key].trim() || !Number.isFinite(value) || value < min || value > max || (key !== "sessionHours" && !Number.isInteger(value)); })?.[1] ?? null;
export function planBody(form: PlanForm, catalog: PolicyCatalog) {
  const surfaces = planSurfaces(catalog), { fileAccess, commandPolicy } = form.permissions, value = (key: string) => Number(form.numbers[key].replace(",", "."));
  const granted = (field: "sidebar" | "views" | "actions") => { const offered = new Set(surfaces.flatMap(surface => surface[field])); return [...new Set(form.permissions[field])].filter(id => offered.has(id) && !(field === "actions" && catalog.actionMetadata?.[id]?.adminOnly)); };
  return {
    name: form.name.trim(),
    permissions: {
      version: 2, sidebar: granted("sidebar"), views: granted("views"), actions: granted("actions"),
      fileAccess: { allowAll: false, defaultPath: fileAccess.defaultPath?.trim() || null, allowPaths: cleanLines(fileAccess.allowPaths), denyPaths: cleanLines(fileAccess.denyPaths), readOnlyPaths: cleanLines(fileAccess.readOnlyPaths) },
      commandPolicy: { allowAll: false, groups: commandPolicy.groups, allowCommands: cleanLines(commandPolicy.allowCommands), denyCommands: cleanLines(commandPolicy.denyCommands) },
    },
    limits: Object.fromEntries(PLAN_LIMITS.map(([key]) => [key, value(key)])),
    security: { shell: form.shell, requireMfa: form.requireMfa, mailTargetIds: cleanLines(form.mailTargetIds), ...Object.fromEntries(PLAN_SECURITY.map(([key]) => [key, value(key)])) },
    ...(form.id ? { expectedRevision: form.revision } : {}),
  };
}
