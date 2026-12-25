// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { serverExpoApi } from "../../../api/serverApi";
import { bulkDelete } from "../../../components/server/bulk-presets";
import { ConfirmDialog } from "../../../components/server/Form";
import { ServerDataTable, type ServerFilter } from "../../../components/server/ServerDataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { actionIcon, errorOf, type Notify } from "../service-bits";
import { EnvDialog } from "./expo-dialogs";
import { toneOf } from "./ExpoBuilds";
import { envDisplayValue, environmentLabel, scopeLabel, visibilityKind, visibilityLabel, type ExpoEnvVar, type ExpoProject } from "./expo-types";

/** EAS variables of the project. Only those with an id can be edited. */
export function ExpoEnvironment({ panelId, token, project, variables, loading, creating, notify, onCloseCreate, onReload }: {
  panelId: string; token: string; project: ExpoProject; variables: ExpoEnvVar[]; loading: boolean; creating: boolean; notify: Notify; onCloseCreate: () => void; onReload: () => void;
}) {
  const [editing, setEditing] = useState<ExpoEnvVar | null>(null), [removing, setRemoving] = useState<ExpoEnvVar | null>(null);
  const filter = (id: string, placeholder: string, valuesOf: (item: ExpoEnvVar) => (string | null | undefined)[], label: (value: string) => string): ServerFilter<ExpoEnvVar> => ({
    id, kind: "select", placeholder: nativeText(placeholder), match: (item, value) => valuesOf(item).includes(value),
    options: [...new Set(variables.flatMap(valuesOf).filter((value): value is string => !!value))].sort().map(value => ({ value, label: label(value) })),
  });
  const remove = (item: ExpoEnvVar) => runServerMutation(panelId, token, () => serverExpoApi.envDelete(panelId, token, { path: project.path, ...(project.projectId ? { projectId: project.projectId } : {}), id: item.id ?? "" }));
  const editable = (item: ExpoEnvVar) => !!item.id;
  const closeForm = () => { setEditing(null); onCloseCreate(); };
  return <>
    <ServerDataTable title={nativeText("Variables y secretos")} rows={variables} rowKey={item => item.id || item.name} rowName={item => item.name} loading={loading}
      filters={[
        { id: "name", kind: "search", placeholder: nativeText("Buscar nombre…"), match: (item, query) => item.name.toLowerCase().includes(query) },
        filter("scope", "Ámbito: todos", item => [item.scope], scopeLabel),
        filter("visibility", "Visibilidad: todas", item => [item.visibility], visibilityLabel),
        filter("environment", "Entorno: todos", item => item.environments ?? [], environmentLabel),
      ]}
      columns={[
        { id: "name", header: nativeText("Nombre"), cell: item => item.name, sortable: true, sortValue: item => item.name, hideable: false, width: 180 },
        { id: "value", header: nativeText("Valor"), cell: envDisplayValue, width: 160 },
        { id: "scope", header: nativeText("Ámbito"), cell: item => scopeLabel(item.scope), sortable: true, sortValue: item => scopeLabel(item.scope), width: 110 },
        { id: "visibility", header: nativeText("Visibilidad"), cell: item => <StatusBadge tone={toneOf(visibilityKind(item.visibility))} label={visibilityLabel(item.visibility)} />, sortable: true, sortValue: item => visibilityLabel(item.visibility), width: 130 },
        { id: "environments", header: nativeText("Entornos"), cell: item => (item.environments ?? []).map(environmentLabel).join(", ") || "—", width: 170 },
      ]}
      rowActions={[
        { id: "edit", label: nativeText("Editar variable"), icon: actionIcon("edit"), applies: editable },
        { id: "delete", label: nativeText("Eliminar variable"), icon: actionIcon("trash"), danger: true, applies: editable },
      ]}
      onRowAction={(action, item) => action === "edit" ? setEditing(item) : setRemoving(item)}
      bulkActions={[bulkDelete<ExpoEnvVar>(remove, editable)]} onBulkDone={onReload} />
    {creating || editing ? <EnvDialog key={editing?.id ?? "new"} panelId={panelId} token={token} project={project} mode={editing ? "edit" : "create"} row={editing ?? undefined} onClose={closeForm} onToast={notify}
      onSaved={updated => { closeForm(); notify(nativeText(updated ? "Variable actualizada" : "Variable guardada")); onReload(); }} /> : null}
    <ConfirmDialog visible={!!removing} danger title={nativeText("Eliminar variable")} message={nativeText("¿Eliminar la variable {name}?", { name: removing?.name ?? "" })} confirmLabel={nativeText("Eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setRemoving(null)}
      onConfirm={async () => {
        const result = await remove(removing!);
        if (!result.ok) throw errorOf(result.error);
        setRemoving(null); notify(nativeText("Variable eliminada")); onReload();
      }} />
  </>;
}
