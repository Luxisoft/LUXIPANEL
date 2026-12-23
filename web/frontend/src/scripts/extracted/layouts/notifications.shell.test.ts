// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";

const createNotificationStream = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/notification-event-stream", () => ({ createNotificationStream }));

it("shows the state of the shared channel, without a stream of its own, and centers its notices", async () => {
  const markup = `<script id="lxp-ui-bootstrap" type="application/json">{}</script><button id="notifications-btn"></button>
    <dialog id="notifications-drawer"><button class="notifications-filter" data-filter="ai"></button><ul id="notifications-list"></ul><span id="notifications-conn">Connecting…</span></dialog>`;
  document.body.innerHTML = markup;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  const slot = (window as any)[Symbol.for("luxipanel.ui-events.v1")] = { status: "open" };
  const send = (status: string) => { slot.status = status; window.dispatchEvent(new CustomEvent("lxp:assistant:ws-status", { detail: { status } })); };
  const label = () => document.getElementById("notifications-conn")!.textContent!.trim();
  let ok = true;
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => ({ ok, data: [], unread: 0 }) })));
  try {
    await import("./notifications.js");
    expect(label()).toBe("Live");
    send("closed"); expect(label()).toBe("Retrying…");
    send("connecting"); expect(label()).toBe("Retrying…");
    send("open"); expect(label()).toBe("Live");
    send("stopped"); expect(label()).toBe("Disconnected");
    send("connecting"); expect(label()).toBe("Connecting…");
    send("open");

    window.dispatchEvent(new CustomEvent("luxipanel:target-changed"));
    expect(label()).toBe("Live");
    document.dispatchEvent(new Event("astro:before-swap"));
    document.body.innerHTML = markup;
    document.dispatchEvent(new Event("astro:after-swap"));
    expect(label()).toBe("Live");
    expect(createNotificationStream).not.toHaveBeenCalled();

    const list = () => document.getElementById("notifications-list")!;
    ok = false;
    document.getElementById("notifications-btn")!.click();
    expect(list().textContent).toContain("Loading…");
    await vi.waitFor(() => expect(list().textContent).toContain("could not be loaded"));
    ok = true;
    window.dispatchEvent(new Event("lxp:ui:notifications-changed"));
    await vi.waitFor(() => expect(list().textContent).toContain("No notifications."));
    expect(list().firstElementChild!.className).toContain("m-auto");
    document.querySelector<HTMLElement>(".notifications-filter")!.click();
    expect(list().textContent).toContain("No notifications in this filter.");
  } finally { vi.unstubAllGlobals(); }
});
