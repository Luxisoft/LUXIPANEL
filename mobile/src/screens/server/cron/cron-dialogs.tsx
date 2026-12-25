import { localizeServerError } from '../../../lib/server-error-localization';
/** Run logs of a cron job or agent, and the sudo password asked by the service actions. */
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useTheme } from "../../../hooks/useTheme";
import { getThemeTokens, withAlpha } from "../../../theme/colors";
import { getMessages, formatMessage } from "../../../i18n";
import { loadSessionState } from "../../../lib/session-state";
import { Field, DialogFooter } from "../../../components/server/Form";
import { pillColors, type PillKind } from "../../../components/server/badges";
import { Input } from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import { TablerChevronLeft, TablerChevronRight, TablerRefresh } from "../../../features/app/tabler-icons";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { userQuery, type CronRun } from "./cron-types";

// ── Diálogo de registros de ejecución (tarea cron o agente IA) ───────────────
export function LogsDialog({
  panelId,
  token,
  kind,
  targetId,
  name,
  user = "",
  onClose,
}: {
  panelId: string;
  token: string;
  kind: "job" | "agent";
  targetId: string;
  name: string;
  /** Linux account whose crontab holds the job. */
  user?: string;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const language = loadSessionState().language;
  const t = getMessages(language).serverCron;
  // Tareas clásicas → /api/cron/jobs/:id/logs ; agentes IA → /api/cron/ai-jobs/:id/logs.
  const base = kind === "job" ? "jobs" : "ai-jobs";
  const query = userQuery(user);

  const [runs, setRuns] = useState<CronRun[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CronRun | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [contentError, setContentError] = useState(false);

  const loadRuns = useCallback(async () => {
    setLoadingRuns(true);
    setRunsError(null);
    const res = await callServerApi(panelId, token, "GET", `/api/cron/${base}/${encodeURIComponent(targetId)}/logs${query}`);
    setLoadingRuns(false);
    if (!res.ok) {
      setRuns([]);
      setRunsError(res.error ?? t.logs.loadError);
      return;
    }
    setRuns(unwrap<CronRun[]>(res) ?? []);
  }, [panelId, token, base, targetId, query, t.logs.loadError]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const openRun = useCallback(
    async (run: CronRun) => {
      if (!run.file) return;
      setSelected(run);
      setContent(null);
      setContentError(false);
      setLoadingContent(true);
      const res = await callServerApi(
        panelId,
        token,
        "GET",
        `/api/cron/${base}/${encodeURIComponent(targetId)}/logs/${encodeURIComponent(run.file)}${query}`,
      );
      setLoadingContent(false);
      if (!res.ok) {
        setContentError(true);
        return;
      }
      const data = unwrap<{ file?: string; content?: string }>(res);
      setContent(data?.content ?? "");
    },
    [panelId, token, base, targetId, query],
  );

  const runLabel = (run: CronRun) => {
    if (run.startedAt) {
      const d = new Date(run.startedAt);
      if (!Number.isNaN(d.getTime())) return d.toLocaleString();
    }
    return (run.file ?? "—").replace(/\.log$/, "");
  };

  const Pill = ({ label, kind: pk }: { label: string; kind: PillKind }) => {
    const c = pillColors(tokens, pk);
    return (
      <View style={{ alignSelf: "flex-start", borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: c.bg, borderColor: c.border }}>
        <Text style={{ color: c.text, fontSize: 11, fontWeight: "500" }}>{label}</Text>
      </View>
    );
  };

  const RunStatus = ({ run }: { run: CronRun }) => {
    if (run.running) return <Pill label={t.logs.running} kind="amber" />;
    if (typeof run.exitCode === "number" && run.exitCode !== 0) return <Pill label={formatMessage(t.logs.exitError, { code: run.exitCode })} kind="danger" />;
    return <Pill label={formatMessage(t.logs.ok, { ms: run.durationMs ?? 0 })} kind="ok" />;
  };

  return (
    <Modal visible onClose={onClose} title={formatMessage(t.logs.titleFor, { name })} language={language} scrollable={false} fillHeight>
      <View style={{ flex: 1, gap: 10 }}>
        {!selected ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t.logs.pickRun}</Text>
              <Pressable onPress={() => void loadRuns()} hitSlop={8} style={{ padding: 4 }}>
                <TablerRefresh size={18} color={tokens.textMuted} />
              </Pressable>
            </View>
            {loadingRuns ? (
              <View style={{ paddingVertical: 28, alignItems: "center" }}>
                <ActivityIndicator color={tokens.brand} />
              </View>
            ) : runsError ? (
              <Text style={{ color: tokens.danger, fontSize: 13, paddingVertical: 8 }}>{localizeServerError(runsError)}</Text>
            ) : runs.length === 0 ? (
              <Text style={{ color: tokens.textMuted, fontSize: 13, paddingVertical: 20, textAlign: "center" }}>{t.logs.empty}</Text>
            ) : (
              <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
                {runs.map((run, i) => (
                  <Pressable
                    key={run.file ?? String(i)}
                    onPress={() => void openRun(run)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: tokens.border }}
                  >
                    <Text numberOfLines={1} style={{ color: tokens.textSecondary, fontSize: 13, flex: 1 }}>
                      {runLabel(run)}
                    </Text>
                    <RunStatus run={run} />
                    <TablerChevronRight size={16} color={tokens.textMuted} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => {
                  setSelected(null);
                  setContent(null);
                  setContentError(false);
                }}
                hitSlop={8}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, padding: 4 }}
              >
                <TablerChevronLeft size={18} color={tokens.brand} />
                <Text style={{ color: tokens.brand, fontSize: 13 }}>{t.logs.back}</Text>
              </Pressable>
              <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12, flex: 1, textAlign: "right" }}>
                {runLabel(selected)}
              </Text>
              <Pressable onPress={() => void openRun(selected)} hitSlop={8} style={{ padding: 4 }}>
                <TablerRefresh size={18} color={tokens.textMuted} />
              </Pressable>
            </View>
            {loadingContent ? (
              <View style={{ paddingVertical: 28, alignItems: "center" }}>
                <ActivityIndicator color={tokens.brand} />
              </View>
            ) : contentError ? (
              <Text style={{ color: tokens.danger, fontSize: 13, paddingVertical: 8 }}>{t.logs.contentError}</Text>
            ) : (
              <ScrollView style={{ flex: 1, borderRadius: 8, backgroundColor: withAlpha(tokens.textMuted, 0.08) }} contentContainerStyle={{ padding: 10 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator>
                  <Text
                    selectable
                    style={{ color: tokens.textSecondary, fontSize: 11, lineHeight: 16, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }}
                  >
                    {content && content.length > 0 ? content : t.logs.contentEmpty}
                  </Text>
                </ScrollView>
              </ScrollView>
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

// ── Diálogo de contraseña sudo (install / activar / desactivar servicio) ─────
/**
 * Aparece cuando una acción del daemon devuelve `SUDO_PASSWORD_REQUIRED`/
 * `SUDO_PASSWORD_INVALID`. El install/service del panel acepta `sudoPassword`,
 * así que reintentamos con lo que el usuario escriba (en el modelo de una sola
 * passphrase de LP suele resolverse solo, pero si la passphrase de login no es
 * la de sudo, hay que pedirla).
 */
export function SudoPasswordModal({
  busy,
  error,
  onSubmit,
  onClose,
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (password: string) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const language = loadSessionState().language;
  const t = getMessages(language).serverCron;
  const [pw, setPw] = useState("");

  return (
    <Modal
      visible
      onClose={onClose}
      title={t.sudo.title}
      language={language}
      footer={
        <DialogFooter
          onCancel={onClose}
          cancelLabel={t.sudo.cancel}
          onSubmit={() => onSubmit(pw)}
          submitLabel={t.sudo.submit}
          submitting={busy}
          disabled={!pw.trim()}
        />
      }
    >
      <Text style={{ color: tokens.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 14 }}>{t.sudo.desc}</Text>
      <Field label={t.sudo.label}>
        <Input value={pw} onChangeText={setPw} placeholder={t.sudo.placeholder} autoCapitalize="none" autoCorrect={false} secureToggle secureTextEntry />
      </Field>
      {error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(error)}</Text> : null}
    </Modal>
  );
}
