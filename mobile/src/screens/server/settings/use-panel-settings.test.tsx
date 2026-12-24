import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ send: vi.fn(), failed: vi.fn(), rows: [{ key: "timezone", value: "UTC" }, { key: "require_2fa", value: "0" }] }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: vi.fn() }));
vi.mock("../../../components/server/use-server-actions", () => ({ sendToServer: mocks.send }));
vi.mock("../../../hooks/useServerApi", () => ({ useServerResource: () => ({ data: mocks.rows, reload: async () => {} }) }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
import { usePanelSettings, type PanelSettings } from "./use-panel-settings";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer, settings: PanelSettings;
function Probe() { settings = usePanelSettings("box", "t", true, mocks.failed); return null; }
const sent = () => mocks.send.mock.calls.map(call => call[4].settings);
beforeEach(async () => { vi.useFakeTimers(); vi.clearAllMocks(); mocks.send.mockResolvedValue({ ok: true }); await act(async () => { tree = create(<Probe />); }); });
afterEach(async () => { await act(async () => tree.unmount()); vi.useRealTimers(); });

it("waits while typing and sends only what changed", async () => {
  await act(async () => { settings.set("timezone", "Europe"); settings.set("timezone", "Europe/Madrid"); });
  expect(settings.get("timezone")).toBe("Europe/Madrid"); expect(mocks.send).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(600); });
  expect(mocks.send).toHaveBeenCalledWith("box", "t", "PUT", "/api/settings/bulk", { settings: [{ key: "timezone", value: "Europe/Madrid", category: "general" }] });
});
it("saves a switch at once and reads 1 and true as on", async () => {
  expect(settings.on("require_2fa")).toBe(false);
  await act(async () => settings.set("require_2fa", true));
  expect(sent()).toEqual([[{ key: "require_2fa", value: "true", category: "security" }]]); expect(settings.on("require_2fa")).toBe(true);
});
it("never overlaps two requests", async () => {
  let finish!: (value: unknown) => void;
  mocks.send.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => { settings.set("require_2fa", true); settings.set("audit_log_enabled", true); });
  expect(mocks.send).toHaveBeenCalledTimes(1);
  await act(async () => finish({ ok: true })); expect(sent()[1]).toEqual([{ key: "audit_log_enabled", value: "true", category: "security" }]);
});
it("keeps a rejected value on screen and sends it again with the next change", async () => {
  mocks.send.mockResolvedValueOnce({ ok: false, error: "Denied" });
  await act(async () => settings.set("require_2fa", true));
  expect(mocks.failed).toHaveBeenCalledWith("Denied"); expect(settings.on("require_2fa")).toBe(true); expect(mocks.send).toHaveBeenCalledTimes(1);
  await act(async () => settings.set("audit_log_enabled", false)); expect(sent()[1].map((row: any) => row.key)).toEqual(["require_2fa", "audit_log_enabled"]);
});
it("saves what was still waiting when the screen closes", async () => {
  await act(async () => settings.set("site_name", "Fixture")); await act(async () => tree.unmount());
  expect(sent()).toEqual([[{ key: "site_name", value: "Fixture", category: "general" }]]);
  await act(async () => { tree = create(<Probe />); });
});
