import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { sessionClaims } from "../../lib/session-claims";
import { rootProjects, type ProjectNode } from "./project-scope";

const KEY = "lxp.assistant.chatProjects";
const NONE: string[] = [];
const listeners = new Set<() => void>();
let hidden: Record<string, string[]> = {};
const ready = AsyncStorage.getItem(KEY).then(raw => {
  const saved: unknown = JSON.parse(raw ?? "{}");
  // What was changed before the read finished wins over what was stored.
  if (saved && typeof saved === "object") hidden = { ...saved as Record<string, string[]>, ...hidden };
}).catch(() => undefined).finally(() => listeners.forEach(listener => listener()));

/** Only filters the options of the picker: never removes projects, history or the active one. */
export function visibleChatProjects<T extends ProjectNode>(projects: T[], hiddenIds: string[], selectedRootId?: string | null): T[] {
  return rootProjects(projects).filter(project => !hiddenIds.includes(project.id) || project.id === selectedRootId);
}

/** Kept on this phone for each server and user. */
export function useChatProjectVisibility(panelId: string) {
  const scope = `${panelId}:${sessionClaims(panelId).username}`;
  const hiddenIds = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => hidden[scope] ?? NONE, () => NONE);
  return {
    hiddenIds,
    setVisible: async (ids: string[], visible: boolean) => {
      await ready;
      const next = new Set(hidden[scope] ?? []);
      for (const id of ids) if (visible) next.delete(id); else next.add(id);
      hidden = { ...hidden, [scope]: [...next] };
      listeners.forEach(listener => listener());
      await AsyncStorage.setItem(KEY, JSON.stringify(hidden));
    },
  };
}
