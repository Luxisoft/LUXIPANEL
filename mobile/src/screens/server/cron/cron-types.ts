/** Types, constants and pure rules of the Cron module (no React). */
export const GUARDS = ["NO_CREDENTIALS", "FINGERPRINT_PENDING", "PANEL_UNAVAILABLE", "DIRECT_AUTH_REQUIRED"];

export const PROVIDER_LABELS: Record<string, string> = {
  claude: "Claude (Anthropic)", codex: "Codex (OpenAI)", gemini: "Gemini (Google)", deepseek: "DeepSeek", minimax: "MiniMax",
};
export const PROVIDER_MODELS: Record<string, string[]> = {
  claude: ["claude-opus-5-6", "claude-sonnet-5-6", "claude-fable-5-2", "claude-haiku-5-5"],
  codex: ["gpt-6-astra", "gpt-6-sol", "gpt-6-luna"],
  gemini: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-pro-preview", "gemini-3.7-flash"],
  deepseek: ["deepseek-flash", "deepseek-v4-pro"],
  minimax: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
};
export const PROVIDER_OPTIONS = Object.keys(PROVIDER_MODELS).map(value => ({ value, label: PROVIDER_LABELS[value] }));

/** A crontab line. Fields may be missing on older panels. */
export type CronJob = { id: string; schedule?: string; command?: string; comment?: string | null; enabled?: boolean; managed?: boolean; user?: string; nextRuns?: string[] };
export type CronAiJob = {
  id: string; name?: string; schedule?: string; prompt?: string; rules?: string; ruleIds?: string[]; providerId?: string; model?: string; agentId?: string | null;
  projectPath?: string | null; projectPaths?: string[]; nextJobId?: string | null; agentMode?: "single" | "multi"; category?: string; tags?: string[];
  notifyOwner?: boolean; notifyEmails?: string[]; requireApproval?: boolean; enabled?: boolean; running?: boolean;
  lastStatus?: string | null; lastRunAt?: string | null; createdAt?: string;
};
export type CronStatus = { installed?: boolean; service?: { unit?: string | null; active?: boolean }; wrapper?: boolean };
export type DaemonAction = "install" | "enable" | "disable";
/** The panel answers HTTP 200 with `ok:false` when sudo asks for a password. */
export type DaemonEnvelope = { ok?: boolean; code?: string; error?: string; data?: { code?: string; output?: string } };
export type AgentTagPreset = { name: string; category: string };
export type AgentRulePreset = { id?: string; title: string; text: string };
export type AgentPresets = { categories: string[]; tags: AgentTagPreset[]; rules: AgentRulePreset[] };
export type CronRun = { file?: string; startedAt?: string | null; finishedAt?: string | null; exitCode?: number | null; durationMs?: number | null; running?: boolean };
export type SavedAgent = { id: string; name: string; providerId?: string; model?: string };
export type CronProject = { path: string; name?: string; branch?: string };

export const jobActive = (job: CronJob) => job.enabled !== false;
export const jobName = (job: CronJob) => job.comment || job.command || job.id;
export const agentRunning = (agent: CronAiJob) => agent.running === true || agent.lastStatus === "running";
export const agentPaths = (agent: CronAiJob) => agent.projectPaths?.length ? agent.projectPaths : agent.projectPath ? [agent.projectPath] : [];
export const uniqueSorted = (values: (string | undefined | null)[]) => [...new Set(values.filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b));

export const matchesJob = (job: CronJob, query: string) => {
  const needle = query.trim().toLowerCase();
  return !needle || [job.comment, job.command, job.schedule, job.id].some(value => String(value ?? "").toLowerCase().includes(needle));
};
export const userQuery = (user: string) => user ? `?user=${encodeURIComponent(user)}` : "";

