// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AssistantPanel from "./AssistantPanel";
import { chatUiState } from "./chat-ui-state";
import type { AssistantAgent, AssistantConfigState } from "./assistant-api";
import type { ChatPaneProps } from "./chat-pane/vm-types";

const m = vi.hoisted(() => ({ setProvider: vi.fn(), listAgents: vi.fn(), scope: "server-a", session: "session-a", setOptions: vi.fn() }));
vi.mock("@/i18n/client", () => ({ getClientMessages: async () => ({ assistant: {}, components: {} }) }));
vi.mock("@/lib/api-client", async original => ({...await original<Record<string, unknown>>(), resolveTargetScope: () => m.scope, scopeHeaders: () => ({"X-CSRF-Token":m.session})}));
vi.mock("./assistant-api", async original => ({
 ...await original<Record<string, unknown>>(),
 assistantApi: {
  getConfig: async () => config,
  setProvider: m.setProvider,
  getProviderModelCatalog: async (id: string) => ({ providerId: id, mode: "cli", status: "verified", source: "cli", checkedAt: "2026-10-25T00:00:00.000Z", models: [{ id: "test-cli-model", label: "Test CLI model", available: true }] }),
 },
 assistantAgentsApi: {list: m.listAgents},
}));
vi.mock("./assistant-api/conversations", () => ({assistantConversationsApi:{setOptions:m.setOptions}}));
vi.mock("./CliUsageBars", () => ({CliUsageBars: () => null}));
vi.mock("./AssistantSettingsModal", () => ({AssistantSettingsModal: () => null}));
vi.mock("@/components/ui/ViewTransition", () => ({useViewDirection: () => 0, useViewEnterReplay: () => ({current:null})}));
vi.mock("./ChatPane", () => ({ChatPane: (props: ChatPaneProps) => createElement("div", {
 "data-pane":props.provider, "data-active":String(props.active),
 "data-agent":props.openAgentId ?? "", "data-project":props.openProjectId ?? "",
 })}));
vi.mock("./ProjectAgentsDialog", () => ({ProjectAgentsDialog: (props: {onLaunchAgent(agent: AssistantAgent, projectId?: string): void}) => createElement("div", null,
 ...[agent, other].map(item => createElement("button", {key:item.id,"data-launch":item.id,
 onClick: () => props.onLaunchAgent(item, "child")}, item.name)))}));

const draft = {text:"Mensaje pendiente", attachments:[{name:"contexto.txt",mimeType:"text/plain",dataBase64:"YQ=="}]};
const agent = {id:"qa",name:"QA",providerId:"claude"} as AssistantAgent;
const other = {id:"dev",name:"Dev",providerId:"minimax"} as AssistantAgent;
const config = {enabled:true,activeProvider:"codex",providers:{
 codex:{active:true,mode:"cli",cli:{installed:true,loggedIn:true}},
 claude:{active:false,mode:"cli",cli:{installed:true,loggedIn:true}},
 minimax:{active:false,mode:"cli",cli:{installed:true,loggedIn:true}},
}} as AssistantConfigState;
function activated(id: string) { return {...config, providers:{...config.providers,[id]:{...config.providers[id as keyof typeof config.providers],active:true}}}; }
let host: HTMLDivElement, root: Root;
beforeEach(async () => {
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
 vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ok:true,items:[],tasks:[],runs:[]}), {headers:{"Content-Type":"application/json"}})));
 vi.clearAllMocks();m.scope="server-a";m.session="session-a";
 m.setProvider.mockImplementation(async (id:string) => activated(id));
 m.listAgents.mockResolvedValue([agent,other].map(item => ({...item,capabilities:{canExecute:true},execution:{projectId:"child",error:null}})));
 chatUiState.patchPane({activeId:"original",currentProjectId:"child",currentAgentId:null,draft:draft.text,attachments:draft.attachments});
 host=document.createElement("div");document.body.append(host);root=createRoot(host);
 await act(async () => root.render(createElement(AssistantPanel,{locale:"es",variant:"view"})));
 await act(async () => { window.dispatchEvent(new CustomEvent("luxipanel:assistant-settings-open",{detail:{section:"agentes",agentId:"qa"}})); await new Promise(resolve => setTimeout(resolve,20)); });
});
afterEach(async () => {await act(async () => root.unmount());host.remove();vi.unstubAllGlobals();});
async function choose(id = "qa") {
 await act(async () => host.querySelector<HTMLButtonElement>(`[data-launch="${id}"]`)!.click());
}
const pane = () => host.querySelector('[data-pane]')!;
it.each(["qa","dev"])("opens agent %s on the selected AI, without enabling its own provider", async id => {
 await choose(id);
 expect(host.querySelectorAll("[data-pane]")).toHaveLength(1);
 expect(pane().getAttribute("data-pane")).toBe("codex");
 expect(pane().getAttribute("data-active")).toBe("true");
 expect(pane().getAttribute("data-agent")).toBe(id);
 expect(pane().getAttribute("data-project")).toBe("child");
 expect(m.setProvider).not.toHaveBeenCalled();
 expect(m.setOptions).not.toHaveBeenCalled();
});
it("denies a revoked execution capability", async () => {
 m.listAgents.mockResolvedValueOnce([{...agent, capabilities:{canExecute:false},execution:{projectId:"child",error:{code:"ASSISTANT_PROJECT_FORBIDDEN",statusCode:403,message:"denied"}}}]);
 await choose();
 expect(host.querySelector('[role="alert"]')?.textContent).toContain("No tienes permiso");
 expect(pane().getAttribute("data-agent")).toBe("");
 expect(chatUiState.getPane().activeId).toBe("original");
});
it("keeps the latest agent when the checks finish out of order", async () => {
 let finish!:(value:AssistantAgent[])=>void;
 m.listAgents.mockReturnValueOnce(new Promise<AssistantAgent[]>(yes => {finish=yes;}));
 await choose(); await choose("dev");
 await act(async () => finish([{...agent,capabilities:{canExecute:true}} as AssistantAgent]));
 expect(pane().getAttribute("data-agent")).toBe("dev");
});

it.each(["project","conversation","target","session","route"])("discards delayed catalog after changing %s", async kind => {
 let resolve!:(value:AssistantAgent[])=>void;
 m.listAgents.mockReturnValueOnce(new Promise<AssistantAgent[]>(yes => {resolve=yes;}));
 await choose();
 await act(async () => {
   if(kind==="project") chatUiState.patchPane({currentProjectId:"other"});
   if(kind==="conversation") chatUiState.patchPane({activeId:"other"});
   if(kind==="target") m.scope="server-b";
   if(kind==="session") m.session="session-b";
   if(kind==="route") { window.history.pushState({}, "", "/assistant/market"); window.dispatchEvent(new Event("astro:page-load")); }
 });
 await act(async () => resolve([{...agent,capabilities:{canExecute:true}} as AssistantAgent]));
 expect(host.querySelector('[data-pane]')?.getAttribute("data-agent") ?? "").toBe("");
 window.history.replaceState({}, "", "/");
});
