// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

/** What has to be typed to turn one text into the other: deletions at the end, then the new part. */
export function typedDifference(previous: string, next: string): string {
  const before = Array.from(previous), after = Array.from(next);
  let same = 0;
  while (same < before.length && same < after.length && before[same] === after[same]) same++;
  return "\x7f".repeat(before.length - same) + after.slice(same).join("").replace(/\n/g, "\r");
}

const MAX_TEXT = 200;

/**
 * Android keyboards report "composition" keys and replace the whole word while
 * it is typed. xterm 5 compares texts after a timeout and, on quick typing or a
 * suggestion, sends the word again. Here every change is measured between
 * `beforeinput` and `input`, so each letter is sent once. Real keys (Enter,
 * arrows, a physical keyboard) still belong to xterm.
 */
export function handleAndroidTyping(container: HTMLElement, send: (data: string) => void): () => void {
  const field = container.querySelector<HTMLTextAreaElement>("textarea.xterm-helper-textarea");
  if (!field) return () => {};
  field.setAttribute("autocomplete", "off");
  let before: string | null = null, composing = false, printed = false;
  const listen = (name: string, handler: (event: Event) => void) => {
    // Capture on the container runs before the listeners xterm has on the field.
    container.addEventListener(name, handler, true);
    return () => container.removeEventListener(name, handler, true);
  };
  const tidy = () => { if (!composing && field.value.length > MAX_TEXT) field.value = ""; };
  const stops = [
    listen("keydown", event => { printed = false; if ((event as KeyboardEvent).keyCode === 229) event.stopPropagation(); }),
    // A physical keyboard: xterm already sent this character.
    listen("keypress", () => { printed = true; }),
    listen("beforeinput", event => { if (event.target === field) before = field.value; }),
    listen("input", event => {
      if (event.target !== field) return;
      event.stopPropagation();
      const previous = before ?? "";
      before = null;
      // xterm already sent what its own paste handler received.
      if (/^insertFrom(Paste|Drop)/.test((event as InputEvent).inputType)) { field.value = ""; return; }
      if (printed) { printed = false; tidy(); return; }
      const data = typedDifference(previous, field.value);
      if (data) send(data);
      tidy();
    }),
    listen("compositionstart", event => { composing = true; event.stopPropagation(); }),
    listen("compositionupdate", event => event.stopPropagation()),
    listen("compositionend", event => { composing = false; event.stopPropagation(); tidy(); }),
  ];
  return () => stops.forEach(stop => stop());
}
export const isAndroid = () => /Android/i.test(navigator.userAgent);
