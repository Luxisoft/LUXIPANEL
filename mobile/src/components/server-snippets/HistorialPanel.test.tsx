// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({ store: new Map<string, string>(), ask: vi.fn(), copy: vi.fn(async () => true) }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", StyleSheet: { create: (value: unknown) => value } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async (key: string) => io.store.get(key) ?? null, setItem: async (key: string, value: string) => { io.store.set(key, value); }, removeItem: async (key: string) => { io.store.delete(key); } } }));
vi.mock("expo-clipboard", () => ({ setStringAsync: io.copy }));
vi.mock("lucide-react-native", () => Object.fromEntries(["ChevronLeft", "ChevronRight", "Copy", "Play", "Star", "Trash2"].map(name => [name, name])));
vi.mock("../../api/client", () => ({ getServerConversations: async () => ({ codex: [{ sessionId: "s1", source: "codex", title: "First", updatedAt: 2 }, { sessionId: "s2", source: "codex", title: "Second", updatedAt: 1, project: "/srv/app" }], claude: [] }), deleteServerConversations: vi.fn() }));
vi.mock("../ui/useConfirmation", () => ({ useConfirmation: () => ({ askConfirmation: io.ask, confirmation: null }) }));
vi.mock("../ui/IconButton", () => ({ IconButton: "IconButton" }));
vi.mock("../ui/Select", () => ({ Select: "Select" }));
vi.mock("../skeletons", () => ({ ListPanelSkeleton: "Skeleton" }));
vi.mock("./snippet-styles", () => ({ styles: {} }));
vi.mock("./terminal-preferences", () => { const DEFAULT_TERMINAL_PREFERENCES = { historyOrder: ["commands", "codex", "claude"], historyVisible: ["commands", "codex", "claude"] }; return { DEFAULT_TERMINAL_PREFERENCES, getTerminalPreferences: async () => DEFAULT_TERMINAL_PREFERENCES }; });
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
import { loadHistoryFavorites, pushCommandHistory } from "../../lib/terminal-command-history";
import { HistorialPanel } from "./HistorialPanel";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
const strings = new Proxy({}, { get: (_target, key) => String(key) }) as any;
const open = async () => { await act(async () => { tree = create(<HistorialPanel tokens={{} as any} t={strings} panelId="box" token="session" injectIntoTerminal={() => {}} />); }); await act(async () => {}); };
const buttons = (label: string) => tree.root.findAllByType("IconButton" as any).filter(node => node.props.accessibilityLabel === label);
const text = () => tree.root.findAllByType("Text" as any).flatMap(node => node.children.filter(child => typeof child === "string")).join(" ");
beforeEach(async () => { io.store.clear(); io.ask.mockReset(); io.copy.mockClear(); await pushCommandHistory("box", "older"); await pushCommandHistory("box", "newer"); });
afterEach(async () => { await act(async () => tree.unmount()); });

it("puts a favourite command first and remembers it", async () => {
  await open();
  expect(text().indexOf("newer")).toBeLessThan(text().indexOf("older"));
  await act(async () => buttons("Marcar como favorito")[1].props.onPress());
  expect(text().indexOf("older")).toBeLessThan(text().indexOf("newer"));
  expect(await loadHistoryFavorites("box")).toEqual({ commands: ["older"] });
  expect(await loadHistoryFavorites("other")).toEqual({});
  await act(async () => buttons("Quitar de favoritos")[0].props.onPress());
  expect(buttons("Quitar de favoritos")).toHaveLength(0);
});
it("copies the Codex command of a conversation", async () => {
  await open();
  expect(buttons("Copiar comando de Codex")).toHaveLength(0);
  await act(async () => tree.root.findByType("Select" as any).props.onChange("codex"));
  await act(async () => buttons("Copiar comando de Codex")[1].props.onPress());
  expect(io.copy).toHaveBeenCalledWith("cd '/srv/app' && codex resume 's2'");
});
it("empties the command history only after confirming", async () => {
  await open();
  await act(async () => buttons("Borrar historial")[0].props.onPress());
  expect(text()).toContain("newer");
  await act(async () => io.ask.mock.calls[0][2].find((choice: any) => choice.style === "destructive").onPress());
  expect(text()).not.toContain("newer");
});
