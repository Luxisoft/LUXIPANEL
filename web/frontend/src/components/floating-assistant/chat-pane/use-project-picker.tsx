// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useMemo } from "react";
import { formatAssistantMessage } from "../i18n";
import { LOOSE_GROUP_ID } from "../conversation-grouping";
import { useChatProjectVisibility, visibleChatProjects } from "../chat-project-visibility";
import { projectLocation } from "./project-location";
import type { PromptBarPicker } from "./reactbits/PromptBar";
import type { ChatPaneVM } from "./use-chat-pane";

/** Left workspace menu that hosts the active chat's history and project selector. */
export function assistantMenuTarget(active: boolean | undefined): HTMLElement | null {
  return active && typeof document !== "undefined" ? document.getElementById("server-rail-assistant-nav") : null;
}

/** Project selector shared by the left menu and, where there is no menu, the composer. */
export function useProjectPicker(vm: ChatPaneVM) {
  const { ct, currentProjectId, looseTreeActions, projects, setModalProject } = vm;
  const { hiddenIds: hiddenProjectIds } = useChatProjectVisibility();
  const selectedRootProject = useMemo(() => {
    const byId = new Map(projects.map((project) => [project.id, project]));
    let project = currentProjectId ? byId.get(currentProjectId) : undefined;
    const seen = new Set<string>();
    while (project?.parentId) {
      if (seen.has(project.id)) return null;
      seen.add(project.id);
      project = byId.get(project.parentId);
    }
    return project ?? null;
  }, [currentProjectId, projects]);
  const rootProjects = visibleChatProjects(projects, hiddenProjectIds, selectedRootProject?.id);
  const picker: PromptBarPicker = {
    key: "project", label: ct.projects?.heading ?? "Proyecto",
    value: currentProjectId ?? LOOSE_GROUP_ID,
    icon: <i className="ti ti-folder text-sm opacity-80" aria-hidden />,
    options: [
      { key: LOOSE_GROUP_ID, name: ct.looseChats ?? "Chats sueltos" },
      ...(currentProjectId && currentProjectId !== selectedRootProject?.id ? [{
        key: currentProjectId,
        name: projectLocation(currentProjectId, projects).join(" / "),
      }] : []),
      ...rootProjects.map(project => ({ key: project.id, name: project.title })),
    ],
    onChange: key => {
      const nextId = key === LOOSE_GROUP_ID ? null : key;
      if (nextId === currentProjectId) return;
      if (nextId) looseTreeActions.onNewProjectChat(nextId);
      else looseTreeActions.onNewLoose();
    },
    action: selectedRootProject ? {
      label: formatAssistantMessage(ct.editProjectNamed ?? "Editar {title}", { title: selectedRootProject.title }),
      icon: <i className="ti ti-pencil text-sm" aria-hidden />,
      onSelect: () => setModalProject(selectedRootProject),
    } : undefined,
  };
  return { picker, selectedRootProject };
}
