// Login — "QR code" tab: a phone that is already signed in lets this computer in.
// The QR carries only the request id. The secret that collects the session stays
// in this module, so a photo of the screen is useless.
import QRCode from "/scripts/extracted/vendor/qrcode-browser.js?v=2";
import { getCsrfToken, CSRF_HEADER_NAME } from "/scripts/extracted/lib/api-client.js";

type View = "loading" | "ready" | "scanned" | "approved" | "expired" | "rejected" | "error";
interface QrRequest { requestId: string; secret: string; match: string; expiresAt: number }
interface Options { texts: Record<string, string>; onApproved: () => void; ensureCsrf: () => Promise<void> }

const RETRY_MS = 3000;

export function createQrLogin({ texts, onApproved, ensureCsrf }: Options) {
  const byId = (id: string) => document.getElementById(id);
  let request: QrRequest | null = null;
  let running: AbortController | null = null;
  let open = false;

  function paint(view: View) {
    const root = byId("form-qr");
    if (!root) return;
    root.dataset.state = view;
    const text: Record<View, string> = {
      loading: texts.loading, ready: texts.help, scanned: texts.confirm, approved: texts.approved,
      expired: texts.expired, rejected: texts.rejected, error: texts.unavailable,
    };
    byId("qr-status")!.textContent = text[view];
    const usable = view === "ready" || view === "scanned";
    byId("qr-match")!.textContent = usable && request ? request.match : "";
    byId("qr-match-row")!.classList.toggle("invisible", !usable);
    byId("qr-image")!.classList.toggle("opacity-10", view !== "ready");
    byId("qr-overlay")!.classList.toggle("hidden", view === "ready");
    const icon: Record<View, string> = { loading: "ti-loader-2 animate-spin", ready: "", scanned: "ti-device-mobile-check", approved: "ti-circle-check", expired: "ti-clock", rejected: "ti-ban", error: "ti-alert-triangle" };
    byId("qr-overlay-icon")!.className = `ti ${icon[view]} text-4xl`;
    byId("btn-qr-refresh")!.classList.toggle("hidden", !["expired", "rejected", "error"].includes(view));
  }

  async function post(path: string, body: object, signal: AbortSignal) {
    const response = await fetch(`/api/auth/qr/${path}`, {
      method: "POST", credentials: "include", signal,
      headers: { "Content-Type": "application/json", [CSRF_HEADER_NAME]: getCsrfToken() },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => null);
    return { status: response.status, data: response.ok && result?.ok ? result.data : null };
  }

  const pause = (signal: AbortSignal) => new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, RETRY_MS);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

  async function run() {
    running?.abort();
    const { signal } = (running = new AbortController());
    try {
      if (!request) {
        paint("loading");
        await ensureCsrf();
        const created = await post("request", {}, signal);
        if (!created.data) throw new Error("QR unavailable");
        if (signal.aborted) return;
        request = created.data as QrRequest;
        const image = byId("qr-image") as HTMLImageElement;
        image.src = await QRCode.toDataURL(`${location.origin}/login?qr=${request.requestId}`, { width: 480, margin: 2, errorCorrectionLevel: "M" });
        if (signal.aborted) return;
      }
      const current = request;
      let seen = "pending";
      paint("ready");
      while (!signal.aborted) {
        if (Date.now() >= current.expiresAt) { request = null; paint("expired"); return; }
        let answer;
        try { answer = await post("poll", { requestId: current.requestId, secret: current.secret, seen }, signal); } catch { /* connection dropped: try again */ }
        if (signal.aborted) return;
        const status = answer?.data?.status;
        if (status === "approved") { request = null; paint("approved"); onApproved(); return; }
        if (status === "expired" || status === "rejected") { request = null; paint(status); return; }
        if (status === "pending" || status === "scanned") { seen = status; paint(status === "scanned" ? "scanned" : "ready"); continue; }
        if (answer && answer.status < 500) throw new Error("QR unavailable");
        await pause(signal);
      }
    } catch {
      if (signal.aborted) return;
      request = null;
      paint("error");
    }
  }

  // A hidden tab does not keep asking; coming back resumes the same code.
  const visibility = () => {
    if (!byId("form-qr")) { stop(); return; }
    if (!open) return;
    if (document.hidden) running?.abort(); else void run();
  };
  function start() {
    if (open) return;
    open = true;
    document.addEventListener("visibilitychange", visibility);
    void run();
  }
  function stop() {
    open = false;
    running?.abort();
    document.removeEventListener("visibilitychange", visibility);
  }
  byId("btn-qr-refresh")?.addEventListener("click", () => { request = null; void run(); });
  window.addEventListener("pagehide", stop, { once: true });
  document.addEventListener("astro:before-swap", stop, { once: true });
  return { start, stop };
}
