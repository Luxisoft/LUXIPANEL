// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useModuleCatalog } from "./use-module-catalog";
import { useEffect, useMemo, useRef, useState } from "react";
import { CompactPager } from "@/components/ui/CompactPager";
import {
  assistantApi,
  assistantAuditApi,
  humanizeToolName,
  PROVIDER_ORDER,
  type ApprovalConfigState,
  type AuditPage,
  type AssistantProviderId,
  type ResolvedModule,
} from "./assistant-api";
import { ProviderIcon } from "./ProviderIcon";
import { mergeNamespaces, useAssistantI18n } from "./i18n";

type AccessTabMessages = {
  all: string;
  permissionsTitle: string;
  permissionsDescription: string;
  recentInvocations: string;
  refreshAriaLabel: string;
  loading: string;
  emptyRecent: string;
  emptyProvider: string;
  byUser: string;
  crossServerTitle: string;
  autoApproveTitle: string;
  autoApproveDescription: string;
  autoApproveEmpty: string;
  autoApproveRevoke: string;
  autoApproveModeAuto: string;
  /** Prefix rendered before the command in a cross-server audit entry ("$ "). */
  cmdPrefix: string;
  /** Label prefix before a masked password value in an audit entry. */
  passwordLabel: string;
  /** Label prefix before a masked passphrase value in an audit entry. */
  passphraseLabel: string;
  /** Summary label for the collapsible private-key block in an audit entry. */
  privateKeyLabel: string;
};

// Type-only fallback string shape; actual strings live in the i18n locale files
// and are deep-merged at runtime (see useAssistantI18n + mergeNamespaces).
const accessTabFallback: AccessTabMessages = {
  all: "",
  permissionsTitle: "",
  permissionsDescription: "",
  recentInvocations: "",
  refreshAriaLabel: "",
  loading: "",
  emptyRecent: "",
  emptyProvider: "",
  byUser: "",
  crossServerTitle: "",
  autoApproveTitle: "",
  autoApproveDescription: "",
  autoApproveEmpty: "",
  autoApproveRevoke: "",
  autoApproveModeAuto: "",
  cmdPrefix: "$ ",
  passwordLabel: "password: ",
  passphraseLabel: "passphrase: ",
  privateKeyLabel: "private key",
};

const PROVIDER_ID_SET = new Set<string>(PROVIDER_ORDER);
function isProviderId(p: string): p is AssistantProviderId {
  return PROVIDER_ID_SET.has(p);
}

const PAGE_SIZE = 10;
const VIEWS = [["recent", "ti-history"], ["approval", "ti-shield-check"]] as const;
type View = (typeof VIEWS)[number][0];

export function AccessTab() {
  const i18n = useAssistantI18n() as ReturnType<typeof useAssistantI18n> & {
    accessTab?: Partial<AccessTabMessages>;
    conversationMedia?: { previous?: string; next?: string };
  };
  const t = mergeNamespaces(accessTabFallback, i18n.accessTab);
  const pager = { prevLabel: i18n.conversationMedia?.previous, nextLabel: i18n.conversationMedia?.next };
  const [view, setView] = useState<View>("recent");
  const tabs = useRef<HTMLDivElement>(null);

  return (
    <div className="px-3 @xl:px-0">
      <div
        ref={tabs}
        role="tablist"
        aria-label={t.permissionsTitle}
        className="flex gap-1 overflow-x-auto border-b border-border"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const next = view === "recent" ? 1 : 0;
          setView(VIEWS[next][0]);
          tabs.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
        }}
      >
        {VIEWS.map(([id, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`assistant-access-tab-${id}`}
            aria-selected={view === id}
            aria-controls="assistant-access-panel"
            tabIndex={view === id ? 0 : -1}
            onClick={() => setView(id)}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-xs font-medium transition-colors ${
              view === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className={`ti ${icon} text-sm`} aria-hidden></i>
            {id === "recent" ? t.recentInvocations : t.autoApproveTitle}
          </button>
        ))}
      </div>
      <div id="assistant-access-panel" role="tabpanel" aria-labelledby={`assistant-access-tab-${view}`}>
        {view === "recent" ? <RecentInvocations t={t} pager={pager} /> : <AutoApproval t={t} pager={pager} />}
      </div>
    </div>
  );
}

