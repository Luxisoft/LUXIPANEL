// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { applyEditorEdit, type Range } from "../../../lib/editor-edits";
import { localizeServerError } from "../../../lib/server-error-localization";
import { IconAction, useModuleText } from "../module-kit";
import { selectionOf, type Match } from "./files-editor-logic";
import { Note, reasonOf } from "./files-ui";

type Turn = { role: "user" | "assistant"; content: string; applied?: boolean };
/** One conversation per file, kept while the module is open. */
const conversations = new Map<string, Turn[]>();
const HISTORY = 10, MAX_TURN = 8000;
export const historyFor = (turns: Turn[]) => turns.filter(turn => turn.content.trim()).slice(-HISTORY).map(({ role, content }) => ({ role, content: content.slice(0, MAX_TURN) }));

/** Question or change about the open file. A change is applied at once and can be undone. */
export function NativeEditorAssistant({ panelId, token, path, content, selection, readOnly, onChange }: {
  panelId: string; token: string; path: string; content: string; selection: () => Match; readOnly?: boolean; onChange: (text: string) => void;
}) {
  const { t, tokens, language } = useModuleText();
  const key = `${panelId}\n${path}`;
  const [turns, setTurns] = useState<Turn[]>(() => conversations.get(key) ?? []);
  const [prompt, setPrompt] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [open, setOpen] = useState(true), [undo, setUndo] = useState<{ before: string; after: string } | null>(null);
  const request = useRef(0), current = useRef(content);
  current.current = content;
  useEffect(() => () => { request.current++; }, []);
  const store = (next: Turn[]) => { conversations.set(key, next); setTurns(next); };
  const ask = async () => {
    const text = prompt.trim();
    if (!text || busy) return;
    const mine = ++request.current, before = content, history = historyFor(turns);
    const asked: Turn[] = [...turns, { role: "user", content: text }];
    store(asked); setPrompt(""); setBusy(true); setError(""); setOpen(true);
    try {
      const response = await callServerApi(panelId, token, "POST", "/api/ai/files/editor-chat", { path, content: before, prompt: text.slice(0, MAX_TURN), selection: selectionOf(before, selection()), ...(history.length ? { history } : {}) });
      if (mine !== request.current) return;
      if (!response.ok) throw new Error(response.error ?? t("No se pudo obtener respuesta de la IA."));
      const data = unwrap<{ reply?: string; edit?: { mode: string; content: string; range?: Range } | null }>(response);
      let applied = false;
      if (data?.edit && !readOnly) {
        if (current.current !== before) setError(t("El archivo cambió después de la consulta. Consulta de nuevo antes de aplicar."));
        else { const after = applyEditorEdit(before, data.edit); setUndo({ before, after }); onChange(after); applied = true; }
      }
      store([...asked, { role: "assistant", content: data?.reply ?? "", applied }]);
    } catch (cause) {
      if (mine !== request.current) return;
      store(turns); setPrompt(text); setError(localizeServerError(reasonOf(cause), language));
    } finally { if (mine === request.current) setBusy(false); }
  };
  return <View style={{ gap: 8 }}>
    {turns.length ? <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 10 }}>
        <Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{t("Conversación con la IA")}</Text>
        <IconAction icon="trash" label={t("Limpiar conversación")} disabled={busy} onPress={() => { store([]); setError(""); }} />
        <IconAction icon={open ? "chevron-down" : "chevron-up"} label={t("Contraer / expandir")} onPress={() => setOpen(!open)} />
      </View>
      {open ? <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 10, gap: 8 }}>
        {turns.map((turn, index) => <View key={index} style={{ gap: 2 }}>
          <Text style={{ color: turn.role === "user" ? tokens.brand : tokens.textMuted, fontSize: 11, fontWeight: "700" }}>{turn.role === "user" ? t("Tú") : t("IA")}</Text>
          <Text selectable style={{ color: tokens.textSecondary, fontSize: 13 }}>{turn.content}</Text>
          {turn.applied ? <Text style={{ color: tokens.success, fontSize: 11 }}>{t("Cambio aplicado al documento")}</Text> : null}
        </View>)}
      </ScrollView> : null}
    </View> : null}
    {error ? <Note danger>{error}</Note> : null}
    {undo && undo.after === content ? <Button size="sm" variant="ghost" label={t("Deshacer cambio de IA")} onPress={() => { onChange(undo.before); setUndo(null); }} /> : null}
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      <View style={{ flex: 1 }}><Input draft={false} value={prompt} onChangeText={setPrompt} multiline placeholder={t("Pregunta o pide un cambio sobre este archivo…")} /></View>
      <Button label={t("Enviar")} loading={busy} disabled={!prompt.trim()} onPress={() => void ask()} />
    </View>
  </View>;
}
