// SPDX-License-Identifier: AGPL-3.0-only
import type { DataTableQuickActionConfig } from "@/components/ui/DataTable";

/** Shared bulk actions. Without a label the table uses its own translation. */
export const BULK_ENABLE: DataTableQuickActionConfig = { id: "enable", icon: "ti-player-play" };
export const BULK_DISABLE: DataTableQuickActionConfig = { id: "disable", icon: "ti-player-pause" };
export const BULK_TEST: DataTableQuickActionConfig = { id: "test", icon: "ti-plug-connected" };
export const BULK_DELETE: DataTableQuickActionConfig = { id: "delete", icon: "ti-trash", variant: "danger" };
export const BULK_DELETE_ONLY = [BULK_DELETE];
export const BULK_TOGGLE_DELETE = [BULK_ENABLE, BULK_DISABLE, BULK_DELETE];
export const BULK_TEST_DELETE = [BULK_TEST, BULK_DELETE];
