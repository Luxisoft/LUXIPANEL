import { invalidateAssistantReads } from "../../../api/client/assistant";
import { userRequest } from "../../../api/serverUserApi";
import type { AgentAssignmentPayload, AssistantAgent, AssistantProject, AssistantProjectGraphIndex, AssistantProjectServer, StructureProviderId } from "../../assistant-settings/types";

export const STRUCTURE_PROVIDERS: { id: StructureProviderId; label: string; rootDoc: string }[] = [
  { id: "claude", label: "Claude Code", rootDoc: "CLAUDE.md" },
  { id: "codex", label: "Codex (OpenAI)", rootDoc: "AGENTS.md" },
  { id: "gemini", label: "Gemini CLI", rootDoc: "GEMINI.md" },
];
export type ContextDocument = { rel: string; content: string; revision: string; needsMigration: boolean; storagePath: string; provider: StructureProviderId };
export type StructureNode = { rel: string; type: "file" | "dir"; description: string; present: boolean; core: boolean; editable: boolean };
export type Structure = { provider: StructureProviderId; path: string; hint: string; rootDoc: string; nodes: StructureNode[] };
export type SnippetOptions = { categories: { id: number; name: string }[]; tags: { id: number; categoryId: number; name: string }[] };
/** What is sent when a project is created or changed. */
export type ProjectPatch = Omit<Partial<AssistantProject>, "id"> & { graphIndexEnabled?: boolean; expectedPath?: string; teamName?: string; leaderName?: string; creationKey?: string };

/** Projects of one server. Every failure is thrown with the reason the server gives. */
export function projectApi(panelId: string) {
  const get = <T,>(path: string) => userRequest<T>(panelId, "GET", path);
  const send = async <T,>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) => {
    try { return await userRequest<T>(panelId, method, path, body); } finally { invalidateAssistantReads(); }
  };
  const at = (id: string, rest = "") => `/api/ai/projects/${encodeURIComponent(id)}${rest}`;
  const assignment = (id: string, projectId: string) => `/api/ai/agents/${encodeURIComponent(id)}/assignments/${encodeURIComponent(projectId)}`;
  return {
    panelId,
    list: async () => (await get<{ projects: AssistantProject[] }>("/api/ai/projects")).projects,
    create: async (data: ProjectPatch) => (await send<{ project: AssistantProject }>("POST", "/api/ai/projects", data)).project,
    update: async (id: string, data: ProjectPatch) => (await send<{ project: AssistantProject }>("PATCH", at(id), data)).project,
    remove: (id: string) => send("DELETE", at(id)),
    context: async (id: string) => (await get<{ document: ContextDocument }>(at(id, "/context-document"))).document,
    saveContext: async (id: string, content: string, revision: string) => (await send<{ document: ContextDocument }>("PUT", at(id, "/context-document"), { content, revision })).document,
    graphAvailable: async () => !!(await get<{ available?: boolean }>("/api/ai/graph/status")).available,
    graph: async (id: string) => (await get<{ graphIndex?: AssistantProjectGraphIndex | null }>(at(id, "/graph-index"))).graphIndex ?? null,
    startGraph: (id: string) => send("POST", at(id, "/graph-index"), {}),
    servers: async (): Promise<(AssistantProjectServer & { active?: boolean })[]> => {
      const rows = await get<(AssistantProjectServer & { active?: boolean })[]>("/api/servers");
      return Array.isArray(rows) ? rows : [];
    },
    snippets: async () => {
      const catalog = await get<SnippetOptions>("/api/terminal/snippets");
      if (!Array.isArray(catalog?.categories) || !Array.isArray(catalog.tags)) throw new Error("snippets");
      return catalog;
    },
    structure: async (id: string) => (await get<{ structure: Structure }>(at(id, "/structure"))).structure,
    scaffold: (id: string, rels: string[]) => send<{ created: string[] }>("POST", at(id, "/structure/scaffold"), { rels }),
    readFile: async (id: string, rel: string) => (await get<{ content: string }>(at(id, `/structure/file?rel=${encodeURIComponent(rel)}`))).content,
    writeFile: (id: string, rel: string, content: string) => send("PUT", at(id, "/structure/file"), { rel, content }),
    improve: async (id: string, rel: string, content: string, providerId: string) => (await send<{ improved: string }>("POST", at(id, "/structure/improve"), { rel, content, providerId })).improved,
    agents: async (projectId: string) => (await get<{ agents: AssistantAgent[] }>(`/api/ai/agents?contextProjectId=${encodeURIComponent(projectId)}`)).agents,
    assign: (id: string, projectId: string, data: AgentAssignmentPayload) => send("PUT", assignment(id, projectId), data),
    unassign: (id: string, projectId: string) => send("DELETE", assignment(id, projectId)),
  };
}
export type ProjectApi = ReturnType<typeof projectApi>;
