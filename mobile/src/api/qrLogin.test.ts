import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { answerQrLogin, inspectQrLogin, readLoginQr } from "./qrLogin";
import { registerDirectServer, unregisterDirectServer } from "./serverApi";

const id = "A1b2".repeat(10) + "xyz", fetcher = vi.fn();
const reply = (status: number, body: object) => fetcher.mockResolvedValue({ ok: status < 400, status, json: async () => body });
beforeEach(() => {
  fetcher.mockReset(); vi.stubGlobal("fetch", fetcher);
  registerDirectServer("box", { baseUrl: "https://mine.example", jwt: "phone", csrf: null, exp: 0 });
});
afterEach(() => { unregisterDirectServer("box"); vi.unstubAllGlobals(); });

it("accepts only a login code", () => {
  expect(readLoginQr(` https://panel.example/login?qr=${id} `)).toBe(id);
  expect(readLoginQr(`http://10.0.0.2:4321/login?qr=${id}`)).toBe(id);
  for (const text of ["", id, "https://panel.example/login", `https://panel.example/login?qr=${id}x`, `https://panel.example/login?qr=${id}&next=/`, `https://panel.example/other?qr=${id}`, `https://a@panel.example/login?qr=${id}`, `javascript:alert(1)//login?qr=${id}`])
    expect(readLoginQr(text), text).toBeNull();
});
it("asks only the server of the session, whatever address the code carries", async () => {
  reply(200, { ok: true, data: { origin: "https://mine.example", username: "ana", match: "47", ip: "203.0.113.9", browser: "Chrome", expiresAt: 1 } });
  expect(await inspectQrLogin("box", "t", readLoginQr(`https://other.example/login?qr=${id}`)!)).toMatchObject({ ok: true, data: { requestId: id, match: "47", username: "ana" } });
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["https://mine.example/api/auth/qr/inspect"]);
  expect(JSON.parse(fetcher.mock.calls[0]![1].body)).toEqual({ requestId: id });
});
it.each([[404, "QR_LOGIN_EXPIRED", "expired"], [403, "QR_LOGIN_FORBIDDEN", "forbidden"], [403, "QR_LOGIN_DISABLED", "disabled"], [500, "INTERNAL_ERROR", "connection"]])("explains a %s %s", async (status, code, error) => {
  reply(status, { ok: false, code, error: "x" });
  expect(await inspectQrLogin("box", "t", id)).toEqual({ ok: false, error });
});
it("sends the answer and survives a lost connection", async () => {
  reply(200, { ok: true });
  expect((await answerQrLogin("box", "t", id, true)).ok).toBe(true);
  expect((await answerQrLogin("box", "t", id, false)).ok).toBe(true);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["https://mine.example/api/auth/qr/approve", "https://mine.example/api/auth/qr/reject"]);
  fetcher.mockRejectedValue(new Error("offline"));
  expect(await answerQrLogin("box", "t", id, true)).toEqual({ ok: false, error: "connection" });
});
