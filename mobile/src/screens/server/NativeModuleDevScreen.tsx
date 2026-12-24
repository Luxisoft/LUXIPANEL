// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useMemo, useState } from "react";
import { View } from "react-native";
import { runServerMutation } from "../../hooks/useServerApi";
import { callServerApi } from "../../api/serverApi";
import { ConfirmDialog, InfoBox } from "../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../components/server/ServerDataTable";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { askAssistant } from "../../features/assistant/ask-assistant";
import { Ti, type TiName } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { NativeModuleContext } from "../main/native-module-visibility";
import { NativeModuleDevLogScreen } from "./NativeModuleDevLogScreen";
import { devDate, ManifestCheck, PullRequestDrawer, ReviewBadge, ReviewsDrawer, PreviewToolDrawer, RunDrawer, type RunKind } from "./module-dev/ModuleDrawers";
import { moduleActionApplies, REVIEW, type DevList, type DevModule, type Preview, type ProjectLink } from "./module-dev/module-types";
import { actionIcon, Card, errorOf, listOf, useGet, useNotice, useTokens } from "./service-bits";

type Props = { panelId: string; token: string; onBack: () => void };
type Confirm = { action: "unpublish" | "republish" | "uninstall"; code: string };
const CONFIRMS = {
  unpublish: ["Despublicar módulo", "El módulo {code} pasará a estado inactivo y dejará de estar disponible en el marketplace. Podrás reactivarlo más tarde.", "Módulo despublicado"],
  republish: ["Reactivar módulo", "El módulo {code} volverá a estar público en el marketplace.", "Módulo reactivado"],
  uninstall: ["Desinstalar preview", "¿Desinstalar la preview del módulo {code}?", "Preview desinstalada"],
} as const;

export const devModuleColumns = (): ServerColumn<DevModule>[] => [
  { id: "modulo", header: nativeText("Módulo"), hideable: false, sortable: true, sortValue: row => row.name || row.code, cell: row => row.name || row.code, width: 170 },
  { id: "codigo", header: nativeText("Código"), sortable: true, sortValue: row => row.code, cell: row => row.scope ? `${row.code} · ${row.scope}` : row.code, width: 170 },
  { id: "estado", header: nativeText("Estado"), hideable: false, sortable: true, sortValue: row => row.reviewStatus, cell: row => <ReviewBadge status={row.reviewStatus} />, width: 150 },
  { id: "version", header: nativeText("Versión"), sortable: true, sortValue: row => row.version ?? "", cell: row => row.version ?? "—", width: 80 },
  { id: "actualizado", header: nativeText("Actualizado"), sortable: true, sortValue: row => Date.parse(row.updatedAt ?? "") || 0, cell: row => devDate(row.updatedAt), width: 160 },
];

