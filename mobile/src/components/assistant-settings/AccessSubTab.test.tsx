import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const api = vi.hoisted(() => vi.fn());
vi.mock("react-native", () => ({ View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "Spinner", StyleSheet: { create: (v: unknown) => v } }));
vi.mock("lucide-react-native", () => Object.fromEntries(["ArrowLeftRight", "Check", "History", "RefreshCw", "Server", "ShieldCheck", "X", "ChevronLeft", "ChevronRight"].map((name) => [name, "Icon"])));
vi.mock("../../api/client", () => ({ luxAssistantProxy: api }));
vi.mock("./agents/agents-api", () => ({ modulesApi: { list: async () => [] } }));
vi.mock("../ui/SegmentedControl", () => ({ SegmentedControl: "Segments" }));
vi.mock("../ProviderIcon", () => ({ PROVIDER_ORDER: ["claude"], ProviderIcon: "Icon" }));
vi.mock("../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
import { AccessSubTab } from "./AccessSubTab";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer, total = 23, tools: string[] = [];
const labels = new Proxy({}, { get: (_t, key) => key === "accessTab" ? new Proxy({}, { get: (_a, name) => String(name) }) : String(key) }) as any;
const texts = () => tree.root.findAllByType("Text" as any).map((node) => node.children.join(""));
const press = (label: string) => act(async () => { tree.root.findByProps({ accessibilityLabel: label }).props.onPress(); });
const reads = () => api.mock.calls.map((call) => call[3]).filter((path: string) => path.startsWith("/api/ai/audit"));
beforeEach(async () => {
  total = 23; tools = Array.from({ length: 12 }, (_, i) => `custom${i}.run`);
  api.mockImplementation(async (_p: string, _t: string, method: string, path: string, body: any) => {
    if (method === "PUT") return { config: { approval: { mode: "manual", ...body.approval } } };
    if (path === "/api/ai/config") return { config: { approval: { mode: "manual", autoApproveTools: tools } } };
    const query = new URLSearchParams(path.split("?")[1]), offset = Number(query.get("offset"));
    return { total, providers: ["claude"], entries: Array.from({ length: Math.max(0, Math.min(10, total - offset)) }, (_, i) => ({ id: offset + i, ts: "2026-01-01T00:00:00Z", provider: "claude", tool: `tool-${offset + i}`, success: true, durationMs: 1, kind: "cross-server", targetServerName: "web", command: "secret-command", password: "secret-pass", privateKey: "secret-key", passphrase: "secret-phrase" })) };
  });
  await act(async () => { tree = create(<AccessSubTab panelId="srv" token="t" t={labels} tokens={{} as any} />); });
});
afterEach(async () => { await act(async () => tree.unmount()); api.mockReset(); });

it("reads ten invocations at a time and never prints secrets", async () => {
  expect(reads()).toEqual(["/api/ai/audit?limit=10&offset=0"]);
  expect(texts().filter((text) => text.startsWith("tool-"))).toHaveLength(10);
  await press("Página siguiente");
  expect(reads().at(-1)).toBe("/api/ai/audit?limit=10&offset=10");
  expect(texts()).toContain("2 / 3");
  expect(texts().join(" ")).not.toContain("secret");
});
it("filters on the server and returns to the first page", async () => {
  await press("Página siguiente");
  await act(async () => { tree.root.findAllByType("Pressable" as any).find((node) => node.findAllByType("Text" as any).some((text) => text.children.includes("claude")))!.props.onPress(); });
  expect(reads().at(-1)).toBe("/api/ai/audit?limit=10&offset=0&provider=claude");
  expect(texts()).toContain("1 / 3");
});
it("falls back to the last page when the log shrinks and keeps the page on failure", async () => {
  await press("Página siguiente"); await press("Página siguiente");
  total = 8; await press("Actualizar");
  expect(texts()).toContain("tool-0"); expect(reads().at(-1)).toBe("/api/ai/audit?limit=10&offset=0");
  api.mockResolvedValueOnce(null); await press("Actualizar");
  expect(texts()).toContain("loadError"); expect(texts()).toContain("tool-0");
});
it("pages the never-ask-again list and restores a tool that could not be revoked", async () => {
  await act(async () => tree.root.findByType("Segments" as any).props.onChange("approval"));
  expect(texts().filter((text) => /^custom\d+\.run$/.test(text))).toHaveLength(10);
  await press("autoApproveRevoke custom0.run");
  expect(api).toHaveBeenLastCalledWith("srv", "t", "PUT", "/api/ai/config", { approval: { autoApproveTools: tools.slice(1) } });
  expect(texts()).not.toContain("custom0.run");
  api.mockResolvedValueOnce(null); await press("autoApproveRevoke custom1.run");
  expect(texts()).toContain("custom1.run"); expect(texts()).toContain("loadError");
});
