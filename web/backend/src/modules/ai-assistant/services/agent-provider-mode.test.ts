// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantConfig, AssistantProviderId } from "../models/assistant-config.types.js";
import type { AssistantAgent } from "../models/assistant-agent.types.js";
import type { AgentEvent } from "./providers/provider.types.js";
import type { Executor } from "../../../shared/executor/index.js";
import type { SessionUser } from "../../../shared/types/index.js";
import { PROVIDER_IDS } from "../models/assistant-config.types.js";

const state = vi.hoisted(() => ({
  config: {} as AssistantConfig,
  agent: {} as AssistantAgent,
  role: null as { canSpawnChats: boolean; name: string; description: string; systemPrompt: string } | null,
  events: [{ type: "done" }] as AgentEvent[],
  history: [] as Array<{ role: string; provider?: string; content: string }>,
  run: vi.fn(),
}));
vi.mock("./agent-context.service.js", () => ({
  resolveAgentContext: async () => ({ agent: state.agent, role: state.role, projectId: null, ancestors: [], contextProjects: [] }),
  scopedAgents: async (_e: unknown, agents: AssistantAgent[]) => agents,
}));
vi.mock("../repositories/assistant-config.repository.js", () => ({ assistantConfigRepository: { load: async () => state.config } }));
vi.mock("../repositories/conversations.repository.js", () => ({ conversationsRepository: { getMeta: async () => ({ approvalMode: "auto", provider: "codex", effort: "low" }), messages: async () => ({ items: state.history }) } }));
vi.mock("../repositories/agents.repository.js", () => ({ agentsRepository: { list: async () => [state.agent, {
  id: "worker", parentAgentId: "leader", name: "Specialist", description: "", providerId: "codex", model: "gpt-6-astra",
  allowedTools: null, projectIds: [], projectPaths: [],
}] } }));
vi.mock("../repositories/agent-roles.repository.js", () => ({ agentRolesRepository: { list: async () => [] } }));
vi.mock("../repositories/projects.repository.js", () => ({ projectsRepository: { list: async () => [] } }));
vi.mock("../repositories/assistant-audit.repository.js", () => ({ assistantAuditRepository: { append: vi.fn() } }));
vi.mock("../repositories/assistant-skills.repository.js", () => ({ assistantSkillsRepository: { load: async () => ({}) } }));
vi.mock("./assistant-skills.service.js", () => ({ assistantSkillsService: { resolveFromMap: () => ({ isEnabled: () => false, promptBlocks: () => "" }) } }));
vi.mock("./providers/cli/cli-sudo-askpass.js", () => ({ hasSudoCredential: async () => false }));
vi.mock("./assistant-modules.service.js", () => ({ assistantModulesService: { permittedTools: async () => [] } }));
vi.mock("./agent-run-registry.js", () => ({ agentRunRegistry: { setApproval: vi.fn() } }));
// Exercise the real dispatcher and factory; stop at the transport boundary so
// these billing regressions never invoke a paid provider or a local CLI.
vi.mock("./providers/provider-factory.js", async importOriginal => {
  const actual = await importOriginal<typeof import("./providers/provider-factory.js")>();
  return { ...actual, buildProvider: vi.fn(actual.buildProvider) };
});
vi.mock("./providers/cli-bridge.provider.js", () => ({
  makeCliBridgeProvider: vi.fn(({ id }: { id: AssistantProviderId }) => ({ id, mode: "cli", run: state.run })),
}));
vi.mock("./providers/claude-api.provider.js", () => ({
  makeClaudeApiProvider: vi.fn(({ id }: { id: AssistantProviderId }) => ({ id, mode: "api", run: state.run })),
}));
vi.mock("./providers/openai-api.provider.js", () => ({
  makeOpenAiCompatibleProvider: vi.fn(({ id }: { id: AssistantProviderId }) => ({ id, mode: "api", run: state.run })),
}));
vi.mock("./providers/openai-responses.provider.js", () => ({
  makeOpenAiResponsesProvider: vi.fn(() => ({ id: "codex", mode: "api", run: state.run })),
}));
vi.mock("./providers/gemini-api.provider.js", () => ({
  makeGeminiApiProvider: vi.fn(() => ({ id: "gemini", mode: "api", run: state.run })),
}));
vi.mock("./provider-model-catalog.service.js", async importOriginal => ({
  ...await importOriginal<typeof import("./provider-model-catalog.service.js")>(),
  providerModelCatalog: async (_e: unknown, config: AssistantConfig, provider: AssistantProviderId) => ({
    provider, mode: config.providers[provider]!.mode, status: "verified", source: "fixture", checkedAt: "2026-12-22",
    models: ["gpt-6-astra", "gpt-6-luna", "claude-opus-5-6"].map(id => ({ id, available: true })),
  }),
}));
vi.mock("./module-tools.service.js", () => ({ moduleDiscoveryTools: () => [], bindModuleToolRun: () => () => {} }));
vi.mock("./mcp-run-tokens.js", () => ({ mintModuleMcpToken: () => "module-fixture" }));
vi.mock("./cross-channel-origin.js", () => ({ resolveCrossChannelOrigin: async () => "http://127.0.0.1:8080" }));
vi.mock("./slash-commands.service.js", () => ({ slashCommandsService: { isSlash: () => false } }));
vi.mock("./orchestrator.service.js", () => ({ orchestratorService: {}, hasMutatingTools: () => false }));
vi.mock("../../../shared/executor/index.js", async importOriginal => ({
  ...await importOriginal<typeof import("../../../shared/executor/index.js")>(),
  getContextExecutor: () => null, setContextFileJail: vi.fn(),
}));
vi.mock("../../../shared/github/owner-contributions.js", () => ({ assertCoreDeveloper: vi.fn() }));

