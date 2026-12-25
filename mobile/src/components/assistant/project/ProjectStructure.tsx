import { DrawerScroll } from "../../ui/DrawerScroll";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useModuleText } from "../../../screens/server/module-kit";
import { DiffDrawer } from "../../../screens/server/files/DiffView";
import { Ti } from "../../../features/app/Ti";
import { localizeServerError } from "../../../lib/server-error-localization";
import { PROVIDER_META, PROVIDER_ORDER, ProviderIcon } from "../../ProviderIcon";
import { CodeInput } from "../../server/CodeBlock";
import { Checkbox, DialogFooter } from "../../server/Form";
import { Button } from "../../ui/Button";
import { FormDrawer } from "../../ui/FormDrawer";
import { FormSheet } from "../../ui/FormSheet";
import { PanelText as Text } from "../../ui/PanelText";
import type { AssistantConfig, AssistantProviderId } from "../../assistant-settings/types";
import { userRequest } from "../../../api/serverUserApi";
import type { ProjectApi, Structure, StructureNode } from "./project-api";

type TreeNode = { name: string; rel: string; status?: StructureNode; children: TreeNode[] };
/** Nodes by folder; a folder that only holds other nodes has no status of its own. */
export function structureTree(nodes: StructureNode[]): TreeNode[] {
  const roots: TreeNode[] = [], byRel = new Map<string, TreeNode>();
  for (const status of nodes) {
    let siblings = roots, rel = "";
    for (const name of status.rel.replace(/\/+$/, "").split("/")) {
      rel = rel ? `${rel}/${name}` : name;
      let node = byRel.get(rel);
      if (!node) { node = { name, rel, children: [] }; byRel.set(rel, node); siblings.push(node); }
      siblings = node.children;
      if (rel === status.rel.replace(/\/+$/, "")) node.status = status;
    }
  }
  return roots;
}

