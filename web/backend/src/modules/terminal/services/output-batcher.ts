// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

const WINDOW_MS = 10;
const MAX_CHARS = 64 * 1024;

/**
 * Joins bursts of terminal output so the client repaints once instead of once
 * per fragment. The first fragment leaves at once: the echo of a key is not delayed.
 */
export function createOutputBatcher(send: (data: string) => void) {
  let pending = "";
  let timer: NodeJS.Timeout | null = null;
  const flush = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!pending) return;
    const data = pending;
    pending = "";
    send(data);
  };
  const expire = () => {
    timer = null;
    if (!pending) return;
    flush();
    timer = setTimeout(expire, WINDOW_MS);
  };
  return {
    push(data: string) {
      if (!timer) {
        send(data);
        timer = setTimeout(expire, WINDOW_MS);
        return;
      }
      pending += data;
      if (pending.length >= MAX_CHARS) { flush(); timer = setTimeout(expire, WINDOW_MS); }
    },
    flush,
  };
}
