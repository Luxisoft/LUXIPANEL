import { beforeEach, describe, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
const qr = vi.hoisted(() => ({ toCanvas: vi.fn(async () => undefined) }));
vi.mock("/scripts/extracted/lib/api-client.js?v=20260506a", () => ({ api, resolveTargetScope: () => "local" }));
vi.mock("/scripts/extracted/vendor/qrcode-browser.js?v=2", () => ({ default: qr }));
import { renderProjectCards } from "./project-cards";
import { openProjectQr, startDevClient, switchDevClient } from "./qr";
import { S, type ExpoProject } from "./state";

const suco: ExpoProject = {
  path: "/var/www/unrato-app", name: "SUCO", slug: "suco", projectId: "79f186eb-ca9e-4e6f-a504-e6cd5a1be7fb",
  androidPackage: "com.luxisoft.suco", iosBundleIdentifier: "com.luxisoft.suco",
  runtime: { expoInstalled: true, ngrokInstalled: true },
};

beforeEach(() => {
  document.body.innerHTML = `<div id="expo-root"></div><div id="expo-project-cards"></div>
    <dialog id="dlg-expo-qr"><div id="expo-qr-mode" class="hidden"><button data-expo-client="expoGo" aria-checked="false"></button><button data-expo-client="devClient" aria-checked="false"></button></div><h2 id="expo-qr-title"></h2><p id="expo-qr-hint"></p><div id="expo-qr-box"></div><p id="expo-qr-url"></p><button id="expo-qr-stop" class="hidden"></button></dialog>`;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  S.projects = [];
  S.devSessions.clear();
  S.devPending.clear();
  S.devTestProject = null;
  api.post.mockReset();
  localStorage.clear();
});

describe("Expo account project cards", () => {
  it("blocks the QR and offers installation when @expo/ngrok is missing", () => {
    S.projects = [{ ...suco, runtime: { expoInstalled: true, ngrokInstalled: false } }];
    renderProjectCards();
    const button = document.querySelector<HTMLButtonElement>(".expo-card-qr")!;
    expect(button.disabled).toBe(true);
    expect(button.title).toContain("@expo/ngrok");
    expect(document.querySelector(".expo-install")).not.toBeNull();
    expect(document.querySelector("[data-expo-card-path]")?.textContent).toContain("SUCO");
  });

  it("marks a running session as live and keeps the QR action enabled", () => {
    S.projects = [suco];
    S.devSessions.set(suco.path, { status: "running", url: "exp+suco://expo-development-client/?url=https%3A%2F%2Fx.exp.direct" });
    renderProjectCards();
    const card = document.querySelector("[data-expo-card-path]")!;
    expect(card.querySelector('[role="status"]')?.textContent).toContain("En vivo");
    expect(card.querySelector<HTMLButtonElement>(".expo-card-qr")!.disabled).toBe(false);
    expect(document.querySelector(".expo-install")).toBeNull();
  });

  it("opens the drawer with the running tunnel without starting another Metro", async () => {
    const url = "exp+suco://expo-development-client/?url=https%3A%2F%2Fx.exp.direct";
    S.projects = [suco];
    S.devSessions.set(suco.path, { status: "running", url });
    await openProjectQr(suco);
    expect(api.post).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLDialogElement>("#dlg-expo-qr")!.open).toBe(true);
    expect(document.getElementById("expo-qr-stop")!.classList.contains("hidden")).toBe(false);
    expect(qr.toCanvas).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), url, expect.any(Object));
    expect(S.devTestProject?.path).toBe(suco.path);
  });

  it("starts the tunnel when the project has no live session", async () => {
    S.projects = [suco];
    api.post.mockResolvedValue({ ok: true, status: 200, data: { url: "exp+suco://x" } });
    await openProjectQr(suco);
    expect(api.post).toHaveBeenCalledWith("/api/expo/dev-client", { path: suco.path, client: "expoGo" });
    expect(S.devSessions.get(suco.path)?.status).toBe("running");
  });
});

describe("Expo Go or development build in the QR drawer", () => {
  const goUrl = "exp://abc-anonymous-8081.exp.direct";
  const devUrl = "exp+suco://expo-development-client/?url=https%3A%2F%2Fx.exp.direct";
  const checked = () => document.querySelector<HTMLElement>("#expo-qr-mode [aria-checked='true']")?.dataset.expoClient;

  it("starts Expo Go by default and shows the selector with Expo Go checked", async () => {
    api.post.mockResolvedValue({ ok: true, data: { url: goUrl, client: "expoGo" } });
    await startDevClient(suco);
    expect(api.post).toHaveBeenCalledWith("/api/expo/dev-client", { path: suco.path, client: "expoGo" });
    expect(document.getElementById("expo-qr-mode")?.classList.contains("hidden")).toBe(false);
    expect(checked()).toBe("expoGo");
    expect(S.devSessions.get(suco.path)).toEqual({ status: "running", url: goUrl, client: "expoGo" });
  });

  it("restarts for the development build when switching and remembers the choice", async () => {
    S.devSessions.set(suco.path, { status: "running", url: goUrl, client: "expoGo" });
    S.devTestProject = suco;
    api.post.mockResolvedValue({ ok: true, data: { url: devUrl, client: "devClient" } });
    await switchDevClient("devClient");
    expect(api.post).toHaveBeenCalledWith("/api/expo/dev-client", { path: suco.path, client: "devClient" });
    expect(checked()).toBe("devClient");
    api.post.mockClear();
    api.post.mockResolvedValue({ ok: true, data: { url: devUrl, client: "devClient" } });
    S.devSessions.clear();
    await startDevClient(suco);
    expect(api.post).toHaveBeenCalledWith("/api/expo/dev-client", { path: suco.path, client: "devClient" });
  });

  it("only shows the running session when it already serves the chosen app", async () => {
    S.devSessions.set(suco.path, { status: "running", url: goUrl, client: "expoGo" });
    S.devTestProject = suco;
    await switchDevClient("expoGo");
    expect(api.post).not.toHaveBeenCalled();
    expect(checked()).toBe("expoGo");
  });

  it("treats the secure exps:// tunnel URL as Expo Go", () => {
    S.projects = [suco];
    S.devSessions.set(suco.path, { status: "running", url: "exps://c-team-abc.on.expo.app" });
    renderProjectCards();
    expect(document.querySelector("[role='status']")?.textContent).toContain("Expo Go");
  });

  it("labels the live badge with the app that opens it", () => {
    S.projects = [suco];
    S.devSessions.set(suco.path, { status: "running", url: goUrl });
    renderProjectCards();
    expect(document.querySelector("[role='status']")?.textContent).toContain("Expo Go");
  });
});
