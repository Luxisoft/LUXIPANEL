// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

/**
 * Lógica PURA de proveedores del asistente (fase A4): archivos que acepta el
 * proveedor/modelo activo.
 * Sin imports de React ni de transporte.
 */

/** Config del proveedor activo (modo API/CLI + modelo), de `/api/ai/config`. */
export type ActiveProviderConfig = { mode: "api" | "cli"; model: string };

const IMAGES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const TYPE_LABELS: Record<string, string> = { "image/png": "PNG", "image/jpeg": "JPG", "image/gif": "GIF", "image/webp": "WebP", [PDF]: "PDF", [DOCX]: "DOCX", "text/plain": "TXT", "text/markdown": "MD" };

/** Names the accepted types for the person, e.g. "PNG, JPG, PDF". */
export const attachmentFormats = (types: readonly string[]) => types.map(type => TYPE_LABELS[type] ?? type).join(", ");

function modelSeesImages(provider: string, model: string): boolean {
  const m = model.toLowerCase();
  switch (provider) {
    case "claude": case "gemini": return true;
    case "codex": return !/(^|[^a-z])(o1-mini|o1-preview|o3-mini)([^a-z]|$)/.test(m);
    case "deepseek": return m === "deepseek-flash";
    case "grok": return /vision|grok-4/.test(m);
    case "minimax": return m === "minimax-m3";
    default: return false;
  }
}

/**
 * File types the active AI accepts; empty when it only takes text. Mirrors
 * `attachmentSupport` on the web: a CLI reads files from its working folder,
 * an API depends on what the model can see.
 */
export function attachmentTypes(provider: string, cfg: ActiveProviderConfig | null): string[] {
  if (!cfg || cfg.mode === "cli") return provider === "deepseek" ? [] : [...IMAGES, PDF, DOCX, "text/plain", "text/markdown"];
  if (!modelSeesImages(provider, cfg.model || "")) return [];
  return provider === "claude" || provider === "gemini" ? [...IMAGES, PDF] : [...IMAGES];
}
