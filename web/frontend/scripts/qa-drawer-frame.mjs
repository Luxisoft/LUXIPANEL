// Real InternalModuleHost, real controllers, simulated API. For every module it
// opens each tab, each settings section and each secondary drawer, measures the
// layout and saves a screenshot in .cache/drawer-frame.
// Run: node scripts/qa-drawer-frame.mjs users,cron [390,768] [--no-shots] [--dialogs] [--flows] [--light]
import { createRequire } from 'node:module';
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { internalModuleControllers } from './internal-module-controllers.mjs';
import { apiMock } from './qa-drawer-frame-api.mjs';
import { flows } from './qa-drawer-frame-flows.mjs';
import { audit, covered } from './qa-drawer-frame-audit.mjs';
const frontend = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(frontend, 'package.json'));
const { createServer } = await import(require.resolve('vite'));
const { default: tailwind } = await import(require.resolve('@tailwindcss/vite'));
const { chromium } = require('@playwright/test');
const args = process.argv.slice(2), flags = new Set(args.filter(a => a.startsWith('--'))), [names = '', sizes = '390,768'] = args.filter(a => !a.startsWith('--'));
const registry = readFileSync(path.join(frontend, 'src/components/workspace/module-registry.ts'), 'utf8');
const all = [...registry.matchAll(/^  (?:"([^"]+)"|(\w+)): \{/gm)].map(m => m[1] || m[2]);
const modules = names && names !== 'all' ? names.split(',') : all;
const out = path.join(frontend, '.cache/drawer-frame'); mkdirSync(out, { recursive: true });
const theme = flags.has('--light') ? 'light' : 'dark';
const entry = `
import {createElement as h} from 'react';import {createRoot} from 'react-dom/client';
import '/src/styles/starwind.css';import '/src/styles/motion.css';import '/src/styles/modal-drawer.css';import '/src/styles/reactbits-kit.css';import '/src/styles/panel-workspace.css';import '/src/styles/settings-credentials.css';import '/src/styles/reactbits-controls.css';
import '/src/lib/tabler-svg-fallback.ts';
import {startNativeControls} from '/src/components/reactbits-controls/native-controls.ts';
import Host from '/src/components/workspace/InternalModuleHost.tsx';
startNativeControls();
createRoot(document.getElementById('host')).render(h(Host,{locale:'es',user:{kind:'admin',username:'admin',owner:'',modules:['*'],permissions:{sidebar:['*'],actions:['*'],views:['*']}},labels:{module:'Módulo',loadingModule:'Cargando',close:'Cerrar',settings:'Configuración',retry:'Reintentar',unavailable:'No disponible'}}));
`;
const page_ = `<!doctype html><html lang="es" class="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div data-workspace-shell><div id="host"></div></div><script type="module" src="/qa.js"></script><script type="module" src="/scripts/terminal-mobile-fullwidth.20261004-2.js"></script></body></html>`;
const server = await createServer({
  configFile: false, envDir: false, root: frontend, publicDir: 'public', cacheDir: path.join(frontend, '.cache/drawer-frame-vite'), logLevel: 'error',
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@tanstack/react-table', 'motion/react', 'motion', 'clsx', 'mermaid', 'tailwind-merge', 'vaul', '@hugeicons/core-free-icons', '@xterm/xterm', '@xterm/addon-fit', '@xterm/addon-web-links'] },
  resolve: { dedupe: ['react', 'react-dom'], alias: [{ find: /^react$/, replacement: require.resolve('react') }, { find: /^react-dom$/, replacement: require.resolve('react-dom') }, { find: '@', replacement: path.join(frontend, 'src') }] },
  plugins: [{ name: 'qa-public', enforce: 'pre', transform(code, id) { if (id.includes('virtual:lxp-controller/') || id.endsWith('/floating-terminal/editor.ts')) return code.replace(/(?<!typeof )import\(\s*("\/scripts\/[^"]+")\s*\)/g, 'import(/* @vite-ignore */ String($1))'); } },
    internalModuleControllers(), { name: 'fixture', resolveId: id => id === '/qa.js' ? '\0qa.js' : null, load: id => id === '\0qa.js' ? entry : null,
      configureServer(s) { s.middlewares.use((req, res, next) => { if (!/^\/panel(\/|$|\?)/.test(req.url) || req.url.includes('/api/')) return next(); res.setHeader('Content-Type', 'text/html'); res.end(page_); }); } }, tailwind()],
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
const report = {}; let browser;
const started = Date.now();
try {
  await server.listen(); const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  for (const size of sizes.split(',').map(Number)) {
    const context = await browser.newContext({ viewport: { width: size, height: size < 600 ? 844 : 1024 } });
    await context.route('**/api/**', route => apiMock(route));
    // Vite refuses to serve a public script that the page imports at runtime.
    await context.route('**/scripts/extracted/vendor/markdown.js*', route => route.fulfill({ path: path.join(frontend, 'public/scripts/extracted/vendor/markdown.js'), contentType: 'text/javascript' }));
    for (const name of modules) {
      const page = await context.newPage(); page.setDefaultTimeout(4000); const errors = [];
      if (flags.has('--flows')) await page.addInitScript(() => window.addEventListener('lxp:assistant:request', event => (window.__asked ||= []).push(event.detail)));
      page.on('pageerror', e => errors.push(e.message.slice(0, 160)));
      const slug = name.replace(/[^\w-]+/g, '_'), rows = report[`${name}@${size}`] = {};
      const step = async label => { await page.waitForTimeout(250); rows[label] = [...await page.evaluate(audit), ...await page.evaluate(covered)]; if (!flags.has('--no-shots')) await page.screenshot({ path: path.join(out, `${slug}-${size}-${theme}-${label.replace(/[^\w-]+/g, '_')}.png`) }); };
      // On phone and tablet the menu opens from the floating button.
      const openMenu = async nav => {
        const toggle = page.locator(`${nav} + .lxp-drawer-nav-toggle`);
        if (size > 1024) { if (await toggle.count()) errors.push('botón flotante en escritorio'); return; }
        if (!await toggle.isVisible()) return;
        await toggle.click({ timeout: 1500 }); await page.waitForTimeout(60);
        if (await toggle.getAttribute('aria-expanded') !== 'true') errors.push('el menú no abre');
      };
      try {
        const route = registry.match(new RegExp(`^  (?:"${name.replace(/[[\]/]/g, '\\$&')}"|${/^\w+$/.test(name) ? name : '_'}): \\{\\s*route: "([^"]+)"`, 'm'))[1].replace('[id]', '1').replace('[owner]', 'openai').replace('[repo]', 'sample');
        await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await page.waitForSelector('.lxp-internal-module [data-panel-content]', { timeout: 15000 });
        await page.waitForTimeout(700);
        const tabs = page.locator('[data-module-menu] [role=tab]'), count = await tabs.count();
        if (!count) { await step('vista'); if (flags.has('--menu') && size <= 1024) { await openMenu('[data-module-menu]'); await step('menu'); await page.keyboard.press('Escape'); await page.waitForTimeout(80); if (await page.locator('.lxp-workspace-quick-drawer').getAttribute('data-open') !== 'true') errors.push('Escape cierra el drawer'); } }
        // On phone and tablet the terminal moves its tabs and tools to floating buttons.
        if (name === 'terminal' && size <= 1024) for (const id of ['tabs', 'snippets', 'history']) {
          const toggle = page.locator(`#terminal-mobile-${id}-toggle`);
          if (!await toggle.isVisible()) { errors.push('sin botón móvil ' + id); continue; }
          await page.addStyleTag({ content: '#lxp-terminal-loading{display:none!important}' }); await toggle.click(); await step('movil-' + id); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
        }
        for (let i = 0; i < count; i++) {
          const title = await tabs.nth(i).getAttribute('data-tab-title'); await openMenu('[data-module-menu]'); if (!i && flags.has('--menu')) await step('menu'); await tabs.nth(i).click({ timeout: 1500 }).catch(() => errors.push('no abre ' + title));
          await page.waitForTimeout(120); const heading = await page.locator('#workspace-quick-title').textContent();
          // Table actions open from the ⋮ of the selection header.
          const tableMenu = page.locator('[data-module-table] thead button[aria-haspopup]:visible').first();
          if (flags.has('--table-menu') && await tableMenu.count()) {
            await tableMenu.click(); const items = await page.locator('[data-topbar-content]:popover-open button:visible').allTextContents();
            if (!items.length) errors.push('menú de tabla vacío en ' + title); else console.log('   ⋮', title, '→', items.map(t => t.trim()).filter(Boolean).join(' | '));
            await step(`menu-${title}`);
            const add = page.locator('[data-topbar-content]:popover-open #srv-new');
            if (await add.count()) {
              await add.click(); await page.waitForTimeout(300);
              if (!await page.locator('#dlg-server').evaluate(node => node.open)) errors.push('«Añadir servidor» no abre su formulario');
              await page.evaluate(() => document.getElementById('dlg-server').close());
            } else await page.keyboard.press('Escape');
          }
          // Sections inside a tab (Fail2ban, webhooks) keep their own table each.
          const inner = page.locator('.lxp-module-section > [role=tablist]:visible > [role=tab]');
          for (let j = 1; j < await inner.count(); j++) { await inner.nth(j).click(); await step(`${i + 1}-${title}-seccion-${await inner.nth(j).textContent()}`); }
          // Settings: open every credential card and every module section, and
          // measure that nothing inside touches the frame of its card.
          if (name === 'settings' && await page.locator('#panel-credentials:not(.hidden), #panel-modules:not(.hidden)').count()) {
            await step(`${i + 1}-${title}-cerrado`); await page.setViewportSize({ width: size, height: 4200 });
            await page.evaluate(() => {
              document.querySelectorAll('#cache-modules-list details').forEach(node => { node.open = true; });
              document.querySelectorAll('#panel-credentials:not(.hidden) [data-lxp-collapse-toggle]').forEach(head => { head.setAttribute('aria-expanded', 'true'); for (let node = head.nextElementSibling; node; node = node.nextElementSibling) node.hidden = false; });
            });
            await page.waitForTimeout(400);
            const tight = await page.evaluate(() => [...document.querySelectorAll('#panel-credentials [data-lxp-collapse], [data-ai-credentials] > section, #cache-modules-list details')].filter(card => card.getClientRects().length).flatMap(card => {
              const box = card.getBoundingClientRect();
              return [...card.querySelectorAll('.cred-tab, h3, p, label, input, select, textarea, button, a, summary span, li')].filter(node => node.checkVisibility() && node.getBoundingClientRect().width > 1).flatMap(node => {
                const rect = node.getBoundingClientRect(), gap = Math.min(rect.left - box.left, box.right - rect.right);
                return gap < 11.5 ? [`a ${Math.round(gap)} px del borde en ${card.id || card.dataset.cacheModule || 'proveedor IA'}: ${node.tagName} «${(node.textContent || node.id).trim().slice(0, 24)}»`] : [];
              });
            }));
            if (tight.length) errors.push(...tight.slice(0, 12));
          }
          if (flags.has('--flows')) { await flows.tab(page, title, { step, faults: errors, module: name }); }
          await step(`${i + 1}-${title}`); if (heading !== title) rows[`${i + 1}-${title}`].push(`título «${heading}»`);
          if (page.viewportSize().height === 4200) await page.setViewportSize({ width: size, height: size < 600 ? 844 : 1024 });
        }
        // Messages: one bar with its own buttons, and nothing over the composer.
        if (name === 'chat') {
          const own = await page.locator('[data-module-title-actions] button').count(); if (own !== 2) errors.push(`${own} botones en la barra`);
          const gap = await page.evaluate(() => { const box = document.querySelector('[data-messenger]').getBoundingClientRect(), main = document.querySelector('.lxp-module-main').getBoundingClientRect(); return Math.round(Math.max(box.left - main.left, main.right - box.right, main.bottom - box.bottom)); });
          if (gap > 1) errors.push(`margen de ${gap} px`);
          if (!process.env.QA_EMPTY_CHAT) { await page.locator('[data-search-target=chat-latest] li button').first().click(); await step('chat-abierto'); if (size > 1024 && !await page.locator('[data-messenger-list]').isVisible()) errors.push('la lista desaparece en escritorio'); if (size <= 1024 && await page.locator('.lxp-drawer-nav-toggle').isVisible()) errors.push('botón flotante sobre el chat'); }
        }
        // Files and Terminal: one full-width bar on desktop, the shared frame below.
        const ownBar = ['files', 'terminal'].includes(name) && size > 1024;
        if (ownBar) {
          const check = () => page.evaluate(() => {
            const seen = selector => !!document.querySelector(selector)?.getClientRects().length, faults = [], box = node => node.getBoundingClientRect();
            const main = document.querySelector('.lxp-module-main'), sheet = document.querySelector('.lxp-workspace-quick-sheet'), bar = document.querySelector('[data-own-layout-bar]'), controls = bar.querySelector('[data-own-layout-controls]');
            if (seen('.lxp-workspace-quick-header') || seen('[data-module-menu]') || seen('.lxp-drawer-nav-toggle')) faults.push('queda título o menú');
            if (Math.abs(box(main).left - box(sheet).left) > 2 || Math.abs(box(main).right - box(sheet).right) > 2 || box(bar).height !== 56) faults.push('la barra no ocupa todo');
            for (const button of controls.querySelectorAll('button')) { const r = box(button), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!button.contains(hit)) faults.push('tapado ' + (button.textContent || 'cerrar')); }
            const row = [...bar.children].filter(node => node.getClientRects().length); row.slice(1).forEach((node, i) => { if (box(node).left < box(row[i]).right - 1) faults.push('grupos encimados'); });
            const tops = [...bar.querySelectorAll('.lxp-terminal-header-sidebar-tabs [role=tab]')].map(node => box(node).top); if (new Set(tops).size > 1) faults.push('pestañas apiladas');
            return faults;
          });
          errors.push(...await check());
          const add = page.locator('[data-own-layout-bar] :is(#files-tab-new,[id*="new-tab"],[id*="tab-add"],[title*="ueva"]):visible').first();
          for (let i = 0; i < 9 && await add.count(); i++) { await add.click({ timeout: 1000 }).catch(() => {}); await page.waitForTimeout(90); }
          const tabs = () => page.locator('[data-own-layout-bar] [role=tab]').count(), before = await tabs(); console.log('  pestañas', name, before);
          await step('muchas'); errors.push(...await check().then(list => list.map(fault => 'muchas: ' + fault)));
          await page.setViewportSize({ width: 900, height: 1024 }); await page.waitForTimeout(400);
          if (!await page.locator('.lxp-workspace-quick-header').isVisible() || !await page.locator('.lxp-drawer-nav-toggle').first().isVisible()) errors.push('tablet sin barra o botón flotante');
          if (await page.locator('[data-own-layout-controls]').isVisible()) errors.push('controles duplicados en tablet');
          await page.setViewportSize({ width: size, height: 1024 }); await page.waitForTimeout(400);
          if (await tabs() !== before) errors.push('se pierden pestañas al cambiar el ancho'); errors.push(...await check().then(list => list.map(fault => 'al volver: ' + fault)));
        }
        const settings = page.locator(ownBar ? '[data-own-layout-controls] .lxp-workspace-header-settings' : '#workspace-quick-settings');
        if (await settings.evaluate(node => !node.hidden).catch(() => false)) {
          if (!ownBar) await openMenu('[data-module-menu]'); await settings.click(); await page.waitForTimeout(350);
          const items = page.locator('dialog[open] .lxp-drawer-nav button'), n = await items.count();
          if (!n) await step('config');
          for (let i = 0; i < n; i++) if (await items.nth(i).evaluate(node => !node.hidden)) { await openMenu('dialog[open] .lxp-drawer-nav'); if (!i && flags.has('--menu')) await step('config-menu'); const label = await items.nth(i).getAttribute('title') || String(i); if (n > 1 || size > 1024) await items.nth(i).click({ timeout: 1500 }).catch(() => errors.push('no abre ' + label)); await step(`config-${i + 1}-${label}`); }
          await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await page.waitForTimeout(250);
        }
        if (flags.has('--flows')) await flows[name]?.(page, { step, faults: errors });
        if (flags.has('--dialogs')) {
          const ids = await page.evaluate(() => [...document.querySelectorAll('dialog:not([data-lxp-module-settings])')].map(d => d.id).filter(Boolean));
          for (const id of ids) { await page.evaluate(id => { document.querySelectorAll('dialog[open]').forEach(d => { d.removeAttribute('open'); }); const d = document.getElementById(id); d.removeAttribute('open'); d.showModal(); d.querySelectorAll('.hidden').forEach(() => {}); }, id).catch(e => errors.push(id + ' ' + e.message.slice(0, 80))); await step('dialogo-' + id); await page.evaluate(id => HTMLDialogElement.prototype.close.call(document.getElementById(id)), id); await page.waitForTimeout(130); }
        }
      } catch (e) { errors.push(e.message.split('\n').slice(0, process.env.QA_TRACE ? 14 : 1).join(' ')); await page.screenshot({ path: path.join(out, `${slug}-${size}-${theme}-ERROR.png`) }).catch(() => {}); }
      if (errors.length) rows.errores = [...new Set(errors)];
      await page.close();
    }
    await context.close();
  }
} finally { await browser?.close(); await server.close(); }
writeFileSync(path.join(out, `report-${modules.length === all.length ? 'all' : modules[0].replace(/\W+/g, '_')}.json`), JSON.stringify(report, null, 1));
for (const [key, rows] of Object.entries(report)) { console.log(`\n== ${key} (${Object.keys(rows).length})`); for (const [label, faults] of Object.entries(rows)) if (faults.length) console.log(`  ${label}: ${faults.length}\n    ${faults.slice(0, 5).join('\n    ')}`); }
console.log('segundos', Math.round((Date.now() - started) / 1000)); process.exit(0);
