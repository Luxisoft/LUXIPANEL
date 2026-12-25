// The assistant's and chat's React drawers with a simulated API: every section
// is opened, measured and saved in .cache/react-drawers.
// Run: node scripts/qa-react-drawers.mjs [names|all] [390,768] [--light]
import { createRequire } from 'node:module';
import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { apiMock } from './qa-drawer-frame-api.mjs';
import { audit, covered } from './qa-drawer-frame-audit.mjs';
const frontend = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(frontend, 'package.json'));
const { createServer } = await import(require.resolve('vite'));
const { default: tailwind } = await import(require.resolve('@tailwindcss/vite'));
const { chromium } = require('@playwright/test');
const args = process.argv.slice(2), [names = 'all', sizes = '390,768'] = args.filter(a => !a.startsWith('--')), theme = args.includes('--light') ? 'light' : 'dark';
const all = ['settings', 'project', 'newproject', 'profile', 'agents', 'team', 'teamadd', 'templates', 'attach', 'directory', 'chatsettings', 'media', 'newchat', 'versions', 'columns'];
const out = path.join(frontend, '.cache/react-drawers'); mkdirSync(out, { recursive: true });
const serverFiles = Array.from({ length: 60 }, (_, i) => { const isDir = i < 25, name = isDir ? `carpeta-${i}` : `archivo-de-ejemplo-${i}.${['png', 'pdf', 'zip'][i % 3]}`; return { name, path: `/${name}`, isDir }; });
// The notifications drawer is Astro markup with its own script: reuse both.
const bell = readFileSync(path.join(frontend, 'src/layouts/PanelLayout.astro'), 'utf8').match(/<dialog\s+id="notifications-drawer"[\s\S]*?<\/ModalNavbar>([\s\S]*?)<\/dialog>/)[1];
const entry = `
import {createElement as h,useState} from 'react';import {createRoot} from 'react-dom/client';
import '/src/styles/starwind.css';import '/src/styles/motion.css';import '/src/styles/modal-drawer.css';import '/src/styles/reactbits-kit.css';import '/src/styles/panel-workspace.css';import '/src/styles/reactbits-controls.css';
import {startNativeControls} from '/src/components/reactbits-controls/native-controls.ts';
import {AssistantI18nProvider,mergeAssistantMessages} from '/src/components/floating-assistant/i18n.tsx';import {ChatI18nProvider} from '/src/components/messenger/i18n.tsx';
import assistant from '/src/i18n/es/assistant.ts';import chat from '/src/i18n/es/chat.ts';
import {agentsTabFallback} from '/src/components/floating-assistant/agents-tab/messages.ts';
startNativeControls();const teamMessages=agentsTabFallback.teams;
const none=()=>{},date=new Date().toISOString();
const agents=Array.from({length:6},(_,i)=>({id:'a'+i,name:'Agente de ejemplo '+(i+1),role:'worker',teamId:i<3?'t1':null,provider:'claude',model:'claude-opus',description:'Revisa los cambios y prepara el informe semanal del proyecto',color:'#3b82f6',createdAt:date,updatedAt:date,enabled:true,allowedTools:null,skills:[]}));
const team={id:'t1',name:'Equipo de la tienda',leaderAgentId:'a0',agentIds:['a0','a1','a2'],createdAt:date,updatedAt:date};
const project={id:'p1',title:'Tienda en línea',path:'/var/www/tienda',provider:'claude',icon:'ti-folder',children:[],createdAt:date,updatedAt:date};
const provider=active=>({mode:'cli',active,api:{hasApiKey:true,apiKeyHint:'••••1234',model:'modelo'},cli:{installed:true,loggedIn:true}});
const config={enabled:true,activeProvider:'claude',defaultChatProvider:'claude',defaultChatModel:'claude-opus',providers:{claude:provider(true),codex:provider(false),gemini:provider(false),deepseek:provider(false),grok:provider(false),minimax:provider(false)},voice:{enabled:true,capabilities:{stt:'openai',tts:'openai'}}};
const messages=mergeAssistantMessages(assistant),chatMessages=chat.chat??chat;
const views={
 settings:async()=>{const {AssistantSettingsModal:V}=await import('/src/components/floating-assistant/AssistantSettingsModal.tsx');return function S(){const [section,set]=useState('general');return h(V,{open:true,section,locale:'es',config,dataTableI18n:null,onClose:none,onSectionChange:set,onConfigChange:none});};},
 project:async()=>{const {ProjectModal:V}=await import('/src/components/floating-assistant/ProjectModal.tsx');return ()=>h(V,{project,allProjects:[project],locale:'es',onClose:none,onSaved:none,onDeleted:none});},
 newproject:async()=>{const {ProjectModal:V}=await import('/src/components/floating-assistant/ProjectModal.tsx');return ()=>h(V,{project:null,allProjects:[project],locale:'es',onClose:none,onSaved:none});},
 profile:async()=>{const {AgentProfileDialog:V}=await import('/src/components/floating-assistant/AgentProfileDialog.tsx');return ()=>h(V,{projectId:'p1',locale:'es',onClose:none});},
 agents:async()=>{const {ProjectAgentsDialog:V}=await import('/src/components/floating-assistant/ProjectAgentsDialog.tsx');return ()=>h(V,{projectId:'p1',locale:'es',onClose:none,onLaunchAgent:none});},
 team:async()=>{const {TeamEditModal:V}=await import('/src/components/floating-assistant/TeamEditModal.tsx');return ()=>h(V,{team,agents,teams:[team],t:teamMessages,onClose:none,onSaved:none});},
 teamadd:async()=>{const {TeamAddAgentsModal:V}=await import('/src/components/floating-assistant/TeamAddAgentsModal.tsx');return ()=>h(V,{team,agents,teams:[team],t:teamMessages,onClose:none,onSaved:none});},
 templates:async()=>{const {TeamTemplatesModal:V}=await import('/src/components/floating-assistant/TeamTemplatesModal.tsx');return ()=>h(V,{locale:'es',onClose:none,onCreated:none});},
 attach:async()=>{const {AttachmentSourceModal:V}=await import('/src/components/floating-assistant/AttachmentSourceModal.tsx');return ()=>h(V,{open:true,support:{images:true,pdf:true,text:true,accepts:m=>/image|pdf/.test(m),label:'PNG, PDF',accept:'image/*',mimes:['image/png'],extensions:['.png']},provider:'claude',mode:'cli',onClose:none,onAttachServerFiles:async()=>{}});},
 attachfew:async()=>{const {AttachmentSourceModal:V}=await import('/src/components/floating-assistant/AttachmentSourceModal.tsx');return ()=>h(V,{open:true,support:{images:true,pdf:true,text:true,accepts:m=>/image|pdf/.test(m),label:'PNG, PDF',accept:'image/*',mimes:['image/png'],extensions:['.png']},provider:'claude',mode:'cli',onClose:none,onAttachServerFiles:async()=>{}});},
 attachempty:async()=>{const {AttachmentSourceModal:V}=await import('/src/components/floating-assistant/AttachmentSourceModal.tsx');return ()=>h(V,{open:true,support:{images:true,pdf:true,text:true,accepts:m=>/image|pdf/.test(m),label:'PNG, PDF',accept:'image/*',mimes:['image/png'],extensions:['.png']},provider:'claude',mode:'cli',onClose:none,onAttachServerFiles:async()=>{}});},
 directory:async()=>{const {DirectoryPicker:V}=await import('/src/components/floating-assistant/DirectoryPicker.tsx');return ()=>h(V,{initialPath:'/var/www',onClose:none,onSelect:none});},
 chatsettings:async()=>{const {ChatSettingsDrawer:V,CHAT_SETTINGS_ORDER}=await import('/src/components/messenger/ChatSettingsDrawer.tsx');return function S(){const [section,set]=useState(CHAT_SETTINGS_ORDER[0]);return h(V,{section,onSectionChange:set,onClose:none,isAdmin:true});};},
 media:async()=>{const {ConversationMediaDrawer:V}=await import('/src/components/messenger/ConversationMediaDrawer.tsx');return ()=>h(V,{conversation:{id:'c1',kind:'group',title:'Equipo',members:['admin']},locale:'es',onClose:none});},
 chatmediaempty:async()=>{const {AttachmentsBrowser:V}=await import('/src/components/floating-assistant/ConversationMedia.tsx');return ()=>h(V,{attachments:[],onOpenImage:none,accept:'image/*,.pdf',formats:'PNG, JPG, GIF, WebP, PDF',onAddFiles:async()=>true,onPickServer:none,onAttachExisting:async()=>{},onClose:none});},
 chatmedia:async()=>{const {AttachmentsBrowser:V}=await import('/src/components/floating-assistant/ConversationMedia.tsx');const files=[...Array.from({length:7},(_,i)=>({name:'foto-'+i+'.png',mimeType:'image/png',url:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 9 9%22%3E%3Crect width=%229%22 height=%229%22 fill=%22%236b8%22/%3E%3C/svg%3E'})),...Array.from({length:14},(_,i)=>({name:'informe-de-ejemplo-'+i+'.pdf',mimeType:'application/pdf',url:'/api/ai/attachments/'+i}))];return ()=>h(V,{attachments:files,onOpenImage:none,accept:'image/*,.pdf',formats:'PNG, JPG, GIF, WebP, PDF',onAddFiles:async()=>true,onPickServer:none,onAttachExisting:async()=>{},onClose:none});},
 newchat:async()=>{const {NewChatDialog:V}=await import('/src/components/messenger/NewChatDialog.tsx');return ()=>h(V,{onClose:none,onCreate:none,directory:{users:agents.map(a=>({username:a.name.toLowerCase().replaceAll(' ','.'),displayName:a.name})),groups:[]}});},
${['notifications', 'notificationsfull', 'notificationserror'].map(n => ` ${n}:async()=>{const L=(await import('/src/i18n/es/panelLayout.ts')).default;const t=(L.panelLayout??L).notificationsPanel;const text=k=>k.split('.').reduce((o,p)=>o?.[p],t)??k;
  document.body.insertAdjacentHTML('beforeend','<script id="lxp-ui-bootstrap" type="application/json">{}<\\/script><script id="notifications-i18n" type="application/json">'+JSON.stringify(t)+'<\\/script><button id="notifications-btn"></button><dialog id="notifications-drawer" class="w-full max-w-md rounded-2xl border border-border bg-card p-0"><div class="flex h-14 items-center gap-3 border-b border-border px-4"><i class="ti ti-bell text-lg text-primary"></i><h3 class="text-base font-semibold">Notificaciones</h3></div>'+${JSON.stringify(bell)}.replace(/\\{t\\.panelLayout\\.notificationsPanel\\.([\\w.]+)\\}/g,(m,k)=>text(k))+'</dialog>');
  await new Promise((done,fail)=>document.head.append(Object.assign(document.createElement('script'),{type:'module',src:'/scripts/extracted/layouts/notifications.js',onload:done,onerror:fail})));document.getElementById('notifications-btn').click();window.dispatchEvent(new CustomEvent('lxp:assistant:ws-status',{detail:{status:'open'}}));return ()=>null;},`).join('\n')}
 versions:async()=>{const {default:V}=await import('/src/components/panel-releases/CommunityActivity.tsx');const L=(await import('/src/i18n/es/panelLayout.ts').catch(()=>({default:{}}))).default;const labels=new Proxy(L.releases??L.panelReleases??{},{get:(t,k)=>t[k]??String(k)});const branches=['main','developer','modules'].map((name,i)=>({name,commit:'abcdef1234567890'+i,updateAvailable:i>0,ahead:i*3,behind:0,commits:[],compatible:true}));const status={currentVersion:'2.1.2',installed:{tag:'v2.1.2',commit:'70a773ac'},latest:{tag:'v2.1.3',name:'LUXIPANEL 2.1.3',publishedAt:date},releases:[{tag:'v2.1.3',name:'LUXIPANEL 2.1.3',publishedAt:date},{tag:'v2.1.2',name:'LUXIPANEL 2.1.2',publishedAt:date}],updateAvailable:true,comparisonKnown:true,canInstall:true,branches};setTimeout(()=>window.dispatchEvent(new CustomEvent('luxipanel:releases-open',{detail:{branch:'developer'}})),600);return ()=>h(V,{labels,locale:'es',status,installedVersion:'2.1.2',canInstall:true,busy:false,error:'',onInstall:none});},
 columns:async()=>{const {ColumnSettingsDialog:V}=await import('/src/components/ui/data-table/ColumnSettingsDialog.tsx');const columns=['Nombre','Dominio','Estado','Uso de disco','Fecha de creación'].map((header,i)=>({id:'c'+i,key:'c'+i,header,label:header}));setTimeout(()=>document.querySelector('dialog')?.showModal(),500);return ()=>h(V,{title:'Configurar tabla',columnsAndOrderLabel:'Columnas y orden',resultsPerPageLabel:'Resultados por página',i18n:new Proxy({},{get:(_,k)=>String(k)}),columns,visibility:{},pageSize:10,pageSizeOptions:[10,25,50],showPageSize:true,onToggle:none,onReorder:none,onPageSizeChange:none,onClose:none});},
};
views[new URLSearchParams(location.search).get('v')]().then(V=>createRoot(document.getElementById('host')).render(h(AssistantI18nProvider,{value:messages},h(ChatI18nProvider,{value:chatMessages},h(V)))));
`;
const server = await createServer({
  configFile: false, envDir: false, root: frontend, publicDir: 'public', cacheDir: path.join(frontend, '.cache/drawer-frame-vite'), logLevel: 'silent',
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@tanstack/react-table', 'motion/react', 'motion', 'clsx', 'mermaid', 'tailwind-merge', 'vaul', '@hugeicons/core-free-icons', '@xterm/xterm', '@xterm/addon-fit', '@xterm/addon-web-links'] },
  resolve: { dedupe: ['react', 'react-dom'], alias: [{ find: /^react$/, replacement: require.resolve('react') }, { find: /^react-dom$/, replacement: require.resolve('react-dom') }, { find: '@', replacement: path.join(frontend, 'src') }] },
  plugins: [{ name: 'fixture', resolveId: id => id === '/qa.js' ? '\0qa.js' : null, load: id => id === '\0qa.js' ? entry : null,
    configureServer(s) { s.middlewares.use((req, res, next) => { if (!req.url.startsWith('/?')) return next(); res.setHeader('Content-Type', 'text/html'); res.end(`<!doctype html><html lang="es" class="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="host"></div><script type="module" src="/qa.js"></script></body></html>`); }); } }, tailwind()],
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen(); const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  for (const [size, tall] of sizes.split(',').map(s => s.split('x').map(Number))) for (const name of names === 'all' ? all : names.split(',')) {
    const page = await browser.newPage({ viewport: { width: size, height: tall ?? (size < 600 ? 844 : 1024) } }); page.setDefaultTimeout(3000); const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 160))); await page.route('**/api/**', apiMock);
    if (name.startsWith('notifications')) await page.route('**/api/notifications?*', route => name.endsWith('error') ? route.fulfill({ status: 500, json: { ok: false } }) : route.fulfill({ json: { ok: true, unread: 3, data: name.endsWith('full') ? Array.from({ length: 14 }, (_, i) => ({ id: 'n' + i, title: 'Copia de seguridad terminada', message: 'La copia del sitio de ejemplo se guardó correctamente.', source: 'module', module: 'backups', severity: ['success', 'warning', 'error'][i % 3], read: i > 2, createdAt: new Date().toISOString() })) : [] } }));
    if (name.startsWith('attach')) await page.route('**/api/files/list*', route => route.fulfill({ json: { ok: true, data: serverFiles.slice(0, { attachfew: 3, attachempty: 0 }[name] ?? 60) } }));
    const step = async label => { await page.waitForTimeout(350); const faults = [...await page.evaluate(audit), ...await page.evaluate(covered)]; await page.screenshot({ path: path.join(out, `${name}-${size}-${theme}-${label.replace(/[^\w-]+/g, '_')}.png`) }); console.log(`${name}@${size} ${label}: ${faults.length ? '\n    ' + faults.slice(0, 6).join('\n    ') : 'ok'}`); };
    try {
      await page.goto(`${base}/?v=${name}`, { timeout: 25000 }); await page.waitForSelector('[role="dialog"],dialog[open]', { timeout: 15000 });
      const menu = page.locator('[role="dialog"] .lxp-drawer-nav button'), n = await menu.count(); if (!n) await step('vista');
      // The server file list reaches the footer and its last row can be seen whole.
      if (name.startsWith('attach')) {
        const gap = await page.evaluate(() => { const list = document.querySelector('[data-server-files]'), dialog = list.closest('dialog'), footer = dialog.lastElementChild.getBoundingClientRect(), body = list.closest('section').parentElement; body.scrollTop = body.scrollHeight; list.scrollTop = list.scrollHeight; const box = list.getBoundingClientRect(), row = list.lastElementChild.getBoundingClientRect(); return { free: footer.top - box.bottom, hidden: row.bottom - Math.min(box.bottom, footer.top), bottom: innerHeight - footer.bottom, tall: box.height, scrolls: body.scrollHeight - body.clientHeight }; });
        console.log(`    lista ${Math.round(gap.tall)} px, hueco hasta los botones ${Math.round(gap.free)} px, cuerpo ${gap.scrolls ? 'con' : 'sin'} desplazamiento`);
        if (gap.free < 0 || gap.free > 32) errors.push('la lista no llega a los botones'); if (gap.hidden > 1) errors.push('última fila oculta'); if (Math.abs(gap.bottom) > 1) errors.push('botones fuera del borde inferior');
        await page.screenshot({ path: path.join(out, `${name}-${size}-${theme}-final.png`) });
      }
      // The round upload button must not cover the last row once scrolled.
      const fab = page.locator('.lxp-drawer-fabs');
      if (await fab.count()) {
        const free = await page.evaluate(() => { const fab = document.querySelector('.lxp-drawer-fabs'), list = fab.parentElement.querySelector('.overflow-y-auto'); list.scrollTop = list.scrollHeight; return fab.getBoundingClientRect().top - [...list.querySelectorAll('a,img')].at(-1).getBoundingClientRect().bottom; });
        const opened = page.waitForEvent('filechooser'); await page.locator('[data-upload-local]').click(); if (!(await opened).isMultiple()) errors.push('el selector no admite varios archivos');
        if (free < 0) errors.push(`el botón tapa la última fila (${Math.round(free)} px)`); await page.screenshot({ path: path.join(out, `${name}-${size}-${theme}-final.png`) });
      }
      for (let i = 0; i < n; i++) { const label = await menu.nth(i).getAttribute('title') || await menu.nth(i).textContent(); const toggle = page.locator('.lxp-drawer-nav-toggle'); if (await toggle.count()) { await toggle.click(); await page.waitForTimeout(60); if (!i) await step('menu'); } await menu.nth(i).click(); await step(`${i + 1}-${label.slice(0, 24)}`); }
    } catch (e) { errors.push(e.message.split('\n')[0]); await page.screenshot({ path: path.join(out, `${name}-${size}-${theme}-ERROR.png`) }); }
    if (errors.length) console.log(`${name}@${size} errores:\n    ${[...new Set(errors)].join('\n    ')}`);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
process.exit(0);
