// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useContext, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../api/serverApi";
import { Field, InfoBox } from "../../components/server/Form";
import { InstallDrawer, type InstallRequest } from "../../components/server/InstallDrawer";
import { ModuleTabPanel } from "../../components/server/ModuleLayouts";
import { ModuleLinks } from "../../components/server/ModuleLinks";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { useAskAi } from "../../components/server/use-ask-ai";
import { useModuleTabs } from "../../components/server/use-module-tabs";
import { useServerActions } from "../../components/server/use-server-actions";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useServerUser } from "../../hooks/useServerUser";
import { useTheme } from "../../hooks/useTheme";
import { nativeText as t } from "../../i18n/native-text";
import { leaveFor } from "../../lib/module-handoff";
import { getThemeTokens } from "../../theme/colors";
import { NativeModuleContext } from "../main/native-module-visibility";
import { AuditSection } from "./firewall/AuditSection";
import { analyzePrompt, bansPrompt, rulePrompt, rulesPrompt } from "./firewall/firewall-prompts";
import { BanDrawer, Fail2banSection, useFail2ban } from "./firewall/Fail2banSection";
import { RuleDrawer, ruleActionLabels } from "./firewall/RuleDrawer";
import { directionText, portText, protocolText, RulesTable, sourceText } from "./firewall/RulesTable";
import { Section } from "./module-kit";
import { isAnywhere, type FirewallRule, type RuleRow } from "./native-firewall-logic";
import { fetchNativeModuleAccess } from "./native-module-access";

type Status = { ufw?: { active?: boolean; installed?: boolean; logging?: string } };
const icon = (name: TiName) => <Ti name={name} size={16} />;

