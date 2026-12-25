// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import type { ThemeTokens } from "../../../theme/colors";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { fmtBytes } from "./settings-types";

const ENDPOINT = "/api/admin/cache-modules";
const MIN_SECONDS = 30;
const MAX_SECONDS = 86_400;

type CacheRow = {
  module: string;
  collection: string;
  source?: string;
  collector?: string;
  enabled?: boolean;
  intervalSeconds: number;
  /** Unix seconds. */
  lastCollectedAt?: number | null;
  engineStat?: { bytes?: number; durationMs?: number; wallMs?: number } | null;
  panelMetrics?: { hitRatio: number; observed: number } | null;
};

const keyOf = (row: CacheRow) => `${row.module}/${row.collection}`;

export function cacheAge(unixSeconds: number | null | undefined, now = Date.now()): string {
  if (!unixSeconds) return "—";
  const age = Math.max(0, Math.floor(now / 1000 - unixSeconds));
  if (age < 60) return nativeText("hace {n}s", { n: age });
  if (age < 3600) return nativeText("hace {n}m", { n: Math.floor(age / 60) });
  if (age < 86_400) return nativeText("hace {n}h", { n: Math.floor(age / 3600) });
  return nativeText("hace {n}d", { n: Math.floor(age / 86_400) });
}

function duration(ms?: number): string {
  if (!ms || ms <= 0) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

/** How often the panel refreshes its copy of each module's data. `refreshKey` reloads it in place. */
export function CacheModulesTab({ panelId, token, tokens, refreshKey, onSaved, onError, onOpenModules }: {
  panelId: string; token: string; tokens: ThemeTokens; refreshKey: number;
  onSaved: (message: string) => void; onError: (message?: string) => void; onOpenModules?: () => void;
}) {
  const [rows, setRows] = useState<CacheRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void callServerApi(panelId, token, "GET", ENDPOINT).then((res) => {
      if (cancelled) return;
      const list = unwrap<CacheRow[]>(res);
      setFailed(!Array.isArray(list));
      if (Array.isArray(list)) setRows([...list].sort((a, b) => a.module.localeCompare(b.module) || a.collection.localeCompare(b.collection)));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [panelId, token, refreshKey]);

  const save = useCallback(async (row: CacheRow, draft: string) => {
    const key = keyOf(row);
    const intervalSeconds = Math.max(MIN_SECONDS, Math.min(MAX_SECONDS, Math.round(Number(draft) || 0)));
    setDrafts((all) => ({ ...all, [key]: String(intervalSeconds) }));
    setSaving(key);
    try {
      const out = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "PUT", `${ENDPOINT}/${encodeURIComponent(row.module)}/${encodeURIComponent(row.collection)}`, { intervalSeconds }));
      if (!out.ok) { onError(out.error); return; }
      setRows((all) => all?.map((item) => keyOf(item) === key ? { ...item, intervalSeconds } : item) ?? null);
      setDrafts(({ [key]: _saved, ...rest }) => rest);
      onSaved(nativeText("{module}/{collection} actualizado", { module: row.module, collection: row.collection }));
    } finally { setSaving(null); }
  }, [panelId, token, onSaved, onError]);

  const groups = new Map<string, CacheRow[]>();
  for (const row of rows ?? []) groups.set(row.module, [...(groups.get(row.module) ?? []), row]);

  const intro = nativeText("El panel guarda una copia de los datos de cada módulo para abrirlo más rápido. Aquí eliges cada cuántos segundos se actualiza esa copia. Los módulos se activan o desactivan en {link}.", { link: "\n" }).split("\n");
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>
        {intro[0]}<Text accessibilityRole="link" onPress={onOpenModules} style={{ color: tokens.brand }}>{nativeText("Módulos")}</Text>{intro[1]}
      </Text>
      {failed ? <InfoBox tone="danger">{nativeText("No se pudo completar la operación")}</InfoBox> : null}
      {!rows && !failed ? <ModuleLoading /> : null}
      <View>
        {[...groups].map(([module, items]) => {
          const expanded = open.includes(module);
          const Chevron = expanded ? ChevronDown : ChevronRight;
          return (
            <View key={module} style={{ borderTopWidth: 1, borderColor: tokens.border }}>
              <Pressable
                accessibilityRole="button" accessibilityLabel={module} accessibilityState={{ expanded }}
                onPress={() => setOpen((all) => expanded ? all.filter((id) => id !== module) : [...all, module])}
                style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600", textTransform: "capitalize" }}>{module}</Text>
                  <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText("{active} de {total} colecciones activas", { active: items.filter((row) => row.enabled).length, total: items.length })}</Text>
                </View>
                <Chevron size={18} color={tokens.textMuted} />
              </Pressable>
              {expanded ? items.map((row) => {
                const key = keyOf(row);
                const draft = drafts[key];
                const facts = [
                  [nativeText("Último refresco"), cacheAge(row.lastCollectedAt)],
                  [nativeText("Duración"), duration(row.engineStat?.wallMs ?? row.engineStat?.durationMs)],
                  [nativeText("Tamaño"), row.engineStat?.bytes ? fmtBytes(row.engineStat.bytes) : "—"],
                  [nativeText("Tasa de aciertos"), row.panelMetrics?.observed ? `${Math.round(row.panelMetrics.hitRatio * 100)}%` : "—"],
                ];
                return (
                  <View key={key} style={{ gap: 8, borderTopWidth: 1, borderColor: tokens.border, paddingVertical: 12, paddingLeft: 10 }}>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{row.collection}</Text>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: row.enabled ? tokens.success : tokens.textMuted }} />
                      <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{row.enabled ? nativeText("Activa") : nativeText("Inactiva")} · {row.source === "system-collector" ? row.collector ?? "collector" : "sidecar"}</Text>
                    </View>
                    <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{facts.map(([name, value]) => `${name}: ${value}`).join("  ·  ")}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{nativeText("Intervalo (s)")}</Text>
                      <View style={{ width: 96 }}>
                        <Input accessibilityLabel={`${nativeText("Intervalo (s)")} ${key}`} keyboardType="number-pad" value={draft ?? String(row.intervalSeconds)} onChangeText={(value) => setDrafts((all) => ({ ...all, [key]: value }))} />
                      </View>
                      {draft !== undefined && draft !== String(row.intervalSeconds) ? (
                        <Button label={nativeText("Guardar intervalo")} size="sm" loading={saving === key} disabled={saving !== null} onPress={() => void save(row, draft)} />
                      ) : null}
                    </View>
                  </View>
                );
              }) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
