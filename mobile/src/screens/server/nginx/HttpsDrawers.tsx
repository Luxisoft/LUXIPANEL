// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { CodeBlock } from "../../../components/server/CodeBlock";
import { DialogFooter, Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { renewalActionable, renewalDetail, sitePath, type Renewal, type Site, type SiteRenewal } from "./nginx-types";

/** Certbot talks to Let's Encrypt once per certificate. */
const SLOW_MS = 10 * 60_000;
type Output = { output?: string; ok?: boolean; error?: string } & Renewal;
/** Both operations cover every certificate of the server. */
export function useRenewalActions(actions: ServerActions, onDone: () => unknown) {
  const [output, setOutput] = useState("");
  const run = (path: string, working: string, finish: (data: Output | null) => [string, boolean]) => actions.attempt(async () => {
    setOutput(working);
    try {
      const data = await actions.send<Output>("POST", path, {}, t("No se pudo comprobar o configurar la renovación."), SLOW_MS);
      const [message, failed] = finish(data);
      setOutput(data?.output || (data?.error ? localizeServerError(data.error) : message));
      actions.notify(message, failed);
      await onDone();
    } catch (cause) { setOutput(cause instanceof Error ? localizeServerError(cause.message) : ""); throw cause; }
  });
  return {
    output, clear: () => setOutput(""),
    configure: () => run("/api/nginx/ssl/renewal", t("Configurando la renovación…"), data => data?.automatic ? [t("Renovación automática configurada."), false] : [t("La renovación automática requiere atención."), true]),
    test: () => run("/api/nginx/ssl/renewal/dry-run", t("Probando la renovación…"), data => data?.ok === false ? [t("La prueba de renovación falló."), true] : [t("La prueba de renovación salió bien."), false]),
  };
}

/** `site` is null while closed and empty to choose it in the drawer. */
export function HttpsDrawer({ site, sites, onClose, actions, onDone }: { site: string | null; sites: Site[]; onClose: () => void; actions: ServerActions; onDone: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [chosen, setChosen] = useState(""), [email, setEmail] = useState(""), [working, setWorking] = useState(false);
  useEffect(() => { if (site !== null) setChosen(site); }, [site]);
  const issue = async () => {
    if (!chosen || !email.trim()) throw new Error(t("Sitio y email son obligatorios"));
    setWorking(true);
    try {
      const data = await actions.send<{ renewal?: Renewal }>("POST", `${sitePath(chosen)}/ssl`, { email: email.trim() }, t("No se pudo emitir el certificado"), SLOW_MS);
      onClose();
      const attention = data?.renewal && !data.renewal.automatic;
      actions.notify([t("HTTPS habilitado"), attention && t("La renovación automática requiere atención."), attention && data.renewal!.error && localizeServerError(data.renewal!.error)].filter(Boolean).join(". "), !!attention);
      await onDone();
    } finally { setWorking(false); }
  };
  return <FormDrawer visible={site !== null} onClose={onClose} title={t("Habilitar HTTPS")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Emitir y aplicar")} onSubmit={issue} />}>
    <Field label={t("Sitio")}><Select value={chosen} onChange={setChosen} placeholder={t("Sitio")} options={sites.map(item => ({ value: item.name, label: item.name }))} /></Field>
    <Field label={t("Email (Let's Encrypt)")}><Input value={email} onChangeText={setEmail} placeholder={t("admin@ejemplo.com")} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} /></Field>
    {working ? <Text accessibilityRole="alert" style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Emitiendo certificado… puede tardar")}</Text> : null}
  </FormDrawer>;
}

export function RenewalDrawer({ site, status, onClose, actions, admin, onHttps, onDone }: {
  site: Site | null; status?: SiteRenewal; onClose: () => void; actions: ServerActions; admin: boolean; onHttps: (site: string) => void; onDone: () => unknown;
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const renewal = useRenewalActions(actions, onDone);
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const usable = renewalActionable(site ?? undefined, status);
  useEffect(renewal.clear, [site?.name]);
  return <FormDrawer visible={!!site} onClose={onClose} title={t("Renovación HTTPS del sitio")} footer={<Button label={t("Cerrar")} variant="ghost" onPress={onClose} style={{ flex: 1 }} />}>
    <View style={{ gap: 12 }}>
      <Text style={{ color: tokens.textPrimary, fontWeight: "700" }}>{site?.name}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{renewalDetail(status)}</Text>
      {usable ? <Text style={muted}>{t("La configuración y la prueba de Certbot abarcan todos los certificados registrados de este servidor.")}</Text> : null}
      {status?.lineages?.length ? <Text selectable style={muted}>{status.lineages.join(", ")}</Text> : null}
      {site && !site.ssl ? <Button label={t("Habilitar HTTPS en un sitio")} onPress={() => { onClose(); onHttps(site.name); }} /> : null}
      {admin ? <>
        <Button variant="secondary" label={t("Configurar renovación")} disabled={!usable} loading={actions.busy} onPress={() => void renewal.configure()} />
        <Button variant="secondary" label={t("Probar todos los certificados")} disabled={!usable} loading={actions.busy} onPress={() => void renewal.test()} />
      </> : null}
      {renewal.output ? <CodeBlock text={renewal.output} /> : null}
    </View>
  </FormDrawer>;
}