/** UFW rules, Fail2ban and security audit, as the web module. */
export function NativeFirewallScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const context = useContext(NativeModuleContext);
  const user = useServerUser(panelId, token), actions = useServerActions(panelId, token), ai = useAskAi(actions);
  const { attempt, send, notify } = actions;
  const [auditMissing, setAuditMissing] = useState(false);
  const { tabs, tab, setTab } = useModuleTabs("firewall", id => id !== "audit" || !auditMissing && (!user.ready || user.hasModule("security-audit")));
  const status = useServerResource<Status>(() => callServerApi(panelId, token, "GET", "/api/firewall/status"), [panelId, token]);
  const rules = useServerResource<FirewallRule[]>(() => callServerApi(panelId, token, "GET", "/api/firewall/rules"), [panelId, token], { enabled: tab === "rules" });
  const fail2ban = useFail2ban(panelId, token, tab === "fail2ban");
  const [ruleOpen, setRuleOpen] = useState(false), [banJail, setBanJail] = useState<string | null>(null);
  const [install, setInstall] = useState<InstallRequest | null>(null), [installs, setInstalls] = useState(0);
  const [edgeIp, setEdgeIp] = useState("");
  const [level, setLevel] = useState("");
  const ufw = status.data?.ufw, jails = fail2ban.data?.jails ?? [];
  const canManage = user.can("firewall.manage"), canCreate = user.can("firewall.rules.create"), canBan = user.can("firewall.ban");
  const currentLevel = ufw?.logging?.match(/\b(off|low|medium|high|full)\b/i)?.[1].toLowerCase() ?? "low";
  const reload = () => Promise.all([status.reload(), tab === "rules" ? rules.reload() : tab === "fail2ban" ? fail2ban.reload() : undefined]);
  const openBan = (jail?: string) => { if (jails.length) setBanJail(jail ?? jails[0].name); else notify(t("Sin jaulas activas"), true); };

  const setActive = (on: boolean) => send("POST", on ? "/api/firewall/enable" : "/api/firewall/disable", undefined, on ? t("Error al activar") : t("Error al desactivar"))
    .then(() => { notify(on ? t("Firewall activado") : t("Firewall desactivado")); return status.reload(); });
  const disable = () => actions.ask({ title: t("Desactivar firewall"), message: t("¿Desactivar el firewall? El servidor quedará sin protección de red."), confirmLabel: t("Sí, desactivar"), run: () => setActive(false) });
  const allowCloudflare = () => actions.ask({
    title: t("Permitir IPs de Cloudflare"), message: t("Se añadirán reglas UFW para permitir 80/443 desde los rangos oficiales de Cloudflare. ¿Continuar?"), confirmLabel: t("Continuar"), danger: false,
    run: async () => { const data = await send<{ applied?: number }>("POST", "/api/firewall/cloudflare-allow", undefined, t("Error al aplicar reglas de Cloudflare")); notify(t("Reglas de Cloudflare aplicadas ({applied})", { applied: data?.applied ?? 0 })); await rules.reload(); },
  });
  const ruleAdded = async (action: string, from: string) => {
    void rules.reload();
    if (!["deny", "reject"].includes(action) || isAnywhere(from) || !context?.openModule) return;
    if ((await fetchNativeModuleAccess(panelId).catch(() => new Set<string>())).has("cloudflare")) setEdgeIp(from);
  };
  const blockAtEdge = () => { leaveFor(panelId, "cloudflare", { ip: edgeIp }); setEdgeIp(""); context?.openModule?.("cloudflare", "access"); };
  const unsupported = useCallback(() => setAuditMissing(true), []);
  const missing = ufw?.installed === false;

  const buttons = tab === "rules" ? [
    ...(ai ? [{ label: t("Sugerir reglas (IA)"), icon: icon("sparkles"), onPress: () => ai(rulesPrompt()) }] : []),
    ...(canCreate ? [{ label: t("Permitir Cloudflare"), icon: icon("cloud"), onPress: allowCloudflare }] : []),
  ] : tab === "fail2ban" && ai ? [{ label: t("Sugerir bloqueos (IA)"), icon: icon("sparkles"), onPress: () => ai(bansPrompt()) }] : [];
  const main = tab === "rules" && canCreate ? { label: t("Nueva regla"), icon: icon("plus"), onPress: () => setRuleOpen(true) }
    : tab === "fail2ban" && canBan ? { label: t("Bloquear IP"), icon: icon("ban"), onPress: () => openBan() } : undefined;
  const levels = [{ value: "off", label: t("Desactivado") }, { value: "low", label: t("Bajo") }, { value: "medium", label: t("Medio") }, { value: "high", label: t("Alto") }, { value: "full", label: t("Completo") }];

  return <ServerModuleScreen title={t("Firewall")} onBack={onBack} tabs={tabs} activeTab={tab} onTabChange={setTab} action={main} headerActions={buttons}
    error={status.error ?? (tab === "rules" ? rules.error : tab === "fail2ban" ? fail2ban.error : null)} guardCode={status.guardCode} onRetry={() => void reload()}
    refreshing={!!status.data && status.loading} onRefresh={() => void reload()}
    aiBar={tab === "rules" ? { section: t("Reglas UFW"), describe: (row: RuleRow) => [`#${row.number}`, ruleActionLabels()[row.action] ?? row.action, portText(row), protocolText(row), sourceText(row), directionText(row), row.comment] } : null}
    settingsPages={[
      ...(canManage ? [{ key: "logging", label: t("Registro UFW"), icon: icon("file-text"), content: <View style={{ gap: 12 }}>
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Este ajuste cambia la configuración del servidor activo.")}</Text>
        <Field label={t("Nivel de registro")}><Select value={level || currentLevel} onChange={setLevel} options={levels} /></Field>
        <Button label={t("Guardar nivel")} loading={actions.busy} onPress={() => void attempt(async () => { await send("PUT", "/api/firewall/logging", { level: level || currentLevel }, t("No se pudo guardar el nivel de registro.")); notify(t("Nivel de registro guardado.")); await status.reload(); setLevel(""); })} />
      </View> }] : []),
      { key: "related", label: t("Relacionados"), icon: icon("link"), content: <ModuleLinks links={[{ label: "Cloudflare", icon: "brand-cloudflare", module: "cloudflare" }]} /> },
    ]}>
    {tab === "rules" && missing ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{t("Componentes del firewall no detectados")}</Text>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{t("Se ejecutará el gestor de paquetes (apt/dnf/apk/...) con configuración por defecto y se habilitarán los servicios al terminar.")}</Text>
      {canManage ? <Button size="sm" label={t("Instalar ahora")} style={{ alignSelf: "flex-start" }} onPress={() => setInstall({ title: t("Componentes del firewall no detectados"), endpoint: "/api/firewall/install", body: { ufw: true, fail2ban: true }, running: t("Instalando UFW y Fail2ban… puede tardar unos minutos."), success: t("Firewall instalado correctamente.") })} /> : null}
    </View></InfoBox> : null}
    {missing ? null : <Section>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Estado del Firewall (UFW)")}</Text>
        {ufw ? <StatusBadge label={ufw.active ? t("Activo") : t("Inactivo")} tone={ufw.active ? "success" : "danger"} /> : null}
      </View>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{ufw ? `Logging: ${ufw.logging ?? "—"}` : status.error ? t("No se pudo consultar el estado") : t("Verificando...")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {ai ? <Button size="sm" variant="secondary" label={t("Análisis IA")} icon={icon("sparkles")} onPress={() => ai(analyzePrompt())} /> : null}
        {ufw?.active && user.can("firewall.disable") ? <Button size="sm" variant="danger" label={t("Desactivar")} onPress={disable} /> : null}
        {ufw && !ufw.active && canManage ? <Button size="sm" label={t("Activar")} loading={actions.busy} onPress={() => void attempt(() => setActive(true))} /> : null}
      </View>
    </Section>}
    {tabs.some(item => item.key === "audit") ? <View style={{ display: tab === "audit" ? "flex" : "none" }}>
      <AuditSection actions={actions} visible={tab === "audit" && user.ready} canInstall={user.admin} onInstall={setInstall} installs={installs} onUnsupported={unsupported} />
    </View> : null}
    {edgeIp ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{t("¿Bloquear {ip} también en el borde de Cloudflare?", { ip: edgeIp })}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}><Button size="sm" label={t("Bloquear en Cloudflare")} onPress={blockAtEdge} /><Button size="sm" variant="ghost" label={t("Descartar")} onPress={() => setEdgeIp("")} /></View>
    </View></InfoBox> : null}
    <ModuleTabPanel active={tab === "rules"}><RulesTable rules={Array.isArray(rules.data) ? rules.data : []} loading={rules.loading && !rules.data} actions={actions} canDelete={user.can("firewall.rules.delete")}
      onAnalyze={ai ? (rule, protocol) => ai(rulePrompt(rule, protocol)) : undefined} onChanged={rules.reload} /></ModuleTabPanel>
    <ModuleTabPanel active={tab === "fail2ban"}><Fail2banSection state={fail2ban} actions={actions} canBan={canBan} canManage={canManage} onInstall={setInstall} onBan={openBan} /></ModuleTabPanel>
    <RuleDrawer visible={ruleOpen} onClose={() => setRuleOpen(false)} actions={actions} onAdded={ruleAdded} />
    <BanDrawer jail={banJail} jails={jails} actions={actions} onClose={() => setBanJail(null)} onDone={fail2ban.reload} />
    <InstallDrawer panelId={panelId} token={token} request={install} onClose={() => setInstall(null)} onDone={async () => { setInstalls(value => value + 1); await reload(); }} />
    {actions.node}
  </ServerModuleScreen>;
}
