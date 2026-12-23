// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useRef, type RefObject } from "react";

const HISTORY_LISTS = "[data-project-history-scroll], [data-rail-history-list]";
const NEAR_END = 48;

/** A visible list whose end is near. Reversed lists report a negative offset. */
function wantsMore(list: HTMLElement): boolean {
  if (!list.clientHeight || list.closest("[inert]")) return false;
  if (list.checkVisibility?.({ visibilityProperty: true }) === false) return false;
  return list.scrollHeight - list.clientHeight - Math.abs(list.scrollTop) < NEAR_END;
}

/** Loads the next page near the end of the list, and keeps loading while the
 * rows do not fill it: without overflow there is no scroll to ask for more. */
export function useHistoryAutoload(
  aside: RefObject<HTMLElement | null>,
  { hasMore, loading, failed, load }: { hasMore: boolean; loading: boolean; failed: boolean; load: () => void },
) {
  const check = () => {
    if (!hasMore || loading || failed) return;
    const list = aside.current?.querySelector<HTMLElement>(HISTORY_LISTS);
    if (list && wantsMore(list)) load();
  };
  const latest = useRef(check);
  useEffect(() => { latest.current = check; check(); });
  useEffect(() => {
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => latest.current()); };
    const observer = new ResizeObserver(later);
    if (aside.current) observer.observe(aside.current);
    // Opening the mobile menu changes its visibility, not its size.
    window.addEventListener("lxp:workspace:toggle-server", later);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("lxp:workspace:toggle-server", later);
    };
  }, [aside]);
  return useCallback((target: EventTarget) => {
    if ((target as HTMLElement).matches?.(HISTORY_LISTS)) latest.current();
  }, []);
}
