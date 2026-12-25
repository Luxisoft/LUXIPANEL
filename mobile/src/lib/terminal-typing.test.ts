import { expect, it } from "vitest";
import { TerminalTyping, TYPING_BASE as B } from "./terminal-typing";
/** What the terminal receives, with "<" for each Backspace. */
function type(typing: TerminalTyping, texts: string[]) {
  return texts.map(text => { const edit = typing.change(text); if (typing.shouldEmpty(edit)) typing.empty(); return "<".repeat(edit.deleted) + edit.added; });
}
it("sends each letter once although the keyboard repeats the whole text", () => {
  expect(type(new TerminalTyping(), [B + "l", B + "ls", B + "ls ", B + "ls -la"])).toEqual(["l", "s", " ", "-la"]);
});
it("turns an IME replacement into the smallest correction", () => {
  expect(type(new TerminalTyping(), [B + "teh", B + "the "])).toEqual(["teh", "<<he "]);
  expect(type(new TerminalTyping(), ["hola"])).toEqual(["hola"]);
});
it("deletes typed text and keeps deleting past it", () => {
  const typing = new TerminalTyping();
  expect(type(typing, [B + "a", B, B.slice(1), B.slice(2)])).toEqual(["a", "<", "<", "<"]);
  const edit = typing.change(B.slice(5)); expect(edit).toEqual({ deleted: 3, added: "" }); expect(typing.shouldEmpty(edit)).toBe(true);
});
it("starts over after Enter whether or not the field was emptied in time", () => {
  expect(type(new TerminalTyping(), [B + "ls", B + "ls\n", B + "p", B + "pw"])).toEqual(["ls", "\n", "p", "w"]);
  expect(type(new TerminalTyping(), [B + "ls", B + "ls\n", B + "ls\np", B + "ls\npw"])).toEqual(["ls", "\n", "p", "w"]);
  expect(type(new TerminalTyping(), [B + "l\n", B + "l"])).toEqual(["l\n", "l"]);
});
it("counts an emoji as one character", () => {
  expect(type(new TerminalTyping(), [B + "😀", B + "😁", B])).toEqual(["😀", "<😁", "<"]);
});
it("pastes several lines as they are", () => {
  expect(type(new TerminalTyping(), [B + "a\nb\n"])).toEqual(["a\nb\n"]);
});
