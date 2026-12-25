// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import Constants, { ExecutionEnvironment } from "expo-constants";
import { nativeText } from "../i18n/native-text";

/** Expo Go lacks this app's own native parts: call audio, push and the `luxipanel://` links. */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Stops an action Expo Go cannot run, before it asks for permissions or opens the browser. */
export function requireInstalledApp(): void {
  if (isExpoGo) throw new Error(nativeText("Esta función necesita la app instalada de LUXIPANEL; no está disponible en Expo Go."));
}
