import { expect, it, vi } from "vitest";
vi.mock("react-native", () => ({}));
vi.mock("../../assistant-settings/types", () => ({}));
import type { AssistantAgent, AssistantProject } from "../../assistant-settings/types";
import { filterProjectAgents } from "./project-agents";
import { isProjectPathWithinRoot, mayReparent, rankForInsertion } from "./project-hierarchy";

const project = (id: string, parentId: string | null, path: string, sortOrder?: number) => ({ id, title: id, parentId, path, sortOrder }) as AssistantProject;
const all = [project("root", null, "/srv"), project("a", "root", "/srv/a", 0), project("b", "root", "/srv/b", 1024), project("c", "a", "/srv/a/c")];

it("only nests a project inside its own tree and folder", () => {
  expect(mayReparent(all[3], all[0], all[0], all)).toBe(true);
  expect(mayReparent(all[3], all[2], all[0], all)).toBe(false);
  expect(mayReparent(all[1], all[3], all[0], all)).toBe(false);
  expect(isProjectPathWithinRoot("/srv/ab", "/srv/a")).toBe(false);
});
it("moves a project with a single position", () => {
  expect(rankForInsertion(all[2], "root", "a", all)).toBe(-1024);
  expect(rankForInsertion(all[1], "root", null, all)).toBe(2048);
});
it("separates the agents of the project from the rest", () => {
  const agent = (id: string, membership: string, extra = {}) => ({ id, name: id, description: "", context: { projectId: "root", membership }, ...extra }) as AssistantAgent;
  const agents = [agent("Raúl", "direct", { roleId: "dev" }), agent("Ana", "inherited"), agent("Leo", "none")];
  const names = (filters: object) => filterProjectAgents(agents, { query: "", role: "", assigned: true, ...filters }, "root").map(item => item.id);
  expect(names({})).toEqual(["Raúl", "Ana"]);
  expect(names({ query: "raul" })).toEqual(["Raúl"]);
  expect(names({ role: "dev" })).toEqual(["Raúl"]);
  expect(names({ assigned: false })).toEqual(["Leo"]);
});
