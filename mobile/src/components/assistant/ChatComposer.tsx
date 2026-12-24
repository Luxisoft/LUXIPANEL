// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Composer del chat del asistente (fase A5). Portado 1:1 del modo
 * `chat-composer` de `TitleBarTabs` (el navbar inferior ya no actúa como
 * composer): pill [+][textarea auto-grow][acción única] + chips (Terminal /
 * modo de aprobación / conectores) + adjuntos + modales, ahora como franja
 * inferior de `ChatScreen`.
 *
 * Es un CONTENEDOR (no presentacional): lee el estado del composer del
 * `chat-store` module-level y opera directamente contra `chat-controller`
 * (el puente `assistantBridge` murió con el pane).
 */
import { useRealtimeComposer } from "./use-realtime-composer";
import { setVoiceInputLock } from "../../features/assistant/input-lock";
import React, { useEffect, useState } from "react";
import { PanelText as Text } from "../ui/PanelText";
import { Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUp, Mic, MicOff, Square } from "lucide-react-native";
import { Ti } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { getLocaleDirection, getLocaleRowDirection, getLocaleTextAlign, getMessages } from "../../i18n";
import { useTheme } from "../../hooks/useTheme";
import { getThemeTokens } from "../../theme/colors";
import { chatStore } from "../../features/assistant/chat-store";
import { chatController } from "../../features/assistant/chat-controller";
import { useAssistantComposer } from "../../features/assistant/hooks";
import { createVoiceRecorder } from "../../lib/voice-recorder";
import { strings } from "./strings";
import {
  ComposerAlerts,
  SlashCommandPopover,
  VoiceComposerButton,
  slashMatchesFor,
  type VoiceRecorderHandle,
} from "../AssistantComposerExtras";
import { styles } from "./ChatComposer.styles";

/** MEMOIZADO: el composer cuelga de `ChatScreen`, que re-renderiza en CADA delta
 *  del stream (la lista de mensajes cambia de identidad por token). El composer
 *  no depende de los mensajes —lee su propio slice del store— así que sin memo
 *  se re-renderizaba entero (input, chips, adjuntos, conectores) cientos de veces
 *  por respuesta para pintar exactamente lo mismo. */
