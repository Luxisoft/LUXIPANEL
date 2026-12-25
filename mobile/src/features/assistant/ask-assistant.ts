import { chatController } from "./chat-controller";
import { chatStore } from "./chat-store";

/** Opens a new conversation with a question written in a module. Close the module before calling. */
export async function askAssistant(panelId: string, token: string, prompt: string, submit: "auto" | "prefill" = "auto"): Promise<void> {
  chatController.configure(panelId, { token });
  await chatController.loadProviders(panelId);
  chatController.newConversation(panelId);
  chatStore.setStarted(panelId, true);
  if (submit === "auto") chatController.sendText(panelId, prompt);
  else chatStore.patchComposer(panelId, { input: prompt });
}
