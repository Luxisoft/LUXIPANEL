/** Real clicks through the controls a plain screenshot cannot prove. Each flow returns the faults it finds. */
const askAi = async (page, step, faults, name) => {
  const field = page.locator('.lxp-module-ai-footer-form input:visible').first();
  if (!await field.count()) { faults.push('sin barra de IA en ' + name); return; }
  const place = await field.evaluate(node => { const r = node.getBoundingClientRect(); return { bottom: innerHeight - r.bottom, width: r.width }; });
  if (place.bottom > 40 || place.width < 120) faults.push(`barra de IA mal colocada en ${name}: ${JSON.stringify(place)}`);
  const route = await page.evaluate(() => { window.__asked = []; return location.href; });
  await field.fill('Pregunta de prueba'); await field.press('Enter'); await page.waitForTimeout(120);
  const sent = await page.evaluate(() => window.__asked);
  if (sent.length !== 1) faults.push(`${sent.length} preguntas enviadas en ${name}`);
  else console.log('   IA', name, '→', String((sent[0]?.request ?? sent[0]?.detail ?? sent[0])?.prompt).replace(/\s+/g, ' ').slice(0, 330));
  // The answer is in the chat, so the module steps aside and keeps its place.
  const after = await page.evaluate(() => ({ open: document.querySelector('.lxp-workspace-quick-drawer').dataset.open, path: location.pathname }));
  if (after.open !== 'false' || after.path !== '/panel') faults.push(`el drawer no se cierra al preguntar en ${name}: ${JSON.stringify(after)}`);
  await page.evaluate(url => window.__lxpInternalModules.open(url), route); await page.waitForTimeout(350);
  const back = await page.locator('#workspace-quick-title').textContent();
  if (back !== name && name !== 'Archivos') faults.push(`al volver a ${name} queda «${back}»`);
  if (await field.inputValue()) faults.push('la barra no se vacía en ' + name);
};
const selectRow = async (page, tableId) => {
  const box = page.locator(`[data-module-table="${tableId}"] tbody [role=checkbox]:visible, #${tableId} tbody [role=checkbox]:visible, [data-module-table] tbody [role=checkbox]:visible, [data-module-table] tbody input[type=checkbox]:visible`).first();
  if (await box.count()) await box.click(); else console.log('   sin casilla en', tableId);
};
export const flows = {
  async tab(page, title, { step, faults, module }) {
    const bars = { nginx: { Sitios: 1, Tráfico: 1, Logs: 1 }, firewall: { 'Reglas UFW': 1 }, mail: { Correos: 1, 'Filtros de spam': 1, 'Seguimiento de entrega': 1, 'Filtros globales': 1 } }[module];
    if (!bars) return;
    if (!bars[title]) { if (await page.locator('.lxp-module-ai-footer-form input:visible').count()) faults.push('barra de IA de más en ' + title); return; }
    if (title !== 'Logs') await selectRow(page, title);
    await askAi(page, step, faults, title);
    if (module !== 'nginx' || title !== 'Tráfico') return;
    const rows = () => page.locator('[data-module-table="nginx-upstreams-table"] tbody [role=checkbox], [data-module-table="nginx-upstreams-table"] tbody input[type=checkbox]').count();
    if (await rows() !== 3) faults.push(await rows() + ' filas en Tráfico, se esperaban 3');
    const search = page.locator('[data-uniform-topbar] input:visible, .lxp-workspace-quick-sheet input[placeholder^="Buscar dominio"]:visible').first();
    for (const [text, count] of [['10.0.0.2', 1], ['ejemplo', 2], ['sites-available', 0], ['', 3]]) { await search.fill(text); await page.waitForTimeout(600); if (await rows() !== count) faults.push(`buscar «${text}» deja ${await rows()} filas, se esperaban ${count}`); }
    await page.locator('[data-module-table] thead button[aria-haspopup]:visible').first().click();
    await step('trafico-menu');
    const add = page.getByText('Nuevo reverse proxy', { exact: true }).locator('visible=true').first();
    console.log('   botón', await add.evaluate(node => { const b = node.closest('button') ?? node, r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return `${b.id} en ${b.closest('[popover]')?.className ?? 'sin popover'} · ${b.contains(hit) ? 'libre' : 'tapado por ' + hit?.className}`; }));
    await add.click(); await page.waitForTimeout(350);
    if (!await page.locator('#dialog-proxy').evaluate(node => node.open)) { faults.push('«Nuevo reverse proxy» no abre'); return; }
    await page.locator('#proxy-add-upstream').click(); await step('proxy-abierto');
    await page.locator('#proxy-cancel').click(); await page.waitForTimeout(250);
  },
  async files(page, { step, faults }) { await askAi(page, step, faults, 'Archivos'); },
  async backups(page, { step, faults }) {
    await page.evaluate(() => document.getElementById('btn-backup-now').click()); await page.waitForTimeout(350);
    if (!await page.locator('#dialog-backup').evaluate(node => node.open)) { faults.push('no abre la copia'); return; }
    await page.locator('input[name=bk-db-mode][value=pick]').check({ force: true }); await page.waitForTimeout(250);
    if (await page.locator('dialog[open]').count() !== 1) faults.push('elegir bases abre otro drawer');
    await page.locator('#bk-db-list input').first().check({ force: true }); await page.locator('#bk-db-list').scrollIntoViewIfNeeded(); await step('bases');
    await page.locator('#bk-add-folder').click(); await page.waitForTimeout(400);
    await page.locator('#path-browser-list input').first().check({ force: true });
    const box = await page.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(), d = r('dialog-path-browser'); return { list: r('path-browser-list').height, dialog: d.height, below: d.bottom - r('path-browser-select').bottom }; });
    if (box.list < box.dialog * .45 || box.below > 60) faults.push('drawer de carpetas mal repartido ' + JSON.stringify(box));
    await step('carpetas'); await page.locator('#path-browser-select').click(); await page.waitForTimeout(250);
    if (!/\/etc|\/\w/.test(await page.locator('#bk-folders').textContent())) faults.push('la carpeta no se añade');
    await page.locator('#bk-folders').scrollIntoViewIfNeeded(); await step('con-carpeta');
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  },
};
