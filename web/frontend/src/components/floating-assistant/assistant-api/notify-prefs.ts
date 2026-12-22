// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { api } from "@/lib/api-client";

/** Assistant notification preferences (instance-level). v1: a single toggle for
 *  "notify my devices (web/app/desktop) when a chat finishes". */
export const notifyPrefsApi = {
  async get(): Promise<boolean> {
    const res = await api.get<{ ok: boolean; chatFinished: boolean }>("/api/ai/notify-prefs");
    return res.data?.chatFinished ?? true;
  },
  async set(chatFinished: boolean): Promise<boolean> {
    const res = await api.put<{ ok: boolean; chatFinished: boolean }>("/api/ai/notify-prefs", { chatFinished });
    return res.data?.chatFinished ?? chatFinished;
  },
};
