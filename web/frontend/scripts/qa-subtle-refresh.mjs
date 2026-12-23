// Real module views and controllers over simulated HTTP data: a refresh that
// adds, edits and removes one record must touch only those records.
// Run from frontend: node scripts/qa-subtle-refresh.mjs [module…]
// Never alongside a build: it starts Vite and Chromium.
import path from "node:path";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { internalModuleControllers } from "./internal-module-controllers.mjs";
const frontend = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(frontend, "package.json"));
const { createServer } = await import(require.resolve("vite"));
const { default: tailwind } = await import(require.resolve("@tailwindcss/vite"));
const { chromium } = require("@playwright/test");

const name = (n) => `qa-item-${String(n).padStart(2, "0")}`;
/** rev 0: 1…25; rev 1: one edited, one removed, 26 added. */
const items = (rev, make, edited, removed) => Array.from({ length: rev ? 26 : 25 }, (_, i) => i + 1)
  .filter((n) => !(rev && n === removed)).map((n) => make(n, name(n), !!rev && n === edited));
const live = (resource) => `window.dispatchEvent(new CustomEvent("lxp:data:change",{detail:{resources:["${resource}"]}}))`;
const at = "2026-01-01T00:00:00.000Z";
const MODULES = {
  users: { api: "/api/users", refresh: live("users/system"), table: true,
    make: (n, id, edited) => ({ id: n, username: id, email: edited ? "qa-edited@example.test" : `${id}@example.test`, enabled: true, groups: edited ? ["qa-edited"] : [], modules: [], systemUid: 1000 + n, systemGid: 1000 + n, shell: "/bin/bash", createdAt: at, updatedAt: at }) },
  nginx: { api: "/api/nginx/sites", refresh: live("nginx/sites"), table: true, section: "sites",
    make: (n, id, edited) => ({ name: `${id}.test`, domains: [edited ? "qa-edited.test" : `${id}.test`], serverNames: [edited ? "qa-edited.test" : `${id}.test`], root: edited ? "/srv/qa-edited" : "/srv", enabled: true, ssl: false, type: "static" }) },
  webhooks: { api: "/api/webhooks", refresh: live("webhooks/webhooks"), table: true, section: "webhooks",
    make: (n, id, edited) => ({ id: n, name: id, url: `https://${id}.test/${edited ? "qa-edited" : ""}`, events: [], enabled: true, failureCount: 0 }) },
  mail: { api: "/api/accounts", refresh: live("mail/accounts"), table: true, paged: true,
    make: (n, id, edited) => ({ id: n, address: `${id}@example.test`, domain: "example.test", quotaMb: edited ? 4321 : 1024, usedMb: 1, enabled: true }) },
  cron: { api: "/api/cron/jobs", refresh: live("cron/jobs"),
    make: (n, id, edited) => ({ id: `job-${n}`, schedule: edited ? "13 1 * * *" : "0 0 * * *", command: `/bin/${edited ? "qa-edited" : "true"}`, comment: id, enabled: true, managed: true }) },
  firewall: { api: "/api/firewall/rules", refresh: live("firewall/rules"), table: true, section: "rules",
    make: (n, id, edited) => ({ number: n, to: id, from: edited ? "qa-edited" : "Anywhere", action: "ALLOW" }) },
  backups: { api: "/api/backups/schedules", refresh: live("backup/schedules"), section: "schedules",
    make: (n, id, edited) => ({ id: n, name: id, schedule: edited ? "qa-edited" : "0 3 * * *", retainCount: 7, enabled: true, provider: "local" }) },
  files: { api: "/api/files/list", refresh: `window.qaScope.window.navigate("/srv")`, start: `window.qaScope.window.navigate("/srv")`, paged: true,
    make: (n, id, edited) => ({ name: id, isDir: false, size: 10, mtime: at, mode: "0644", owner: edited ? "qa-edited" : "root", group: "root" }) },
  expo: { api: "/api/expo/projects", refresh: `document.querySelector("#expo-projects-refresh").click()`, section: "projects",
    make: (n, id, edited) => ({ name: id, path: `/srv/app-${n}`, projectId: edited ? "qa" : "", runtime: { expoInstalled: true, ngrokInstalled: true } }) },
  monitor: { api: "/api/monitor/processes", refresh: `document.querySelector("#btn-refresh-procs").click()`, table: true, section: "processes",
    make: (n, id, edited) => ({ pid: 1000 + n, name: id, command: id, user: edited ? "qa-edited" : "root", cpuPercent: 30 - n, memPercent: 1, memKb: 1024 }) },
};
const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
const names = wanted.length ? wanted : Object.keys(MODULES);
for (const id of names) if (!MODULES[id]) throw new Error(`Unknown module ${id}; use ${Object.keys(MODULES).join(", ")}`);

