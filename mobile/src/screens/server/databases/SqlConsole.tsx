// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Checkbox } from "../../../components/server/Form";
import { CodeInput } from "../../../components/server/CodeBlock";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { PAGE_SIZES, type Engine, type QueryResult } from "./database-logic";

export function SqlConsole({ engine, database, writeByDefault, actions, onWritten }: { engine: Engine | null; database: string | null; writeByDefault: boolean; actions: ServerActions; onWritten: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [sql, setSql] = useState(""), [allowWrite, setAllowWrite] = useState(writeByDefault);
  const [result, setResult] = useState<QueryResult | null>(null), [error, setError] = useState(""), [running, setRunning] = useState(false);
  useEffect(() => { setAllowWrite(writeByDefault); }, [writeByDefault]);
  useEffect(() => { setResult(null); setError(""); }, [actions.panelId, engine]);
  const run = async (write: boolean) => {
    setRunning(true); setError(""); setResult(null);
    try {
      const data = await actions.send<QueryResult>("POST", "/api/databases/query", { engine, ...(database ? { database } : {}), sql: sql.trim(), allowWrite: write }, t("Error al ejecutar la consulta"));
      setResult(data);
      if (data?.kind === "write") { actions.notify(t("Sentencia ejecutada")); await onWritten(); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("Error al ejecutar la consulta")); }
    finally { setRunning(false); }
  };
  const start = () => {
    if (!engine) actions.notify(t("Selecciona un motor primero"), true);
    else if (!allowWrite) void run(false);
    else actions.ask({ title: t("Ejecutar escritura SQL"), message: t("Esta consulta puede modificar o eliminar datos del servidor. Revisa el SQL antes de continuar."), confirmLabel: t("Ejecutar"), run: () => run(true) });
  };
  return <View style={{ gap: 12 }}>
    <CodeInput label={t("Consola SQL")} value={sql} onChangeText={setSql} placeholder="SELECT * FROM ..." />
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
      <Button label={t("Ejecutar")} icon={<Ti name="player-play" size={16} />} loading={running} disabled={!sql.trim()} onPress={start} />
      <Checkbox label={t("Permitir escritura")} value={allowWrite} onChange={setAllowWrite} />
    </View>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Las sentencias de escritura/DDL requieren marcar “Permitir escritura”.")}</Text>
    {error ? <Text accessibilityRole="alert" selectable style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(error)}</Text> : null}
    {result ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>
      {[result.kind === "write" ? t("Sentencia ejecutada") : t("{count} fila(s)", { count: result.rowCount }), `${result.durationMs} ms`, result.affectedRows != null ? t("{p0} afectadas", { p0: result.affectedRows }) : ""].filter(Boolean).join(" · ")}
      {result.truncated ? ` ${t("· resultado truncado a {count} filas", { count: result.rowCount })}` : ""}
    </Text> : null}
    {result?.columns?.length ? <ServerDataTable title={t("Consola SQL")} settingsId="console" rows={(result.rows ?? []).map((values, index) => ({ values, index }))} rowKey={row => String(row.index)} pageSizeOptions={PAGE_SIZES}
      columns={result.columns.map((name, index) => ({ id: `${index}:${name}`, header: name, width: 160, sortable: true, sortValue: (row: { values: (string | null)[] }) => row.values[index] ?? "", cell: (row: { values: (string | null)[] }) => row.values[index] ?? "NULL" }))} /> : null}
  </View>;
}
