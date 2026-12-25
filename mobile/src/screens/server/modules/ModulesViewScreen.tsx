// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Modules: which ones the side menu shows, and in what order. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, serverModulesViewApi, unwrap, type GatewayGuardCode, type GatewayResponse } from "../../../api/serverApi";
import { ModuleGrid } from "../../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Toast } from "../../../components/ui/Toast";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { getMessages } from "../../../i18n";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens, withAlpha } from "../../../theme/colors";
import { ModuleCard } from "./ModuleCard";
import { applyToggle, CATEGORIES, categoryLabel, filterModules, moduleOn, readModules, type ModuleFilter, type ModuleRow } from "./modules-logic";

const GUARDS = ["NO_CREDENTIALS", "FINGERPRINT_PENDING", "PANEL_UNAVAILABLE", "DIRECT_AUTH_REQUIRED"];

export function ModulesViewScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language;
  const t = getMessages(language).serverModulesView;
  const [rows, setRows] = useState<ModuleRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [guardCode, setGuardCode] = useState<GatewayGuardCode | null>(null);
  const [filter, setFilter] = useState<ModuleFilter>({ tab: "all", query: "", category: "all", status: "all" });
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  // An order changed here survives reloads until it is saved.
  const pendingOrder = useRef<string[] | null>(null);
  const generation = useRef(0);
  const [toast, setToast] = useState({ visible: false, variant: "success" as "success" | "error", message: "", nonce: 0 });
  const notify = useCallback((message: string, error = false) => setToast(last => ({ visible: true, variant: error ? "error" : "success", message, nonce: last.nonce + 1 })), []);

  const load = useCallback(async () => {
    const current = ++generation.current;
    const res = await callServerApi(panelId, token, "GET", `/api/admin/modules?lang=${encodeURIComponent(language)}`);
    if (current !== generation.current) return;
    if (res.code && GUARDS.includes(res.code)) { setGuardCode(res.code as GatewayGuardCode); return; }
    setGuardCode(null);
    setFailed(!res.ok);
    const list = unwrap<ModuleRow[]>(res);
    if (Array.isArray(list)) setRows(readModules(list, pendingOrder.current));
  }, [panelId, token, language]);
  useEffect(() => { void load(); return () => { generation.current++; }; }, [load]);
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const all = useMemo(() => rows ?? [], [rows]);
  const toggle = async (module: ModuleRow, enabled: boolean) => {
    setBusyId(module.id);
    let reply: GatewayResponse = { ok: false };
    const out = await runServerMutation(panelId, token, async () => (reply = await serverModulesViewApi.toggle(panelId, token, module.id, enabled)));
    setBusyId(null);
    if (!out.ok) { notify(nativeText("No se pudo actualizar {name}", { name: module.name }), true); void load(); return; }
    const changed = applyToggle(all, module.id, enabled, unwrap<{ affected?: { id: string; enabled: boolean }[] }>(reply)?.affected);
    setRows(changed.next);
    notify(changed.message);
  };
  const move = (id: string, step: number) => {
    const from = all.findIndex(row => row.id === id), to = from + step;
    if (from < 0 || to < 0 || to >= all.length) return;
    const next = [...all];
    [next[from], next[to]] = [next[to], next[from]];
    pendingOrder.current = next.map(row => row.id);
    setRows(next);
    setDirty(true);
  };
  const saveOrder = async () => {
    setSavingOrder(true);
    const out = await runServerMutation(panelId, token, () => serverModulesViewApi.reorder(panelId, token, all.map(row => row.id)));
    setSavingOrder(false);
    pendingOrder.current = null;
    setDirty(false);
    if (out.ok) notify(nativeText("Orden actualizado")); else notify(nativeText("No se pudo guardar el orden"), true);
    void load();
  };

  const shown = filterModules(all, filter), visible = all.filter(moduleOn).length;
  const whole = shown.length === all.length;
  const withCount = (label: string, count: number) => `${label} (${count})`;
  const arrow = (module: ModuleRow, index: number, step: -1 | 1) => {
    const disabled = savingOrder || (step < 0 ? index === 0 : index === all.length - 1);
    return <Pressable onPress={() => move(module.id, step)} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${step < 0 ? t.moveUp : t.moveDown}: ${module.name}`}
      style={{ width: 30, height: 22, borderRadius: 6, borderWidth: 1, alignItems: "center", justifyContent: "center", borderColor: tokens.border, opacity: disabled ? 0.35 : 1 }}>
      <Ti name={step < 0 ? "chevron-up" : "chevron-down"} size={15} color={tokens.textSecondary} />
    </Pressable>;
  };
  const message = (icon: "alert-circle" | "puzzle", title: string, hint: string, color: string) => <View style={{ alignItems: "center", gap: 6, paddingVertical: 48 }}>
    <Ti name={icon} size={30} color={color} />
    <Text style={{ color, fontSize: 14, fontWeight: "600", textAlign: "center" }}>{title}</Text>
    <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center" }}>{hint}</Text>
    {failed ? <Button size="sm" variant="secondary" label={nativeText("Reintentar")} loading={refreshing} onPress={() => void refresh()} style={{ marginTop: 8 }} /> : null}
  </View>;

  return <>
    <ServerModuleScreen title={t.pageTitle} subtitle={t.subtitle} onBack={onBack} guardCode={guardCode} onRetry={refresh} refreshing={refreshing} onRefresh={refresh}
      tabs={[{ key: "all", label: nativeText("Todos"), count: all.length }, { key: "visible", label: nativeText("Visibles"), count: visible }]}
      activeTab={filter.tab} onTabChange={tab => setFilter(last => ({ ...last, tab: tab as ModuleFilter["tab"] }))}>
      <Input draft={false} value={filter.query} onChangeText={query => setFilter(last => ({ ...last, query }))} placeholder={nativeText("Buscar módulo...")} autoCapitalize="none" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Select accessibilityLabel={nativeText("Categorías")} value={filter.category} onChange={category => setFilter(last => ({ ...last, category }))}
          options={[{ value: "all", label: withCount(nativeText("Todas"), all.length) }, ...CATEGORIES.map(value => ({ value, label: withCount(categoryLabel(value), all.filter(row => row.category === value).length) }))]} /></View>
        <View style={{ flex: 1 }}><Select accessibilityLabel={nativeText("Estado")} value={filter.status} onChange={status => setFilter(last => ({ ...last, status: status as ModuleFilter["status"] }))}
          options={[{ value: "all", label: withCount(nativeText("Todos"), all.length) }, { value: "installed", label: withCount(nativeText("Visibles"), visible) }, { value: "not-installed", label: withCount(nativeText("Ocultos"), all.length - visible) }]} /></View>
      </View>
      {dirty ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: withAlpha(tokens.brand, 0.3), backgroundColor: withAlpha(tokens.brand, 0.08) }}>
        <Text style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{t.orderUnsaved}</Text>
        <Button label={t.orderSave} icon={<Ti name="device-floppy" size={16} />} size="sm" onPress={() => void saveOrder()} loading={savingOrder} />
      </View> : null}
      {!whole ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t.reorderSearchHint}</Text> : null}
      {failed && !all.length ? message("alert-circle", nativeText("Error al cargar los módulos"), nativeText("No se pudo obtener la lista de módulos"), tokens.danger)
        : rows && !shown.length ? message("puzzle", nativeText("No se encontraron módulos"), nativeText("Prueba con otro término de búsqueda o categoría"), tokens.textSecondary)
        : <ModuleGrid columns={3} breakpoint={768}>
          {shown.map((module, index) => <ModuleCard key={module.id} module={module} tokens={tokens} language={language} busy={busyId === module.id} onToggle={on => void toggle(module, on)}
            order={whole ? <View style={{ gap: 3 }}>{arrow(module, index, -1)}{arrow(module, index, 1)}</View> : undefined} />)}
        </ModuleGrid>}
    </ServerModuleScreen>
    <Toast {...toast} onHide={() => setToast(last => ({ ...last, visible: false }))} />
  </>;
}