const registry = readFileSync(path.join(frontend, "src/components/workspace/module-registry.ts"), "utf8");
const viewOf = Object.fromEntries([...registry.matchAll(/^  (?:"([^"]+)"|(\w+)): \{([\s\S]*?)^  \},/gm)]
  .map((m) => [m[1] || m[2], m[3].match(/load:.*import\("\.\/views\/([^"]+)"/)?.[1]]));
const loaders = names.map((id) => `${JSON.stringify(id)}:[()=>import('/src/components/workspace/views/${viewOf[id]}.tsx'),()=>import('virtual:lxp-controller/${viewOf[id]}')]`).join(",");
const entry = `
import {createElement as h} from 'react';import {createRoot} from 'react-dom/client';
import {createViewContext,InternalViewContext} from '/src/components/workspace/view-context.tsx';
import {createControllerScope} from '/src/components/workspace/controller-scope.ts';
import {installDirtyTracking} from '/src/lib/dirty-form.ts';
import '/src/styles/starwind.css';import '/src/styles/modal-drawer.css';import '/src/styles/panel-workspace.css';
installDirtyTracking();
const name=new URLSearchParams(location.search).get('module');
const messages=Object.fromEntries(Object.entries(import.meta.glob('/src/i18n/es/*.ts',{eager:true,import:'default'})).map(([key,value])=>[key.split('/').pop().replace('.ts',''),value]));
const [view,controller]=({${loaders}})[name],root=document.getElementById('module');
const url=new URL('/panel/'+name+location.search,location.href);
const scope=window.qaScope=createControllerScope(root,url);
const context=createViewContext({scope,url,user:{kind:'admin',username:'admin',modules:['*'],permissions:{sidebar:['*'],actions:['*'],views:['*']}},locale:'es',messages,params:{}});
const View=(await view()).default;createRoot(root).render(h(InternalViewContext.Provider,{value:context},h(View)));
setTimeout(async()=>{(await controller()).mount(scope);scope.mounted();window.qaReady=true;},250);`;
const html = (id) => `<!doctype html><html lang="es" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div class="lxp-workspace-quick-drawer" data-open="true" data-module="${id}"><section class="lxp-workspace-quick-sheet"><div class="lxp-workspace-quick-body" style="height:100vh;overflow:auto"><div id="module" class="lxp-internal-module" data-internal-module="${id}"></div></div></section></div><script type="module" src="/qa.js"></script></body></html>`;
const server = await createServer({ configFile: false, envDir: false, root: frontend, publicDir: "public", cacheDir: path.join(frontend, ".cache/topbar-qa-vite"), logLevel: "silent",
  optimizeDeps: { include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-table", "motion/react", "clsx", "tailwind-merge", "vaul"] },
  resolve: { dedupe: ["react", "react-dom"], alias: [{ find: "@", replacement: path.join(frontend, "src") }] },
  plugins: [{ name: "lazy-public-imports", enforce: "pre", transform(code, id) { if (id.includes("virtual:lxp-controller/")) return code.replace(/(?<!typeof )import\(\s*("\/scripts\/[^"]+")\s*\)/g, "import(/* @vite-ignore */ String($1))"); } },
    internalModuleControllers(), { name: "fixture", resolveId: (id) => id === "/qa.js" ? "\0qa.js" : null, load: (id) => id === "\0qa.js" ? entry : null,
      configureServer(s) { s.middlewares.use((req, res, next) => { if (!req.url.startsWith("/?")) return next(); res.setHeader("Content-Type", "text/html"); res.end(html(new URL(req.url, "http://qa").searchParams.get("module"))); }); } }, tailwind()],
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null } });

/** Rows are the innermost entries that hold a fixture name. */
const helpers = () => {
  window.qaRows = () => [...document.querySelectorAll("#module tr, #module [data-key]")]
    .filter((node) => /qa-item-\d\d/.test(node.textContent) && !node.querySelector("[data-key], tr") && node.getClientRects().length);
  window.qaId = (node) => node.textContent.match(/qa-item-\d\d/)[0];
  window.qaWatch = () => {
    window.qaSeen = { skeleton: 0, least: Infinity };
    const check = () => { qaSeen.least = Math.min(qaSeen.least, qaRows().length); qaSeen.skeleton += [...document.querySelectorAll("#module tbody .animate-pulse")].filter((node) => node.getClientRects().length).length; };
    window.qaObserver?.disconnect(); window.qaObserver = new MutationObserver(check);
    window.qaObserver.observe(document.getElementById("module"), { childList: true, subtree: true });
  };
};
const failures = [];
let browser;
async function run(id, width) {
  const spec = MODULES[id], page = await browser.newPage({ viewport: { width, height: 900 } });
  let rev = 0, failing = false, edited = 0, removed = 0; const errors = [], calls = [];
  const check = (ok, message, detail = "") => { if (!ok) failures.push(`${id}@${width}: ${message} ${detail}`); return ok; };
  page.on("pageerror", (error) => errors.push(error.message));
  if (process.env.QA_DEBUG) page.on("console", (message) => { if (message.type() === "error") console.log(id, message.text().slice(0, 900)); });
  await page.addInitScript(helpers);
  await page.route((url) => /\/api\//.test(url.pathname) && !/\/scripts\/|\/src\//.test(url.pathname), async (route) => {
    const url = new URL(route.request().url()), at = url.pathname.replace(/^\/panel(?=\/api\/)/, "");
    calls.push(at);
    if (at !== spec.api) {
      if (at.startsWith("/api/monitor/") || at === "/api/ai/config") return route.fulfill({ status: 404, json: { ok: false, error: "not in the fixture" } });
      const limits = { uploadMaxBytes: 1 << 30, snapshotMaxTotal: 1 };
      const known = { "/api/session": { user: { kind: "admin", username: "admin", permissions: { sidebar: ["*"], actions: ["*"], views: ["*"] } } },
        "/api/cron/users": [{ username: "root" }], "/api/files/allowed-bases": { allowAll: true, defaultPath: "/srv" }, "/api/files/config": { ...limits, ceilings: limits },
        "/api/mail/server-settings": { selectedTargetId: "", current: { id: "", name: "Local", host: "localhost" }, servers: [], imapPort: 993, smtpPort: 465 },
        "/api/expo/store-credentials": { google: { cloudKeys: [] }, apple: { cloudKeys: [] } }, "/api/firewall/status": { ufw: { installed: true, active: true, logging: "on (low)" } }, "/api/files/access": { allowAll: true, defaultBase: "/srv" } };
      return route.fulfill({ json: { ok: true, data: known[at] ?? (/status|session|config|sessions|snapshot|preferences|overview|settings|deps|access/.test(at) ? {} : []) } });
    }
    if (failing) return route.fulfill({ status: 503, json: { ok: false, error: "offline" } });
    const all = items(rev, spec.make, edited, removed), query = url.searchParams;
    if (query.get("tableWindow")) {
      const { offset, limit, field } = JSON.parse(query.get("tableWindow")), data = all.slice(offset, offset + limit);
      return route.fulfill({ json: { ok: true, data: field && field !== "auto" ? { [field]: data } : data, meta: { tableWindow: { offset, limit, total: all.length, hasMore: offset + data.length < all.length, catalog: all } } } });
    }
    if (id === "files") { const from = Number(query.get("offset") ?? 0), data = all.slice(from, from + Number(query.get("limit") ?? 999)); return route.fulfill({ json: { ok: true, data, meta: { filesList: { total: all.length, nextOffset: from + data.length, hasMore: false } } } }); }
    if (id === "mail") { const size = Number(query.get("limit") ?? query.get("pageSize") ?? 25), from = (Number(query.get("page") ?? 1) - 1) * size; return route.fulfill({ json: { ok: true, data: { items: all.slice(from, from + size), total: all.length, summary: { total: all.length } } } }); }
    return route.fulfill({ json: { ok: true, data: all } });
  });
  const settle = () => page.waitForTimeout(900);
  try {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?module=${id}${spec.section ? `&workspaceView=${spec.section}` : ""}`);
    await page.waitForFunction(() => window.qaReady, null, { timeout: 45000 });
    if (spec.section === "processes") await page.evaluate(() => document.querySelector("#monitor-tab-processes")?.click());
    if (spec.start) { await settle(); await page.evaluate(spec.start); }
    await page.waitForFunction(() => qaRows().length > 4, null, { timeout: 10000 });
    await settle();
    // Second page, where the records change.
    const next = page.locator('#module button:visible', { hasText: /^\s*(Siguiente|›)\s*$/ }).first();
    if (await next.count() && await next.isEnabled()) { await next.click(); await settle(); }
    const before = await page.evaluate(() => {
      const rows = qaRows(); rows.forEach((node) => { node.qaTag = true; });
      const box = rows[0].querySelector('input[type="checkbox"]'); box?.click();
      const form = [...document.querySelectorAll('dialog, [role="dialog"]')].map((d) => d.querySelector('input[type="text"]:not([readonly]):not([disabled]), textarea')).find(Boolean);
      const dialog = form?.closest("dialog"); dialog?.showModal(); if (form) { form.focus(); form.value = "borrador QA"; }
      window.qaForm = form;
      window.qaFocused = !!form && document.activeElement === form;
      const scroll = document.querySelector(".lxp-workspace-quick-body"); scroll.scrollTop = 60; qaWatch();
      return { ids: rows.map(qaId), box: !!box, form: !!form, scroll: scroll.scrollTop };
    });
    // The third and fourth records on screen change.
    [edited, removed] = before.ids.slice(2, 4).map((x) => Number(x.slice(-2)));
    const goneId = name(removed), editedId = name(edited);
    const state = () => page.evaluate(() => ({ ids: qaRows().map(qaId), kept: qaRows().filter((n) => n.qaTag).map(qaId), text: qaRows()[2]?.textContent.trim().slice(0, 200), edited: qaRows().some((n) => /qa-edited|Vinculado|4321|4[.,]22 GB/.test(n.textContent)),
      checked: qaRows()[0]?.querySelector('input[type="checkbox"]')?.checked, form: window.qaForm?.value, at: `${document.activeElement?.tagName}#${document.activeElement?.id} form ${window.qaForm?.id} in ${window.qaForm?.closest("dialog,[role=dialog]")?.id} connected ${window.qaForm?.isConnected}`, focus: !window.qaFocused || document.activeElement === window.qaForm,
      scroll: document.querySelector(".lxp-workspace-quick-body").scrollTop, seen: { ...qaSeen } }));
    if (process.env.QA_DEBUG) await page.evaluate(() => {
      const remove = Element.prototype.remove, focus = window.qaForm;
      let traced = 0;
      Element.prototype.remove = function () { if (this.qaTag && traced++ < 2) console.error("removed row", new Error().stack); return remove.call(this); };
      focus?.addEventListener("blur", () => console.error("form blur", document.activeElement?.outerHTML.slice(0, 200), focus.isConnected, new Error().stack), { once: true });
    });
    const refresh = async () => { await page.evaluate(spec.refresh); await settle(); };
    await refresh();
    const same = await state();
    check(same.kept.length === before.ids.length && same.ids.join() === before.ids.join(), "an identical refresh rebuilt rows", `${same.kept.length}/${before.ids.length}`);
    rev = 1; await refresh();
    const after = await state();
    check(!after.ids.includes(goneId), "the removed record is still listed");
    check(after.edited, "the edited record does not show its new value", after.text);
    const stay = before.ids.filter((x) => ![editedId, goneId].includes(x));
    check(stay.every((x) => after.kept.includes(x)), "unchanged rows were rebuilt", `${after.kept.join()}`);
    check(after.ids[0] === before.ids[0], "the visible page moved", `${before.ids[0]} -> ${after.ids[0]}`);
    if (before.box) check(after.checked, "the selection was lost");
    check(after.form === (before.form ? "borrador QA" : undefined) && after.focus, "the open form lost its text or focus", `${after.form} ${after.focus} ${after.at}`);
    check(after.scroll === before.scroll, "the scroll moved", `${before.scroll} -> ${after.scroll}`);
    check(after.seen.skeleton === 0 && after.seen.least >= before.ids.length - 1, "the list was emptied on the way", JSON.stringify(after.seen));
    failing = true; await refresh();
    const failed = await state();
    check(failed.ids.join() === after.ids.join(), "a failed refresh removed the rows", `${failed.ids.length}`);
    check(!errors.length, "page errors", errors.join(" | "));
    console.log(`${id}@${width}: ${before.ids.length} rows from ${before.ids[0]}, box ${before.box}, form ${before.form}`);
  } catch (error) {
    failures.push(`${id}@${width}: ${error.message.split("\n")[0]} ${errors.join(" | ")} [${calls.join(" ")}]`);
    await page.screenshot({ path: path.join(frontend, `.cache/subtle-${id}-${width}.png`) }).catch(() => {});
  } finally { await page.close(); }
}
try {
  await server.listen();
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", args: ["--no-sandbox"] });
  // Four pages at a time: quick, and light enough for the memory watchdog.
  const queue = names.flatMap((id) => [1440, 390].map((width) => [id, width]));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let next; (next = queue.shift());) await run(...next); }));
} finally { await browser?.close(); await server.close(); }
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("OK");
