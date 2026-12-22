// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChatPane } from "./ChatPane";
import { CliUsageBars } from "./CliUsageBars";
import { PanelModulesDashboard } from "./PanelModulesDashboard";
import { useChatCliTarget } from "./use-chat-cli-target";
import { useAiSelection } from "./use-ai-selection";
import { PROVIDER_META, PROVIDER_ORDER, type AssistantConfigState, type AssistantProviderId, type ProviderModelCatalog } from "./assistant-api";
import { type MobileNavController } from "./MobileNavModal";
import { useAssistantI18n } from "./i18n";

interface ChatTabProps {
  enabled: boolean;
  config: AssistantConfigState | null;
  /** True while the config is still being fetched (drawer just opened / target changed). */
  loading?: boolean;
  /** True while provider transports are being checked against their live catalogue. */
  availabilityLoading?: boolean;
  /** Catalogues resolved once by the panel, shared by every provider pane. */
  providerCatalogs?: Partial<Record<AssistantProviderId, ProviderModelCatalog>>;
  /** Active providers proven usable by their selected API/CLI transport. */
  operationalProviders?: AssistantProviderId[];
  /** Usable providers available to the existing provider picker. */
  selectableOperationalProviders?: AssistantProviderId[];
  onRetryAvailability?(): void;
  onOpenProviders(): void;
  /** Propagate a config change made from within the chat (e.g. the approval-mode
   *  selector) up to the panel-level config state. */
  onConfigChange?: (config: AssistantConfigState) => void;
  /** Request from the Dashboard (open a conversation), the Agents tab (start a
   *  fresh chat bound to a custom agent) or the bridge externo (solicitud
   *  "new-assistant"). Tipado como `ChatOpenRequest` (unión discriminada) para
   *  que cada kind se enrute sin ambigüedad. */
  openReq?: import("./AssistantPanel").ChatOpenRequest | null;
  /** Prompt to prefill into the active provider's composer (deep-link/handoff). */
  seedText?: string | null;
  seedAutoSend?: boolean;
  seedNewChat?: boolean;
  seedNonce?: number;
  onSeedConsumed?(): void;
  /** Drawer-only: closes the floating assistant. Surfaced as a ✕ in the chat
   *  header on phones, since the bottom nav (which held it) is hidden here. */
  onCloseDrawer?: () => void;
  /** True only when the Chat tab is the visible main tab. Gates each pane's
   *  `active` so the engine's "currently viewing" marker is cleared when the
   *  user is on another tab (e.g. Dashboard) — a chat that finishes there is
   *  then correctly flagged "sin revisar". */
  chatVisible?: boolean;
  // ── Bridge `lxp:assistant:request v1` ─────────────────────────────────────
  /** RequestId del bridge externo cuando el `openReq` es `kind:"new-assistant"`.
   *  Se entrega al ChatPane con openAgentId=null para garantizar conversación
   *  NORMAL. Idempotente: el pane consume el id una sola vez tras enviar. */
  assistantRequestOpenRequestId?: string | null;
  /** Texto del request externo. */
  assistantRequestPrompt?: string | null;
  /** Modo del request externo: "auto" crea+envía; "prefill" solo rellena composer. */
  assistantRequestSubmit?: "auto" | "prefill" | null;
  assistantRequestServerEntries?: import("@/lib/assistant-request").AssistantServerEntry[];
  /** Nonce para que el ChatPane re-aplique el request si llega igual. */
  assistantRequestNonce?: number;
  /** Llamado por el ChatPane tras enviar/prefill; limpia el slot en el panel. */
  onAssistantRequestConsumed?: () => void;
}

/**
 * The chat. One pane for every provider: changing the AI here changes it for
 * every chat, project and agent, and leaves the open chat, its draft and its
 * attachments in place.
 */
