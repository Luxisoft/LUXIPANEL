import { getDirect } from "../api/serverApi";

export type SessionClaims = { username: string; kind: string; admin: boolean };

/** Who signed in to this panel, read from the session itself; the server still decides every request. */
export function sessionClaims(panelId: string): SessionClaims {
  try {
    const claims = JSON.parse(atob(getDirect(panelId)!.jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { username?: string; kind?: string };
    return { username: claims.username ?? "", kind: claims.kind ?? "user", admin: claims.kind === "admin" };
  } catch { return { username: "", kind: "user", admin: false }; }
}
