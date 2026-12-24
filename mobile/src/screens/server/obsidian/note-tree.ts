// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export type Vault = { id: string; name: string; path: string; exists?: boolean; noteCount?: number | null; canWrite?: boolean };
export type Note = { path: string; name: string; canWrite?: boolean };
export type VaultTree = { folders?: string[]; notes?: Note[] };
export type SearchHit = { path: string; line?: number; text?: string };
export type EditorMode = "edit" | "preview" | "split";
export type EditorPreferences = { editorMode?: EditorMode; fontSize?: number; lastVaultId?: string | null };
export type TreeRow = { kind: "folder"; path: string; name: string; depth: number; open: boolean } | { kind: "note"; path: string; name: string; depth: number; canWrite: boolean };

const usable = (vault: Vault | null | undefined): vault is Vault => !!vault && vault.exists !== false;
export const canWriteIn = (vault: Vault | null | undefined) => usable(vault) && vault.canWrite !== false;
export const vaultStatus = (vault: Vault | null | undefined) => !vault ? "Sin vault" : !usable(vault) ? "No disponible" : canWriteIn(vault) ? "Disponible" : "Solo lectura";

type Folder = { path: string; name: string; folders: Map<string, Folder>; notes: Note[] };
/** Visible rows in the order of the web: folders first, then notes, each by name. */
export function treeRows(tree: VaultTree | null, closed: Set<string>): TreeRow[] {
  const root: Folder = { path: "", name: "", folders: new Map(), notes: [] };
  const folderOf = (path: string) => path.split("/").filter(Boolean).reduce((parent, name) => {
    let child = parent.folders.get(name);
    if (!child) parent.folders.set(name, child = { path: parent.path ? `${parent.path}/${name}` : name, name, folders: new Map(), notes: [] });
    return child;
  }, root);
  for (const folder of tree?.folders ?? []) folderOf(folder);
  for (const note of tree?.notes ?? []) folderOf(note.path.split("/").slice(0, -1).join("/")).notes.push(note);
  const rows: TreeRow[] = [], byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const visit = (folder: Folder, depth: number) => {
    for (const child of [...folder.folders.values()].sort(byName)) {
      const open = !closed.has(child.path);
      rows.push({ kind: "folder", path: child.path, name: child.name, depth, open });
      if (open) visit(child, depth + 1);
    }
    for (const note of [...folder.notes].sort(byName)) rows.push({ kind: "note", path: note.path, name: note.name, depth, canWrite: note.canWrite !== false });
  };
  visit(root, 0);
  return rows;
}

const relative = (path: string) => path.trim().replace(/^\/+/, "");
/** Path of a new note: Markdown unless another supported type was written. */
export const newNotePath = (path: string) => { const clean = relative(path); return !clean || /\.(md|canvas|txt)$/i.test(clean) ? clean : `${clean}.md`; };
export const newFolderPath = relative;

/** Note a `[[wikilink]]` points to, by path or by name. */
export function linkedNote(target: string, notes: Note[]): { name: string; note?: Note } {
  const name = target.split("|")[0]!.split("#")[0]!.trim(), lower = name.toLowerCase();
  return { name, note: !lower ? undefined : notes.find(note => [lower, `${lower}.md`].includes(note.path.toLowerCase())) ?? notes.find(note => note.name.replace(/\.(md|canvas)$/i, "").toLowerCase() === lower) };
}
