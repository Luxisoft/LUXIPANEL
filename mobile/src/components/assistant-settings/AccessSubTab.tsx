import { DrawerScroll } from "../ui/DrawerScroll";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { ArrowLeftRight, Check, History, RefreshCw, Server, ShieldCheck, X } from "lucide-react-native";
import { luxAssistantProxy } from "../../api/client";
import { modulesApi } from "./agents/agents-api";
import { PROVIDER_ORDER, ProviderIcon } from "../ProviderIcon";
import { ProjectsPagerRN, usePager } from "../assistant/drawer/pager";
import { nativeText } from "../../i18n/native-text";
import { SegmentedControl } from "../ui/SegmentedControl";
import type { ThemeTokens } from "../../theme/colors";
import type { Messages } from "../../i18n/messages";
import { s } from "./styles";
import type { AssistantConfig, ApprovalMode, AuditEntry } from "./types";

type T = Messages["assistantSettings"];
type ApprovalState = { mode: ApprovalMode; autoApproveTools: string[] };

const EMERALD = "#10b981";
const PAGE_SIZE = 10;
const PROVIDER_ID_SET = new Set<string>(PROVIDER_ORDER);

/** Etiqueta amigable (sin jerga) por prefijo de módulo. Réplica reducida de
 *  `humanizeToolName` de WEB/assistant-api.ts. */
function humanizeToolName(name: string): string {
  const mod = name.split(".")[0] ?? "";
  const map: Record<string, string> = {
    monitor: "Revisando el servidor",
    files: "Trabajando con archivos",
    mail: "Gestionando el correo",
    nginx: "Configurando el sitio web",
    ssl: "Gestionando certificados",
    cron: "Programando tareas",
    backup: "Copias de seguridad",
    users: "Gestionando usuarios",
    firewall: "Ajustando el firewall",
    hosting: "Gestionando el hosting",
    dashboard: "Consultando el panel",
    cli: "Ejecutando en terminal",
  };
  return map[mod] ?? name;
}

type ViewProps = { panelId: string; token: string; t: T; tokens: ThemeTokens };
type AuditPage = { entries: AuditEntry[]; total: number; providers: string[] };

