// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import ReleaseSettings from "./ReleaseSettings";

const install = vi.hoisted(() => vi.fn());
vi.mock("@/lib/panel-releases", () => ({
  readPanelReleases: async () => ({ currentVersion: "2.1.2", installed: { tag: "v2.1.2" }, releases: [{ tag: "v2.1.1", name: "Anterior" }] }),
  installPanelRelease: install,
}));

it("keeps Install in the row of the selector and enables it after choosing", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
  await act(async () => root.render(createElement(ReleaseSettings)));
  const row = host.querySelector("[data-release-install-row]")!;
  const select = row.querySelector("select")!, button = row.querySelector("button")!;
  expect([...row.children]).toEqual([select, button]);
  expect(button.disabled).toBe(true);
  await act(async () => { select.value = "v2.1.1"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(button.disabled).toBe(false);
  await act(async () => button.click());
  expect(install).toHaveBeenCalledWith("v2.1.1");
  await act(async () => root.unmount());
});
