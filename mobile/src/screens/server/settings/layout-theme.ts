// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Defaults, background effects and shadows of the panel's look, as the web's settings page keeps them. */
import { DEFAULT_CUSTOM_LAYOUT_COLOR, DEFAULT_LAYOUT_PALETTE_ID, hexToRgb, LUXISOFT_LAYOUT_PALETTE, paletteToSettings, rgbToHex } from "./layout-palettes";
// Generated from the web catalogue (`lib/login-effects`); `key` goes after `layout_login_` or `layout_panel_`.
import effects from "./login-effects.json";

export type EffectProp = {
  key: string; label: string; default: string | number | boolean;
  control: "range" | "number" | "color" | "rgb01" | "checkbox" | "text" | "select" | "json" | "items";
  min?: number; max?: number; step?: number; options?: { value: string; label: string }[];
};
export type BackgroundEffect = { id: string; label: string; webgpu?: boolean; props: EffectProp[] };
export type BackgroundScope = "login" | "panel";
export const EFFECTS = effects as BackgroundEffect[];
export const DEFAULT_EFFECT = "letter_glitch";
export const effectKey = (scope: BackgroundScope, prop: EffectProp) => `layout_${scope}_${prop.key}`;

export const LAYOUT_DEFAULTS: Record<string, string> = {
  layout_palette_id: DEFAULT_LAYOUT_PALETTE_ID,
  layout_palette_custom_color: DEFAULT_CUSTOM_LAYOUT_COLOR,
  layout_tornasol_color: DEFAULT_CUSTOM_LAYOUT_COLOR,
  layout_tornasol_colors: '["#7c3aed","#06b6d4","#f59e0b"]',
  layout_tornasol_intensity: "50",
  layout_logo: "/panel/logo_300.webp",
  layout_login_background_enabled: "true",
  layout_login_background_fallback_color: "#020617",
  layout_login_background_type: DEFAULT_EFFECT,
  layout_panel_background_enabled: "false",
  layout_panel_background_fallback_color: "#0f0f0f",
  layout_panel_background_type: DEFAULT_EFFECT,
  layout_radius: "0.95rem",
  layout_shadow: "0 1px 3px rgba(15, 23, 42, 0.10), 0 10px 30px rgba(15, 23, 42, 0.08)",
  layout_modal_shadow: "0 20px 60px rgba(15, 23, 42, 0.24)",
  layout_modal_backdrop: "rgba(15, 23, 42, 0.60)",
  ...paletteToSettings(LUXISOFT_LAYOUT_PALETTE),
  ...Object.fromEntries(EFFECTS.flatMap(effect => effect.props.flatMap(prop => (["login", "panel"] as const).map(scope => [effectKey(scope, prop), String(prop.default)])))),
};

export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string; // #rrggbb
  alpha: number;
}

/** Compose one layer to `${x}px ${y}px ${blur}px[ ${spread}px] rgba(r, g, b, a)`
 *  (the spread term is omitted when spread===0 so defaults round-trip cleanly). */
export function composeShadowLayer(l: ShadowLayer): string {
  const { r, g, b } = hexToRgb(l.color);
  const a = String(parseFloat(String(l.alpha)) || 0);
  const spreadTerm = l.spread !== 0 ? ` ${l.spread}px` : "";
  return `${l.x}px ${l.y}px ${l.blur}px${spreadTerm} rgba(${r}, ${g}, ${b}, ${a})`;
}

/** Split a CSS string by top-level commas, ignoring commas inside `rgba(...)`. */
export function splitTopLevelCommas(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of String(s ?? "")) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== "") out.push(cur);
  return out;
}

/** Parse one shadow layer string. Returns null if it does not look like a layer. */
export function parseShadowLayer(part: string): ShadowLayer | null {
  const str = String(part ?? "").trim();
  if (!str) return null;
  const colorMatch = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/i.exec(str);
  if (!colorMatch) return null;
  const r = parseFloat(colorMatch[1]);
  const g = parseFloat(colorMatch[2]);
  const b = parseFloat(colorMatch[3]);
  const alpha = colorMatch[4] !== undefined ? parseFloat(colorMatch[4]) : 1;
  // Leading lengths before the color: <x>px <y>px <blur>px [<spread>px].
  const lengths = str
    .slice(0, colorMatch.index)
    .trim()
    .split(/\s+/)
    .map((tok) => parseFloat(tok))
    .filter((n) => !Number.isNaN(n));
  if (lengths.length < 3) return null;
  return {
    x: lengths[0],
    y: lengths[1],
    blur: lengths[2],
    spread: lengths.length >= 4 ? lengths[3] : 0,
    color: rgbToHex(r, g, b),
    alpha: Number.isNaN(alpha) ? 1 : alpha,
  };
}

/** Parse a full shadow canonical string into N layers (top-level comma split). */
export function parseShadowString(value: string): ShadowLayer[] {
  return splitTopLevelCommas(value)
    .map(parseShadowLayer)
    .filter((l): l is ShadowLayer => l !== null);
}

/** The overlay behind dialogs is a single colour with its opacity. */
export const parseBackdrop = (value: string) => parseShadowLayer(`0px 0px 0px ${value}`) ?? { x: 0, y: 0, blur: 0, spread: 0, color: "#0f172a", alpha: 0.6 };
export function composeBackdrop(color: string, alpha: number): string {
  const { r, g, b } = hexToRgb(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
