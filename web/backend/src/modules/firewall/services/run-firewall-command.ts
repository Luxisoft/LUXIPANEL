// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Runs a privileged firewall command and fails when the command does.
 *
 * `Executor.exec` resolves on a non-zero exit, so a caller that ignores
 * `exitCode` reports a rule UFW rejected as added. The tool's own message is
 * what tells the user why, so it becomes the error.
 */
import { AppError } from "../../../shared/errors/index.js";
import { quoteCmd, type Executor } from "../../../shared/executor/index.js";

/** First useful line of what the tool printed, without its log prefixes. */
export function commandReason(stderr: string, stdout = ""): string {
  const lines = `${stderr}\n${stdout}`.split("\n").map((line) => line.trim()).filter(Boolean);
  const line = lines.find((item) => !/^(\[sudo\]|sudo: unable to resolve|WARN)/i.test(item)) ?? "";
  return line
    .replace(/^\d{4}-\d\d-\d\d [\d:,]+\s+fail2ban\s+\[\d+\]:\s*/i, "")
    .replace(/^ERROR:?\s*/i, "")
    .replace(/^NOK:\s*/i, "")
    .slice(0, 300);
}

export async function runFirewallCommand(executor: Executor, args: string[]): Promise<string> {
  const result = await executor.exec(quoteCmd("sudo", args));
  if (result.exitCode !== 0) {
    throw new AppError(commandReason(result.stderr, result.stdout) || `${args[0]}: exit ${result.exitCode}`, 422, "SYSTEM_COMMAND_FAILED");
  }
  return result.stdout;
}
