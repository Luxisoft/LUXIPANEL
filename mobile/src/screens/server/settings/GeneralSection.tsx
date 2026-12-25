// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox, DialogFooter } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { sendToServer, type ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import type { ThemeTokens } from "../../../theme/colors";
import { AuditList } from "./AuditList";
import type { AuditEntry } from "./audit-labels";
import { useDraftText } from "./SettingControls";
import type { PanelSettings } from "./use-panel-settings";

type Look = { ops: ServerActions; tokens: ThemeTokens; language: string };

function AuditDrawer({ ops, tokens, language, onClose }: Look & { onClose: () => void }) {
  const log = useServerResource<AuditEntry[]>(() => callServerApi(ops.panelId, ops.token, "GET", "/api/preferences/audit-log"), [ops.panelId, ops.token]);
  return <FormDrawer visible title={nativeText("Log de auditoría")} language={language} onClose={onClose}>
    {log.error ? <Text style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(log.error)}</Text> : !log.data ? <ModuleLoading /> : <AuditList entries={log.data} tokens={tokens} language={language} />}
  </FormDrawer>;
}

/** The web only shows the timezone; the app keeps being able to change it. */
function TimezoneDrawer({ ops, language, current, onClose, onSaved }: Look & { current: string; onClose: () => void; onSaved: () => void }) {
  const [zone, setZone] = useState(current);
  return <FormDrawer visible title={nativeText("Zona horaria")} language={language} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} disabled={!zone.trim() || zone.trim() === current} onSubmit={async () => {
      const reply = await sendToServer<{ applied?: boolean }>(ops.panelId, ops.token, "PUT", "/api/admin/system/timezone", { timezone: zone.trim() });
      if (!reply.ok) throw new Error(reply.error || nativeText("No se pudo aplicar la zona horaria al sistema"));
      if (reply.data?.applied === false) ops.notify(nativeText("Zona horaria guardada en el panel, pero no se pudo aplicar al sistema (revisa permisos sudo)."), true);
      else ops.notify(nativeText("Ajustes actualizados"));
      onSaved(); onClose();
    }} />}>
    <Input label={nativeText("Zona horaria")} value={zone} onChangeText={setZone} placeholder="America/Bogota" autoCapitalize="none" autoCorrect={false} />
  </FormDrawer>;
}

function NumberSetting({ settings, name, label, min, max, fallback }: { settings: PanelSettings; name: string; label: string; min: number; max: number; fallback: string }) {
  const valid = (text: string) => /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max;
  const field = useDraftText(settings.get(name, fallback), text => settings.set(name, text.trim()), valid);
  return <Input label={label} {...field} keyboardType="number-pad" error={valid(field.value) ? undefined : `${min}–${max}`} />;
}

export function GeneralSection({ settings, ops, tokens, language }: Look & { settings: PanelSettings }) {
  const [open, setOpen] = useState<"audit" | "timezone" | null>(null);
  const zone = useServerResource<{ timezone?: string }>(() => callServerApi(ops.panelId, ops.token, "GET", "/api/admin/system/timezone"), [ops.panelId, ops.token]);
  const timezone = zone.data?.timezone ?? settings.get("timezone");
  const check = (key: string, label: string, hint?: string) => <View style={{ gap: 4 }}>
    <Checkbox value={settings.on(key)} label={label} onChange={next => settings.set(key, next)} />
    {hint ? <Text style={{ color: tokens.textMuted, fontSize: 12, paddingLeft: 28 }}>{hint}</Text> : null}
  </View>;
  const site = useDraftText(settings.get("site_name"), text => settings.set("site_name", text));
  const readOnly = { editable: false, style: { opacity: 0.6 } };
  return <View style={moduleSection(tokens, 14)}>
    <Input label={nativeText("Nombre del panel")} value={settings.get("panel_name")} {...readOnly} />
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      <View style={{ flex: 1 }}><Input label={nativeText("Zona horaria")} value={timezone} {...readOnly} /></View>
      <Button size="sm" variant="secondary" label={nativeText("Editar")} icon={<Ti name="edit" size={15} />} onPress={() => setOpen("timezone")} />
    </View>
    <View style={{ gap: 6 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "500" }}>{nativeText("Idioma")}</Text>
      <Select value={settings.get("language", "en")} onChange={value => settings.set("language", value, true)} options={[{ value: "en", label: "English" }, { value: "es", label: "Español" }]} />
    </View>
    <NumberSetting settings={settings} name="session_ttl_hours" label={nativeText("Duración de sesión (horas)")} min={1} max={720} fallback="24" />
    <NumberSetting settings={settings} name="max_login_attempts" label={nativeText("Intentos de login fallidos (bloqueo)")} min={3} max={20} fallback="5" />
    {check("require_2fa", nativeText("Requerir 2FA para todos los usuarios"))}
    {check("hcaptcha_enabled", nativeText("Requerir hCaptcha al iniciar sesión"), nativeText("Muestra un desafío hCaptcha en el formulario de inicio de sesión del panel."))}
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      {check("audit_log_enabled", nativeText("Habilitar log de auditoría"))}
      {settings.on("audit_log_enabled") ? <Button size="sm" variant="secondary" label={nativeText("Ver log")} icon={<Ti name="history" size={15} />} onPress={() => setOpen("audit")} /> : null}
    </View>
    {check("switch_open_new_tab", nativeText("Abrir el servidor en una pestaña nueva al cambiar"))}
    {/* Only the app edits this one. */}
    <Input label={nativeText("Nombre del sitio")} {...site} />
    {open === "audit" ? <AuditDrawer ops={ops} tokens={tokens} language={language} onClose={() => setOpen(null)} /> : null}
    {open === "timezone" ? <TimezoneDrawer ops={ops} tokens={tokens} language={language} current={timezone} onClose={() => setOpen(null)} onSaved={() => void zone.reload()} /> : null}
  </View>;
}
