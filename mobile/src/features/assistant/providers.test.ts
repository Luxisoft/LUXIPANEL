// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

// Archivos que acepta la IA activa: misma tabla que `attachmentSupport` de la web.
import { describe, expect, it } from "vitest";
import { attachmentFormats, attachmentTypes } from "./providers";

const formats = (provider: string, mode: "api" | "cli", model = "") => attachmentFormats(attachmentTypes(provider, { mode, model }));

describe("attachmentTypes", () => {
  it("un CLI lee imágenes, documentos y texto, salvo DeepSeek", () => {
    expect(formats("codex", "cli", "o3-mini")).toBe("PNG, JPG, GIF, WebP, PDF, DOCX, TXT, MD");
    expect(formats("deepseek", "cli", "deepseek-chat")).toBe("");
  });

  it("sin configuración conocida se comporta como un CLI", () => {
    expect(attachmentTypes("claude", null)).toEqual(attachmentTypes("claude", { mode: "cli", model: "" }));
    expect(attachmentTypes("deepseek", null)).toEqual([]);
  });

  it("una API depende de lo que ve su modelo", () => {
    expect(formats("claude", "api", "claude-sonnet-5")).toBe("PNG, JPG, GIF, WebP, PDF");
    expect(formats("codex", "api", "gpt-6")).toBe("PNG, JPG, GIF, WebP");
    expect(formats("codex", "api", "o3-mini")).toBe("");
    expect(formats("minimax", "api", "MiniMax-M1")).toBe("");
    expect(formats("minimax", "api", "MiniMax-M3")).toBe("PNG, JPG, GIF, WebP");
    expect(formats("deepseek", "api", "deepseek-flash")).toBe("PNG, JPG, GIF, WebP");
    expect(formats("grok", "api", "grok-3")).toBe("");
  });
});
