// @vitest-environment happy-dom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import RichText from "./RichText";
import { readDrawerSection } from "./use-drawer-section";

it("reads the selected section, also when it only declares aria-current", () => {
  const nav = document.createElement("nav");
  nav.innerHTML = '<button aria-selected="false" class="text-primary"><i class="ti ti-a"></i><span>Uno</span></button><button aria-current="page"><i class="ti ti-b"></i><span>Dos</span></button>';
  expect(readDrawerSection(nav)).toEqual({ title: "Dos", icon: "ti-b" });
  nav.replaceChildren();
  expect(readDrawerSection(nav)).toBeNull();
});

it("paints only strong and code marks and escapes the rest", () => {
  const html = renderToStaticMarkup(createElement(RichText, { text: "Usa <strong>git</strong> y <code>.env</code> <img src=x onerror=1>" }));
  expect(html).toContain("<strong>git</strong>");
  expect(html).toContain("<code>.env</code>");
  expect(html).not.toContain("<img");
});
