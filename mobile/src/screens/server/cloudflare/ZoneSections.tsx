// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { CodeInput } from "../../../components/server/CodeBlock";
import { Checkbox, Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Select } from "../../../components/ui/Select";
import { nativeText as t } from "../../../i18n/native-text";
import { Section } from "../module-kit";
import { purgeList, zonePath, type ZoneSettings } from "./cloudflare-logic";

type Props = { zone: string; settings: ZoneSettings | null; actions: ServerActions; onReload: () => unknown };
const isOn = (value: unknown) => value === true || value === "on";

/** Applies one zone setting. The real value is read again even when it fails, so the control never lies. */
function useSetting({ zone, actions, onReload }: Omit<Props, "settings">) {
  return (setting: "ssl" | "always_use_https" | "security_level" | "development_mode", value: string) => void actions.attempt(async () => {
    try { await actions.send("PATCH", `${zonePath(zone)}/settings`, { setting, value }); actions.notify(t("Ajuste actualizado")); }
    finally { await onReload(); }
  });
}

export function CacheSection({ settings, ...props }: Props) {
  const { zone, actions } = props;
  const [urls, setUrls] = useState("");
  const change = useSetting(props);
  const purge = async (body: unknown) => { await actions.send("POST", `${zonePath(zone)}/purge`, body); actions.notify(t("Caché purgada")); };
  return <>
    <Section title={t("Caché")} hint={t("Elimina todo el contenido cacheado de la zona en Cloudflare.")}>
      <Button variant="danger" size="sm" label={t("Purgar todo")} disabled={!zone || actions.busy} style={{ alignSelf: "flex-start" }}
        onPress={() => actions.ask({ title: t("Purgar caché"), message: t("¿Purgar TODA la caché de la zona?"), confirmLabel: t("Purgar"), run: () => purge({ everything: true }) })} />
    </Section>
    <Section>
      <CodeInput value={urls} onChangeText={setUrls} label={t("Purgar URLs")} placeholder={t("https://ejemplo.com/estilos.css (una URL por línea)")} minHeight={90} />
      <Button size="sm" variant="secondary" label={t("Purgar URLs")} disabled={!zone || !purgeList(urls).length} loading={actions.busy} style={{ alignSelf: "flex-start" }}
        onPress={() => void actions.attempt(async () => { await purge({ files: purgeList(urls) }); setUrls(""); })} />
    </Section>
    <Section hint={t("Desactiva temporalmente la caché de Cloudflare (se apaga solo a las 3 horas).")}>
      <Checkbox label={t("Modo desarrollo")} value={isOn(settings?.developmentMode)} disabled={!settings || actions.busy} onChange={on => change("development_mode", on ? "on" : "off")} />
    </Section>
  </>;
}

export function SecuritySection({ settings, ...props }: Props) {
  const change = useSetting(props), disabled = !settings || props.actions.busy;
  return <Section><View>
    <Field label={t("Modo SSL/TLS")}><Select disabled={disabled} value={settings?.ssl ?? ""} onChange={value => change("ssl", value)} options={[
      { value: "off", label: t("Desactivado") }, { value: "flexible", label: t("Flexible") }, { value: "full", label: t("Completo") }, { value: "strict", label: t("Completo (estricto)") }]} /></Field>
    <Field label={t("Nivel de seguridad")}><Select disabled={disabled} value={settings?.securityLevel ?? ""} onChange={value => change("security_level", value)} options={[
      { value: "essentially_off", label: t("Esencialmente desactivado") }, { value: "low", label: t("Bajo") }, { value: "medium", label: t("Medio") }, { value: "high", label: t("Alto") }, { value: "under_attack", label: t("Modo bajo ataque") }]} /></Field>
    <Checkbox label={t("Siempre HTTPS")} value={isOn(settings?.alwaysUseHttps)} disabled={disabled} onChange={on => change("always_use_https", on ? "on" : "off")} />
  </View></Section>;
}
