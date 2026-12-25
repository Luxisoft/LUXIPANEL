// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Quick question to the assistant, shown in the drawer footer like in Files
 * (`lib/module-ai-footer` mirrors any visible `data-module-ai-footer-form`).
 * It sends where the user is and what they selected; the assistant reads the
 * rest with its own tools and permissions.
 */
import { useEffect, useRef, type FormEvent } from "react";
import { DATATABLE_EVENTS } from "@/lib/datatable-events";
import { requestAssistant } from "@/lib/assistant-request";
import { canSeeSidebar, useViewContext } from "./view-context";

const MAX_ROWS = 20, MAX_VALUE = 160;
type Row = Record<string, unknown>;
export interface ModuleAiBarProps {
  /** Permission slug of the module, used to trace the request. */
  module: string;
  moduleTitle: string;
  section: string;
  /** Main table of the section and the only row fields that may be sent. */
  table?: { id: string; fields: string[] };
  /** Extra context read when sending, such as the current log filters. */
  details?: () => string;
  submitMode?: () => "auto" | "prefill";
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
const plain = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").replace(/\/\/[^\s\/@]+@/g, "//").trim().slice(0, MAX_VALUE);

export function describeSelection(rows: Row[], fields: string[]): string {
  const lines = rows.slice(0, MAX_ROWS).map((row) => "- " + fields.map((field) => plain(row[field]))
    .filter((value) => value && value !== "—").join(" · "));
  if (rows.length > MAX_ROWS) lines.push(`- +${rows.length - MAX_ROWS}`);
  return lines.join("\n");
}

export default function ModuleAiBar({ module, moduleTitle, section, table, details, submitMode }: ModuleAiBarProps) {
  const { user, messages, scope } = useViewContext();
  const input = useRef<HTMLInputElement>(null);
  const selected = useRef<Row[]>([]);
  const allowed = !!user && canSeeSidebar(user, "assistant");
  const tableId = table?.id;
  useEffect(() => {
    if (!tableId || !allowed) return;
    const onSelection = (event: Event) => {
      const root = (event as Event & { __lxpModuleRoot?: Element }).__lxpModuleRoot;
      if (root && !root.contains(input.current)) return;
      const { detail } = event as CustomEvent<{ tableId: string; rows: Row[] }>;
      if (detail?.tableId === tableId) selected.current = detail.rows;
    };
    window.addEventListener(DATATABLE_EVENTS.SELECTION, onSelection);
    return () => window.removeEventListener(DATATABLE_EVENTS.SELECTION, onSelection);
  }, [tableId, allowed, scope]);
  if (!allowed) return null;
  const t = messages.components.aiBar as Record<"placeholder" | "send" | "context" | "selected", string>;
  const placeholder = fill(t.placeholder, { area: section });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const field = input.current!, question = field.value.trim();
    if (!question) return;
    const context = [fill(t.context, { module: moduleTitle, section }), details?.()];
    if (table && selected.current.length) context.push(`${t.selected}\n${describeSelection(selected.current, table.fields)}`);
    requestAssistant({
      kind: "prompt",
      prompt: [question, ...context].filter(Boolean).join("\n\n"),
      submit: submitMode?.() ?? "auto",
      conversation: "new",
      origin: { module, action: "quickAsk" },
    });
    field.value = "";
  };
  return (
    <form data-module-ai-footer-form data-module-ai-bar={module} onSubmit={submit} className="shrink-0 border-t border-border bg-muted/20 px-3 py-2">
      <div data-module-ai-footer-row className="flex items-center gap-2">
        <i className="ti ti-sparkles shrink-0 text-base text-primary" aria-hidden="true"></i>
        <input ref={input} data-module-ai-footer-input type="text" autoComplete="off" aria-label={placeholder} placeholder={placeholder}
          className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
        <button type="submit" aria-label={t.send}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
          <i className="ti ti-send text-sm" aria-hidden="true"></i>
          <span className="hidden sm:inline">{t.send}</span>
        </button>
      </div>
    </form>
  );
}
