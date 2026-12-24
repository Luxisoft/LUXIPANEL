// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** What can be created from a folder: terminal snippets, an Expo app and assistant agents. */
import React, { useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { icon, Note, reasonOf, Row, useAsk, useFiles, useLoad, type DrawerProps } from "./files-ui";
import { query } from "./files-types";

type Folder = DrawerProps & { dir: string };
const LONG = 10 * 60_000;
const Waiting = ({ text }: { text: string }) => <View style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}><ActivityIndicator /><Note>{text}</Note></View>;

// ── Snippets ─────────────────────────────────────────────────────────────────
type Snippet = { name: string; command: string; tags?: string[] };
const TAGS = ["navigate", "inspect", "git", "github", "node", "run", "build", "test", "check", "python", "php", "rust", "go", "make", "docker"];
/** Groups by the first tag, in the order of the web. */
export function groupSnippets(plan: Snippet[]): { tag: string; items: number[] }[] {
  const groups = new Map<string, number[]>();
  plan.forEach((item, index) => { const tag = item.tags?.[0] ?? ""; groups.set(tag, [...(groups.get(tag) ?? []), index]); });
  const rank = (tag: string) => { const at = TAGS.indexOf(tag); return at < 0 ? TAGS.length : at; };
  return [...groups].map(([tag, items]) => ({ tag, items })).sort((a, b) => rank(a.tag) - rank(b.tag));
}

export function FolderSnippetsDrawer({ panelId, token, dir, onClose, notify }: Folder) {
  const { t, tokens, language, read, send } = useFiles(panelId, token);
  const plan = useLoad(() => read<{ snippets?: Snippet[]; category?: string }>(`/api/files/snippets/suggest?${query({ path: dir })}`), [dir]);
  const [category, setCategory] = useState(""), [chosen, setChosen] = useState<Set<number>>(new Set());
  const snippets = plan.data?.snippets ?? [];
  useEffect(() => { if (plan.data) { setCategory(plan.data.category ?? ""); setChosen(new Set((plan.data.snippets ?? []).map((_, index) => index))); } }, [plan.data]);
  const labels: Record<string, string> = { navigate: t("Navegación"), inspect: t("Inspección"), git: "Git", github: "GitHub", node: "Node", run: t("Ejecutar"), build: t("Compilar"), test: t("Pruebas"), check: t("Verificación"), python: "Python", php: "PHP", rust: "Rust", go: "Go", make: "Make", docker: "Docker" };
  const submit = async () => {
    const result = await send<{ created?: unknown[]; skipped?: number | unknown[] }>("POST", "/api/terminal/snippets/import", { category: category.trim(), snippets: snippets.filter((_, index) => chosen.has(index)).map(({ name, command, tags }) => ({ name, command, tags: tags ?? [] })) });
    const created = result?.created?.length ?? 0, skipped = Array.isArray(result?.skipped) ? result.skipped.length : result?.skipped ?? 0;
    notify(skipped ? t("{created} snippets creados · {skipped} ya existían", { created, skipped }) : t("{created} snippets creados en \"{category}\"", { created, category: category.trim() }));
    onClose();
  };
  return <FormDrawer visible onClose={onClose} title={t("Generar snippets de terminal")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={chosen.size ? t("Importar {n}", { n: chosen.size }) : t("Importar")} disabled={!chosen.size || !category.trim()} />}>
    <Note>{dir}</Note>
    <Field label={t("Categoría")}><Input value={category} onChangeText={setCategory} maxLength={128} /></Field>
    {plan.error ? <Note danger>{plan.error}</Note> : !plan.data ? <Waiting text={t("Analizando {path}…", { path: dir })} /> : !snippets.length ? <Note>{t("No se generaron comandos para esta carpeta.")}</Note> : <>
      <Checkbox value={chosen.size === snippets.length} onChange={on => setChosen(new Set(on ? snippets.map((_, index) => index) : []))} label={t("Seleccionar todo")} />
      {groupSnippets(snippets).map(group => <View key={group.tag} style={{ gap: 8 }}>
        <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "700" }}>{labels[group.tag] ?? group.tag}</Text>
        {group.items.map(index => <View key={index} style={{ gap: 2 }}>
          <Checkbox value={chosen.has(index)} onChange={on => setChosen(old => { const next = new Set(old); if (on) next.add(index); else next.delete(index); return next; })} label={snippets[index].name} />
          <Text numberOfLines={2} style={{ color: tokens.textMuted, fontSize: 11, fontFamily: "monospace", paddingLeft: 30 }}>{snippets[index].command}</Text>
        </View>)}
      </View>)}
    </>}
  </FormDrawer>;
}

