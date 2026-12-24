// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import { getDirect } from "../../../api/serverApi";
import { DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { EmptyState, Pager, usePages } from "../module-kit";
import { icon, Note, Row, useFiles, useLoad, type Panel } from "./files-ui";
import { baseName } from "./files-types";

type Project = { name?: string; path: string; url?: string; branch?: string; lastCommit?: string; description?: string };
export type AiProject = { id: string; title: string; relation?: string; fileProjectRef?: { targetId: string; path: string } | null };
const hostIcon = (url = ""): TiName => /github\.com/i.test(url) ? "brand-github" : /gitlab\./i.test(url) ? "brand-gitlab" : /bitbucket\./i.test(url) ? "brand-bitbucket" : "git-branch";
/** The project already linked to the folder, or those that can receive it. */
export function linkOptions(projects: AiProject[], targetId: string, path: string) {
  return { linked: projects.find(item => item.fileProjectRef?.targetId === targetId && item.fileProjectRef.path === path), eligible: projects.filter(item => item.relation !== "shared" && !item.fileProjectRef) };
}

export function FilesProjects({ panelId, token, onOpen, onBack }: Panel & { onOpen: (path: string) => void; onBack: () => void }) {
  const { t, tokens, language, read, send, attempt, notify, busy, node } = useFiles(panelId, token);
  const module = useContext(NativeModuleContext);
  const list = useLoad(async () => { const data = await read<Project[]>("/api/files/projects", t("Error al cargar proyectos.")); return Array.isArray(data) ? data : []; }, []);
  const [link, setLink] = useState<{ project: Project; eligible: AiProject[] } | null>(null), [target, setTarget] = useState(""), creationKey = useRef("");
  const projects = list.data ?? [], pages = usePages(projects, 20), targetId = getDirect(panelId)?.targetId ?? "local";
  const scan = () => void attempt(async () => {
    const result = await send<Project[]>("POST", "/api/files/scan-projects", {}, t("Error al escanear proyectos"), 10 * 60_000);
    const count = Array.isArray(result) ? result.length : 0;
    if (Array.isArray(result)) list.setData(result);
    notify(count === 1 ? t("Se encontró {count} proyecto", { count }) : t("Se encontraron {count} proyectos", { count }));
  });
  const connect = (project: Project) => void attempt(async () => {
    const data = await read<{ projects?: AiProject[] }>("/api/ai/projects", t("No se pudieron cargar los proyectos IA."));
    const { linked, eligible } = linkOptions(data?.projects ?? [], targetId, project.path);
    if (linked) { module?.openModule?.("assistant"); return; }
    creationKey.current = randomUUID();
    setTarget(""); setLink({ project, eligible });
  });
  const save = async () => {
    if (!link) return;
    const { project } = link, fileProjectRef = { targetId, path: project.path }, failure = t("No se pudo vincular el proyecto.");
    await (target ? send("PATCH", `/api/ai/projects/${encodeURIComponent(target)}`, { fileProjectRef }, failure)
      : send("POST", "/api/ai/projects", { title: project.name || baseName(project.path), icon: "Folder", path: project.path, instructions: "", provider: "claude", fileProjectRef, creationKey: creationKey.current }, failure));
    setLink(null); module?.openModule?.("assistant");
  };
  return <View style={{ gap: 12, padding: 12 }}>
    <Row><Button size="sm" variant="ghost" icon={icon("arrow-left")} label={t("Volver")} onPress={onBack} />
      <Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{projects.length === 1 ? t("{n} proyecto", { n: 1 }) : projects.length ? t("{n} proyectos", { n: projects.length }) : ""}</Text>
      {projects.length ? <Button size="sm" variant="secondary" icon={icon("refresh")} label={t("Reescanear")} loading={busy} onPress={scan} /> : null}</Row>
    {list.error ? <Note danger>{list.error}</Note> : null}
    {!list.data ? list.loading ? <View style={{ alignItems: "center", gap: 10, padding: 28 }}><ActivityIndicator color={tokens.brand} /><Note>{t("Escaneando proyectos en el servidor...")}</Note></View> : null
      : !projects.length ? <View style={{ gap: 12, alignItems: "center" }}><EmptyState icon="git-branch" text={t("No se encontraron proyectos en este servidor.")} /><Button label={t("Escanear proyectos")} loading={busy} onPress={scan} /></View>
      : pages.slice.map(project => <View key={project.path} style={{ gap: 8, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Ti name={hostIcon(project.url)} size={18} color={tokens.textMuted} /><Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{project.name || baseName(project.path)}</Text></View>
        {project.url ? <Pressable accessibilityRole="link" onPress={() => { if (/^https?:\/\//.test(project.url!)) void Linking.openURL(project.url!); }}><Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{project.url.replace(/^https?:\/\//, "")}</Text></Pressable> : <Note>{t("Repositorio local")}</Note>}
        {project.description?.trim() ? <Text numberOfLines={2} style={{ color: tokens.textSecondary, fontSize: 12 }}>{project.description}</Text> : null}
        <Row>{project.branch ? <><Ti name="git-branch" size={13} color={tokens.textMuted} /><Note>{project.branch}</Note></> : null}{project.lastCommit ? <><Ti name="history" size={13} color={tokens.textMuted} /><Note>{project.lastCommit.split(" ")[0]}</Note></> : null}</Row>
        <Button size="sm" variant="secondary" icon={icon("folder")} label={t("Abrir carpeta")} onPress={() => onOpen(project.path)} />
        {module?.canAsk && module.openModule ? <Button size="sm" variant="ghost" icon={icon("robot")} label={t("Vincular / abrir en Agentes IA")} disabled={busy} onPress={() => connect(project)} /> : null}
      </View>)}
    <Pager {...pages} />
    {link ? <FormDrawer visible onClose={() => setLink(null)} title={t("Vincular proyecto con Agentes IA")} language={language} footer={<DialogFooter onCancel={() => setLink(null)} cancelLabel={t("Cancelar")} onSubmit={save} submitLabel={t("Vincular y abrir")} />}>
      <Note>{link.project.path}</Note>
      <Field label={t("Proyecto IA")} hint={t("Se vinculará esta carpeta del servidor. El directorio de trabajo de un proyecto IA existente permanecerá igual.")}><Select value={target} onChange={setTarget} placeholder={t("Crear proyecto IA nuevo")} options={[{ value: "", label: t("Crear proyecto IA nuevo") }, ...link.eligible.map(item => ({ value: item.id, label: item.title }))]} /></Field>
    </FormDrawer> : null}
    {node}
  </View>;
}
