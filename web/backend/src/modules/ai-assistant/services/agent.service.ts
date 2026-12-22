import { admitAgentWork, resolveAgentContext, resolveConversationBinding } from "./agent-context.service.js";
import { teamTasksRepository } from "../repositories/team-tasks.repository.js";
import { isTerminalTaskStatus } from "../models/team-task.types.js";
import { guardTurnFinalization, hasUncollectedTeamTasks } from "./turn-finalization.js";
import { assertCoreDeveloper, beginOwnerContribution, finishOwnerContribution, saveContribution } from "../../../shared/github/owner-contributions.js";
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { modelAttachments, type ChatAttachment } from "../models/chat-attachment.js";
import { redactModuleData } from "../../../shared/module-operations/redact.js";
import { moduleDiscoveryTools, bindModuleToolRun } from "./module-tools.service.js";
import { activeProjectChatScope, buildProjectChatTools } from "./project-chats.service.js";
import { buildLuxisoftChatTools } from "./luxisoft-chat-history.service.js";
import { mintModuleMcpToken } from "./mcp-run-tokens.js";
import { agentCapabilityRegistry } from "../../../shared/agent-capability/registry.js";
/**
 * Agent dispatcher — picks the right provider per the per-target sidecar,
 * loads the capability tools allowed for that target, and streams events
 * back to the SSE controller.
 *
 * The previous env-driven implementation (AI_PROVIDER / AI_API_KEY / AI_MODEL)
 * is retired. Configuration now lives in `assistant/config.json` per target.
 */

import type { Executor } from "../../../shared/executor/index.js";
import { getContextExecutor, setContextFileJail } from "../../../shared/executor/index.js";
import type { SessionUser } from "../../../shared/types/index.js";
import { conversationsRepository } from "../repositories/conversations.repository.js";
import { turnsMissedByProvider } from "./provider-catch-up.js";
import { assistantConfigRepository } from "../repositories/assistant-config.repository.js";
import { resolveAgentRunModel, resolveAgentRunProvider, resolveSelectedAi, type AssistantProviderId } from "../models/assistant-config.types.js";
import { assistantAuditRepository } from "../repositories/assistant-audit.repository.js";
import { assistantModulesService } from "./assistant-modules.service.js";
import { agentRunRegistry } from "./agent-run-registry.js";
import { buildProvider, ProviderUnavailableError } from "./providers/provider-factory.js";
import { modelSupportsVision, modelSupportsPdf } from "./providers/vision.js";
import { classifyComplexity, clampTier, resolveModel, effortForTier, type RoutingDecision } from "./auto-router.service.js";
import { orchestratorService, hasMutatingTools } from "./orchestrator.service.js";
import { slashCommandsService } from "./slash-commands.service.js";
import { normalizeAllowedTools } from "./tool-allowlist.js";
import { buildSystemPrompt } from "./system-prompt-builder.js";
import { resolveCrossChannelOrigin } from "./cross-channel-origin.js";
import { supportsCliCrossChannel } from "./providers/cli/cross-channel.js";
import type {
  AgentEvent,
  AgentMessage,
  AgentProvider,
} from "./providers/provider.types.js";
import { createModuleLogger } from "../../../shared/logger/index.js";
import { providerModelCatalog, resolveCatalogModel } from "./provider-model-catalog.service.js";
import { runWithProviderModelFallback } from "./provider-model-fallback.service.js";

export type { AgentEvent, AgentMessage } from "./providers/provider.types.js";

const log = createModuleLogger("ai-agent");

