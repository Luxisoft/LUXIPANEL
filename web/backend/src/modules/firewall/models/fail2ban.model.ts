// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Fail2ban domain shapes — one configured jail and its current bans.
 */

export interface JailStatus {
  name: string;
  active: boolean;
  filter: string | null;
  /** Failed attempts inside the detection window, and since the service started. */
  currentlyFailed: number;
  totalFailed: number;
  currentlyBanned: number;
  totalBanned: number;
  bannedIPs: string[];
}

/** What the panel needs to tell "no bans" from "not protecting this server". */
export interface Fail2banOverview {
  installed: boolean;
  running: boolean;
  /** Why the state could not be read; null when it simply is not running. */
  error: string | null;
  jails: JailStatus[];
}