/** Documents the provider reads in the project folder: create the missing ones and edit the rest. */
export function ProjectStructure({ api, projectId }: { api: ProjectApi; projectId: string }) {
  const { t, tokens, language } = useModuleText();
  const [structure, setStructure] = useState<Structure | null>(null), [selected, setSelected] = useState<Set<string>>(new Set()), [closed, setClosed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState(""), [editing, setEditing] = useState("");
  const load = async () => {
    setError("");
    try { const next = await api.structure(projectId); setStructure(next); setSelected(new Set(next.nodes.filter(node => !node.present && node.core).map(node => node.rel))); }
    catch (cause) { setError(localizeServerError(cause, language)); }
  };
  useEffect(() => { void load(); }, [projectId]);
  const tree = useMemo(() => structureTree(structure?.nodes ?? []), [structure]);
  const missing = structure?.nodes.filter(node => !node.present) ?? [];
  const create = async () => {
    setBusy(true); setError(""); setNotice("");
    try { const { created } = await api.scaffold(projectId, [...selected]); await load(); setNotice(created.length ? t("Creados {count} elemento(s).", { count: created.length }) : t("Nada que crear (ya existian).")); }
    catch (cause) { setError(localizeServerError(cause, language)); }
    finally { setBusy(false); }
  };
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const failure = error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null;
  if (!structure) return <View style={{ padding: 24, gap: 12, alignItems: "center" }}>{failure ? <>{failure}<Button size="sm" variant="secondary" label={t("Reintentar")} onPress={() => void load()} /></> : <><ActivityIndicator color={tokens.brand} /><Text style={muted}>{t("Analizando estructura...")}</Text></>}</View>;

  const toggle = (node: TreeNode) => {
    const rels: string[] = [];
    const collect = (item: TreeNode) => { if (item.status && !item.status.present) rels.push(item.rel); item.children.forEach(collect); };
    collect(node);
    setSelected(current => { const next = new Set(current), all = rels.every(rel => next.has(rel)); for (const rel of rels) if (all) next.delete(rel); else next.add(rel); return next; });
  };
  const row = (node: TreeNode, depth: number): React.ReactNode => {
    const { status } = node, folder = status ? status.type === "dir" : node.children.length > 0, open = !closed.has(node.rel);
    return <React.Fragment key={node.rel}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingEnd: 8, paddingStart: 6 + depth * 14, opacity: status && !status.present ? 0.75 : 1 }}>
        {folder && node.children.length ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${t(open ? "Contraer" : "Expandir")} ${node.name}`} hitSlop={8} onPress={() => setClosed(current => { const next = new Set(current); if (!next.delete(node.rel)) next.add(node.rel); return next; })}>
          <Ti name={open ? "chevron-down" : "chevron-right"} size={14} color={tokens.textMuted} /></Pressable> : <View style={{ width: 14 }} />}
        <Ti name={folder ? "folder" : "file-text"} size={15} color={folder ? tokens.brand : tokens.textMuted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 12, writingDirection: "ltr" }}>{node.name}{folder ? "/" : ""}</Text>
          {status?.description ? <Text numberOfLines={1} style={{ ...muted, fontSize: 10 }}>{t(status.description)}</Text> : null}
        </View>
        {!status ? null : !status.present ? <Checkbox label={t("crear")} value={selected.has(node.rel)} onChange={() => toggle(node)} />
          : folder ? <Ti name="check" size={14} color={tokens.success} /> : <Button size="sm" variant="ghost" label={t("Editar")} onPress={() => { setNotice(""); setEditing(node.rel); }} />}
      </View>
      {folder && open ? node.children.map(child => row(child, depth + 1)) : null}
    </React.Fragment>;
  };
  return <DrawerScroll contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }} nestedScrollEnabled>
    <Text style={muted}>{t(structure.hint)}</Text>
    <Text selectable style={muted}>{t("Directorio")}: {structure.path}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <Text style={{ ...muted, fontWeight: "600" }}>{t("Estructura · {count} por crear", { count: missing.length })}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {missing.length ? <Button size="sm" variant="secondary" label={t("Marcar faltantes")} onPress={() => setSelected(new Set(missing.map(node => node.rel)))} /> : null}
        <Button size="sm" label={busy ? t("Creando...") : t("Crear ({count})", { count: selected.size })} loading={busy} disabled={!selected.size} onPress={() => void create()} />
      </View>
    </View>
    {notice ? <Text style={{ color: tokens.success, fontSize: 12 }}>{notice}</Text> : null}
    {failure}
    <View style={{ borderWidth: 1, borderColor: tokens.border, borderRadius: 8, paddingVertical: 4 }}>{tree.map(node => row(node, 0))}</View>
    {editing ? <StructureEditor api={api} projectId={projectId} rel={editing} onClose={() => setEditing("")} onSaved={() => { setNotice(t("Guardado {rel}.", { rel: editing })); setEditing(""); void load(); }} /> : null}
  </DrawerScroll>;
}

function StructureEditor({ api, projectId, rel, onClose, onSaved }: { api: ProjectApi; projectId: string; rel: string; onClose: () => void; onSaved: () => void }) {
  const { t, tokens, language } = useModuleText();
  const [original, setOriginal] = useState<string | null>(null), [content, setContent] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [improving, setImproving] = useState(false), [diff, setDiff] = useState(false), [providers, setProviders] = useState<AssistantProviderId[] | null>(null);
  const live = React.useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const fail = (cause: unknown) => { if (live.current) setError(localizeServerError(cause, language)); };
  const read = () => { setError(""); void api.readFile(projectId, rel).then(text => { if (live.current) { setOriginal(text); setContent(text); } }, fail); };
  useEffect(read, []);
  const improve = async (providerId: string) => {
    setProviders(null); setImproving(true); setError(""); setNotice("");
    try {
      const improved = await api.improve(projectId, rel, content, providerId);
      if (!live.current) return;
      if (improved.trim() && improved !== content) { setContent(improved); setDiff(true); setNotice(t("Mejorado con IA. Revisa el diff y pulsa Guardar si te convence.")); }
      else setNotice(t("La IA no propuso cambios."));
    } catch (cause) { fail(cause); }
    finally { if (live.current) setImproving(false); }
  };
  const chooseProvider = async () => {
    setError("");
    try {
      const { config } = await userRequest<{ config: AssistantConfig }>(api.panelId, "GET", "/api/ai/config");
      const saved = config.providers as Record<string, { active?: boolean } | undefined>, active = PROVIDER_ORDER.filter(id => saved?.[id]?.active);
      if (!live.current) return;
      if (!active.length) setError(t("No hay ningun proveedor de IA activo. Activalo en Proveedores."));
      else if (active.length === 1) await improve(active[0]);
      else setProviders(active);
    } catch (cause) { fail(cause); }
  };
  const download = async () => {
    const uri = `${FileSystem.cacheDirectory}${rel.split("/").pop()}`;
    try { await FileSystem.writeAsStringAsync(uri, content); await Sharing.shareAsync(uri); } catch (cause) { fail(cause); }
    finally { await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined); }
  };
  const waiting = original === null;
  return <FormDrawer visible onClose={onClose} title={rel} language={language}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} disabled={waiting || improving} onSubmit={async () => { await api.writeFile(projectId, rel, content); onSaved(); }} />}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="secondary" label={t("Copiar")} icon={<Ti name="copy" size={14} color={tokens.textSecondary} />} disabled={waiting} onPress={() => void Clipboard.setStringAsync(content).then(() => setNotice(t("Copiado")))} />
      <Button size="sm" variant="secondary" label={t("Descargar")} icon={<Ti name="download" size={14} color={tokens.textSecondary} />} disabled={waiting} onPress={() => void download()} />
      <Button size="sm" variant="secondary" label={t("Diff")} icon={<Ti name="git-compare" size={14} color={tokens.textSecondary} />} disabled={waiting} onPress={() => setDiff(true)} />
      <Button size="sm" variant="secondary" label={t(improving ? "Mejorando..." : "Mejorar con IA")} icon={<Ti name="sparkles" size={14} color={tokens.brand} />} loading={improving} disabled={waiting} onPress={() => void chooseProvider()} />
    </View>
    {notice ? <Text style={{ color: tokens.success, fontSize: 12 }}>{notice}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null}
    {waiting ? error ? <Button size="sm" variant="secondary" label={t("Reintentar")} onPress={read} /> : <ActivityIndicator color={tokens.brand} /> : <CodeInput value={content} onChangeText={setContent} label={rel} minHeight={360} />}
    {diff ? <DiffDrawer request={{ title: rel, before: original ?? "", after: content }} onClose={() => setDiff(false)} /> : null}
    <FormSheet visible={!!providers} onClose={() => setProviders(null)} title={t("Elige el proveedor de IA")} language={language}>
      <View style={{ padding: 16, gap: 8 }}>{providers?.map(id => <Button key={id} variant="secondary" label={PROVIDER_META[id].label} icon={<ProviderIcon id={id} size={16} />} onPress={() => void improve(id)} />)}</View>
    </FormSheet>
  </FormDrawer>;
}
