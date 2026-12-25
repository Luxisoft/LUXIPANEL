// Cron page — AI provider models + labels.
import { t } from "./dom";

  // Models per provider — mirrors the AI Assistant's PROVIDER_MODELS.
  export const PROVIDER_MODELS: Record<string, string[]> = {
    claude: ["claude-opus-5-6", "claude-sonnet-5-6", "claude-fable-5-2", "claude-haiku-5-5"],
    codex: ["gpt-6-astra", "gpt-6-sol", "gpt-6-luna"],
    gemini: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-pro-preview", "gemini-3.7-flash"],
    deepseek: ["deepseek-flash", "deepseek-v4-pro"],
    minimax: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
  };
  // Built with t() at module-eval time — loadI18n() runs later in init(), so the
  // fallbacks are what render here. Keep this a const (NOT a getter) to preserve
  // the visible labels.
  export const PROVIDER_LABELS: Record<string, string> = {
    claude: t("providers.claudeLabel", "Claude (Anthropic)"),
    codex: t("providers.codexLabel", "Codex (OpenAI)"),
    gemini: t("providers.geminiLabel", "Gemini (Google)"),
    deepseek: t("providers.deepseekLabel", "DeepSeek"),
    minimax: t("providers.minimaxLabel", "MiniMax"),
  };
