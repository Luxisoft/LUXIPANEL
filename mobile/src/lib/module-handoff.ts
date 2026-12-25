// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Data one module leaves for the next one it opens (the web's `?tab=…&ip=…`). Read once. */
const waiting = new Map<string, unknown>();
export const leaveFor = (panelId: string, moduleId: string, data: unknown) => { waiting.set(`${panelId}\n${moduleId}`, data); };
export function takeHandoff<T>(panelId: string, moduleId: string): T | undefined {
  const key = `${panelId}\n${moduleId}`, data = waiting.get(key) as T | undefined;
  waiting.delete(key);
  return data;
}
