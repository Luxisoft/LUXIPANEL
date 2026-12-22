// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
// Credentials tab — storage provider cards (Cloudflare R2 / S3). The cache
// they populate lives on the shared hub `S` (reset per-load by cred-gating).
import { api } from "/scripts/extracted/lib/api-client.js?v=20260506a";
import { openConfirm } from "/scripts/extracted/lib/confirm.js";
import { setStatus, showToast, t } from "./cred-dom";
import type { ProviderCred } from "./cred-state";
import { S } from "./cred-state";

// ── storage provider cards (Cloudflare R2 / S3) ───────────────────────────────
async function fetchProviderCreds(force = false): Promise<ProviderCred[]> {
  if (S.providerCredsCache && !force) return S.providerCredsCache;
  const res = await api.get<ProviderCred[]>("/api/backups/provider-creds");
  S.providerCredsCache = res.ok && Array.isArray(res.data) ? res.data : [];
  return S.providerCredsCache;
}

function sf(card: HTMLElement, field: string): HTMLInputElement | null {
  return card.querySelector<HTMLInputElement>(`.cred-sf[data-field="${field}"]`);
}

function applyStorageState(card: HTMLElement, cred: ProviderCred | null) {
  const configured = Boolean(cred?.configured);
  setStatus(card, configured, cred?.accessKeyId ?? "");
  // Prefill non-secret fields (never the password field).
  for (const field of ["accountId", "accessKeyId", "endpoint", "region"]) {
    const el = sf(card, field);
    if (el && el.type !== "password") el.value = (cred as unknown as Record<string, string>)?.[field] ?? "";
  }
  const clearBtn = card.querySelector<HTMLButtonElement>(".cred-clear");
  if (clearBtn) {
    clearBtn.classList.toggle("hidden", !configured);
    clearBtn.classList.toggle("inline-flex", configured);
  }
}

export async function loadStorageCard(card: HTMLElement) {
  const provider = card.dataset.credProvider ?? "";
  const creds = await fetchProviderCreds();
  applyStorageState(card, creds.find((c) => c.provider === provider) ?? null);
}

export async function saveStorageCard(card: HTMLElement) {
  const provider = card.dataset.credProvider ?? "";
  if (!provider) return;
  const body: Record<string, string> = {
    accessKeyId: sf(card, "accessKeyId")?.value.trim() ?? "",
    accountId: sf(card, "accountId")?.value.trim() ?? "",
    endpoint: sf(card, "endpoint")?.value.trim() ?? "",
    region: sf(card, "region")?.value.trim() ?? "",
  };
  const secret = sf(card, "secretAccessKey")?.value ?? "";
  if (secret) body.secretAccessKey = secret;
  if (!body.accessKeyId) return;
  const btn = card.querySelector<HTMLButtonElement>(".cred-save");
  if (btn) btn.disabled = true;
  const res = await api.put(`/api/backups/provider-creds/${provider}`, body);
  if (btn) btn.disabled = false;
  if (!res.ok) {
    showToast(res.error ?? t("error", "Ocurrió un error"), false);
    return;
  }
  const secretEl = sf(card, "secretAccessKey");
  if (secretEl) secretEl.value = "";
  showToast(t("saved", "Credencial guardada"));
  await fetchProviderCreds(true);
  await loadStorageCard(card);
}

export async function clearStorageCard(card: HTMLElement) {
  const provider = card.dataset.credProvider ?? "";
  if (!provider) return;
  const ok = await openConfirm(t("confirmClear", "¿Quitar esta credencial?"), {
    title: t("confirmClearTitle", "Quitar credencial"),
    confirmText: t("clear", "Quitar"),
    variant: "danger",
  });
  if (!ok) return;
  const res = await api.delete(`/api/backups/provider-creds/${provider}`);
  if (!res.ok) {
    showToast(res.error ?? t("error", "Ocurrió un error"), false);
    return;
  }
  showToast(t("cleared", "Credencial eliminada"));
  await fetchProviderCreds(true);
  await loadStorageCard(card);
}
