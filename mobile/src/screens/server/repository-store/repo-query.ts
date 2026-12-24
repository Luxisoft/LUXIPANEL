// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export type Clone = { id: string; fullName: string; path: string; branch?: string; dirty?: boolean; behind?: number; ahead?: number; statusError?: string | null; checkedAt?: string | null };
export type Preferences = { defaultTab: string; sort: string; pageSize: number; showArchived: boolean; cloneParent: string; transport: string };
export type StoreState = { saved: string[]; clones: Clone[]; preferences?: Partial<Preferences> };
export type Rate = { remaining: number | null; limit: number | null; resetAt: number | null };
export type Repo = {
  id: number; full_name: string; description?: string | null; html_url: string; stargazers_count?: number; forks_count?: number; open_issues_count?: number; subscribers_count?: number; watchers_count?: number;
  language?: string | null; license?: { name?: string } | null; created_at?: string; pushed_at?: string; topics?: string[]; default_branch?: string;
};

export const DEFAULTS: Preferences = { defaultTab: "all", sort: "relevance", pageSize: 36, showArchived: false, cloneParent: "/var/www", transport: "https" };
export const VALID_NAME = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export const SORTS: [string, string][] = [["relevance", "Relevancia"], ["stars_desc", "Estrellas: de mayor a menor"], ["stars_asc", "Estrellas: de menor a mayor"], ["updated_desc", "Recién actualizados"]];

/** Technologies and their categories: id, label and GitHub topic. The first category means all of them. */
export const STACKS: { id: string; label: string; topic: string; categories: [string, string, string][] }[] = [
  { id: "all", label: "Todos", topic: "", categories: [] },
  { id: "web", label: "Web", topic: "web", categories: [["frontend", "Interfaz", "frontend"], ["backend", "Servidor", "backend"], ["fullstack", "Desarrollo integral", "fullstack"], ["framework", "Marcos de trabajo", "framework"], ["cms", "CMS", "cms"]] },
  { id: "mobile", label: "Móvil", topic: "mobile", categories: [["ios", "iOS", "ios"], ["android", "Android", "android"], ["react-native", "React Native", "react-native"], ["flutter", "Flutter", "flutter"]] },
  { id: "desktop", label: "Desktop", topic: "desktop", categories: [["electron", "Electron", "electron"], ["tauri", "Tauri", "tauri"], ["native", "Nativo", "gtk"]] },
  { id: "videogame", label: "Videojuegos", topic: "gamedev", categories: [["unity", "Unity", "unity"], ["unreal", "Unreal", "unreal-engine"], ["godot", "Godot", "godot"], ["engine", "Motores", "game-engine"]] },
  { id: "ai", label: "AI / ML", topic: "ai", categories: [["llm", "LLM", "llm"], ["ml", "Aprendizaje automático", "machine-learning"], ["vision", "Visión", "computer-vision"], ["nlp", "NLP", "nlp"]] },
  { id: "devops", label: "DevOps", topic: "devops", categories: [["containers", "Contenedores", "docker"], ["iac", "IaC", "terraform"], ["ci-cd", "CI/CD", "ci-cd"], ["monitoring", "Monitorización", "monitoring"]] },
  { id: "security", label: "Seguridad", topic: "security", categories: [["auth", "Autenticación", "authentication"], ["crypto", "Criptografía", "cryptography"], ["pentest", "Pruebas de penetración", "pentesting"], ["scanner", "Escáneres", "vulnerability-scanner"]] },
];

/** GitHub query of the web: exact repository, one owner, or free text with the topic filters. */
export function repoQuery(text: string, stack: string, category: string, showArchived: boolean): string {
  if (VALID_NAME.test(text)) return `repo:${text}`;
  if (/^@[A-Za-z0-9_-]+$/.test(text)) return `user:${text.slice(1)}`;
  const group = STACKS.find(item => item.id === stack);
  const tag = group?.categories.find(item => item[0] === category)?.[2] ?? group?.topic ?? "";
  return [text, tag && `topic:${tag}`, text ? "" : tag ? "stars:>40" : "stars:>500", showArchived ? "" : "archived:false"].filter(Boolean).join(" ");
}
export function searchPath(text: string, stack: string, category: string, preferences: Preferences, sort: string, page: number): string {
  const order = sort.startsWith("stars") ? `&sort=stars&order=${sort === "stars_asc" ? "asc" : "desc"}` : sort === "updated_desc" ? "&sort=updated&order=desc" : "";
  return `/api/repository-store/search?q=${encodeURIComponent(repoQuery(text, stack, category, preferences.showArchived))}&per_page=${preferences.pageSize}&page=${page}${order}`;
}
/** Only a clean copy that is strictly behind can be fast-forwarded. */
export const hasUpdate = (clone: Clone) => !!clone.checkedAt && !clone.statusError && (clone.behind ?? 0) > 0 && !clone.ahead && !clone.dirty;
export const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** GitHub leaves the relative addresses of a README as they are. */
export function absoluteReadme(html: string, fullName: string, branch: string): string {
  return html.replace(/(<img\b[^>]*?\ssrc|<a\b[^>]*?\shref)=(["'])(.*?)\2/gi, (whole, start: string, quote: string, url: string) => {
    if (!url || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return whole;
    const base = /^<img/i.test(start) ? `https://raw.githubusercontent.com/${fullName}/${branch}/` : `https://github.com/${fullName}/blob/${branch}/`;
    return `${start}=${quote}${base}${url.replace(/^\.?\//, "")}${quote}`;
  });
}
