// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type FolderTab = { id: string; path: string; back: string[] };
export type Layout = "list" | "grid";
type Tabs = { tabs: FolderTab[]; active: string; layout: Layout };
const MAX_BACK = 50;
let serial = 0;
export const newTab = (path: string): FolderTab => ({ id: `${Date.now().toString(36)}${serial++}`, path, back: [] });

/** Opens a folder in the active tab; the previous one is kept for "back". */
export const visit = (state: Tabs, path: string): Tabs => ({ ...state, tabs: state.tabs.map(tab => tab.id !== state.active || tab.path === path ? tab : { ...tab, path, back: [...tab.back, tab.path].slice(-MAX_BACK) }) });
export const goBack = (state: Tabs): Tabs => ({ ...state, tabs: state.tabs.map(tab => tab.id !== state.active || !tab.back.length ? tab : { ...tab, path: tab.back[tab.back.length - 1], back: tab.back.slice(0, -1) }) });
/** The last tab is never closed; the neighbour takes the place of the active one. */
export function closeTab(state: Tabs, id: string): Tabs {
  const at = state.tabs.findIndex(tab => tab.id === id);
  if (at < 0 || state.tabs.length < 2) return state;
  const tabs = state.tabs.filter(tab => tab.id !== id);
  return { ...state, tabs, active: state.active === id ? tabs[Math.max(0, at - 1)].id : state.active };
}
export function parseTabs(raw: string | null): Tabs | null {
  try {
    const data = JSON.parse(raw ?? "") as { paths?: unknown[]; active?: number; layout?: string };
    const tabs = (data.paths ?? []).filter((path): path is string => typeof path === "string" && path.startsWith("/")).map(newTab);
    return tabs.length ? { tabs, active: (tabs[data.active ?? 0] ?? tabs[0]).id, layout: data.layout === "grid" ? "grid" : "list" } : null;
  } catch { return null; }
}

/** Folder tabs and view of each server, kept in the phone like the web keeps them in the browser. */
export function useFolderTabs(panelId: string, start: string | null) {
  const key = `lp.app.files.tabs.v1.${panelId}`;
  const [state, setState] = useState<Tabs | null>(null), saved = useRef<Tabs | null | undefined>(undefined);
  useEffect(() => {
    if (start === null || state) return;
    let alive = true;
    const first = (): Tabs => { const tab = newTab(start); return { tabs: [tab], active: tab.id, layout: "list" }; };
    void AsyncStorage.getItem(key).then(parseTabs, () => null).then(old => { if (alive) setState(current => current ?? old ?? first()); });
    return () => { alive = false; };
  }, [key, start, state]);
  useEffect(() => {
    if (!state || saved.current === state) return;
    saved.current = state;
    void AsyncStorage.setItem(key, JSON.stringify({ paths: state.tabs.map(tab => tab.path), active: state.tabs.findIndex(tab => tab.id === state.active), layout: state.layout })).catch(() => {});
  }, [key, state]);
  const update = useCallback((change: (old: Tabs) => Tabs) => setState(old => old && change(old)), []);
  return { state, update };
}
