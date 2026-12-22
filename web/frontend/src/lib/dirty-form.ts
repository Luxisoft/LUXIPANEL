/**
 * Unsaved work, seen from outside the form that holds it.
 *
 * A refresh must not refill a field the user changed, and a reload or a server
 * switch must not throw the change away silently. Fields are followed from the
 * user's own events, so forms need no wiring: a field is dirty while it still
 * holds what the user left in it and that differs from what it had before.
 * Code that fills the field again, closing its dialog, or a successful save
 * from the same form clears it.
 *
 * Editors that keep their own state (files, notes) take part by listening to
 * `UNSAVED_CHECK_EVENT` and calling `preventDefault()`.
 */
export const UNSAVED_CHECK_EVENT = "lxp:unsaved:check";
export const TARGET_SWITCH_GUARDS_EVENT = "lxp:target-switch:guards";

type Field = HTMLElement;
interface Edit { before: string; edited?: string; at: number }
interface Store { edits: Map<Field, Edit>; trigger: Element | null; installed: WeakSet<Document>; clock: number }

// Bundled into both the page scripts and the React islands: share one store.
const store: Store = ((globalThis as unknown as { __lxpDirtyForms?: Store }).__lxpDirtyForms ??= {
  edits: new Map(), trigger: null, installed: new WeakSet(), clock: 0,
});

const FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const SCOPE = "[data-dirty-scope], form, dialog, [role=dialog], [data-internal-module], section, main";
const NOT_CONTENT = [
  "[data-dirty-ignore]", "#obs-editor", ".xterm", ".monaco-editor", '[role="searchbox"]', '[role="search"]',
  'input[type="search"]', 'input[type="hidden"]', 'input[type="button"]', 'input[type="submit"]',
  // Selection boxes of tables and lists.
  'td input[type="checkbox"]', 'th input[type="checkbox"]', '[role="listitem"] input[type="checkbox"]', '[role="option"] input',
].join(",");
const FILTER_NAME = /search|filter|buscar|filtro|(^|[-_])sort([-_]|$)|select-all|language-select|server-switcher|page-size/i;

const isToggle = (field: Field) => field.matches('input[type="checkbox"], input[type="radio"]');

function read(field: Field): string {
  if (isToggle(field)) return String((field as HTMLInputElement).checked);
  return "value" in field ? String((field as HTMLInputElement).value) : field.textContent ?? "";
}

function contentField(target: EventTarget | null): Field | null {
  const field = target instanceof Element ? target.closest<Field>(FIELD) : null;
  if (!field || field.closest(NOT_CONTENT)) return null;
  const names = [field.id, field.getAttribute("name"), field.className, ...Object.keys(field.dataset)];
  return names.some((name) => typeof name === "string" && FILTER_NAME.test(name)) ? null : field;
}

function remember(field: Field) {
  const edit = store.edits.get(field);
  // Keep the original value while the user's change is still there.
  if (edit && edit.edited !== undefined && edit.edited === read(field)) return;
  store.edits.set(field, { before: read(field), at: 0 });
}

/** The user changed this field. Exported for widgets without native events. */
export function markEdited(field: Field) {
  const value = read(field);
  const edit = store.edits.get(field);
  const before = edit?.before ?? (isToggle(field) ? String(value !== "true") : "");
  store.edits.set(field, { before, edited: value, at: ++store.clock });
}

export function isDirty(field: Element | null | undefined): boolean {
  const edit = field ? store.edits.get(field as Field) : undefined;
  if (!field || !edit || edit.edited === undefined) return false;
  if (!field.isConnected) { store.edits.delete(field as Field); return false; }
  if (field.closest("dialog:not([open])")) return false;
  return edit.edited !== edit.before && read(field as Field) === edit.edited;
}

/** Fields under `root` with changes that were not saved. */
export function dirtyFields(root: Document | Element = document): Element[] {
  return [...store.edits.keys()].filter((field) => (root === field.ownerDocument || root.contains(field)) && isDirty(field));
}

export function hasUnsavedChanges(): boolean {
  if (dirtyFields().length) return true;
  return !window.dispatchEvent(new CustomEvent(UNSAVED_CHECK_EVENT, { cancelable: true }));
}

