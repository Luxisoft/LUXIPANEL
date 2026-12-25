// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { TiName } from "../../../features/app/Ti";
import { canExtract, isArchiveName, type Entry } from "./files-types";

export type FilesPolicy = { bases?: string[]; allowAll?: boolean; allowPaths?: string[]; defaultPath?: string | null; actions?: string[] };
/** Permissive until the policy arrives, like the web; the server refuses anyway. */
export const filesCan = (policy: FilesPolicy | null, action: string) => !policy?.actions || policy.actions.includes(action);
export const rootOf = (policy: FilesPolicy | null) => policy?.allowAll ? "/" : policy?.defaultPath || policy?.bases?.[0] || "/";

export type EntryAction =
  | "open" | "view" | "edit" | "project-map" | "folder-snippets" | "create-app" | "propose-agents" | "malware-scan" | "cleanup" | "scan-images"
  | "optimize-image" | "versions" | "copy-item" | "paste-item" | "download" | "share" | "extract" | "view-archive" | "permissions" | "chown" | "compress"
  | "meta" | "open-agent" | "history" | "rename" | "copy-path" | "delete";
export type MenuItem = { key: string; action: EntryAction; text: string; icon: TiName; danger?: boolean; applies: (entry: Entry) => boolean };
export type MenuContext = { can: (action: string) => boolean; assistant: boolean; expo: boolean; client: boolean; clipboard: boolean };

type Item = { on: "dir" | "file" | "any"; action: EntryAction; text: string; icon: TiName; need?: string; danger?: boolean; only?: (entry: Entry) => boolean; when?: (context: MenuContext) => boolean };
const dir = (item: Omit<Item, "on">): Item => ({ on: "dir", ...item }), file = (item: Omit<Item, "on">): Item => ({ on: "file", ...item }), any = (item: Omit<Item, "on">): Item => ({ on: "any", ...item });
const IMAGE = /\.(jpe?g|png|gif|webp|bmp|tiff?)$/i;

const CLIENT: Item[] = [
  dir({ action: "open", text: "Abrir", icon: "folder-open" }),
  dir({ action: "download", text: "Descargar como ZIP", icon: "file-zip", need: "files.download" }),
  file({ action: "view", text: "Ver", icon: "eye", need: "files.read" }),
  file({ action: "download", text: "Descargar", icon: "download", need: "files.download" }),
  any({ action: "copy-path", text: "Copiar ruta", icon: "copy", need: "files.copypath" }),
];
const FULL: Item[] = [
  dir({ action: "open", text: "Abrir", icon: "folder-open" }),
  dir({ action: "project-map", text: "Mapa del proyecto", icon: "sitemap", need: "files.projects" }),
  dir({ action: "folder-snippets", text: "Generar snippets de terminal", icon: "terminal-2", need: "files.projects" }),
  dir({ action: "create-app", text: "Crear app Expo aquí", icon: "device-mobile-plus", need: "files.create", when: context => context.expo }),
  dir({ action: "propose-agents", text: "Proponer agentes IA para gestionar", icon: "users-group", when: context => context.assistant }),
  dir({ action: "malware-scan", text: "Analizar seguridad", icon: "shield-check", need: "files.security" }),
  dir({ action: "cleanup", text: "Limpieza inteligente", icon: "sparkles", need: "files.security" }),
  dir({ action: "scan-images", text: "Imágenes pesadas", icon: "photo-search", need: "files.images" }),
  file({ action: "edit", text: "Editar", icon: "pencil", need: "files.read", when: context => context.can("files.write") }),
  file({ action: "view", text: "Ver", icon: "eye", need: "files.read", when: context => !context.can("files.write") }),
  file({ action: "optimize-image", text: "Optimizar imagen", icon: "photo-edit", need: "files.images", only: entry => IMAGE.test(entry.name) }),
  file({ action: "versions", text: "Versiones (Git + snapshots)", icon: "versions", need: "files.history" }),
  dir({ action: "paste-item", text: "Pegar aquí", icon: "clipboard", need: "files.copy", when: context => context.clipboard }),
  any({ action: "copy-item", text: "Copiar", icon: "copy", need: "files.copy" }),
  file({ action: "paste-item", text: "Pegar aquí", icon: "clipboard", need: "files.copy", when: context => context.clipboard }),
  dir({ action: "download", text: "Descargar como ZIP", icon: "file-zip", need: "files.download" }),
  file({ action: "download", text: "Descargar", icon: "download", need: "files.download" }),
  file({ action: "share", text: "Compartir enlace", icon: "link", need: "files.share" }),
  file({ action: "extract", text: "Extraer aquí", icon: "package", need: "files.compress", only: entry => canExtract(entry.name) }),
  file({ action: "view-archive", text: "Ver contenido del archivo comprimido", icon: "eye", need: "files.read", only: entry => isArchiveName(entry.name) }),
  any({ action: "permissions", text: "Permisos", icon: "lock", need: "files.chmod" }),
  any({ action: "chown", text: "Cambiar propietario", icon: "user", need: "files.chown" }),
  any({ action: "compress", text: "Comprimir ZIP", icon: "archive", need: "files.compress" }),
  any({ action: "meta", text: "Etiquetas y nota", icon: "tags", need: "files.tags" }),
  any({ action: "open-agent", text: "Abrir con Asistente IA", icon: "robot", when: context => context.assistant }),
  any({ action: "history", text: "Historial de cambios", icon: "history", need: "files.history" }),
  any({ action: "rename", text: "Renombrar", icon: "cursor-text", need: "files.rename" }),
  any({ action: "copy-path", text: "Copiar ruta", icon: "copy", need: "files.copypath" }),
  any({ action: "delete", text: "Eliminar", icon: "trash", need: "files.delete", danger: true }),
];

