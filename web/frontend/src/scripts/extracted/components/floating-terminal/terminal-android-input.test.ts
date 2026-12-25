import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { handleAndroidTyping, typedDifference } from "./terminal-android-input";
let host: HTMLElement, field: HTMLTextAreaElement, send: ReturnType<typeof vi.fn<(data: string) => void>>, xterm: ReturnType<typeof vi.fn<(event: Event) => void>>, stop: () => void;
beforeEach(() => {
  host = document.createElement("div");
  host.innerHTML = '<textarea class="xterm-helper-textarea"></textarea>';
  document.body.append(host);
  field = host.querySelector("textarea")!;
  send = vi.fn(); xterm = vi.fn();
  for (const name of ["keydown", "input", "compositionstart", "compositionupdate", "compositionend"]) field.addEventListener(name, xterm);
  stop = handleAndroidTyping(host, send);
});
afterEach(() => { stop(); document.body.innerHTML = ""; });
const fire = (name: string, props: object = {}) => field.dispatchEvent(Object.assign(new Event(name, { bubbles: true, cancelable: true }), props));
function write(value: string, inputType = "insertCompositionText") {
  fire("keydown", { keyCode: 229 }); fire("beforeinput", { inputType }); field.value = value; fire("input", { inputType });
}
it("sends each letter once while the keyboard composes the word", () => {
  fire("compositionstart");
  for (const text of ["l", "ls", "ls ", "ls -"]) write(text);
  fire("compositionend");
  expect(send.mock.calls.flat()).toEqual(["l", "s", " ", "-"]); expect(xterm).not.toHaveBeenCalled();
});
it("applies a suggestion as a correction, and Backspace as a deletion", () => {
  write("teh"); write("the "); write("the", "deleteContentBackward");
  expect(send.mock.calls.flat()).toEqual(["teh", "\x7f\x7fhe ", "\x7f"]);
});
it("leaves real keys to xterm and does not repeat what it already sent", () => {
  fire("keydown", { keyCode: 13 }); expect(xterm).toHaveBeenCalledOnce();
  fire("keydown", { keyCode: 65 }); fire("keypress"); fire("beforeinput"); field.value = "A"; fire("input", { inputType: "insertText" });
  field.value += "pasted"; fire("input", { inputType: "insertFromPaste" });
  expect(send).not.toHaveBeenCalled(); expect(field.value).toBe("");
});
it("stops listening when the terminal closes", () => { stop(); write("a"); expect(send).not.toHaveBeenCalled(); });
it("writes line breaks as Enter", () => expect(typedDifference("a", "a\nb")).toBe("\rb"));
