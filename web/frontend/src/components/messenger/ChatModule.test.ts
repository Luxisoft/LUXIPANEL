// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ModuleVisibilityContext } from "@/components/workspace/module-visibility";
import { mergeChatMessages } from "./i18n";

const h = vi.hoisted(() => ({ api: {
  listConversations: vi.fn(), directory: vi.fn(), listMessages: vi.fn(async () => []), markRead: vi.fn(async () => undefined),
  createDm: vi.fn(), openLinuxGroup: vi.fn(), create: vi.fn(),
} }));
vi.mock("./messenger-api", async (original) => ({ ...await original<typeof import("./messenger-api")>(), messengerApi: h.api }));
vi.mock("./chat-prefs", async (original) => {
  const actual = await original<typeof import("./chat-prefs")>();
  return { ...actual, chatPrefs: { ...actual.chatPrefs, syncFromServer: vi.fn(async () => undefined) } };
});
vi.mock("./call/ChatCallHost", () => ({ ChatCallHost: () => null, callsSupported: () => ({ ok: true }) }));
vi.mock("@/lib/chat-event-stream", () => ({ acquireChatStream: () => Object.assign(new EventTarget(), { close: vi.fn() }) }));
import ChatModule from "./ChatModule";

const conv = (id: string, kind: string, displayTitle: string, extra = {}) => ({ id, kind, displayTitle, members: [], unread: false, ...extra });
const person = (username: string, displayName: string) => ({ username, displayName, online: false });
const people = [person("admin", "Yo"), person("ana", "Ana López"), person("marta", "Marta Ruiz")];
let root: Root, slot: HTMLElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  h.api.listConversations.mockResolvedValue([conv("d1", "dm", "Ana López", { otherUser: "ana", unread: true }), conv("g1", "group", "Soporte")]);
  h.api.directory.mockResolvedValue({ users: people, groups: [{ name: "www-data", members: people }] });
  h.api.createDm.mockResolvedValue(conv("d2", "dm", "Marta Ruiz", { otherUser: "marta" }));
  h.api.openLinuxGroup.mockResolvedValue(conv("g1", "linux-group", "www-data"));
  slot = document.createElement("div"); slot.dataset.moduleTitleActions = "";
  const host = document.createElement("div"); document.body.append(slot, host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); vi.clearAllMocks(); });

const render = (props = {}, visible = true) => act(async () => root.render(createElement(ModuleVisibilityContext.Provider, { value: visible },
  createElement(ChatModule, { me: "admin", messages: mergeChatMessages(undefined), ...props }))));
const list = () => document.querySelector<HTMLElement>("[data-messenger-list]")!;
const tab = (id: string) => document.querySelector<HTMLElement>(`[role=tab][data-tab=${id}]`)!;
const press = (node: HTMLElement) => act(async () => node.click());
const pressText = (text: string) => press([...list().querySelectorAll("button")].find((node) => node.textContent?.includes(text))!);
const threadOpen = () => document.querySelector("[data-messenger]")!.hasAttribute("data-thread-open");

it("separates people from groups and counts what is unread in each", async () => {
  await render();
  expect(tab("people").getAttribute("aria-selected")).toBe("true");
  expect(tab("people").getAttribute("aria-label")).toBe("Personas (1)");
  expect(tab("groups").getAttribute("aria-label")).toBe("Grupos");
  expect(list().textContent).toMatch(/Ana López.*Marta Ruiz/);
  expect(list().textContent).not.toMatch(/Soporte|www-data|Yo/);
  expect(list().textContent!.match(/Ana López/g)).toHaveLength(1);
  await press(tab("groups"));
  expect(list().textContent).toMatch(/Soporte.*www-data/);
  expect(list().querySelector("[data-search-target=chat-people]")).toBeNull();
});

it("opens a person, a group and a member, and returns to the same view", async () => {
  await render();
  await pressText("Marta Ruiz");
  expect(h.api.createDm).toHaveBeenCalledWith("marta");
  expect(h.api.listMessages).toHaveBeenLastCalledWith("d2", { limit: 100 });
  expect(threadOpen()).toBe(true);
  await press(tab("groups"));
  await press(list().querySelector<HTMLElement>("[aria-label='Abrir chat del grupo']")!);
  expect(h.api.openLinuxGroup).toHaveBeenCalledWith("www-data");
  const group = list().querySelector<HTMLElement>("[aria-expanded]")!;
  if (group.getAttribute("aria-expanded") === "false") await press(group);
  await press([...list().querySelectorAll<HTMLElement>("[data-search-target=chat-groups] button")].find((node) => node.textContent?.includes("Ana López"))!);
  expect(h.api.listMessages).toHaveBeenLastCalledWith("d1", { limit: 100 });
  await press(document.querySelector<HTMLElement>("[aria-label='Últimas conversaciones']")!);
  expect(threadOpen()).toBe(false);
  expect(tab("groups").getAttribute("aria-selected")).toBe("true");
});

it("opens the view of a linked conversation", async () => {
  await render({ initialConvId: "g1" });
  expect(tab("groups").getAttribute("aria-selected")).toBe("true");
  expect(threadOpen()).toBe(true);
});

it("puts its buttons in the title bar only while it is on screen", async () => {
  await render({}, false);
  expect(slot.childElementCount).toBe(0);
  await render({}, true);
  expect([...slot.children].map((node) => node.getAttribute("data-search-target"))).toEqual(["chat-settings", "chat-new"]);
  await press(slot.children[1] as HTMLElement);
  expect(document.body.textContent).toContain("Crear grupo");
  await render({}, false);
  expect(slot.childElementCount).toBe(0);
});

it("explains an empty view and a search without matches", async () => {
  await render();
  const search = document.querySelector<HTMLInputElement>("input[type=search]")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "zzz");
    search.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(list().textContent).toBe("Sin resultados.");
  h.api.listConversations.mockResolvedValue([]); h.api.directory.mockResolvedValue({ users: [people[0]], groups: [] });
  await act(async () => root.unmount()); root = createRoot(document.body.appendChild(document.createElement("div")));
  await render();
  expect(list().textContent).toBe("No tienes conversaciones todavía.");
  await press(tab("groups"));
  expect(list().textContent).toBe("No perteneces a grupos con otros miembros.");
});