// ── Expo app ─────────────────────────────────────────────────────────────────
const APP_NAME = /^[a-z0-9][a-z0-9._-]*$/i, POLL = 4000, LIMIT = 15 * 60_000;
type Creation = { status?: string; projectPath?: string; path?: string; message?: string };
type Progress = { done?: boolean; ok?: boolean; message?: string; log?: string };

export function CreateAppDrawer({ panelId, token, dir, onClose, notify, onCreated }: Folder & { onCreated: (path: string) => void }) {
  const { t, tokens, language, read, send } = useFiles(panelId, token);
  const assistant = useAsk(panelId, token), module = useContext(NativeModuleContext);
  const [name, setName] = useState(""), [template, setTemplate] = useState("default"), [plan, setPlan] = useState(true), [start, setStart] = useState(true);
  const [path, setPath] = useState(""), [log, setLog] = useState(""), [phase, setPhase] = useState<"form" | "running" | "starting" | "done" | "failed">("form"), [message, setMessage] = useState(""), [dev, setDev] = useState<{ url?: string; error?: string } | null>(null);
  const alive = useRef(true), created = useRef(onCreated);
  created.current = onCreated;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (phase !== "running" || !path) return;
    let stopped = false, timer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + LIMIT;
    const poll = async () => {
      // A failed read is retried: the creation goes on in the server.
      const state = await read<Progress>("/api/expo/create-status", undefined, { path }).catch(() => null);
      if (stopped) return;
      if (state?.log) setLog(state.log);
      if (state?.done) {
        if (!state.ok) { setMessage(state.message || t("La creación falló.")); setPhase("failed"); return; }
        created.current(path); notify(t("App Expo creada"));
        if (start) {
          setPhase("starting");
          const result = await send<{ url?: string; raw?: string }>("POST", "/api/expo/dev-client", { path }, undefined, LONG).then(data => data?.url ? { url: data.url } : { error: data?.raw }, cause => ({ error: reasonOf(cause) }));
          if (!alive.current) return;
          setDev({ ...result });
        }
        setPhase("done");
        return;
      }
      if (Date.now() > deadline) { setMessage(t("Tiempo de espera agotado. Revisa el módulo Expo.")); setPhase("failed"); return; }
      timer = setTimeout(() => void poll(), POLL);
    };
    timer = setTimeout(() => void poll(), POLL);
    // Changing to the next phase must not cancel what this one already finished.
    return () => { stopped = true; clearTimeout(timer); };
  }, [phase === "running", path]);
  const submit = async () => {
    if (!APP_NAME.test(name.trim())) throw new Error(t("Nombre de app inválido"));
    const data = await send<Creation>("POST", "/api/expo/create-app", { root: dir, name: name.trim(), template }, t("No se pudo iniciar la creación"));
    const target = data?.projectPath ?? data?.path;
    if (data?.status === "error" || !target) throw new Error(data?.message || t("No se pudo iniciar la creación"));
    setPath(target); setPhase("running");
  };
  const makePlan = () => assistant?.(t("Acabo de crear una app Expo / React Native en `{path}` (plantilla {template}). Genera el plan del proyecto en archivos Markdown DENTRO de esa carpeta: `PLAN.md` (objetivo y alcance), `ARQUITECTURA.md` (estructura de carpetas, navegación con expo-router o React Navigation, estado y librerías), `PANTALLAS.md` (pantallas y componentes), `ROADMAP.md` (fases y tareas paso a paso) y `README.md`. El plan debe explicar cómo construir la app con React + Expo. Después ayúdame a implementarla paso a paso. Usa las herramientas de archivos para crear los `.md` y las de Expo del panel (build EAS, dev-client/QR, OTA) cuando haga falta.", { path, template }));
  const footer = phase === "form" ? <DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={t("Crear")} disabled={!name.trim()} />
    : phase === "done" ? <View style={{ flex: 1, gap: 10 }}>
      {plan && assistant ? <Button icon={icon("robot")} label={t("Generar el plan del proyecto (.md) con IA")} onPress={() => { onClose(); makePlan(); }} /> : null}
      <View style={{ flexDirection: "row", gap: 10 }}><Button style={{ flex: 1 }} variant="secondary" label={t("Cerrar")} onPress={onClose} />{module?.openModule ? <Button style={{ flex: 1 }} variant={plan && assistant ? "secondary" : "primary"} label={t("Abrir módulo Expo")} onPress={() => module.openModule!("expo")} /> : null}</View>
    </View> : <Button style={{ flex: 1 }} variant="secondary" label={phase === "failed" ? t("Cerrar") : t("Cerrar (sigue en segundo plano)")} onPress={onClose} />;
  return <FormDrawer visible onClose={onClose} title={t("Crear app Expo")} language={language} footer={footer}>
    <Note>{path || dir}</Note>
    {phase === "form" ? <>
      <Field label={t("Nombre de la app")} hint={t("Solo letras, números, '.', '_' y '-'. Se crea una carpeta con este nombre dentro de la actual.")}><Input value={name} onChangeText={setName} placeholder={t("mi-app")} autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={t("Plantilla")}><Select value={template} onChange={setTemplate} options={[{ value: "default", label: t("Default (recomendado)") }, { value: "blank", label: "Blank" }, { value: "blank-typescript", label: "Blank (TypeScript)" }, { value: "tabs", label: t("Tabs (navegación)") }]} /></Field>
      {assistant ? <View style={{ gap: 4 }}><Checkbox value={plan} onChange={setPlan} label={t("Generar el plan del proyecto (.md) con IA")} /><Note>{t("Al terminar, el asistente IA crea PLAN.md, ARQUITECTURA.md, PANTALLAS.md y ROADMAP.md dentro de la nueva carpeta.")}</Note></View> : null}
      <View style={{ gap: 4 }}><Checkbox value={start} onChange={setStart} label={t("Iniciar servidor de pruebas (QR) al terminar")} /><Note>{t("Levanta Metro con túnel para probar en tu móvil con la app Expo dev-client.")}</Note></View>
    </> : <>
      {phase === "running" ? <Waiting text={t("Creando la app… esto puede tardar varios minutos.")} /> : phase === "failed" ? <Note danger>{message}</Note> : <Text style={{ color: tokens.success, fontWeight: "700" }}>{t("App creada y lista.")}</Text>}
      {phase === "starting" ? <Waiting text={t("Iniciando servidor de pruebas (túnel)…")} /> : null}
      {dev?.url ? <><Text style={{ color: tokens.success }}>{t("Servidor de pruebas listo")}</Text><Text selectable style={{ color: tokens.textSecondary, fontSize: 12 }}>{dev.url}</Text></> : dev ? <Note>{dev.error || t("No se pudo iniciar el servidor de pruebas; inícialo desde el módulo Expo.")}</Note> : null}
      {phase === "done" ? <Note>{t("El proyecto aparece en el módulo Expo, donde puedes generar builds, QR y publicar.")}</Note> : null}
      {log && phase !== "done" ? <Text selectable style={{ color: tokens.textMuted, fontSize: 11, fontFamily: "monospace" }}>{log.slice(-6000)}</Text> : null}
    </>}
  </FormDrawer>;
}

