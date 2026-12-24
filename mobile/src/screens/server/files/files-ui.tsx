// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { callServerApi, downloadServerFile, unwrap, withFreshGateway } from "../../../api/serverApi";
import { useServerActions } from "../../../components/server/use-server-actions";
import { pillColors, type PillKind } from "../../../components/server/badges";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { useModuleText } from "../module-kit";
import { baseName, query, type Entry } from "./files-types";

export type Panel = { panelId: string; token: string };
export type Notify = (message: string, failed?: boolean) => void;
/** Drawers stay open to show a problem; the ones that close leave the message to the screen. */
export type DrawerProps = Panel & { onClose: () => void; onChanged?: () => void; notify: Notify };

/** A `body` asks with POST, for the queries that need one and change nothing. */
export async function readServer<T>(panelId: string, token: string, path: string, failure?: string, body?: unknown, timeoutMs?: number): Promise<T> {
  const response = await withFreshGateway(() => callServerApi(panelId, token, body === undefined ? "GET" : "POST", path, body, timeoutMs ? { timeoutMs } : undefined));
  if (!response.ok) throw Object.assign(new Error(response.error || failure || "Error"), { status: response.status, code: response.code });
  return unwrap<T>(response) as T;
}
export const reasonOf = (cause: unknown) => cause instanceof Error ? cause.message : String(cause);

/** Texts, colours, requests, confirmation and messages of one drawer. */
export function useFiles(panelId: string, token: string) {
  const actions = useServerActions(panelId, token), text = useModuleText();
  const read = useCallback(<T,>(path: string, failure?: string, body?: unknown, timeoutMs?: number) => readServer<T>(panelId, token, path, failure, body, timeoutMs), [panelId, token]);
  return { ...actions, ...text, read };
}

/** Reads on opening and on request; the previous data stays while it reads again. */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const turn = useRef(0), latest = useRef(load);
  latest.current = load;
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    setLoading(true);
    try { const next = await latest.current(); if (mine === turn.current) { setData(next); setError(""); } }
    catch (cause) { if (mine === turn.current) setError(localizeServerError(reasonOf(cause))); }
    finally { if (mine === turn.current) setLoading(false); }
  }, []);
  useEffect(() => { void reload(); return () => { turn.current++; }; }, deps);
  return { data, setData, error, loading, reload };
}

export function Pill({ kind, label }: { kind: PillKind; label: string }) {
  const { tokens } = useModuleText();
  const color = pillColors(tokens, kind);
  return <View style={{ borderRadius: 999, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 1, backgroundColor: color.bg, borderColor: color.border }}><Text style={{ color: color.text, fontSize: 10 }}>{label}</Text></View>;
}
export function Note({ children, danger, mono }: { children: React.ReactNode; danger?: boolean; mono?: boolean }) {
  const { tokens } = useModuleText();
  return <Text accessibilityRole={danger ? "alert" : undefined} style={{ color: danger ? tokens.danger : tokens.textMuted, fontSize: 12, lineHeight: 17, ...(mono ? { fontFamily: "monospace" } : null) }}>{children}</Text>;
}
export const icon = (name: TiName, size = 16) => <Ti name={name} size={size} />;
export const Row = ({ children, end }: { children: React.ReactNode; end?: boolean }) =>
  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, justifyContent: end ? "flex-end" : "flex-start" }}>{children}</View>;

/** Name over its path, with the state at the end and its actions below. */
export function FileCard({ name, path, detail, badge, children, leading }: { name: string; path?: string; detail?: string; badge?: React.ReactNode; leading?: React.ReactNode; children?: React.ReactNode }) {
  const { tokens } = useModuleText();
  return <View style={{ gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderColor: tokens.border }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {leading}<Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{name}</Text>{badge}
    </View>
    {path ? <Text numberOfLines={1} ellipsizeMode="middle" style={{ color: tokens.textMuted, fontSize: 11 }}>{path}</Text> : null}
    {detail ? <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{detail}</Text> : null}
    {children}
  </View>;
}

/** Saves a file of the server in the phone through the system share sheet. */
export async function saveToPhone(panelId: string, token: string, path: string, name: string) {
  const blob = await downloadServerFile(panelId, token, path).catch(() => { throw new Error(nativeText("Error al descargar")); });
  const file = new File(Paths.cache, name.replace(/[/\\]/g, "_")) as unknown as { create?: (options?: unknown) => void; write: (bytes: Uint8Array) => void; uri: string };
  try { file.create?.({ overwrite: true }); } catch { /* it already exists */ }
  file.write(new Uint8Array(await blob.arrayBuffer()));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri);
}
export const downloadPath = (entry: Pick<Entry, "path" | "isDir">) => `/api/files/download?${query({ path: entry.path, zip: entry.isDir ? "true" : undefined })}`;
export const downloadName = (entry: Pick<Entry, "path" | "isDir">) => baseName(entry.path) + (entry.isDir ? ".zip" : "");
/** Text of a file, or a clear refusal when it is not text. */
export async function readText(panelId: string, token: string, path: string, failure: string): Promise<string> {
  const data = await readServer<{ content?: string } | string>(panelId, token, `/api/files/read?${query({ path })}`, failure);
  const content = typeof data === "string" ? data : data?.content ?? "";
  if (content.includes("\u0000")) throw new Error(failure);
  return content;
}

/** Closes the module and starts a conversation; null when the person may not use the assistant. */
export function useAsk(panelId: string, token: string) {
  const context = useContext(NativeModuleContext);
  if (!context?.canAsk || !context.openModule) return null;
  const { openModule } = context;
  return (prompt: string, submit: "auto" | "prefill" = "auto") => { openModule("assistant"); void askAssistant(panelId, token, prompt, submit).catch(() => {}); };
}