/** Row menu of the web, in its order; `applies` leaves on each row what makes sense for it. */
export function entryMenu(context: MenuContext): MenuItem[] {
  return (context.client ? CLIENT : FULL)
    .filter(item => (!item.need || context.can(item.need)) && (item.when?.(context) ?? true))
    .map(({ on, action, text, icon, danger, only }) => ({
      key: `${on}:${action}`, action, text, icon, danger,
      applies: entry => (on === "any" || entry.isDir === (on === "dir")) && (only?.(entry) ?? true),
    }));
}

export type ToolAction = "projects" | "new-file" | "git" | "compare" | "malware" | "exposure" | "project-map" | "history" | "search" | "replace" | "upload" | "new-folder" | "paste";
/** "Acciones" of the toolbar. Search and replace live in the desktop side panel of the web, so the phone opens them here. */
export function toolMenu({ can, client, clipboard }: MenuContext): { action: ToolAction; text: string; icon: TiName }[] {
  const items: { action: ToolAction; text: string; icon: TiName; need: string; advanced?: boolean; hidden?: boolean }[] = [
    { action: "projects", text: "Proyectos", icon: "git-branch", need: "files.projects" },
    { action: "new-file", text: "Archivo", icon: "plus", need: "files.write" },
    { action: "git", text: "Git", icon: "git-branch", need: "files.git", advanced: true },
    { action: "compare", text: "Comparar", icon: "git-compare", need: "files.compare", advanced: true },
    { action: "malware", text: "Seguridad", icon: "shield-check", need: "files.security", advanced: true },
    { action: "exposure", text: "Exposición web", icon: "alert-triangle", need: "files.security", advanced: true },
    { action: "project-map", text: "Mapa del proyecto", icon: "sitemap", need: "files.projects", advanced: true },
    { action: "history", text: "Historial", icon: "history", need: "files.history", advanced: true },
    { action: "upload", text: "Subir", icon: "upload", need: "files.upload" },
    { action: "new-folder", text: "Carpeta", icon: "folder-plus", need: "files.create" },
    { action: "paste", text: "Pegar aquí", icon: "clipboard", need: "files.copy", hidden: !clipboard },
    { action: "search", text: "Buscar carpetas y archivos", icon: "search", need: "files.search" },
    { action: "replace", text: "Reemplazo masivo", icon: "replace", need: "files.write" },
  ];
  return items.filter(item => can(item.need) && !(client && item.advanced) && !item.hidden).map(({ action, text, icon }) => ({ action, text, icon }));
}
