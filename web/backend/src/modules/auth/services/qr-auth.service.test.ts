import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ store: new Map<string, string>(), sessions: new Map<string, any>(), sign: vi.fn(), getMaterial: vi.fn(), putMaterial: vi.fn() }));
vi.mock("../../../shared/redis/index.js", () => ({ getRedis: () => ({
  get: async (k: string) => h.store.get(k) ?? null,
  setex: async (k: string, _t: number, v: string) => { h.store.set(k, v); },
  set: async (k: string, v: string, _ex: string, _ttl: number, nx: string) => { if (nx === "NX" && h.store.has(k)) return null; h.store.set(k, v); return "OK"; },
  getdel: async (k: string) => { const v = h.store.get(k) ?? null; h.store.delete(k); return v; },
  del: async (...keys: string[]) => keys.forEach((k) => h.store.delete(k)),
}) }));
vi.mock("../../../config/auth.js", () => ({ authConfig: { jwt: { secret: "test-key-only" } } }));
vi.mock("./token.service.js", () => ({ tokenService: { verify: async (token: string) => h.sessions.get(token) ?? null, signWithExpiry: h.sign } }));
vi.mock("./ssh-credentials-cache.service.js", () => ({ sshCredentialsCache: { get: h.getMaterial, put: h.putMaterial } }));
import { describeBrowser, qrAuthService as service } from "./qr-auth.service.js";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const alice = { userId: 7, username: "alice", kind: "admin", role: "admin", modules: [], exp: 4102444800, authTime: 1000, bridgeSessionId: "phone-bridge", local: true, remember: true };
const create = () => service.createRequest({ origin: "https://panel.example", ip: "203.0.113.9", userAgent: CHROME });
const scanned = async () => { const request = await create(); await service.inspect(request.requestId, "phone"); return request; };
const collect = (r: { requestId: string; secret: string }) => service.poll(r.requestId, r.secret, "scanned");

beforeEach(() => {
  h.store.clear(); vi.clearAllMocks();
  h.sessions = new Map<string, any>([["phone", { ...alice }], ["bob", { ...alice, userId: 8, username: "bob" }]]);
  h.sign.mockImplementation((payload, expiresAt) => ({ token: "computer", expiresAt, payload }));
});
afterEach(() => vi.useRealTimers());

