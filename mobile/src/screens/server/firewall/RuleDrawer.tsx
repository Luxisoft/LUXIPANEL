// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { DialogFooter, Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { nativeText as t } from "../../../i18n/native-text";
import { ruleRequest, type RuleDraft } from "../native-firewall-logic";

const empty: RuleDraft = { action: "allow", proto: "tcp", port: "", from: "", comment: "" };
export const ruleActionLabels = () => ({ allow: t("Permitir"), limit: t("Limitar"), deny: t("Denegar"), reject: t("Rechazar") }) as Record<string, string>;

/** New UFW rule. `onAdded` receives what was sent, to offer the same block in Cloudflare. */
export function RuleDrawer({ visible, onClose, actions, onAdded }: { visible: boolean; onClose: () => void; actions: ServerActions; onAdded: (action: string, from: string) => unknown }) {
  const [draft, setDraft] = useState(empty);
  const set = (patch: Partial<RuleDraft>) => setDraft(old => ({ ...old, ...patch }));
  const save = async () => {
    const request = ruleRequest(draft);
    if ("error" in request) throw new Error(request.error);
    await actions.send("POST", "/api/firewall/rules", request.body, t("Error al agregar regla"));
    onClose(); setDraft(empty);
    actions.notify(t("Regla agregada"));
    await onAdded(request.body.action, request.body.from);
  };
  const noPort = !draft.port.trim();
  return <FormDrawer visible={visible} onClose={onClose} title={t("Nueva regla UFW")}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Agregar regla")} onSubmit={save} />}>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label={t("Acción")}><Select value={draft.action} onChange={action => set({ action })} options={Object.entries(ruleActionLabels()).map(([value, label]) => ({ value, label }))} /></Field></View>
      <View style={{ flex: 1 }}><Field label={t("Protocolo")}><Select disabled={noPort} value={noPort ? "any" : draft.proto} onChange={proto => set({ proto })} options={[{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }, { value: "any", label: t("Cualquiera") }]} /></Field></View>
    </View>
    <Field label={t("Puerto")} hint={t("Vacío: todos los puertos de esa IP.")}><Input value={draft.port} onChangeText={port => set({ port })} placeholder={t("25 o 8080:8090")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Desde IP")}><Input value={draft.from} onChangeText={from => set({ from })} placeholder={t("any o 192.168.0.0/24")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Comentario (opcional)")}><Input value={draft.comment} onChangeText={comment => set({ comment })} placeholder={t("SMTP entrante")} maxLength={128} /></Field>
  </FormDrawer>;
}
