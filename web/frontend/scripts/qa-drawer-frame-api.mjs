/** Neutral answers so every module paints its normal state without a backend. */
// Filters, order and pages are the server's own, not an imitation.
import { sliceTableWindow } from '../../backend/src/shared/middleware/table-window.ts';
const MiB = 1048576, GiB = 1024 * MiB, now = Date.now(), date = new Date(now - 36e5).toISOString();
const rows = (n, make) => Array.from({ length: n }, (_, i) => make(i + 1));
const limits = { uploadMaxBytes: 512 * MiB, snapshotsEnabled: true, snapshotMaxBytes: 8 * MiB, snapshotMaxPerPath: 10, snapshotMaxTotal: 500, sharingEnabled: true, shareMaxExpiryMin: 1440, sharePasswordRequired: false };
const snapshot = { ts: now, hostname: 'servidor-de-pruebas', cpu: { usagePercent: 32, loadAvg1m: 1.2, cores: 4 }, memory: { usagePercent: 61, usedBytes: 5 * GiB, freeBytes: 3 * GiB, totalBytes: 8 * GiB }, disk: { usagePercent: 73, usedBytes: 117 * GiB, availableBytes: 43 * GiB, totalBytes: 160 * GiB }, network: { rxBytesPerSec: 24000, txBytesPerSec: 12000 }, topProcesses: { cpu: [], mem: [] } };
const watchdog = { enabled: true, cpuPercent: 95, memPercent: 92, sustainedSeconds: 300, intervalSeconds: 15, bootGraceMinutes: 10, cooldownMinutes: 60 };
const answers = [
  [/ui\/releases\/contributors$/, { items: rows(3, i => ({ login: 'persona-' + i, url: '#', avatarUrl: '', contributions: 5 + i })), unavailable: false }],
  [/ui\/releases\/branches\/[^/]+$/, { name: 'developer', commit: 'abcdef12345678901', updateAvailable: true, ahead: 3, installable: true, notes: rows(3, i => ({ id: 'n' + i, title: 'Mejora de los paneles laterales ' + i, changes: ['El menú queda a la izquierda', 'Las listas cargan más rápido'], date })), commits: rows(3, i => ({ sha: 'abcdef' + i, message: 'Cambio de ejemplo', author: 'admin', date, url: '#' })) }],
  [/ui\/community$/, { items: [], unread: 0 }],
  [/dev-log|module-dev\/(logs|incidents)|incidents$/, { items: [], sources: [], modules: [], total: 0, page: 1, pages: 1, pageSize: 25 }],
  [/files\/config$/, { ...limits, ceilings: limits }],
  [/files\/config\/effective$/, limits],
  [/monitor\/(snapshot|system)$/, snapshot],
  [/monitor\/history$/, { points: Array.from({ length: 30 }, (_, i) => ({ ...snapshot, ts: now - (30 - i) * 12e4, cpu: { ...snapshot.cpu, usagePercent: 20 + i } })), samples: [], range: '1h' }],
  [/monitor\/watchdog$/, { installed: true, active: true, config: watchdog, status: { installed: true, active: true }, ...watchdog }],
  [/monitor\/assistant-admission$/, { config: { memPercent: 85 } }],
  [/mail\/server-settings$/, { selectedTargetId: '' }],
  [/codebase-graph\/projects$/, { availability: { available: true }, projects: [{ id: 'p1', title: 'Tienda en línea', path: '/var/www/tienda', status: 'ready' }] }],
  [/databases\/engines$/, [{ type: 'postgresql', label: 'PostgreSQL', installed: true, running: true, version: '17.2' }, { type: 'mysql', label: 'MariaDB', installed: false, running: false, version: null }]],
  [/databases\/list$/, [{ name: 'tienda', type: 'postgresql', tables: 24, sizeBytes: 42 * MiB }, { name: 'reservas_del_restaurante', type: 'postgresql', tables: 8, sizeBytes: 3 * MiB }]],
  [/obsidian\/vaults$/, [{ id: 'v1', name: 'Notas del proyecto', path: '/home/usuario/notas-del-proyecto', exists: true, noteCount: 12, createdAt: date, updatedAt: date, canWrite: true }]],
  [/obsidian\/vaults\/[^/]+\/tree$/, { folders: ['Reuniones'], notes: ['Inicio.md', 'Reuniones/Año nuevo & plan.md'].map(path => ({ path, name: path.split('/').pop(), sizeBytes: 900, modifiedAt: date, canWrite: true })) }],
  [/obsidian\/vaults\/[^/]+\/note$/, { content: '# Plan de la semana\n\n- Revisar **copias**\n- Llamar a soporte\n\nVer [[Inicio]].', canWrite: true }],
  [/obsidian\/preferences$/, { editorMode: 'edit', fontSize: 14, lastVaultId: null }],
  [/server-alerts\/channels$/, { publicKey: '', devices: { web: 2, mobile: 1 } }],
  [/server-alerts\/me\/preferences$/, { enabled: true, manual: true, scheduled: true, metrics: true, web: true, mobile: true, channels: { web: true, mobile: true }, kinds: {} }],
  [/server-alerts\/history$/, { items: [{ id: 'h1', title: 'Copia de seguridad terminada', createdAt: date, panel: 'sent', web: 'sent', mobile: 'skipped' }], total: 1, page: 1 }],
  [/firewall\/status$/, { ufw: { installed: true, active: true, logging: 'on (low)', rules: [] }, fail2ban: {} }],
  [/firewall\/fail2ban$/, { installed: process.env.QA_FAIL2BAN !== 'missing', running: !process.env.QA_FAIL2BAN, error: process.env.QA_FAIL2BAN === 'error' ? 'sudo: a password is required' : null, jails: process.env.QA_FAIL2BAN ? [] : [{ name: 'sshd', currentlyBanned: 23, totalBanned: 140, totalFailed: 912, bannedIPs: [...Array.from({ length: 22 }, (_, i) => '203.0.113.' + (10 + i)), '2001:db8:85a3::8a2e:370:7334'] }, { name: 'nginx-http-auth', currentlyBanned: 0, totalBanned: 3, totalFailed: 18, bannedIPs: [] }] }],
  [/security-audit\/scanners$/, { lynis: true, rkhunter: false, chkrootkit: false }],
  [/ui\/releases$/, { currentVersion: '2.1.2', installed: { tag: 'v2.1.2', commit: '70a773ac0000' }, latest: { tag: 'v2.1.2', name: 'LUXIPANEL 2.1.2' }, releases: rows(3, i => ({ tag: 'v2.1.' + (2 - i), name: 'LUXIPANEL 2.1.' + (2 - i) + ' con mejoras en los paneles laterales' })) }],
  [/modules\/installed$/, [{ id: 'mail', name: 'Correo', installed: true, enabled: true }, { id: 'backups', name: 'Copias de seguridad', installed: true, enabled: true }]],
  [/admin\/cache-modules$/, ['users/system', 'users/roles', 'mail/accounts', 'mail/autoresponders', 'databases/inventory', 'nginx/sites'].map((key, i) => ({ module: key.split('/')[0], collection: key.split('/')[1], source: i % 2 ? 'system-collector' : 'sidecar-mirror', collector: i % 2 ? 'users-roles' : undefined, defaultIntervalSeconds: 300, enabled: i !== 3, intervalSeconds: 300 + i * 60, lastCollectedAt: i === 3 ? null : now / 1000 - 120 * (i + 1), engineStat: i === 3 ? null : { bytes: 14000 * (i + 1), wallMs: 120 + i }, panelMetrics: { hitRatio: .92, avgDurationMs: 4, counts: {}, lastOutcome: null, observed: i === 3 ? 0 : 50 } }))],
  [/webhooks\/events$/, ['deploy.finished', 'alert.firing', 'backup.completed']],
  [/nginx\/(status|overview|summary)$/, { running: true, active: true, version: '1.26.3', configOk: true, sites: { active: 4, total: 5 }, activeSites: 4, totalSites: 5, httpsSites: 3 }],
  [/totp\/status$/, { enabled: false }], [/recovery\/status$/, { configured: false, enabled: false }],
];
const tables = [
  [/nginx\/upstreams$/, process.env.QA_EMPTY ? [] : [['app.ejemplo.com', 'direct', ['127.0.0.1:3000'], null, true, 'app.ejemplo.com'], ['tienda_pool', 'pool', ['10.0.0.1:80', '10.0.0.2:80'], 'least_conn', false, 'tienda.conf'], ['api.ejemplo.com', 'direct', ['unix:/run/api.sock'], null, true, 'api.ejemplo.com']].map(([name, kind, servers, balance, ssl, site]) => ({ name, kind, servers, balance, ssl, site, file: '/etc/nginx/sites-available/' + site }))],
  [/nginx\/sites$/, rows(4, i => ({ name: `sitio${i}.ejemplo.com`, domains: [`sitio${i}.ejemplo.com`], kind: i % 2 ? 'proxy' : 'static', root: '/var/www/sitio' + i, proxyPass: 'http://127.0.0.1:300' + i, ssl: i !== 3, enabled: i !== 4 }))],
  [/backups\/databases$/, [{ type: 'postgresql', label: 'PostgreSQL', installed: true, running: true, databases: ['audeo', 'luxisoft', 'reservas_del_restaurante_con_nombre_largo'], error: false }, { type: 'mysql', label: 'MariaDB', installed: true, running: true, databases: ['tienda'], error: false }]],
  [/files\/list$/, ['bin', 'boot', 'etc', 'home', 'opt', 'root', 'srv', 'usr', 'var', 'carpeta-con-un-nombre-bastante-largo-para-probar'].map(name => ({ name, path: '/' + name, isDir: true, type: 'dir', size: 0, modified: date }))],
  [/firewall\/rules$/, process.env.QA_EMPTY ? [] : [['22/tcp', 'LIMIT IN', 'Anywhere', 'SSH'], ['Anywhere', 'DENY IN', '203.0.113.4', null], ['80,443/tcp', 'ALLOW IN', '2400:cb00::/32', 'cloudflare'], ['Nginx Full', 'ALLOW IN', 'Anywhere', null], ['25/tcp (v6)', 'REJECT IN', 'Anywhere (v6)', 'Correo entrante bloqueado por IPv6'], ['53/udp', 'ALLOW OUT', 'Anywhere', null], ...rows(18, i => [8000 + i + '/tcp', 'ALLOW IN', '198.51.100.' + i, 'Servicio ' + i])].map(([to, action, from, comment], i) => ({ number: i + 1, to, action, from, comment }))],
  [/\/users$/, rows(6, i => ({ id: 'u' + i, username: 'usuario_' + i, displayName: 'Persona de ejemplo ' + i, uid: 1000 + i, home: '/home/usuario_' + i, shell: '/bin/bash', groups: ['www-data'], locked: i === 3, status: 'active' }))],
  [/\/accounts$/, rows(5, i => ({ id: 'a' + i, address: `contacto${i}@ejemplo.com`, domain: 'ejemplo.com', enabled: true, active: true, quotaMb: 1024, usedMb: 120 * i, createdAt: date }))],
  [/\/(jobs|cron)$/, rows(5, i => ({ id: 'j' + i, schedule: '*/15 * * * *', command: '/usr/local/bin/tarea-de-ejemplo --numero ' + i, user: 'root', enabled: true, comment: 'Tarea ' + i }))],
  [/\/backups$/, rows(3, i => ({ id: 'b' + i, status: 'completed', startedAt: date, completedAt: date, provider: 'local', sizeBytes: i * GiB, type: 'full' }))],
  [/\/webhooks$/, rows(3, i => ({ id: 'w' + i, url: 'https://ejemplo.com/avisos/' + i, events: ['deploy.finished'], enabled: true, createdAt: date }))],
];
// The assistant reads bare envelopes; one with every collection suits all of them.
const agent = i => ({ id: 'a' + i, agentId: 'a' + i, name: 'Agente de ejemplo ' + i, role: 'worker', roleId: null, teamId: 't1', provider: 'claude', model: 'claude-opus', description: 'Revisa los cambios y prepara el informe semanal del proyecto', color: '#3b82f6', createdAt: date, updatedAt: date, enabled: true, allowedTools: null, skills: [], tags: [], version: '1.0.0', author: 'ejemplo', systemPrompt: 'Ayuda con el proyecto.' });
const assistant = { ok: true, agents: rows(5, agent), roles: [], teams: [{ id: 't1', name: 'Equipo de la tienda', leaderAgentId: 'a1', agentIds: ['a1', 'a2'], createdAt: date, updatedAt: date }], templates: [], projects: [{ id: 'p1', title: 'Tienda en línea', path: '/var/www/tienda', provider: 'claude', createdAt: date, updatedAt: date }], modules: rows(6, i => ({ moduleId: 'modulo' + i, dataPanels: [], suggestedPrompts: [], key: 'modulo' + i, id: 'modulo' + i, name: 'Módulo ' + i, title: 'Módulo ' + i, description: 'Permite consultar y cambiar los datos de este módulo', enabled: i % 2 === 0, tools: [{ name: 'modulo.leer', description: 'Leer datos', enabled: true, sensitive: false }] })), entries: rows(10, i => ({ id: i, ts: date, provider: 'claude', tool: 'files.read_file', success: i !== 3, durationMs: 120 * i, username: 'admin', ...(i === 3 ? { error: 'La carpeta no existe o no tienes permiso para abrirla' } : {}) })), total: 24, providers: ['claude', 'codex'], specs: [], profiles: [], capabilities: { canPublish: true }, assignments: [], effective: null, skills: [], conversations: [], items: [], files: [], images: [], users: ['admin'], tokens: [], models: [], byProvider: [], daily: [], days: [], usage: [], savings: { rawInput: 0, sentInput: 0, savedTokens: 0, calls: 0 }, quota: null, totalUsd: 0, chatFinished: true, structure: { nodes: [], files: [] }, nodes: [], servers: [], tasks: [], ping: {}, summary: { session: { tokens: 0, calls: 0, costUsd: 0 }, weekly: { tokens: 0, calls: 0, costUsd: 0 }, sessionHours: 5, budgets: { session: 0, weekly: 0 }, estimated: true }, children: [], commands: [], snippets: [], categories: [] };
const aiProvider = i => ({ mode: 'cli', active: i < 2, api: { hasApiKey: i < 2, apiKeyHint: '••••1234', model: 'modelo-de-ejemplo' }, cli: { installed: i < 2, loggedIn: i < 2 } });
const aiConfig = { enabled: true, activeProvider: 'claude', defaultChatProvider: 'claude', defaultChatModel: '', providers: Object.fromEntries(['claude', 'codex', 'gemini', 'deepseek', 'grok', 'minimax'].map((id, i) => [id, aiProvider(i)])) };
export async function apiMock(route) {
  const url = new URL(route.request().url()), path = url.pathname.replace(/^\/panel(?=\/api\/)/, '');
  const json = body => route.fulfill({ json: body });
  if (/(?<!up)stream|\/ws\b/.test(path)) return route.fulfill({ status: 204, body: '' });
  if (path === '/api/session') return json({ ok: true, user: { kind: 'admin', username: 'admin', permissions: { sidebar: ['*'], actions: ['*'], views: ['*'] } } });
  if (path.includes('/system-deps')) return json({ ok: true, data: { module: 'qa', dependencies: [], allRequiredInstalled: true, anyInstalled: true } });
  if (path.startsWith('/api/ai/stats/')) return route.fulfill({ status: 503, json: { ok: false, error: 'Sin datos' } });
  if (path === '/api/ai/config') return json({ ok: true, config: aiConfig });
  if (path.startsWith('/api/ai/')) return json(assistant);
  if (path === '/api/settings/connector-status') return json({ ok: true, data: { enabledModules: ['cloudflare', 'expo', 'repository-store', 'backups', 'assistant', 'chat', 'hosting'], statuses: { '/api/backups/provider-creds': [] } } });
  if (path.startsWith('/api/chat/') && !process.env.QA_EMPTY_CHAT) {
    const users = [['ana', 'Ana López', true], ['luis', 'Luis Pérez', false], ['marta', 'Marta Ruiz', true], ['pablo', 'Pablo Gómez', false]].map(([username, displayName, online]) => ({ username, displayName, online, status: null }));
    const conv = (id, kind, displayTitle, extra) => ({ id, kind, displayTitle, title: displayTitle, members: ['admin', 'ana'], lastMessageAt: date, lastMessagePreview: 'Queda listo para revisar mañana a primera hora', lastMessageFrom: 'ana', unread: false, memberNames: { ana: 'Ana López' }, ...extra });
    if (path === '/api/chat/conversations') return json({ ok: true, data: [conv('d1', 'dm', 'Ana López', { otherUser: 'ana', online: true, unread: true }), conv('d2', 'dm', 'Luis Pérez', { otherUser: 'luis' }), conv('g1', 'group', 'Equipo de soporte', { unread: true }), conv('g2', 'linux-group', 'www-data', {})] });
    if (path === '/api/chat/directory') return json({ ok: true, data: { users, groups: [{ name: 'www-data', members: users }, { name: 'soporte', members: users.slice(0, 2) }] } });
    if (/\/messages$/.test(path)) return json({ ok: true, data: rows(6, i => ({ id: 'm' + i, convId: 'd1', from: i % 2 ? 'admin' : 'ana', fromDisplayName: i % 2 ? 'Admin' : 'Ana López', body: 'Mensaje de ejemplo ' + i, attachments: [], createdAt: date })) });
  }
  if (path.endsWith('/module-dev/logs')) return json({ items: [{ id: 'a'.repeat(24), severity: 'error', state: 'new', source: 'backend', module: 'ejemplo', message: 'La conexión con el servicio se cerró antes de recibir la respuesta completa', firstSeen: date, lastSeen: date, count: 3 }], total: 1, page: 1, modules: ['ejemplo'], sources: ['backend'], summary: { error: 1, warn: 0, fatal: 0 } });
  const known = answers.find(([match]) => match.test(path)) ?? tables.find(([match]) => match.test(path));
  // An empty list also answers like an empty object, so it suits both kinds of reader.
  const data = known?.[1] ?? [];
  const body = { ok: true, data, items: [], entries: [], total: Array.isArray(data) ? data.length : 0, providers: [] };
  const asked = url.searchParams.get('tableWindow');
  return json(asked ? sliceTableWindow(body, JSON.parse(asked)) : body);
}
