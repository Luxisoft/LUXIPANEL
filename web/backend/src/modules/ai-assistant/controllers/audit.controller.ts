// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * AI Assistant — audit + provider health endpoints.
 *
 *   GET /api/ai/audit   — newest tool_use events on this target
 *                         (?limit&offset&provider; adds total and providers)
 *   GET /api/ai/health  — provider.ping() for the active provider
 */

import type { Request, Response } from "express";
import { asyncHandler } from "../../../shared/types/index.js";
import { getExecutor } from "../../../shared/executor/index.js";
import { assistantAuditRepository } from "../repositories/assistant-audit.repository.js";
import { agentService } from "../services/agent.service.js";

export const auditController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const executor = getExecutor(req);
    const integer = (value: unknown, fallback: number, min: number, max: number) => {
      const parsed = typeof value === "string" && value.trim() ? Number(value) : NaN;
      return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.trunc(parsed))) : fallback;
    };
    const provider = typeof req.query["provider"] === "string" ? req.query["provider"].trim() : "";
    const page = await assistantAuditRepository.page(executor, {
      limit: integer(req.query["limit"], 100, 1, 500),
      offset: integer(req.query["offset"], 0, 0, Number.MAX_SAFE_INTEGER),
      ...(provider ? { provider } : {}),
    });
    res.json({ ok: true, ...page });
  }),

  health: asyncHandler(async (req: Request, res: Response) => {
    const executor = getExecutor(req);
    const ping = await agentService.ping(executor);
    res.json({ ok: true, ping });
  }),
};
