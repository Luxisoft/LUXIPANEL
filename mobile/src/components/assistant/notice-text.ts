// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { ChatNotice } from "../../features/assistant/types";
import { nativeChatControls } from "../../i18n/native-chat-controls";
import { nativeText } from "../../i18n/native-text";
import { strings } from "./strings";

/** The controller publishes codes; only `text` arrives already readable. */
export function chatNoticeText(notice: ChatNotice, language?: string): string {
  if (notice.kind === "text") return notice.text;
  if (notice.kind === "attachUnsupported") return nativeChatControls(language).media.unsupported;
  if (notice.kind === "aiSelection") return nativeText("No se pudo guardar la IA elegida. Inténtalo de nuevo.", undefined, language);
  if (notice.kind === "unsentQuestion") return nativeText("Esta pregunta no llegó a enviarse. Revísala y envíala de nuevo.", undefined, language);
  return strings(language)[notice.kind];
}
