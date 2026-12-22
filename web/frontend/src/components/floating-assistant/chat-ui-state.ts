// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { ChatAttachment } from "./assistant-api";
import { TARGET_SCOPE_SESSION_KEY } from "@/lib/api-client";

/**
 * Per-page-session persistence of the chat tab's UI state.
 *
 * vaul unmounts `DrawerContent` when the drawer closes, so every component-local
 * `useState` inside ChatTab/ChatPane (the open conversation, the composer draft,
 * the selected project scope) is lost on close —
 * even though the conversation turns themselves survive in the `chatEngine`
 * singleton. This module mirrors that engine: a plain module-level store that
 * lives for the page session so reopening the drawer restores the chat exactly
 * as the user left it.
 *
 * A LIGHTWEIGHT slice (the open conversation id, its project scope and the
 * unsent composer draft) is ALSO mirrored to
 * `sessionStorage` so a full page reload (F5) reopens the same chat with the
 * half-typed message intact — `ChatPane` re-attaches to any still-live backend
 * run on mount. Staged attachments are deliberately NOT persisted (base64 →
 * storage-quota / sensitive content). Persistence is namespaced by the active
 * target scope and wiped on a target switch, so one server's conversation ids
 * never reopen against another (managed isolation).
 */
export interface PaneUiState {
  /** Open conversation id, or null for an unsent "new chat". */
  activeId: string | null;
  /** Unsent composer text. */
  draft: string;
  /** Selected project scope (null = loose chats). */
  currentProjectId: string | null;
  /** Custom agent bound to the open chat (null = none). */
  currentAgentId: string | null;
  /** Staged-but-unsent attachments. */
  attachments: ChatAttachment[];
}

const EMPTY: PaneUiState = { activeId: null, draft: "", currentProjectId: null, currentAgentId: null, attachments: [] };

// One snapshot: the open chat does not depend on the selected provider.
let pane: PaneUiState = { ...EMPTY };

// ── sessionStorage persistence (survives F5; cleared on tab close) ──────────
const STORAGE_KEY = "lxp.assistant.paneState.v2";
// Set by the server switcher (scripts/extracted/layouts/server-switcher.ts).
// Used to namespace persisted state per target so a stale chat from server A
// never reopens against server B. Re-uses the canonical key from api-client
// (value identical to the former "panel-active-target-scope" literal).
const TARGET_SCOPE_KEY = TARGET_SCOPE_SESSION_KEY;

type PersistedPane = Partial<Omit<PaneUiState, "attachments">>;
interface PersistedState {
  scope: string;
  pane?: PersistedPane;
  /** Written by versions that kept one pane per provider. */
  activeProvider?: string | null;
  panes?: Record<string, PersistedPane> | null;
}

function targetScope(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.sessionStorage.getItem(TARGET_SCOPE_KEY) || "").trim();
  } catch {
    return "";
  }
}

function persist(): void {
  if (typeof window === "undefined") return;
  const { attachments: _notPersisted, ...saved } = pane;
  const out: PersistedState = { scope: targetScope(), pane: saved };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(out));
  } catch {
    /* quota / disabled storage — in-memory state still works for this session */
  }
}

function hydrate(): void {
  if (typeof window === "undefined") return;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return;
  }
  if (!raw) return;
  try {
    const p = JSON.parse(raw) as PersistedState;
    // Drop state stored under a different target — its conversation ids belong
    // to another server and must not reopen here.
    if (!p || p.scope !== targetScope()) {
      try { window.sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      return;
    }
    const saved = p.pane ?? (p.activeProvider ? p.panes?.[p.activeProvider] : undefined);
    pane = {
      ...EMPTY,
      activeId: saved?.activeId ?? null,
      currentProjectId: saved?.currentProjectId ?? null,
      currentAgentId: saved?.currentAgentId ?? null,
      draft: typeof saved?.draft === "string" ? saved.draft : "",
    };
  } catch {
    /* corrupt blob — start clean */
  }
}

hydrate();

// A target switch invalidates every persisted/open conversation (they are
// per-server). Wipe so nothing from the previous server bleeds into the new one.
if (typeof window !== "undefined") {
  for (const event of ["luxipanel:target-changed", "luxipanel:logout", "luxipanel:session-ended", "luxipanel:session-started"]) window.addEventListener(event, () => {
    pane = { ...EMPTY };
    try { window.sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  });
}

export const chatUiState = {
  getPane(): PaneUiState {
    return { ...pane };
  },
  patchPane(patch: Partial<PaneUiState>): void {
    pane = { ...pane, ...patch };
    persist();
  },
};
