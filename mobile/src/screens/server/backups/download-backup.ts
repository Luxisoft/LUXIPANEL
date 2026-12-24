// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { getDirect } from "../../../api/serverApi";
import { nativeText as t } from "../../../i18n/native-text";
import type { Backup } from "./backup-logic";

/** Streams the archive to the phone's cache and opens the share sheet. */
export async function downloadBackup(panelId: string, backup: Backup): Promise<void> {
  const target = getDirect(panelId);
  if (!target || !FileSystem.cacheDirectory) throw new Error(t("Conecta el servidor para descargar la copia."));
  const name = (backup.label || `backup-${backup.id}`).replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 100);
  const uri = `${FileSystem.cacheDirectory}${name.endsWith(".tar.gz") ? name : `${name}.tar.gz`}`;
  const transfer = (current: typeof target) => FileSystem.downloadAsync(`${current.baseUrl}/api/backups/${encodeURIComponent(backup.id)}/download`, uri,
    { headers: { Authorization: `Bearer ${current.jwt}`, "x-client-platform": "app", ...(current.bridgeSessionId ? { "X-Bridge-Session-Id": current.bridgeSessionId } : {}) } });
  let result = await transfer(target);
  if (result.status === 401 && target.relogin) {
    const fresh = await target.relogin();
    if (fresh) result = await transfer(fresh);
  }
  if (result.status < 200 || result.status >= 300) throw new Error(t("No se pudo descargar el backup"));
  if (!await Sharing.isAvailableAsync()) throw new Error(t("No se puede compartir el archivo en este dispositivo."));
  await Sharing.shareAsync(result.uri);
}
