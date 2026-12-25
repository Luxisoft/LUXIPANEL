import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createOutputBatcher } from "./output-batcher.js";
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
it("sends the echo of a key at once and joins the burst that follows", () => {
  const send = vi.fn(), output = createOutputBatcher(send);
  output.push("a"); expect(send.mock.calls).toEqual([["a"]]);
  output.push("b"); output.push("c"); expect(send).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(10); expect(send.mock.calls).toEqual([["a"], ["bc"]]);
  vi.advanceTimersByTime(20); output.push("d"); expect(send).toHaveBeenLastCalledWith("d");
});
it("loses nothing when it is flushed before closing, and leaves no timer", () => {
  const send = vi.fn(), output = createOutputBatcher(send);
  output.push("1"); output.push("2"); output.flush(); output.flush();
  expect(send.mock.calls.flat().join("")).toBe("12"); expect(vi.getTimerCount()).toBe(0);
});
it("does not hold large outputs", () => {
  const send = vi.fn(), output = createOutputBatcher(send);
  output.push("x"); output.push("y".repeat(70_000)); expect(send).toHaveBeenCalledTimes(2);
  output.push("z"); expect(send).toHaveBeenCalledTimes(2); vi.advanceTimersByTime(10); expect(send).toHaveBeenLastCalledWith("z");
});