import { agentService, type AgentRunOptions } from "./agent.service.js";
import { buildProvider } from "./providers/provider-factory.js";

const executor = { target: { id: "local" } } as Executor;
const user = { userId: 7, username: "fixture", kind: "admin" } as SessionUser;
async function run(overrides: AgentRunOptions = {}) {
  const events: AgentEvent[] = [];
  for await (const event of agentService.runUntracked([{ role: "user", content: "Continue the team task" }], {
    executor, user, userId: "7", agentId: "leader", conversationId: "leader-chat", withContext: false,
    panelOrigin: "https://panel.test", crossMcpToken: "cross-fixture", ...overrides,
  })) events.push(event);
  return events;
}
// Distinct adapters used, in order. The model-fallback runner builds the same one again.
const builtProviders = () => [...new Set(vi.mocked(buildProvider).mock.results.map(result => `${result.value.id}:${result.value.mode}`))];
beforeEach(() => {
  vi.clearAllMocks();
  state.config = { enabled: true, activeProvider: "codex", approval: { mode: "auto" }, autoRouting: { enabled: false },
    providers: Object.fromEntries(PROVIDER_IDS.map(id => [id, {
      mode: id === "deepseek" ? "api" : "cli", cli: { installed: true, loggedIn: true, model: "gpt-6-astra" }, api: { apiKey: "fixture-api-key", model: "gpt-6-astra" },
    }])) } as AssistantConfig;
  state.agent = { id: "leader", name: "Leader", description: "", systemPrompt: "", providerId: "codex", model: "gpt-6-astra",
    allowedTools: null, canSpawnChats: true, projectPaths: [], projectIds: [] } as AssistantAgent;
  state.role = null;
  state.history = [];
  state.events = [{ type: "done" }];
  state.run.mockImplementation(async function* () { yield* state.events; });
});

