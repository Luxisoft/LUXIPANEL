// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View, type TextInputInstance } from "react-native";
import { ConfirmDialog } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useDraftField } from "../../../lib/unsaved-changes";
import { withAlpha } from "../../../theme/colors";
import { EmptyState, IconAction, useModuleText } from "../module-kit";
import { DiffDrawer, type DiffRequest } from "./DiffView";
import { findMatches, lineRange, type Match } from "./files-editor-logic";
import { icon, Note, Row, useAsk, useFiles, type Panel } from "./files-ui";
import { NativeEditorAssistant } from "./NativeEditorAssistant";
import { isDirty, type OpenFile, type OpenFiles } from "./use-open-files";

type Problem = { line?: number; column?: number; message: string };
type Validation = { valid?: boolean; validator?: string; errors?: Problem[] };

/** Tells the workspace that this file has changes to save. */
function DraftMark({ content, saves }: { content: string; saves: number }) {
  const mark = useDraftField(undefined);
  useEffect(() => { mark(content || " "); }, [content, saves]);
  return null;
}

function Toggle({ on, name, text, label, onPress }: { on: boolean; name?: TiName; text?: string; label: string; onPress: () => void }) {
  const { tokens } = useModuleText();
  const color = on ? tokens.brand : tokens.textMuted;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ width: 32, height: 36, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: on ? withAlpha(tokens.brand, 0.14) : "transparent" }}>
    {name ? <Ti name={name} size={16} color={color} /> : <Text style={{ color, fontSize: 12, fontWeight: "700", fontFamily: "monospace" }}>{text}</Text>}
  </Pressable>;
}

