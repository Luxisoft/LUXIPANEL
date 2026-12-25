// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { getDirect } from "../api/serverApi";

/** Authenticated source for an image the panel serves by path. */
export function serverMediaSource(serverId: string, path: string) {
  const target = getDirect(serverId);
  return target ? { uri: target.baseUrl + path, headers: { Cookie: `luxipanel_session=${target.jwt}`, Authorization: `Bearer ${target.jwt}`, ...(target.bridgeSessionId ? { "X-Bridge-Session-Id": target.bridgeSessionId } : {}) } } : undefined;
}
