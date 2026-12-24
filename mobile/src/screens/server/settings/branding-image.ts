// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { getDirect } from "../../../api/serverApi";

/** Session headers travel only to the panel itself, never to an outside address. */
export function brandingSource(panelId: string, url: string) {
  if (/^(https?:|data:)/i.test(url)) return { uri: url };
  const direct = getDirect(panelId);
  return {
    uri: `${direct?.baseUrl ?? ""}${url.startsWith("/") ? "" : "/"}${url}`,
    headers: { Authorization: `Bearer ${direct?.jwt ?? ""}`, ...(direct?.bridgeSessionId ? { "X-Bridge-Session-Id": direct.bridgeSessionId } : {}) },
  };
}