export function FilesEditor({ panelId, token, open, visible, canWrite, onClose, onSaved }: Panel & {
  open: OpenFiles; visible: boolean; canWrite: boolean; onClose: () => void; onSaved: () => void;
}) {
  const { t, tokens, language, read, send, attempt, notify, busy, node } = useFiles(panelId, token);
  const assistant = useAsk(panelId, token);
  const file = open.files.find(item => item.path === open.active);
  const [closing, setClosing] = useState<OpenFile | null>(null), [leaving, setLeaving] = useState(false), [diff, setDiff] = useState<DiffRequest | null>(null);
  const [problem, setProblem] = useState<{ file: OpenFile; validator: string; errors: Problem[] } | null>(null), [saves, setSaves] = useState(0);
  const [find, setFind] = useState(""), [options, setOptions] = useState({ matchCase: false, wholeWord: false, regex: false }), [current, setCurrent] = useState(-1);
  const [forced, setForced] = useState<Match | undefined>(), selection = useRef<Match>({ start: 0, end: 0 }), field = useRef<TextInputInstance>(null);
  const content = file?.content ?? "";
  const { matches, invalid } = useMemo(() => findMatches(content, find, options), [content, find, options]);
  const dirty = open.files.filter(isDirty);

  const show = (match?: Match) => {
    if (!match) return;
    selection.current = match;
    setForced(match);
    field.current?.focus();
  };
  // The field keeps moving freely once the match has been shown.
  useEffect(() => { if (!forced) return; const timer = setTimeout(() => setForced(undefined), 250); return () => clearTimeout(timer); }, [forced]);
  useEffect(() => { setCurrent(-1); }, [find, options, open.active]);
  useEffect(() => { selection.current = { start: 0, end: 0 }; }, [open.active]);
  useEffect(() => {
    if (!visible || !file || file.loading || !file.line) return;
    show(lineRange(file.content, file.line));
    open.patch(file.path, { line: undefined });
  }, [visible, file?.path, file?.loading, file?.line]);
  const step = (by: number) => {
    if (!matches.length) return;
    const next = (current < 0 ? (by > 0 ? 0 : matches.length - 1) : current + by + matches.length) % matches.length;
    setCurrent(next); show(matches[next]);
  };

  /** Writes without validating again. */
  const write = async (target: OpenFile) => {
    await send("PUT", "/api/files/write", { path: target.path, content: target.content, encoding: "utf-8" }, t("Error al guardar"));
    open.patch(target.path, { original: target.content });
    setSaves(count => count + 1); onSaved();
  };
  /** False when the syntax check stopped the save; the dialog then says why. */
  const save = async (target: OpenFile) => {
    // A checker that is not available never blocks the save.
    const check = await read<Validation>("/api/files/validate", undefined, { path: target.path, content: target.content }).catch(() => null);
    if (check?.valid === false && check.errors?.length) { open.setActive(target.path); setProblem({ file: target, validator: check.validator ?? "", errors: check.errors }); return false; }
    await write(target);
    return true;
  };
  const exit = () => dirty.length ? setLeaving(true) : onClose();
  const closeTab = (target: OpenFile) => isDirty(target) ? setClosing(target) : open.close(target.path);
  const fix = () => {
    if (!problem || !assistant) return;
    const { file: target, validator, errors } = problem;
    const list = errors.map(item => `- ${item.line ? t("línea {line}: ", { line: item.line }) : ""}${item.message}`).join("\n");
    const text = target.content.length > 8000 ? `${target.content.slice(0, 8000)}\n${t("…(truncado)")}` : target.content;
    setProblem(null); onClose();
    assistant(t("Corrige el siguiente archivo \"{path}\" que falla la validación ({validator}):\n\n{errors}\n\nContenido actual:\n```\n{content}\n```", { path: target.path, validator, errors: list, content: text }));
  };

  return <>
    {dirty.map(item => <DraftMark key={item.path} content={item.content} saves={saves} />)}
    {visible ? <FormDrawer visible onClose={exit} title={t("Archivos abiertos")} language={language} scrollable={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, borderBottomWidth: 1, borderColor: tokens.border }}>
        {open.files.map(item => {
          const on = item.path === open.active;
          return <View key={item.path} style={{ flexDirection: "row", alignItems: "center", maxWidth: 210, borderBottomWidth: 2, borderColor: on ? tokens.brand : "transparent" }}>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={item.name} onPress={() => open.setActive(item.path)} style={{ minHeight: 42, flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 12 }}>
              {isDirty(item) ? <View accessibilityLabel={t("Cambios sin guardar")} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tokens.warning }} /> : null}
              <Text numberOfLines={1} style={{ flexShrink: 1, color: on ? tokens.textPrimary : tokens.textMuted, fontSize: 13 }}>{item.name}</Text>
            </Pressable>
            <IconAction icon="x" label={t("Cerrar {name}", { name: item.name })} onPress={() => closeTab(item)} />
          </View>;
        })}
      </ScrollView>
      {!file ? <EmptyState icon="files" text={t("No hay archivos abiertos")} /> : <View style={{ flex: 1, minHeight: 0, padding: 12, gap: 10 }}>
        <Text numberOfLines={1} ellipsizeMode="head" style={{ color: tokens.textMuted, fontSize: 11 }}>{file.path}</Text>
        {file.loading ? <ActivityIndicator color={tokens.brand} style={{ padding: 32 }} /> : file.error ? <Note danger>{file.error}</Note> : <>
          <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 8, borderColor: invalid ? tokens.danger : tokens.border, paddingLeft: 10 }}>
            <TextInput value={find} onChangeText={setFind} onSubmitEditing={() => step(1)} submitBehavior="submit" placeholder={t("Buscar")} accessibilityLabel={t("Buscar en el archivo")} placeholderTextColor={tokens.textMuted} autoCapitalize="none" autoCorrect={false}
              style={{ flex: 1, minWidth: 50, height: 36, padding: 0, color: tokens.textPrimary, fontSize: 13 }} />
            {find && !invalid ? <Text accessibilityLabel={t("Resultados de búsqueda")} style={{ color: tokens.textMuted, fontSize: 11 }}>{matches.length ? t("{current} de {total}", { current: Math.max(0, current) + 1, total: matches.length }) : t("Sin resultados")}</Text> : null}
            <Toggle on={options.matchCase} name="letter-case" label={t("Distinguir mayúsculas y minúsculas")} onPress={() => setOptions({ ...options, matchCase: !options.matchCase })} />
            <Toggle on={options.wholeWord} text="ab" label={t("Palabra completa")} onPress={() => setOptions({ ...options, wholeWord: !options.wholeWord })} />
            <Toggle on={options.regex} text=".*" label={t("Usar expresión regular")} onPress={() => setOptions({ ...options, regex: !options.regex })} />
            <IconAction icon="chevron-up" label={t("Coincidencia anterior")} disabled={!matches.length} onPress={() => step(-1)} />
            <IconAction icon="chevron-down" label={t("Coincidencia siguiente")} disabled={!matches.length} onPress={() => step(1)} />
          </View>
          <Row end>
            {isDirty(file) ? <Button size="sm" variant="secondary" icon={icon("git-compare")} label={t("Ver diferencias")} onPress={() => setDiff({ title: file.path, before: file.original, after: file.content })} /> : null}
            {canWrite ? <Button size="sm" icon={icon("device-floppy")} label={t("Guardar")} loading={busy} disabled={!isDirty(file)} onPress={() => void attempt(async () => { if (await save(file)) notify(t("Archivo guardado")); })} /> : null}
          </Row>
          <TextInput ref={field} key={file.path} testID="files-editor-text" accessibilityLabel={t("Editor de archivos")} value={file.content} editable={canWrite} multiline scrollEnabled selection={forced}
            onSelectionChange={event => { selection.current = event.nativeEvent.selection; }} onChangeText={text => open.patch(file.path, { content: text })}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} textAlignVertical="top"
            style={{ flex: 1, minHeight: 120, color: tokens.textSecondary, backgroundColor: tokens.bgInput, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10, fontSize: 12, lineHeight: 18, fontFamily: "monospace", writingDirection: "ltr" }} />
          {assistant ? <NativeEditorAssistant key={file.path} panelId={panelId} token={token} path={file.path} content={file.content} selection={() => selection.current} readOnly={!canWrite} onChange={text => open.patch(file.path, { content: text })} /> : null}
        </>}
      </View>}
    </FormDrawer> : null}
    {diff ? <DiffDrawer request={diff} onClose={() => setDiff(null)} /> : null}
    {closing ? <ConfirmDialog visible title={t("Cerrar pestaña")} message={t("\"{name}\" tiene cambios sin guardar. ¿Cerrar de todas formas?", { name: closing.name })} confirmLabel={t("Cerrar")} cancelLabel={t("Cancelar")} onCancel={() => setClosing(null)} onConfirm={() => { open.close(closing.path); setClosing(null); }} /> : null}
    {leaving ? <ConfirmDialog visible danger={false} title={t("Cambios sin guardar")} message={t("Tienes cambios sin guardar. ¿Qué deseas hacer antes de salir del editor?")} confirmLabel={t("Guardar cambios y salir")} cancelLabel={t("Cancelar")} onCancel={() => setLeaving(false)}
      onConfirm={async () => {
        for (const item of dirty) if (!await save(item)) { setLeaving(false); return; }
        setLeaving(false); onClose();
      }}><Button variant="ghost" label={t("Salir sin guardar")} onPress={() => { open.discard(); setLeaving(false); onClose(); }} /></ConfirmDialog> : null}
    {problem ? <FormDrawer visible onClose={() => setProblem(null)} title={t("No se guardó: error de validación")} language={language}>
      <Note>{t("Validador: {validator} · {name}", { validator: problem.validator, name: problem.file.name })}</Note>
      {problem.errors.map((item, index) => <Text key={index} selectable style={{ color: tokens.textSecondary, fontSize: 13 }}>{item.line ? `L${item.line}${item.column ? `:${item.column}` : ""}  ` : ""}{item.message}</Text>)}
      {problem.errors.some(item => item.line) ? <Button variant="secondary" label={t("Ver error")} onPress={() => { const line = problem.errors.find(item => item.line)?.line; setProblem(null); open.patch(problem.file.path, { line }); }} /> : null}
      {assistant ? <Button variant="secondary" icon={icon("robot")} label={t("Corregir con IA")} onPress={fix} /> : null}
      <Button variant="danger" label={t("Guardar de todas formas")} loading={busy} onPress={() => void attempt(async () => { await write(problem.file); setProblem(null); notify(t("Archivo guardado")); })} />
    </FormDrawer> : null}
    {node}
  </>;
}
