// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import AsyncStorage from "@react-native-async-storage/async-storage";
import { nativeText } from "../../../i18n/native-text";
import type { DevClientKind, DevClientSession } from "./expo-types";

/** Expo Go opens `exp://…` or `exps://…`; a development build opens `exp+<scheme>://…`. */
export const clientOfUrl = (url: string): DevClientKind => (/^exps?:\/\//.test(url) ? "expoGo" : "devClient");
export const sessionClient = (session: DevClientSession): DevClientKind => session.client ?? clientOfUrl(session.url ?? "");
export const isLive = (session: DevClientSession | undefined): session is DevClientSession & { url: string } => session?.status === "running" && !!session.url;
export const clientLabel = (client: DevClientKind, language: string) => (client === "expoGo" ? "Expo Go" : nativeText("App de desarrollo", undefined, language));

const clientKey = (serverId: string, path: string) => `luxipanel:expo-client:${serverId}:${path}`;
/** Last app chosen for a project; Expo Go unless the development build was picked. */
export const preferredClient = async (serverId: string, path: string): Promise<DevClientKind> =>
  (await AsyncStorage.getItem(clientKey(serverId, path)).catch(() => null)) === "devClient" ? "devClient" : "expoGo";
export const rememberClient = (serverId: string, path: string, client: DevClientKind) => AsyncStorage.setItem(clientKey(serverId, path), client).catch(() => {});

const START_ERRORS: Record<string, string> = {
  expoMissing: "Faltan las dependencias del proyecto Expo. Usa Instalar dependencias antes de generar el QR.",
  ngrokMissing: "Falta @expo/ngrok para el túnel. Usa Instalar dependencias antes de generar el QR.",
  exitedBeforeUrl: "El servidor de pruebas se detuvo antes de exponer la URL.",
  exitedBeforeUrlNgrok: "Falta @expo/ngrok en el proyecto para el túnel. El servidor de pruebas se detuvo antes de exponer la URL.",
  exitedBeforeUrlTunnel: "El túnel de ngrok falló repetidamente. No es un problema de tu proyecto; vuelve a intentarlo en un momento.",
  timeout: "Tiempo de espera agotado iniciando el túnel. Intenta de nuevo.",
};
/** Why the test server gave no address, with its technical detail. */
export function startError(session: DevClientSession | null | undefined, fallback: string, language: string): string {
  const known = START_ERRORS[session?.messageCode ?? ""];
  return [known ? nativeText(known, undefined, language) : fallback, session?.detail?.trim()].filter(Boolean).join("\n");
}
