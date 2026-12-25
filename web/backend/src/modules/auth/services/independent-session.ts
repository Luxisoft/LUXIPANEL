// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { randomUUID } from "node:crypto";
import { AuthError } from "../../../shared/errors/index.js";
import { sshCredentialsCache } from "./ssh-credentials-cache.service.js";
import { tokenService, type TokenPayload } from "./token.service.js";

/** A complete panel session: never a half-finished login, a scoped tool token or an external guest. */
export function isFullSession(payload: TokenPayload | null): payload is TokenPayload {
  return !!payload && payload.kind !== "mfa_pending" && payload.role !== "mfa_pending"
    && !payload.mcpScope && payload.kind !== "external-guest";
}

/** Sign a session for another device. It has its own token and server connection,
 *  so logging out on either device never closes the other. */
export async function signIndependentSession(source: TokenPayload, expiresAt: number): Promise<{ token: string; expiresAt: number }> {
  const payload = { ...source };
  if (source.bridgeSessionId) {
    const bridge = randomUUID();
    if (source.direct) {
      const material = await sshCredentialsCache.get(source.bridgeSessionId);
      if (!material) throw new AuthError("Server session expired.");
      await sshCredentialsCache.put(bridge, material, Math.ceil((expiresAt - Date.now()) / 1000));
    }
    payload.bridgeSessionId = bridge;
  }
  return tokenService.signWithExpiry(payload, expiresAt);
}
