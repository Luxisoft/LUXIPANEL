import { fillField } from "/scripts/extracted/lib/dirty-form.js";
  import { watchModuleData } from "/scripts/extracted/lib/live-data.js";
import { api } from "/scripts/extracted/lib/api-client.js?v=20260506a";
  import { awaitJob } from "/scripts/extracted/lib/job-poll.js?v=1";
  import { openConfirm } from "/scripts/extracted/lib/confirm.js?v=3";
  import { SCRIPT_INIT_COOLDOWN_MS } from "/scripts/extracted/lib/script-init.js";
  import { runInstall, bindInstallModalClose } from "/scripts/extracted/lib/install-modal.js?v=1";
  import { requestAssistant } from "/scripts/extracted/lib/assistant-request.js?v=1";
  import { escapeHtml } from "/scripts/extracted/lib/escape.js";
  import { createPageI18n } from "/scripts/extracted/lib/page-i18n.js";
  import { showToast as showSharedToast } from "/scripts/extracted/lib/toast.js";
  import { confirmMutateReload } from "/scripts/extracted/lib/crud.js";
  import { openDialog } from "/scripts/extracted/lib/dom.js";
  import { readScopedPreference, writeScopedPreference } from "/scripts/extracted/lib/scoped-preferences.js";
  import { createTableFeed, DATATABLE_EVENTS } from "/scripts/extracted/lib/datatable-events.js";
  import { runBulkAction, type BulkDetail } from "/scripts/extracted/lib/bulk-action.js";
  import { FW_BANS_TABLE_ID, FW_JAILS_TABLE_ID, FW_RULES_TABLE_ID } from "@/config/tables/firewall-table-config";
  import { banRows, jailRows, opensSsh, ruleRow, type Jail, type UfwRule } from "./rows";

  // F-03/T-08: trío i18n compartido; solo cambia el id del payload.
  const { loadI18n, t, fmt } = createPageI18n("firewall-i18n");

  // Navigation epoch: bumped on init() and on astro:before-swap. Captured by
  // every loader BEFORE its fetch; a response whose captured epoch != current is
  // discarded (the user navigated / re-entered), so a late reply can never paint
  // the wrong target's page.
  let firewallRunId = 0;
  // Per-loader fetch stamps. Each loader bumps ITS OWN counter at fetch-start and
  // discards any response whose stamp is stale — this is the "estampar antes del
  // fetch, descartar atemporalmente" guard for rapid re-calls of the SAME loader
  // (e.g. two mutations within the 4s cooldown). We use one counter per loader on
  // purpose: the four loaders write DISJOINT DOM and run concurrently in init(),
  // so a single shared ++counter would make each sibling wrongly invalidate the
  // others. `firewallRunId` (epoch) handles navigation; these handle supersession.
  let statusRun = 0;
  let rulesRun = 0;
  let jailsRun = 0;
  let auditRun = 0;
  let auditProgressRun = 0;
  let auditReportRun = 0;
  // In-flight security-audit (Lynis) start request. Aborted on SPA navigation so
  // a scan launched right before leaving can't land its result on the wrong
  // target/page. api-client swallows the AbortError into a non-ok status-0
  // response, so we detect the abort via `signal.aborted` (see startAudit).
  let auditAbort: AbortController | null = null;
  let auditSupported: boolean | null = null;
  let scannersRun = 0;
  let fail2banJails: Jail[] = [];
  const feed = createTableFeed([FW_RULES_TABLE_ID, FW_BANS_TABLE_ID, FW_JAILS_TABLE_ID]);
  feed.bindReady();
  let activeFirewallTab = "";
  let firewallInstalled: boolean | null = null;

  // Escape user/target-controlled strings before interpolating into innerHTML
  // (jail names, IPs, rule comments come from the connected server / user input).
  // F-02: era el escapador canónico de 5 caracteres, copiado.
  const esc = escapeHtml;

  function isFirewallPage(): boolean {
    return !!document.getElementById("fw-status-card");
  }

  function isActiveRun(runId: number): boolean {
    return isFirewallPage() && runId === firewallRunId;
  }

  function hideSecurityAuditSection() {
    const section = document.getElementById("security-audit-section");
    if (section) section.classList.add("hidden");
    document.getElementById("fw-tab-audit")?.classList.add("hidden");
    if (activeFirewallTab === "audit") selectFirewallTab("rules");
  }
  function isSecurityAuditEnabled(): boolean {
    const section = document.getElementById("security-audit-section");
    return section?.getAttribute("data-enabled") === "true";
  }

  /** F-04: toast compartido, con el auto-ocultado histórico de 3000 ms. */
  function showToast(msg: string, ok = true) {
    showSharedToast(msg, ok, { durationMs: 3000 });
  }

  function applyFirewallTab() {
    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-firewall-tab]")) {
      const selected = button.dataset.firewallTab === activeFirewallTab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    document.getElementById("fw-rules-panel")?.classList.toggle("hidden", activeFirewallTab !== "rules" || firewallInstalled === false);
    document.getElementById("fw-fail2ban-panel")?.classList.toggle("hidden", activeFirewallTab !== "fail2ban");
    document.getElementById("security-audit-section")?.classList.toggle("hidden", activeFirewallTab !== "audit" || !isSecurityAuditEnabled() || auditSupported === false);
    document.getElementById("fw-not-installed")?.classList.toggle("hidden", firewallInstalled !== false || activeFirewallTab !== "rules");
  }

  function selectFirewallTab(tab: string, load = true) {
    if (!["audit", "rules", "fail2ban"].includes(tab)) tab = isSecurityAuditEnabled() && auditSupported !== false ? "audit" : "rules";
    if (tab === "audit" && (!isSecurityAuditEnabled() || auditSupported === false)) tab = "rules";
    activeFirewallTab = tab;
    writeScopedPreference("firewall", "active-tab", tab);
    applyFirewallTab();
    if (load) {
      if (tab === "rules") void loadRules();
      else if (tab === "fail2ban") void loadJails();
      else { void loadAuditReports(); void loadScanners(); }
    }
  }

  // UFW installation state belongs to its own tab; Fail2ban and the audit
  // remain independently accessible on the selected server.
  function setInstalledView(installed: boolean) {
    firewallInstalled = installed;
    document.getElementById("fw-status-card")?.classList.toggle("hidden", !installed);
    applyFirewallTab();
  }

  async function loadStatus() {
    const epoch = firewallRunId;
    const myRun = ++statusRun;
    const res = await api.get<any>("/api/firewall/status");
    if (myRun !== statusRun || !isActiveRun(epoch)) return;
    if (!res.ok) {
      const label = document.getElementById("fw-status-label");
      if (label) { label.textContent = res.error || t("runtime.statusError", "No se pudo consultar el estado"); label.className = "text-sm font-semibold text-destructive"; }
      return;
    }
    const d = res.data as any;
    const installed = d?.ufw?.installed ?? false;
    setInstalledView(installed);
    if (!installed) return; // nothing else to render until UFW is installed
    const enabled = d?.ufw?.active ?? false;
    const logLevel = document.getElementById("fw-log-level") as HTMLSelectElement | null;
    const currentLevel = String(d?.ufw?.logging || "").match(/\b(off|low|medium|high|full)\b/i)?.[1]?.toLowerCase();
    // The level is saved with its own button: keep a choice not saved yet.
    if (logLevel && currentLevel) fillField(logLevel, currentLevel);
    const label = document.getElementById("fw-status-label");
    const icon = document.getElementById("fw-icon");
    const policy = document.getElementById("fw-policy");
    const disableBtn = document.getElementById("btn-disable-fw");
    const enableBtn = document.getElementById("btn-enable-fw");
    if (!label || !icon || !policy || !disableBtn || !enableBtn) return;

    label.textContent = enabled ? t("labels.active", "Activo") : t("labels.inactive", "Inactivo");
    label.className = `text-xl font-bold ${enabled ? "text-emerald-500" : "text-destructive"}`;
    icon.className = `flex h-12 w-12 items-center justify-center rounded-xl ${enabled ? "bg-emerald-500/10" : "bg-destructive/10"}`;
    const iconI = icon.querySelector("i");
    if (iconI) {
      iconI.className = `ti ti-shield${enabled ? "-check" : "-off"} text-2xl ${enabled ? "text-emerald-500" : "text-destructive"}`;
    }
    policy.textContent = d?.ufw?.logging ? `${t("labels.logging", "Logging")}: ${d.ufw.logging}` : "";

    disableBtn.classList.toggle("hidden", !enabled);
    enableBtn.classList.toggle("hidden", enabled);
  }

  async function loadRules() {
    const epoch = firewallRunId;
    const myRun = ++rulesRun;
    const res = await api.get<any>("/api/firewall/rules");
    if (myRun !== rulesRun || !isActiveRun(epoch)) return;
    const error = document.getElementById("fw-rules-error");
    error?.classList.toggle("hidden", res.ok);
    if (!res.ok) {
      if (error) error.textContent = res.error || t("runtime.rulesLoadError", "No se pudieron cargar las reglas.");
      // Rules already on screen stay: a failed refresh is not an empty firewall.
      if (!feed.cache[FW_RULES_TABLE_ID]) feed.publish(FW_RULES_TABLE_ID, []);
      return;
    }
    const rules: UfwRule[] = (res.data as any)?.rules ?? res.data ?? [];
    feed.publish(FW_RULES_TABLE_ID, rules.map((rule) => ruleRow(rule, t)));
  }

  /**
   * Remote changes are applied by a queue after the request is accepted. Wait
   * for it and report its failure: accepted does not mean UFW took the rule.
   */
  async function settled(res: any): Promise<{ ok: boolean; error?: string; data?: unknown }> {
    const job = res.data?.job ?? res.job;
    if (!res.ok || !job?.id || job.mode === "applied") return res;
    await awaitJob(res);
    const status = await api.get<any>(`/api/jobs/${encodeURIComponent(job.id)}`);
    return status.ok && status.data?.state === "failed" ? { ok: false, error: status.data.error ?? undefined } : res;
  }

  type Fail2banFix = "install" | "start";
  let fail2banFix: Fail2banFix = "install";

  /** Say why there is nothing to list instead of showing an empty table. */
  function showFail2banNotice(notice: { title: string; text: string; fix?: Fail2banFix } | null) {
    document.getElementById("f2b-notice")?.classList.toggle("hidden", !notice);
    document.getElementById("f2b-tables")?.classList.toggle("hidden", !!notice);
    document.getElementById("btn-ban-ip")?.classList.toggle("hidden", !!notice);
    if (!notice) return;
    document.getElementById("f2b-notice-title")!.textContent = notice.title;
    document.getElementById("f2b-notice-text")!.textContent = notice.text;
    const button = document.getElementById("btn-f2b-fix");
    if (!button) return;
    button.classList.toggle("hidden", !notice.fix);
    if (!notice.fix) return;
    fail2banFix = notice.fix;
    button.textContent = notice.fix === "install" ? t("securityAudit.btnInstallScanner", "Instalar") : t("fail2ban.btnStart", "Iniciar");
  }

  async function loadJails() {
    const epoch = firewallRunId;
    const myRun = ++jailsRun;
    const res = await api.get<any>("/api/firewall/fail2ban");
    if (myRun !== jailsRun || !isActiveRun(epoch)) return;
    const state = res.data as any;
    const failure = res.ok ? state?.error : res.error || t("runtime.statusError", "No se pudo consultar el estado");
    if (failure) showFail2banNotice({ title: t("fail2ban.errorTitle", "No se pudo consultar Fail2ban"), text: String(failure) });
    else if (!state?.installed) showFail2banNotice({ title: t("fail2ban.missingTitle", "Fail2ban no está instalado"), text: t("fail2ban.missingDescription", ""), fix: "install" });
    else if (!state.running) showFail2banNotice({ title: t("fail2ban.stoppedTitle", "Fail2ban está detenido"), text: t("fail2ban.stoppedDescription", ""), fix: "start" });
    else showFail2banNotice(null);
    fail2banJails = failure ? [] : state?.jails ?? [];
    feed.publish(FW_BANS_TABLE_ID, banRows(fail2banJails));
    feed.publish(FW_JAILS_TABLE_ID, jailRows(fail2banJails));
  }

  document.getElementById("btn-f2b-fix")?.addEventListener("click", async () => {
    const install = fail2banFix === "install";
    const started = t("fail2ban.started", "Fail2ban está en marcha.");
    await runInstall({
      id: "firewall",
      endpoint: install ? "/api/firewall/install" : "/api/firewall/fail2ban/start",
      body: install ? { ufw: false, fail2ban: true } : {},
      runningText: install ? t("fail2ban.installing", "Instalando Fail2ban…") : t("fail2ban.starting", "Iniciando Fail2ban…"),
      successText: started,
    });
    void loadJails();
  });

  function analyzeRule(rule: any) {
    const prompt = fmt(
      t(
        "aiAssistant.promptRule",
        "Analiza esta regla UFW existente del servidor conectado. Explica qué tráfico permite o bloquea, evalúa sus riesgos y sugiere si debe mantenerse, ajustarse o reemplazarse. Si propones cambios, incluye los comandos exactos.\n\nRegla #{number}\nAcción: {action}\nDestino/puerto: {to}\nOrigen: {from}\nProtocolo: {proto}\nComentario: {comment}",
      ),
      {
        number: Number(rule.number),
        action: String(rule.action ?? "—"),
        to: String(rule.to ?? "any"),
        from: String(rule.from ?? "any"),
        proto: String(rule.proto ?? rule.protocol ?? "—"),
        comment: String(rule.comment ?? "—"),
      },
    );
    askAssistant(prompt, "analyzeRule");
  }

  type RuleRow = ReturnType<typeof ruleRow>;
  const ruleName = (row: RuleRow) => [`#${row.number}`, row.port, row.source, row.comment].filter((part) => part && part !== "—").join(" · ");
  const sshWarning = (rows: RuleRow[]) => rows.some((row) => opensSsh(row._rule))
    ? t("confirm.sshWarning", "Incluye el acceso SSH: podrías perder la conexión con el servidor.") : undefined;

  /** The list can be cached and UFW renumbers after every deletion: the server
   * finds the rule by its content in a live read, never by its number alone. */
  async function removeRule({ _rule: rule }: RuleRow) {
    const signature = new URLSearchParams({
      to: String(rule.to ?? ""),
      from: String(rule.from ?? ""),
      action: String(rule.action ?? ""),
      comment: String(rule.comment ?? ""),
    });
    return settled(await api.delete(`/api/firewall/rules/${rule.number}?${signature}`));
  }

  async function deleteRule(row: RuleRow) {
    await confirmMutateReload({
      confirm: {
        message: [fmt(t("confirm.deleteRuleMsg", "¿Eliminar la regla #{number}?"), { number: row.number }), `(${ruleName(row)})`, sshWarning([row])].filter(Boolean).join(" "),
        options: { title: t("confirm.deleteRuleTitle", "Eliminar regla"), variant: "danger" },
      },
      request: () => removeRule(row),
      toast: showToast,
      success: t("toasts.ruleDeleted", "Regla eliminada"),
      error: (res) => res.error || t("toasts.errorDelete", "Error al eliminar"),
      reload: loadRules,
    });
  }

  const requestUnban = (row: any) => api.post("/api/firewall/fail2ban/unban", { jail: row.jail, ip: row.ip });

  window.addEventListener(DATATABLE_EVENTS.ROW_ACTION, (event: Event) => {
    const { tableId, actionId, row } = (event as CustomEvent<any>).detail ?? {};
    if (!row) return;
    if (tableId === FW_RULES_TABLE_ID) {
      if (actionId === "delete") void deleteRule(row);
      else if (actionId === "analyze") analyzeRule(row._rule);
    } else if (tableId === FW_JAILS_TABLE_ID && actionId === "ban") openBan(row.name);
    else if (tableId === FW_BANS_TABLE_ID && actionId === "unban") {
      void confirmMutateReload({
        confirm: {
          message: fmt(t("confirm.unbanMsg", "¿Desbloquear {ip} en {jail}?"), { ip: row.ip, jail: row.jail }),
          options: { title: t("actions.unban", "Desbloquear"), confirmText: t("actions.unban", "Desbloquear") },
        },
        request: () => requestUnban(row),
        toast: showToast,
        success: fmt(t("toasts.ipUnbanned", "{ip} desbloqueada"), { ip: row.ip }),
        error: (res) => res.error || t("toasts.errorUnban", "Error al desbloquear"),
        reload: loadJails,
      });
    }
  });

  window.addEventListener(DATATABLE_EVENTS.QUICK_ACTION, (event: Event) => {
    const detail = (event as CustomEvent<BulkDetail>).detail;
    if (detail?.tableId === FW_RULES_TABLE_ID && detail.actionId === "delete") {
      void runBulkAction(detail, { name: ruleName as (row: any) => string, warning: sshWarning(detail.rows as RuleRow[]), request: removeRule as (row: any) => ReturnType<typeof removeRule>, reload: loadRules });
    } else if (detail?.tableId === FW_BANS_TABLE_ID && detail.actionId === "unban") {
      void runBulkAction(detail, { name: (row) => String(row.ip), request: requestUnban, reload: loadJails });
    }
  });

  document.getElementById("btn-enable-fw")?.addEventListener("click", async () => {
    const res = await api.post("/api/firewall/enable");
    if (res.ok) { showToast(t("toasts.fwEnabled", "Firewall activado")); loadStatus(); }
    else showToast(res.error || t("toasts.errorEnable", "Error al activar"), false);
  });

  document.getElementById("btn-disable-fw")?.addEventListener("click", async () => {
    if (!await openConfirm(t("confirm.disableFwMsg", "¿Desactivar el firewall? El servidor quedará sin protección de red."), { title: t("confirm.disableFwTitle", "Desactivar firewall"), confirmText: t("confirm.disableFwBtn", "Sí, desactivar"), variant: "danger" })) return;
    const res = await api.post("/api/firewall/disable");
    if (res.ok) { showToast(t("toasts.fwDisabled", "Firewall desactivado")); loadStatus(); }
    else showToast(res.error || t("toasts.errorDisable", "Error al desactivar"), false);
  });

  // Install UFW + Fail2ban on the target through the shared install modal. The
  // modal shows the live apt log and the helper routes any sudo-password
  // prompt through `withSudo`. In managed mode sudo usually just works via the
  // session passphrase. The backend installs the two packages sequentially to
  // avoid the apt lock.
  bindInstallModalClose("firewall");
  document.getElementById("btn-install-firewall")?.addEventListener("click", async () => {
    const res = await runInstall({
      id: "firewall",
      endpoint: "/api/firewall/install",
      body: { ufw: true, fail2ban: true },
      runningText: t("labels.installingText", "Instalando UFW y Fail2ban… puede tardar unos minutos."),
      successText: t("labels.installSuccessText", "Firewall instalado correctamente."),
    });
    if (res.ok) showToast(t("toasts.fwInstalled", "Firewall instalado"));
    // Refresh regardless: a partial install may still have added UFW.
    loadStatus();
    const view = new URLSearchParams(location.search).get("workspaceView");
    if (!view || view === "rules") loadRules();
    if (!view || view === "fail2ban") loadJails();
  });

  document.getElementById("btn-new-rule")?.addEventListener("click", () => openDialog("dialog-rule"));
  document.getElementById("rule-close")?.addEventListener("click", () => (document.getElementById("dialog-rule") as HTMLDialogElement).close());
  document.getElementById("rule-cancel")?.addEventListener("click", () => (document.getElementById("dialog-rule") as HTMLDialogElement).close());

  // Without a port the rule covers the whole IP, so there is no protocol to pick.
  const rulePort = document.getElementById("rule-port") as HTMLInputElement | null;
  const ruleProto = document.getElementById("rule-proto") as HTMLSelectElement | null;
  let chosenProto = "tcp";
  function syncRuleProtocol() {
    if (!rulePort || !ruleProto) return;
    const wholeIp = !rulePort.value.trim();
    if (wholeIp && !ruleProto.disabled) chosenProto = ruleProto.value;
    if (wholeIp || ruleProto.disabled) ruleProto.value = wholeIp ? "any" : chosenProto;
    ruleProto.disabled = wholeIp;
  }
  rulePort?.addEventListener("input", syncRuleProtocol);
  syncRuleProtocol();

  document.getElementById("form-rule")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("rule-error")!;
    errEl.classList.add("hidden");
    const body = {
      action: (document.getElementById("rule-action") as HTMLSelectElement).value,
      proto: (document.getElementById("rule-proto") as HTMLSelectElement).value,
      port: (document.getElementById("rule-port") as HTMLInputElement).value.trim(),
      from: (document.getElementById("rule-from") as HTMLInputElement).value.trim() || "any",
      comment: (document.getElementById("rule-comment") as HTMLInputElement).value || undefined,
    };
    const invalid = !body.port && body.from === "any" ? t("errors.portOrIp", "Indica un puerto o una IP de origen.")
      : body.port.includes(":") && !body.port.includes("/") && body.proto === "any" ? t("errors.rangeProtocol", "Para un rango de puertos elige TCP o UDP.") : "";
    const submit = (e.currentTarget as HTMLFormElement).querySelector<HTMLButtonElement>("button[type=submit]");
    if (submit) submit.disabled = true;
    const res = invalid ? { ok: false, error: invalid } : await settled(await api.post("/api/firewall/rules", body));
    if (submit) submit.disabled = false;
    if (res.ok) {
      (document.getElementById("dialog-rule") as HTMLDialogElement).close();
      showToast(t("toasts.ruleAdded", "Regla agregada"));
      loadRules();
      maybeOfferCloudflareEdgeBlock(body.action, body.from);
    } else {
      errEl.textContent = res.error ?? t("errors.addRule", "Error al agregar regla");
      errEl.classList.remove("hidden");
    }
  });

  /** Only the jails this server has: Fail2ban rejects any other name. */
  function openBan(jail?: string) {
    if (!fail2banJails.length) { showToast(t("empty.noJails", "Sin jaulas activas"), false); return; }
    const select = document.getElementById("ban-jail") as HTMLSelectElement;
    const chosen = jail ?? select.value;
    select.replaceChildren(...fail2banJails.map(({ name }) => {
      const option = document.createElement("option");
      option.value = option.textContent = name;
      return option;
    }));
    select.value = fail2banJails.some(({ name }) => name === chosen) ? chosen : fail2banJails[0]!.name;
    document.getElementById("ban-error")?.classList.add("hidden");
    openDialog("dialog-ban");
  }
  document.getElementById("btn-ban-ip")?.addEventListener("click", () => openBan());
  document.getElementById("ban-close")?.addEventListener("click", () => (document.getElementById("dialog-ban") as HTMLDialogElement).close());
  document.getElementById("ban-cancel")?.addEventListener("click", () => (document.getElementById("dialog-ban") as HTMLDialogElement).close());

  document.getElementById("form-ban")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ip = (document.getElementById("ban-ip") as HTMLInputElement).value.trim();
    const error = document.getElementById("ban-error")!;
    error.classList.add("hidden");
    const jail = (document.getElementById("ban-jail") as HTMLSelectElement).value;
    const res = await api.post("/api/firewall/fail2ban/ban", { ip, jail });
    if (res.ok) {
      (document.getElementById("dialog-ban") as HTMLDialogElement).close();
      showToast(fmt(t("toasts.ipBanned", "{ip} bloqueada en {jail}"), { ip, jail }));
      loadJails();
    } else {
      error.textContent = res.error || t("toasts.errorBan", "Error al bloquear");
      error.classList.remove("hidden");
    }
  });

  // ---- CLOUDFLARE INTEGRATION ----
  // Contract gate: applies ONLY to cross-module Cloudflare UI (the edge-block
  // banner deep-linking into /panel/cloudflare), which renders solely when the
  // sidebar contains the cloudflare module link. The allow-preset button is
  // NOT gated: it belongs to the firewall module itself (endpoint
  // /api/firewall/cloudflare-allow, public CF ranges, no token).
  function hasCloudflareModule(): boolean {
    return document.querySelector('a[href="/panel/cloudflare"]') !== null;
  }

  // Light IPv4/IPv6/CIDR shape check (the /panel/cloudflare receiver re-validates).
  function isSpecificIp(value: string): boolean {
    const s = value.trim().toLowerCase();
    if (!s || s === "any") return false;
    if (/^(\d{1,3})(\.\d{1,3}){3}(\/\d{1,2})?$/.test(s)) return true;
    return s.includes(":") && /^[0-9a-f:]+(\/\d{1,3})?$/.test(s);
  }

  // After a successful deny/reject rule on a specific source IP, offer to also
  // block it at the Cloudflare edge (deep link handled by /panel/cloudflare).
  function maybeOfferCloudflareEdgeBlock(action: string, from: string) {
    if (!hasCloudflareModule()) return;
    if (action !== "deny" && action !== "reject") return;
    const ip = String(from ?? "").trim();
    if (!isSpecificIp(ip)) return;
    const banner = document.getElementById("cf-edge-banner");
    if (!banner) return;
    const href = "/panel/cloudflare?tab=access&ip=" + encodeURIComponent(ip);
    banner.innerHTML = `
      <div class="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p class="font-medium"><i class="ti ti-cloud-lock mr-1.5 text-primary"></i>${fmt(t("labels.cfEdgeBlockQuestion", "¿Bloquear {ip} también en el borde de Cloudflare?"), { ip: esc(ip) })}</p>
        <div class="flex shrink-0 items-center gap-2">
          <a href="${href}"
            class="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            <i class="ti ti-shield-lock text-sm"></i>${t("actions.blockInCloudflare", "Bloquear en Cloudflare")}
          </a>
          <button id="cf-edge-banner-dismiss" aria-label="${t("actions.dismiss", "Descartar")}"
            class="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            <i class="ti ti-x text-sm"></i>
          </button>
        </div>
      </div>`;
    banner.classList.remove("hidden");
    document.getElementById("cf-edge-banner-dismiss")?.addEventListener("click", () => {
      banner.classList.add("hidden");
      banner.innerHTML = "";
    });
  }

  // Preset: allow Cloudflare's published ranges on 80/443 (one UFW rule per
  // range, applied by the firewall module as a single write-behind job).
  // Delegated at document level: element-bound listeners die on SPA swaps
  // (this script binds at module-eval), but document persists.
  async function handleCloudflareAllow() {
    const ok = await openConfirm(
      t("confirm.cfAllowMsg", "Se añadirán reglas UFW para permitir 80/443 desde los rangos oficiales de Cloudflare. ¿Continuar?"),
      { title: t("confirm.cfAllowTitle", "Permitir IPs de Cloudflare"), confirmText: t("confirm.cfAllowBtn", "Continuar") },
    );
    if (!ok) return;
    const btn = document.getElementById("btn-cf-allow") as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
    try {
      const res = await api.post<any>("/api/firewall/cloudflare-allow");
      if (res.ok) {
        await awaitJob(res);
        const applied = Number((res.data as any)?.applied ?? 0);
        showToast(fmt(t("toasts.cfRulesApplied", "Reglas de Cloudflare aplicadas ({applied})"), { applied }));
        loadRules();
      } else {
        showToast(res.error ?? t("toasts.errorCfRules", "Error al aplicar reglas de Cloudflare"), false);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement | null)?.closest?.("#btn-cf-allow")) void handleCloudflareAllow();
  });

  // ---- AI ASSISTANT INTEGRATION ----
  // The firewall AI buttons drive the shared floating assistant module: they
  // open the chat drawer and auto-send a prompt in a fresh conversation. The
  // assistant has read tools (firewall.ufw_status / firewall.fail2ban_status)
  // so it inspects the *connected server's* real firewall state before
  // answering — no firewall-specific backend endpoint involved.
  function askAssistant(prompt: string, action: string) {
    requestAssistant({
      kind: "prompt",
      prompt,
      submit: "auto",
      conversation: "new",
      origin: { module: "firewall", action },
      target: { agentId: null, projectId: null },
    });
  }

  const promptUfw = () => t(
    "aiAssistant.promptUfw",
    "Analiza el firewall UFW del servidor conectado: revisa su estado y las reglas actuales (usa la herramienta firewall.ufw_status) y sugiéreme reglas UFW inteligentes para mejorar la seguridad sin romper los servicios en uso. Para cada regla propuesta explica el porqué e incluye el comando `ufw` exacto para aplicarla.",
  );
  const promptFail2ban = () => t(
    "aiAssistant.promptFail2ban",
    "Analiza Fail2ban en el servidor conectado: revisa las jails configuradas y las IPs baneadas (usa la herramienta firewall.fail2ban_status) y sugiéreme baneos y mejoras de configuración para protegerlo de ataques de fuerza bruta. Indica jail, IP/rango y motivo, y los comandos para aplicarlo.",
  );
  const promptAnalyze = () => t(
    "aiAssistant.promptAnalyze",
    "Realiza un análisis general de seguridad del firewall del servidor conectado. Revisa el estado de UFW y de Fail2ban (usa las herramientas firewall.ufw_status y firewall.fail2ban_status), identifica riesgos, puertos expuestos y configuraciones débiles, y entrégame recomendaciones priorizadas con los comandos para aplicarlas.",
  );

  document.getElementById("btn-ai-ufw")?.addEventListener("click", () => askAssistant(promptUfw(), "suggestRules"));
  document.getElementById("btn-ai-fail2ban")?.addEventListener("click", () => askAssistant(promptFail2ban(), "suggestBans"));
  document.getElementById("btn-ai-analyze")?.addEventListener("click", () => askAssistant(promptAnalyze(), "analyzeSecurity"));

  // ---- SECURITY AUDIT FUNCTIONS ----
  let currentAuditId: string | null = null;
  let auditCheckInterval: NodeJS.Timeout | null = null;

  async function loadAuditReports() {
    if (!isSecurityAuditEnabled()) {
      auditSupported = false;
      hideSecurityAuditSection();
      return;
    }
    if (auditSupported === false) return;
    const epoch = firewallRunId;
    const myRun = ++auditRun;
    const res = await api.get<any>("/api/security-audit/reports");
    if (res.status === 404) {
      auditSupported = false;
      hideSecurityAuditSection();
      return;
    }
    if (!res.ok || myRun !== auditRun || !isActiveRun(epoch)) return;
    auditSupported = true;
    const reports = (res.data as any) ?? [];
    const el = document.getElementById("audit-reports");
    if (!el) return;

    if (reports.length === 0) {
      el.innerHTML = `<p class="text-sm text-muted-foreground">${t("securityAudit.noReports", "No hay auditorías completadas. Inicia una nueva para comenzar.")}</p>`;
      return;
    }

    el.innerHTML = reports.map((r: any) => {
      const riskColor = r.aiAnalysis?.overallRisk === "critical" ? "destructive" : r.aiAnalysis?.overallRisk === "high" ? "warning" : "emerald";
      const date = new Date(r.startedAt).toLocaleString(document.documentElement.lang || undefined);
      return `
        <div class="p-3 rounded-lg border border-border bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors" onclick="viewAuditReport('${esc(r.id)}')">
          <div class="flex items-start justify-between mb-1.5">
            <span class="text-sm font-medium">${date}</span>
            <span class="text-xs font-semibold rounded px-2 py-0.5 ${riskColor === "destructive" ? "bg-destructive/10 text-destructive" : riskColor === "warning" ? "bg-yellow-500/10 text-yellow-500" : "bg-emerald-500/10 text-emerald-500"}">
              ${esc(r.aiAnalysis?.overallRisk?.toUpperCase() ?? t("labels.unknown", "DESCONOCIDO"))}
            </span>
          </div>
          <div class="text-xs text-muted-foreground">
            ${fmt(t("labels.findingsCount", "{n} hallazgos encontrados"), { n: r.findings?.length ?? 0 })}
            ${r.completedAt ? `• ${fmt(t("labels.completedAt", "Completado en {time}"), { time: new Date(r.completedAt).toLocaleTimeString(document.documentElement.lang || undefined) })}` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  async function loadScanners() {
    if (!isSecurityAuditEnabled() || auditSupported === false) return;
    const epoch = firewallRunId;
    const myRun = ++scannersRun;
    const res = await api.get<any>("/api/security-audit/scanners");
    if (myRun !== scannersRun || !isActiveRun(epoch)) return;
    document.querySelectorAll<HTMLElement>("[data-scanner]").forEach((row) => {
      const installed = res.ok ? (res.data as any)?.[row.dataset.scanner!] === true : null;
      const status = row.querySelector<HTMLElement>(".audit-scanner-status")!;
      status.textContent = installed === null ? t("securityAudit.scannerUnknown", "No se pudo comprobar")
        : installed ? t("securityAudit.scannerInstalled", "Instalado") : t("securityAudit.scannerMissing", "No instalado");
      status.className = `audit-scanner-status text-xs ${installed ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`;
      row.querySelector("[data-scanner-install]")?.classList.toggle("hidden", installed !== false);
    });
  }

  document.querySelectorAll<HTMLButtonElement>("[data-scanner-install]").forEach((button) => button.addEventListener("click", async () => {
    await runInstall({ id: "firewall", endpoint: `/api/security-audit/scanners/${button.dataset.scannerInstall}/install` });
    void loadScanners();
  }));

  async function startAudit() {
    if (!isSecurityAuditEnabled()) return;
    if (auditSupported === false) return;
    // Abort any previous in-flight start and open a fresh controller. Passing the
    // signal lets an SPA navigation (astro:before-swap) cancel a scan launched
    // just before leaving, so its result can't resolve onto the wrong target.
    auditAbort?.abort();
    auditAbort = new AbortController();
    const signal = auditAbort.signal;
    const res = await api.post<any>("/api/security-audit/start", {}, { signal });
    // Aborted by navigation/supersession: api-client swallows the AbortError into
    // a non-ok status-0 response, so we detect it via the signal and bail
    // silently — no spurious "Error al iniciar auditoría" toast.
    if (signal.aborted) return;
    if (res.status === 404) {
      auditSupported = false;
      hideSecurityAuditSection();
      return;
    }
    if (!res.ok) {
      showToast(t("toasts.errorStartAudit", "Error al iniciar auditoría"), false);
      return;
    }

    currentAuditId = res.data?.auditId;
    const progress = document.getElementById("audit-progress");
    const startBtn = document.getElementById("btn-start-audit") as HTMLButtonElement | null;
    if (!progress || !startBtn) return;
    progress.classList.remove("hidden");
    startBtn.disabled = true;

    // Poll for updates. SPA leak guard: a previous audit may still be
    // polling when the user clicks start again (handler reentry during
    // mount, drawer reopen). Always clear the previous handle first.
    if (auditCheckInterval) {
      clearInterval(auditCheckInterval);
      auditCheckInterval = null;
    }
    // 5s (was 2s): the audit report payload grows during the scan and there is
    // no lightweight status endpoint, so a tighter interval was ~30 req/min of
    // increasing size. Skipped entirely while the tab is hidden.
    auditCheckInterval = setInterval(checkAuditProgress, 5000);
  }

  async function checkAuditProgress() {
    if (!currentAuditId) return;
    if (typeof document !== "undefined" && document.hidden) return;

    const epoch = firewallRunId;
    const myRun = ++auditProgressRun;
    const res = await api.get<any>(`/api/security-audit/report/${currentAuditId}`);
    if (!res.ok || myRun !== auditProgressRun || !isActiveRun(epoch)) return;

    const report = res.data as any;
    const progressBar = document.getElementById("audit-progress-bar");
    const progressPct = document.getElementById("audit-progress-pct");
    const scanLynis = document.getElementById("scan-lynis");
    const scanRkhunter = document.getElementById("scan-rkhunter");
    const scanChkrootkit = document.getElementById("scan-chkrootkit");
    const scanAi = document.getElementById("scan-ai");
    const progressWrap = document.getElementById("audit-progress");
    const startBtn = document.getElementById("btn-start-audit") as HTMLButtonElement | null;
    if (!progressBar || !progressPct || !scanLynis || !scanRkhunter || !scanChkrootkit || !scanAi || !progressWrap || !startBtn) return;
    const progress = report?.scanProgress ?? {};
    const avgProgress = (progress.lynis + progress.rkhunter + progress.chkrootkit + progress.aiAnalysis) / 4;

    progressBar.style.width = `${avgProgress}%`;
    progressPct.textContent = `${Math.round(avgProgress)}%`;
    scanLynis.textContent = fmt(t("labels.scanLynisProgress", "Lynis: {pct}%"), { pct: progress.lynis });
    scanRkhunter.textContent = fmt(t("labels.scanRkhunterProgress", "Rkhunter: {pct}%"), { pct: progress.rkhunter });
    scanChkrootkit.textContent = fmt(t("labels.scanChkrootkitProgress", "Chkrootkit: {pct}%"), { pct: progress.chkrootkit });
    scanAi.textContent = fmt(t("labels.scanAiProgress", "Análisis IA: {pct}%"), { pct: progress.aiAnalysis });

    if (report?.status === "completed" || report?.status === "failed") {
      if (auditCheckInterval) clearInterval(auditCheckInterval);
      progressWrap.classList.add("hidden");
      startBtn.disabled = false;
      currentAuditId = null;
      showToast(report.status === "completed" ? t("toasts.auditCompleted", "Auditoría completada") : t("toasts.auditFailed", "Auditoría falló"), report.status === "completed");
      loadAuditReports();
    }
  }

  (window as any).viewAuditReport = async (reportId: string) => {
    if (!isSecurityAuditEnabled()) return;
    if (auditSupported === false) return;
    const epoch = firewallRunId;
    const myRun = ++auditReportRun;
    const res = await api.get<any>(`/api/security-audit/report/${reportId}`);
    if (res.status === 404) {
      auditSupported = false;
      hideSecurityAuditSection();
      return;
    }
    // Superseded by a newer view / navigated away: bail silently (no toast, no
    // modal on the new page).
    if (myRun !== auditReportRun || !isActiveRun(epoch)) return;
    if (!res.ok) {
      showToast(t("toasts.errorLoadReport", "Error al cargar reporte"), false);
      return;
    }
    const report = res.data as any;
    const findings = (report?.findings ?? []).sort((a: any, b: any) => {
      const severity = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
      return (severity[a.severity as keyof typeof severity] ?? 4) - (severity[b.severity as keyof typeof severity] ?? 4);
    });

    let html = `
      <div class="space-y-4 max-h-96 overflow-y-auto">
        <div class="space-y-2 pb-4 border-b border-border">
          <h4 class="font-semibold">${t("labels.overallRisk", "Riesgo General")}: <span class="${report.aiAnalysis?.overallRisk === "critical" ? "text-destructive" : report.aiAnalysis?.overallRisk === "high" ? "text-yellow-500" : "text-emerald-500"}">${esc(report.aiAnalysis?.overallRisk?.toUpperCase() ?? t("labels.unknown", "DESCONOCIDO"))}</span></h4>
          ${report.aiAnalysis?.keyThreats?.length ? `<p class="text-sm text-muted-foreground"><strong>${t("labels.keyThreats", "Amenazas clave")}:</strong> ${(report.aiAnalysis.keyThreats as string[]).map(esc).join(", ")}</p>` : ""}
          ${report.aiAnalysis?.recommendations?.length ? `<p class="text-sm text-muted-foreground"><strong>${t("labels.recommendations", "Recomendaciones")}:</strong> ${(report.aiAnalysis.recommendations as string[]).slice(0, 2).map(esc).join("; ")}</p>` : ""}
        </div>
        <div class="space-y-2">
          <h4 class="font-semibold">${fmt(t("labels.findingsTitle", "Hallazgos ({n})"), { n: findings.length })}</h4>
          ${findings.slice(0, 10).map((f: any) => `
            <div class="text-xs p-2 rounded border border-border bg-muted/30">
              <div class="flex items-start gap-2">
                <span class="text-xs font-bold rounded px-1.5 py-0.5 mt-0.5 flex-shrink-0 ${
                  f.severity === "critical" ? "bg-destructive/20 text-destructive" :
                  f.severity === "high" ? "bg-yellow-500/20 text-yellow-600" :
                  f.severity === "medium" ? "bg-blue-500/20 text-blue-600" :
                  f.severity === "low" ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"
                }">${esc(f.severity)}</span>
                <div class="flex-1">
                  <p class="font-medium">${esc(f.title)}</p>
                  <p class="text-muted-foreground line-clamp-2">${esc(f.description)}</p>
                  <p class="text-xs text-muted-foreground mt-1">${esc(f.scanner)}</p>
                </div>
              </div>
            </div>
          `).join("")}
          ${findings.length > 10 ? `<p class="text-xs text-muted-foreground text-center py-2">${fmt(t("labels.moreFindingsCount", "+{n} hallazgos más"), { n: findings.length - 10 })}</p>` : ""}
        </div>
      </div>
    `;

    const dlg = document.getElementById("dlg-audit-report") as HTMLDialogElement;
    const reportContent = document.getElementById("audit-report-content");
    if (!dlg || !reportContent) return;
    reportContent.innerHTML = html;
    dlg.showModal();
    showToast(fmt(t("toasts.reportOf", "Reporte de {date}"), { date: new Date(report.startedAt).toLocaleDateString(document.documentElement.lang || undefined) }));
  };

  document.getElementById("btn-start-audit")?.addEventListener("click", startAudit);

  // Cooldown: module-eval + after-swap + page-load = 3 fires/entrada.
  let initLastAt = 0;
  const INIT_COOLDOWN_MS = SCRIPT_INIT_COOLDOWN_MS;
  function init() {
    if (!isFirewallPage()) return;
    const liveRoot = document.getElementById("fw-rules-panel");
    if (liveRoot) watchModuleData(["firewall/rules"], () => loadRules(), liveRoot);
    if (Date.now() - initLastAt < INIT_COOLDOWN_MS) return;
    initLastAt = Date.now();
    loadI18n();
    feed.requestReady();
    document.querySelectorAll<HTMLButtonElement>("[data-firewall-tab]").forEach(button => {
      button.addEventListener("click", () => selectFirewallTab(button.dataset.firewallTab!));
      button.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const tabs = [...document.querySelectorAll<HTMLButtonElement>("[data-firewall-tab]:not(.hidden)")];
        const index = tabs.indexOf(button);
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        event.preventDefault(); tabs[next]?.click(); tabs[next]?.focus();
      });
    });
    document.getElementById("fw-save-logging")?.addEventListener("click", async () => {
      const level = (document.getElementById("fw-log-level") as HTMLSelectElement | null)?.value;
      const button = document.getElementById("fw-save-logging") as HTMLButtonElement | null;
      if (!level || !button) return;
      button.disabled = true;
      const res = await api.put("/api/firewall/logging", { level });
      button.disabled = false;
      showToast(res.ok ? t("runtime.loggingSaved", "Nivel de registro guardado.") : (res.error || t("runtime.loggingSaveError", "No se pudo guardar el nivel de registro.")), res.ok);
      if (res.ok) void loadStatus();
    });
    if (!isSecurityAuditEnabled()) {
      auditSupported = false;
      hideSecurityAuditSection();
    }
    firewallRunId += 1;
    const drawerView = new URLSearchParams(location.search).get("workspaceView");
    void loadStatus();
    selectFirewallTab(drawerView || readScopedPreference("firewall", "active-tab", isSecurityAuditEnabled() ? "audit" : "rules"));
  }

  document.addEventListener("lxp:module:visibility", () => {
    if (document.hidden || !isFirewallPage()) return;
    const requested = new URLSearchParams(location.search).get("workspaceView");
    if (requested) selectFirewallTab(requested);
  });

  document.addEventListener("astro:before-swap", () => {
    firewallRunId += 1;
    // Cancel the in-flight Lynis/security-audit start so it can't resolve onto
    // the next page's target after the SPA swap.
    auditAbort?.abort();
    auditAbort = null;
    if (auditCheckInterval) {
      clearInterval(auditCheckInterval);
      auditCheckInterval = null;
    }
  });
  document.addEventListener("astro:page-load", init);
  document.addEventListener("astro:after-swap", init);
  init();
