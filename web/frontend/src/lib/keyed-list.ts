/**
 * Subtle refresh for hand-written lists.
 *
 * `patchMarkup(container, html)` leaves the container showing `html`, but only
 * inserts, replaces, moves or removes the entries that changed. Untouched
 * entries keep their DOM node, and with it focus, scroll, listeners, open
 * menus and half-typed fields. Use it instead of `container.innerHTML = …`
 * for anything that can be reloaded while the user is working.
 *
 * - `data-key` identifies an entry between renders. Entries without it are
 *   matched by their markup, so equal ones are still reused.
 * - `data-patch-children` on a wrapper keeps the wrapper and patches inside it.
 * - An entry that changed while one of its fields is being edited is left as it
 *   is until a later refresh: a refresh never overwrites the user's typing.
 *
 * - `data-keep-edits` on an entry says its checkboxes are form fields awaiting a
 *   Save button, not selection boxes that mirror the rendered state.
 *
 * Returns the elements that were created, so callers that bind listeners per
 * node do it once per node.
 */
const sources = new WeakMap<Element, string>();

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const FIELDS = "input, textarea, select";
const TOGGLES = 'input[type="checkbox"], input[type="radio"]';

const withoutTicks = (markup: string) => markup.replace(/ checked=""/g, "");
const isToggle = (field: Element) => field.matches(TOGGLES);

function initialValue(field: Field): string {
  if (!field.matches("select")) return (field as HTMLInputElement).defaultValue;
  const options = Array.from((field as HTMLSelectElement).options);
  return (options.find((option) => option.defaultSelected) ?? options[0])?.value ?? "";
}

/** True while replacing `current` by `next` would discard something typed. */
function isBeingEdited(current: Element, next: Element, active: Element | null): boolean {
  const incoming = Array.from(next.querySelectorAll<Field>(FIELDS));
  const toggles = current.hasAttribute("data-keep-edits");
  return Array.from(current.querySelectorAll<Field>(FIELDS)).some((field, index) => {
    if (toggles && isToggle(field)) {
      const { checked, defaultChecked } = field as HTMLInputElement;
      return checked !== defaultChecked && checked !== (incoming[index] as HTMLInputElement | undefined)?.defaultChecked;
    }
    if (isToggle(field) || field.matches('input[type="button"], input[type="submit"], input[type="hidden"]')) return false;
    if (field.value === initialValue(field)) return field === active;
    // The new markup already carries what the user typed: it was saved.
    const counterpart = incoming[index];
    return !counterpart || initialValue(counterpart) !== field.value;
  }) || !!(active && current.contains(active) && (active as HTMLElement).isContentEditable);
}

/** Render output is the truth for what code toggles at runtime, not typing. */
function syncState(current: Element, next: Element, editing: boolean) {
  const pairs = (selector: string) => {
    const incoming = next.querySelectorAll(selector);
    return Array.from(current.querySelectorAll(selector), (node, index) => [node, incoming[index]] as const);
  };
  if (!current.hasAttribute("data-keep-edits")) for (const [node, wanted] of pairs(TOGGLES)) {
    if (wanted) (node as HTMLInputElement).checked = (wanted as HTMLInputElement).defaultChecked;
  }
  // Typing may have enabled the Save button of this entry.
  if (!editing) for (const [node, wanted] of pairs("button, input, select, textarea")) {
    if (wanted) (node as HTMLButtonElement).disabled = (wanted as HTMLButtonElement).disabled;
  }
}

function pathTo(root: Element, node: Element): number[] {
  const path: number[] = [];
  for (let at: Element = node; at !== root && at.parentElement; at = at.parentElement) {
    path.unshift(Array.prototype.indexOf.call(at.parentElement.children, at));
  }
  return path;
}

function replaceEntry(current: Element, next: Element, active: Element | null): Element | null {
  const details = current.querySelectorAll("details");
  next.querySelectorAll("details").forEach((node, index) => { if (details[index]) node.open = details[index]!.open; });
  let focus: Element | undefined;
  if (active && current.contains(active)) {
    focus = pathTo(current, active).reduce<Element | undefined>((node, index) => node?.children[index], next);
    if (focus?.tagName !== active.tagName) focus = undefined;
  }
  current.replaceWith(next);
  return focus ?? null;
}

