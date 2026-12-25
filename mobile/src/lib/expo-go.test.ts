import { beforeEach, expect, it, vi } from "vitest";
const expo = vi.hoisted(() => ({ go: true }));
vi.mock("expo", () => ({ isRunningInExpoGo: () => expo.go }));
beforeEach(() => vi.resetModules());
it("stops what only the installed app can do", async () => {
  expo.go = true; const inGo = await import("./expo-go");
  expect(inGo.isExpoGo).toBe(true); expect(() => inGo.requireInstalledApp()).toThrow(/Expo Go/);
  vi.resetModules(); expo.go = false; const installed = await import("./expo-go");
  expect(installed.isExpoGo).toBe(false); expect(() => installed.requireInstalledApp()).not.toThrow();
});
