// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

export type FindOptions = { matchCase: boolean; wholeWord: boolean; regex: boolean };
export type Match = { start: number; end: number };
const MAX_MATCHES = 5000;

export function findMatches(content: string, query: string, options: FindOptions): { matches: Match[]; invalid: boolean } {
  if (!query) return { matches: [], invalid: false };
  let source = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (options.wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  let pattern: RegExp;
  try { pattern = new RegExp(source, `gm${options.wholeWord ? "u" : ""}${options.matchCase ? "" : "i"}`); } catch { return { matches: [], invalid: true }; }
  const matches: Match[] = [];
  for (let found = pattern.exec(content); found && matches.length < MAX_MATCHES; found = pattern.exec(content)) {
    if (found[0]) matches.push({ start: found.index, end: found.index + found[0].length });
    else pattern.lastIndex++;
  }
  return { matches, invalid: false };
}

/** Range of a 1-based line, for "Ver error" and "Ver código". */
export function lineRange(content: string, line: number): Match {
  let start = 0;
  for (let current = 1; current < line; current++) {
    const next = content.indexOf("\n", start);
    if (next < 0) break;
    start = next + 1;
  }
  const end = content.indexOf("\n", start);
  return { start, end: end < 0 ? content.length : end };
}

/** The selection as the server expects it: 1-based lines and columns with its text. */
export function selectionOf(content: string, { start, end }: Match) {
  if (end <= start) return undefined;
  const place = (offset: number) => { const before = content.slice(0, offset).split("\n"); return { line: before.length, column: before[before.length - 1].length + 1 }; };
  const from = place(start), to = place(end);
  return { startLineNumber: from.line, startColumn: from.column, endLineNumber: to.line, endColumn: to.column, text: content.slice(start, end).slice(0, 200_000) };
}

export type DiffLine = { kind: "same" | "add" | "del" | "gap"; text: string; before?: number; after?: number };
const MAX_CELLS = 4_000_000, CONTEXT = 3;

/** Line comparison with some unchanged lines around each change. */
export function diffLines(before: string, after: string, context = CONTEXT): DiffLine[] {
  const a = before === "" ? [] : before.split("\n"), b = after === "" ? [] : after.split("\n");
  let head = 0, tail = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const x = a.slice(head, a.length - tail), y = b.slice(head, b.length - tail);
  const lines: DiffLine[] = a.slice(0, head).map((text, index) => ({ kind: "same", text, before: index + 1, after: index + 1 }));
  const del = (i: number) => lines.push({ kind: "del", text: x[i], before: head + i + 1 }), add = (j: number) => lines.push({ kind: "add", text: y[j], after: head + j + 1 });
  if (x.length * y.length > MAX_CELLS) { x.forEach((_, i) => del(i)); y.forEach((_, j) => add(j)); }
  else {
    const width = y.length + 1, table = new Uint32Array((x.length + 1) * width);
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
      table[i * width + j] = x[i] === y[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    let i = 0, j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { lines.push({ kind: "same", text: x[i], before: head + i + 1, after: head + j + 1 }); i++; j++; }
      else if (j >= y.length || (i < x.length && table[(i + 1) * width + j] >= table[i * width + j + 1])) del(i++);
      else add(j++);
    }
  }
  for (let k = tail; k > 0; k--) lines.push({ kind: "same", text: a[a.length - k], before: a.length - k + 1, after: b.length - k + 1 });
  const near = new Uint8Array(lines.length);
  lines.forEach((line, index) => { if (line.kind !== "same") for (let k = Math.max(0, index - context); k <= Math.min(lines.length - 1, index + context); k++) near[k] = 1; });
  const shown: DiffLine[] = [];
  lines.forEach((line, index) => { if (near[index]) shown.push(line); else if (shown.length === 0 || shown[shown.length - 1].kind !== "gap") shown.push({ kind: "gap", text: "…" }); });
  return shown.some(line => line.kind === "add" || line.kind === "del") ? shown : [];
}