/** Saved or discarded: what the fields hold now is the starting point. */
export function markSaved(root: Document | Element, until = store.clock) {
  for (const [field, edit] of store.edits) {
    if ((root === field.ownerDocument || root.contains(field)) && edit.at <= until) store.edits.delete(field);
  }
}

/** Fill a field from loaded data unless the user is changing it. */
export function fillField(field: Element | null | undefined, value: string | boolean): boolean {
  if (!field || isDirty(field)) return false;
  const root = field.getRootNode() as Document;
  const typing = root.activeElement === field && !isToggle(field as Field);
  if (typing && store.edits.get(field as Field)?.edited !== undefined) return false;
  if (typeof value === "boolean") (field as HTMLInputElement).checked = value;
  else if ((field as HTMLInputElement).value !== value) (field as HTMLInputElement).value = value;
  store.edits.delete(field as Field);
  if (root.activeElement === field) remember(field as Field);
  return true;
}

/**
 * Wrap a mutation: when it succeeds, the form that started it is no longer
 * dirty, except for what was typed while the request was travelling.
 */
export async function trackSave<T extends { ok: boolean }>(run: () => Promise<T>): Promise<T> {
  let scope = store.trigger?.closest(SCOPE) ?? null;
  // The save button may live in a toolbar beside the section with the fields.
  while (scope && !dirtyFields(scope).length) scope = scope.parentElement?.closest(SCOPE) ?? null;
  const until = store.clock;
  const result = await run();
  if (result.ok && scope) markSaved(scope, until);
  return result;
}

export function installDirtyTracking(doc: Document = document) {
  if (store.installed.has(doc)) return;
  store.installed.add(doc);
  (globalThis as unknown as { __lxpTrackSave?: typeof trackSave }).__lxpTrackSave = trackSave;
  const origin = (event: Event) => event.composedPath()[0] ?? event.target;
  doc.addEventListener("focusin", (event) => { const field = contentField(origin(event)); if (field) remember(field); }, true);
  for (const type of ["input", "change"]) {
    doc.addEventListener(type, (event) => {
      if (!event.isTrusted) return;
      const field = contentField(origin(event));
      if (!field) return;
      markEdited(field);
      if (type === "change") store.trigger = field;
    }, true);
  }
  doc.addEventListener("click", (event) => {
    const button = (origin(event) as Element | null)?.closest?.("button, [role=button], input[type=submit]");
    if (button) store.trigger = button;
  }, true);
  doc.addEventListener("submit", (event) => { store.trigger = event.target as Element; }, true);
  doc.addEventListener("reset", (event) => { markSaved(event.target as Element); }, true);
}

/**
 * Reload for a new panel version. With unsaved changes the page stays and a
 * notice offers the reload, which happens when the user asks for it.
 */
export function reloadWhenSafe(texts?: Partial<{ message: string; action: string }>, reload = () => window.location.reload()) {
  if (!hasUnsavedChanges()) { reload(); return; }
  if (document.getElementById("lxp-update-notice")) return;
  let labels: Partial<{ newVersion: string; newVersionReload: string }> = {};
  try { labels = JSON.parse(document.getElementById("server-switcher-i18n")?.textContent || "{}"); } catch { /* use the defaults */ }
  const notice = document.createElement("div");
  notice.id = "lxp-update-notice";
  notice.setAttribute("role", "status");
  notice.className = "fixed bottom-4 left-1/2 z-[2147483000] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground shadow-xl";
  // An open <dialog> is in the top layer; so must be the notice.
  notice.setAttribute("popover", "manual");
  notice.style.inset = "auto auto 1rem 50%";
  notice.style.margin = "0";
  const message = document.createElement("span");
  message.textContent = texts?.message ?? labels.newVersion ?? "Hay una versión nueva del panel. Guarda tus cambios antes de actualizar.";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90";
  button.textContent = texts?.action ?? labels.newVersionReload ?? "Actualizar";
  button.addEventListener("click", () => reload());
  notice.append(message, button);
  document.body.append(notice);
  notice.showPopover?.();
}
