import { useEffect, useState } from "react";
import { luxAssistantProxy } from "../../api/client";
import type { AvatarConfig } from "../../components/assistant-settings/types";
import { projectScopeIds, rootProjectId, type ProjectNode } from "./project-scope";

type Assignment = { jobTitle?: string | null } | null;
export type ProjectAgent = {
  id: string; name: string; description?: string; roleId?: string | null; teamId?: string | null; avatarConfig?: AvatarConfig;
  context?: { projectId?: string; membership?: string; effectiveAssignment?: Assignment; effectiveConfig?: { roleId?: string | null } | null } | null;
  capabilities?: { canExecute?: boolean } | null;
};
export type AgentRoleName = { id: string; name: string };

const assigned = (agent: ProjectAgent, projectId: string) => agent.context?.projectId === projectId && (agent.context.membership === "direct" || agent.context.membership === "inherited");

/** Same rule as the web selector: members of this project that may run. */
export function projectAgents(agents: ProjectAgent[], projectId: string, leaderId?: string | null): ProjectAgent[] {
  return agents.filter(agent => assigned(agent, projectId) && agent.capabilities?.canExecute === true)
    .sort((a, b) => Number(b.id === leaderId) - Number(a.id === leaderId) || a.name.localeCompare(b.name));
}
/** Agents that no longer run here but still own history in the project. */
export function historicalAgents(agents: ProjectAgent[], projectId: string, currentId?: string | null, counts: Record<string, number> = {}): ProjectAgent[] {
  const members = new Set(projectAgents(agents, projectId).map(agent => agent.id));
  return agents.filter(agent => !members.has(agent.id) && (agent.id === currentId || (counts[agent.id] ?? 0) > 0 || assigned(agent, projectId) ||
    (agent.context?.projectId === projectId && agent.context.membership === "removed")));
}
export function agentRoleLabel(agent: ProjectAgent, roles: AgentRoleName[], leaderId: string | null | undefined, labels: { leader: string; agent: string }): string {
  const roleId = agent.context?.effectiveConfig?.roleId ?? agent.roleId;
  return agent.context?.effectiveAssignment?.jobTitle || roles.find(role => role.id === roleId)?.name || (agent.id === leaderId ? labels.leader : labels.agent);
}

const list = <T,>(value: Record<string, T[] | undefined> | T[] | null, ...keys: string[]): T[] | null =>
  value == null ? null : Array.isArray(value) ? value : keys.map(key => value[key]).find(Array.isArray) ?? [];

export function useProjectTeam(panelId: string, token: string, projectId: string | null | undefined, revision?: number) {
  const [state, setState] = useState<{ key: string; agents: ProjectAgent[]; roles: AgentRoleName[]; failed: boolean } | null>(null);
  const key = `${panelId}:${projectId}`;
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    void Promise.all([
      luxAssistantProxy<{ agents?: ProjectAgent[]; items?: ProjectAgent[] } | ProjectAgent[]>(panelId, token, "GET", `/api/ai/agents?contextProjectId=${encodeURIComponent(projectId)}`),
      luxAssistantProxy<{ roles?: AgentRoleName[] } | AgentRoleName[]>(panelId, token, "GET", "/api/ai/agent-roles"),
    ]).then(([agents, roles]) => {
      if (!live) return;
      const rows = list<ProjectAgent>(agents as never, "agents", "items");
      // A failed refresh keeps the team already on screen.
      setState(previous => !rows && previous?.key === key ? previous : { key, agents: rows ?? [], roles: list<AgentRoleName>(roles as never, "roles") ?? [], failed: !rows });
    });
    return () => { live = false; };
  }, [panelId, token, projectId, revision, key]);
  const current = state?.key === key ? state : null;
  return { agents: current?.agents ?? [], roles: current?.roles ?? [], loading: !!projectId && !current, failed: current?.failed ?? false };
}

export type AgentShortcutState = "available" | "running" | "waiting" | "failed" | "done";
type ActivityRow = { id: string; agentId?: string | null; unreviewed?: boolean; unreadCount?: number; running?: boolean; pendingPermission?: boolean; lastReplyState?: "waiting" | "failed" | "done" };
export function summarizeAgentActivity(rows: ActivityRow[]): Map<string, { state: AgentShortcutState; unreadCount: number }> {
  const summary = new Map<string, { state: AgentShortcutState; unreadCount: number }>();
  const priority: Record<AgentShortcutState, number> = { available: 0, done: 1, failed: 2, running: 3, waiting: 4 };
  for (const row of rows) {
    if (!row.agentId) continue;
    const previous = summary.get(row.agentId) ?? { state: "available" as const, unreadCount: 0 };
    const unreadCount = row.unreviewed ? Math.max(0, row.unreadCount ?? 1) : 0;
    const state: AgentShortcutState = row.pendingPermission ? "waiting" : row.running ? "running" : row.lastReplyState === "waiting" ? "waiting" : unreadCount > 0 ? row.lastReplyState ?? "done" : "available";
    summary.set(row.agentId, { state: priority[state] > priority[previous.state] ? state : previous.state, unreadCount: previous.unreadCount + unreadCount });
  }
  return summary;
}

type TeamProject = ProjectNode & { teamId?: string | null };
/** Live state of the agents of a project tree, refreshed every ten seconds while visible. */
export function useAgentActivity(panelId: string, token: string, projectId: string, projects: TeamProject[], agents: ProjectAgent[], enabled: boolean) {
  const [state, setState] = useState<{ key: string; rows: ActivityRow[]; error: boolean } | null>(null);
  const root = rootProjectId(projectId, projects) ?? projectId;
  const scope = projectScopeIds(root, projects).sort().join(","), ids = agents.map(agent => agent.id).sort().join(",");
  // Old chats without a project only count for agents whose team has one single root project.
  const legacy = agents.filter(agent => {
    const roots = agent.teamId ? projects.filter(project => !project.parentId && project.teamId === agent.teamId) : [];
    return roots.length === 1 && roots[0]!.id === root;
  }).map(agent => agent.id).sort().join(",");
  const key = [panelId, scope, ids, legacy].join("|");
  useEffect(() => {
    if (!enabled || !ids) return;
    let live = true, pending = false;
    const read = async (projectIds: string, agentIds: string) => {
      const reply = await luxAssistantProxy<{ activity?: ActivityRow[] }>(panelId, token, "GET", `/api/ai/conversations?includeActivity=1&withAgent=1&limit=1&projectIds=${encodeURIComponent(projectIds)}&agentIds=${encodeURIComponent(agentIds)}`);
      if (!Array.isArray(reply?.activity)) throw new Error("activity");
      return reply.activity;
    };
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const rows = (await Promise.all([read(scope, ids), ...(legacy ? [read("none", legacy)] : [])])).flat();
        if (live) setState({ key, rows: [...new Map(rows.map(row => [row.id, row])).values()], error: false });
      } catch { if (live) setState({ key, rows: [], error: true }); }
      finally { pending = false; }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 10_000);
    return () => { live = false; clearInterval(timer); };
  }, [key, token, enabled]);
  const current = state?.key === key ? state : null;
  return { activity: summarizeAgentActivity(current?.rows ?? []), loading: !current, error: current?.error ?? false };
}
