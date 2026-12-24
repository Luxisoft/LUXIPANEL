import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { useRegisterModuleSettingsPage } from "../../../components/server/module-settings-pages";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { IconAction, Section, useModuleText } from "../module-kit";
import { presetsComplete, readPresets, type AgentPresets } from "./cron-types";

const SAVE_DELAY = 600;
export type PresetsState = { presets: AgentPresets; change: (next: AgentPresets) => void; status: "" | "saving" | "saved" | "incomplete" | "error"; error: string; loaded: boolean; reload: () => Promise<void> };

/** Presets save themselves. Requests are serialized and a half-written rule waits, because each PUT replaces the document. */
export function useCronPresets(panelId: string, token: string): PresetsState {
  const [presets, setPresets] = useState<AgentPresets>({ categories: [], tags: [], rules: [] });
  const [status, setStatus] = useState<PresetsState["status"]>(""), [error, setError] = useState(""), [loaded, setLoaded] = useState(false);
  const latest = useRef(presets), dirty = useRef(false), saving = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const store = (next: AgentPresets) => { latest.current = next; setPresets(next); };
  const reload = useCallback(async () => {
    const response = await callServerApi(panelId, token, "GET", "/api/cron/agent-presets");
    if (dirty.current || saving.current) return;
    if (!response.ok) { setError(response.error ?? "error"); return; }
    store(readPresets(unwrap<AgentPresets>(response))); setLoaded(true); setError("");
  }, [panelId, token]);
  const save = useCallback(async () => {
    if (saving.current || !dirty.current) return;
    if (!presetsComplete(latest.current)) { setStatus("incomplete"); return; }
    saving.current = true; dirty.current = false; setStatus("saving");
    const sent = latest.current;
    let answer: AgentPresets | null = null;
    const outcome = await runServerMutation(panelId, token, async () => { const response = await callServerApi(panelId, token, "PUT", "/api/cron/agent-presets", sent); answer = unwrap<AgentPresets>(response); return response; });
    saving.current = false;
    if (!outcome.ok) { dirty.current = true; setStatus("error"); setError(outcome.error ?? ""); return; }
    // Adopt the ids of new rules without touching what is being written.
    const ids = readPresets(answer).rules;
    store({ ...latest.current, rules: latest.current.rules.map(rule => { const index = sent.rules.indexOf(rule); const id = rule.id ?? ids[index]?.id ?? ids.find(item => item.title === rule.title && item.text === rule.text)?.id; return id && !rule.id ? { ...rule, id } : rule; }) });
    setError("");
    if (dirty.current) void save(); else setStatus("saved");
  }, [panelId, token]);
  const change = useCallback((next: AgentPresets) => {
    store(next); dirty.current = true;
    setStatus(presetsComplete(next) ? "saving" : "incomplete");
    clearTimeout(timer.current); timer.current = setTimeout(() => void save(), SAVE_DELAY);
  }, [save]);
  useEffect(() => { void reload(); }, [reload]);
  // Leaving the module must not lose the last edit.
  useEffect(() => () => { clearTimeout(timer.current); void save(); }, [save]);
  return { presets, change, status, error, loaded, reload };
}

