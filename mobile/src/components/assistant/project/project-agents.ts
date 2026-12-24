import type { AssistantAgent } from "../../assistant-settings/types";

const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase().trim();
export const assignedInProject = (agent: AssistantAgent, projectId: string) =>
  agent.context?.projectId === projectId && (agent.context.membership === "direct" || agent.context.membership === "inherited");

export function filterProjectAgents(agents: AssistantAgent[], { query, role, assigned }: { query: string; role: string; assigned: boolean }, projectId: string): AssistantAgent[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return agents.filter(agent => {
    const text = fold([agent.name, agent.description, agent.specialty, ...(agent.technologies ?? [])].join(" "));
    return assignedInProject(agent, projectId) === assigned && words.every(word => text.includes(word))
      && (!role || (agent.context?.effectiveConfig?.roleId ?? agent.roleId) === role);
  });
}
