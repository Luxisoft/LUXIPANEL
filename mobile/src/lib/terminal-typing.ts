// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

/** Invisible characters kept in the hidden field so Backspace always has something to delete. */
const FILL = "\u200b";
export const TYPING_BASE = FILL.repeat(8);
const MIN_FILL = 4;
const MAX_TEXT = 200;

export type TypingEdit = { deleted: number; added: string };

function difference(previous: string, next: string): TypingEdit {
  const before = Array.from(previous), after = Array.from(next);
  let same = 0;
  while (same < before.length && same < after.length && before[same] === after[same]) same++;
  const removed = before.slice(same), added = after.slice(same).filter(char => char !== FILL).join("");
  // The filler only stands for a Backspace when nothing replaces it.
  const deleted = added ? removed.filter(char => char !== FILL).length : removed.length;
  return { deleted, added };
}
const cost = (edit: TypingEdit) => edit.deleted + edit.added.length;

/**
 * Turns the successive contents of the hidden field into keystrokes. Keyboards
 * report the whole text ("l", "ls", "ls "), so only what changed is typed.
 * The field is emptied at quiet moments, and the keyboard may still report the
 * old text after that: the closest of both readings is the real one.
 */
export class TerminalTyping {
  private text = TYPING_BASE;
  private emptied = false;

  change(next: string): TypingEdit {
    let edit = difference(this.text, next);
    if (this.emptied) {
      const fresh = difference(TYPING_BASE, next);
      if (cost(fresh) <= cost(edit)) edit = fresh;
      this.emptied = false;
    }
    this.text = next;
    return edit;
  }

  /** Whether the field should be put back to TYPING_BASE now. */
  shouldEmpty(edit: TypingEdit): boolean {
    let fill = 0;
    while (this.text[fill] === FILL) fill++;
    return edit.added.includes("\n") || fill < MIN_FILL || (this.text.length > MAX_TEXT && /\s$/.test(this.text));
  }

  empty() { this.emptied = true; }
}
