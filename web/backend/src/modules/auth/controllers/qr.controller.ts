// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** QR login: a signed-in phone authorizes a computer. See services/qr-auth.service.ts. */
import { z } from "zod";
import type { Request, Response } from "express";
import { AppError, AuthError } from "../../../shared/errors/index.js";
import { ErrorCodes } from "../../../shared/errors/codes.js";
import { getDirectExecutorByBridgeSessionId } from "../../../shared/executor/factory.js";
import { localExecutor, runWithExecutor } from "../../../shared/executor/index.js";
import { panelOriginFromRequest } from "../../../shared/http/panel-origin.js";
import { requestMeta } from "../../../shared/http/request-meta.js";
import { asyncHandler } from "../../../shared/types/index.js";
import { securitySettingsService } from "../../admin/services/security-settings.service.js";
import { extractToken } from "../middlewares/session.middleware.js";
import { authService } from "../services/auth.service.js";
import { resolveEffectiveLoginMethods } from "../services/login-methods.service.js";
import { qrAuthService } from "../services/qr-auth.service.js";
import { configuredSessionExpiry } from "../services/session-duration.js";
import { tokenService } from "../services/token.service.js";

const opaque = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const requestSchema = z.object({ requestId: opaque }).strict();
const pollSchema = z.object({ requestId: opaque, secret: opaque, seen: z.enum(["pending", "scanned"]).default("pending") }).strict();

async function requireEnabled(res: Response): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  if (!(await resolveEffectiveLoginMethods()).qr) throw new AppError("QR login is disabled.", 403, ErrorCodes.QR_LOGIN_DISABLED);
}

export const qrController = {
  /** POST /api/auth/qr/request — the login page asks for a code to show. */
  request: asyncHandler(async (req: Request, res: Response) => {
    await requireEnabled(res);
    res.status(201).json({ ok: true, data: await qrAuthService.createRequest({ origin: panelOriginFromRequest(req), ...requestMeta(req) }) });
  }),

  /** POST /api/auth/qr/inspect — the app scanned it: who is asking? */
  inspect: asyncHandler(async (req: Request, res: Response) => {
    await requireEnabled(res);
    const { requestId } = requestSchema.parse(req.body);
    res.json({ ok: true, data: await qrAuthService.inspect(requestId, extractToken(req) ?? "") });
  }),

  approve: asyncHandler(async (req: Request, res: Response) => {
    await requireEnabled(res);
    const { requestId } = requestSchema.parse(req.body);
    await qrAuthService.approve(requestId, extractToken(req) ?? "");
    res.json({ ok: true });
  }),

  reject: asyncHandler(async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    const { requestId } = requestSchema.parse(req.body);
    await qrAuthService.reject(requestId, extractToken(req) ?? "");
    res.json({ ok: true });
  }),

  /** POST /api/auth/qr/poll — the login page waits and, once approved, signs in. */
  poll: asyncHandler(async (req: Request, res: Response) => {
    await requireEnabled(res);
    const { requestId, secret, seen } = pollSchema.parse(req.body);
    let gone = false;
    res.on("close", () => { gone = !res.writableEnded; });
    const { status, source } = await qrAuthService.poll(requestId, secret, seen, () => gone);
    if (status !== "approved" || !source) { res.json({ ok: true, data: { status } }); return; }

    const executor = source.direct
      ? await getDirectExecutorByBridgeSessionId(source.bridgeSessionId ?? "", source.targetId, source.targetName)
      : localExecutor;
    if (!executor) throw new AuthError("Invalid or expired session");
    const settings = await securitySettingsService.read(executor);
    const session = await qrAuthService.issue(source, configuredSessionExpiry(settings.sessionDurationHours));
    tokenService.setSessionCookie(res, session.token, false, session.expiresAt);
    await runWithExecutor(executor, () => authService.logAudit("qr_login", source.userId, "info", requestMeta(req)));
    res.json({ ok: true, data: { status, expiresAt: session.expiresAt } });
  }),
};
