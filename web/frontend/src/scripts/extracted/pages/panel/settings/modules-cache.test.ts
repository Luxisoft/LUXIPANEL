// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("/scripts/extracted/lib/api-client.js?v=20260506a", () => ({ api }));

const row = (module: string, collection: string, intervalSeconds = 300) => ({
  module, collection, source: "sidecar-mirror", defaultIntervalSeconds: 300, enabled: true, intervalSeconds,
  lastCollectedAt: null, engineStat: null, panelMetrics: { hitRatio: 0, avgDurationMs: 0, counts: {}, lastOutcome: null, observed: 0 },
});
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
const entry = (key: string) => document.querySelector<HTMLElement>(`[data-key="${key}"]`)!;
const input = (key: string) => entry(key).querySelector("input")!;
const save = (key: string) => entry(key).querySelector("button")!;
const type = (key: string, value: string) => { input(key).value = value; input(key).dispatchEvent(new Event("input", { bubbles: true })); };

beforeEach(async () => {
  vi.resetModules(); vi.clearAllMocks();
  document.body.innerHTML = '<div id="panel-modules"><div id="cache-modules-status"></div><div id="cache-modules-list"></div></div>';
  api.get.mockResolvedValue({ ok: true, data: [row("users", "system"), row("mail", "accounts"), row("users", "roles")] });
  await import("./modules-cache"); await settle();
});

it("lists every collection under its module, with nothing to expand", () => {
  expect([...document.querySelectorAll("[data-key]")].map(node => node.getAttribute("data-key")))
    .toEqual(["group:mail", "mail/accounts", "group:users", "users/roles", "users/system"]);
  expect(document.querySelector("table, details, [aria-expanded], .hidden")).toBeNull();
});

it("offers Save only while the interval differs from the saved one", () => {
  expect(save("mail/accounts").hidden).toBe(true);
  type("mail/accounts", "600");
  expect(save("mail/accounts").hidden).toBe(false);
  type("mail/accounts", "300");
  expect(save("mail/accounts").hidden).toBe(true);
});

it("saves one row without losing what is typed in another", async () => {
  api.put.mockResolvedValue({ ok: true, data: row("mail", "accounts", 600) });
  type("users/roles", "900"); type("mail/accounts", "600");
  save("mail/accounts").click(); await settle();
  expect(api.put).toHaveBeenCalledWith("/api/admin/cache-modules/mail/accounts", { intervalSeconds: 600 });
  expect(input("mail/accounts").defaultValue).toBe("600");
  expect(save("mail/accounts").hidden).toBe(true);
  expect(input("users/roles").value).toBe("900");
  expect(save("users/roles").hidden).toBe(false);
});

it("clamps the interval and leaves Save ready when it is already the saved one", async () => {
  api.put.mockResolvedValue({ ok: true, data: row("mail", "accounts", 30) });
  type("mail/accounts", "5"); save("mail/accounts").click(); await settle();
  expect(api.put.mock.lastCall![1]).toEqual({ intervalSeconds: 30 });
  type("mail/accounts", "2"); save("mail/accounts").click(); await settle();
  expect(save("mail/accounts").disabled).toBe(false);
  expect(save("mail/accounts").textContent).toContain("Guardar");
  expect(save("mail/accounts").hidden).toBe(true);
});

it("keeps the value and the button after a failed save", async () => {
  api.put.mockResolvedValue({ ok: false, error: "sin conexión" });
  type("mail/accounts", "600"); save("mail/accounts").click(); await settle();
  expect(input("mail/accounts").value).toBe("600");
  expect(save("mail/accounts").hidden).toBe(false);
  expect(save("mail/accounts").disabled).toBe(false);
  expect(document.getElementById("cache-modules-status")!.textContent).toContain("sin conexión");
});
