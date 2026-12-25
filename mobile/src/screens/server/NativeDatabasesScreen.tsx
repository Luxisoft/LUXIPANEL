// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { callServerApi } from "../../api/serverApi";
import { Checkbox } from "../../components/server/Form";
import { InstallDrawer, type InstallRequest } from "../../components/server/InstallDrawer";
import { ModuleDeps } from "../../components/server/ModuleDeps";
import { ModuleSplitLayout, ModuleTabPanel } from "../../components/server/ModuleLayouts";
import { ModuleLinks } from "../../components/server/ModuleLinks";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import type { ServerSort } from "../../components/server/server-table-logic";
import { TableSettingsContent } from "../../components/server/TableSettingsContent";
import { useServerActions } from "../../components/server/use-server-actions";
import { Button } from "../../components/ui/Button";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Ti, type TiName } from "../../features/app/Ti";
import { useServerResource } from "../../hooks/useServerApi";
import { useServerUser } from "../../hooks/useServerUser";
import { useStoredPreference } from "../../hooks/useStoredPreference";
import { useTheme } from "../../hooks/useTheme";
import { nativeText as t } from "../../i18n/native-text";
import { getThemeTokens } from "../../theme/colors";
import { CreateDatabaseDrawer, ExportDrawer } from "./databases/DatabaseDrawers";
import { formatBytes, INSTALLABLE, PAGE_SIZES, queryOf, type ColumnInfo, type DatabaseInfo, type Engine, type EngineInfo, type TableInfo } from "./databases/database-logic";
import { RowsTable, StructureTable } from "./databases/RowsTable";
import { SqlConsole } from "./databases/SqlConsole";
import { useTableRows } from "./databases/use-table-rows";

const icon = (name: TiName) => <Ti name={name} size={16} />;
const listOf = <Row,>(value: Row[] | null) => Array.isArray(value) ? value : [];

