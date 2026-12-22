// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { PromptBarPicker } from "./reactbits/PromptBar";

/** Project/agent selector used outside the composer (left menu and mobile button row). */
export function ContextSelect({ picker, className }: { picker: PromptBarPicker; className?: string }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [position, setPosition] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const edit = useRef<HTMLButtonElement>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const selected = picker.options.find(option => option.key === picker.value);

  useEffect(() => setOpen(false), [picker.value]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(300, window.innerWidth - 16);
      const viewport = window.visualViewport;
      const above = rect.top - (viewport?.offsetTop ?? 0) - 16;
      const below = (viewport ? viewport.height + viewport.offsetTop : window.innerHeight) - rect.bottom - 16;
      const downward = below > above;
      setPosition({ width, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        maxHeight: Math.max(80, Math.min(480, downward ? below : above)),
        ...(downward ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 }) });
    };
    place();
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open]);
  useEffect(() => { if (open) rows.current[cursor]?.scrollIntoView({ block: "nearest" }); }, [open, cursor]);

  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  const select = (key: string) => { close(); picker.onChange(key); };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") { if (open) { event.preventDefault(); close(); } return; }
    if (event.key === "Tab") {
      if (open && !event.shiftKey && picker.action) { event.preventDefault(); edit.current?.focus(); }
      else setOpen(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      if (!picker.options.length) return;
      const current = open ? cursor : Math.max(0, picker.options.findIndex(option => option.key === picker.value));
      setCursor(event.key === "Home" ? 0 : event.key === "End" ? picker.options.length - 1 : !open ? current : (current + (event.key === "ArrowDown" ? 1 : picker.options.length - 1)) % picker.options.length);
      setOpen(true);
    } else if (open && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      if (picker.options[cursor]) select(picker.options[cursor].key);
    }
  };
  return <>
    <button ref={trigger} type="button" className={`lxp-context-select${className ? ` ${className}` : ""}`} data-picker={picker.key} role="combobox"
      aria-label={picker.label} title={picker.title ?? selected?.name ?? picker.label} aria-haspopup="listbox" aria-expanded={open}
      aria-controls={open ? id : undefined} aria-activedescendant={open && picker.options[cursor] ? `${id}-${cursor}` : undefined}
      onKeyDown={onKeyDown} onClick={() => { setCursor(Math.max(0, picker.options.findIndex(option => option.key === picker.value))); setOpen(value => !value); }}>
      {picker.icon}<span>{selected?.name ?? picker.label}</span><i className="ti ti-chevron-down" aria-hidden="true" />
    </button>
    {open && createPortal(<div ref={menu} className="lxp-context-select-menu" style={position} data-context-select-menu>
      <div id={id} role="listbox" aria-label={picker.label} className="lxp-context-select-options">
        {picker.options.map((option, index) => <button key={option.key} ref={node => { rows.current[index] = node; }} id={`${id}-${index}`} type="button" role="option" tabIndex={-1}
          aria-selected={option.key === picker.value} data-active={index === cursor ? "true" : undefined} onMouseEnter={() => setCursor(index)} onClick={() => select(option.key)}>
          <span>{option.name}</span>{option.key === picker.value && <i className="ti ti-check" aria-hidden="true" />}
        </button>)}
      </div>
      {picker.action && <button ref={edit} type="button" className="lxp-context-select-edit" onClick={() => { close(); picker.action?.onSelect(); }}
        onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } else if (event.key === "Tab") setOpen(false); }}>
        <i className="ti ti-pencil" aria-hidden="true" /><span>{picker.action.label}</span>
      </button>}
    </div>, document.body)}
  </>;
}
