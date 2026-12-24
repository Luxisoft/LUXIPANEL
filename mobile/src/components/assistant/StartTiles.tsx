// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { Image, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Ti, type TiName } from "../../features/app/Ti";
import { AgentAvatar } from "../assistant-settings/agents/AgentAvatar";
import type { AvatarConfig } from "../assistant-settings/types";
import { nativeText } from "../../i18n/native-text";
import type { ThemeTokens } from "../../theme/colors";
import type { AssistantStrings } from "./types";
import { styles } from "./StartTiles.styles";

// Paleta rotativa de las tarjetas "puntos de partida" del estado vacío (paridad
// con `START_TILES` de la web `ChatPane.tsx`): un cuadro de color por tarjeta con
// glifo blanco; la posición de la sugerencia indexa el color/icono.
const START_TILES: { color: string; icon: TiName }[] = [
  { color: "#6366f1", icon: "sparkles" },
  { color: "#10b981", icon: "server-cog" },
  { color: "#0ea5e9", icon: "terminal-2" },
  { color: "#f59e0b", icon: "shield-check" },
  { color: "#f43f5e", icon: "activity" },
  { color: "#8b5cf6", icon: "bolt" },
];

const TOPICS: [TiName, string[]][] = [
  ["tool", ["mantenimiento", "maintenance"]], ["route", ["siguiente paso", "next step", "recomien", "recommend"]],
  ["bug", ["mejora", "bug", "código", "codigo", " code"]], ["database", ["disco", "disk", "espacio", "almacen", "storage"]],
  ["network", ["puerto", "port", "network", "firewall", "conexión", "conexion"]], ["users", ["usuario", "user", "acceso", "access", "permiso"]],
  ["alert-triangle", ["servicio", "service", "caíd", "caid", "down", "error", "fall"]], ["file-text", ["resumen", "summary", "estado", "status", "salud", "health"]],
  ["folder-code", ["proyecto", "project", "estructura", "structure", "archivo", "file"]],
];
/** Icon of what the suggestion is about; the first topic that matches wins. */
export const iconForSuggestion = (text: string): TiName | null => TOPICS.find(([, words]) => words.some(word => text.toLowerCase().includes(word)))?.[0] ?? null;

/** Estado vacío "puntos de partida" del chat iniciado sin mensajes (paridad con
 *  el estado vacío de la web `ChatPane.tsx`): título + descripción + divisor +
 *  tarjetas de sugerencia con icono de color. Al tocar una, se envía como
 *  primer mensaje (`onPick`). */
export function StartTiles({ quickReplies, projectTitle, agent, language, t, tokens, onPick, disabled = false, children }: {
  quickReplies: string[];
  agent?: { id: string; name: string; avatarConfig?: AvatarConfig } | null;
  language?: string;
  /** The suggestions fade while a message cannot be sent. */
  disabled?: boolean;
  /** Replaces the suggestions (agents of the project). */
  children?: React.ReactNode;
  projectTitle?: string | null;
  t: AssistantStrings;
  tokens: ThemeTokens;
  onPick: (text: string) => void;
}) {
  const { height } = useWindowDimensions();
  const compact = height < 700;
  return (
    <View style={[styles.emptyStartWrap, compact && styles.emptyStartWrapCompact]}>
      <View style={styles.emptyStartInner}>
        <View style={styles.emptyStartHeading}>
          <View style={styles.emptyStartLogo}>
            {agent ? <AgentAvatar config={agent.avatarConfig} seed={agent.id} size={68} tokens={tokens} /> : <Image source={require("../../../assets/logo2.png")} style={styles.emptyStartLogoImage} resizeMode="contain" />}
          </View>
          <Text style={[styles.emptyStartTitle, { color: tokens.textPrimary }]}>
            {agent ? (t.chatWith ?? "Chat con {name}").replace("{name}", agent.name) : projectTitle
              ? (t.newProjectConversationTitle ?? "Nueva conversación en {project}").replace("{project}", projectTitle)
              : (t.welcomeTitle ?? "Hola, soy tu asistente de servidor.")}
          </Text>
          <Text style={[styles.emptyStartDesc, { color: tokens.textMuted }]}>
            {children ? nativeText("Selecciona un agente para conversar o escribe tu mensaje abajo.", undefined, language) : t.startPointsDescription ?? "Elige un punto de partida o escribe tu propia pregunta abajo."}
          </Text>
        </View>
        {children ?? <View style={[styles.startCards, { opacity: disabled ? 0.5 : 1 }]} pointerEvents={disabled ? "none" : "auto"}>
          {quickReplies.slice(0, 4).map((ex, i) => {
            const tile = START_TILES[i % START_TILES.length];
            return (
              <Pressable
                key={i}
                onPress={() => onPick(ex)}
                style={({ pressed }) => [styles.startCard, { borderColor: tokens.border, backgroundColor: tokens.bgCardSolid, opacity: pressed ? 0.85 : 1 }]}
              >
                <View style={[styles.startCardTile, { backgroundColor: tile.color }]}>
                  <Ti name={iconForSuggestion(ex) ?? tile.icon} size={18} color="#ffffff" />
                </View>
                <Text style={[styles.startCardText, { color: tokens.textPrimary }]}>{ex}</Text>
              </Pressable>
            );
          })}
        </View>}
      </View>
    </View>
  );
}