export interface AgentRunOptions {
  /** Trusted background callers may narrow tools even after prompt assembly. */
  toolAllowlist?: readonly string[];
  /** Strict repairs never use a CLI shell outside the scoped capability tools. */
  requireApiMode?: boolean;
  /** When true (default), prepends a system snapshot to the prompt. */
  withContext?: boolean;
  /** Optional AbortSignal — wires through to the provider's fetch / spawn. */
  signal?: AbortSignal;
  /** Pass-through executor when callers want to override the request scope. */
  executor?: Executor | null;
  /** Optional caller id stored on audit entries. */
  userId?: string;
  /** Logged-in user — gates which tools/modes the agent may use by role. */
  user?: SessionUser;
  /**
   * This caller owns its provider/model (scheduled jobs, Logs repairs): honor
   * `providerId`/`model`/`effort` below. Every other run ignores them and uses
   * the user's single selection (`resolveSelectedAi`).
   */
  pinnedAi?: boolean;
  /** Provider for a `pinnedAi` run. */
  providerId?: AssistantProviderId;
  /**
   * Override the model for THIS run only (never persisted). Lets callers like
   * the scheduled AI-agent jobs pick a model per job without mutating the
   * Assistant's saved provider config.
   */
  model?: string;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
  /** Project whose path (cwd) + instructions scope this run. */
  projectId?: string;
  /**
   * Custom agent (CLI-subagent style) driving this run: its system prompt is
   * injected and its `allowedTools` narrow the tool set. Its saved provider/model
   * only apply to `pinnedAi` runs. Fail-open: an
   * unknown/deleted id is ignored and the run proceeds without agent overrides.
   */
  agentId?: string;
  /**
   * Explicit working directory for this run (e.g. a git project path detected
   * by the Files module). A resolved `projectId` path takes precedence.
   */
  cwd?: string;
  /**
   * cwd FORZADO que GANA sobre el path del proyecto (worktree de una tarea de
   * equipo): el run conserva projectId (instrucciones/vault/grafo) pero
   * trabaja en esta ruta. Es el inverso de `cwd`, al que project.path pisa.
   */
  forcedCwd?: string;
  /** Conversation id — CLI providers use it to resume the upstream session. */
  conversationId?: string;
  /** Files attached to the latest user message. */
  attachments?: ChatAttachment[];
  /**
   * Background-translation is active for this run: the user's message was
   * already translated to English upstream, and the final answer will be
   * translated back to their language. The agent must therefore THINK, narrate
   * tool usage and answer entirely in English — overriding the default Spanish
   * directive — so the live CLI terminal shows real English work and the
   * translation layer isn't a Spanish→Spanish no-op.
   */
  outputEnglish?: boolean;
  /** Panel origin (`https://host`) of the request that started this run, used
   *  to build the target→panel cross-server MCP URL. */
  panelOrigin?: string;
  /** Short-lived cross-scoped MCP token minted for this run (servers.* only).
   *  Attached to the Claude CLI when the project has associated servers. */
  crossMcpToken?: string;
  /** Short-lived graph-scoped MCP token minted for this run. Carries the SIGNED
   *  conversationId, which is what binds every graph call to this run's agent
   *  (and therefore to its project scope). Attached to any CLI run whose scope
   *  has an indexed project. */
  graphMcpToken?: string;
  /**
   * Recursion depth of inter-agent delegation (agents.delegate tool). The
   * top-level chat run is 0; each delegated sub-run increments it. Used to cap
   * delegation chains and to stop exposing the delegate tool past the limit.
   */
  delegationDepth?: number;
  /**
   * Per-call override of the assistant's approval mode (manual/auto/plan).
   * Callers: background runs (scheduled AI-agent jobs, security-audit) that
   * must NOT inherit the interactive user's `auto` setting — a cron job that
   * ran "fix the staging config" with `--dangerously-skip-permissions` would
   * be a disaster — and the plan-approval resume (`planDecision:"approve"`),
   * which overrides the persisted "plan" with "manual" for ONE turn so the
   * approved plan can execute behind the per-action gate. When omitted, the
   * user's persisted `config.approval.mode` applies. The permission-gate
   * snapshot, the system prompt and the CLI bridge all read the EFFECTIVE mode.
   */
  approvalModeOverride?: "auto" | "manual" | "plan";
}