describe("every run uses the selected provider's saved transport", () => {
  const cases = PROVIDER_IDS.flatMap(providerId =>
    (providerId === "deepseek" ? ["api"] as const : ["api", "cli"] as const)
      .map(mode => ({ providerId, mode })),
  );

  it.each(cases)("runs a delegated agent on the selected $providerId in $mode, not on the agent's own provider", async ({ providerId, mode }) => {
    const agentProvider = providerId === "claude" ? "codex" : "claude";
    state.config.defaultChatProvider = providerId;
    state.config.providers[agentProvider].mode = mode === "api" ? "cli" : "api";
    state.config.providers[providerId].mode = mode;
    state.agent.providerId = agentProvider;
    state.agent.canSpawnChats = false;
    state.agent.parentAgentId = "supervisor";
    state.agent.agentMode = "single";

    expect(await run({ delegationDepth: 1 })).toEqual([{ type: "done" }]);
    expect(state.run).toHaveBeenCalledTimes(1);
    expect(builtProviders()).toEqual([`${providerId}:${mode}`]);
    expect(state.config.providers[agentProvider].mode).toBe(mode === "api" ? "cli" : "api");
    expect(state.config.providers[providerId].mode).toBe(mode);
  });

  it.each(["api", "cli"] as const)("lets a job with its own AI use %s from its provider instead of the selection", async mode => {
    state.config.providers.claude.mode = mode;
    state.config.providers.codex.mode = mode === "api" ? "cli" : "api";
    expect(await run({ pinnedAi: true, providerId: "claude" })).toEqual([{ type: "done" }]);
    expect(state.run).toHaveBeenCalledTimes(1);
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ id: "claude", mode }));
    expect(state.agent.providerId).toBe("codex");
  });

  it("ignores the provider, model and reasoning of the request, the agent and the chat", async () => {
    state.config.defaultChatProvider = "claude";
    state.config.defaultChatModel = "claude-opus-5-6";
    state.config.defaultChatEffort = "high";
    state.agent.providerIds = ["gemini"];
    await run({ executor: null, providerId: "codex", model: "gpt-6-astra", effort: "max" });
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ id: "claude" }));
    expect(state.config.providers.claude.cli!.model).toBe("claude-opus-5-6");
    expect(state.config.providers.codex.cli!.model).toBe("gpt-6-astra");
    expect(state.run.mock.calls[0]![1].effort).toBe("high");
  });

  it("keeps the provider, model and reasoning of a job with its own AI", async () => {
    state.config.defaultChatProvider = "claude";
    state.config.defaultChatModel = "claude-opus-5-6";
    state.config.defaultChatEffort = "high";
    await run({ executor: null, pinnedAi: true, providerId: "codex", model: "gpt-6-luna", effort: "medium" });
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ id: "codex" }));
    expect(state.config.providers.codex.cli!.model).toBe("gpt-6-luna");
    expect(state.run.mock.calls[0]![1].effort).toBe("medium");
  });

  it("hands a CLI the turns another provider answered since its last reply", async () => {
    state.history = [
      { role: "assistant", provider: "codex", content: "Own answer" },
      { role: "user", provider: "claude", content: "Asked elsewhere" },
      { role: "assistant", provider: "claude", content: "Answered elsewhere" },
      { role: "user", provider: "codex", content: "Current turn" },
    ];
    await run();
    expect(state.run.mock.calls[0]![1].resumeCatchUp).toBe("Usuario: Asked elsewhere\n\nAsistente: Answered elsewhere");
  });

  it.each(["api", "cli"] as const)("reloads credentials on the next turn when the same chat changes from %s", async initialMode => {
    const nextMode = initialMode === "api" ? "cli" : "api";
    state.config.providers.codex.mode = initialMode;
    expect(await run()).toEqual([{ type: "done" }]);
    // Settings saves a new config document; no change to the agent or chat.
    state.config = { ...state.config, providers: { ...state.config.providers,
      codex: { ...state.config.providers.codex, mode: nextMode },
    } };
    expect(await run()).toEqual([{ type: "done" }]);
    expect(builtProviders()).toEqual([`codex:${initialMode}`, `codex:${nextMode}`]);
    expect(state.run).toHaveBeenCalledTimes(2);
  });

  it("does not fall back to a logged-in CLI when the selected API has no key", async () => {
    state.config.providers.codex.mode = "api";
    state.config.providers.codex.api!.apiKey = "";
    expect(await run()).toEqual([{ type: "error", message: expect.stringContaining("sin API key") }]);
    expect(state.run).not.toHaveBeenCalled();
    expect(state.config.providers.codex.mode).toBe("api");
  });

  it("does not retry an API failure through the CLI", async () => {
    state.config.providers.codex.mode = "api";
    state.events = [{ type: "error", message: "API credential rejected" }];
    expect(await run()).toEqual(state.events);
    expect(state.run).toHaveBeenCalledTimes(1);
    expect(state.config.providers.codex.mode).toBe("api");
  });
});

