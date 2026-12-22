// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UNSAVED_CHECK_EVENT, dirtyFields, fillField, hasUnsavedChanges, installDirtyTracking, isDirty, markSaved, reloadWhenSafe, trackSave,
} from "./dirty-form";

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const fire = (node: Element, type: string) => {
  const event = new Event(type, { bubbles: true, composed: true });
  Object.defineProperty(event, "isTrusted", { value: true });
  node.dispatchEvent(event);
};
const type = (id: string, value: string) => { $(id).focus(); fire($(id), "focusin"); $(id).value = value; fire($(id), "input"); };

beforeEach(() => {
  markSaved(document);
  document.body.innerHTML = `
    <form id="a"><input id="host" value="one"><button id="save-a" type="button">Save</button></form>
    <form id="b"><input id="port" value="22"></form>
    <input id="user-search" value=""><table><tr><td><input id="pick" type="checkbox"></td></tr></table>
    <dialog id="d" open><input id="inside" value=""></dialog>`;
  installDirtyTracking(document);
});

describe("dirty forms", () => {
  it("follows what the user typed until it goes back to the original", () => {
    expect(hasUnsavedChanges()).toBe(false);
    type("host", "two");
    expect(dirtyFields()).toEqual([$("host")]);
    $("host").value = "one";
    fire($("host"), "input");
    expect(isDirty($("host"))).toBe(false);
  });

  it("ignores searches, filters and row selection", () => {
    type("user-search", "abc");
    $("pick").checked = true;
    fire($("pick"), "change");
    expect(hasUnsavedChanges()).toBe(false);
  });

  it("does not fill a field with unsaved changes and fills the rest", () => {
    type("host", "two");
    expect(fillField($("host"), "server")).toBe(false);
    expect(fillField($("port"), "2222")).toBe(true);
    expect([$("host").value, $("port").value]).toEqual(["two", "2222"]);
  });

  it("forgets the edit when code fills the field or its dialog closes", () => {
    type("host", "two");
    $("host").value = "three";
    expect(hasUnsavedChanges()).toBe(false);
    type("inside", "x");
    expect(hasUnsavedChanges()).toBe(true);
    $("d").removeAttribute("open");
    expect(hasUnsavedChanges()).toBe(false);
  });

  it("a successful save clears only its own form and only what it sent", async () => {
    type("host", "two");
    type("port", "23");
    $("save-a").click();
    await trackSave(async () => ({ ok: false }));
    expect(dirtyFields().length).toBe(2);
    await trackSave(async () => ({ ok: true }));
    expect(dirtyFields()).toEqual([$("port")]);
    type("host", "three");
    $("save-a").click();
    await trackSave(async () => { type("host", "four"); return { ok: true }; });
    expect(isDirty($("host"))).toBe(true);
  });

  it("asks editors that keep their own state", () => {
    const veto = (event: Event) => event.preventDefault();
    window.addEventListener(UNSAVED_CHECK_EVENT, veto);
    expect(hasUnsavedChanges()).toBe(true);
    window.removeEventListener(UNSAVED_CHECK_EVENT, veto);
    expect(hasUnsavedChanges()).toBe(false);
  });

  it("reloads at once without changes and offers it otherwise", () => {
    const reload = vi.fn();
    type("host", "two");
    reloadWhenSafe({}, reload);
    reloadWhenSafe({}, reload);
    expect(reload).not.toHaveBeenCalled();
    expect(document.querySelectorAll("#lxp-update-notice").length).toBe(1);
    document.querySelector<HTMLButtonElement>("#lxp-update-notice button")!.click();
    expect(reload).toHaveBeenCalledTimes(1);
    markSaved(document);
    reloadWhenSafe({}, reload);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
