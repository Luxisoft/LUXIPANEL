/** Layout faults in whatever drawer is on top. */
export function audit() {
  const dialogs = [...document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]:not(.lxp-workspace-quick-sheet)')];
  const root = dialogs.at(-1) ?? document.querySelector('.lxp-workspace-quick-sheet');
  const box = root.getBoundingClientRect(), faults = [];
  const name = n => (n.id ? '#' + n.id : n.tagName.toLowerCase() + '.' + String(n.className?.baseVal ?? n.className).split(' ').slice(0, 3).join('.')) + ' «' + (n.textContent || n.value || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '»';
  const shown = n => { if (!n.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const scrolls = n => { for (let e = n; e && e !== root.parentElement; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if ((o === 'auto' || o === 'scroll') && e.scrollWidth > e.clientWidth + 1 && (!/auto|scroll/.test(getComputedStyle(e).overflowY) || e.clientHeight < 90 || e.matches('[data-table-scroll],pre,.overflow-auto') || e.querySelector(':scope > table'))) return true; } return false; };
  const nodes = [...root.querySelectorAll('*')].filter(n => !n.closest('svg,canvas,.monaco-editor,.xterm') && (dialogs.length || !n.closest('dialog')) && shown(n));
  for (const n of nodes) {
    const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    if ((r.right > box.right + 1 || r.left < box.left - 1) && !scrolls(n) && s.position !== 'fixed') faults.push('fuera ' + Math.round(Math.max(r.right - box.right, box.left - r.left)) + 'px ' + name(n));
    const own = [...n.childNodes].filter(c => c.nodeType === 3 && c.textContent.trim());
    if (own.length && !n.matches('option,script,style')) {
      const range = document.createRange(); range.selectNodeContents(n);
      const lines = new Set([...range.getClientRects()].map(q => Math.round(q.top))).size;
      if (lines >= 4 && r.width < 110) faults.push('aplastado ' + Math.round(r.width) + 'px/' + lines + ' líneas ' + name(n));
      if (n.matches('button,a,label') && n.scrollWidth > n.clientWidth + 2 && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis') faults.push('cortado ' + name(n));
    }
  }
  const controls = nodes.filter(n => n.matches('button,a[href],input:not([type=hidden]),select,textarea') && !n.closest('[data-uniform-topbar] [data-topbar-content]'));
  for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
    const a = controls[i], b = controls[j]; if (a.contains(b) || b.contains(a)) continue;
    if ([a, b].some(n => ['absolute', 'fixed', 'sticky'].includes(getComputedStyle(n).position) || n.closest('.absolute,.sticky,thead'))) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) faults.push('encimado ' + name(a) + ' / ' + name(b));
  }
  if (innerWidth <= 1024) for (const n of nodes) {
    const boxed = e => { const s = getComputedStyle(e); return parseFloat(s.borderLeftWidth) > 0 && parseFloat(s.borderRightWidth) > 0 && parseFloat(s.paddingLeft) >= 8 && e.matches('div,section,article,form,li,fieldset') && !e.closest('table'); };
    if (!boxed(n)) continue; const parent = n.parentElement.closest('*'); for (let e = parent; e && e !== root; e = e.parentElement) if (boxed(e)) { faults.push('caja en caja ' + name(n)); break; }
  }
  const bar = root.querySelector(':scope > .lxp-workspace-quick-header');
  if (bar && [...bar.querySelectorAll('button,select,input,a')].length !== 1) faults.push('la barra superior tiene más controles que cerrar');
  return [...new Set(faults)];
}
