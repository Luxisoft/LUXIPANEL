// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useRef, useState } from "react";
import { callServerApi, unwrap, withFreshGateway } from "../../../api/serverApi";
import type { ServerSort } from "../../../components/server/server-table-logic";
import { nativeText as t } from "../../../i18n/native-text";
import { queryOf, type QueryResult, type TableRef } from "./database-logic";

type Loaded = { columns: string[]; rows: (string | null)[][]; total: number; hasMore: boolean };

/** Rows read page by page, in the order the server gives. A refresh reads again what is loaded and changes it in place. */
export function useTableRows(panelId: string, token: string, target: TableRef | null, pageSize: number, sort: ServerSort, enabled: boolean) {
  const [state, setState] = useState<{ context: string; data: Loaded } | null>(null);
  const [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null);
  const context = target ? JSON.stringify([panelId, target.engine, target.database, target.table]) : "";
  const data = state?.context === context ? state.data : null;
  const latest = useRef({ data, target, sort, pageSize }), generation = useRef(0);
  latest.current = { data, target, sort, pageSize };
  const load = useCallback(async (mode: "first" | "more" | "refresh") => {
    const { data: before, target: ref, sort: order, pageSize: limit } = latest.current;
    if (!ref) return;
    const mine = ++generation.current;
    const rows = mode === "more" ? [...before?.rows ?? []] : [];
    const wanted = mode === "refresh" ? before?.rows.length ?? 0 : 0, column = order ? before?.columns[Number(order.id)] : undefined;
    setLoading(true); setError(null);
    try {
      let columns = before?.columns ?? [], total = rows.length, hasMore = false;
      for (let page = 0; page < 2 || rows.length < wanted; page++) {
        const read = () => callServerApi(panelId, token, "GET", `/api/databases/rows?${queryOf({ engine: ref.engine, database: ref.database, table: ref.table, limit, offset: rows.length, ...(order && column ? { sortBy: column, sortDir: order.dir } : {}) })}`);
        const response = await (mode === "refresh" ? withFreshGateway(read) : read());
        if (mine !== generation.current) return;
        const result = unwrap<QueryResult>(response);
        if (!response.ok || !result) throw new Error(response.error ?? t("Error al cargar filas"));
        rows.push(...result.rows ?? []);
        columns = result.columns ?? [];
        total = result.total ?? rows.length;
        hasMore = result.total !== undefined ? rows.length < result.total && !!result.rows?.length : (result.rows?.length ?? 0) >= limit;
        if (!hasMore) break;
      }
      setState({ context, data: { columns, rows, total, hasMore } });
    } catch (cause) { if (mine === generation.current) setError(cause instanceof Error ? cause.message : t("Error al cargar filas")); }
    finally { if (mine === generation.current) setLoading(false); }
  }, [panelId, token, context]);
  useEffect(() => {
    if (enabled && context) void load("first");
    return () => { generation.current++; };
  }, [enabled, context, pageSize, sort?.id, sort?.dir, load]);
  const reload = useCallback(() => load("refresh"), [load]), loadMore = useCallback(() => load("more"), [load]);
  return { data, loading, error, reload, loadMore };
}