describe("QR login", () => {
  it("shows who is asking and lets the computer in once approved", async () => {
    const request = await create();
    expect(request.match).toMatch(/^\d\d$/);
    expect(await service.inspect(request.requestId, "phone")).toEqual({ origin: "https://panel.example", username: "alice", match: request.match, ip: "203.0.113.9", browser: "Chrome · Windows", expiresAt: request.expiresAt });
    expect(await service.poll(request.requestId, request.secret, "pending")).toEqual({ status: "scanned" });
    await service.approve(request.requestId, "phone");
    const stored = [...h.store.values()].join();
    expect(stored).not.toContain(request.secret);
    expect(stored).not.toContain('"phone"');
    expect(await collect(request)).toMatchObject({ status: "approved", source: { username: "alice" } });
    expect(h.store.size).toBe(0);
  });

  it("gives the session to a single request, even at the same time", async () => {
    const request = await scanned();
    await service.approve(request.requestId, "phone");
    const results = await Promise.all([collect(request), collect(request), collect(request)]);
    expect(results.filter((r) => r.source)).toHaveLength(1);
    expect(await collect(request)).toEqual({ status: "expired" });
  });

  it("does not deliver nor consume anything with a wrong secret", async () => {
    const request = await scanned();
    await service.approve(request.requestId, "phone");
    expect(await service.poll(request.requestId, "x".repeat(43), "scanned")).toEqual({ status: "expired" });
    expect((await collect(request)).status).toBe("approved");
  });

  it("does not consume the approval for a browser that left", async () => {
    const request = await scanned();
    await service.approve(request.requestId, "phone");
    expect((await service.poll(request.requestId, request.secret, "scanned", () => true)).status).toBe("scanned");
    expect((await collect(request)).status).toBe("approved");
  });

  it("keeps the first answer between approving and rejecting", async () => {
    const request = await scanned();
    const results = await Promise.allSettled([service.reject(request.requestId, "phone"), service.approve(request.requestId, "phone")]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect(await collect(request)).toEqual({ status: "rejected" });
    await expect(service.approve(request.requestId, "phone")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("only lets the account that scanned decide, and never before scanning", async () => {
    const request = await create();
    await expect(service.approve(request.requestId, "phone")).rejects.toMatchObject({ code: "QR_LOGIN_EXPIRED" });
    await service.inspect(request.requestId, "phone");
    await service.inspect(request.requestId, "phone");
    await expect(service.inspect(request.requestId, "bob")).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.approve(request.requestId, "bob")).rejects.toMatchObject({ statusCode: 404 });
  });

  it.each([
    ["two-factor pending", { kind: "mfa_pending" }], ["external guest", { kind: "external-guest" }],
    ["tool token", { mcpScope: "modules" }], ["session opened by QR", { viaQr: true }],
  ])("refuses a %s session without a 401", async (_name, change) => {
    const request = await create();
    h.sessions.set("phone", { ...alice, ...change });
    await expect(service.inspect(request.requestId, "phone")).rejects.toMatchObject({ statusCode: 403, code: "QR_LOGIN_FORBIDDEN" });
  });

  it("cancels the approval if the phone logs out first", async () => {
    const request = await scanned();
    await service.approve(request.requestId, "phone");
    h.sessions.delete("phone");
    expect(await collect(request)).toEqual({ status: "expired" });
  });

  it("expires after five minutes even if Redis still holds the data", async () => {
    vi.useFakeTimers();
    const request = await scanned();
    vi.advanceTimersByTime(300_001);
    await expect(service.approve(request.requestId, "phone")).rejects.toMatchObject({ code: "QR_LOGIN_EXPIRED" });
    expect(await collect(request)).toEqual({ status: "expired" });
  });

  it("holds an unanswered poll and reports the change as it happens", async () => {
    vi.useFakeTimers();
    const request = await create();
    const waiting = service.poll(request.requestId, request.secret, "pending");
    await vi.advanceTimersByTimeAsync(3000);
    await service.inspect(request.requestId, "phone");
    await vi.advanceTimersByTimeAsync(1000);
    expect(await waiting).toEqual({ status: "scanned" });
    const idle = collect(request);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await idle).toEqual({ status: "scanned" });
  });
});

describe("the computer's session", () => {
  it("starts its own clock and connection, is not remembered and keeps the account scope", async () => {
    const hosting = { ...alice, kind: "hosting", owner: "tienda", jailEnabled: true } as any;
    await service.issue(hosting, 5_000_000_000_000);
    const [payload, expiresAt] = h.sign.mock.calls[0]!;
    expect(expiresAt).toBe(5_000_000_000_000);
    expect(payload).toMatchObject({ username: "alice", kind: "hosting", owner: "tienda", jailEnabled: true, viaQr: true, remember: false });
    expect(payload.authTime).toBeGreaterThan(1000);
    expect(payload.bridgeSessionId).not.toBe("phone-bridge");
  });

  it("copies the server credentials to the new connection", async () => {
    h.getMaterial.mockResolvedValue({ username: "alice" });
    await service.issue({ ...alice, local: false, direct: true } as any, Date.now() + 60_000);
    expect(h.getMaterial).toHaveBeenCalledWith("phone-bridge");
    expect(h.putMaterial.mock.calls[0]![0]).toBe(h.sign.mock.calls[0]![0].bridgeSessionId);
  });
});

it.each([
  [CHROME, "Chrome · Windows"], [CHROME + " Edg/140.0", "Edge · Windows"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18.0 Safari/605.1", "Safari · macOS"],
  ["Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0", "Firefox · Linux"], ["", ""],
])("names the browser of %s", (agent, name) => expect(describeBrowser(agent)).toBe(name));
