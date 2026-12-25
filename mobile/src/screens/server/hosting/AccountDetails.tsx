import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { DialogFooter, InfoBox } from "../../../components/server/Form";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { translatedInterfaceText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { withAlpha } from "../../../theme/colors";
import { useModuleText } from "../module-kit";
import { TextField } from "./PolicyFields";
import type { Account } from "./hosting-types";

type Props = { panelId: string; token: string; account: Account; onClose: () => void };
type Usage = Record<string, unknown> & { quotaMethod?: string; warnings?: string[] };
type AuditEntry = { id?: number | string; eventType?: string; severity?: string; actor?: string; createdAt?: string; context?: Record<string, unknown> | null };

function Status({ loading, error }: { loading: boolean; error: string | null }) {
  const { t, tokens, language } = useModuleText();
  return error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(error, language)}</Text> : loading ? <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{t("Cargando…")}</Text> : null;
}

export function UsageDrawer({ panelId, token, account, onClose }: Props) {
  const { t, tokens, language } = useModuleText();
  const usage = useServerResource<Usage>(() => callServerApi(panelId, token, "GET", `/api/hosting/accounts/${account.id}/stats`), [panelId, token, account.id]);
  const jail = useServerResource<{ jailEnabled?: boolean; jailkitAvailable?: boolean }>(() => callServerApi(panelId, token, "GET", `/api/hosting/accounts/${account.id}/jail`), [panelId, token, account.id]);
  const data = usage.data, value = (key: string) => Number(data?.[key]) || 0;
  const row = (label: string, used: number, max: number, percent?: number) => <View key={label} style={{ gap: 6 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label}</Text><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{used} / {max}</Text></View>
    {percent === undefined ? null : <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: withAlpha(tokens.textMuted, 0.15) }}><View style={{ height: 6, width: `${percent}%`, backgroundColor: percent >= 90 ? tokens.danger : percent >= 70 ? tokens.warning : tokens.brand }} /></View>}
  </View>;
  const share = (used: number, max: number) => max > 0 ? Math.min(100, Math.round(used / max * 100)) : 0;
  const counted = (label: string, used: string, max: string) => row(label, value(used), value(max), share(value(used), value(max)));
  return <FormDrawer visible title={t("Uso de {username}", { username: account.username })} language={language} onClose={onClose}>
    <Status loading={!data} error={usage.error} />
    {data ? <>
      {row(t("Disco (MB)"), value("diskUsedMb"), value("diskQuotaMb"), typeof data.diskPercentUsed === "number" ? Math.min(100, data.diskPercentUsed) : share(value("diskUsedMb"), value("diskQuotaMb")))}
      {row(t("Ancho de banda (MB)"), value("bandwidthUsedMb"), value("bandwidthQuotaMb"))}
      {counted(t("Dominios"), "domainsUsed", "maxDomains")}{counted(t("Cuentas email"), "emailAccountsUsed", "maxEmailAccounts")}{counted(t("Bases de datos"), "databasesUsed", "maxDatabases")}{counted(t("Sub-usuarios"), "subUsersUsed", "maxSubUsers")}
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Método de medición")}: {data.quotaMethod === "quota-tools" ? t("Cuota del sistema (quota-tools)") : t("Estimación por du (best-effort)")}</Text>
      {data.warnings?.length ? <InfoBox tone="warn"><View style={{ gap: 4 }}>{data.warnings.map(warning => <Text key={warning} style={{ color: tokens.textSecondary, fontSize: 12 }}>{translatedInterfaceText(warning, language) ?? warning}</Text>)}</View></InfoBox> : null}
    </> : null}
    {jail.data ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{t("Aislar shell (chroot)")}{jail.data.jailkitAvailable === false ? ` · ${t("jailkit no está instalado")}` : ""}</Text><StatusBadge label={jail.data.jailEnabled ? t("Activa") : t("Inactiva")} tone={jail.data.jailEnabled ? "success" : "neutral"} /></View> : null}
  </FormDrawer>;
}

export function AuditDrawer({ panelId, token, account, onClose }: Props) {
  const { t, tokens, language } = useModuleText();
  const audit = useServerResource<AuditEntry[]>(() => callServerApi(panelId, token, "GET", `/api/hosting/accounts/${account.id}/audit?limit=100`), [panelId, token, account.id]);
  const entries = Array.isArray(audit.data) ? audit.data : null, muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <FormDrawer visible title={t("Auditoría de {username}", { username: account.username })} language={language} onClose={onClose}>
    <Status loading={!entries} error={audit.error} />
    {entries && !entries.length ? <Text style={{ ...muted, textAlign: "center", paddingVertical: 24 }}>{t("Sin eventos registrados.")}</Text> : null}
    {(entries ?? []).map((entry, index) => { const context = entry.context && typeof entry.context === "object" ? Object.entries(entry.context).map(([key, value]) => `${key}=${String(value)}`).join(" · ") : ""; return <View key={entry.id ?? index} style={{ gap: 6, borderBottomWidth: 1, borderColor: tokens.border, paddingBottom: 10 }}>
      <StatusBadge label={entry.eventType ?? ""} tone={entry.severity === "critical" ? "danger" : entry.severity === "warning" ? "warning" : "info"} />
      {context ? <Text numberOfLines={2} style={muted}>{context}</Text> : null}
      <Text style={muted}>{t("Responsable")}: {entry.actor || "—"} · {entry.createdAt ? new Date(entry.createdAt).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" }) : "—"}</Text>
    </View>; })}
  </FormDrawer>;
}

export function PasswordDrawer({ panelId, token, account, onClose, onSaved }: Props & { onSaved: () => void }) {
  const { t, language } = useModuleText();
  const [password, setPassword] = useState("");
  const save = async () => {
    if (password.length < 8) throw new Error(t("La contraseña debe tener al menos 8 caracteres."));
    const outcome = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", `/api/hosting/accounts/${account.id}/change-password`, { password }));
    if (!outcome.ok) throw new Error(outcome.error ?? t("Error desconocido"));
    onClose(); onSaved();
  };
  return <FormDrawer visible title={t("Cambiar contraseña")} language={language} onClose={onClose} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Cambiar")} onSubmit={save} />}>
    <TextField label={t("Nueva contraseña")} value={password} onChange={setPassword} secureTextEntry secureToggle maxLength={128} placeholder={t("mínimo 8 caracteres")} />
  </FormDrawer>;
}
