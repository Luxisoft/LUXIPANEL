import { expect, it, vi } from "vitest";
import { createThemeTransition, revealGeometry } from "./theme-transition";
const deferred = <T>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(r => { resolve = r; }); return { promise, resolve }; };
function setup() {
  const effects = { cover: vi.fn(async () => {}), settle: vi.fn(async () => {}), reveal: vi.fn(async () => {}), hide: vi.fn() };
  return { effects, transition: createThemeTransition(effects), apply: vi.fn() };
}
it("covers every corner when the control is near an edge", () => {
  const g = revealGeometry(390, 844, { x: 328, y: 44 });
  for (const [x, y] of [[0, 0], [390, 0], [0, 844], [390, 844]]) expect(Math.hypot(x-g.x, y-g.y)).toBeLessThanOrEqual(g.radius);
  expect(revealGeometry(320, 640, {x:NaN,y:Infinity})).toEqual(revealGeometry(320,640));
});
it("changes the theme once, below a cover that is already on screen", async () => {
  const s = setup(), order: string[] = [];
  s.effects.cover.mockImplementation(async () => { order.push("cover"); });
  s.apply.mockImplementation(() => order.push("apply"));
  s.effects.settle.mockImplementation(async () => { order.push("settle"); });
  s.effects.reveal.mockImplementation(async () => { order.push("reveal"); });
  await s.transition.run(s.apply, "dark", { x: 1, y: 2 });
  expect(order).toEqual(["cover", "apply", "settle", "reveal"]);
  expect(s.effects.cover).toHaveBeenCalledWith("dark", { x: 1, y: 2 }); expect(s.effects.hide).toHaveBeenCalledOnce();
});
it("ignores a second tap while covering but accepts it during the fade", async () => {
  const cover = deferred<void>(), fade = deferred<void>(), s = setup(), second = vi.fn();
  s.effects.cover.mockImplementationOnce(() => cover.promise); s.effects.reveal.mockImplementationOnce(() => fade.promise);
  const first = s.transition.run(s.apply, "dark"); await s.transition.run(second, "light");
  expect(second).not.toHaveBeenCalled();
  cover.resolve(); await vi.waitFor(() => expect(s.effects.reveal).toHaveBeenCalledOnce());
  await s.transition.run(second, "light"); expect(second).toHaveBeenCalledOnce();
  // The replaced fade must not hide anything of the newer change.
  fade.resolve(); await first; expect(s.effects.hide).toHaveBeenCalledOnce(); expect(s.apply).toHaveBeenCalledOnce();
});
it("does not commit after navigating or changing profile", async () => {
  const cover = deferred<void>(), s = setup(); s.effects.cover.mockImplementation(() => cover.promise);
  const request = s.transition.run(s.apply, "dark"); s.transition.cancel(); cover.resolve(); await request;
  expect(s.apply).not.toHaveBeenCalled(); expect(s.effects.reveal).not.toHaveBeenCalled();
});
it("changes the theme even if the animation fails, and never twice", async () => {
  const s = setup(); s.effects.cover.mockRejectedValueOnce(new Error("surface gone"));
  await s.transition.run(s.apply, "dark"); expect(s.apply).toHaveBeenCalledOnce();
  s.effects.reveal.mockRejectedValueOnce(new Error("surface gone"));
  await s.transition.run(s.apply, "light"); expect(s.apply).toHaveBeenCalledTimes(2);
});