export type AgentFilters = { category: string; tag: string; project: string; mode: string; schedule: string; chain: string; status: string; sort: string; text: string };
export const NO_AGENT_FILTERS: AgentFilters = { category: "", tag: "", project: "", mode: "", schedule: "", chain: "", status: "", sort: "created", text: "" };

export function filterAgents(agents: CronAiJob[], filters: AgentFilters): CronAiJob[] {
  const text = filters.text.trim().toLowerCase();
  const rows = agents.filter(agent => {
    if (filters.category && (agent.category || "") !== filters.category) return false;
    if (filters.tag && !agent.tags?.includes(filters.tag)) return false;
    if (filters.project && !agentPaths(agent).includes(filters.project)) return false;
    if (filters.mode && (agent.agentMode === "multi") !== (filters.mode === "multi")) return false;
    if (filters.schedule && !!agent.schedule !== (filters.schedule === "scheduled")) return false;
    if (filters.chain && !!agent.nextJobId !== (filters.chain === "chained")) return false;
    const status = { enabled: agent.enabled !== false, paused: agent.enabled === false, running: agentRunning(agent), ok: agent.lastStatus === "ok", error: agent.lastStatus === "error", never: !agent.lastRunAt }[filters.status];
    if (status === false) return false;
    return !text || [agent.name, agent.providerId, PROVIDER_LABELS[agent.providerId ?? ""], agent.model, agent.category, agent.schedule, agent.prompt, agent.rules, agent.lastStatus,
      agents.find(item => item.id === agent.nextJobId)?.name, ...(agent.tags ?? []), ...agentPaths(agent)].some(value => String(value ?? "").toLowerCase().includes(text));
  });
  if (filters.sort === "name") return rows.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const field = filters.sort === "lastrun" ? "lastRunAt" : "createdAt";
  return rows.sort((a, b) => (b[field] || "").localeCompare(a[field] || ""));
}

/** Tags offered for a category: its saved ones and those already used by agents. */
export const tagNamesFor = (category: string, presets: AgentPresets, agents: CronAiJob[]) => uniqueSorted([
  ...presets.tags.filter(tag => !category || tag.category === category).map(tag => tag.name),
  ...agents.filter(agent => !category || agent.category === category).flatMap(agent => agent.tags ?? []),
]);

export type BulkDraft = { category: string; tags: string[]; mode: string; projects: string[]; clearProjects: boolean; provider: string; model: string };
export const NO_BULK: BulkDraft = { category: "", tags: [], mode: "", projects: [], clearProjects: false, provider: "", model: "" };
export const DEFAULT_MODEL = "__default";
export function bulkPatch(draft: BulkDraft): Record<string, unknown> {
  return {
    ...(draft.category ? { category: draft.category } : {}), ...(draft.tags.length ? { tags: draft.tags } : {}), ...(draft.mode ? { agentMode: draft.mode } : {}),
    ...(draft.clearProjects ? { projectPaths: [] } : draft.projects.length ? { projectPaths: draft.projects } : {}),
    ...(draft.provider ? { providerId: draft.provider } : {}), ...(draft.model ? { model: draft.model === DEFAULT_MODEL ? "" : draft.model } : {}),
  };
}

export function readPresets(value: Partial<AgentPresets> | null | undefined): AgentPresets {
  return {
    categories: (value?.categories ?? []).filter(category => typeof category === "string"),
    tags: ((value?.tags ?? []) as (AgentTagPreset | string)[]).map(tag => typeof tag === "string" ? { name: tag, category: "" } : { name: tag?.name ?? "", category: tag?.category ?? "" }).filter(tag => tag.name),
    rules: (value?.rules ?? []).map(rule => ({ ...(rule.id ? { id: rule.id } : {}), title: rule.title ?? "", text: rule.text ?? "" })),
  };
}
/** The PUT replaces the document, so a half-written rule must never be saved as missing. */
export const presetsComplete = (presets: AgentPresets) => presets.rules.every(rule => rule.title.trim() && rule.text.trim());
