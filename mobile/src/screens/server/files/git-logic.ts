// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { baseName, gitStatusKey, type GitFile, type GitStatusKey } from "./files-types";

export const extensionOf = (path: string) => { const name = baseName(path), dot = name.lastIndexOf("."); return dot > 0 ? name.slice(dot + 1).toLowerCase() : ""; };
/** The empty extension needs its own value: an empty select means "all". */
export const NO_EXTENSION = "/";
export type GitFilter = { text: string; status: "" | GitStatusKey; extension: string };
export function filterGitFiles(files: GitFile[], { text, status, extension }: GitFilter): GitFile[] {
  const needle = text.trim().toLowerCase();
  return files.filter(file => (!needle || file.path.toLowerCase().includes(needle)) && (!status || gitStatusKey(file) === status) && (!extension || (extensionOf(file.path) || NO_EXTENSION) === extension));
}
/** A destination that ends in "/" receives the name of the repository. */
export function cloneRequest(url: string, dest: string, branch: string, credentialId: string) {
  const target = dest.trim().endsWith("/") ? dest.trim() + (url.trim().replace(/\/+$/, "").split(/[/:]/).pop() || "repo").replace(/\.git$/, "") : dest.trim();
  return { url: url.trim(), dest: target, branch: branch.trim() || undefined, credentialId: credentialId || undefined };
}
