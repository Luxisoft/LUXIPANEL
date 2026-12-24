// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { callServerApi } from "../api/serverApi";
import { useServerResource } from "./useServerApi";

type SessionUser = { username?: string; role?: string; kind?: string; modules?: string[]; owner?: string; tenantId?: unknown; permissions?: { actions?: string[] } };

/** The panel's own rule (`lib/auth.ts`): administrators may do everything, the rest what their role lists. */
export function hasAction(user: SessionUser | undefined, action: string): boolean {
  if (user?.kind === "admin") return true;
  const actions = user?.permissions?.actions ?? [];
  return actions.includes(action) || actions.includes("*") || actions.includes(`${action.split(".")[0]}.*`);
}

/** Person signed in to the server. It only decides what to show; the server checks every request again. */
export function useServerUser(panelId: string, token: string) {
  const session = useServerResource<{ user?: SessionUser }>(() => callServerApi(panelId, token, "GET", "/api/session"), [panelId, token]);
  const user = session.data?.user;
  const owner = user?.owner ?? "";
  return {
    ready: !!session.data || !!session.error || !!session.guardCode,
    username: user?.username ?? "",
    role: user?.role ?? "",
    admin: user?.kind === "admin",
    hosting: user?.kind === "hosting" || user?.tenantId !== undefined,
    /** Databases of a hosting account start with it. */
    databasePrefix: /^[a-z][a-z0-9_]*$/.test(owner) ? `${owner}_` : "",
    hasModule: (id: string) => user?.kind === "admin" || !!user?.modules?.includes(id),
    can: (action: string) => hasAction(user, action),
    reload: session.reload,
  };
}
