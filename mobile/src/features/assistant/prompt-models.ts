// Catalogue snapshot from the current LUXIPANEL frontend.
export const PROVIDER_MODELS: Record<string, string[]> = {
  claude: ["claude-opus-5-6", "claude-sonnet-5-6", "claude-fable-5-2", "claude-haiku-5-5"],
  codex: ["gpt-6-astra", "gpt-6-sol", "gpt-6-luna"],
  gemini: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-pro-preview", "gemini-3.7-flash"],
  deepseek: ["deepseek-flash", "deepseek-v4-pro"],
  grok: ["grok-4.7"],
  minimax: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
};
