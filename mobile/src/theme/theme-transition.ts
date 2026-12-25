import type { ThemeMode } from "../features/app/types";

export type ThemeOrigin = { x: number; y: number };
export const THEME_COVER_MS = 220;
export const THEME_REVEAL_MS = 160;

export function revealGeometry(width: number, height: number, origin?: ThemeOrigin) {
  const x = Math.max(0, Math.min(width, Number.isFinite(origin?.x) ? origin!.x : width / 2));
  const y = Math.max(0, Math.min(height, Number.isFinite(origin?.y) ? origin!.y : height / 2));
  return { x, y, radius: Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) };
}

/**
 * The new background covers the screen from the button, the theme changes under
 * it and the cover fades. The tap answers at once: nothing is captured or
 * rendered again before the first frame. Cancelling never commits a late theme.
 */
export function createThemeTransition(effects: {
  cover: (next: ThemeMode, origin?: ThemeOrigin) => Promise<void>;
  /** Resolves when the new theme is on screen below the cover. */
  settle: () => Promise<void>;
  reveal: () => Promise<void>;
  hide: () => void;
}) {
  let sequence = 0;
  let active: number | null = null;
  let committed = false;
  return {
    async run(apply: () => void, next: ThemeMode, origin?: ThemeOrigin) {
      // A second tap waits for the first change, but not for its fade.
      if (active !== null && !committed) return;
      const id = ++sequence;
      active = id;
      committed = false;
      try {
        await effects.cover(next, origin);
        if (active !== id) return;
        committed = true;
        apply();
        await effects.settle();
        if (active === id) await effects.reveal();
      } catch {
        // An animation failure must never prevent changing the theme.
        if (active === id && !committed) { committed = true; apply(); }
      } finally {
        if (active === id) { active = null; effects.hide(); }
      }
    },
    cancel() { active = null; ++sequence; effects.hide(); },
  };
}
