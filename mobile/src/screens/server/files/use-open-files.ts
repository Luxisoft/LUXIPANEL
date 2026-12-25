// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useRef, useState } from "react";
import { reasonOf, readText } from "./files-ui";
import { baseName } from "./files-types";

export type OpenFile = { path: string; name: string; content: string; original: string; loading: boolean; error?: string; line?: number };
export const isDirty = (file: OpenFile) => !file.loading && !file.error && file.content !== file.original;

/** Files open in the editor. Their drafts stay while the editor is closed. */
export function useOpenFiles(panelId: string, token: string, failure: string) {
  const [files, setFiles] = useState<OpenFile[]>([]), [active, setActive] = useState("");
  const latest = useRef(files);
  latest.current = files;
  const patch = useCallback((path: string, change: Partial<OpenFile>) => setFiles(old => old.map(file => file.path === path ? { ...file, ...change } : file)), []);
  const open = useCallback(async (path: string, line?: number) => {
    setActive(path);
    const known = latest.current.find(file => file.path === path);
    if (known && !known.error) { patch(path, { line }); return; }
    const fresh: OpenFile = { path, name: baseName(path), content: "", original: "", loading: true, line };
    setFiles(old => old.some(file => file.path === path) ? old.map(file => file.path === path ? fresh : file) : [...old, fresh]);
    try { const content = await readText(panelId, token, path, failure); patch(path, { content, original: content, loading: false }); }
    catch (cause) { patch(path, { loading: false, error: reasonOf(cause) }); }
  }, [panelId, token, failure, patch]);
  const close = useCallback((path: string) => {
    const rest = latest.current.filter(file => file.path !== path), index = latest.current.findIndex(file => file.path === path);
    setFiles(rest);
    setActive(current => current === path ? rest[Math.min(index, rest.length - 1)]?.path ?? "" : current);
  }, []);
  /** Moves an open file that was renamed, so saving does not recreate the old one. */
  const rename = useCallback((from: string, to: string) => {
    const next = (path: string) => path === from ? to : path.startsWith(`${from}/`) ? to + path.slice(from.length) : path;
    setFiles(old => old.map(file => ({ ...file, path: next(file.path), name: baseName(next(file.path)) })));
    setActive(next);
  }, []);
  const discard = useCallback(() => setFiles(old => old.map(file => ({ ...file, content: file.original }))), []);
  return { files, active, setActive, open, close, patch, rename, discard };
}
export type OpenFiles = ReturnType<typeof useOpenFiles>;
