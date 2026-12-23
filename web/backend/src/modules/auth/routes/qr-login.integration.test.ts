// The whole QR login over real routes, cookies, CSRF, tokens, limits and a
// disposable Redis. Only the identity lookup of the server is simulated.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, audit: vi.fn() }));
vi.mock("../services/live-authorization.service.js", () => ({ resolveLiveAuthorization: async (user: unknown) => user }));
vi.mock("../../admin/services/security-settings.service.js", () => ({ securitySettingsService: { read: async () => ({ loginAllowPassword: true, loginAllowQr: true, sessionDurationHours: 2, ...m.settings }) } }));
vi.mock("../services/auth.service.js", () => ({ authService: { logAudit: m.audit } }));

let dir: string, socket: string, redisProcess: ChildProcess, app: express.Express, redis: typeof import("../../../shared/redis/index.js"), tokens: typeof import("../services/token.service.js").tokenService;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "lxp-qr-test-"));
  socket = join(dir, "redis.sock");
  redisProcess = spawn("redis-server", ["--port", "0", "--unixsocket", socket, "--save", "", "--appendonly", "no"], { stdio: "ignore" });
  await vi.waitFor(() => { if (!existsSync(socket)) throw new Error("waiting for Redis"); }, 5000);
  redis = await import("../../../shared/redis/index.js");
  await redis.connectRedis(socket);
  ({ tokenService: tokens } = await import("../services/token.service.js"));
  const { authRouter } = await import("./auth.routes.js");
  app = express();
  app.use(express.json(), cookieParser(), authRouter);
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(error.statusCode ?? 500).json({ ok: false, code: error.code, error: error.message }));
}, 30_000);
afterAll(async () => { redis?.getRedis().disconnect(); redisProcess?.kill(); if (dir) rmSync(dir, { recursive: true, force: true }); });
beforeEach(async () => {
  m.settings = {}; m.audit.mockClear();
  // Never empty anything but the Redis this file started.
  if (redis.getRedis().options.path !== socket) throw new Error("Not the disposable Redis");
  await redis.getRedis().flushall();
});

/** One device with its own cookies, as the browser or the app would send them. */
function device(bearer?: string) {
  const jar = new Map<string, string>();
  const send = async (method: "get" | "post", path: string, body?: object) => {
    const call = request(app)[method](path).set("User-Agent", "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36");
    if (jar.size) call.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    if (jar.has("luxipanel_csrf")) call.set("X-CSRF-Token", decodeURIComponent(jar.get("luxipanel_csrf")!));
    if (bearer) call.set("Authorization", `Bearer ${bearer}`);
    const res = await (body ? call.send(body) : call);
    for (const line of (res.headers["set-cookie"] as unknown as string[] | undefined) ?? []) {
      const [pair, ...attributes] = line.split(";"), at = pair!.indexOf("=");
      if (attributes.some((a) => /domain=/i.test(a))) continue;
      jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    return res;
  };
  return { jar, send };
}
const phoneToken = (change: object = {}) => tokens.signWithExpiry({ userId: 7, username: "ana", displayName: "Ana", role: "admin", modules: [], kind: "admin", bridgeSessionId: "phone", local: true, remember: true, ...change } as any, Date.now() + 86_400_000).token;
async function open() {
  const computer = device(), phone = device(phoneToken());
  await computer.send("get", "/api/auth/csrf"); await phone.send("get", "/api/auth/csrf");
  const asked = await computer.send("post", "/api/auth/qr/request", {});
  expect(asked.status).toBe(201);
  const { requestId, secret, match } = asked.body.data;
  return { computer, phone, requestId, match, poll: (seen = "pending") => computer.send("post", "/api/auth/qr/poll", { requestId, secret, seen }) };
}

it("signs the computer in, with its own session, after approving on the phone", async () => {
  const { computer, phone, requestId, match, poll } = await open();
  expect(computer.jar.has("luxipanel_session")).toBe(false);
  const seen = await phone.send("post", "/api/auth/qr/inspect", { requestId });
  expect(seen.body.data).toMatchObject({ username: "ana", match, browser: "Chrome · Windows" });
  expect((await poll()).body.data).toEqual({ status: "scanned" });
  expect((await phone.send("post", "/api/auth/qr/approve", { requestId })).status).toBe(200);
  const done = await poll("scanned");
  expect(done.body.data.status).toBe("approved");
  const cookie = computer.jar.get("luxipanel_session")!;
  expect(JSON.stringify(done.body)).not.toContain(cookie);
  expect(m.audit).toHaveBeenCalledWith("qr_login", 7, "info", expect.objectContaining({ userAgent: expect.stringContaining("Chrome") }));
  const session = await tokens.verify(cookie);
  expect(session).toMatchObject({ username: "ana", viaQr: true, remember: false });
  expect(session!.bridgeSessionId).not.toBe("phone");
  expect(session!.exp! * 1000 - Date.now()).toBeLessThanOrEqual(2 * 3_600_000);

  // It cannot approve another computer, and closing it leaves the phone alone.
  const other = await open();
  expect((await computer.send("post", "/api/auth/qr/inspect", { requestId: other.requestId })).body.code).toBe("QR_LOGIN_FORBIDDEN");
  await tokens.revoke(cookie);
  expect((await computer.send("post", "/api/auth/qr/inspect", { requestId: other.requestId })).status).toBe(401);
  expect((await phone.send("post", "/api/auth/qr/inspect", { requestId })).status).toBe(404);
  expect((await phone.send("post", "/api/auth/qr/inspect", { requestId: other.requestId })).status).toBe(200);
}, 20_000);

it("tells the computer when the phone refuses", async () => {
  const { phone, requestId, poll, computer } = await open();
  await phone.send("post", "/api/auth/qr/inspect", { requestId });
  expect((await phone.send("post", "/api/auth/qr/reject", { requestId })).status).toBe(200);
  expect((await poll("scanned")).body.data).toEqual({ status: "rejected" });
  expect(computer.jar.has("luxipanel_session")).toBe(false);
});

it("needs a CSRF token, a signed-in phone and an enabled method", async () => {
  const { requestId, computer } = await open();
  expect((await device().send("post", "/api/auth/qr/request", {})).status).toBe(403);
  expect((await computer.send("post", "/api/auth/qr/approve", { requestId })).status).toBe(401);
  m.settings = { loginAllowQr: false };
  expect((await computer.send("post", "/api/auth/qr/request", {})).body.code).toBe("QR_LOGIN_DISABLED");
});

it("counts QR requests apart from password attempts", async () => {
  const { computer } = await open();
  for (let i = 0; i < 12; i++) expect((await computer.send("post", "/api/auth/qr/request", {})).status).toBe(201);
  const keys: string[] = await redis.getRedis().keys("rl:*");
  expect(keys.length).toBeGreaterThan(0);
  expect(keys.every((key) => key.startsWith("rl:qr-request:"))).toBe(true);
  for (let i = 0; i < 20; i++) await computer.send("post", "/api/auth/qr/request", {});
  expect((await computer.send("post", "/api/auth/qr/request", {})).status).toBe(429);
});
