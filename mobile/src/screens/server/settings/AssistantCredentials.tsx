// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { strings as assistantStrings } from "../../../components/assistant/strings";
import { ServerAssistantProviders } from "../../../components/ServerAssistantProviders";
import { InfoBox } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import type { ThemeTokens } from "../../../theme/colors";

type Look = { ops: ServerActions; tokens: ThemeTokens; language: string };
type Agent = { id: string; name: string; relation?: string; credential?: { label?: string; username?: string; hasSecret?: boolean } | null };

/** Access that one agent uses to sign in somewhere. Its secret never comes back from the server. */
function AgentCredentials({ ops, tokens }: Look) {
  const agents = useServerResource<{ agents?: Agent[] } | Agent[]>(() => callServerApi(ops.panelId, ops.token, "GET", "/api/ai/agents"), [ops.panelId, ops.token]);
  const [picked, setPicked] = useState("");
  const [draft, setDraft] = useState<{ label?: string; username?: string; secret?: string }>({});
  const rows = (Array.isArray(agents.data) ? agents.data : agents.data?.agents ?? []).filter(agent => agent.relation !== "shared");
  const agent = rows.find(row => row.id === picked) ?? rows[0];
  if (agents.error) return <Text style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(agents.error)}</Text>;
  if (!agents.data) return <ModuleLoading />;
  if (!agent) return <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{nativeText("No hay agentes disponibles.")}</Text>;
  const label = draft.label ?? agent.credential?.label ?? "", username = draft.username ?? agent.credential?.username ?? "", secret = draft.secret ?? "";
  const write = async (credential: unknown, done: string) => { await ops.send("PUT", `/api/ai/agents/${encodeURIComponent(agent.id)}`, { credential }); setDraft({}); ops.notify(done); await agents.reload(); };
  const plain = { autoCapitalize: "none", autoCorrect: false, autoComplete: "off" } as const;
  return <View style={{ gap: 12 }}>
    <Select value={agent.id} onChange={id => { setPicked(id); setDraft({}); }} options={rows.map(row => ({ value: row.id, label: row.name }))} accessibilityLabel={nativeText("Agente")} />
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Usuario y clave que el agente usará cuando una prueba (QA) requiera iniciar sesión en la aplicación bajo prueba. Usa una cuenta DE PRUEBAS — la clave no se vuelve a mostrar y nunca sale del servidor.")}</Text>
    <InfoBox tone="warn">{nativeText("La cuenta NO debe tener doble factor activo (2FA / TOTP / código por SMS o email): el agente solo conoce usuario y clave, así que un segundo factor bloquearía el login. Usa una cuenta de pruebas sin 2FA.")}</InfoBox>
    <Input label={nativeText("Usuario")} value={username} onChangeText={text => setDraft(last => ({ ...last, username: text }))} {...plain} />
    <Input label={nativeText("Clave")} value={secret} onChangeText={text => setDraft(last => ({ ...last, secret: text }))} placeholder={agent.credential ? "••••••••" : undefined} secureTextEntry secureToggle {...plain} />
    <Input label={nativeText("Etiqueta (opcional, p. ej. staging)")} value={label} onChangeText={text => setDraft(last => ({ ...last, label: text }))} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" label={nativeText("Guardar")} icon={<Ti name="device-floppy" size={15} />} disabled={ops.busy || !username.trim() || !secret} onPress={() => void ops.attempt(() => write({ label: label.trim(), username: username.trim(), secret }, nativeText("Credencial guardada")))} />
      {agent.credential ? <Button size="sm" variant="danger" label={nativeText("Quitar")} icon={<Ti name="trash" size={15} />} disabled={ops.busy} onPress={() => ops.ask({
        title: nativeText("Quitar credencial"), message: nativeText("¿Quitar esta credencial?"), confirmLabel: nativeText("Quitar"), run: () => write(null, nativeText("Credencial eliminada")) })} /> : null}
    </View>
  </View>;
}

export function AssistantCredentials(props: Look) {
  const { ops, tokens, language } = props;
  const [view, setView] = useState("providers");
  return <View style={{ gap: 12 }}>
    <Select value={view} onChange={setView} accessibilityLabel={nativeText("Credenciales de módulos")} options={[{ value: "providers", label: nativeText("Proveedores") }, { value: "agents", label: nativeText("Credenciales de acceso") }]} />
    {view === "agents" ? <AgentCredentials {...props} />
      : <View style={{ height: 460 }}><ServerAssistantProviders panelId={ops.panelId} token={ops.token} t={assistantStrings(language)} tokens={tokens} onProvidersChanged={() => {}} /></View>}
  </View>;
}
