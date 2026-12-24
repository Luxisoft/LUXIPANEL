import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { IconAction, useModuleText } from "../../../screens/server/module-kit";
import { Ti, type TiName } from "../../../features/app/Ti";
import { localizeServerError } from "../../../lib/server-error-localization";
import type { AssistantProject } from "../../assistant-settings/types";
import { Button } from "../../ui/Button";
import { PanelText as Text } from "../../ui/PanelText";
import { useConfirmation } from "../../ui/useConfirmation";
import { ProjectIcon } from "./ProjectIcon";
import type { ProjectApi } from "./project-api";
import { hierarchyIds, hierarchyRoot, mayReparent, rankForInsertion, sortedSiblings } from "./project-hierarchy";

const mutable = (node: AssistantProject) => node.relation !== "shared";

/** The tree this project belongs to: open, create, order, nest and delete its subprojects. */
export function ProjectHierarchy({ api, project, projects, onReload, onOpen, onCreateChild, onRemoved }: {
  api: ProjectApi; project: AssistantProject; projects: AssistantProject[];
  onReload: () => Promise<AssistantProject[]>; onOpen: (project: AssistantProject) => void; onCreateChild: (parent: AssistantProject) => void; onRemoved: (id: string) => void;
}) {
  const { t, tokens, language } = useModuleText();
  const { askConfirmation, confirmation } = useConfirmation(language);
  const [expanded, setExpanded] = useState<Set<string>>(new Set()), [actions, setActions] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const root = useMemo(() => hierarchyRoot(project, projects), [project, projects]);
  const inTree = useMemo(() => hierarchyIds(root, projects), [root, projects]);
  const byId = useMemo(() => new Map(projects.map(item => [item.id, item])), [projects]);

  const move = async (node: AssistantProject, parent: AssistantProject, beforeId: string | null) => {
    if (busy || beforeId === node.id || !mutable(node) || !mutable(parent) || !mayReparent(node, parent, root, projects)) return;
    setBusy(true); setError("");
    try {
      let rank = rankForInsertion(node, parent.id, beforeId, projects);
      if (rank === null) {
        // The positions are too close together: spread the siblings once.
        const siblings = sortedSiblings(parent.id, projects).filter(item => item.id !== node.id);
        for (const [index, sibling] of siblings.entries()) await api.update(sibling.id, { sortOrder: (index + 1) * 1024 });
        rank = rankForInsertion(node, parent.id, beforeId, await api.list());
      }
      if (rank === null) throw new Error(t("No se pudo calcular la nueva posición."));
      await api.update(node.id, { ...(node.parentId !== parent.id ? { parentId: parent.id } : {}), sortOrder: rank });
      setExpanded(current => new Set(current).add(parent.id));
      await onReload();
    } catch (cause) {
      setError(localizeServerError(cause, language));
      await onReload().catch(() => undefined);
    } finally { setBusy(false); }
  };
  const remove = (node: AssistantProject) => {
    askConfirmation(t("Eliminar proyecto"), t("¿Eliminar {title}? Los chats quedarán en Chats sueltos; el equipo y sus agentes se conservarán.", { title: node.title }), [
      { text: t("Cancelar"), style: "cancel" },
      { text: t("Eliminar"), style: "destructive", onPress: async () => { await api.remove(node.id); onRemoved(node.id); if (node.id !== project.id) await onReload(); } },
    ]);
  };

  const action = (label: string, icon: TiName, enabled: boolean, onPress: () => void, danger = false) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !enabled || busy }} disabled={!enabled || busy} onPress={onPress}
    style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36, paddingHorizontal: 9, borderWidth: 1, borderColor: tokens.border, borderRadius: 6, opacity: enabled && !busy ? 1 : 0.4 }}>
    <Ti name={icon} size={14} color={danger ? tokens.danger : tokens.textMuted} /><Text style={{ color: danger ? tokens.danger : tokens.textSecondary, fontSize: 12 }}>{label}</Text>
  </Pressable>;
  const renderNode = (node: AssistantProject, depth: number): React.ReactNode => {
    const children = sortedSiblings(node.id, projects).filter(item => inTree.has(item.id));
    const parent = node.id === root.id ? undefined : byId.get(node.parentId!), siblings = parent ? sortedSiblings(parent.id, projects) : [];
    const index = siblings.findIndex(item => item.id === node.id), grandparent = parent?.parentId ? byId.get(parent.parentId) : undefined;
    const open = expanded.has(node.id), current = node.id === project.id;
    return <View key={node.id} style={depth ? { marginStart: 14, paddingStart: 8, borderStartWidth: 1, borderColor: tokens.border } : null}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44, marginBottom: 4, paddingHorizontal: 4, borderWidth: 1, borderRadius: 6, borderColor: current ? tokens.brand : tokens.border, backgroundColor: current ? tokens.brandDim : tokens.bgInput }}>
        {children.length ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${t(open ? "Contraer" : "Expandir")} ${node.title}`} onPress={() => setExpanded(value => { const next = new Set(value); if (!next.delete(node.id)) next.add(node.id); return next; })}
          style={{ width: 32, height: 40, alignItems: "center", justifyContent: "center" }}><Ti name={open ? "chevron-down" : "chevron-right"} size={14} color={tokens.textMuted} /></Pressable> : <View style={{ width: 32 }} />}
        <ProjectIcon name={node.icon} size={15} color={tokens.brand} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("Editar {title}", { title: node.title })} disabled={current} onPress={() => onOpen(node)} style={{ flex: 1, minWidth: 0, minHeight: 40, justifyContent: "center", paddingHorizontal: 8 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "500" }}>{node.title}</Text>
        </Pressable>
        <IconAction icon="dots-vertical" label={t("Acciones de {title}", { title: node.title })} onPress={() => setActions(value => value === node.id ? "" : node.id)} />
      </View>
      {actions === node.id ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingBottom: 8, paddingStart: 8 }}>
        {action(t("Crear"), "plus", mutable(node), () => onCreateChild(node))}
        {parent ? <>
          {action(t("Subir"), "arrow-up", mutable(node) && index > 0, () => void move(node, parent, siblings[index - 1].id))}
          {action(t("Bajar"), "arrow-down", mutable(node) && index < siblings.length - 1, () => void move(node, parent, siblings[index + 2]?.id ?? null))}
          {action(t("Anidar"), "arrow-right", mutable(node) && index > 0 && mayReparent(node, siblings[index - 1], root, projects), () => void move(node, siblings[index - 1], null))}
          {action(t("Desanidar"), "arrow-left", mutable(node) && !!grandparent, () => { const peers = sortedSiblings(grandparent!.id, projects); void move(node, grandparent!, peers[peers.findIndex(item => item.id === parent.id) + 1]?.id ?? null); })}
          {action(t("Eliminar"), "trash", mutable(node) && !children.length, () => remove(node), true)}
        </> : null}
      </View> : null}
      {open ? children.map(child => renderNode(child, depth + 1)) : null}
    </View>;
  };

  return <View testID="project-hierarchy" style={{ gap: 10, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 14 }}>
    {confirmation}
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Estructura de proyectos")}</Text>
        <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t("{count} subproyecto(s)", { count: inTree.size - 1 })} · {t("Usa Acciones para ordenar o anidar")}</Text>
      </View>
      <Button size="sm" variant="secondary" label={`+ ${t("Subproyecto")}`} disabled={!mutable(project)} onPress={() => onCreateChild(project)} />
    </View>
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null}
    <View accessibilityLabel={t("Jerarquía de proyectos")}>{renderNode(root, 0)}</View>
  </View>;
}