export function CronPresetsPages({ state }: { state: PresetsState }) {
  const { t, tokens } = useModuleText();
  const { presets, change } = state;
  const [category, setCategory] = useState(""), [tag, setTag] = useState(""), [tagCategory, setTagCategory] = useState(""), [notice, setNotice] = useState("");
  const status = { "": "", saving: t("Guardando…"), saved: t("Guardado ✓"), incomplete: t("Completa el nombre y el texto de cada regla"), error: `${t("Error al guardar")}${state.error ? `: ${state.error}` : ""}` }[state.status];
  const header = <>
    <Text style={{ color: tokens.textMuted, fontSize: 12, lineHeight: 17 }}>{t("Tus categorías, etiquetas y reglas se guardan automáticamente y solo aparecen en tus agentes.")}</Text>
    <Text accessibilityRole={state.status === "error" ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ minHeight: 18, fontSize: 12, color: state.status === "error" ? tokens.danger : state.status === "incomplete" ? tokens.warning : tokens.textMuted }}>{status}</Text>
    {!state.loaded && state.error ? <><Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{t("Error al cargar")}</Text><Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => void state.reload()} /></> : null}
  </>;
  const chip = (key: string, label: string, remove: () => void) => <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderColor: tokens.border, paddingLeft: 10, paddingRight: 8, minHeight: 30 }}>
    <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${t("Eliminar")} ${label}`} hitSlop={8} onPress={remove}><Ti name="x" size={13} color={tokens.textMuted} /></Pressable>
  </View>;
  const addCategory = () => { const name = category.trim(); if (!name || !state.loaded) return; if (!presets.categories.includes(name)) change({ ...presets, categories: [...presets.categories, name] }); setCategory(""); };
  const addTag = () => {
    const name = tag.trim().replace(/^#/, "");
    if (!name || !state.loaded) return;
    if (!tagCategory) { setNotice(t("Selecciona primero la categoría del tag")); return; }
    setNotice("");
    if (!presets.tags.some(item => item.name === name && item.category === tagCategory)) change({ ...presets, tags: [...presets.tags, { name, category: tagCategory }] });
    setTag("");
  };
  const wrap = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const, line = { flexDirection: "row", alignItems: "center", gap: 8 } as const;
  useRegisterModuleSettingsPage({ key: "cats", label: t("Categorías / etiquetas"), content: <View style={{ gap: 10 }}>
    {header}
    <Section title={t("Categorías")}>
      <View style={wrap}>{presets.categories.map(name => chip(name, name, () => { change({ ...presets, categories: presets.categories.filter(item => item !== name), tags: presets.tags.filter(item => item.category !== name) }); if (tagCategory === name) setTagCategory(""); }))}</View>
      <View style={line}><View style={{ flex: 1 }}><Input draft={false} value={category} onChangeText={setCategory} onSubmitEditing={addCategory} accessibilityLabel={t("Categoría")} placeholder={t("Categoría")} /></View><Button size="sm" variant="secondary" label={t("Añadir")} disabled={!state.loaded} onPress={addCategory} /></View>
    </Section>
    <Section title={t("Etiquetas")}>
      <View style={wrap}>{presets.tags.map(item => chip(`${item.category}/${item.name}`, item.category ? `${item.category} · #${item.name}` : `#${item.name}`, () => change({ ...presets, tags: presets.tags.filter(other => other !== item) })))}</View>
      <Select value={tagCategory} onChange={value => { setTagCategory(value); setNotice(""); }} accessibilityLabel={t("Categoría")} options={[{ value: "", label: t("Categoría…") }, ...presets.categories.map(value => ({ value, label: value }))]} />
      <View style={line}><View style={{ flex: 1 }}><Input draft={false} value={tag} onChangeText={setTag} onSubmitEditing={addTag} accessibilityLabel={t("Etiqueta")} placeholder={t("Etiqueta")} /></View><Button size="sm" variant="secondary" label={t("Añadir")} disabled={!state.loaded} onPress={addTag} /></View>
      {notice ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{notice}</Text> : null}
    </Section>
  </View> });
  const setRule = (index: number, patch: Partial<AgentPresets["rules"][number]>) => change({ ...presets, rules: presets.rules.map((rule, at) => at === index ? { ...rule, ...patch } : rule) });
  useRegisterModuleSettingsPage({ key: "rules", label: t("Reglas"), content: <View style={{ gap: 10 }}>
    {header}
    <Section title={t("Reglas adicionales")}>
      {presets.rules.map((rule, index) => <View key={index} style={{ gap: 8, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10 }}>
        <View style={line}><View style={{ flex: 1 }}><Input draft={false} value={rule.title} onChangeText={title => setRule(index, { title })} placeholder={t("Nombre")} accessibilityLabel={t("Nombre")} /></View>
          <IconAction icon="trash" danger label={t("Eliminar")} onPress={() => change({ ...presets, rules: presets.rules.filter((_, at) => at !== index) })} /></View>
        <Input draft={false} multiline value={rule.text} onChangeText={text => setRule(index, { text })} placeholder={t("Texto de la regla")} accessibilityLabel={t("Texto de la regla")} style={{ minHeight: 64 }} />
      </View>)}
      <Button size="sm" variant="secondary" label={t("Añadir regla")} disabled={!state.loaded} onPress={() => change({ ...presets, rules: [...presets.rules, { title: "", text: "" }] })} />
    </Section>
  </View> });
  return null;
}