describe("leader transport honours the selected billing mode", () => {
  it.each(["claude", "codex", "minimax"] as const)("coordinates through MCP while %s remains CLI with an API key saved", async providerId => {
    state.config.defaultChatProvider = providerId;
    await run();
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ id: providerId, mode: "cli" }));
    expect(state.config.providers[providerId].mode).toBe("cli");
    const options = state.run.mock.calls[0]![1];
    expect(options).toMatchObject({ teamLeader: true, crossServerMcp: { url: "http://127.0.0.1:8080/api/ai/mcp/cross", token: "cross-fixture" } });
    expect(options.systemPrompt).toContain("mcp__luxipanel-servers__team__assign");
    expect(options.systemPrompt).toContain("mcp__luxipanel-servers__team__collect");
    expect(options.systemPrompt).toContain("Specialist");
    expect(options.tools.some((tool: { name: string }) => tool.name === "team.assign")).toBe(false);
  });
  it.each(["gemini", "grok"] as const)("does not silently switch an unsupported %s leader to API", async providerId => {
    state.config.defaultChatProvider = providerId;
    await run();
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ mode: "cli" }));
    expect(state.run.mock.calls[0]![1].crossServerMcp).toBeUndefined();
    expect(state.run.mock.calls[0]![1].systemPrompt).toContain("La coordinación de equipo no está disponible");
  });
  it("supports a supervisor permission granted by the role", async () => {
    state.agent.canSpawnChats = false;
    state.role = { canSpawnChats: true, name: "Supervisor", description: "", systemPrompt: "" };
    await run();
    expect(state.run.mock.calls[0]![1].teamLeader).toBe(true);
    expect(state.config.providers.codex.mode).toBe("cli");
  });
  it.each(["crossMcpToken", "panelOrigin", "conversationId"] as const)("keeps CLI and reports unavailable coordination without %s", async missing => {
    await run({ [missing]: undefined });
    const options = state.run.mock.calls[0]![1];
    expect(options.teamLeader).toBeUndefined();
    expect(options.systemPrompt).not.toContain("mcp__luxipanel-servers__team__assign");
    expect(options.systemPrompt).toContain("La coordinación de equipo no está disponible");
    expect(state.config.providers.codex.mode).toBe("cli");
  });
  it("does not retry a CLI failure through the API", async () => {
    state.events = [{ type: "error", message: "CLI login unavailable (401)" }];
    expect(await run()).toEqual(state.events);
    expect(state.run).toHaveBeenCalledTimes(1);
    expect(state.config.providers.codex.mode).toBe("cli");
  });
  it("keeps API coordination when API mode was explicitly configured", async () => {
    state.config.providers.codex.mode = "api";
    await run();
    expect(buildProvider).toHaveReturnedWith(expect.objectContaining({ mode: "api" }));
    const options = state.run.mock.calls[0]![1];
    expect(options.crossServerMcp).toBeUndefined();
    expect(options.tools.some((tool: { name: string }) => tool.name === "team.assign")).toBe(true);
  });
  it("does not require an API key for a CLI leader", async () => {
    state.config.providers.codex.api!.apiKey = "";
    await run();
    expect(state.run.mock.calls[0]![1].teamLeader).toBe(true);
  });
  it("retains the administrator requirement for CLI instead of bypassing it via API", async () => {
    const events = await run({ user: { ...user, kind: "user" } as SessionUser });
    expect(events).toEqual([{ type: "error", message: expect.stringContaining("reservado a administradores") }]);
    expect(state.run).not.toHaveBeenCalled();
  });
});
