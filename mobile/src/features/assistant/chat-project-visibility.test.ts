import { expect, it, vi } from "vitest";
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => undefined } }));
vi.mock("../../lib/session-claims", () => ({ sessionClaims: () => ({ username: "u" }) }));
import { visibleChatProjects } from "./chat-project-visibility";
it("lists root projects, skips hidden ones and keeps the one in use", () => {
  const projects = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "a1", parentId: "a" }];
  expect(visibleChatProjects(projects, ["b", "c"], "c").map(project => project.id)).toEqual(["a", "c"]);
});