export function ChatTab({ enabled, config, loading, availabilityLoading = false, providerCatalogs = {}, operationalProviders, selectableOperationalProviders, onRetryAvailability, onOpenProviders, onConfigChange, openReq, seedText, seedAutoSend, seedNewChat, seedNonce, onSeedConsumed, onCloseDrawer, chatVisible = true, assistantRequestOpenRequestId, assistantRequestPrompt, assistantRequestSubmit, assistantRequestServerEntries, assistantRequestNonce, onAssistantRequestConsumed }: ChatTabProps) {
  const t = useAssistantI18n().chatTab;
  // The composer is portaled into this slot on mobile so it sits between the
  // scroll area (order-1) and the provider sub-tabs (order-last), i.e. above
  // the provider tab bar and above the main nav.
  const mobileSlotRef = useRef<HTMLDivElement | null>(null);
  const [mobileSlotEl, setMobileSlotEl] = useState<HTMLElement | null>(null);
  useEffect(() => { setMobileSlotEl(mobileSlotRef.current); }, []);
  const configuredActiveProviders: AssistantProviderId[] = config
    ? (Object.keys(config.providers) as AssistantProviderId[]).filter(
        (id) => config.providers[id].active,
      )
    : [];
  const configuredSelectableProviders = config
    ? PROVIDER_ORDER.filter((id) => {
        const state = config.providers[id];
        return state?.active || (state?.mode === "api" ? state.api.hasApiKey : state?.cli.installed && state.cli.loggedIn);
      })
    : [];
  const activeProviders = operationalProviders ?? configuredActiveProviders;
  const selectableProviders = selectableOperationalProviders ?? configuredSelectableProviders;

  const { selection, failed, selectProvider, selectModel, selectEffort, refresh, settled } = useAiSelection(config, onConfigChange);
  const selected = selection?.provider ?? null;
  const cliHeaderTarget = useChatCliTarget();
  const [railVisible, setRailVisible] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(min-width: 1025px)").matches === true);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1025px)");
    const sync = () => setRailVisible(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  // Nobody has chosen an AI on this server yet: start on one that works.
  const firstUsable = activeProviders[0];
  const unchosen = Boolean(config && !config.defaultChatProvider && selected && firstUsable && !activeProviders.includes(selected));
  // Each automatic correction is tried once: a failed save must not loop.
  const corrected = useRef("");
  useEffect(() => {
    if (!unchosen || !firstUsable || corrected.current === firstUsable) return;
    corrected.current = firstUsable;
    selectProvider(firstUsable);
  }, [unchosen, firstUsable, selectProvider]);

  // The saved model can outlive the account's access to it. Only a verified
  // catalogue may clear it; an empty one proves nothing.
  const catalog = selected ? providerCatalogs[selected] : undefined;
  const modelOptions = (catalog?.models ?? []).filter((entry) => entry.available).map((entry) => entry.id);
  const staleModel = selection?.model && catalog?.status === "verified" && modelOptions.length && !modelOptions.includes(selection.model)
    ? `${selected}:${selection.model}` : "";
  useEffect(() => {
    if (!staleModel || corrected.current === staleModel) return;
    corrected.current = staleModel;
    selectModel("");
  }, [staleModel, selectModel]);

  // Another tab or device may have changed the shared selection meanwhile.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  if (loading || availabilityLoading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center text-sm text-muted-foreground">
        <i className="ti ti-loader-2 animate-spin text-4xl text-primary/70" aria-hidden></i>
        <p className="font-medium text-foreground">{t.loadingTitle}</p>
        <p className="text-xs">{t.loadingDescription}</p>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center text-sm text-muted-foreground">
        <i className="ti ti-plug-off text-4xl text-muted-foreground/40" aria-hidden></i>
        <p className="font-medium text-foreground">{t.disabledTitle}</p>
        <button type="button" onClick={onOpenProviders} className="mt-2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
          {t.goToProviders}
        </button>
      </div>
    );
  }

  if (activeProviders.length === 0) {
    return <PanelModulesDashboard
      onOpenProviders={onOpenProviders}
      onRetryAvailability={onRetryAvailability ?? (() => undefined)}
      checkingAvailability={availabilityLoading}
    />;
  }

  if (!config || !selection) return null;
  const provider = selection.provider;
  const slot = config.providers[provider];

  // Provider selector controller consumed by the integrated composer select.
  const mobileProviderNav: MobileNavController = {
    options: PROVIDER_ORDER.filter((id) => id === provider || selectableProviders.includes(id)).map((id) => ({
      id,
      label: PROVIDER_META[id].label.replace(/ \(.+\)$/, ""),
      mode: config.providers[id]?.mode,
      provider: true,
    })),
    selected: provider,
    onSelect: (id) => selectProvider(id as AssistantProviderId),
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* CLI usage bars — only in CLI mode. On mobile: order-first (very top). */}
      {slot?.mode === "cli" && (() => {
        const target = railVisible && typeof document !== "undefined" ? document.getElementById("server-cli-usage") : cliHeaderTarget;
        const usage = <div className="shrink-0 max-sm:order-first"><CliUsageBars key={provider} provider={provider} variant={railVisible && target ? "rail" : "compact"} /></div>;
        return target ? createPortal(usage, target) : usage;
      })()}

      {/* Chat scroll area — order-1 on mobile (top, below CLI bars). */}
      <div className="flex-1 min-h-0 relative max-sm:order-1">
        <ChatPane
          provider={provider}
          mode={slot?.mode ?? "api"}
          model={slot?.mode === "cli" ? slot.cli?.model : slot?.api?.model}
          selectedModel={selection.model}
          selectedEffort={selection.effort}
          onModelChange={selectModel}
          onEffortChange={selectEffort}
          selectionFailed={failed}
          selectionSettled={settled}
          onSelectionCommand={() => void refresh()}
          modelOptions={modelOptions}
          uiMode={config.uiMode ?? "simple"}
          voice={config.voice ?? null}
          approvalMode={config.approval?.mode ?? "manual"}
          // ── Routing del `ChatOpenRequest` por kind ──────────────────
          // Cada pane recibe los campos que aplican a SU kind (no se
          // mezclan). `new-assistant` SIEMPRE viaja como openAgentId=null
          // — garantiza conversación NORMAL aunque el pane esté agent-bound.
          openConversationId={
            openReq?.kind === "conversation"
              ? openReq.conversationId
              : null
          }
          openProjectId={
            openReq && (openReq.kind === "conversation" || openReq.kind === "agent")
              ? (openReq.projectId ?? null)
              : null
          }
          openAgentId={
            openReq?.kind === "agent"
              ? openReq.agentId
              : null
          }
          openConversationAgentId={
            openReq?.kind === "conversation"
              ? (openReq.conversationAgentId ?? null)
              : null
          }
          openNonce={openReq?.nonce ?? 0}
          seedText={seedText}
          seedAutoSend={seedAutoSend}
          seedNewChat={seedNewChat}
          seedNonce={seedNonce}
          onSeedConsumed={onSeedConsumed}
          mobileBottomSlot={mobileSlotEl}
          active={chatVisible}
          mobileProviderNav={mobileProviderNav}
          onCloseDrawer={onCloseDrawer}
          // ── Bridge `lxp:assistant:request v1` ───────────────────────
          // El ChatPane lo consume una sola vez tras enviar.
          assistantRequestOpenRequestId={assistantRequestOpenRequestId ?? null}
          assistantRequestPrompt={assistantRequestPrompt ?? null}
          assistantRequestSubmit={assistantRequestSubmit ?? null}
          assistantRequestServerEntries={assistantRequestServerEntries}
          assistantRequestNonce={assistantRequestNonce ?? 0}
          onAssistantRequestConsumed={onAssistantRequestConsumed}
        />
      </div>

      {/* Mobile composer slot — order-2: portaled textarea lands here, above
          the provider sub-tabs (order-last) and above the main nav (order-2
          at DrawerContent level). Desktop: hidden (composer renders inline). */}
      <div ref={mobileSlotRef} className="sm:hidden shrink-0 max-sm:order-2 bg-card" />
    </div>
  );
}