// ── Agents ───────────────────────────────────────────────────────────────────
export type Proposal = { name: string; description?: string; systemPrompt?: string; providerId: string; model?: string; allowedTools?: string[] | null; icon?: string; color?: string; projectPaths?: string[] };
type Draft = Proposal & { on: boolean; tools: string };
/** No tools means no restriction, never an empty list. */
export const agentBody = ({ name, description, systemPrompt, providerId, model, tools, icon: glyph, color, projectPaths }: Draft) => {
  const list = tools.split(/[,\s]+/).filter(Boolean);
  return { name: name.trim(), description: (description ?? "").trim(), systemPrompt: systemPrompt ?? "", providerId, model: model ?? "", allowedTools: list.length ? list : null, icon: glyph, color, projectPaths };
};
const PROVIDERS = ["claude", "codex", "gemini", "deepseek", "grok", "minimax"];

export function ProposeAgentsDrawer({ panelId, token, dir, onClose, notify }: Folder) {
  const { t, tokens, language, read, send } = useFiles(panelId, token);
  const [count, setCount] = useState(""), [provider, setProvider] = useState(""), [drafts, setDrafts] = useState<Draft[]>([]);
  const load = useLoad(() => read<{ agents?: Proposal[] }>("/api/ai/agents/propose-from-folder", undefined, { path: dir, ...(count ? { count: Number(count) } : {}), ...(provider ? { providerId: provider } : {}) }, LONG), [dir]);
  useEffect(() => { if (load.data) setDrafts((load.data.agents ?? []).map(item => ({ ...item, on: true, tools: (item.allowedTools ?? []).join(", ") }))); }, [load.data]);
  const patch = (index: number, change: Partial<Draft>) => setDrafts(old => old.map((item, at) => at === index ? { ...item, ...change } : item));
  const picks = drafts.filter(item => item.on && item.name.trim());
  const submit = async () => {
    let created = 0, reason = "";
    const done = new Set<Draft>();
    for (const item of picks) try { await send("POST", "/api/ai/agents", agentBody(item)); created++; done.add(item); } catch (cause) { reason ||= `${item.name}: ${reasonOf(cause)}`; }
    if (reason) {
      // Those already created leave the list, so a retry does not repeat them.
      setDrafts(old => old.filter(item => !done.has(item)));
      if (created) notify(t("{n} agentes creados", { n: created }));
      throw new Error(reason);
    }
    notify(t("{n} agentes creados", { n: created })); onClose();
  };
  return <FormDrawer visible onClose={onClose} title={t("Proponer agentes IA para la carpeta")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={picks.length ? t("Crear {n} agentes", { n: picks.length }) : t("Crear agentes")} disabled={load.loading || !picks.length} />}>
    <Note>{dir}</Note>
    <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
      <View style={{ flex: 1 }}><Select value={count} onChange={setCount} placeholder={t("Cantidad automática")} options={[{ value: "", label: t("Cantidad automática") }, ...[2, 3, 4, 5, 6].map(value => ({ value: String(value), label: String(value) }))]} /></View>
      <View style={{ flex: 1 }}><Select value={provider} onChange={setProvider} placeholder={t("Proveedor IA")} options={[{ value: "", label: t("Proveedor IA") }, ...PROVIDERS.map(value => ({ value, label: value }))]} /></View>
      <Button variant="secondary" icon={icon("refresh")} label={t("Regenerar")} disabled={load.loading} onPress={() => void load.reload()} />
    </View>
    {load.loading ? <Waiting text={t("Analizando la carpeta y proponiendo agentes…")} /> : load.error ? <Note danger>{load.error}</Note> : !drafts.length ? <Note>{t("No se propusieron agentes para esta carpeta.")}</Note> : <>
      <Note>{t("Revisa y edita los agentes propuestos. Se crearán enlazados a esta carpeta.")}</Note>
      {drafts.map((item, index) => <View key={index} style={{ gap: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 12 }}>
        <Row><Checkbox value={item.on} onChange={on => patch(index, { on })} label={item.name || t("(sin nombre)")} /></Row>
        <Input value={item.name} onChangeText={name => patch(index, { name })} maxLength={80} />
        <Select value={item.providerId} onChange={providerId => patch(index, { providerId })} options={PROVIDERS.map(value => ({ value, label: value }))} />
        <Input value={item.description ?? ""} onChangeText={description => patch(index, { description })} maxLength={500} placeholder={t("Descripción")} />
        <Collapsible title={t("Prompt y herramientas")}>
          <Field label={t("Prompt del sistema")}><Input value={item.systemPrompt ?? ""} onChangeText={systemPrompt => patch(index, { systemPrompt })} multiline /></Field>
          <Field label={t("Herramientas (separadas por coma; vacío = sin restricción)")}><Input value={item.tools} onChangeText={tools => patch(index, { tools })} autoCapitalize="none" autoCorrect={false} /></Field>
        </Collapsible>
      </View>)}
    </>}
  </FormDrawer>;
}
