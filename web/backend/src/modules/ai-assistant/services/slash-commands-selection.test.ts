import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ patch: vi.fn(), cfg: {} as Record<string, unknown> }));
vi.mock("../repositories/assistant-config.repository.js", () => ({
  assistantConfigRepository: { load: async () => m.cfg, patch: m.patch },
}));
import { slashCommandsService } from "./slash-commands.service.js";

beforeEach(() => {
  m.patch.mockReset();
  m.cfg = { activeProvider: "claude", defaultChatProvider: "codex", defaultChatModel: "gpt-6-astra",
    providers: { claude: { mode: "cli" }, codex: { mode: "cli" } } };
});

it("/provider changes the shared AI", async () => {
  expect(await slashCommandsService.handle("/provider claude")).toMatchObject({ handled: true });
  expect(m.patch).toHaveBeenCalledExactlyOnceWith({ defaultChatProvider: "claude" }, undefined);
});
it("/provider rejects an unknown provider without saving", async () => {
  expect(await slashCommandsService.handle("/provider nope")).toMatchObject({ handled: true });
  expect(m.patch).not.toHaveBeenCalled();
});
it("/model changes the shared model of the selected provider, and auto clears it", async () => {
  await slashCommandsService.handle("/model gpt-6-sol");
  await slashCommandsService.handle("/model AUTO");
  expect(m.patch.mock.calls.map(call => call[0])).toEqual([
    { defaultChatProvider: "codex", defaultChatModel: "gpt-6-sol" },
    { defaultChatProvider: "codex", defaultChatModel: "" },
  ]);
});
