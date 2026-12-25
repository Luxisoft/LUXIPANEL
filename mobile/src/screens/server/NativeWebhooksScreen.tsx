// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import type { ModuleAction } from "../../components/server/module-actions";
import { Ti } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { NativeModuleContext } from "../main/native-module-visibility";
import { WorkspaceModuleSection } from "../main/WorkspaceModuleSection";
import { listOf, useGet, useNotice } from "./service-bits";
import { DetectedTable, rescan } from "./webhooks/DetectedTable";
import { KeysSection } from "./webhooks/KeysSection";
import { OutboundSection } from "./webhooks/OutboundSection";
import { ReceiveSection } from "./webhooks/ReceiveSection";
import type { ApiKey, Detected, Gateway, Hook } from "./webhooks/types";

/** Webhooks and API keys: receive, send, keys and the ones found on the server. */
export function NativeWebhooksScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const view = useContext(NativeModuleContext)?.selectedView ?? "receive";
  const { notify, notice } = useNotice();
  const [creating, setCreating] = useState("");
  const [scanning, setScanning] = useState(false);
  const use = <T,>(path: string, ...views: string[]) => useGet<T>(panelId, token, path, views.includes(view));
  const gateways = use<Gateway[]>("/api/webhooks/gateways", "receive");
  const detected = use<Detected[]>("/api/webhooks/discovered", "receive", "discovered");
  const hooks = use<Hook[]>("/api/webhooks", "webhooks");
  const events = use<string[]>("/api/webhooks/events", "webhooks");
  const keys = use<ApiKey[]>("/api/api-keys", "keys");
  const current = { receive: [gateways, detected], webhooks: [hooks, events], keys: [keys], discovered: [detected] }[view] ?? [gateways];
  const reload = async () => { await Promise.all(current.map(resource => resource.reload())); };
  const create = (label: string): ModuleAction => ({ label: nativeText(label), icon: <Ti name="plus" />, onPress: () => setCreating(view) });
  const action: ModuleAction = view === "keys" ? create("Nueva clave API") : view !== "discovered" ? create("Nuevo webhook")
    : { label: nativeText("Reescanear"), icon: <Ti name="refresh" />, disabled: scanning, onPress: () => { setScanning(true); void rescan(panelId, token, detected.reload, notify).finally(() => setScanning(false)); } };
  const shared = { panelId, token, notify };
  const form = (id: string) => ({ creating: creating === id, onCreating: (open: boolean) => setCreating(open ? id : "") });
  return <>
    <ServerModuleScreen title={nativeText("Webhooks y Clave APIs")} onBack={onBack} action={action}
      error={current.find(resource => resource.error)?.error} guardCode={current.find(resource => resource.guardCode)?.guardCode}
      onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={current.some(resource => resource.loading)}>
      <WorkspaceModuleSection views={["receive"]}><ReceiveSection {...shared} {...form("receive")} gateways={gateways} detected={detected} /></WorkspaceModuleSection>
      <WorkspaceModuleSection views={["webhooks"]}><OutboundSection {...shared} {...form("webhooks")} hooks={hooks} events={listOf(events.data)} /></WorkspaceModuleSection>
      <WorkspaceModuleSection views={["keys"]}><KeysSection {...shared} {...form("keys")} keys={keys} /></WorkspaceModuleSection>
      <WorkspaceModuleSection views={["discovered"]}><DetectedTable {...shared} settingsId="discovered" title={nativeText("Detectados")} rows={listOf(detected.data)} loading={detected.loading} reload={detected.reload} /></WorkspaceModuleSection>
    </ServerModuleScreen>
    {notice}
  </>;
}