/** Access of the assistant: what it ran recently and what it may run without asking. */
export function AccessSubTab(props: ViewProps) {
  const { t, tokens } = props;
  const [view, setView] = useState("recent");
  return (
    <View style={s.root}>
      <View style={{ paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
        <SegmentedControl
          fill
          value={view}
          onChange={setView}
          items={[
            { key: "recent", label: t.accessTab.recentInvocations, icon: <History size={15} /> },
            { key: "approval", label: t.accessTab.autoApproveTitle, icon: <ShieldCheck size={15} /> },
          ]}
        />
      </View>
      {view === "recent" ? <RecentInvocations {...props} /> : <AutoApproval {...props} />}
    </View>
  );
}

/** One server page at a time; the previous page stays visible while the next one loads. */
function RecentInvocations({ panelId, token, t, tokens }: ViewProps) {
  const at = t.accessTab;
  const [query, setQuery] = useState<{ page: number; provider: string | null }>({ page: 0, provider: null });
  const [data, setData] = useState<AuditPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    const provider = query.provider ? `&provider=${encodeURIComponent(query.provider)}` : "";
    void luxAssistantProxy<Partial<AuditPage>>(panelId, token, "GET", `/api/ai/audit?limit=${PAGE_SIZE}&offset=${query.page * PAGE_SIZE}${provider}`).then((body) => {
      if (cancelled) return;
      if (!body || !Array.isArray(body.entries)) { setFailed(true); setLoading(false); return; }
      const total = body.total ?? body.entries.length;
      const last = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
      // The log keeps a bounded number of entries, so a page can disappear.
      if (query.page > last) { setQuery({ ...query, page: last }); return; }
      setData({ entries: body.entries, total, providers: body.providers ?? [] });
      setLoading(false);
    }).catch(() => { if (!cancelled) { setFailed(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [panelId, token, query, reloadKey]);

  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  return (
    <DrawerScroll style={s.scroll} contentContainerStyle={s.scrollContent} nestedScrollEnabled>
      <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{at.permissionsDescription}</Text>
      <View style={[s.rowStart, { gap: 6 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }}>
          {[null, ...(data?.providers ?? [])].map((id) => (
            <ProviderPill
              key={id ?? "all"}
              label={id ?? at.all}
              icon={id && PROVIDER_ID_SET.has(id) ? <ProviderIcon id={id} size={13} color={query.provider === id ? "#ffffff" : tokens.textMuted} /> : undefined}
              active={query.provider === id}
              onPress={() => { if (query.provider !== id) setQuery({ page: 0, provider: id }); }}
              tokens={tokens}
            />
          ))}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={nativeText("Actualizar")}
          onPress={() => setReloadKey((key) => key + 1)}
          style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
        >
          {loading ? <ActivityIndicator size="small" color={tokens.textMuted} /> : <RefreshCw size={15} color={tokens.textMuted} />}
        </Pressable>
      </View>
      {failed ? <Text style={[s.cardDesc, { color: tokens.warning }]}>{t.loadError}</Text> : null}
      {!data && !failed ? <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{t.loading}</Text> : null}
      {data && !data.entries.length ? <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{query.provider ? at.emptyProvider : at.emptyRecent}</Text> : null}
      {data?.entries.length ? (
        <View>{data.entries.map((entry) => <AuditRow key={String(entry.id ?? entry.ts)} e={entry} at={at} tokens={tokens} />)}</View>
      ) : null}
      {pageCount > 1 ? (
        <ProjectsPagerRN page={query.page} pageCount={pageCount} tokens={tokens} onPrev={() => setQuery({ ...query, page: query.page - 1 })} onNext={() => setQuery({ ...query, page: query.page + 1 })} />
      ) : null}
    </DrawerScroll>
  );
}

/** The "never ask again" list. It arrives whole with the assistant configuration. */
function AutoApproval({ panelId, token, t, tokens }: ViewProps) {
  const at = t.accessTab;
  const [approval, setApproval] = useState<ApprovalState | null>(null);
  const [failed, setFailed] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [toolTitles, setToolTitles] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    let cancelled = false;
    void luxAssistantProxy<{ config?: AssistantConfig }>(panelId, token, "GET", "/api/ai/config").then((body) => {
      if (cancelled) return;
      if (body?.config) setApproval(body.config.approval ?? { mode: "manual", autoApproveTools: [] });
      else setFailed(true);
    });
    void modulesApi.list(panelId, token).then((mods) => {
      if (cancelled) return;
      const map = new Map<string, string>();
      for (const mod of mods) for (const tool of mod.tools) if (tool.title) map.set(tool.name, tool.title);
      setToolTitles(map);
    });
    return () => { cancelled = true; };
  }, [panelId, token]);

  const revoke = useCallback(async (tool: string) => {
    if (!approval || revoking) return;
    const previous = approval;
    const next = approval.autoApproveTools.filter((name) => name !== tool);
    setApproval({ ...approval, autoApproveTools: next });
    setFailed(false);
    setRevoking(tool);
    try {
      const body = await luxAssistantProxy<{ config?: AssistantConfig }>(panelId, token, "PUT", "/api/ai/config", { approval: { autoApproveTools: next } });
      if (body?.config?.approval) setApproval(body.config.approval);
      else if (!body) { setApproval(previous); setFailed(true); }
    } finally {
      setRevoking(null);
    }
  }, [approval, revoking, panelId, token]);

  const pager = usePager(approval?.autoApproveTools ?? [], null, PAGE_SIZE);
  return (
    <DrawerScroll style={s.scroll} contentContainerStyle={s.scrollContent} nestedScrollEnabled>
      <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{at.autoApproveDescription}</Text>
      {approval?.mode === "auto" ? <Text style={[s.cardDesc, { color: tokens.warning }]}>{at.autoApproveModeAuto}</Text> : null}
      {failed ? <Text style={[s.cardDesc, { color: tokens.warning }]}>{t.loadError}</Text> : null}
      {!approval && !failed ? <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{t.loading}</Text> : null}
      {approval && !approval.autoApproveTools.length ? <Text style={[s.cardDesc, { color: tokens.textMuted }]}>{at.autoApproveEmpty}</Text> : null}
      <View>
        {pager.visible.map((tool) => {
          const title = toolTitles.get(tool) ?? humanizeToolName(tool);
          return (
            <View key={tool} style={[s.rowBetween, { gap: 10, borderTopWidth: 1, borderColor: tokens.border, paddingVertical: 8 }]}>
              <View style={{ flex: 1 }}>
                {title !== tool ? <Text style={[s.toggleLabel, { color: tokens.textPrimary }]} numberOfLines={1}>{title}</Text> : null}
                <Text style={[s.mono, { color: tokens.textMuted }]}>{tool}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${at.autoApproveRevoke} ${tool}`}
                onPress={() => void revoke(tool)}
                disabled={revoking !== null}
                style={{ minHeight: 36, justifyContent: "center", borderWidth: 1, borderColor: `${tokens.danger}55`, borderRadius: 6, paddingHorizontal: 12, opacity: revoking !== null ? 0.5 : 1 }}
              >
                <Text style={{ color: tokens.danger, fontSize: 12, fontWeight: "700" }}>{revoking === tool ? "…" : at.autoApproveRevoke}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {pager.hasPager ? <ProjectsPagerRN page={pager.page} pageCount={pager.pageCount} tokens={tokens} onPrev={pager.prev} onNext={pager.next} /> : null}
    </DrawerScroll>
  );
}

function AuditRow({ e, at, tokens }: { e: AuditEntry; at: T["accessTab"]; tokens: ThemeTokens }) {
  const isCross = e.kind === "cross-server";
  return (
    <View style={{ gap: 4, borderTopWidth: 1, borderColor: tokens.border, paddingVertical: 10 }}>
      <View style={[s.rowBetween, { gap: 8 }]}>
        <View style={[s.rowStart, { gap: 6, flex: 1 }]}>
          {e.success ? <Check size={14} color={EMERALD} /> : <X size={14} color={tokens.warning} />}
          {isCross ? <ArrowLeftRight size={13} color={tokens.brand} /> : null}
          <Text style={[s.mono, { color: tokens.textPrimary, flexShrink: 1 }]} numberOfLines={1}>{e.tool}</Text>
        </View>
        <Text style={{ fontSize: 10, color: tokens.textMuted }}>{new Date(e.ts).toLocaleTimeString()} · {e.durationMs}ms</Text>
      </View>
      {isCross ? (
        <View style={[s.rowStart, { gap: 5, flexWrap: "wrap" }]}>
          <Server size={12} color={tokens.brand} />
          <Text style={{ fontSize: 11, fontWeight: "700", color: tokens.textPrimary }}>{e.targetServerName || e.targetServerId}</Text>
          {e.targetHost ? <Text style={{ fontSize: 11, color: tokens.textMuted }}>· IP {e.targetHost}</Text> : null}
          {e.linuxUser ? <Text style={{ fontSize: 11, color: tokens.textMuted }}>· {e.linuxUser}</Text> : null}
        </View>
      ) : null}
      <Text style={{ fontSize: 10, color: tokens.textMuted }}>{e.provider}{e.username || e.userId ? ` · ${at.byUser} ${e.username || e.userId}` : ""}</Text>
    </View>
  );
}

function ProviderPill({ label, icon, active, onPress, tokens }: {
  label: string;
  icon?: React.ReactNode;
  active: boolean;
  onPress: () => void;
  tokens: ThemeTokens;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: "row", alignItems: "center", gap: 6,
        paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1,
        borderColor: active ? tokens.brand : tokens.border,
        backgroundColor: active ? tokens.brand : tokens.bgCardSolid,
      }}
    >
      {icon}
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: active ? "#ffffff" : tokens.textSecondary, textTransform: "capitalize" }}>{label}</Text>
    </Pressable>
  );
}

export default AccessSubTab;
