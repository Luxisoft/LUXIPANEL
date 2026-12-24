// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { createContext, type ReactNode } from "react";

export type ModuleAction = { label: string; icon?: ReactNode; onPress: () => void; disabled?: boolean; /** In the title bar, text beside the icon. */ showLabel?: boolean };

/**
 * The visible main table owns the module's actions: its menu lists them and the
 * header stops showing them. Views without a table keep them in the header.
 */
export function createModuleActionsStore() {
  let owners: symbol[] = [];
  let actions: ModuleAction[] = [];
  let selection: { owner: symbol; rows: () => unknown[] } | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  return {
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    owner: () => owners[0],
    actions: () => actions,
    /** Read when the menu opens, so a change needs no notification. */
    setActions: (next: ModuleAction[]) => { actions = next; },
    /** Rows marked in the visible table, read when a question is sent. */
    selection: () => selection && selection.owner === owners[0] ? selection.rows() : [],
    claim: (owner: symbol, rows?: () => unknown[]) => {
      if (rows) selection = { owner, rows };
      owners = [...owners, owner];
      notify();
      return () => { owners = owners.filter(item => item !== owner); if (selection?.owner === owner) selection = null; notify(); };
    },
  };
}
export const ModuleActionsContext = createContext<ReturnType<typeof createModuleActionsStore> | null>(null);