export const ChatComposer = React.memo(function ChatComposer({ panelId, language, bottomInsetManaged = false }: {
  panelId: string;
  language?: string;
  bottomInsetManaged?: boolean;
}) {
  const t = getMessages(language);
  const ct = t.assistantComposer;
  const at = strings(language);
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const controlText = theme === "dark" ? "#f5f5f5" : "#171d2c";
  const controlMuted = theme === "dark" ? "#a0a0a0" : "#64748b";
  const controlBorder = theme === "dark" ? "#3f3f46" : "#e2e8f0";
  const armedBackground = theme === "dark" ? "#f5f5f5" : "#475569";
  const armedInk = theme === "dark" ? "#27272a" : "#ffffff";
  const insets = useSafeAreaInsets();
  const bottomInset = bottomInsetManaged ? Math.max(insets.bottom, 8) : Math.max(insets.bottom, 12);

  // Estado enriquecido del composer (input/slash/MCP/cola/aprobación/voz/
  // conectores/bloqueo) del store module-level.
  const composer = useAssistantComposer(panelId);
  const input = composer.input;
  const setInput = (v: string) => chatStore.patchComposer(panelId, { input: v });
  const canSend = !composer.busy && !composer.blocked
    && (input.trim().length > 0 || composer.attachmentNames.length > 0);
  const realtime = useRealtimeComposer(panelId, composer.realtimeEnabled);

  // Hay grabación / clip / transcripción en curso dentro de VoiceComposerButton:
  // mientras dure, el slot de acción NO puede cambiar a Enviar (lo desmontaría).
  const [voiceActive, setVoiceActive] = useState(false);
  const audioActive = voiceActive || realtime.active;
  const canQueue = input.trim().length > 0 && !audioActive;
  const onVoicePhase = (value: boolean) => { setVoiceInputLock(panelId, "note", value); setVoiceActive(value); };
  useEffect(() => () => setVoiceInputLock(panelId, "note", false), [panelId]);
  // Altura auto-grow del textarea del pill (crece hasta 120).
  const [inputHeight, setInputHeight] = useState(20);
  const slashMatches = slashMatchesFor(input);
  // Grabador de voz concreto (envoltura de `expo-audio`): pide permiso de
  // micrófono, graba a `.m4a` y devuelve el clip en base64 para transcribirlo
  // por el túnel. `null` en web/SSR (sin captura); la visibilidad del botón la
  // decide `composer.voiceAvailable` (lo publica `ChatScreen`).
  const createRecorder = (): VoiceRecorderHandle | null => createVoiceRecorder();

  // Qué ocupa el slot de acción. El botón de voz se mantiene montado SIEMPRE que
  // haya voz en curso (`voiceActive`), incluso con un run corriendo: desmontarlo
  // cancela el grabador y tira el clip.
  const voiceMounted = !composer.realtimeEnabled && composer.voiceAvailable && !composer.blocked
    && (voiceActive || (!composer.busy && !canSend));
  const showSend = !composer.busy && canSend && !audioActive;
  const showRealtime = composer.realtimeEnabled && !composer.blocked && (realtime.active || !canSend);
  const showSendOff = !composer.busy && !showSend && !voiceMounted && !showRealtime;

  return (
    <View
      style={[
        styles.bar,
        {
          borderTopColor: tokens.border,
          backgroundColor: tokens.bgPrimary,
          paddingBottom: bottomInset,
          direction: getLocaleDirection(language),
        },
      ]}
    >
      <View style={styles.column}>
        {/* Autocompletado de slash-commands: flota SOBRE toda la columna. */}
        <SlashCommandPopover
          matches={slashMatches}
          tokens={tokens}
          onPick={(c) => setInput(`${c.cmd} `)}
        />
        {/* Alerta MCP expirada + mensajes "En cola (N)" (chips numerados). */}
        <ComposerAlerts
          mcpExpired={composer.mcpExpired}
          queued={composer.queued}
          t={ct}
          tokens={tokens}
          onEditQueued={(i) => chatController.editQueued(panelId, i)}
          onRemoveQueued={(i) => chatController.removeQueued(panelId, i)}
        />
        {/* Los selectores viven en la franja superior, antes de Historial/Proyecto. */}
          <View style={[styles.inputRow, { flexDirection: getLocaleRowDirection(language), borderColor: controlBorder, backgroundColor: tokens.bgPrimary }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={realtime.active ? (realtime.phase === "connecting" ? "Conectando voz…" : realtime.muted ? "Micrófono silenciado" : "Habla con el agente…") : composer.blocked ? (composer.blockedReason ?? at.unavailable) : ct.inputPlaceholderPlain}
            placeholderTextColor={controlMuted}
            multiline
            onContentSizeChange={(e) => setInputHeight(Math.min(120, Math.max(20, e.nativeEvent.contentSize.height)))}
            style={[styles.pillInput, { color: controlText, textAlign: getLocaleTextAlign(language), height: inputHeight + 16 }]}
          />
          {/* Slot de acción. Los botones son SLOTS FIJOS (cada uno su propio
              `cond ? … : null`) y NO ramas de un ternario: React conserva la
              instancia de `VoiceComposerButton` mientras `voiceMounted` siga
              siendo cierto, aunque a su lado aparezcan/desaparezcan Detener y
              Encolar. Cualquier reestructuración del árbol aquí lo REMONTA, y su
              cleanup cancela el grabador y tira el clip en silencio.

              Prioridad: voz (mientras haya grabación/clip vivo, incluso con run
              en curso) · detener + encolar (run en curso) · enviar · enviar (off).
              El 2º botón "Encolar" es paridad ChatPane.tsx:4116-4132: mete el
              texto actual en la cola (chips "En cola (N)"). */}
          <View style={{ flexDirection: getLocaleRowDirection(language), alignItems: "center", gap: 6 }}>
            {realtime.active ? <Pressable accessibilityRole="button" accessibilityLabel={nativeText(realtime.muted ? "Activar micrófono" : "Silenciar micrófono", undefined, language)} onPress={realtime.toggleMuted} style={styles.pillBtn}>
              {realtime.muted ? <MicOff size={18} color={tokens.textMuted} /> : <Mic size={18} color={tokens.textMuted} />}
            </Pressable> : null}
            {showRealtime ? <Pressable accessibilityRole="button" accessibilityLabel={realtime.active ? "Terminar voz en tiempo real" : "Iniciar voz en tiempo real"}
              accessibilityHint={realtime.phase === "connecting" ? "Conectando voz" : realtime.muted ? "Micrófono silenciado" : realtime.active ? "Micrófono activo" : undefined}
              onPress={() => void realtime.toggle()} style={[styles.pillBtn, { backgroundColor: armedBackground }]}>
              {realtime.active ? <Square size={18} color={armedInk} /> : <Mic size={18} color={armedInk} />}
            </Pressable> : null}
            {voiceMounted ? (
              // `voiceActive` tiene prioridad sobre TODO lo demás: el estado de la
              // voz vive DENTRO de este botón, así que teclear una letra, adjuntar
              // un archivo o que algo ponga `busy` (respuesta rápida, AskView,
              // StartTiles, retryLast, un run arrancado desde otra superficie) lo
              // desmontaba a mitad de una nota de voz y la tiraba en silencio.
              <VoiceComposerButton
                t={ct}
                tokens={tokens}
                createRecorder={createRecorder}
                onTranscribe={(b64, mime) => chatController.transcribeVoice(panelId, b64, mime)}
                onSubmit={(text) => chatController.sendVoice(panelId, text)}
                onPhaseChange={onVoicePhase}
              />
            ) : null}
            {composer.busy && !audioActive ? (
              <Pressable
                onPress={() => chatController.stopStream(panelId)}
                accessibilityLabel={ct.voiceStop}
                style={[styles.pillBtn, { backgroundColor: armedBackground }]}
              >
                <Square size={15} color={armedInk} fill={armedInk} />
              </Pressable>
            ) : null}
            {composer.busy && canQueue ? (
              // Solo texto: `queueCurrent` encola texto (los adjuntos no viajan en
              // la cola). Contar adjuntos aquí pintaba el botón habilitado para un
              // no-op silencioso.
              <Pressable
                onPress={() => chatController.queueCurrent(panelId)}
                accessibilityLabel={ct.queueMessage}
                style={[styles.pillBtn, { borderWidth: 1, borderColor: tokens.border, backgroundColor: tokens.bgCardSolid }]}
              >
                <Ti name="clock-plus" size={18} color={tokens.textSecondary} />
              </Pressable>
            ) : null}
            {showSend ? (
              <Pressable
                onPress={() => void chatController.send(panelId)}
                accessibilityLabel={ct.voiceSend}
                style={[styles.pillBtn, { backgroundColor: armedBackground }]}
              >
                <ArrowUp size={19} color={armedInk} strokeWidth={2.4} />
              </Pressable>
            ) : null}
            {showSendOff ? (
              <Pressable
                disabled
                accessibilityLabel={ct.voiceSend}
                style={[styles.pillBtn, { backgroundColor: theme === "dark" ? "#36363a" : "#e2e8f0" }]}
              >
                <ArrowUp size={19} color={theme === "dark" ? "#a0a0a0" : "#94a3b8"} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>
          </View>
        {realtime.error ? <Text accessibilityRole="alert" style={{color: tokens.warning, fontSize: 12}}>{realtime.error}</Text> : null}
        {realtime.previousId ? <Pressable accessibilityRole="button" onPress={() => void realtime.closePrevious()}><Text style={{color: tokens.textPrimary, fontSize: 12}}>Finalizar sesión anterior</Text></Pressable> : null}
      </View>
    </View>
  );
});
