// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { isRunningInExpoGo } from "expo";
import { nativeText } from "../i18n/native-text";

/** Asked to `expo` itself: Expo Go 58 reports its execution environment as "bare".
 * It lacks this app's own native parts: call audio, push and the `luxipanel://` links. */
export const isExpoGo = isRunningInExpoGo();

/** Stops an action Expo Go cannot run, before it asks for permissions or opens the browser. */
export function requireInstalledApp(): void {
  if (isExpoGo) throw new Error(nativeText("Esta función necesita la app instalada de LUXIPANEL; no está disponible en Expo Go."));
}
