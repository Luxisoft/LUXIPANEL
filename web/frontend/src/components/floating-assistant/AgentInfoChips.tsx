// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import type { ReactNode } from "react";
import { ProviderIcon } from "./ProviderIcon";
import { formatAssistantMessage, useAssistantI18n } from "./i18n";
import {
  PROVIDER_META,
  PROVIDER_ORDER,
  type AssistantAgent,
  type AssistantAgentRole,
  type AssistantProviderId,
} from "./assistant-api";

const PROVIDER_ID_SET = new Set<string>(PROVIDER_ORDER);
function isProviderId(p: string | null | undefined): p is AssistantProviderId {
  return !!p && PROVIDER_ID_SET.has(p);
}

/** i18n slice used by the agent info chips (role / provider+model). All keys
 *  degrade to an inline Spanish fallback so the chips never render an empty
 *  tooltip even before the locale bundle merges in. */
function useAgentInfoI18n() {
  const i18n = useAssistantI18n() as ReturnType<typeof useAssistantI18n> & {
    agentInfo?: Partial<{
      roleLabel: string;
      roleTooltip: string;
      projectLabel: string;
      projectTooltip: string;
    }>;
  };
  const a = i18n.agentInfo ?? {};
  return {
    roleLabel: a.roleLabel ?? "Rol",
    roleTooltip: a.roleTooltip ?? "Rol del agente: {role}",
    projectLabel: a.projectLabel ?? "Proyecto",
    projectTooltip: a.projectTooltip ?? "Proyecto: {project}",
  };
}

/**
 * RoleChip — compact violet pill showing an agent's assigned role. Renders
 * nothing when the agent has no role (so a role-less agent shows no empty chip).
 * The `title` tooltip carries the role description (or a generic label) so the
 * pill stays terse while the full meaning is one hover away.
 */
export function RoleChip({
  role,
  className,
}: {
  role: AssistantAgentRole | null | undefined;
  className?: string;
}) {
  const t = useAgentInfoI18n();
  if (!role) return null;
  const tooltip = role.description?.trim()
    ? `${formatAssistantMessage(t.roleTooltip, { role: role.name })} — ${role.description.trim()}`
    : formatAssistantMessage(t.roleTooltip, { role: role.name });
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-medium text-violet-600 dark:text-violet-400 ${className ?? ""}`}
      title={tooltip}
    >
      <i className="ti ti-user-star text-[9px]" aria-hidden></i>
      <span className="truncate">{role.name}</span>
    </span>
  );
}

/**
 * ProjectChip — discreet folder badge naming the project an agent belongs to.
 * Meant ONLY for a team/project leader (the additive `agent.project` contract is
 * populated server-side just for leaders). Consumed defensively: renders nothing
 * when there is no project name yet, so it never breaks if the backend hasn't
 * started emitting the field. Mirrors the terse pill chrome of `RoleChip` so it sits cleanly on the agent's name row.
 */
export function ProjectChip({
  project,
  className,
}: {
  project?: { id: string; name: string } | null;
  className?: string;
}) {
  const t = useAgentInfoI18n();
  const name = project?.name?.trim();
  if (!name) return null;
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1 rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-medium text-sky-700 dark:text-sky-300 ${className ?? ""}`}
      title={formatAssistantMessage(t.projectTooltip, { project: name })}
    >
      <i className="ti ti-folder text-[9px]" aria-hidden></i>
      <span className="truncate">{name}</span>
    </span>
  );
}