function patchChildren(container: Element, incoming: Element[], created: Element[], active: Element | null): Element | null {
  let focus: Element | null = null;
  for (const node of Array.from(container.childNodes)) {
    if (node.nodeType !== 1 || !sources.has(node as Element)) node.remove();
  }
  const seen = new Map<string, number>();
  const keyOf = (node: Element, source: string) => {
    const base = node.getAttribute("data-key") !== null ? `key:${node.getAttribute("data-key")}` : `html:${source}`;
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    return `${base}#${repeat}`;
  };
  const existing = new Map<string, Element>();
  for (const node of Array.from(container.children)) existing.set(keyOf(node, sources.get(node)!), node);
  seen.clear();

  const wanted = incoming.map((next) => {
    // Shell of a patched wrapper, or the whole entry.
    const nested = next.hasAttribute("data-patch-children");
    // A ticked selection box is state, brought up to date by syncState().
    const markup = nested ? (next.cloneNode(false) as Element).outerHTML : next.outerHTML;
    const source = next.hasAttribute("data-keep-edits") ? markup : withoutTicks(markup);
    const key = keyOf(next, source);
    const current = existing.get(key);
    existing.delete(key);
    return { next, nested, source, current };
  });
  for (const node of existing.values()) node.remove();

  let cursor = container.firstElementChild;
  for (const { next, nested, source, current } of wanted) {
    let node = next;
    if (current && sources.get(current) === source) {
      node = current;
      if (nested) focus = patchChildren(current, Array.from(next.children), created, active) ?? focus;
      else syncState(current, next, isBeingEdited(current, next, active));
    } else if (current && !nested && isBeingEdited(current, next, active)) {
      node = current;
    } else {
      if (nested) {
        const children = Array.from(next.children);
        next.replaceChildren();
        patchChildren(next, children, created, null);
      }
      if (current) {
        if (cursor === current) cursor = next;
        focus = replaceEntry(current, next, active) ?? focus;
      }
      sources.set(next, source);
      created.push(next);
    }
    if (node === cursor) cursor = node.nextElementSibling;
    else container.insertBefore(node, cursor);
  }
  return focus;
}

export function patchMarkup(container: Element, html: string): Element[] {
  clearListError(container);
  const template = container.ownerDocument.createElement("template");
  template.innerHTML = html;
  const root = container.getRootNode() as Document | ShadowRoot;
  const active = root.activeElement && container.contains(root.activeElement) ? root.activeElement : null;
  // A bare message is not a list of entries: wrap it so it can be replaced.
  for (const node of Array.from(template.content.childNodes)) {
    if (node.nodeType === 3 && node.textContent?.trim()) {
      const span = container.ownerDocument.createElement("span");
      node.replaceWith(span);
      span.append(node);
    }
  }
  const created: Element[] = [];
  const replacement = patchChildren(container, Array.from(template.content.children), created, active);
  const target = replacement ?? (active && container.contains(active) ? active : null);
  if (target && root.activeElement !== target) (target as HTMLElement).focus({ preventScroll: true });
  return created;
}

/** Add entries at the end (next page of a list) so later patches reuse them. */
export function appendMarkup(container: Element, html: string): Element[] {
  const template = container.ownerDocument.createElement("template");
  template.innerHTML = html;
  const added = Array.from(template.content.children);
  for (const node of added) sources.set(node, node.hasAttribute("data-keep-edits") ? node.outerHTML : withoutTicks(node.outerHTML));
  container.append(...added);
  return added;
}

/** True once a list shows entries, i.e. a failed refresh must not replace it. */
export function hasPatchedEntries(container: Element | null | undefined): boolean {
  return !!container?.querySelector("[data-key]");
}

const noticeHost = (container: Element) => container.closest("table") ?? container;

function clearListError(container: Element) {
  const notice = noticeHost(container).previousElementSibling;
  if (notice?.hasAttribute("data-list-error")) notice.remove();
}

/**
 * Report a failed refresh above a list that already shows entries, leaving them
 * in place; the next successful render removes it. Returns false when there is
 * nothing to preserve, so the caller can paint its own error state.
 */
export function showListError(container: Element | null | undefined, message: string): boolean {
  if (!container || !hasPatchedEntries(container)) return false;
  clearListError(container);
  const notice = container.ownerDocument.createElement("p");
  notice.setAttribute("data-list-error", "");
  notice.setAttribute("role", "status");
  notice.className = "col-span-full px-5 py-2 text-xs text-destructive";
  notice.textContent = message;
  noticeHost(container).before(notice);
  return true;
}
