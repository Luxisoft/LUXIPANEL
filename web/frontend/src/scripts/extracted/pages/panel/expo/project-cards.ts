// Expo page — "Cuenta de Expo" tab: one card per detected project with a single
// action that opens the dev-client QR drawer for on-device testing.
// Reuses the projects-list state (`S.projects`, `S.devSessions`, `S.devPending`)
// and the delegated `.expo-install` / `.expo-card-qr` handlers in bind.ts.
import { S } from "./state";
import type { ExpoProject } from "./state";
import { $, t, esc } from "./dom";
import { clientLabel, clientOfUrl } from "./client-mode";

function cardMarkup(project: ExpoProject, idx: number): string {
  const missingExpo = project.runtime?.expoInstalled !== true;
  const missingNgrok = project.runtime?.ngrokInstalled !== true;
  const blocked = missingExpo || missingNgrok;
  const hint = missingExpo
    ? t("projects.dependenciesMissing", "Faltan dependencias del proyecto (expo)")
    : t("projects.ngrokMissing", "Falta @expo/ngrok para el QR");
  const session = S.devSessions.get(project.path);
  const pending = S.devPending.has(project.path);
  const installing = S.installingPath === project.path;
  const live = session?.status === "running" && !!session.url;
  const starting = pending || session?.status === "starting";
  const linked = project.projectId
    ? `<span class="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">${esc(t("projects.linked", "Vinculado"))}</span>`
    : `<span class="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">${esc(t("projects.unlinked", "Sin vincular"))}</span>`;
  const state = live
    ? `<span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-500" role="status"><span class="size-1.5 rounded-full bg-emerald-500" aria-hidden="true"></span>${esc(t("account.live", "En vivo"))} · ${esc(clientLabel(session.client ?? clientOfUrl(session.url ?? "")))}</span>`
    : starting
      ? `<span class="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600" role="status"><i class="ti ti-loader-2 animate-spin text-[11px]" aria-hidden="true"></i>${esc(t("account.starting", "Iniciando…"))}</span>`
      : "";
  const detail = project.slug || project.path;
  const install = blocked
    ? `<div class="flex flex-col items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2">
        <span class="text-[11px] text-amber-600">${esc(hint)}</span>
        <button data-idx="${idx}" class="expo-install inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-700 disabled:opacity-50" ${installing ? "disabled" : ""}><i class="ti ${installing ? "ti-loader-2 animate-spin" : "ti-download"} text-sm" aria-hidden="true"></i> ${esc(t(installing ? "projects.installing" : "projects.installDependencies", installing ? "Instalando…" : "Instalar dependencias"))}</button>
      </div>`
    : "";
  const disabled = blocked || pending;
  return `<article data-expo-card-path="${esc(project.path)}" class="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
    <div class="flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><i class="ti ti-device-mobile text-xl" aria-hidden="true"></i></span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-semibold">${esc(project.name)}</p>
        <p class="truncate font-mono text-[11px] text-muted-foreground" title="${esc(project.path)}">${esc(detail)}</p>
        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">${linked}${state}</div>
      </div>
    </div>
    ${install}
    <button data-idx="${idx}" ${disabled ? 'disabled aria-disabled="true"' : ""} title="${esc(blocked ? hint : t("account.openQr", "Abrir QR de pruebas"))}" aria-label="${esc(`${t("account.openQr", "Abrir QR de pruebas")} — ${project.name}`)}" class="expo-card-qr mt-auto inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"><i class="ti ti-qrcode text-base" aria-hidden="true"></i> ${esc(t("account.openQr", "Abrir QR de pruebas"))}</button>
  </article>`;
}

const fullWidth = "rounded-xl border border-border bg-card px-4 py-10 text-center text-sm sm:col-span-2 xl:col-span-3";

export function renderProjectCards(): void {
  const view = $("expo-project-cards");
  if (!view) return;
  const markup = S.projects.length === 0
    ? `<div class="${fullWidth} text-muted-foreground">${esc(t("projects.empty", "No se han detectado proyectos Expo en este servidor."))}</div>`
    : S.projects.map(cardMarkup).join("");
  // Skip identical re-renders (15 s session poll) so focus and hover survive.
  if (view.dataset.cardsMarkup === markup) return;
  view.innerHTML = markup;
  view.dataset.cardsMarkup = markup;
}

export function renderProjectCardsMessage(message: string, error = false): void {
  const view = $("expo-project-cards");
  if (!view) return;
  view.innerHTML = `<div class="${fullWidth} ${error ? "text-destructive" : "text-muted-foreground"}">${esc(message)}</div>`;
  view.dataset.cardsMarkup = "";
}
