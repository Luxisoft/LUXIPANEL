// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { createContext, type ReactNode } from "react";

export type ModuleAction = { label: string; icon?: ReactNode; onPress: () => void; disabled?: boolean };

/**
 * The visible main table owns the module's actions: its menu lists them and the
 * header stops showing them. Views without a table keep them in the header.
 */
export function createModuleActionsStore() {
  let owners: symbol[] = [];
  let actions: ModuleAction[] = [];
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  return {
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    owner: () => owners[0],
    actions: () => actions,
    /** Read when the menu opens, so a change needs no notification. */
    setActions: (next: ModuleAction[]) => { actions = next; },
    claim: (owner: symbol) => {
      owners = [...owners, owner];
      notify();
      return () => { owners = owners.filter(item => item !== owner); notify(); };
    },
  };
}
export const ModuleActionsContext = createContext<ReturnType<typeof createModuleActionsStore> | null>(null);
