import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ encoded: [] as string[] }));
vi.mock("/scripts/extracted/vendor/qrcode-browser.js?v=2", () => ({ default: { toDataURL: async (text: string) => { h.encoded.push(text); return "data:image/png;base64,AA=="; } } }));
import { createQrLogin } from "./login-qr";

const texts = { loading: "loading", help: "help", confirm: "confirm", approved: "approved", expired: "expired", rejected: "rejected", unavailable: "unavailable" };
const request = { requestId: "r".repeat(43), secret: "s".repeat(43), match: "47", expiresAt: 0 };
const calls: Array<{ path: string; body: any }> = [];
let answers: Array<object | number>, onApproved: ReturnType<typeof vi.fn>, login: ReturnType<typeof createQrLogin>;
const status = () => document.getElementById("qr-status")!.textContent;
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  calls.length = 0; h.encoded.length = 0; answers = [];
  document.body.innerHTML = `<div id="form-qr"><img id="qr-image"><div id="qr-overlay"><i id="qr-overlay-icon"></i></div><p id="qr-status"></p><p id="qr-match-row"><b id="qr-match"></b></p><button id="btn-qr-refresh" class="hidden"></button></div>`;
  vi.stubGlobal("fetch", vi.fn((path: string, init: RequestInit) => {
    calls.push({ path, body: JSON.parse(String(init.body)) });
    if (path.endsWith("/request")) return Promise.resolve(new Response(JSON.stringify({ ok: true, data: { ...request, expiresAt: Date.now() + 300_000 } })));
    const next = answers.shift();
    if (typeof next === "number") return Promise.resolve(new Response("{}", { status: next }));
    if (next) return Promise.resolve(new Response(JSON.stringify({ ok: true, data: next })));
    return new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("", "AbortError"))));
  }));
  onApproved = vi.fn();
  login = createQrLogin({ texts, onApproved: onApproved as any, ensureCsrf: async () => {} });
});
afterEach(() => { login.stop(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("QR tab", () => {
  it("asks for nothing until opened and never shows the secret", async () => {
    await settle(); expect(calls).toHaveLength(0);
    login.start(); await settle();
    expect(h.encoded).toEqual([`${location.origin}/login?qr=${request.requestId}`]);
    expect(document.body.innerHTML).not.toContain(request.secret);
    expect(document.getElementById("qr-match")!.textContent).toBe("47");
    expect(status()).toBe("help");
  });
  it("follows the phone and enters once approved", async () => {
    answers = [{ status: "scanned" }];
    login.start(); await settle();
    expect(status()).toBe("confirm");
    expect(calls.at(-1)!.body.seen).toBe("scanned");
    login.stop(); answers = [{ status: "approved" }]; login.start(); await settle();
    expect(calls.filter((c) => c.path.endsWith("/request"))).toHaveLength(1);
    expect(onApproved).toHaveBeenCalledOnce();
  });
  it.each(["expired", "rejected"])("offers a new code when %s", async (result) => {
    answers = [{ status: result }];
    login.start(); await settle();
    expect(status()).toBe(result);
    const refresh = document.getElementById("btn-qr-refresh")!;
    expect(refresh.classList.contains("hidden")).toBe(false);
    refresh.click(); await settle();
    expect(calls.filter((c) => c.path.endsWith("/request"))).toHaveLength(2);
    expect(status()).toBe("help");
  });
  it("retries a dropped connection but stops on a refusal", async () => {
    answers = [502, 403];
    login.start(); await settle();
    expect(status()).toBe("help");
    await vi.advanceTimersByTimeAsync(3000);
    expect(status()).toBe("unavailable");
    expect(calls).toHaveLength(3);
  });
  it("stops asking when the tab is closed", async () => {
    login.start(); await settle(); login.stop();
    const before = calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(before);
  });
});
