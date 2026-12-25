// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { createModuleLogger } from "../../../shared/logger/index.js";
import type { ScanFinding } from "../models/audit-report.model.js";
import { packageInstaller, type InstallResult } from "../../../shared/system/index.js";
import type { Executor } from "../../../shared/executor/index.js";

const log = createModuleLogger("security-audit:scanners");

/** Hard cap on findings emitted per scanner. Scanner output is a line-per-match
 *  stream from an untrusted target; without a cap a noisy/hostile box could push
 *  unbounded findings into the report sidecar (memory + SSH write amplification). */
const MAX_FINDINGS_PER_SCANNER = 200;

export type Scanner = "lynis" | "rkhunter" | "chkrootkit";

/** One regex→finding rule for {@link runRegexScanner}. */
interface ScannerMapping {
  /** Global regex matched against the command output. */
  regex: RegExp;
  severity: ScanFinding["severity"];
  title: string;
  /** Key used for this mapping's match count in the success log object. */
  countLabel: string;
}

/**
 * Generic runner for scanners whose output is a flat list of lines matched by
 * regex. `mappings` are applied in order — findings are pushed mapping by
 * mapping, line by line — so callers control the ordering. On any failure the
 * single `unavailable` finding is returned instead.
 */
async function runRegexScanner(
  executor: Executor,
  opts: {
    scanner: Scanner;
    command: string;
    timeoutMs: number;
    mappings: ScannerMapping[];
    successMessage: string;
    failMessage: string;
    unavailable: ScanFinding;
  },
): Promise<ScanFinding[]> {
  const findings: ScanFinding[] = [];
  try {
    const exec = await executor.exec(opts.command, { timeoutMs: opts.timeoutMs });
    const result = exec.stdout ?? "";

    const counts: Record<string, number> = {};
    for (const mapping of opts.mappings) {
      const matches = result.match(mapping.regex) || [];
      counts[mapping.countLabel] = matches.length;
      for (const description of matches) {
        if (findings.length >= MAX_FINDINGS_PER_SCANNER) break;
        findings.push({
          severity: mapping.severity,
          scanner: opts.scanner,
          title: mapping.title,
          description,
        });
      }
      if (findings.length >= MAX_FINDINGS_PER_SCANNER) {
        log.warn(
          { scanner: opts.scanner, cap: MAX_FINDINGS_PER_SCANNER },
          "Scanner findings capped",
        );
        break;
      }
    }

    log.info(counts, opts.successMessage);
  } catch (err) {
    log.error({ err }, opts.failMessage);
    findings.push(opts.unavailable);
  }
  return findings;
}

export const scannersService = {
  async runLynis(executor: Executor): Promise<ScanFinding[]> {
    return runRegexScanner(executor, {
      scanner: "lynis",
      command: "lynis audit system --quiet 2>&1 || true",
      timeoutMs: 120000, // 2 min
      mappings: [
        { regex: /\[WA\].*/g, severity: "high", title: "Advertencia de seguridad", countLabel: "warnings" },
        { regex: /\[SG\].*/g, severity: "medium", title: "Sugerencia de mejora", countLabel: "suggestions" },
      ],
      successMessage: "Lynis scan completed",
      failMessage: "Lynis scan failed",
      unavailable: {
        severity: "info",
        scanner: "lynis",
        title: "Lynis no disponible",
        description: "Lynis no está instalado o no se pudo ejecutar",
      },
    });
  },

  async runRkhunter(executor: Executor): Promise<ScanFinding[]> {
    return runRegexScanner(executor, {
      scanner: "rkhunter",
      command: "rkhunter --check --skip-keypress --report-warnings-only 2>&1 || true",
      timeoutMs: 120000,
      mappings: [
        { regex: /\[ALERT\].*/g, severity: "critical", title: "Alerta de rootkit", countLabel: "alerts" },
        { regex: /\[WARNING\].*/g, severity: "high", title: "Advertencia de rkhunter", countLabel: "warnings" },
      ],
      successMessage: "Rkhunter scan completed",
      failMessage: "Rkhunter scan failed",
      unavailable: {
        severity: "info",
        scanner: "rkhunter",
        title: "Rkhunter no disponible",
        description: "Rkhunter no está instalado o no se pudo ejecutar",
      },
    });
  },

  async runChkrootkit(executor: Executor): Promise<ScanFinding[]> {
    return runRegexScanner(executor, {
      scanner: "chkrootkit",
      command: "chkrootkit 2>&1 || true",
      timeoutMs: 120000,
      mappings: [
        { regex: /INFECTED.*/g, severity: "critical", title: "Posible infección detectada", countLabel: "suspicions" },
      ],
      successMessage: "Chkrootkit scan completed",
      failMessage: "Chkrootkit scan failed",
      unavailable: {
        severity: "info",
        scanner: "chkrootkit",
        title: "Chkrootkit no disponible",
        description: "Chkrootkit no está instalado o no se pudo ejecutar",
      },
    });
  },

  async getInstalledMap(executor: Executor): Promise<Record<Scanner, boolean>> {
    const [lynis, rkhunter, chkrootkit] = await Promise.all([
      packageInstaller.isCommandAvailable(executor, "lynis"),
      packageInstaller.isCommandAvailable(executor, "rkhunter"),
      packageInstaller.isCommandAvailable(executor, "chkrootkit"),
    ]);
    return { lynis, rkhunter, chkrootkit };
  },

  async installScanner(
    executor: Executor,
    scanner: Scanner,
    opts: { sudoPassword?: string } = {},
  ): Promise<InstallResult> {
    const specs: Record<Scanner, Parameters<typeof packageInstaller.install>[1]> = {
      lynis: {
        apt: ["lynis"],
        dnf: ["lynis"],
        yum: ["lynis"],
        apk: ["lynis"],
        pacman: ["lynis"],
      },
      rkhunter: {
        apt: ["rkhunter"],
        dnf: ["rkhunter"],
        yum: ["rkhunter"],
        apk: ["rkhunter"],
        pacman: ["rkhunter"],
      },
      chkrootkit: {
        apt: ["chkrootkit"],
        dnf: ["chkrootkit"],
        yum: ["chkrootkit"],
        apk: ["chkrootkit"],
        pacman: ["chkrootkit"],
      },
    };
    const result = await packageInstaller.install(executor, specs[scanner], { sudoPassword: opts.sudoPassword });
    if (result.ok) log.info({ scanner, target: executor.target.id }, "Scanner installed");
    return result;
  },

  async runAllScanners(executor: Executor): Promise<ScanFinding[]> {
    const allFindings: ScanFinding[] = [];

    log.info({ target: executor.target.id }, "Starting all security scanners");

    const [lynis, rkhunter, chkrootkit] = await Promise.all([
      this.runLynis(executor),
      this.runRkhunter(executor),
      this.runChkrootkit(executor),
    ]);

    allFindings.push(...lynis, ...rkhunter, ...chkrootkit);
    log.info({ total: allFindings.length }, "All scanners completed");

    return allFindings;
  },
};
