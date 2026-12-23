// @vitest-environment happy-dom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useHistoryAutoload } from "./use-history-autoload";

type State = { hasMore: boolean; loading: boolean; failed: boolean };
const idle: State = { hasMore: true, loading: false, failed: false };
let root: ReturnType<typeof createRoot>;
const size = { view: 400, content: 1000 };

async function mount(load: () => void, initial: State = idle, inert = false) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  function Menu(state: State) {
    const aside = useRef<HTMLElement>(null);
    const onScroll = useHistoryAutoload(aside, { ...state, load });
    return createElement("aside", { ref: aside, inert, onScrollCapture: (event: { target: EventTarget }) => onScroll(event.target) },
      createElement("div", { "data-project-history-scroll": "", ref: (el: HTMLElement | null) => {
        if (!el) return;
        Object.defineProperty(el, "clientHeight", { configurable: true, get: () => size.view });
        Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => size.content });
      } }));
  }
  root = createRoot(document.body.appendChild(document.createElement("div")));
  const render = (state: State) => act(async () => root.render(createElement(Menu, state)));
  await render(initial);
  const scroll = (top: number) => act(async () => {
    const list = document.querySelector<HTMLElement>("[data-project-history-scroll]")!;
    list.scrollTop = top; list.dispatchEvent(new Event("scroll"));
  });
  return { render, scroll };
}
afterEach(async () => { await act(async () => root.unmount()); document.body.replaceChildren(); vi.unstubAllGlobals(); Object.assign(size, { view: 400, content: 1000 }); });

it("loads only near the end of the list, in both directions", async () => {
  const load = vi.fn(), { scroll } = await mount(load);
  await scroll(300);
  expect(load).not.toHaveBeenCalled();
  await scroll(570);
  expect(load).toHaveBeenCalledTimes(1);
  await scroll(-570);
  expect(load).toHaveBeenCalledTimes(2);
});

it("keeps loading while the rows do not fill the list, then stops", async () => {
  size.content = 400;
  const load = vi.fn(), { render } = await mount(load);
  expect(load).toHaveBeenCalledTimes(1);
  await render({ ...idle, loading: true });
  expect(load).toHaveBeenCalledTimes(1);
  await render(idle);
  expect(load).toHaveBeenCalledTimes(2);
  size.content = 900;
  await render(idle);
  expect(load).toHaveBeenCalledTimes(2);
});

it.each([["no more pages", { ...idle, hasMore: false }], ["an error", { ...idle, failed: true }]])("does not load with %s", async (_, state) => {
  size.content = 400;
  const load = vi.fn(); await mount(load, state);
  expect(load).not.toHaveBeenCalled();
});

it("does not load while the menu is closed", async () => {
  size.content = 400;
  const load = vi.fn(); await mount(load, idle, true);
  expect(load).not.toHaveBeenCalled();
});