interface ViewProps {
  t: AccessTabMessages;
  pager: { prevLabel?: string; nextLabel?: string };
}

/** One server page at a time; the previous page stays visible while loading. */
function RecentInvocations({ t, pager }: ViewProps) {
  const [query, setQuery] = useState<{ page: number; provider: string | null }>({ page: 0, provider: null });
  const [data, setData] = useState<AuditPage | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    assistantAuditApi
      .page({ limit: PAGE_SIZE, offset: query.page * PAGE_SIZE, provider: query.provider })
      .then((next) => {
        if (cancelled) return;
        const last = Math.max(0, Math.ceil(next.total / PAGE_SIZE) - 1);
        // The log keeps a bounded number of entries, so a page can disappear.
        if (query.page > last) { setQuery({ ...query, page: last }); return; }
        setData(next);
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setErr((e as Error).message);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [query, reloadKey]);

  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  return (
    <div className="py-3">
      <p className="text-xs text-muted-foreground">{t.permissionsDescription}</p>
      <div className="mt-3 flex items-center gap-1 border-b border-border pb-2">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {[null, ...(data?.providers ?? [])].map((id) => (
            <button
              key={id ?? "all"}
              type="button"
              aria-pressed={query.provider === id}
              onClick={() => { if (query.provider !== id) setQuery({ page: 0, provider: id }); }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                query.provider === id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent"
              }`}
            >
              {id && isProviderId(id) && <ProviderIcon id={id} className="text-sm" />}
              <span className={id ? "capitalize" : undefined}>{id ?? t.all}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-accent"
          aria-label={t.refreshAriaLabel}
          title={t.refreshAriaLabel}
        >
          <i className={`ti ti-refresh ${loading ? "animate-spin" : ""}`} aria-hidden></i>
        </button>
      </div>

      {err && <p role="alert" className="py-3 text-xs text-amber-500">{err}</p>}
      {!data && !err && <p role="status" className="py-3 text-xs text-muted-foreground">{t.loading}</p>}
      {data && data.entries.length === 0 && (
        <p className="py-3 text-xs text-muted-foreground">{query.provider ? t.emptyProvider : t.emptyRecent}</p>
      )}
      {data && data.entries.length > 0 && (
        <ul aria-busy={loading} className="divide-y divide-border">
          {data.entries.map((e) => {
            const isCross = e.kind === "cross-server";
            return (
              <li key={String(e.id ?? e.ts)} className="py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <i
                  className={`ti ${e.success ? "ti-check text-emerald-500" : "ti-x text-amber-500"}`}
                  aria-hidden
                ></i>
                {isCross && <i className="ti ti-arrows-cross text-sky-500" aria-hidden title={t.crossServerTitle}></i>}
                <span className="font-mono truncate">{e.tool}</span>
              </div>
              <span className="text-[10px] text-muted-foreground shrink-0">
                {new Date(e.ts).toLocaleTimeString()} · {e.durationMs}ms
              </span>
            </div>

            {isCross && (
              <div className="mt-1 space-y-0.5 rounded bg-sky-500/5 px-1.5 py-1 text-[10px]">
                <div className="flex items-center gap-1 flex-wrap">
                  <i className="ti ti-server text-sky-500" aria-hidden></i>
                  <span className="font-medium">{e.targetServerName || e.targetServerId}</span>
                  {e.targetHost && <span className="text-muted-foreground">· IP {e.targetHost}</span>}
                  {e.linuxUser && <span className="text-muted-foreground">· {e.linuxUser}</span>}
                </div>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground mt-0.5">
              <span className="rounded bg-muted px-1 py-0.5 mr-1">{e.provider}</span>
              {(e.username || e.userId) && (
                <span className="opacity-70">{t.byUser} {e.username || e.userId}</span>
              )}
            </p>
              </li>
            );
          })}
        </ul>
      )}
      {pageCount > 1 && (
        <CompactPager
          touch
          page={query.page}
          pageCount={pageCount}
          onPrev={() => setQuery({ ...query, page: query.page - 1 })}
          onNext={() => setQuery({ ...query, page: query.page + 1 })}
          className="border-t border-border px-0 pt-3"
          {...pager}
        />
      )}
    </div>
  );
}

/** The "never ask again" allowlist. It arrives whole with the assistant config. */
function AutoApproval({ t, pager }: ViewProps) {
  // "Aprobación automática": the approval config's never-ask-again allowlist.
  const [approval, setApproval] = useState<ApprovalConfigState | null>(null);
  const [approvalErr, setApprovalErr] = useState<string | null>(null);
  const [modules, setModules] = useState<ResolvedModule[]>([]);
  useModuleCatalog(setModules);
  const [revoking, setRevoking] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    assistantApi
      .getConfig()
      .then((cfg) => {
        if (!cancelled) setApproval(cfg.approval ?? { mode: "manual", autoApproveTools: [] });
      })
      .catch((e) => {
        if (!cancelled) setApprovalErr((e as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Human title per tool name (module catalog first, generic humanizer after).
  const toolTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const mod of modules) {
      for (const tool of mod.tools) {
        if (tool.title) map.set(tool.name, tool.title);
      }
    }
    return map;
  }, [modules]);

  async function revokeAutoApprove(tool: string) {
    if (!approval || revoking) return;
    const prev = approval;
    const next = approval.autoApproveTools.filter((x) => x !== tool);
    // Optimistic removal with rollback on failure.
    setApproval({ ...approval, autoApproveTools: next });
    setApprovalErr(null);
    setRevoking(tool);
    try {
      const cfg = await assistantApi.setAutoApproveTools(next);
      if (cfg.approval) setApproval(cfg.approval);
    } catch (e) {
      setApproval(prev);
      setApprovalErr((e as Error).message);
    } finally {
      setRevoking(null);
    }
  }

  const [page, setPage] = useState(0);
  const tools = approval?.autoApproveTools ?? [];
  const pageCount = Math.max(1, Math.ceil(tools.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  return (
    <div className="py-3 text-xs">
      <p className="text-muted-foreground">{t.autoApproveDescription}</p>
      {approval?.mode === "auto" && <p className="mt-2 text-amber-500">{t.autoApproveModeAuto}</p>}
      {approvalErr && <p role="alert" className="mt-2 text-amber-500">{approvalErr}</p>}
      {approval === null && !approvalErr && <p role="status" className="mt-3 text-muted-foreground">{t.loading}</p>}
      {approval !== null && tools.length === 0 && <p className="mt-3 text-muted-foreground">{t.autoApproveEmpty}</p>}
      {tools.length > 0 && (
        <ul className="mt-3 divide-y divide-border border-t border-border">
          {tools.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE).map((tool) => {
            const title = toolTitles.get(tool) ?? humanizeToolName(tool).label;
            return (
              <li key={tool} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  {title && title !== tool && <p className="text-foreground">{title}</p>}
                  <p className="break-all font-mono text-[10px] text-muted-foreground">{tool}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void revokeAutoApprove(tool)}
                  disabled={revoking !== null}
                  className="min-h-9 shrink-0 rounded-md border border-red-500/30 px-3 text-[11px] text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                >
                  {revoking === tool
                    ? <i className="ti ti-loader-2 animate-spin" aria-hidden></i>
                    : t.autoApproveRevoke}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pageCount > 1 && (
        <CompactPager
          touch
          page={current}
          pageCount={pageCount}
          onPrev={() => setPage(current - 1)}
          onNext={() => setPage(current + 1)}
          className="border-t border-border px-0 pt-3"
          {...pager}
        />
      )}
    </div>
  );
}