/** Publishing cycle of the person's marketplace modules. */
function NativeMyModulesScreen({ panelId, token, onBack }: Props) {
  const tokens = useTokens();
  const context = useContext(NativeModuleContext);
  const language = loadSessionState().language;
  const { notify, notice } = useNotice();
  const modules = useGet<DevList>(panelId, token, "/api/module-dev/modules");
  const links = useGet<{ links?: ProjectLink[] }>(panelId, token, "/api/module-dev/links");
  const [tool, setTool] = useState("");
  const previews = useGet<{ previews?: Preview[] }>(panelId, token, "/api/module-dev/preview");
  const [detail, setDetail] = useState<DevModule | null>(null);
  const [run, setRun] = useState<{ kind: RunKind; code: string; projectId: string } | null>(null);
  const [pr, setPr] = useState<{ code: string; prUrl?: string | null; resubmit: boolean } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const items = listOf(modules.data?.modules), projects = listOf(links.data?.links), installed = listOf(previews.data?.previews);
  const market = modules.data?.marketplaceAvailable !== false;
  const all = [modules, links, previews];
  const reload = async () => { await Promise.all(all.map(resource => resource.reload())); };
  const linkOf = (code: string) => projects.find(link => link.moduleId === code);

  const ask = (prompt: string) => {
    context?.openModule?.("assistant");
    void askAssistant(panelId, token, prompt, "prefill").catch(cause => notify(cause instanceof Error ? cause.message : nativeText("La operación falló"), true));
  };
  const act = (action: string, code: string) => {
    const module = items.find(item => item.code === code), link = linkOf(code);
    if (["submit", "resubmit", "unpublish", "republish"].includes(action)) {
      if (!market) return notify(nativeText("La publicación en el marketplace no está disponible en este panel local."), true);
      if (modules.data?.stale) return notify(nativeText("La información del marketplace está desactualizada. Actualiza antes de cambiar el estado del módulo."), true);
    }
    if (action === "detail" && module) setDetail(module);
    else if (action === "chat") ask(nativeText('Estoy trabajando en mi módulo del marketplace "{code}" desde la página Dev de módulos de LUXIPANEL. Ejecuta /mod estado, cuéntame en qué estado está "{code}" y qué paso del ciclo sigue.', { code }));
    else if (action === "submit" || action === "resubmit") setPr({ code, prUrl: module?.prUrl, resubmit: action === "resubmit" });
    else if (action === "unpublish" || action === "republish") setConfirm({ action, code });
    else if (link) setRun({ kind: action as RunKind, code, projectId: link.projectId });
    else notify(nativeText("Requiere un proyecto del asistente vinculado a este módulo."), true);
  };
  const columns = useMemo(devModuleColumns, [language]);
  const filters = useMemo<ServerFilter<DevModule>[]>(() => [
    { id: "name", kind: "search", placeholder: nativeText("Buscar módulo…"), match: (row, query) => (row.name || row.code).toLowerCase().includes(query) },
    { id: "estado", kind: "select", placeholder: nativeText("Estado"), options: Object.entries(REVIEW).map(([value, [label]]) => ({ value, label: nativeText(label) })), match: (row, value) => row.reviewStatus === value },
  ], [language]);
  const linked = projects.map(link => link.moduleId).join("\n");
  const actions = useMemo(() => ([
    ["detail", "Detalle", "list-details"], ["chat", "Abrir en el asistente", "robot"], ["resubmit", "Reenviar", "send"], ["checks", "Validar", "checklist"], ["test", "Probar tests", "flask"],
    ["preview", "Instalar preview", "package-import"], ["republish", "Reactivar", "rocket"], ["unpublish", "Despublicar", "eye-off"],
  ] as [string, string, TiName][]).filter(([id]) => id !== "chat" || !!context?.openModule).map(([id, label, icon]): ServerRowAction<DevModule> => ({
    id, label: nativeText(label), icon: actionIcon(icon), danger: id === "unpublish", applies: row => moduleActionApplies(id, row, linked.split("\n").includes(row.code)),
  })), [language, linked, !!context?.openModule]);

  const block = (title: string, hint: string, empty: string, loading: boolean, rows: React.ReactNode[]) => <View style={{ gap: 10 }}>
    <View style={{ gap: 2 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText(title)}</Text><Text style={muted}>{nativeText(hint)}</Text></View>
    {rows.length ? rows : <Text style={[muted, { paddingVertical: 14 }]}>{nativeText(loading ? "Cargando módulos…" : empty)}</Text>}
  </View>;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const button = (action: string, code: string, label: string, icon: TiName, primary = false) => <Button key={action} size="sm" variant={primary ? "primary" : "secondary"} icon={<Ti name={icon} />} label={nativeText(label)} onPress={() => act(action, code)} />;
  const project = (link: ProjectLink) => {
    const module = items.find(item => item.code === link.moduleId);
    const steps: [string, boolean][] = [["Proyecto vinculado", true], ["Validar manifest", false], ["Ejecutar tests", false], ["Vista previa", installed.some(item => item.moduleId === link.moduleId)], ["Enviado", !!module]];
    return <Card key={`${link.projectId}:${link.moduleId}`}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}><Text style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 13 }}>{link.moduleId}</Text>
        {module ? <ReviewBadge status={module.reviewStatus} /> : <StatusBadge label={nativeText("Sin enviar")} />}<Text style={[muted, { marginLeft: "auto" }]}>{link.provider ?? ""}</Text></View>
      <Text style={muted}>{`${nativeText("Proyecto")}: ${link.projectId} · ${nativeText("Ruta")}: ${link.projectPath ?? "—"}`}</Text>
      <View accessibilityLabel={nativeText("Preparación del módulo")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{steps.map(([label, done], index) => <StatusBadge key={label} tone={done ? "success" : "neutral"} label={`${index + 1}. ${nativeText(label)}${done ? " ✓" : ""}`} />)}</View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {!module && market ? button("submit", link.moduleId, "Enviar", "send", true) : null}
        {button("checks", link.moduleId, "Validar", "checklist")}{button("test", link.moduleId, "Probar tests", "flask")}{button("preview", link.moduleId, "Instalar preview", "package-import")}
        {context?.openModule ? button("chat", link.moduleId, "Abrir en el asistente", "robot") : null}
      </View>
    </Card>;
  };
  const flow = <View style={{ gap: 10 }}>
    <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText("Flujo de publicación")}</Text>
    <Text style={muted}>{nativeText("Antes de enviar: vincula un proyecto, valida el manifiesto, ejecuta las pruebas e instala una versión preliminar para revisarla.")}</Text>
    {context?.openModule ? [["assistant", "Abrir proyectos del asistente"], ["codebase-graph", "Explorar grafo del código"], ["files", "Abrir archivos del módulo"]].map(([id, label]) => <Button key={id} size="sm" variant="secondary" label={nativeText(label)} onPress={() => context.openModule?.(id)} />) : null}
    <ManifestCheck panelId={panelId} token={token} />
  </View>;
  return <>
    <ServerModuleScreen title={nativeText("Mis módulos")} onBack={onBack} settingsPages={[{ key: "flow", label: nativeText("Flujo de publicación"), content: flow }]}
      action={context?.openModule ? { label: nativeText("Crear módulo con el asistente"), icon: <Ti name="robot" />, onPress: () => ask(nativeText("Quiero crear un módulo del marketplace de LUXIPANEL. Empieza por /mod vincular <slug-del-módulo> (elige conmigo un slug válido: ^[a-z][a-z0-9-]{2,38}$) y sigue el guion de alta para recoger los metadatos del módulo.")) } : null}
      error={all.find(resource => resource.error)?.error} guardCode={all.find(resource => resource.guardCode)?.guardCode} onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={all.some(resource => resource.loading)}>
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-end" }} icon={<Ti name="refresh" />} label={nativeText("Recargar")} onPress={() => void reload()} />
      {!market ? <InfoBox>{nativeText("Este panel funciona en modo local. Puedes vincular proyectos, validar módulos, ejecutar tests e instalar previews. La publicación en el marketplace requiere vincular el panel a LP.")}</InfoBox> : null}
      {modules.data?.stale ? <InfoBox tone="warn">{`${nativeText("Datos en caché — el servidor de licencias no responde.")} (${nativeText("Última actualización")}: ${devDate(modules.data.fetchedAt)})`}</InfoBox> : null}
      <ServerDataTable settingsId="modules" title={nativeText("Mis módulos")} rows={items} rowKey={row => row.code} rowName={row => row.name || row.code} loading={modules.loading} columns={columns} filters={filters} rowActions={actions} onRowAction={(id, row) => act(id, row.code)} />
      {block("Vínculos del asistente", "Proyectos del asistente vinculados a un módulo del marketplace en este servidor.", "Ningún proyecto vinculado todavía. Usa /mod vincular <slug> en el asistente.", links.loading, projects.map(project))}
      {block("Previews instaladas", "Módulos vendorizados en modo preview: visibles e invocables solo por ti.", "No hay previews instaladas.", previews.loading, installed.map(preview => <Card key={preview.moduleId}>
        <Text style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 13 }}>{preview.moduleId}</Text>
        <Text style={muted}>{`${preview.projectId ? `${nativeText("Proyecto")}: ${preview.projectId} · ` : ""}${nativeText("Instalada")}: ${devDate(preview.installedAt)}`}</Text>
        <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="flask" />} label={nativeText("Probar herramienta")} onPress={() => setTool(preview.moduleId)} />
        <Button size="sm" variant="danger" style={{ alignSelf: "flex-start" }} icon={<Ti name="trash" />} label={nativeText("Desinstalar preview")} onPress={() => setConfirm({ action: "uninstall", code: preview.moduleId })} />
      </Card>))}
      {detail ? <ReviewsDrawer panelId={panelId} token={token} module={detail} onClose={() => setDetail(null)} /> : null}
      {tool ? <PreviewToolDrawer panelId={panelId} token={token} moduleId={tool} onClose={() => setTool("")} /> : null}
      {run ? <RunDrawer panelId={panelId} token={token} {...run} onClose={() => setRun(null)} onInstalled={() => { notify(nativeText("Preview instalada")); void previews.reload(); }} /> : null}
      {pr ? <PullRequestDrawer panelId={panelId} token={token} {...pr} onClose={() => setPr(null)} onSent={() => { notify(nativeText(pr.resubmit ? "Módulo reenviado a revisión" : "Módulo enviado a revisión")); setPr(null); void reload(); }} /> : null}
      <ConfirmDialog visible={!!confirm} danger={confirm?.action !== "republish"} title={confirm ? nativeText(CONFIRMS[confirm.action][0]) : ""} message={confirm ? nativeText(CONFIRMS[confirm.action][1], { code: confirm.code }) : ""}
        confirmLabel={nativeText(confirm?.action === "uninstall" ? "Desinstalar" : "Confirmar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          const { action, code } = confirm!;
          const result = await runServerMutation(panelId, token, () => action === "uninstall" ? callServerApi(panelId, token, "POST", "/api/module-dev/preview/uninstall", { moduleId: code }) : callServerApi(panelId, token, "POST", `/api/module-dev/modules/${encodeURIComponent(code)}/${action}`));
          if (!result.ok) throw errorOf(result.error, "La operación falló");
          setConfirm(null); notify(nativeText(CONFIRMS[action][2])); void reload();
        }} />
    </ServerModuleScreen>
    {notice}
  </>;
}

export function NativeModuleDevScreen(props: Props) {
  return useContext(NativeModuleContext)?.selectedView === "logs" ? <NativeModuleDevLogScreen {...props} /> : <NativeMyModulesScreen {...props} />;
}