/** Engine, databases and tables of the server, with rows, structure and an SQL console. */
export function NativeDatabasesScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const actions = useServerActions(panelId, token), user = useServerUser(panelId, token);
  const [view, setView] = useState("rows");
  const [engine, setEngine] = useState<Engine | null>(null), [database, setDatabase] = useState<string | null>(null), [table, setTable] = useState<string | null>(null);
  const [sort, setSort] = useState<ServerSort>(null), [savedSize, saveSize] = useStoredPreference("databases-page-size", "10");
  const [savedWrite, saveWrite] = useStoredPreference("databases-allow-write", "no");
  const pageSize = Number(savedSize) || 10, setPageSize = (size: number) => saveSize(String(size)), writeByDefault = savedWrite === "yes";
  const [creating, setCreating] = useState(false), [exporting, setExporting] = useState(false), [inserting, setInserting] = useState(false), [install, setInstall] = useState<InstallRequest | null>(null);
  const get = <T,>(path: string, query?: Record<string, string>) => () => callServerApi<T>(panelId, token, "GET", `/api/databases/${path}${query ? `?${queryOf(query)}` : ""}`);
  const engines = useServerResource<EngineInfo[]>(get("engines"), [panelId, token]);
  const databases = useServerResource<DatabaseInfo[]>(get("list", { engine: engine ?? "" }), [panelId, token, engine], { enabled: !!engine });
  const tables = useServerResource<TableInfo[]>(get("tables", { engine: engine ?? "", database: database ?? "" }), [panelId, token, engine, database], { enabled: !!engine && !!database });
  const columns = useServerResource<ColumnInfo[]>(get("columns", { engine: engine ?? "", database: database ?? "", table: table ?? "" }), [panelId, token, engine, database, table], { enabled: !!engine && !!table });
  const target = engine && database && table ? { engine, database, table } : null;
  const rows = useTableRows(panelId, token, target, pageSize, sort, view === "rows");

  const openTable = (name: string | null) => { setTable(name); setSort(null); setInserting(false); if (name) setView("rows"); };
  const openDatabase = (name: string | null) => { setDatabase(name); openTable(null); };
  const openEngine = (type: Engine | null) => { setEngine(type); openDatabase(null); };
  useEffect(() => { openEngine(null); }, [panelId]);
  const found = listOf(engines.data), running = found.filter(item => item.running);
  useEffect(() => {
    if (engines.data && !running.some(item => item.type === engine) && (running[0]?.type ?? null) !== engine) openEngine(running[0]?.type ?? null);
  }, [engines.data, engine]);
  // The console and the installers belong to administrators; the server refuses them to hosting accounts.
  const owner = user.ready && !user.hosting, shown = view === "console" && user.hosting ? "rows" : view;
  const columnList = table ? listOf(columns.data) : [], databaseList = engine ? listOf(databases.data) : [], tableList = database ? listOf(tables.data) : [];
  const reload = () => Promise.all([engines.reload(), ...(engine ? [databases.reload()] : []), ...(database ? [tables.reload()] : []), ...(table ? [columns.reload(), rows.reload()] : [])]);
  const installEngine = (type: Engine) => { const { id, label } = INSTALLABLE[type]; setInstall({
    title: t("Instalar motor de base de datos"), description: t("Instala MariaDB o PostgreSQL en el servidor conectado para empezar a gestionar bases de datos."), endpoint: "/api/databases/install", body: { engine: id },
    running: t("Instalando {label}… puede tardar unos minutos.", { label }), success: t("{label} instalado. Detectando el motor…", { label }) }); };

  const muted = { color: tokens.textMuted, fontSize: 12 } as const, card = { borderWidth: 1, borderColor: tokens.border, borderRadius: 10, overflow: "hidden" } as const;
  const heading = { flexDirection: "row", alignItems: "center", minHeight: 44, paddingHorizontal: 12, gap: 8, borderBottomWidth: 1, borderColor: tokens.border } as const;
  const title = { flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" } as const;
  const list = (items: { name: string; detail: string }[], selected: string | null, open: (name: string) => void, note: string, height: number) => <ScrollView style={{ maxHeight: height }} nestedScrollEnabled contentContainerStyle={{ padding: 6 }}>
    {items.map(item => <Pressable key={item.name} accessibilityRole="button" accessibilityLabel={item.name} accessibilityState={{ selected: item.name === selected }} onPress={() => open(item.name)}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 10, borderRadius: 6, backgroundColor: item.name === selected ? tokens.brandDim : "transparent" }}>
      <Text numberOfLines={1} style={{ flex: 1, color: item.name === selected ? tokens.brand : tokens.textPrimary, fontSize: 13 }}>{item.name}</Text><Text style={{ ...muted, fontSize: 11 }}>{item.detail}</Text>
    </Pressable>)}
    {items.length ? null : <Text style={{ ...muted, padding: 10 }}>{note}</Text>}
  </ScrollView>;

  return <ServerModuleScreen title={t("Bases de datos")} onBack={onBack} activeTab={shown} onTabChange={setView}
    tabs={[{ key: "rows", label: t("Filas") }, { key: "structure", label: t("Estructura") }, ...(user.hosting ? [] : [{ key: "console", label: t("Consola SQL") }])]}
    error={engines.error ?? databases.error ?? tables.error ?? columns.error} guardCode={engines.guardCode ?? databases.guardCode} onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={!!engines.data && (engines.loading || databases.loading || tables.loading || rows.loading)}
    settingsPages={[
      { key: "table", label: t("Tabla"), icon: icon("table"), content: <View style={{ gap: 20 }}>
        <TableSettingsContent pageSize={pageSize} pageSizes={PAGE_SIZES} onPageSize={setPageSize} />
        <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{t("Módulos relacionados")}</Text>
        <ModuleLinks links={[...(owner ? [{ label: t("Copias de bases de datos"), icon: "database-export" as const, module: "backups" }] : []), { label: t("Archivos SQL"), icon: "folder", module: "files" }]} />
      </View> },
      ...(owner ? [{ key: "console", label: t("Consola SQL"), icon: icon("terminal-2"), content: <View style={{ gap: 8 }}>
        <Checkbox label={t("Permitir escritura por defecto al abrir la consola")} value={writeByDefault} onChange={value => saveWrite(value ? "yes" : "no")} />
        <Text style={muted}>{t("Se aplica al cargar el módulo; puedes cambiarlo en la consola cuando quieras.")}</Text>
      </View> }] : []),
    ]}>
    <ModuleDeps panelId={panelId} token={token} module="databases" showOptional={false} onInstalled={reload} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {running.map(item => <Pressable key={item.type} accessibilityRole="button" accessibilityLabel={item.flavor ?? item.label} accessibilityState={{ selected: item.type === engine }} onPress={() => { if (item.type !== engine) openEngine(item.type); }}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 12, borderWidth: 1, borderRadius: 8, borderColor: item.type === engine ? tokens.brand : tokens.border, backgroundColor: item.type === engine ? tokens.brandDim : "transparent" }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.success }} /><Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{item.flavor ?? item.label}</Text><Text style={muted}>{item.version ?? t("Activo")}</Text>
      </Pressable>)}
      {engines.data && !running.length ? <Text style={muted}>{t("No hay ningún motor de base de datos activo en el servidor. Instala uno para empezar.")}</Text> : !engines.data && !engines.error ? <Text style={muted}>{t("Cargando…")}</Text> : null}
      {owner ? found.filter(item => !item.running).map(item => <Button key={item.type} size="sm" variant="ghost" icon={icon("download")} label={t("Instalar {label}", { label: INSTALLABLE[item.type]?.label ?? item.label })} onPress={() => installEngine(item.type)} />) : null}
    </View>
    <ModuleSplitLayout sidebar={<>
      <View style={card}><View style={heading}><Text style={title}>{t("Bases de datos")}</Text><Button size="sm" variant="secondary" icon={icon("plus")} label={t("Crear")} disabled={!engine} onPress={() => setCreating(true)} /></View>
        {list(databaseList.map(item => ({ name: item.name, detail: item.tables != null ? `${item.tables} tbl` : "" })), database, openDatabase, !engine ? t("Selecciona un motor.") : databases.data ? t("Sin bases de datos.") : t("Cargando…"), 256)}</View>
      <View style={card}><View style={heading}><Text style={title}>{t("Tablas")}</Text></View>
        {list(tableList.map(item => ({ name: item.name, detail: `${item.rows ?? ""} · ${formatBytes(item.sizeBytes)}` })), table, openTable, !database ? t("Selecciona una base de datos.") : tables.data ? t("Sin tablas.") : t("Cargando…"), 352)}</View>
    </>}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Text numberOfLines={1} style={{ flexGrow: 1, flexShrink: 1, color: tokens.textMuted, fontSize: 13, fontWeight: "600" }}>{table ? `${database} › ${table}` : database ?? t("Selecciona una tabla.")}</Text>
        {database ? <Button size="sm" variant="secondary" icon={icon("download")} label={t("Exportar")} onPress={() => setExporting(true)} /> : null}
        {target && shown === "rows" && columnList.length ? <Button size="sm" icon={icon("plus")} label={t("Insertar registro")} onPress={() => setInserting(true)} /> : null}
      </View>
      {shown !== "console" && !target ? <Text style={{ ...muted, paddingVertical: 36, textAlign: "center" }}>{t("Selecciona una tabla.")}</Text> : null}
      {target ? <>
        <ModuleTabPanel active={shown === "rows"}><RowsTable key={`${engine}:${database}:${table}`} target={target} columns={columnList} rows={rows} onSort={setSort} pageSize={pageSize} onPageSize={setPageSize} inserting={inserting} onInsertClose={() => setInserting(false)} actions={actions} /></ModuleTabPanel>
        <ModuleTabPanel active={shown === "structure"}><StructureTable columns={columnList} loading={columns.loading && !columns.data} /></ModuleTabPanel>
      </> : null}
      {owner ? <ModuleTabPanel active={shown === "console"}><SqlConsole engine={engine} database={database} writeByDefault={writeByDefault} actions={actions} onWritten={reload} /></ModuleTabPanel> : null}
    </ModuleSplitLayout>
    {engine ? <CreateDatabaseDrawer visible={creating} onClose={() => setCreating(false)} engine={engine} prefix={user.hosting ? user.databasePrefix : ""} actions={actions} onCreated={databases.reload} /> : null}
    {engine && database ? <ExportDrawer visible={exporting} onClose={() => setExporting(false)} engine={engine} database={database} actions={actions} /> : null}
    <InstallDrawer panelId={panelId} token={token} request={install} onClose={() => setInstall(null)} onDone={reload} />
    {actions.node}
  </ServerModuleScreen>;
}
