// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExpoProject } from "../../models/index.js";
import { collapseRepositoryCopies, deduplicateExpoProjects, parseRepositoryInfo, projectScanCommand, repositoryInfoCommand } from "./expo-apps.service.js";
import type { ExpoRepositoryInfo } from "./expo-apps.service.js";

const project = (path: string, id: string | null, expoInstalled: boolean): ExpoProject => ({
  path,
  name: path.split("/").pop() ?? "app",
  slug: "app",
  projectId: id,
  androidPackage: null,
  iosBundleIdentifier: null,
  runtime: { expoInstalled, ngrokInstalled: expoInstalled },
});

describe("Expo project discovery", () => {
  it("prunes marked archives and dependencies while preserving independent apps", () => {
    const root = mkdtempSync(join(tmpdir(), "expo discovery ' [test] "));
    try {
      for (const folder of ["active", "independent", "archive/copy/mobile", "node_modules/dependency", "single-copy"]) {
        mkdirSync(join(root, folder), { recursive: true });
        writeFileSync(join(root, folder, "app.json"), "{}");
      }
      for (const folder of ["archive", "single-copy"]) writeFileSync(join(root, folder, ".luxipanel-expo-ignore"), "");
      const scan = (path: string) => {
        const markers = execFileSync("sh", ["-c", projectScanCommand([path], [], true)], { encoding: "utf8" });
        const ignored = markers.trim().split("\n").filter(Boolean).map(marker => marker.slice(0, -"/.luxipanel-expo-ignore".length));
        return execFileSync("sh", ["-c", projectScanCommand([path], ignored)], { encoding: "utf8" }).trim();
      };
      expect(scan(root).split("\n").sort()).toEqual([join(root, "active/app.json"), join(root, "independent/app.json")]);
      expect(scan(join(root, "archive"))).toBe("");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("keeps the usable checkout when two paths point to the same EAS app", () => {
    const id = "536727c1-3199-4c02-ae05-fd2422a4f262";
    const backup = project("/home/sample-user/lp-api-key-github-deploy/app", id.toUpperCase(), false);
    const active = project("/var/www/LP-LICENSE-SERVER/app", id, true);
    const independent = project("/var/www/luxisoft/mobile-projects/other", null, false);

    expect(deduplicateExpoProjects([backup, active, independent])).toEqual([active, independent]);
    expect(deduplicateExpoProjects([active, backup, independent])).toEqual([active, independent]);
  });

  it("keeps independent unlinked apps and resolves equally ready copies consistently", () => {
    const first = project("/var/www/app", "same-id", true);
    const copy = project("/home/user/very-long-audit-checkout/app", "same-id", true);
    const unlinked = project("/srv/other", null, false);

    expect(deduplicateExpoProjects([copy, first, unlinked])).toEqual([first, unlinked]);
  });

  it("shows worktrees, release builds and clones of one repository folder once", () => {
    const repo = (top: string, origin: string, worktree = false): ExpoRepositoryInfo => ({ top, origin, worktree });
    const main = project("/var/www/LUXIPANEL/mobile", "eas-id", true);
    const worktree = project("/home/user/LUXIPANEL-fix/mobile", null, true);
    const release = project("/var/www/LUXIPANEL/.releases/branch-abc/mobile", null, false);
    const clone = project("/home/user/LUXIPANEL-clone/mobile", null, false);
    const otherFolder = project("/var/www/LUXIPANEL/tools/mobile", null, false);
    const otherRepo = project("/var/www/tolqia/apps/mobile", null, false);
    const sameFolderOtherRepo = project("/srv/other/mobile", null, false);
    const outsideGit = project("/var/www/unrato-app", null, true);
    const info = new Map<string, ExpoRepositoryInfo>([
      [main.path, repo("/var/www/LUXIPANEL", "git@github.com:Luxisoft/LUXIPANEL.git")],
      [worktree.path, repo("/home/user/LUXIPANEL-fix", "git@github.com:Luxisoft/LUXIPANEL.git", true)],
      [release.path, repo("/var/www/LUXIPANEL/.releases/branch-abc", "git@github.com:Luxisoft/LUXIPANEL.git", true)],
      [clone.path, repo("/home/user/LUXIPANEL-clone", "https://github.com/Luxisoft/LUXIPANEL")],
      [otherFolder.path, repo("/var/www/LUXIPANEL", "git@github.com:Luxisoft/LUXIPANEL.git")],
      [otherRepo.path, repo("/var/www/tolqia", "git@github.com:Luxisoft/tolqia.git")],
      [sameFolderOtherRepo.path, repo("/srv/other", "git@github.com:someone/other.git")],
      [outsideGit.path, repo("", "")],
    ]);
    const all = [worktree, release, clone, main, otherFolder, otherRepo, sameFolderOtherRepo, outsideGit];
    expect(collapseRepositoryCopies(all, info)).toEqual([main, otherFolder, otherRepo, sameFolderOtherRepo, outsideGit]);
    expect(collapseRepositoryCopies([...all].reverse(), info).sort((a, b) => a.path.localeCompare(b.path)))
      .toEqual([main, otherFolder, otherRepo, sameFolderOtherRepo, outsideGit].sort((a, b) => a.path.localeCompare(b.path)));
  });

  it("prefers the main checkout over a linked worktree when neither is linked to EAS", () => {
    const main = project("/var/www/app-repo/mobile", null, false);
    const worktree = project("/a/mobile", null, true);
    const info = new Map<string, ExpoRepositoryInfo>([
      [main.path, { top: "/var/www/app-repo", origin: "git@github.com:org/app.git", worktree: false }],
      [worktree.path, { top: "/a", origin: "git@github.com:org/app.git", worktree: true }],
    ]);
    expect(collapseRepositoryCopies([worktree, main], info)).toEqual([main]);
  });

  it("reads the git identity of real checkouts, worktrees and folders outside git", () => {
    const root = mkdtempSync(join(tmpdir(), "expo repo ' "));
    try {
      const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { stdio: "ignore" });
      const main = join(root, "main");
      mkdirSync(join(main, "mobile"), { recursive: true });
      writeFileSync(join(main, "mobile", "app.json"), "{}");
      git("init", "-q", main);
      git("-C", main, "remote", "add", "origin", "git@github.com:org/app.git");
      git("-C", main, "add", ".");
      git("-C", main, "commit", "-qm", "init");
      const linked = join(root, "linked");
      git("-C", main, "worktree", "add", "-q", "--detach", linked);
      const plain = join(root, "plain");
      mkdirSync(plain);
      const info = parseRepositoryInfo(execFileSync("sh", ["-c", repositoryInfoCommand([join(main, "mobile"), join(linked, "mobile"), plain])], { encoding: "utf8", cwd: root }));
      expect(info.get(join(main, "mobile"))).toMatchObject({ worktree: false, origin: "git@github.com:org/app.git" });
      expect(info.get(join(linked, "mobile"))).toMatchObject({ worktree: true, origin: "git@github.com:org/app.git" });
      expect(info.get(plain)?.origin ?? "").toBe("");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
