// Vitest — Files module navigation: a path that does not exist on THIS server
// (a remembered folder from another target after a server switch) must fall
// back silently to the default base instead of a dead-end error toast.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("/scripts/extracted/lib/api-client.js", async (importOriginal) => ({
  ...await importOriginal<Record<string, unknown>>(),
  api: {
    get: vi.fn(async () => ({ ok: true, status: 200, data: "" })),
    put: vi.fn(async () => ({ ok: true })),
    post: vi.fn(async () => ({ ok: true })),
    delete: vi.fn(async () => ({ ok: true })),
  },
  resolvePanelApiPath: (p: string) => p,
  uploadFile: vi.fn(),
  LOCAL_TARGET_SCOPE: "local",
  SERVER_SWITCHER_ID: "server-switcher",
  ATTR_CURRENT_TARGET_ID: "data-current-target-id",
}));

import { api } from "/scripts/extracted/lib/api-client.js";
import * as toast from "./toast";
import { S, navHistory, selected } from "./state";
import { renderBreadcrumb } from "./navigation";

beforeEach(() => {
  document.body.innerHTML = `
    <div id="status-bar"></div>
    <div id="breadcrumb"></div>
    <table><tbody id="file-tbody"></tbody></table>
    <div id="view-list"></div><div id="view-grid" class="hidden"></div><div id="view-projects" class="hidden"></div>
    <div id="files-manager-tabs"></div>
  `;
  S.fileAccessPolicyLoaded = true;
  S.filesAllowAll = true;
  S.filesDefaultBase = "/";
  S.currentPath = "";
  S.filesManagers = [{ id: "mgr-1", label: "x", path: "/var/www/luxisoft/site-kits" }];
  S.activeFilesManagerId = "mgr-1";
  navHistory.length = 0;
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
  vi.mocked(api.post).mockResolvedValue({ ok: true } as any);
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("navigate() — path missing on this server", () => {
  it("404 on the remembered path → lists the default base silently (no error toast)", async () => {
    const toastSpy = vi.spyOn(toast, "showToast");
    vi.mocked(api.get).mockImplementation(async (url: string, opts?: any) => {
      if (url === "/api/files/list") {
        const path = opts?.params?.path;
        if (path === "/var/www/luxisoft/site-kits") return { ok: false, status: 404, error: "Path not found" } as any;
        if (path === "/") return { ok: true, status: 200, data: [] } as any;
      }
      return { ok: true, status: 200, data: "" } as any;
    });

    await (window as any).navigate("/var/www/luxisoft/site-kits", { skipHistory: true });

    const listed = vi.mocked(api.get).mock.calls
      .filter((c) => c[0] === "/api/files/list")
      .map((c) => (c[1] as any)?.params?.path);
    expect(listed).toEqual(["/var/www/luxisoft/site-kits", "/"]);
    expect(S.currentPath).toBe("/");
    // The active manager tab now remembers the fallback, not the foreign path.
    expect(S.filesManagers[0]?.path).toBe("/");
    expect(toastSpy).not.toHaveBeenCalled();
  });

  it("404 on the default base itself does not loop (surfaces the error once)", async () => {
    const toastSpy = vi.spyOn(toast, "showToast");
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/api/files/list") return { ok: false, status: 404, error: "Path not found" } as any;
      return { ok: true, status: 200, data: "" } as any;
    });
    await (window as any).navigate("/", { skipHistory: true });
    const listCalls = vi.mocked(api.get).mock.calls.filter((c) => c[0] === "/api/files/list");
    expect(listCalls).toHaveLength(1);
    expect(toastSpy).toHaveBeenCalledTimes(1);
  });
});

describe("folder location bar", () => {
  it("marks the current folder and keeps special characters out of inline handlers", () => {
    renderBreadcrumb("/srv/O'Reilly & Sons");
    const crumbs = document.querySelectorAll<HTMLElement>("[data-breadcrumb-path]");
    expect(crumbs[crumbs.length - 1]?.textContent).toBe("O'Reilly & Sons");
    expect(crumbs[crumbs.length - 1]?.getAttribute("data-breadcrumb-path")).toBe("/srv/O'Reilly & Sons");
    expect(crumbs[crumbs.length - 1]?.getAttribute("aria-current")).toBe("location");
    expect(document.querySelector("[onclick]")).toBeNull();
  });
});

describe("navigate() to the folder already open", () => {
  it("only touches the entries that changed and keeps selection and scroll", async () => {
    const file = (name: string, size = 1) => ({ name, isDir: false, size, mtime: "2026-01-01T00:00:00Z" });
    let entries = [file("a.txt"), file("b.txt"), file("c.txt")], fail = false;
    vi.mocked(api.get).mockImplementation(async (url: string) => url === "/api/files/list"
      ? (fail ? { ok: false, status: 500, error: "offline" } : { ok: true, data: entries, meta: { filesList: { total: entries.length, nextOffset: entries.length, hasMore: false } } }) as any
      : { ok: true, data: "" } as any);
    S.viewMode = "list";
    const names = () => Array.from(document.querySelectorAll("#file-tbody tr"), (row) => row.getAttribute("data-key"));
    const row = (name: string) => document.querySelector(`#file-tbody tr[data-key="/srv/${name}"]`);
    await (window as any).navigate("/srv");
    (window as any).toggleRowSelect("/srv/a.txt", true);
    (window as any).toggleRowSelect("/srv/b.txt", true);
    document.getElementById("view-list")!.scrollTop = 90;
    const c = row("c.txt");

    entries = [file("a.txt", 2), file("c.txt"), file("d.txt")];
    await (window as any).navigate("/srv");
    expect(names()).toEqual(["/srv/a.txt", "/srv/c.txt", "/srv/d.txt"]);
    expect(row("c.txt")).toBe(c);
    expect([...selected]).toEqual(["/srv/a.txt"]);
    expect(row("a.txt")!.querySelector<HTMLInputElement>(".row-check")!.checked).toBe(true);
    expect(document.getElementById("view-list")!.scrollTop).toBe(90);

    fail = true;
    await (window as any).navigate("/srv");
    expect(names()).toHaveLength(3);
    expect(selected.size).toBe(1);

    fail = false;
    await (window as any).navigate("/other");
    expect(selected.size).toBe(0);
    expect(document.getElementById("view-list")!.scrollTop).toBe(0);
  });
});
