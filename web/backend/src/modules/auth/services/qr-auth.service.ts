// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * QR login — a phone that is already signed in lets a computer in.
 *
 *  1. The computer asks for a request. It shows `requestId` in the QR and keeps
 *     `secret` in memory: whoever photographs the QR cannot collect the session.
 *  2. The app scans it (`inspect`) and shows who is asking plus a two-digit
 *     number that must match the one on the computer.
 *  3. The same user approves or rejects, once.
 *  4. The computer collects its own session with `secret`, once.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { authConfig } from "../../../config/auth.js";
import { AppError } from "../../../shared/errors/index.js";
import { ErrorCodes } from "../../../shared/errors/codes.js";
import { getRedis } from "../../../shared/redis/index.js";
import { aesGcmDecryptFields, aesGcmEncryptFields, aesKeyFromSha256 } from "../../../shared/utils/aes-gcm.js";
import { isFullSession, signIndependentSession } from "./independent-session.js";
import { tokenService, type TokenPayload } from "./token.service.js";

export const QR_TTL_SECONDS = 300;
const POLL_WAIT_MS = 20_000;
const POLL_STEP_MS = 1_000;

export type QrStatus = "pending" | "scanned" | "approved" | "rejected" | "expired";
interface QrRequest { secretHash: string; match: string; origin: string; ip: string; browser: string; expiresAt: number }
type Decision = { status: "rejected" } | { status: "approved"; token: ReturnType<typeof aesGcmEncryptFields> };
export interface QrDetails { origin: string; username: string; match: string; ip: string; browser: string; expiresAt: number }

const random = () => randomBytes(32).toString("base64url");
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const key = (kind: "request" | "scanned" | "decision", requestId: string) => `auth:qr:${kind}:${hash(requestId)}`;
const sealKey = () => aesKeyFromSha256(`qr-auth:${authConfig.jwt.secret}`);
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Never 401: the app would read it as its own session having expired.
const expired = () => new AppError("The QR code expired or was already used.", 404, ErrorCodes.QR_LOGIN_EXPIRED);
const forbidden = () => new AppError("This session cannot approve a QR login.", 403, ErrorCodes.QR_LOGIN_FORBIDDEN);

/** "Chrome · Windows", for the person who has to recognise their own computer. */
export function describeBrowser(userAgent: string): string {
  const browser = [[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/Firefox\//, "Firefox"], [/Electron\//, "LUXIPANEL"], [/Chrome\//, "Chrome"], [/Safari\//, "Safari"]]
    .find(([match]) => (match as RegExp).test(userAgent))?.[1];
  const system = [[/Windows/, "Windows"], [/Android/, "Android"], [/iPhone|iPad/, "iOS"], [/Mac OS X/, "macOS"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]]
    .find(([match]) => (match as RegExp).test(userAgent))?.[1];
  return [browser, system].filter(Boolean).join(" · ");
}

async function readRequest(requestId: string): Promise<{ request: QrRequest; ttl: number }> {
  const raw = await getRedis().get(key("request", requestId));
  if (!raw) throw expired();
  const request = JSON.parse(raw) as QrRequest;
  const ttl = Math.ceil((request.expiresAt - Date.now()) / 1000);
  if (ttl <= 0) throw expired();
  return { request, ttl };
}

async function approver(token: string): Promise<TokenPayload> {
  const session = await tokenService.verify(token);
  // A session born from a QR cannot approve another one, so nobody can keep
  // chaining sessions past the configured duration.
  if (!isFullSession(session) || session.viaQr) throw forbidden();
  return session;
}

const identity = (session: TokenPayload) => `${session.kind}:${session.userId}:${session.username}`;

async function decide(requestId: string, token: string, decision: (session: TokenPayload) => Decision): Promise<void> {
  const session = await approver(token);
  const { ttl } = await readRequest(requestId);
  if (await getRedis().get(key("scanned", requestId)) !== identity(session)) throw expired();
  // NX: approve and reject at the same time still leave a single answer.
  if (await getRedis().set(key("decision", requestId), JSON.stringify(decision(session)), "EX", ttl, "NX") !== "OK") throw expired();
}

export const qrAuthService = {
  async createRequest(input: { origin: string; ip: string; userAgent: string }) {
    const requestId = random(), secret = random(), match = String(randomInt(10, 100));
    const expiresAt = Date.now() + QR_TTL_SECONDS * 1000;
    const request: QrRequest = { secretHash: hash(secret), match, origin: input.origin, ip: input.ip, browser: describeBrowser(input.userAgent), expiresAt };
    await getRedis().setex(key("request", requestId), QR_TTL_SECONDS, JSON.stringify(request));
    return { requestId, secret, match, expiresAt };
  },

  /** Called by the app after scanning. The first account to scan owns the request. */
  async inspect(requestId: string, token: string): Promise<QrDetails> {
    const session = await approver(token);
    const { request, ttl } = await readRequest(requestId);
    const redis = getRedis(), owner = identity(session);
    if (await redis.get(key("decision", requestId))) throw expired();
    if (await redis.set(key("scanned", requestId), owner, "EX", ttl, "NX") !== "OK" && await redis.get(key("scanned", requestId)) !== owner) throw expired();
    return { origin: request.origin, username: session.username, match: request.match, ip: request.ip, browser: request.browser, expiresAt: request.expiresAt };
  },

  approve(requestId: string, token: string): Promise<void> {
    return decide(requestId, token, () => ({ status: "approved", token: aesGcmEncryptFields(token, sealKey()) }));
  },

  reject(requestId: string, token: string): Promise<void> {
    return decide(requestId, token, () => ({ status: "rejected" }));
  },

  /** Wait for news up to 20 s, so an open login page makes very few requests. */
  async poll(requestId: string, secret: string, seen: QrStatus, isGone: () => boolean = () => false): Promise<{ status: QrStatus; source?: TokenPayload }> {
    const until = Date.now() + POLL_WAIT_MS;
    for (;;) {
      let current;
      try { current = await readRequest(requestId); } catch (error) {
        if (error instanceof AppError) return { status: "expired" };
        throw error;
      }
      if (!sameHash(current.request.secretHash, hash(secret))) return { status: "expired" };
      // Do not consume an approval for a browser that already left.
      if (isGone()) return { status: seen };
      const raw = await getRedis().getdel(key("decision", requestId));
      if (raw) {
        await getRedis().del(key("request", requestId), key("scanned", requestId));
        const decision = JSON.parse(raw) as Decision;
        if (decision.status === "rejected") return { status: "rejected" };
        // The phone may have logged out between approving and now.
        const source = await tokenService.verify(aesGcmDecryptFields(decision.token, sealKey()));
        return isFullSession(source) ? { status: "approved", source } : { status: "expired" };
      }
      const status: QrStatus = await getRedis().get(key("scanned", requestId)) ? "scanned" : "pending";
      if (status !== seen || Date.now() + POLL_STEP_MS > until) return { status };
      await new Promise((resolve) => setTimeout(resolve, POLL_STEP_MS));
    }
  },

  /** The computer's own session: normal duration, starting now, never "remember me". */
  issue(source: TokenPayload, expiresAt: number): Promise<{ token: string; expiresAt: number }> {
    return signIndependentSession({ ...source, authTime: Math.floor(Date.now() / 1000), remember: false, viaQr: true }, expiresAt);
  },
};
