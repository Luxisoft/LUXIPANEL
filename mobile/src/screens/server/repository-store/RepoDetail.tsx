// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { HtmlView } from "../../../components/HtmlView";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { Card, Detail, useGet, useTokens } from "../service-bits";
import { absoluteReadme, hasUpdate, type Clone, type Repo } from "./repo-query";

export type CloneAction = "check" | "update" | "unlink";
export function CloneButtons({ clone, busy, onAction }: { clone: Clone; busy: boolean; onAction: (action: CloneAction, clone: Clone) => void }) {
  const button = (action: CloneAction, label: string, primary = false) => <Button key={action} size="sm" variant={primary ? "primary" : "secondary"} disabled={busy} label={nativeText(label)} onPress={() => onAction(action, clone)} />;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{button("check", "Comprobar")}{hasUpdate(clone) ? button("update", "Actualizar", true) : null}{button("unlink", "Desvincular")}</View>;
}
export const repoStatus = (copies: number, saved: boolean) => copies ? nativeText("{count} copias en el servidor", { count: copies }) : nativeText(saved ? "Guardado" : "Repositorio público");

/** Page of one repository: data of GitHub, its copies on this server and its README. */
export function RepoDetail({ panelId, token, name, saved, clones, canGit, busy, onBack, onSave, onClone, onAction }: {
  panelId: string; token: string; name: string; saved: boolean; clones: Clone[]; canGit: boolean; busy: boolean;
  onBack: () => void; onSave: (saved: boolean) => void; onClone: () => void; onAction: (action: CloneAction, clone: Clone) => void;
}) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const [owner, repository] = name.split("/").map(encodeURIComponent);
  const repo = useGet<Repo>(panelId, token, `/api/repository-store/repos/${owner}/${repository}`);
  const readme = useServerResource<{ html?: string; missing?: boolean }>(async () => {
    const response = await callServerApi(panelId, token, "GET", `/api/repository-store/readme?owner=${owner}&name=${repository}`);
    return response.status === 404 || (response.data as { status?: number } | undefined)?.status === 404 ? { ok: true, data: { missing: true } } : response;
  }, [panelId, token, name]);
  const html = useMemo(() => readme.data?.html ? absoluteReadme(readme.data.html, name, repo.data?.default_branch || "main") : "", [readme.data, name, repo.data?.default_branch]);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const title = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{text}</Text>;
  const count = (value?: number) => Number(value ?? 0).toLocaleString(language);
  const date = (value?: string) => value ? new Date(value).toLocaleDateString(language) : "-";
  const grid = (items: [string, string][]) => <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 12 }}>{items.map(([label, value]) => <View key={label} style={{ width: "50%", paddingRight: 8 }}><Detail label={nativeText(label)} value={value} /></View>)}</View>;
  const data = repo.data;
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="ghost" icon={<Ti name="arrow-left" />} label={nativeText("Volver a Store")} onPress={onBack} />
      <Button size="sm" variant={saved ? "secondary" : "primary"} icon={<Ti name="bookmark" />} disabled={busy} label={nativeText(saved ? "Quitar guardado" : "Guardar")} onPress={() => onSave(!saved)} />
      <Button size="sm" variant="secondary" icon={<Ti name="git-branch" />} disabled={!canGit} label={nativeText("Clonar")} onPress={onClone} />
    </View>
    {!canGit ? <Text style={muted}>{nativeText("Requiere permiso Git de Archivos")}</Text> : null}
    {repo.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{nativeText("No se pudo cargar el repositorio solicitado desde GitHub.")}</Text> : null}
    {repo.loading && !data ? <ActivityIndicator color={tokens.brand} /> : null}
    {data ? <>
      <Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}><Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: "600" }}>{data.full_name}</Text><StatusBadge label={repoStatus(clones.length, saved)} /></View>
        <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{data.description || nativeText("Sin descripción")}</Text>
        <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="brand-github" />} label={nativeText("Ver en GitHub")} onPress={() => void Linking.openURL(`https://github.com/${name}`)} />
        {grid([["Estrellas", count(data.stargazers_count)], ["Bifurcaciones", count(data.forks_count)], ["Issues abiertas", count(data.open_issues_count)], ["Observadores", count(data.subscribers_count ?? data.watchers_count)]])}
      </Card>
      <Card>
        {title(nativeText("Información del repositorio"))}
        {grid([["Lenguaje principal", data.language || nativeText("No especificado")], ["Licencia", data.license?.name || nativeText("Sin licencia")], ["Creado", date(data.created_at)], ["Último push", date(data.pushed_at)]])}
        <Text style={muted}>{nativeText("Temas / categorías")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{data.topics?.length ? data.topics.map(topic => <StatusBadge key={topic} label={topic} />) : <Text style={muted}>{nativeText("Sin temas")}</Text>}</View>
      </Card>
      <Card>
        {title(nativeText("Copias en este servidor"))}
        <Text style={muted}>{nativeText("La comprobación consulta Git; desvincular conserva los archivos.")}</Text>
        {!clones.length ? <Text style={muted}>{nativeText("Sin copias registradas para este repositorio.")}</Text> : null}
        {clones.map(clone => <View key={clone.id} style={{ gap: 6, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 10 }}>
          <Text selectable style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12 }}>{clone.path}</Text>
          <Text style={[muted, clone.statusError ? { color: tokens.danger } : null]}>{clone.statusError || (clone.checkedAt ? nativeText("{behind} detrás · {ahead} delante{dirty}", { behind: clone.behind ?? 0, ahead: clone.ahead ?? 0, dirty: clone.dirty ? nativeText(" · cambios locales") : "" }) : nativeText("Sin comprobar"))}</Text>
          <CloneButtons clone={clone} busy={busy} onAction={onAction} />
        </View>)}
      </Card>
      <Card>
        {title("README.md")}
        {readme.loading && !readme.data ? <ActivityIndicator color={tokens.brand} /> : readme.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{readme.error}</Text>
          : !html ? <Text style={muted}>{nativeText("Este repositorio no tiene README.")}</Text> : <HtmlView html={html} tokens={tokens} fontSize={13} copyLabel={nativeText("Copiar")} copiedLabel={nativeText("Copiado")} />}
      </Card>
    </> : null}
  </View>;
}
