import { userRequest } from "../../api/serverUserApi";
import { callServerApi } from "../../api/serverApi";

export type PanelRelease = { tag: string; name: string; notes: string; publishedAt: string | null };
export type PanelBranch = { name: string; commit: string; updateAvailable: boolean; ahead: number; error?: string };
export type PanelReleaseStatus = {
  branches?: PanelBranch[]; comparisonKnown?: boolean; branchesError?: string; canInstall?: boolean; currentVersion?: string;
  installed?: { tag?: string; branch?: string; commit?: string } | null; latest?: PanelRelease | null; releases?: PanelRelease[]; updateAvailable: boolean; error?: string;
  operation?: { status: string; error?: string } | null;
};
export type PanelReleaseDetails = PanelRelease & {
  url: string; discussionUrl?: string; comments: { id: string; body: string; author: string; url: string; updatedAt: string }[]; commentsUnavailable: boolean;
  translation?: "translated" | "original" | "unavailable"; translationReason?: "insufficient_balance";
};
export type PanelBranchDetails = PanelBranch & { installable: boolean; notes?: { id: string; title: string; changes: string[]; date: string | null }[]; notesIncomplete?: boolean };
export type CommunityFeed = { items: { id: string; title: string; author: string; url: string; updatedAt: string; read: boolean }[]; unread: number; error?: string };
export type Contributors = { items: { login: string; url: string; avatarUrl: string }[]; unavailable: boolean };
type Preflight = { ok: boolean; reason?: string; changedFiles?: string[] };

export const versionTag = (version: string) => `v${version.replace(/^v/i, "")}`;
export const branchColor = (name: string): string => ({ releases: "#15803d", developer: "#eab308", main: "#0369a1", web: "#7e22ce", desktop: "#be185d", mobile: "#c2410c", modules: "#4338ca" } as Record<string, string>)[name] ?? "#475569";
/** Only links of the project itself are opened. */
export const projectLink = (url: string) => /^https:\/\/github\.com\/Luxisoft\/LUXIPANEL\/(?:releases\/tag\/v?\d+\.\d+\.\d+|commit\/[a-f0-9]{40}|(?:issues|pull)\/\d+(?:#.*)?)$/i.test(url);

/** Colours of the pending updates: a published version first, then the branches with `developer` ahead. */
export function pendingUpdates(status: PanelReleaseStatus | null | undefined): string[] {
  if (!status || status.error) return [];
  const branches = status.branchesError ? [] : (status.branches ?? []).filter(row => row.updateAvailable && !row.error).sort((a, b) => Number(b.name === "developer") - Number(a.name === "developer"));
  return [...(status.updateAvailable && (status.latest || !status.releases) ? ["releases"] : []), ...branches.map(row => row.name)];
}

export const releasesApi = (panelId: string) => ({
  status: (fresh = false) => userRequest<PanelReleaseStatus>(panelId, "GET", `/api/ui/releases${fresh ? "?fresh=1" : ""}`),
  details: (tag: string) => userRequest<PanelReleaseDetails>(panelId, "GET", `/api/ui/releases/${encodeURIComponent(tag)}/details`),
  translate: (tag: string, locale: string) => userRequest<PanelReleaseDetails>(panelId, "POST", `/api/ui/releases/${encodeURIComponent(tag)}/translate`, { locale }),
  contributors: () => userRequest<Contributors>(panelId, "GET", "/api/ui/releases/contributors"),
  branch: (name: string, commit: string) => userRequest<PanelBranchDetails>(panelId, "GET", `/api/ui/releases/branches/${encodeURIComponent(name)}?commit=${encodeURIComponent(commit)}`),
  feed: () => userRequest<CommunityFeed>(panelId, "GET", "/api/ui/community"),
  read: (id: string) => userRequest(panelId, "POST", `/api/ui/community/${encodeURIComponent(id)}/read`, {}),
  preflight: () => userRequest<Preflight>(panelId, "GET", "/api/admin/system/releases/preflight"),
  install: (body: { tag: string } | { branch: string; commit: string }) => callServerApi(panelId, "", "POST", "/api/admin/system/releases/install", body),
});

const BLOCKED: Record<string, string> = {
  "assistant-active": "Hay una tarea del asistente en curso. Espera a que termine antes de actualizar.",
  "publication-pending": "El panel está enviando los cambios terminados. Espera la confirmación y vuelve a actualizar.",
  "contribution-review": "Una tarea interrumpida o un aporte bloqueado conserva cambios pendientes. Revisa Aportes automáticos y completa su recuperación antes de actualizar.",
  "checkout-sync": "El panel está sincronizando los cambios confirmados. Vuelve a comprobar la actualización en unos instantes.",
};
export function blockedMessage(check: Preflight, t: (text: string) => string): string {
  const files = check.reason === "local-changes" ? check.changedFiles ?? [] : [], shown = files.slice(0, 3).map(file => file.replace(/\s+/g, " ").slice(0, 120));
  const message = t(BLOCKED[check.reason ?? ""] ?? "Hay cambios locales pendientes de integrar. La actualización no se inició para conservarlos.");
  return shown.length ? `${message} (${shown.join(", ")}${files.length > shown.length ? ` +${files.length - shown.length}` : ""})` : message;
}
