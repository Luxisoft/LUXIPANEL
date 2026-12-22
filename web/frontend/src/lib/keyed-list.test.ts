// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { appendMarkup, hasPatchedEntries, patchMarkup, showListError } from "./keyed-list";

const row = (id: number, text: string, extra = "") => `<li data-key="${id}"><button>${text}</button>${extra}</li>`;
let list: HTMLElement;
const nodes = () => Array.from(list.children);

beforeEach(() => {
  document.body.innerHTML = "<ul></ul>";
  list = document.querySelector("ul")!;
});

describe("patchMarkup", () => {
  it("adds, edits, moves and removes only what changed", () => {
    patchMarkup(list, row(1, "a") + row(2, "b") + row(3, "c"));
    const [a, b, c] = nodes();
    const created = patchMarkup(list, row(3, "c") + row(4, "d") + row(1, "a2"));
    expect(nodes().map((n) => n.textContent)).toEqual(["c", "d", "a2"]);
    expect(nodes()[0]).toBe(c);
    expect(nodes()[2]).not.toBe(a);
    expect(b.isConnected).toBe(false);
    expect(created).toEqual([nodes()[1], nodes()[2]]);
  });

  it("creates nothing when the data is the same", () => {
    patchMarkup(list, row(1, "a") + row(2, "b"));
    const before = nodes();
    expect(patchMarkup(list, row(1, "a") + row(2, "b"))).toEqual([]);
    expect(nodes()).toEqual(before);
  });

  it("replaces foreign content such as a skeleton or an error", () => {
    list.innerHTML = "loading<li>skeleton</li>";
    patchMarkup(list, row(1, "a"));
    expect(list.textContent).toBe("a");
    expect(hasPatchedEntries(list)).toBe(true);
    patchMarkup(list, "nothing here");
    expect(list.textContent).toBe("nothing here");
    expect(hasPatchedEntries(list)).toBe(false);
  });

  it("keeps the focus on the same control of a changed row and on moved rows", () => {
    patchMarkup(list, row(1, "a") + row(2, "b"));
    list.querySelectorAll("button")[0]!.focus();
    patchMarkup(list, row(1, "a2") + row(2, "b"));
    expect(document.activeElement?.textContent).toBe("a2");
    patchMarkup(list, row(2, "b") + row(1, "a2"));
    expect(document.activeElement?.textContent).toBe("a2");
  });

  it("does not overwrite a row that is being edited, and does once saved", () => {
    const field = (value: string) => `<input value="${value}">`;
    patchMarkup(list, row(1, "a", field("30")) + row(2, "b", field("30")));
    const input = list.querySelector("input")!;
    input.value = "90";
    patchMarkup(list, row(1, "a2", field("30")) + row(2, "b2", field("30")));
    expect(list.querySelector("input")).toBe(input);
    expect(input.value).toBe("90");
    expect(nodes()[1]!.textContent).toBe("b2");
    patchMarkup(list, row(1, "a3", field("90")) + row(2, "b2", field("30")));
    expect(nodes()[0]!.textContent).toBe("a3");
  });

  it("follows the rendered state of checkboxes and disabled buttons", () => {
    patchMarkup(list, row(1, "a", "<input type=checkbox>"));
    list.querySelector("input")!.checked = true;
    list.querySelector("button")!.disabled = true;
    patchMarkup(list, row(1, "a", "<input type=checkbox>"));
    expect(list.querySelector("input")!.checked).toBe(false);
    expect(list.querySelector("button")!.disabled).toBe(false);
  });

  it("patches inside a wrapper and rebuilds it when its shell changes", () => {
    const wrap = (cls: string, body: string) => `<div data-key="w" data-patch-children class="${cls}">${body}</div><p>pager</p>`;
    patchMarkup(list, wrap("grid", row(1, "a") + row(2, "b")));
    const [shell, pager] = nodes();
    const b = shell!.children[1];
    patchMarkup(list, wrap("grid", row(2, "b") + row(3, "c")));
    expect(nodes()).toEqual([shell, pager]);
    expect(shell!.children[0]).toBe(b);
    patchMarkup(list, wrap("list", row(2, "b")));
    expect(nodes()[0]!.className).toBe("list");
    expect(nodes()[0]!.textContent).toBe("b");
  });

  it("reuses entries appended by infinite scroll", () => {
    patchMarkup(list, row(1, "a"));
    const [added] = appendMarkup(list, row(2, "b"));
    patchMarkup(list, row(1, "a2") + row(2, "b"));
    expect(nodes()[1]).toBe(added);
  });

  it("reports a failed refresh without touching the entries", () => {
    expect(showListError(list, "boom")).toBe(false);
    patchMarkup(list, row(1, "a"));
    const before = nodes();
    expect(showListError(list, "boom")).toBe(true);
    showListError(list, "boom again");
    expect(document.querySelectorAll("[data-list-error]").length).toBe(1);
    expect(nodes()).toEqual(before);
    patchMarkup(list, row(1, "a"));
    expect(document.querySelector("[data-list-error]")).toBeNull();
  });

  it("keeps unsaved checkboxes of an editable entry", () => {
    const entry = (name: string, on: boolean) => `<li data-key="${name}" data-keep-edits>${name}<input type=checkbox ${on ? "checked" : ""}></li>`;
    patchMarkup(list, entry("a", false) + entry("b", false));
    const [a, b] = Array.from(list.querySelectorAll("input"));
    a!.checked = true;
    b!.checked = true;
    // "a" was saved, "b" was not.
    patchMarkup(list, entry("a", true) + entry("b", false));
    expect(Array.from(list.querySelectorAll("input"), (box) => box.checked)).toEqual([true, true]);
    expect(list.querySelectorAll("input")[1]).toBe(b);
  });
});

it("keeps a Save button enabled while its entry has typed text", () => {
  const list = document.createElement("div"); document.body.append(list);
  const html = '<div data-key="a"><input value="30"><button disabled>Guardar</button></div>';
  patchMarkup(list, html);
  const input = list.querySelector("input")!, save = list.querySelector("button")!;
  input.value = "60"; save.disabled = false;
  patchMarkup(list, html);
  expect([input.value, save.disabled]).toEqual(["60", false]);
  input.value = "30";
  patchMarkup(list, html);
  expect(save.disabled).toBe(true);
  list.remove();
});
