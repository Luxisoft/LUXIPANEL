// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import { lightTokens } from "../../theme/colors";

const member = (id: string, name: string, projectId = "p1", membership = "direct", canExecute = true) =>
  ({ id, name, context: { projectId, membership }, capabilities: { canExecute } });
const mocks = vi.hoisted(() => ({
  session: { projectId: "p1", agentId: null, agentName: null } as { projectId: string | null; agentId: string | null; agentName: string | null },
  read: vi.fn(), newConversation: vi.fn(), patchSession: vi.fn(),
}));
vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../features/app/Ti", () => ({ Ti: "Ti" }));
vi.mock("../../api/client", () => ({ luxAssistantProxy: mocks.read }));
vi.mock("../../components/ui/Select", () => ({ Select: "Select" }));
vi.mock("../../features/assistant/chat-controller", () => ({ chatController: { newConversation: mocks.newConversation } }));
vi.mock("../../features/assistant/chat-store", () => ({ chatStore: { patchSession: mocks.patchSession } }));
vi.mock("../../features/assistant/hooks", () => ({ useAssistantSession: () => mocks.session }));
import { WorkspaceAgentSelect } from "./WorkspaceAgentSelect";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.clearAllMocks(); mocks.session = { projectId: "p1", agentId: null, agentName: null }; });
const props = { panelId: "server", token: "session", language: "es", colors: lightTokens, leaderId: "z" };
const render = async () => act(async () => { tree = create(<WorkspaceAgentSelect {...props}/>); });

it("lists the project team with its leader first and starts a chat with the chosen agent", async () => {
  mocks.read.mockImplementation(async (...args: any[]) => args[3].endsWith("agent-roles") ? { roles: [] } : { agents: [member("a", "Ana"), member("z", "Zoe"), member("x", "Otro", "p2"), member("n", "Sin permiso", "p1", "direct", false), member("e", "Externo", "p1", "none")] });
  await render();
  expect(mocks.read).toHaveBeenCalledWith("server", "session", "GET", "/api/ai/agents?contextProjectId=p1");
  const select = tree!.root.findByType("Select" as any);
  expect(select.props.options.map((option: any) => option.label)).toEqual(["Todos los agentes", "[Líder] Zoe", "[Agente] Ana", "Sin permiso · Histórico: no disponible para nuevos chats"]);
  await act(async () => select.props.onChange(""));
  expect(mocks.newConversation).not.toHaveBeenCalled();
  await act(async () => select.props.onChange("a"));
  expect(mocks.newConversation).toHaveBeenCalledWith("server", { projectId: "p1" });
  expect(mocks.patchSession).toHaveBeenCalledWith("server", { agentId: "a", agentName: "Ana" });
});

it("keeps the running agent selectable even when it left the team", async () => {
  mocks.session = { projectId: "p1", agentId: "old", agentName: "Antiguo" };
  mocks.read.mockResolvedValue({ agents: [member("a", "Ana")] });
  await render();
  expect(tree!.root.findByType("Select" as any).props).toMatchObject({ value: "old" });
  expect(tree!.root.findByType("Select" as any).props.options[1]).toEqual({ value: "old", label: "Antiguo" });
});

it("leaves the space empty and reads nothing without an active project", async () => {
  mocks.session = { projectId: null, agentId: null, agentName: null };
  await render();
  expect(mocks.read).not.toHaveBeenCalled();
  expect(tree!.root.findAllByType("Select" as any)).toHaveLength(0);
});