export const agentService = {
  async *run(messages:AgentMessage[],options:AgentRunOptions={}):AsyncGenerator<AgentEvent>{
    const executor=options.executor??getContextExecutor();
    const binding = await resolveConversationBinding(executor, options, options.user);
    options = { ...options, agentId: binding.agentId ?? undefined, projectId: binding.projectId ?? undefined, executor };
    const admission = await admitAgentWork(executor, options.agentId, options.projectId, options.user);
    try {
    let ticket:Awaited<ReturnType<typeof beginOwnerContribution>>=null;
    let completed=false,failed=false;
    try{
      for await(const event of guardTurnFinalization(agentService.runUntracked(messages,options,async(cwd,mode)=>{
        // Use the same resolved workspace and approval mode as the provider.
        // Agent-only workers can get their cwd from projectPaths without a
        // projectId or options.cwd; they must join the batch before editing.
        ticket=cwd&&executor&&options.conversationId?await beginOwnerContribution(options.user,options.conversationId,cwd,executor.target.id,mode!=="plan"):null;
        if(ticket&&options.conversationId){
          const worker=await teamTasksRepository.findByWorkerConversation(executor,options.conversationId);
          // A follow-up in a finished worker chat is a new turn. Attaching its
          // old terminal task would wait forever for a verification already done.
          if(worker?.id&&!isTerminalTaskStatus(worker.status)){ticket.job.teamTaskId=worker.id;await saveContribution(ticket.job);}
        }
        return ticket?.job.isolated?undefined:ticket?.job.root;
      }), () => hasUncollectedTeamTasks(executor, options.conversationId))){
        if(event.type==="error"||event.type==="ask")failed=true;
        // This tracks the leader's source delta only. Worker contributions
        // retain their own verification gate and keep the shared batch open.
        if(event.type==="done")completed=true;
        yield event;
      }
    }finally{
      await finishOwnerContribution(ticket,completed&&!failed&&!options.signal?.aborted);
    }
    } finally { admission.release(); }
  },
  async *runUntracked(
    messages: AgentMessage[],
    options: AgentRunOptions = {},
    onWorkspaceResolved?: (cwd:string|undefined,mode:"auto"|"manual"|"plan")=>Promise<string|undefined>,
  ): AsyncGenerator<AgentEvent> {
    const { withContext = true, signal, executor, userId, user, providerId, model, projectId, agentId, conversationId, attachments: inputAttachments, outputEnglish, cwd: cwdOverride, forcedCwd, panelOrigin, crossMcpToken, graphMcpToken, delegationDepth = 0 } = options;

    const attachments = modelAttachments(inputAttachments);

    // EFFECTIVE per-server executor. Production conversation runs never pass
    // `options.executor` — the run registry pins it via AsyncLocalStorage and
    // repositories resolve it implicitly — while direct callers (cron,
    // delegation sub-runs, tests) pass it explicitly. The delegation/team
    // wiring needs the REAL executor object (it pins spawned worker runs into
    // detached scopes), so resolve it ONCE here. Trusting `options.executor`
    // alone silently disabled `agents.delegate`/`chats.create`/`team.*` in
    // every production web run (gate saw `executor: undefined`).
    const runExecutor: Executor | null = executor ?? getContextExecutor();

    const config = await assistantConfigRepository.load(executor);
    if (!config.enabled) {
      yield { type: "error", message: "El asistente IA no está habilitado en este servidor." };
      return;
    }

    // Approval mode EFFECTIVE for this run (per-turn override wins over the
    // persisted config — see AgentRunOptions.approvalModeOverride).
    const conversation = conversationId ? await conversationsRepository.getMeta(runExecutor, conversationId) : null;
    const effectiveApprovalMode = options.approvalModeOverride ?? (conversationId ? conversation?.approvalMode ?? "manual" : config.approval.mode);

    // Snapshot the approval policy into the run registry so the permission gate
    // (mcp-server.handlePermissionRequest) reads mode + the "never ask again"
    // allowlist in-memory, with no SSH round-trip per ask. Only a
    // conversation-keyed run has a permission channel; ephemeral/delegated runs
    // never surface the prompt, so the snapshot is harmless there. Uses the
    // EFFECTIVE mode: on the plan-approved turn the gate must ask per action.
    if (conversationId) {
      agentRunRegistry.setApproval(conversationId, {
        mode: effectiveApprovalMode,
        autoApproveTools: config.approval.autoApproveTools,
      });
    }

    const context = await resolveAgentContext(runExecutor, agentId, projectId, user);
    const agent = context.agent;
    const role = context.role;

    // Slash command del turno actual (/help, /mod, /provider…). Único
    // call-site del servicio: handled → respuesta directa sin tocar el
    // provider; rewrite (verbos /mod) → se sustituye el texto del turno y el
    // run sigue para que el modelo invoque la tool module-dev.* indicada.
    let effectiveMessages = messages;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser && slashCommandsService.isSlash(lastUser.content)) {
      try {
        const slash = await slashCommandsService.handle(lastUser.content, { executor, projectId, user });
        if (slash.handled) {
          if (slash.text) yield { type: "text", delta: slash.text };
          yield { type: "done" };
          return;
        }
        if (slash.rewrite) {
          effectiveMessages = messages.map((m) =>
            m === lastUser ? { ...m, content: slash.rewrite as string } : m,
          );
        }
      } catch (err) {
        // Nunca rompemos el run por un slash: se reenvía el mensaje tal cual.
        log.warn({ err }, "Slash command handling failed — forwarding raw message");
      }
    }

    // Resolve the tool set up-front: the auto-router uses the tool count as a
    // (mild) complexity signal, and the model must be chosen BEFORE buildProvider.
    let tools = await assistantModulesService.permittedTools(executor, user);
    const moduleAllowlists: (readonly string[] | null | undefined)[] = [];
    // The role's and the agent's allowlists can only NARROW the already-permitted
    // set (intersection of whatever restrictions exist). The role caps what its
    // agents may ever touch; the agent narrows further. `null`/absent = no cap.
    // Los sidecars pueden traer nombres legacy (files.list, terminal.run…):
    // se normalizan contra el registro para que el agente conserve las tools
    // que su diseñador quiso darle en vez de intersecar a vacío.
    for (const allowList of [role?.allowedTools, agent?.allowedTools, options.toolAllowlist]) {
      if (allowList) {
        const norm = normalizeAllowedTools([...allowList], { onUnknown: "drop", context: "agent-run" });
        const allow = new Set(norm ? norm.valid : allowList);
        moduleAllowlists.push([...allow]);
        tools = tools.filter((t) => allow.has(t.name));
      }
    }

    // One selection drives every run; only callers with their own AI settings
    // (`pinnedAi`) may use an explicit or agent-saved provider/model.
    const selection = resolveSelectedAi(config);
    const modelOverride = (model && model.trim()) ? model : undefined;
    const effProviderId = options.pinnedAi
      ? resolveAgentRunProvider(providerId, modelOverride, agent?.providerId)
      : selection.provider;
    const effModel = options.pinnedAi
      ? resolveAgentRunModel(modelOverride, agent?.model, effProviderId, agent?.providerId)
      : selection.model;
    const effId = effProviderId ?? config.activeProvider;

    // The configured transport is also the user's billing choice. A leader
    // uses its CLI's scoped MCP team channel; a saved API key never authorizes
    // switching this run to API mode, including retries and automatic nudges.

    // Model / effort / multi-agent selection.
    //  - An explicit model (the selection's, or a pinned job's) always wins.
    //  - Otherwise, when auto-routing is enabled and the active provider is in
    //    API mode, the heuristic router picks the model + reasoning effort +
    //    whether to deploy multiple agents. CLI mode keeps its own `--model`.
    // Patches the in-memory config only — never persisted back to the sidecar.
    const hasAttachments = (attachments?.length ?? 0) > 0;
    let runEffort: "low" | "medium" | "high" | "xhigh" | "max" | undefined;
    let decision: RoutingDecision | undefined;
    if (effModel) {
      const slot = config.providers[effId];
      if (slot?.api) slot.api = { ...slot.api, model: effModel };
      // CLI mode reads the model from the CLI slot (provider-factory →
      // `--model`/env). Without this, the per-turn selection only applied to
      // API mode and CLI runs silently kept the slot's configured default.
      if (slot?.cli) slot.cli = { ...slot.cli, model: effModel };
    } else if (config.autoRouting?.enabled !== false && config.providers[effId]?.mode === "api") {
      const maxTier = config.autoRouting?.maxTier ?? "max";
      const d = classifyComplexity(effectiveMessages, {
        attachments: attachments?.length ?? 0,
        toolCount: tools.length,
        conversationTurns: effectiveMessages.length,
      });
      const tier = clampTier(d.tier, maxTier);
      const routedModel = resolveModel(effId, tier, hasAttachments);
      const slot = config.providers[effId];
      if (slot?.api) slot.api = { ...slot.api, model: routedModel };
      runEffort = effortForTier(tier);
      // multiAgent requires tier "max"; after clamping to maxTier it may not hold.
      decision = { tier, multiAgent: tier === "max" && d.multiAgent, reasons: d.reasons };
      log.info(
        { provider: effId, tier, model: routedModel, multiAgent: decision.multiAgent, reasons: d.reasons },
        "auto-router decision",
      );
    }
    // An explicit reasoning choice wins over auto routing.
    const chosenEffort = options.pinnedAi ? options.effort : selection.effort;
    if (chosenEffort) runEffort = chosenEffort;

    const selectedSlot = config.providers[effId];
    const selectedModel = selectedSlot?.mode === "api" ? selectedSlot.api?.model : selectedSlot?.cli?.model;
    let modelCatalog: Awaited<ReturnType<typeof providerModelCatalog>> | undefined;
    if (selectedModel && executor) {
      modelCatalog = await providerModelCatalog(executor, config, effId);
      if (modelCatalog.status !== "verified" || !modelCatalog.models.some((entry) => entry.available)) {
        yield {
          type: "error",
          message: `No se pudo confirmar un modelo disponible para ${effId}. Actualiza la disponibilidad del proveedor antes de iniciar el chat.`,
        };
        return;
      }
      const resolved = resolveCatalogModel(selectedModel, modelCatalog, effId);
      if (!resolved.model) {
        yield {
          type: "error",
          message: `No hay un modelo disponible para ${effId}. Actualiza la disponibilidad del proveedor antes de iniciar el chat.`,
        };
        return;
      }
      if (resolved.model && resolved.model !== selectedModel) {
        if (selectedSlot?.api) selectedSlot.api = { ...selectedSlot.api, model: resolved.model };
        if (selectedSlot?.cli) selectedSlot.cli = { ...selectedSlot.cli, model: resolved.model };
        yield { type: "text", delta: `ℹ️ ${selectedModel} no está disponible ahora; este chat usará ${resolved.model}. Tu preferencia guardada no cambia.\n\n` };
      }
    }

    // Agent explicitly set to multi-agent → force the orchestrator (API only),
    // regardless of auto-routing. Fan-out spreads across the agent's providers.
    if (agent?.agentMode === "multi" && config.providers[effId]?.mode === "api") {
      const maxTier = config.autoRouting?.maxTier ?? "max";
      decision = {
        tier: clampTier(decision?.tier ?? "high", maxTier),
        multiAgent: true,
        reasons: [...(decision?.reasons ?? []), "agent:multi"],
      };
    }

    let provider: AgentProvider;
    try {
      provider = buildProvider(config, effProviderId);
    } catch (err) {
      const message =
        err instanceof ProviderUnavailableError
          ? err.message
          : (err as Error).message || "No se pudo inicializar el proveedor IA.";
      yield { type: "error", message };
      return;
    }

    if (options.requireApiMode && provider.mode !== "api") {
      yield { type: "error", message: "Las reparaciones de Logs requieren un proveedor en modo API para limitar el acceso al worktree." };
      return;
    }

    // CLI mode runs an autonomous agent with a target shell — restricted to
    // panel admins. Non-admins must use API mode (tools are gated by role).
    if (provider.mode === "cli" && user && user.kind !== "admin") {
      yield {
        type: "error",
        message: "El modo CLI del asistente está reservado a administradores. Usa un proveedor en modo API.",
      };
      return;
    }

    // Stable system prompt (cacheable prefix) + volatile context + run-scoped
    // tool additions (ask/delegate/team), project cwd and file-jail paths —
    // assembled by the extracted builder. Block ordering and the
    // stable/volatile split are prompt-cache invariants (see
    // system-prompt-builder.ts).
    const built = await buildSystemPrompt({
      context,
      executor: runExecutor,
      user,
      userId,
      config,
      effectiveApprovalMode,
      provider,
      tools,
      agent,
      role,
      projectId,
      cwdOverride,
      forcedCwd,
      conversationId,
      withContext,
      outputEnglish,
      panelOrigin,
      crossMcpToken,
      delegationDepth,
      signal,
      runAgent: (msgs, opts) => agentService.run(msgs, opts),
    });
    tools = built.tools;
    if (provider.mode === "api" && runExecutor && conversationId && projectId) {
      tools.push(...buildProjectChatTools({ executor: runExecutor, conversationId, projectId }));
    }
    if (provider.mode === "api" && runExecutor && built.cwd && conversationId && projectId && user) {
      const chatScope = await activeProjectChatScope(runExecutor, conversationId).catch(() => null);
      if (chatScope?.projectId === projectId) {
        tools.push(...buildLuxisoftChatTools({ projectPath: built.cwd, projectOwnerId: chatScope.projectOwnerId, userId: user.userId }));
      }
    }
    if (options.toolAllowlist) tools = tools.filter((tool) => options.toolAllowlist!.includes(tool.name));
    const moduleScope = { executor: runExecutor, user, conversationId, agentId, projectId, signal, allowlists: moduleAllowlists };
    tools = [...tools.filter(tool => !agentCapabilityRegistry.findTool(tool.name)),
      ...(built.luxisoftRepositoryWorkspace ? [] : moduleDiscoveryTools(moduleScope))];
    const { systemContext, cwd, jailPaths, cliTeamLeader } = built;
    if (cwd && runExecutor) await assertCoreDeveloper(user, cwd, runExecutor.target.id);
    const contributionRoot = await onWorkspaceResolved?.(cwd, effectiveApprovalMode);
    const contributionPrompt = contributionRoot
      ? `\n\nTrabaja sobre el proyecto original de LUXIPANEL en ${contributionRoot}, rama developer, sin crear copias temporales ni cambiar de rama. El panel guarda y publica automáticamente el aporte al terminar correctamente: no hagas commit ni push manuales durante este turno. El envío a GitHub lo confirma el panel; no lo anuncies como terminado desde el agente. Si cambias el producto, añade un archivo NUEVO docs/changes/AAAA-MM-DD-descripcion-breve.json dentro del proyecto, con {"title":"Título de la mejora","changes":["Qué mejora para el usuario y qué problema resuelve"]}. Consulta docs/changes/README.md si existe. Escribe de una a ocho frases verificadas y aptas para publicación; no incluyas conversaciones, datos privados, servidores, rutas internas, identificadores de tareas ni códigos de commits. Las tareas de solo lectura no requieren notas.`
      : "";
    const systemPrompt = built.systemPrompt + contributionPrompt + "\n\nLas herramientas `modules.*` administran exclusivamente módulos instalados en LUXIPANEL. Para código del proyecto activo usa los archivos de `cwd`; para chats de LUXIPANEL usa `project.chats.*`, y para chats del producto Luxisoft usa `luxisoft.chats.*` cuando estén disponibles.";

    log.info(
      {
        provider: provider.id,
        mode: provider.mode,
        toolCount: tools.length,
        messageCount: effectiveMessages.length,
        projectId,
        cwd,
      },
      "Agent run starting",
    );

    // Vision gating (fail-safe): drop image/PDF attachments the active
    // (provider, model) can't accept so we never trigger an upstream 4xx. The
    // UI mirrors this gating, but enforce it server-side too. CLI mode writes
    // files to disk + references paths, so it isn't gated here.
    let effectiveAttachments = attachments;
    if (provider.mode === "api" && attachments?.length) {
      const model = config.providers[provider.id]?.api?.model;
      const allowImg = modelSupportsVision(provider.id, model);
      const allowPdf = modelSupportsPdf(provider.id, model);
      const kept = attachments.filter((a) => {
        if (a.mimeType.startsWith("image/")) return allowImg;
        if (a.mimeType === "application/pdf") return allowPdf;
        return true; // other types pass through (providers ignore unknown)
      });
      if (kept.length !== attachments.length) {
        const dropped = attachments.length - kept.length;
        yield {
          type: "text",
          delta:
            `⚠️ El modelo ${model ?? provider.id} no admite ` +
            `${allowImg ? "documentos PDF" : "imágenes"}; se omitió ${dropped} adjunto(s).\n\n`,
        };
        effectiveAttachments = kept;
      }
    }

    // Track tool_use → tool_result pairs so we can persist a single audit
    // entry per invocation with the elapsed wall-time.
    const pending = new Map<string, { tool: string; startedAt: number }>();

    // Auto-wire the per-run cross-server MCP channel for supported CLIs. It hosts
    // two things: the `servers.*` tools (used when the project has associated
    // servers) AND the `permissions.approve` tool that backs
    // `--permission-prompt-tool` — the interactive approval gate that replaced
    // `--dangerously-skip-permissions`. So we now wire it for EVERY Claude CLI run
    // (not just ones with associated servers); without it the CLI has no channel
    // to ask the user before a mutating action and would fail safe to deny.
    // Needs the panel origin + a cross-scoped token (both minted in the
    // controller). Codex uses its isolated conversation config; Claude/Minimax
    // use a per-run MCP file. All share the conversation-scoped team tools.
    //
    // OJO con la URL: el CLI corre EN EL TARGET, así que el origen tiene que ser
    // alcanzable desde allí. `panelOrigin` es el del navegador (dominio público)
    // y es lo correcto para un target remoto — pero cuando el target es este
    // mismo host, mandarle el dominio público hace que el agente salga a
    // Internet (Cloudflare → nginx) para volver a `127.0.0.1:8080` de su propia
    // máquina, y cualquier 521/502 de ese rodeo tumba el canal MCP del run
    // entero. `resolveCrossChannelOrigin` lo comprueba con una sonda y, si hay
    // co-localización, entrega el loopback. Si no, devuelve `panelOrigin` tal
    // cual (comportamiento de siempre).
    const crossChannelOrigin =
      provider.mode === "cli" && panelOrigin
        ? await resolveCrossChannelOrigin(runExecutor, panelOrigin)
        : panelOrigin;
    const crossServerMcp =
      supportsCliCrossChannel(provider) && crossChannelOrigin && crossMcpToken
        ? { url: `${crossChannelOrigin}/api/ai/mcp/cross`, token: crossMcpToken }
        : undefined;

    // Code-graph channel. Unlike `crossServerMcp` this is wired for EVERY CLI
    // provider that can take an MCP server (claude, minimax, codex) — the graph
    // used to be attached to all three as a raw stdio binary, and dropping it
    // for two of them would be a silent feature regression. Needs the panel
    // origin + a graph-scoped token; without either, no graph (fail-closed:
    // never fall back to handing over the binary).
    const graphMcp =
      built.graphMcp && provider.mode === "cli" && panelOrigin && graphMcpToken
        ? {
            url: `${panelOrigin}/api/ai/mcp/graph`,
            token: graphMcpToken,
            projects: built.graphMcp.projects,
          }
        : undefined;

    const moduleToken = provider.mode === "cli" && !built.luxisoftRepositoryWorkspace
      ? mintModuleMcpToken(user, conversationId)
      : undefined;
    const modulesMcp = moduleToken && crossChannelOrigin ? { url: `${crossChannelOrigin}/api/ai/mcp/modules`, token: moduleToken } : undefined;
    // Each CLI provider resumes ITS OWN upstream session. Turns answered by
    // another provider in between are missing there, so hand them over.
    const resumeCatchUp = provider.mode === "cli" && runExecutor && conversationId
      ? await turnsMissedByProvider(runExecutor, conversationId, provider.id)
      : "";
    const baseRunOpts = {
      ...(resumeCatchUp ? { resumeCatchUp } : {}),
      ...(built.projectStoragePath ? { projectStoragePath: built.projectStoragePath } : {}),
      speed: (effId === "codex" && conversation?.speed === "fast" ? "fast" : "normal") as "normal" | "fast",
      systemPrompt,
      systemContext,
      tools,
      signal,
      cwd,
      // CLI team-leader marker: lets the bridge exempt the team.* MCP tools
      // from its "no background work" headless note (they're panel-managed).
      ...(cliTeamLeader ? { teamLeader: true } : {}),
      // Forward the file-jail to CLI providers so Claude Code's sandbox
      // (active when ANTHROPIC_API_KEY is set) can reach project / ancestor
      // / agent paths — same list we just enforced on the backend's file
      // tools via `setContextFileJail` above. CLI providers (claude /
      // claude-minimax) turn this into repeated `--add-dir <path>` flags;
      // API providers ignore it.
      ...(jailPaths.length ? { jailPaths: [...jailPaths] } : {}),
      // Forward the user's approval mode so the CLI bridge actually honors
      // it (auto = --dangerously-skip-permissions, plan = --permission-mode
      // plan, manual = the default --permission-prompt-tool gate).
      // `approvalModeOverride` (from scheduled jobs / security-audit) wins
      // over the user's global `config.approval.mode` — background callers
      // must NOT inherit an interactive "auto".
      approvalMode: effectiveApprovalMode,
      ...(built.luxisoftRepositoryWorkspace ? { workspaceWriteOnly: true } : {}),
      attachments: effectiveAttachments,
      conversationId,
      ...(crossServerMcp ? { crossServerMcp } : {}),
      ...(modulesMcp ? { modulesMcp } : {}),
      // Canal MCP del grafo, servido por el panel (NO el binario del target).
      // El bridge lo mergea como server HTTP en el mcp.json per-run
      // (claude/minimax) o en el config.toml per-conversación (codex).
      ...(graphMcp ? { graphMcp } : {}),
    };
    // Multi-agent: decompose → parallel fan-out → synthesize. Only for the
    // hardest, decomposable turns on an API provider; falls back to a single
    // run internally if decomposition isn't viable. Otherwise, a single run at
    // the router-chosen model + effort.
    // Confine the file tools to the agent/project working dirs for the rest of
    // this run (mutates the ambient run store; survives stream iteration). Empty
    // jailPaths → no restriction (normal chats unaffected).
    setContextFileJail(jailPaths);
    const releaseModuleScope = conversationId && user && runExecutor ? bindModuleToolRun(conversationId, runExecutor, user, moduleAllowlists, agentId, signal) : () => {};
    // Gate de SOLO-LECTURA del multi-agente: el fan-out comparte el toolset
    // completo entre N sub-agentes ciegos entre sí sobre el mismo cwd; con
    // herramientas mutantes se degrada a run único (evita escrituras
    // concurrentes sin coordinación — para eso está team.assign+worktrees).
    let multiAllowed = Boolean(decision?.multiAgent) && provider.mode === "api" && Boolean(executor);
    if (multiAllowed && hasMutatingTools(tools)) {
      multiAllowed = false;
      log.info(
        { mutating: tools.filter((t) => t.kind === "action" || t.dangerous).slice(0, 5).map((t) => t.name) },
        "multi-agent degraded to single run (mutating tools present)",
      );
      yield {
        type: "text",
        delta:
          "ℹ️ Modo multi-agente omitido: hay herramientas de escritura activas; se ejecuta un solo agente " +
          "para evitar cambios concurrentes (usa un equipo con team.assign para trabajo paralelo aislado).\n\n",
      };
    }
    try {
    const eventStream =
      multiAllowed && decision
        ? orchestratorService.run({
            config,
            executor: executor as Executor,
            providerId: effId,
            // Only a pinned run may spread across the agent's extra providers.
            fanoutProviders: [...new Set([effId, ...(options.pinnedAi ? agent?.providerIds ?? [] : [])])].filter(
              (pid) => config.providers[pid]?.mode === "api",
            ),
            // The selected model also applies to every copy (already resolved
            // against the live catalog above).
            ...(!options.pinnedAi && effModel ? { model: config.providers[effId]?.api?.model ?? effModel } : {}),
            baseOpts: baseRunOpts,
            messages: effectiveMessages,
            tier: decision.tier,
            maxTier: config.autoRouting?.maxTier ?? "max",
            hasAttachments,
            // Agent "multi" mode = replicate THIS agent N times (its copy count).
            ...(agent?.agentMode === "multi" && agent.multiAgentCount ? { copies: agent.multiAgentCount } : {}),
          })
        : modelCatalog && selectedModel && executor
          ? runWithProviderModelFallback({ config, executor, providerId: effId, model: (config.providers[effId]?.api?.model ?? config.providers[effId]?.cli?.model ?? selectedModel), catalog: modelCatalog, messages: effectiveMessages, options: { ...baseRunOpts, effort: runEffort }, english: false })
          : provider.run(effectiveMessages, { ...baseRunOpts, effort: runEffort });
    for await (const ev of eventStream) {
      if (ev.type === "tool_use") {
        pending.set(ev.id, { tool: ev.name, startedAt: Date.now() });
      } else if (ev.type === "tool_result") {
        const tracked = pending.get(ev.id);
        if (tracked) {
          pending.delete(ev.id);
          // `servers.*` tools write their own rich cross-server access record;
          // skip the generic entry to avoid a duplicate in the Access tab.
          if (!tracked.tool.startsWith("servers.") && !tracked.tool.startsWith("modules.")) {
            void assistantAuditRepository.append(
              {
                ts: new Date().toISOString(),
                provider: `${provider.id}:${provider.mode}`,
                tool: tracked.tool,
                success: ev.success,
                durationMs: Date.now() - tracked.startedAt,
                userId,
                outputPreview: ev.output.slice(0, 200),
              },
              executor,
            );
          }
        }
      }
      yield ev.type === "tool_use" ? { ...ev, input: redactModuleData(ev.input) as Record<string, unknown> } : ev;
    }
    } finally { releaseModuleScope(); }
  },

  /** Health check across the active provider — used by the Diagnostics tab. */
  async ping(executor?: Executor | null): Promise<{ ok: boolean; detail?: string }> {
    const config = await assistantConfigRepository.load(executor);
    if (!config.enabled) return { ok: false, detail: "Asistente deshabilitado en este target" };
    try {
      const provider = buildProvider(config);
      return provider.ping();
    } catch (err) {
      const detail =
        err instanceof ProviderUnavailableError ? err.message : (err as Error).message;
      return { ok: false, detail };
    }
  },
};
