// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

import React from "react";
import { callServerApi, type HttpMethod } from "../../api/serverApi";
import { TablerLock, TablerLockOpen, TablerTrash } from "../../features/app/tabler-icons";
import { runServerMutation } from "../../hooks/useServerApi";
import { nativeText } from "../../i18n/native-text";
import type { BulkResult } from "../../lib/bulk-action";
import type { ServerBulkAction } from "./server-table-logic";

/** One write of a bulk action. Some modules answer 200 with `{ ok: false }`. */
export const bulkRequest = (panelId: string, token: string, method: HttpMethod, path: string, body?: unknown): Promise<BulkResult> =>
  runServerMutation(panelId, token, async () => {
    const response = await callServerApi(panelId, token, method, path, body);
    return response.ok && (response.data as { ok?: boolean } | undefined)?.ok === false ? { ...response, ok: false } : response;
  });

type Run<Row> = ServerBulkAction<Row>["run"];

export const bulkDelete = <Row,>(run: Run<Row>, applies?: (row: Row) => boolean): ServerBulkAction<Row> =>
  ({ id: "delete", label: nativeText("Eliminar"), icon: <TablerTrash size={16} />, danger: true, applies, run });

/** Enable and disable, each offered only for the rows that would change. */
export const bulkState = <Row,>(isOn: (row: Row) => boolean, run: (row: Row, on: boolean) => Promise<BulkResult>): ServerBulkAction<Row>[] => [
  { id: "enable", label: nativeText("Activar"), icon: <TablerLockOpen size={16} />, applies: row => !isOn(row), run: row => run(row, true) },
  { id: "disable", label: nativeText("Desactivar"), icon: <TablerLock size={16} />, applies: isOn, run: row => run(row, false) },
];
