// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useContext, useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Field } from "../../components/server/Form";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { DRAWER_NAV_CLEARANCE } from "../../components/ui/DrawerNav";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { nativeText } from "../../i18n/native-text";
import { isPanelAdmin } from "../../lib/panel-role";
import { NativeModuleContext } from "../main/native-module-visibility";
import type { Catalog, GraphProject } from "./codebase-graph/graph-model";
import { GraphView } from "./codebase-graph/GraphView";
import { SymbolExplorer } from "./codebase-graph/SymbolExplorer";
import { Detail, useGet, useTokens } from "./service-bits";

const NO_PROJECTS: GraphProject[] = [];
/** Code graph: the visual graph, only for administrators as in the web, and the symbol explorer. */
export function NativeCodebaseGraphScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens(), context = useContext(NativeModuleContext), admin = isPanelAdmin(panelId), storageKey = `luxipanel:graph-limit:${panelId}`;
  const catalog = useGet<Catalog>(panelId, token, "/api/codebase-graph/projects");
  const [limit, setLimit] = useState("25");
  useEffect(() => { void AsyncStorage.getItem(storageKey).then(value => { if (value) setLimit(value); }, () => {}); }, [storageKey]);
  const symbols = !admin || context?.selectedView === "symbols", visible = context?.visible ?? true;
  const projects = Array.isArray(catalog.data?.projects) ? catalog.data.projects : NO_PROJECTS;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const settingsPages = [
    { key: "explorer", label: nativeText("Explorador"), content: <View style={{ gap: 12 }}>
      <Field label={nativeText("Límite de resultados")}><Select value={limit} onChange={value => { setLimit(value); void AsyncStorage.setItem(storageKey, value).catch(() => {}); }} options={["10", "25", "50"].map(value => ({ value, label: value }))} /></Field>
      <Text style={muted}>{nativeText("Las consultas usan únicamente el índice del proyecto seleccionado.")}</Text>
    </View> },
    ...(context?.openModule ? [{ key: "related", label: nativeText("Relacionados"), content: <View style={{ gap: 12 }}>
      <Button variant="secondary" label={nativeText("Proyectos del asistente")} onPress={() => context.openModule?.("assistant")} />
      <Button variant="secondary" label={nativeText("Archivos del proyecto")} onPress={() => context.openModule?.("files")} />
    </View> }] : []),
    ...(admin ? [{ key: "remote", label: nativeText("Visor remoto"), content: <View style={{ gap: 12 }}>
      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{nativeText("Para abrir el visor original de otro servidor, crea un túnel SSH desde tu equipo y abre {url}.", { url: "http://127.0.0.1:19749/" })}</Text>
      <Detail label="SSH" value="ssh -L 19749:127.0.0.1:9749 user@server" mono />
    </View> }] : []),
  ];
  const insets = useSafeAreaInsets();
  // Both views stay mounted, so changing between them keeps the graph and the last result.
  return <ServerModuleScreen fill title={nativeText("Grafo del código")} {...(admin ? null : { tabs: [{ key: "symbols", label: nativeText("Símbolos") }], activeTab: "symbols" })} settingsPages={settingsPages} onBack={onBack} error={catalog.error} guardCode={catalog.guardCode} onRetry={() => void catalog.reload()} onRefresh={() => void catalog.reload()} refreshing={catalog.loading}>
    {admin ? <View style={{ flex: 1, minHeight: 0, display: symbols ? "none" : "flex" }}><GraphView panelId={panelId} token={token} projects={projects} loading={catalog.loading && !catalog.data} active={visible && !symbols} /></View> : null}
    <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, display: symbols ? "flex" : "none" }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: DRAWER_NAV_CLEARANCE + insets.bottom + 24 }}><SymbolExplorer panelId={panelId} token={token} catalog={catalog.data} loading={catalog.loading} limit={Number(limit)} /></ScrollView>
  </ServerModuleScreen>;
}
