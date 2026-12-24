// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { getDirect } from "../api/serverApi";

/** Role written in the session of the panel. Only decides what to show: the server checks it again. */
export function isPanelAdmin(panelId: string): boolean {
  try {
    const claims = JSON.parse(atob(getDirect(panelId)!.jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return !claims.kind || claims.kind === "admin";
  } catch { return true; }
}
