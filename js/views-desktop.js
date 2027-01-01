// ===== Vistas de Escritorio (Editorial Ledger) y componentes compartidos =====
"use strict";

const btn = (txt, attrs, clsName = '') => '<button type="button" class="btn ' + clsName + '" ' + attrs + '>' + txt + '</button>';
const bAct = (txt, act, clsName = '', id = '') => btn(txt, 'data-act="' + act + '"' + (id ? ' data-id="' + esc(id) + '"' : ''), clsName);
const tag = (txt, c = '') => '<span class="tag' + (c ? ' ' + c : '') + '">' + txt + '</span>';
const callout = (txt, c = '') => '<div class="callout' + (c ? ' ' + c : '') + '">' + txt + '</div>';
const panel = (title, body, clsName = '', right = '') => '<section class="panel' + (clsName ? ' ' + clsName : '') + '">' + (title ? '<div class="module-title"><b>' + title + '</b>' + right + '</div>' : '') + body + '</section>';
const segBtns = (attr, items, cur, clsName = '') => '<div class="seg' + (clsName ? ' ' + clsName : '') + '">' + items.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; return '<button type="button" ' + attr + '="' + esc(v) + '" aria-pressed="' + (cur === v) + '">' + n + '</button>'; }).join('') + '</div>';
const goMovs = f => 'data-go="movimientos" data-gof=\'' + esc(JSON.stringify(f)) + '\'';
const statCard = (l, v, c = '') => '<div class="stat"><small>' + l + '</small><b' + (c ? ' class="' + c + '"' : '') + '>' + v + '</b></div>';
const kpiCard = (l, v, sub, c = '') => '<div class="kpi-card"><small>' + l + '</small><b' + (c ? ' class="' + c + '"' : '') + '>' + v + '</b><span>' + sub + '</span></div>';
const upcomingLineHTML = x => '<div class="upcoming-line">' + catAvatar(catById(x.cat), 'sm') + '<span><b>' + esc(fmtMerchant(x.name)) + '</b><small>' + fmtDate(x.next, { day: 'numeric', month: 'short' }) + ' · ' + esc(fmtFreq(x.every)) + '</small></span><strong>' + money(-x.amount, { d: 0 }) + '</strong></div>';
const newsListHTML = list => list.slice(0, 6).map(n => '<a class="account-line" href="' + safeHref(n.url) + '" target="_blank" rel="noopener noreferrer"><span class="account-mark">' + ico('news') + '</span><span><b>' + esc(n.title) + '</b><small>' + esc(n.publisher || 'Fuente externa') + '</small></span>' + ico('ext') + '</a>').join('');
const exposureBoxHTML = (dn, total) => '<div class="donutwrap">' + donut(dn, { id: 'inv', label: 'expuesto', total }) + '<div>' + dn.map(([, v, col, n]) => '<div class="exposure-row"><i style="background:' + col + '"></i><span>' + esc(n) + '</span><b>' + nf(total ? v / total * 100 : 0, 1) + '\u00A0%</b></div>').join('') + '</div></div>';
const fField = (lbl, inner, clsName = '') => '<label class="f' + (clsName ? ' ' + clsName : '') + '">' + lbl + inner + '</label>';
const fIn = (id, lbl, val = '', type = 'text', extra = '', clsName = '') => fField(lbl, '<input type="' + type + '" id="' + id + '" value="' + esc(val ?? '') + '"' + (extra ? ' ' + extra : '') + '>', clsName);
const fSel = (id, lbl, opts, cur, clsName = '') => fField(lbl, '<select id="' + id + '">' + opts.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>', clsName);
const tblHTML = (ths, rows) => '<div class="scroll"><table class="tbl"><thead><tr>' + ths.map(([t, c]) => '<th' + (c ? ' class="' + c + '"' : '') + '>' + t + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
function head(title, sub, actions = '') {
  // En móvil la barra superior ya muestra el nombre de la pantalla: si coincide, el h1 se oculta para no repetirlo.
  const plain = String(title).replace(/<[^>]+>/g, '').trim(), lbl = typeof VIEWS !== 'undefined' ? ((VIEWS.find(x => x[0] === view) || [])[1] || '') : '';
  const same = !!lbl && (lbl === plain || lbl.startsWith(plain + ' ') || plain.startsWith(lbl + ' y '));
  return '<div class="head' + (same ? ' same-title' : '') + '"><div><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (actions ? '<div class="actions">' + actions + '</div>' : '') + '</div>';
}
function compactEmpty(title, text, action = '') {
  return '<div class="empty-compact"><b>' + title + '</b><span>' + text + '</span>' + action + '</div>';
}
// ===== Avatares, reparto del dinero y avisos agrupados (diseño «Claridad») =====
const CAT_ICON = { nomina: 'briefcase', ingresos: 'arrowdown', bizum_in: 'arrowdown', super: 'cart', restaurantes: 'fork', transporte: 'train', movilidad: 'scooter', combustible: 'fuel', compras: 'bag', salud: 'pill', deporte: 'dumbbell', cuidado: 'scissors', ocio: 'ticket', suscripciones: 'repeat', hogar: 'home', bizum_out: 'arrowup', efectivo: 'cash', comisiones: 'receipt', otros: 'tag', inversion: 'trend', interno: 'swap' };
function catAvatar(c, size = '') {
  return '<span class="av' + (size ? ' av-' + size : '') + '" style="--av:var(' + c.color + ')" aria-hidden="true">' + ico(CAT_ICON[c.id] || 'tag') + '</span>';
}
const ACC_HUES = [[/santander/, '#ec0000'], [/revolut/, '#0666eb'], [/kucoin/, '#23af91'], [/kraken/, '#7132f5'], [/binance/, '#d9a406'], [/okx/, '#6b7280'], [/bybit/, '#f7a600'], [/bbva/, '#1464a5'], [/caixa/, '#0081b8'], [/\bing\b/, '#ff6200'], [/n26/, '#36a18b'], [/sabadell/, '#0099cc'], [/trade republic/, '#6b7280'], [/myinvestor/, '#00a19a']];
const ACC_KIND_HUE = { bank: '#3b82f6', exchange: '#10b981', broker: '#8b5cf6', wallet: '#f59e0b', cash: '#14b8a6' };
function accHue(a) {
  const s = String((a && (a.inst || a.name || a.api)) || '').toLowerCase();
  for (let i = 0; i < ACC_HUES.length; i++) if (ACC_HUES[i][0].test(s)) return ACC_HUES[i][1];
  return ACC_KIND_HUE[a?.kind] || '#6b7280';
}
function accAvatar(a, size = '') {
  const w = String(a?.name || '?').replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const txt = ((w[0] || '?')[0] + (w[1] && w.length > 1 ? w[1][0] : '')).toUpperCase();
  return '<span class="av av-txt' + (size ? ' av-' + size : '') + '" style="--av:' + accHue(a) + '" aria-hidden="true">' + esc(txt) + '</span>';
}
function assetAvatar(sym, debt = false, size = '') {
  const t = String(sym || '?').replace(/^\^/, '').replace(/=.*/, '').slice(0, 4);
  return '<span class="av av-txt' + (t.length > 3 ? ' av-t4' : '') + (size ? ' av-' + size : '') + '" style="--av:' + (debt ? 'var(--down)' : assetColor(sym)) + '" aria-hidden="true">' + esc(t) + '</span>';
}
function riskTone(dist) { return dist == null ? '' : dist >= 30 ? 'up' : dist >= 15 ? 'warn-c' : 'down'; }
function moneySplitHTML(nw, inv, ds) {
  const cash = sum(nw.rows.filter(r => r.bank).map(r => r.eur)), invest = nw.total - cash;
  const nBank = state.accounts.filter(a => a.kind === 'bank' || a.kind === 'cash').length, nInv = state.accounts.length - nBank;
  const showInv = nInv > 0 || Math.abs(invest) >= 1;
  const ref = Math.max(1, Math.abs(cash) + (showInv ? Math.abs(invest) : 0)), cashW = showInv ? (Math.abs(cash) / ref * 100) : 100;
  const share = v => nf(nw.total ? v / nw.total * 100 : 0, 0) + '\u00A0%';
  const hasMargin = ds.count && derivRows().some(d => d.isSpotMargin);
  const levLbl = hasMargin ? (ds.count === 1 ? 'Con préstamo' : ds.count + ' con préstamo') : (ds.count === 1 ? '1 derivado' : ds.count + ' derivados');
  const debtEur = Math.abs(sum(nw.rows.filter(r => !r.bank && r.eur < -1).map(r => r.eur)));
  const lev = ds.count
    ? '<button type="button" class="risk-chip ' + riskTone(ds.minLiqDist) + '" data-go="inversiones" data-inv-deriv="1">' + ico('shield') + levLbl + (ds.minLiqDist != null ? ' · aguanta −' + nf(ds.minLiqDist, 0) + '\u00A0%' : '') + '</button>'
    : (debtEur >= 1 ? '<button type="button" class="risk-chip warn-c" data-go="inversiones" data-inv-deriv="1">' + ico('shield') + 'Con préstamo · ' + money(debtEur, { d: 0 }) + '</button>' : '');
  const row = (go, col, name, sub, v, extra = '') => '<button type="button" class="split-row" data-go="' + go + '"><i style="background:' + col + '"></i><span class="split-main"><b>' + name + '</b><small>' + sub + '</small></span><strong>' + money(v, { d: 0 }) + '</strong></button>' + extra;
  return '<section class="panel split-card"><div class="section-title"><h2>Dónde está tu dinero</h2></div>'
    + '<div class="split-bar" aria-hidden="true"><i style="width:' + cashW.toFixed(1) + '%;background:var(--brand)"></i>' + (showInv ? '<i style="width:' + (100 - cashW).toFixed(1) + '%;background:var(--inv)"></i>' : '') + '</div>'
    + row('cuentas', 'var(--brand)', 'Bancos', share(cash) + ' · ' + nBank + (nBank === 1 ? ' cuenta' : ' cuentas'), cash)
    + (showInv ? row('inversiones', 'var(--inv)', 'Inversión', share(invest) + (Math.abs(inv.day) >= 0.5 ? ' · <span class="' + cls(inv.day) + '">' + money(inv.day, { sign: true, d: 0 }) + ' hoy</span>' : ''), invest, lev ? '<div class="split-extra">' + lev + '</div>' : '') : '')
    + '</section>';
}
function alertGroups(list) {
  const g = new Map();
  for (const a of list) {
    const raw = String(a.title || a.txt || '').replace(/^Conexión:\s*/, ''), m = raw.match(/^([^:.]{2,40}):\s*(.+)$/);
    const who = m ? m[1].trim() : '', body = m ? m[2] : raw;
    let shortTitle = body, detail = a.desc || '';
    if (!detail) {
      const cut = body.search(/[.)]\s/);
      if (cut > 0) { shortTitle = body.slice(0, cut + 1); detail = body.slice(cut + 2); }
    }
    const k = (a.lvl || 'info') + '|' + shortTitle + '|' + detail;
    if (!g.has(k)) g.set(k, { lvl: a.lvl || 'info', who: [], shortTitle, detail, ids: [], actionLabel: a.actionLabel || '', actionAttr: a.actionAttr || '', secondaryLabel: a.secondaryLabel || '', secondaryAttr: a.secondaryAttr || '' });
    const x = g.get(k); if (who && !x.who.includes(who)) x.who.push(who); x.ids.push(a.id);
  }
  return [...g.values()].map(x => ({
    ...x,
    title: (x.who.length ? x.who.join(' y ') + ': ' : '') + x.shortTitle.replace(/\.$/, '')
  }));
}
function alertsHTML(list, max = 3) {
  const gs = alertGroups(list).slice(0, max); if (!gs.length) return '';
  return '<section class="panel alerts-card"><div class="section-title"><h2>Avisos</h2><span class="faint">' + gs.length + '</span></div>'
    + gs.map(x => {
      const actions = (x.actionLabel && x.actionAttr ? '<button type="button" class="chip" ' + x.actionAttr + '>' + esc(x.actionLabel) + '</button>' : '')
        + (x.secondaryLabel && x.secondaryAttr ? '<button type="button" class="chip" ' + x.secondaryAttr + '>' + esc(x.secondaryLabel) + '</button>' : '');
      return '<div class="alert-row alert-item lvl-' + esc(x.lvl) + '"><span class="al-ico">' + ico(x.lvl === 'err' ? 'alert' : x.lvl === 'ok' ? 'check' : 'bell') + '</span>'
        + '<div class="al-main-wrap"><details class="al-main"><summary>' + esc(x.title) + '</summary>' + (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + '</details>'
        + (actions ? '<div class="alert-actions">' + actions + '</div>' : '') + '</div>'
        + '<button type="button" class="al-x" data-dismiss="' + esc(x.ids.join('||')) + '" aria-label="Descartar aviso">' + ico('x') + '</button></div>';
    }).join('')
    + '</section>';
}
function changeCell(days, label) {
  const c = changeWindow(days);
  if (!c) return '';
  return '<div class="change-cell"><small>' + label + '</small><b class="' + cls(c.value) + '">' + money(c.value, { sign: true, d: 0 }) + '</b><span class="' + cls(c.pct) + '">' + pct(c.pct) + '</span></div>';
}
function changeGridHTML(tag = 'div', attrs = '') {
  const c1 = changeWindow(1), c7 = changeWindow(7), c30 = changeWindow(30), c180 = changeWindow(180);
  const noShort = (!c1 || Math.abs(c1.value) < 0.05) && (!c7 || Math.abs(c7.value) < 0.05);
  const flatCell = lbl => '<div class="change-cell"><small>' + lbl + '</small><b>Sin variación</b><span>sin cambios netos</span></div>';
  const wrap = cells => { const f = cells.filter(Boolean); return f.length ? '<' + tag + ' class="change-grid' + (f.length < 3 ? ' cols-' + f.length : '') + '"' + (attrs ? ' ' + attrs : '') + '>' + f.join('') + '</' + tag + '>' : ''; };
  if (noShort) return wrap(range === '1M' ? [flatCell('Últimas 24 h'), flatCell('Últimos 7 días')] : [changeCell(7, 'Últimos 7 días'), changeCell(30, '30 días')]);
  const cell1 = changeCell(1, 'Últimas 24 h'), cell2 = range === '1S' ? changeCell(30, '30 días') : changeCell(7, '7 días');
  let cell3 = '';
  if (range !== '1M' && range !== '1S') cell3 = changeCell(30, '30 días');
  else if (c180 && (!c30 || c180.from !== c30.from)) cell3 = changeCell(180, '6 meses');
  else {
    const inv = investmentSummary();
    cell3 = inv.cost > 0
      ? '<div class="change-cell"><small>Plusvalía FIFO</small><b class="' + cls(inv.gain) + '">' + money(inv.gain, { sign: true, d: 0 }) + '</b><span class="' + cls(inv.pct || 0) + '">' + (inv.pct != null ? pct(inv.pct) : 'coste base') + '</span></div>'
      : changeCell(180, '6 meses');
  }
  return wrap([cell1, cell2, cell3]);
}
function homeAssets(rows) {
  const by = {};
  for (const r of rows.filter(x => !x.bank)) {
    const x = by[r.asset] = by[r.asset] || { asset: r.asset, qty: 0, eur: 0 };
    x.qty += r.qty; x.eur += r.eur;
  }
  return Object.values(by).filter(x => Math.abs(x.eur) >= .5 || !priceEUR(x.asset)).sort((a, b) => b.eur - a.eur);
}
function txItem(t) {
  const rawC = catById(t.cat), c = isInternal(t) && t.cat === 'otros' ? catById('interno') : (t.amount > 0 && rawC.kind === 'expense' ? catById('ingresos') : rawC);
  const incoming = t.amount > 0, mer = merchantOf(t.desc);
  const multiBank = txMemo('multiBank', () => state.accounts.filter(a => a.kind === 'bank' || a.kind === 'cash').length > 1);
  const cur = (accById(t.acc)?.currency || 'EUR').toUpperCase(), sym = cur === 'USD' ? '$' : cur;
  const amtHTML = cur === 'EUR' ? money(t.amount, { sign: true }) : '<span class="money num">' + (t.amount > 0 ? '+' : t.amount < 0 ? '−' : '') + nf(Math.abs(t.amount)) + ' ' + esc(sym) + '</span>';
  return '<button class="item" type="button" data-tx="' + esc(t.id) + '">'
    + catAvatar(c)
    + '<span class="item-main"><b>' + esc(fmtMerchant(mer)) + '</b><small>' + esc(c.name) + (multiBank ? ' · ' + esc(accName(t.acc)) : '') + '</small></span>'
    + '<span class="item-amt"><span class="amt ' + (incoming ? 'up' : '') + '">' + amtHTML + '</span>'
    + '<small class="faint num tx-bal">' + (t.bal != null ? '<span class="money">' + nf(t.bal) + ' ' + (cur === 'EUR' ? '€' : esc(sym)) + '</span>' : '') + '</small></span></button>';
}
function catRow(k, v, max, total, attrs) {
  const c = catById(k), sh = total ? nf(v / total * 100, 0) + '\u00A0% · ' : '';
  return '<button type="button" class="crow" ' + attrs + '>'
    + catAvatar(c, 'sm')
    + '<b>' + esc(c.name) + '</b>'
    + '<span class="amt"><small class="faint crow-sh">' + sh + '</small>' + money(v, { d: 0 }) + '</span>'
    + '<span class="bar"><i style="width:' + Math.max(2, v / max * 100) + '%;background:var(' + c.color + ')"></i></span></button>';
}
function goalRow(g) {
  const saved = goalSaved(g), pc = g.target ? Math.min(100, saved / g.target * 100) : 0, left = Math.max(0, g.target - saved);
  const months = g.date ? Math.max(1, Math.round((Date.parse(g.date) - Date.now()) / (30.4 * 864e5))) : null;
  return '<div class="goal" data-goal="' + esc(g.id) + '"><span class="ring" style="--p:' + pc.toFixed(0) + '" data-l="' + nf(pc, 0, 0) + '%"></span><div class="goal-body"><b>' + esc(g.name) + '</b><div class="faint goal-sub">' + money(saved, { d: 0 }) + ' de ' + money(g.target, { d: 0 }) + (left > 0 && months ? ' · ' + money(left / months, { d: 0 }) + '/mes hasta ' + fmtDate(g.date, { month: 'short', year: 'numeric' }) : left <= 0 ? ' · conseguido' : '') + '</div></div></div>';
}
function holdingRow(x) {
  const isDebt = x.qty < 0;
  const p = state.prices[x.asset], g = !isDebt && x.cost != null && !x.costMissing ? x.eur - x.cost : null, pr = priceEUR(x.asset);
  return '<button type="button" class="hold" data-asset="' + esc(x.asset) + '">'
    + assetAvatar(x.asset, isDebt)
    + '<span class="hold-main"><b>' + esc(state.assets[x.asset]?.name || x.asset) + (isDebt ? ' <span class="tag err">Préstamo</span>' : '') + '</b><small>' + nf(x.qty, Math.abs(x.qty) < 1 ? 6 : 2, 0) + ' ' + esc(x.asset) + (pr ? ' · <span data-live-price="' + esc(x.asset) + '">' + money(pr, { d: pr < 1 ? 4 : 2 }) + '</span>' : ' · sin precio') + '</small></span>'
    + '<span class="r"><b data-live-hold="' + esc(x.asset) + '" class="' + (isDebt ? 'down' : '') + '">' + money(x.eur, { d: 0 }) + '</b><small>' + (p?.chg != null && !isDebt ? '<span data-live-chg="' + esc(x.asset) + '" class="' + cls(p.chg) + '">' + pct(p.chg) + ' hoy</span>' : '') + (g != null ? (p?.chg != null ? ' · ' : '') + '<span class="' + cls(g) + '">' + money(g, { sign: true, d: 0 }) + ' FIFO</span>' : '') + '</small></span></button>';
}
function accMeta(a, rows) {
  const v = accValue(a, rows), n = a.kind === 'bank' || a.kind === 'cash' ? 0 : rows.filter(r => r.acc === a.id && !r.bank).length;
  const iban4 = a.iban ? a.iban.slice(-4) : '', hasIbanInName = iban4 && String(a.name || '').includes(iban4);
  const lastTx = (a.kind === 'bank' || a.kind === 'cash') ? (txIndex().accLast.get(a.id) || '') : '';
  const ik = instKey(a), auto = !!(state.apiBal[a.id] || a.ebUid);
  const syncTs = a.ebBalTs || state.apiBal[a.id]?.ts || 0;
  const ebExp = a.ebUid && a.ebValidUntil && a.ebValidUntil <= addDays(today(), 7);
  const apiErr = (state.apiErrors || []).some(e => String(e).startsWith(a.name + ':'));
  const tagHTML = (a.ebUid && a.ebLastError) || apiErr ? tag('revisar', 'err')
    : ebExp ? tag('renovar', 'warn')
    : (a.ebPending && !a.ebUid) ? tag('conectar PSD2', 'warn')
    : auto ? '<span class="live-tag' + (syncTs && Date.now() - syncTs > 2 * 36e5 ? ' stale" title="Saldo sin actualizar">' : '" title="Se actualiza solo">') + (syncTs ? ago(syncTs) : 'en vivo') + '</span>'
    : tag(esc(KIND_NAMES[a.kind] || ''));
  const sub = (a.ebPending && !a.ebUid) ? 'Autorizar en Enable Banking' : (a.ebUid && a.ebLastError) ? 'Error PSD2 · toca para ver' : apiErr ? 'Sin conexión · último dato guardado' : (iban4 && !hasIbanInName) ? '•••• ' + iban4 : a.address ? a.address.slice(0, 6) + '…' + a.address.slice(-4) : n ? n + ' ' + (n === 1 ? 'activo' : 'activos') : lastTx ? 'Últ. mov. ' + fmtDate(lastTx, { day: 'numeric', month: 'short' }) : auto ? 'Sin activos' : 'Saldo manual';
  return { v, ik, tagHTML, sub };
}
function accCard(a, rows) {
  const { v, ik, tagHTML, sub } = accMeta(a, rows);
  return '<button type="button" class="acard k-' + esc(a.kind) + (ik ? ' inst-' + ik : '') + '" data-acc="' + esc(a.id) + '">'
    + '<span class="top"><span class="acc-title">' + accAvatar(a, 'sm') + '<span>' + esc(a.name) + '</span></span>' + tagHTML + '</span>'
    + '<span class="acc-bottom"><span class="val" data-live-acc="' + esc(a.id) + '">' + money(v, { d: 0 }) + '</span><span class="sub">' + esc(sub) + '</span></span></button>';
}
function accRow(a, rows) {
  const { v, tagHTML, sub } = accMeta(a, rows);
  return '<button type="button" class="acc-row" data-acc="' + esc(a.id) + '">' + accAvatar(a)
    + '<span class="acc-row-main"><b>' + esc(a.name) + '</b><small>' + esc(sub) + '</small></span>'
    + '<span class="acc-row-r"><strong data-live-acc="' + esc(a.id) + '">' + money(v, { d: 0 }) + '</strong>' + tagHTML + '</span></button>';
}
function derivCardHTML(d) {
  const col = d.riskLevel === 'danger' ? 'var(--down)' : d.riskLevel === 'warn' ? 'var(--warn)' : 'var(--up)';
  const meterW = d.liqDistPct == null ? 0 : Math.min(100, Math.max(8, 100 - d.liqDistPct * 2));
  const qUnit = d.quote === 'EUR' ? '\u00A0€' : d.quote === 'USDT' ? '\u00A0USDT' : '\u00A0$';
  const typeTag = d.isSpotMargin ? tag('Spot Margin', 'brand') : tag((d.side === 'short' ? 'Corto' : 'Largo') + (d.lev ? ' ' + d.lev + '×' : ''), d.side === 'short' ? 'err' : 'ok');
  const levTag = d.isSpotMargin && d.lev ? tag(nf(d.lev, 2) + '×') : '';
  return '<article class="deriv-card">'
    + '<div class="deriv-head"><div class="deriv-title">' + assetAvatar(d.markSym || d.instr, false, 'sm') + '<b>' + esc(d.instr) + '</b>' + typeTag + levTag + tag(esc(EXCH[d.exchange] || d.exchange || d.type || 'manual')) + '</div>'
    + '<b data-live-dpnl="' + esc(d.id) + '" class="' + cls(d.pnlEUR) + '">' + (d.entryEstimated ? '~' : '') + money(d.pnlEUR, { sign: true }) + '</b></div>'
    + '<div class="deriv-metrics">'
    + (d.isSpotMargin
      ? '<div><small>Colateral</small><b>' + nf(d.size, d.size < 1 ? 5 : 2) + ' ' + esc(d.markSym) + '</b></div>'
        + '<div><small>Deuda USDC</small><b>' + nf(d.debtUsd || 0, 0) + '\u00A0$</b></div>'
        + '<div><small>Capital propio</small><b>' + money(d.marginEUR, { d: 0 }) + '</b>' + (d.mgnRatio != null ? '<small class="faint" title="Margen OKX: capital ajustado / margen de mantenimiento">Margen ' + nf(d.mgnRatio, d.mgnRatio >= 10 ? 0 : 1) + '× el mínimo</small>' : '') + '</div>'
      : '<div><small>Entrada</small><b>' + nf(d.entry, d.entry < 10 ? 4 : 2) + qUnit + '</b></div>'
        + '<div><small>Actual</small><b>' + (d.mark ? nf(d.mark, d.mark < 10 ? 4 : 2) + qUnit : '—') + '</b></div>'
        + '<div><small>Margen / ROI</small><b>' + (d.marginEUR ? money(d.marginEUR, { d: 0 }) : '—') + (d.roiPct != null ? ' <span class="' + cls(d.roiPct) + '">(' + pct(d.roiPct, 1) + ')</span>' : '') + '</b></div>')
    + '</div>'
    + (d.liq ? '<div class="deriv-liq"><div class="deriv-liq-head"><span class="muted">Liq. est. <b>' + nf(d.liq, d.liq < 10 ? 4 : 2) + qUnit + '</b></span><span class="deriv-liq-dist" style="color:' + col + '">' + (d.liqDistPct != null ? 'Aguanta −' + nf(d.liqDistPct, 1) + '\u00A0% · ' + (d.liqDistPct < 10 ? 'Riesgo' : d.liqDistPct < 20 ? 'Ajustado' : 'Holgado') : '') + '</span></div><div class="liq-meter"><i style="width:' + meterW + '%;background:' + col + '"></i></div></div>' : '')
    + '<div class="deriv-foot">'
    + '<div class="row">' + (d.isSpotMargin ? btn('Ver en Plan', 'data-go="inversiones" data-inv-plan="1"', 'small') : (d.api ? '' : btn('Editar', 'data-deriv="' + esc(d.id) + '"', 'small') + bAct('Cerrar', 'dv-close', 'small', d.id))) + btn(ico('candles') + 'Gráfico', 'data-deriv-chart="' + esc(d.markSym) + '"', 'ghost small') + '</div>'
    + (EXCH[d.exchange] || ['okx', 'okx_eth', 'kucoin', 'kraken', 'kraken_futures', 'binance', 'bybit'].includes(d.exchange)
      ? (() => {
        const lk = exchangeTradeLink(d.exchange, d.instr, d.type);
        const lbl = String(EXCH[d.exchange] || d.exchange).split(' ')[0];
        return '<a class="btn ghost small" ' + lk.attrs + ' title="' + esc(lk.isAppIntent ? 'Abrir en la app ' + lbl + ' (o web si no está instalada)' : 'Abrir en ' + lbl) + '">' + esc(lbl) + ' ' + ico('ext') + '</a>';
      })()
      : '')
    + '</div></article>';
}
const OPK = { trade: 'Compra/venta', deposit: 'Depósito', withdraw: 'Retirada', fee: 'Comisión', reward: 'Recompensa', move: 'Interno', deriv: 'Derivados', other: 'Otro' };
function opsTable(ops, hideAcc = false) {
  if (!ops.length) return compactEmpty('Sin operaciones registradas', 'Importa el historial de KuCoin/Kraken o añade una operación.', btn('Añadir operación', 'data-act="add-op"', 'small'));
  const ths = [['Fecha'], ['Tipo'], ['Activo'], ['Cambio', 'r'], ...(hideAcc ? [] : [['Cuenta', 'hide-m']]), ['Detalle', 'hide-m']];
  return tblHTML(ths, ops.slice(0, 250).map(l => '<tr data-open data-op="' + esc(l.id) + '"><td class="num">' + esc(String(l.t || '').slice(0, 16)) + '</td><td>' + esc(OPK[l.kind] || l.kind) + '</td><td><b>' + esc(l.asset) + '</b></td><td class="r ' + cls(l.change) + '">' + (l.change > 0 ? '+' : '') + nf(l.change, 8, 0) + (l.asset === 'EUR' ? ' €' : '') + '</td>' + (hideAcc ? '' : '<td class="hide-m">' + esc(accName(l.acc)) + '</td>') + '<td class="hide-m faint">' + esc(l.note || '') + '</td></tr>').join(''));
}
function invDonut(list) {
  const pos = list.filter(x => x.eur > 0), top = pos.slice(0, 6).map(x => [x.asset, x.eur, assetColor(x.asset), x.asset]);
  if (pos.length > 6) top.push(['_o', sum(pos.slice(6).map(x => x.eur)), 'var(--c8)', 'Resto']);
  return top;
}
function workerInfoHTML(i) {
  if (i.error) return callout(esc(i.error), 'err');
  const ex = Object.entries(i.exchanges || {});
  const viaBackup = typeof activeWorkerBase === 'string' && activeWorkerBase && typeof normBase === 'function' && normBase(state.settings.worker) && activeWorkerBase !== normBase(state.settings.worker);
  return callout('Worker conectado' + (i.version ? ' · <b>' + esc(i.version) + '</b>' : '') + (viaBackup ? ' · ' + tag('conectado vía respaldo') : '') + (i.kv ? ' · copia cifrada lista' : ' · <b>falta enlazar el KV «CAUDAL»</b>')
    + (i.openBanking ? ' · Open Banking PSD2 activo' : '')
    + '<br>' + (ex.length ? 'Exchanges: ' + ex.map(([k, v]) => esc(EXCH[k] || k) + (v ? ' ✓' : ' (sin claves)')).join(' · ') : ''), 'ok');
}
function onboarding() {
  const has = x => x ? ' class="done"' : '';
  return '<div class="grid">' + panel('Empieza en 3 pasos', '<ol class="steps">'
    + '<li' + has(state.tx.length) + '><div><b>Importa o conecta tu banco.</b><br><span class="muted">Santander (Excel/CSV), Revolut, o conexión PSD2 automática.</span><div class="row mt-10">' + bAct(ico('upload') + 'Importar archivo', 'import', 'primary') + bAct(ico('link') + 'Conectar cuentas', 'connect-hub') + '</div></div></li>'
    + '<li' + has(state.settings.worker) + '><div><b>Conecta KuCoin, Kraken y Gemini IA.</b><br><span class="muted">Saldos spot, futuros perpetuos, velas en directo e IA conversacional con coste 0 €.</span><div class="row mt-10">' + btn('Configurar Worker', 'data-go="ajustes"') + '</div></div></li>'
    + '<li' + has(state.settings.sync) + '><div><b>Sincroniza ordenador y móvil.</b><br><span class="muted">Los mismos datos cifrados de extremo a extremo entre todos tus dispositivos.</span></div></li></ol>', 'span7')
    + panel('Arrastra aquí tus extractos', '<div class="drop" id="drop" data-act="import">' + ico('upload', 'class="drop-ico"') + '<b>Excel, CSV, OFX, QIF o captura de pantalla</b><span class="faint">Santander, Revolut, KuCoin, Kraken, Binance, Trade Republic…</span></div><p class="note">Todo se procesa primero en tu navegador. Si el formato no es estándar, Gemini IA puede extraerlo automáticamente.</p>', 'span5') + '</div>';
}

function safeHref(u) {
  const s = String(u || '').trim();
  return /^https?:\/\//i.test(s) ? esc(s) : '#';
}
function renderAIMsgHTML(m, idx) {
  if (m.role === 'user') return '<div class="ai-msg user">' + esc(m.text) + '</div>';
  const warnBanner = m.isFallback
    ? '<div class="ai-fallback-bar"><span>Sin respuesta de Gemini' + (m.err ? ' (' + esc(m.err) + ')' : '') + ' · Cálculo local</span>'
      + (m.retryText ? '<button type="button" class="chip" data-act="ai-retry" data-id="' + idx + '">Reintentar</button>' : '') + '</div>'
    : '';
  return '<div class="ai-msg assistant">' + warnBanner + renderMarkdown(m.text) + '</div>';
}

function renderFlowCard(m, monthCap, mt, up, isMobile = false, extraHTML = '') {
  const maxBar = Math.max(1, mt.inc, mt.exp);
  const incW = mt.inc > 0 ? Math.max(4, Math.min(100, (mt.inc / maxBar) * 100)) : 0;
  const expW = mt.exp > 0 ? Math.max(4, Math.min(100, (mt.exp / maxBar) * 100)) : 0;
  const prevM = monthAdd(m, -1), prevMt = monthTotals(prevM, m === monthKey(today()) ? prevM + '-' + today().slice(8) : '');
  const savePct = mt.inc > 0 ? Math.round((mt.save / mt.inc) * 100) : null;
  const statusPill = mt.inc > 0
    ? (mt.save >= 0
      ? '<span class="pill up">Ahorras ' + savePct + '\u00A0%</span>'
      : '<span class="pill down">−' + money(-mt.save, { d: 0 }) + '</span>')
    : (mt.exp > 0 ? '<span class="pill">Solo gastos</span>' : '<span class="pill">Sin datos</span>');

  const cats = Object.entries(mt.byCat).sort((a, b) => b[1] - a[1]);
  const topCats = cats.slice(0, 3), restCat = sum(cats.slice(3).map(x => x[1]));
  const otrosVal = mt.byCat.otros || 0;
  const otrosBig = mt.exp > 0 && otrosVal > mt.exp * 0.30;
  const catStack = mt.exp > 0 && topCats.length
    ? '<div class="cat-stack" aria-hidden="true">' + topCats.map(([k, v]) => '<i style="width:' + (v / mt.exp * 100).toFixed(1) + '%;background:var(' + catById(k).color + ')"></i>').join('') + (restCat > 0 ? '<i style="width:' + (restCat / mt.exp * 100).toFixed(1) + '%;background:var(--panel3)"></i>' : '') + '</div>'
    : '';
  const catsHTML = topCats.length
    ? '<div class="flow-cats"><div class="label">En qué se ha ido</div>' + catStack + topCats.map(([k, v]) => {
      const c = catById(k), p = mt.exp > 0 ? Math.round((v / mt.exp) * 100) : 0;
      return '<button type="button" class="flow-cat-row" ' + goMovs({ cat: k, m, type: 'out' }) + '>'
        + '<span class="flow-cat-name">' + catAvatar(c, 'xs') + '<span>' + esc(c.name) + '</span></span>'
        + '<span class="flow-cat-val"><b>' + money(v, { d: 0 }) + '</b><small>' + p + '%</small></span></button>';
    }).join('')
    + (otrosBig ? '<button type="button" class="flow-otros-hint" ' + goMovs({ cat: 'otros', m, type: 'out' }) + '>Mucho en «Otros gastos» (' + money(otrosVal, { d: 0 }) + '): toca para revisar o clasificar →</button>' : '')
    + '</div>' : '';

  const nextM = monthAdd(m, 1), canNext = nextM <= monthKey(today()), upSlice = up.slice(0, 2);
  const wrapTag = isMobile ? 'section' : 'aside';
  const dualRow = (type, lbl, val, w, valCls, bg) => '<button type="button" class="flow-dual-row" ' + goMovs({ m, type, cat: '' }) + '><div class="flow-dual-head"><span>' + lbl + '</span><b class="' + valCls + '">' + money(val, { d: 0 }) + '</b></div><div class="flow-dual-track"><i style="width:' + w.toFixed(1) + '%;background:' + bg + '"></i></div></button>';

  return '<' + wrapTag + ' class="' + (isMobile ? 'panel flow-card' : 'panel span4 hero-flow flow-card') + '" data-flow-card="' + esc(m) + '">'
    + '<div class="module-title"><div class="flow-month-nav"><button type="button" class="flow-m-btn" data-flow-month="' + esc(prevM) + '" aria-label="Mes anterior">‹</button><b>Flujo de ' + esc(monthCap) + '</b>' + (canNext ? '<button type="button" class="flow-m-btn" data-flow-month="' + esc(nextM) + '" aria-label="Mes siguiente">›</button>' : '') + '</div>'
    + '<div class="row">' + statusPill + '<button type="button" class="link-btn flow-chevron" data-act="flow-detail" data-id="' + esc(m) + '">Detalle' + ico('chevron') + '</button></div></div>'
    + '<div class="flow-dual">' + dualRow('in', 'Ingresos', mt.inc, incW, 'up', 'var(--up)') + dualRow('out', 'Gastos', mt.exp, expW, 'flow-exp', 'var(--down)') + '</div>'
    + '<div class="flow-balance-line"><span>Balance del mes</span><b class="' + cls(mt.save) + '">' + money(mt.save, { sign: true, d: 0 }) + '</b>'
    + (prevMt.exp > 0 ? '<small class="faint"> · ' + MONTHS[+prevM.slice(5) - 1] + ': ' + money(prevMt.save, { sign: true, d: 0 }) + '</small>' : '') + '</div>'
    + (mt.noFx ? '<div class="faint mt-4" style="font-size:12px">' + mt.noFx + ' mov. en otra divisa excluidos (sin tipo de cambio)</div>' : '')
    + catsHTML + extraHTML
    + (upSlice.length ? '<div class="label">Próximos cargos</div>' + upSlice.map(upcomingLineHTML).join('') : '')
    + '</' + wrapTag + '>';
}

// ===== 1. Inicio Escritorio (Editorial Ledger) =====
function vResumenDesktop() {
  if (!state.accounts.length) {
    return head('Finanzas <span class="title-year">Personal</span>', 'Patrimonio, bancos, mercados, derivados e IA en un entorno privado.')
      + onboarding();
  }
  const nw = netWorth(), inv = investmentSummary(), ds = derivSummary(), ser = netSeries(rangeDays()), pts = ser.pts;
  const cw = range === 'Máx' ? null : changeWindow(rangeDays());
  const chg = cw ? cw.value : (pts.length > 1 ? pts.at(-1)[1] - pts[0][1] : null);
  const curM = monthKey(today()), m = flowMonth || curM, mt = monthTotals(m), al = alerts(), up = upcoming(31).slice(0, 3);
  const last = topTx(6);
  const cats = Object.entries(mt.byCat).sort((a, b) => b[1] - a[1]), maxCat = cats[0]?.[1] || 1;
  const assets = homeAssets(nw.rows), ders = derivRows();
  const monthWord = monthLong(m).split(' ')[0];
  const monthCap = monthWord.replace(/^./, c => c.toUpperCase());
  const yearNum = m.slice(0, 4);
  const hasInv = assets.length > 0 || Math.abs(inv.value) >= 1 || ders.length > 0 || Math.abs(nw.parts.deriv || 0) >= 1;

  const assetRows = assets.slice(0, 6).map(x => '<button type="button" class="asset-line" data-asset="' + esc(x.asset) + '">' + assetAvatar(x.asset, x.eur < 0, 'sm') + '<span class="asset-main"><b>' + esc(x.eur < 0 ? 'Préstamo ' + x.asset : (state.assets[x.asset]?.name || x.asset)) + '</b><small>' + nf(x.qty, Math.abs(x.qty) < 1 ? 6 : 2, 0) + ' ' + esc(x.asset) + '</small></span><strong>' + money(x.eur, { d: 0 }) + '<small data-live-chg="' + esc(x.asset) + '" class="' + cls(state.prices[x.asset]?.chg) + '">' + (state.prices[x.asset]?.chg != null && x.eur >= 0 ? pct(state.prices[x.asset].chg) : '') + '</small></strong></button>').join('');
  const colExtra = hasInv
    ? '<div class="span6 home-col-extra col-stack">' + moneySplitHTML(nw, inv, ds) + (assets.length ? panel('Tus activos', assetRows, '', '<button type="button" class="link-btn" data-go="inversiones">Mercados</button>') : '') + '</div>'
    : panel('Gastos de ' + monthWord, (cats.length ? cats.slice(0, 4).map(([k, v]) => catRow(k, v, maxCat, mt.exp, goMovs({ cat: k, m, type: 'out' }))).join('') : compactEmpty('Sin gastos este mes', 'Importa un extracto para ver el desglose por categorías.')) + '<div class="panel-foot">' + svgCompare(m) + '</div>', 'span6 home-col-extra', '<button type="button" class="link-btn" data-go="movimientos">Detalle</button>');

  return head(monthCap + ' <span class="title-year">' + yearNum + '</span>', '', bAct(ico('plus') + 'Apuntar', 'quick', 'primary'))
    + '<div class="grid">'
    + '<section class="panel span8 hero-main">'
    + '<div class="hero-top"><div class="position-eyebrow"><span>Patrimonio neto</span><span class="faint">· ' + fmtDate(today()) + '</span></div>'
    + '<div class="hero-controls">' + rangeBtns() + '</div></div>'
    + '<div class="hero-val-row"><div class="position-value" data-live-nw>' + moneyBig(nw.total) + '</div>'
    + (chg == null ? '' : '<span class="pill ' + cls(chg) + '">' + money(chg, { sign: true, d: 0 }) + ' ' + RANGE_TXT[range] + '</span>')
    + '</div><div class="position-chart">' + svgLine(pts, { id: 'nw', h: 200 }) + '</div><div class="panel-foot">' + changeGridHTML('div') + '</div></section>'
    + renderFlowCard(m, monthCap, mt, up, false)
    + (al.length ? '<div class="span12">' + alertsHTML(al, 4) + '</div>' : '')
    + panel('Movimientos recientes', last.map(txItem).join('') || compactEmpty('Sin movimientos', 'Importa tu extracto bancario.'), 'span6 home-col-tx', '<button type="button" class="link-btn" data-go="movimientos">Ver todos</button>')
    + colExtra + '</div>';
}

// ===== 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) =====
function buildPortfolioContext() {
  const nw = netWorth(), rows = nw.rows.filter(r => !r.bank), by = {};
  for (const r of rows) { const x = by[r.asset] = by[r.asset] || { asset: r.asset, qty: 0, eur: 0, accs: [], cls: r.cls }; x.qty += r.qty; x.eur += r.eur; x.accs.push(r.acc); }
  const list = Object.values(by).filter(x => Math.abs(x.eur) >= .5 || !priceEUR(x.asset)).sort((a, b) => b.eur - a.eur);
  const total = sum(list.map(x => x.eur)), cb = costBasis(), ders = derivRows(), ds = derivSummary();
  let cost = 0, costOk = 0;
  for (const x of list) { const c = cb[x.asset]; if (c && !FIAT.includes(x.asset) && Math.abs(c.qty - x.qty) <= Math.max(Math.abs(x.qty) * .05, 1e-8)) { x.cost = c.cost * (x.qty / c.qty); x.costMissing = c.missing; if (!c.missing) { cost += x.cost; costOk += x.eur; } } }
  const day = sum(list.map(x => { const p = state.prices[x.asset]; return p && p.chg != null ? x.eur - x.eur / (1 + p.chg / 100) : 0; }));
  const pm = portfolioMetrics(list, total), dn = invDonut(list), gain = costOk - cost, coverage = pm.total ? costOk / pm.total * 100 : 0;
  return { list, total, day, pm, dn, gain, coverage, ders, ds, ops: state.ledger.slice().sort((a, b) => b.t.localeCompare(a.t)) };
}
function portfolioMetrics(list, total) {
  const positive = list.filter(x => x.eur > 0), gross = sum(positive.map(x => x.eur)), top = positive[0] || { eur: 0 }, day = gross ? sum(positive.map(x => x.eur * (state.prices[x.asset]?.chg || 0))) / gross : 0, classes = {};
  for (const x of positive) classes[x.cls || assetCls(x.asset)] = (classes[x.cls || assetCls(x.asset)] || 0) + x.eur;
  const stable = sum(positive.filter(x => assetCls(x.asset) === 'stable' || FIAT.includes(x.asset)).map(x => x.eur));
  return { total: gross, top: gross ? top.eur / gross * 100 : 0, day, classes, stable: gross ? stable / gross * 100 : 0, count: positive.length };
}
function watchlistSymbols(list) {
  const set = new Set([...list.map(x => x.asset), ...Object.keys(state.watchlist || {}), 'BTC', 'ETH', 'SOL']);
  return [...set].filter(s => s && !FIAT.includes(s)).slice(0, 20);
}
function renderRadarPanel(compact = false) {
  const tr = state.market?._trends || {}, ownedSet = new Set(positionRows().map(r => r.asset)), watchSet = new Set(Object.keys(state.watchlist || {}));
  for (const d of derivRows()) if (d.markSym) ownedSet.add(d.markSym);
  const tabs = [['mine', 'Mis activos'], ['movers', 'Top movidos'], ['volume', 'Volumen'], ['macro', 'Índices/ETFs']];
  const mk = (symbol, name, priceTxt, change, clsN, yahoo = '') => ({ symbol, name, priceTxt, change, cls: clsN, yahoo, isMine: ownedSet.has(symbol), isWatch: watchSet.has(symbol) });
  let items = [];
  if (radarTab === 'mine') {
    items = trackedAssets().filter(s => !FIAT.includes(s)).map(s => {
      const p = state.prices[s] || {}, tRow = (tr.rows || []).find(x => x.symbol === s) || (tr.volume || []).find(x => x.symbol === s) || (tr.macro || []).find(x => x.symbol === s);
      return mk(s, state.assets[s]?.name || tRow?.name || s, fmtAssetPrice(s, priceEUR(s)), p.chg ?? tRow?.change ?? null, assetCls(s));
    }).sort((a, b) => (b.change != null ? Math.abs(b.change) : -1) - (a.change != null ? Math.abs(a.change) : -1));
  } else if (radarTab === 'macro') {
    const macroList = tr.macro?.length ? tr.macro : [['^GSPC', 'S&P 500', 'index'], ['^NDX', 'Nasdaq 100', 'index'], ['^IBEX', 'IBEX 35', 'index'], ['GC=F', 'Oro', 'index'], ['VWCE.DE', 'FTSE All-World', 'etf'], ['EURUSD=X', 'EUR / USD', 'index']].map(([symbol, name, clsN]) => ({ symbol, name, cls: clsN }));
    items = macroList.map(m => {
      const p = state.prices[m.symbol], pr = m.price ?? p?.raw ?? priceEUR(m.symbol), isFx = /=X$/i.test(m.symbol);
      return mk(m.symbol, m.name || m.symbol, pr ? '<span class="money num">' + nf(pr, isFx ? 4 : 2) + (m.cls === 'etf' ? ' €' : isFx ? '' : ' pts') + '</span>' : '—', m.change ?? p?.chg ?? null, m.cls || 'index', m.symbol);
    });
  } else {
    items = (radarTab === 'volume' ? (tr.volume || tr.rows || []) : (tr.rows || [])).slice(0, compact ? 8 : 12).map(x =>
      mk(x.symbol, state.assets[x.symbol]?.name || '', x.price ? '<span class="money num">' + nf(x.price, x.price < 1 ? 4 : 2) + ' $</span>' : '—', x.change ?? 0, 'crypto')
    );
  }
  const maxAbs = Math.max(4, ...items.map(x => Math.abs(x.change || 0)));
  const rowsHTML = items.length
    ? '<div class="radar-list">' + items.map(x => {
      const ch = x.change, barW = ch != null ? Math.min(100, Math.max(4, Math.abs(ch) / maxAbs * 100)) : 0;
      const badge = x.isMine ? '<span class="radar-badge mine">Cartera</span>' : x.isWatch ? '<span class="radar-badge watch">Siguiendo</span>' : '';
      const addBtn = (!x.isMine && !x.isWatch) ? '<button type="button" class="radar-add" data-act="quick-watch" data-id="' + esc(x.symbol) + '" data-watch-cls="' + esc(x.cls || 'crypto') + '" data-watch-name="' + esc(x.name || x.symbol) + '" data-watch-yahoo="' + esc(x.yahoo || '') + '" title="Añadir a seguimiento" aria-label="Seguir ' + esc(x.symbol) + '">+</button>' : '';
      return '<div class="radar-item"><button type="button" class="radar-row" data-select-sym="' + esc(x.symbol) + '">'
        + assetAvatar(x.symbol, false, 'sm') + '<span class="radar-main"><b>' + esc(x.symbol) + badge + '</b>' + (x.name && x.name !== x.symbol ? '<small>' + esc(x.name) + '</small>' : '') + '</span>'
        + '<span class="radar-bar-wrap"><i class="radar-bar ' + (ch >= 0 ? 'up' : 'down') + '" style="width:' + barW.toFixed(0) + '%"></i></span>'
        + '<span class="radar-vals"><b>' + x.priceTxt + '</b><small class="' + cls(ch) + '">' + (ch != null ? pct(ch) : '—') + '</small></span></button>' + addBtn + '</div>';
    }).join('') + '</div>'
    : compactEmpty('Cargando pulso de mercado…', 'Pulsa Actualizar si no aparece en unos segundos.', bAct('Actualizar', 'market-radar', 'primary small'));
  return panel('Radar 24 h' + (tr.source ? ' · <span class="faint">' + esc(tr.source) + '</span>' : ''),
    '<div class="months radar-chips mb-10">' + tabs.map(([k, n]) => '<button type="button" data-radartab="' + k + '" aria-pressed="' + (radarTab === k) + '">' + n + '</button>').join('') + '</div>' + rowsHTML,
    '', bAct(ico('sync') + 'Actualizar', 'market-radar', 'ghost small'));
}

function marketChartDeck(sym) {
  const pr = priceEUR(sym), chg = state.prices[sym]?.chg, ohlcv = state.ohlcv?.[sym + '|' + chartInterval], pts = invSeries(rangeDays());
  const closes = (ohlcv?.candles || []).map(c => c[4]), tech = closes.length >= 15 ? calcTechnical(closes) : null;
  const intervals = ['15m', '1h', '4h', '1d', '1w'];
  const tvSym = tvSymbol(sym);
  const tvMapped = chartMode === 'tv' && (TV_EMBED_MAP[String(sym || '').toUpperCase()] || TV_EMBED_MAP[String(state.assets[sym]?.yahoo || '').toUpperCase()]);
  const mob = narrow();
  const modeSeg = segBtns('data-chartmode', [['candles', ico('candles') + (mob ? '' : 'Velas')], ['tv', mob ? 'TV' : 'TradingView'], ['portfolio', 'Cartera']], chartMode);
  return '<section class="panel' + (mob ? ' deck-mob' : '') + '">'
    + '<div class="chart-toolbar">'
    + '<div class="deck-asset">' + assetAvatar(sym) + '<div class="deck-asset-info"><div class="deck-title"><b>' + esc(state.assets[sym]?.name || sym) + '</b>' + ((state.assets[sym]?.name || sym) !== sym ? '<span class="faint">' + esc(sym) + '</span>' : '') + '</div><div class="deck-price"><b class="num" data-live-price="' + esc(sym) + '">' + fmtAssetPrice(sym, pr) + '</b>' + (chg != null ? '<span class="pill ' + cls(chg) + '" data-live-chg="' + esc(sym) + '">' + pct(chg) + '</span>' : '') + '</div></div>' + (mob ? btn('Detalle', 'data-asset="' + esc(sym) + '"', 'ghost small') : '') + '</div>'
    + (mob ? '' : '<div class="row">' + modeSeg + btn('Detalle', 'data-asset="' + esc(sym) + '"', 'ghost small') + '</div>') + '</div>'
    + (mob ? '<div class="deck-subbar deck-subbar-mob">' + modeSeg + (chartMode === 'candles' ? segBtns('data-interval', intervals, chartInterval) : '') + '</div>' : '')
    + (chartMode === 'tv'
      ? '<iframe class="tv-frame" title="TradingView ' + esc(sym) + '" loading="lazy" referrerpolicy="origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" src="' + esc(tradingViewURL(sym)) + '"></iframe>'
        + (tvMapped ? '<p class="note mt-8">Gráfico TradingView vía <b>' + esc(tvSym) + '</b></p>' : '')
      : chartMode === 'portfolio'
        ? svgLine(pts, { id: 'inv', h: mob ? 190 : 250 }) + '<div class="mt-8">' + rangeBtns() + '</div>'
        : (mob ? '' : '<div class="deck-subbar">' + segBtns('data-interval', intervals, chartInterval)
          + (tech ? '<span class="faint tech-readout">RSI 14: <b>' + nf(tech.rsi, 0) + '</b> · Vol: <b>' + nf(tech.vol, 0) + '%</b> · Max DD: <b class="down">' + nf(tech.dd, 0) + '%</b></span>' : '') + '</div>')
          + (ohlcv?.candles?.length ? svgCandles(ohlcv.candles, { id: 'ohlcv', sym, h: mob ? 190 : 270 }) : (!candlesAvailable(sym)
            ? '<div class="empty"><b>Velas de bolsa y ETF con Worker</b><p class="note">Conecta tu Worker o usa la pestaña «TradingView» para ver el gráfico de ' + esc(sym) + ' al instante.</p>' + btn('Ver en TradingView', 'data-chartmode="tv"', 'primary small') + '</div>'
            : ohlcvTry[sym + '|' + chartInterval]?.fail
              ? '<div class="empty"><b>No se han podido cargar las velas de ' + esc(sym) + '</b><p class="note">Se vuelve a intentar solo. También puedes ver el gráfico en «TradingView».</p>' + btn('Reintentar', 'data-act="load-ohlcv" data-id="' + esc(sym) + '"', 'small') + '</div>'
              : '<div class="empty" role="status"><b>Cargando velas de ' + esc(sym) + '…</b></div>')))
    + '</section>';
}

function computeDerivScenario(ctx, shockPct = marketShock, includePlan = derivIncludePlan) {
  const ders = ctx?.ders || derivRows();
  const usdFx = fx('USD') || 1.08;
  const marginCoveredKeys = new Set(ders.filter(d => d.isSpotMargin).map(d => d.acc + '|' + d.markSym));
  const rawSpotRows = positionRows().filter(r => !r.bank && !FIAT.includes(r.asset) && assetCls(r.asset) !== 'stable' && !marginCoveredKeys.has(r.acc + '|' + r.asset));
  const pureSpotEur = sum(rawSpotRows.map(r => r.eur));
  const spotBefore = pureSpotEur;
  const spotShock = pureSpotEur * shockPct / 100;

  let derivBefore = 0, derivShock = 0;
  const posResults = [];
  for (const d of ders) {
    const eqBefore = Math.max(0, d.marginEUR + (d.isSpotMargin ? 0 : d.pnlEUR));
    derivBefore += eqBefore;
    const dir = d.side === 'short' ? -1 : 1;
    const rawDelta = d.notionalEUR * dir * (shockPct / 100);
    const newMark = d.mark ? d.mark * (1 + shockPct / 100) : 0;
    const hitLiq = !!(d.liq && newMark && (d.side === 'long' ? newMark <= d.liq : newMark >= d.liq));
    const delta = hitLiq ? -eqBefore : Math.max(-eqBefore, rawDelta);
    derivShock += delta;
    const distPct = (d.liq && newMark > 0) ? ((d.side === 'long' ? (newMark - d.liq) : (d.liq - newMark)) / newMark) * 100 : null;
    posResults.push({ instr: d.instr, sym: d.markSym, side: d.side, lev: d.lev, isSpotMargin: !!d.isSpotMargin, exchange: d.exchange, quote: d.quote, hitLiq, delta, distPct, distNowPct: d.liqDistPct, liq: d.liq, markNow: d.mark, newMark, eqBefore, eqAfter: Math.max(0, eqBefore + delta) });
  }

  let planNote = '', hitPlanLiq = false;
  if (includePlan && typeof computeStrategyState === 'function') {
    const s = computeStrategyState(), sim = computePlanSimulation(s);
    const targetPx = sim.priceUsd * (1 + shockPct / 100);
    const filled = sim.ladder.rungs.filter(r => r.simulated && targetPx <= r.priceUsd);
    if (filled.length) {
      const last = filled.at(-1);
      hitPlanLiq = filled.some(r => r.okxStatus === 'liq') || (last.newLiq > 0 && targetPx <= last.newLiq);
      planNote = hitPlanLiq
        ? 'Con la escalera del Plan (' + filled.length + (filled.length === 1 ? ' escalón' : ' escalones') + '), a ese precio tocaría liquidación (' + nf(last.newLiq, 0) + ' $).'
        : 'Con la escalera del Plan entrarían ' + filled.length + (filled.length === 1 ? ' escalón' : ' escalones') + ' (' + nf(last.cumQty, 4) + ' ' + sim.sym + ' · liq. ' + nf(last.newLiq, 0) + ' $).';
    }
  }

  const totalBefore = spotBefore + derivBefore;
  const totalImpact = spotShock + derivShock;
  const totalAfter = Math.max(0, totalBefore + totalImpact);
  const btcNow = state.prices?.BTC?.usd || (priceEUR('BTC') * usdFx) || 0;
  const btcAfter = btcNow > 0 ? btcNow * (1 + shockPct / 100) : 0;

  return {
    shockPct, pureSpotEur, spotShock, derivBefore, derivShock, totalBefore, totalImpact, totalAfter,
    btcNow, btcAfter, posResults, hitLiqCount: posResults.filter(p => p.hitLiq).length, planNote, hitPlanLiq
  };
}

function scenTrackHTML(p) {
  if (!p.liq || !p.markNow) return '';
  const unit = p.quote === 'EUR' ? ' €' : ' $', dec = p.markNow < 10 ? 2 : 0;
  const max = Math.max(p.liq, p.markNow, p.newMark) * 1.12, pos = v => Math.max(0, Math.min(100, v / max * 100));
  const long = p.side !== 'short', lq = pos(p.liq);
  const zone = long ? '<i class="scn-zone" style="left:0;width:' + lq.toFixed(1) + '%"></i>' : '<i class="scn-zone" style="left:' + lq.toFixed(1) + '%;right:0"></i>';
  return '<div class="scn-track" aria-hidden="true">' + zone
    + '<i class="scn-mk liq" style="left:' + lq.toFixed(1) + '%"></i>'
    + '<i class="scn-mk now" style="left:' + pos(p.markNow).toFixed(1) + '%"></i>'
    + '<i class="scn-mk new ' + (p.hitLiq ? 'down' : '') + '" style="left:' + pos(p.newMark).toFixed(1) + '%"></i></div>'
    + '<div class="scn-track-legend"><span><i class="dot-liq"></i>Liquidación ' + nf(p.liq, dec) + unit + '</span><span><i class="dot-now"></i>Hoy ' + nf(p.markNow, dec) + unit + '</span><span><i class="dot-new"></i>Escenario ' + nf(p.newMark, dec) + unit + '</span></div>';
}
function renderDerivScenarioOutHTML(ctx) {
  const sc = computeDerivScenario(ctx, marketShock, derivIncludePlan);
  const pctTot = sc.totalBefore > 0 ? sc.totalImpact / sc.totalBefore * 100 : null;
  const tone = sc.totalImpact > 0.5 ? 'up' : sc.totalImpact < -0.5 ? 'down' : '';
  const mv = (sc.shockPct > 0 ? 'suben' : sc.shockPct < 0 ? 'bajan' : 'no se mueven') + (sc.shockPct ? ' un ' + Math.abs(sc.shockPct) + ' %' : '');
  const pos = sc.posResults.map(p => {
    const status = p.hitLiq ? '<span class="tag err">Se liquida</span>' : (p.distPct != null && p.distPct < 15) ? '<span class="tag warn">Muy cerca</span>' : '<span class="tag ok">A salvo</span>';
    const kind = p.isSpotMargin ? 'Con préstamo' : (p.side === 'short' ? 'Corto' : 'Largo');
    return '<div class="scn-pos">'
      + '<div class="scn-pos-head"><b>' + esc(p.instr) + '</b><span class="faint">' + kind + (p.lev ? ' · ' + nf(p.lev, 2) + '×' : '') + '</span>' + status + '</div>'
      + scenTrackHTML(p)
      + (p.liq ? '<div class="scn-line"><span>Caída que aguanta</span><b>' + (p.distNowPct != null ? '−' + nf(p.distNowPct, 1) + ' % hoy' : '—') + ' → ' + (p.hitLiq ? '<span class="down">liquidada</span>' : (p.distPct != null ? '−' + nf(p.distPct, 1) + ' %' : '—')) + '</b></div>' : '')
      + '<div class="scn-line"><span>Tu capital en esta posición</span><b>' + money(p.eqBefore, { d: 0 }) + ' → ' + money(p.eqAfter, { d: 0 }) + ' <span class="' + cls(p.delta) + '">(' + money(p.delta, { sign: true, d: 0 }) + ')</span></b></div>'
      + '</div>';
  }).join('');
  const marginLevs = sc.posResults.filter(p => p.isSpotMargin).map(p => p.lev || 1), maxLev = marginLevs.length ? Math.max(...marginLevs) : 0;
  return '<div id="deriv-scen-out" class="scn-out">'
    + '<p class="scn-q">Si las criptos ' + mv + (sc.btcAfter > 0 ? ', BTC pasaría de <b>' + nf(sc.btcNow, 0) + ' $</b> a <b>' + nf(sc.btcAfter, 0) + ' $</b>' : '') + '.</p>'
    + '<div class="scn-result ' + tone + '"><small>Tu dinero en cripto y derivados</small>'
    + '<div class="scn-flow"><span>' + money(sc.totalBefore, { d: 0 }) + '</span><span class="scn-arrow">→</span><b>' + money(sc.totalAfter, { d: 0 }) + '</b></div>'
    + '<div class="scn-delta ' + tone + '">' + money(sc.totalImpact, { sign: true, d: 0 }) + (pctTot != null ? ' · ' + pct(pctTot, 0) : '') + '</div></div>'
    + '<div class="scn-split"><div><small>Cripto sin préstamo (1×)</small><b class="' + cls(sc.spotShock) + '">' + money(sc.spotShock, { sign: true, d: 0 }) + '</b></div><div><small>Con préstamo y derivados</small><b class="' + cls(sc.derivShock) + '">' + money(sc.derivShock, { sign: true, d: 0 }) + '</b></div></div>'
    + pos
    + (sc.planNote ? (sc.hitPlanLiq ? callout('<b>Escalera del Plan:</b> ' + esc(sc.planNote), 'err mt-8') : '<p class="note mt-8">' + esc(sc.planNote) + '</p>') : '')
    + (sc.hitLiqCount ? callout('<b>' + sc.hitLiqCount + (sc.hitLiqCount === 1 ? ' posición se liquidaría' : ' posiciones se liquidarían') + '</b> en este escenario: perderías su capital.', 'err mt-8') : '')
    + (maxLev ? '<p class="note mt-8">La deuda en USDC no cambia con el precio: con ' + nf(maxLev, 2) + '× tu capital se mueve unas ' + nf(maxLev, 1) + ' veces lo que se mueve el precio.</p>' : '')
    + '</div>';
}

function renderDerivsView(ctx, isMobile = false) {
  const { ders, ds } = ctx;
  const posLbl = ds.count === 1 ? '1 posición' : ds.count + ' posiciones';
  const orders = state.apiOrders || [];
  const planCfg = typeof getStrategy === 'function' ? getStrategy().cfg : null;
  const planSym = planCfg?.activeAsset || 'BTC';
  const planLadder = (planCfg?.ladder || []).slice()
    .sort((a, b) => (+b.priceUsd || 0) - (+a.priceUsd || 0))
    .map((r, i) => ({ ...r, rungNum: i + 1 }))
    .filter(r => r.enabled && r.amountUsd > 0);
  const kpis = '<div class="kpi-strip mb-16">'
    + kpiCard('Capital en riesgo', money(ds.equityEUR, { d: 0 }), posLbl + ' · margen ' + money(ds.totalMarginEUR, { d: 0 }))
    + kpiCard('Exposición neta', money(ds.netExposureEUR, { sign: true, d: 0 }), 'Bruta ' + money(ds.grossNotionalEUR, { d: 0 }), cls(ds.netExposureEUR))
    + kpiCard('Ganancia / pérdida', money(ds.totalPnlEUR, { sign: true, d: 0 }), 'Abierto estimado', cls(ds.totalPnlEUR))
    + kpiCard('Liquidación más cercana', ds.minLiqDist != null ? '−' + nf(ds.minLiqDist, 1) + '\u00A0%' : '—', ds.atRiskCount ? ds.atRiskCount + ' en atención' : 'Margen holgado', ds.minLiqDist != null && ds.minLiqDist < 12 ? 'down' : ds.minLiqDist != null && ds.minLiqDist < 22 ? 'warn' : '') + '</div>';

  const posPanel = panel('Posiciones abiertas (' + ders.length + ')',
    (ders.length ? '<div class="deriv-grid">' + ders.map(derivCardHTML).join('') + '</div>' : compactEmpty('Sin derivados ni margen abierto', 'Conecta OKX/Kraken o pulsa «+ Derivado» para registrar una posición manual.'))
    + (orders.length || planLadder.length
      ? '<div class="deriv-orders-box mt-14"><div class="module-title"><b>' + (orders.length ? 'Órdenes abiertas en OKX (' + orders.length + ')' : 'Órdenes previstas del Plan (' + planLadder.length + ')') + '</b><button type="button" class="link-btn" data-go="inversiones" data-inv-plan="1">Editar en Plan ›</button></div>'
        + (orders.length
          ? orders.slice(0, 6).map(o => '<div class="deriv-ord-line">' + tag('OKX', 'ok') + '<span>' + esc(o.symbol) + ' · ' + nf(o.price, 0) + ' $</span><b>' + nf(o.amountUsd, 0) + ' USDC</b></div>').join('')
          : planLadder.slice(0, 6).map(r => '<div class="deriv-ord-line">' + tag('Plan E' + r.rungNum) + '<span>' + esc(planSym) + ' @ ' + nf(r.priceUsd, 0) + ' $</span><b>' + nf(r.amountUsd, 0) + ' USDC</b></div>').join(''))
        + '</div>' : ''),
    isMobile ? '' : 'span8', bAct(ico('plus') + 'Derivado', 'add-deriv', 'ghost small'));

  const scenPanel = panel('¿Y si el precio cambia?',
    '<div class="scn-scale" aria-hidden="true"><span>−60 %</span><span>0</span><span>+150 %</span></div>'
    + '<input type="range" class="deriv-shock-slider" min="-60" max="150" step="5" value="' + marketShock + '" data-deriv-shock="1">'
    + '<div class="deriv-scen-chips my-10">' + [-40, -25, -15, 25, 50, 100].map(n => '<button type="button" class="chip" data-scenario="' + n + '" aria-pressed="' + (marketShock === n) + '">' + (n > 0 ? '+' : '−') + Math.abs(n) + '%</button>').join('') + '</div>'
    + (planLadder.length ? '<label class="deriv-plan-toggle mb-10"><input type="checkbox" ' + (derivIncludePlan ? 'checked' : '') + ' data-deriv-include-plan="1"><span>Avisar si en las bajadas entrarían las compras previstas del Plan</span></label>' : '')
    + renderDerivScenarioOutHTML(ctx),
    'scn-panel' + (isMobile ? '' : ' span4'), '<b id="pv-derivShock" class="scn-pill ' + cls(marketShock) + '">' + (marketShock > 0 ? '+' : '') + marketShock + ' %</b>');

  return kpis + (isMobile ? posPanel + scenPanel : '<div class="grid">' + posPanel + scenPanel + '</div>');
}

function vInvDesktop() {
  const ctx = buildPortfolioContext(), { list, total, day, pm, dn, gain, coverage, ders, ds, ops } = ctx;
  const wl = watchlistSymbols(list);
  const refreshBtn = btn(ico('sync'), state.settings.worker ? 'data-act="refresh" aria-label="Actualizar" title="Actualizar"' : 'data-act="prices" aria-label="Actualizar precios" title="Actualizar precios"', 'iconbtn');
  const primaryAct = invTab === 'derivs' ? bAct(ico('plus') + 'Derivado', 'add-deriv', 'primary') : invTab === 'radar' ? bAct(ico('sync') + 'Actualizar radar', 'market-radar', 'primary') : bAct(ico('plus') + 'Operación', 'add-op', 'primary');

  let tabBody = '';
  if (invTab === 'plan') tabBody = renderStrategyView(false);
  else if (invTab === 'derivs') tabBody = renderDerivsView(ctx, false);
  else if (invTab === 'ops') {
    const ex = state.workerInfo?.exchanges || {};
    const histBtns = [['okx', 'Importar OKX BTC_CORE'], ['okx_eth', 'Importar OKX ETH_ALPHA'], ['kucoin', 'Importar KuCoin API'], ['kraken', 'Importar Kraken API']].filter(([k]) => ex[k]).map(([k, l]) => bAct(l, 'sync-hist', 'ghost small', k)).join('');
    tabBody = panel('Historial de operaciones (' + ops.length + ')', opsTable(ops), '', '<div class="row">' + histBtns + '</div>');
  } else if (invTab === 'radar') {
    const intel = state.market[selectedSymbol];
    tabBody = '<div class="grid"><div class="span7">' + renderRadarPanel(false) + '</div>'
      + panel('Noticias de ' + esc(selectedSymbol), intel?.news?.length ? newsListHTML(intel.news) : compactEmpty('Sin noticias cargadas', 'Pulsa «Cargar noticias» para consultar titulares recientes de ' + esc(selectedSymbol) + '.'), 'span5', bAct('Cargar noticias', 'asset-intel', 'ghost small', selectedSymbol)) + '</div>';
  } else {
    tabBody = '<div class="grid">'
      + panel('Posiciones en cartera (' + list.length + ')', list.length ? list.map(holdingRow).join('') : compactEmpty('Cartera spot vacía', 'Importa un CSV o conecta un exchange.', bAct('Importar', 'import', 'small')), 'span7', '<span class="faint">' + (coverage >= 80 ? 'Coste FIFO ' + nf(coverage, 0) + '% · ' + money(gain, { sign: true, d: 0 }) : 'Coste parcial') + '</span>')
      + panel('Exposición por activo', dn.length ? exposureBoxHTML(dn, pm.total) : compactEmpty('Sin exposición', 'Añade activos para ver la distribución.'), 'span5', '<span class="faint">sin restar préstamos</span>') + '</div>';
  }

  const dersLbl = ders.length === 1 ? '1 derivado abierto' : ders.length + ' derivados abiertos';
  const tabBar = '<div class="tab-bar">' + segBtns('data-invtab', [['spot', 'Cartera Spot (' + list.length + ')'], ['derivs', 'Derivados (' + ders.length + ')'], ['ops', 'Operaciones (' + ops.length + ')'], ['radar', 'Radar y Noticias'], ['plan', 'Plan']], invTab) + '</div>';

  const marketHeader = invTab === 'spot'
    ? '<div class="market-terminal mb-16">' + marketChartDeck(selectedSymbol)
      + '<aside class="panel"><div class="module-title"><b>Seguimiento</b>' + bAct('+ Activo', 'add-watch', 'ghost small') + '</div><div class="watchlist-panel">' + wl.map(s => {
        const p = state.prices[s], eur = priceEUR(s), canRm = !!state.watchlist?.[s] && !list.some(x => x.asset === s);
        const rowBtn = '<button type="button" class="wl-row" data-select-sym="' + esc(s) + '" aria-current="' + (selectedSymbol === s) + '">' + assetAvatar(s, false, 'sm') + '<span class="wl-main"><b>' + esc(s) + '</b><small>' + esc(state.assets[s]?.name || { USDT: 'Tether', USDC: 'USD Coin' }[s] || CLASS_NAMES[assetCls(s)] || '') + '</small></span><span class="r"><b data-live-price="' + esc(s) + '">' + fmtAssetPrice(s, eur) + '</b><small data-live-chg="' + esc(s) + '" class="' + cls(p?.chg) + '">' + (p?.chg != null ? pct(p.chg) : '') + '</small></span></button>';
        return canRm ? '<div class="wl-item">' + rowBtn + '<button type="button" class="wl-rm" data-act="rm-watch" data-id="' + esc(s) + '" aria-label="Quitar ' + esc(s) + '" title="Quitar de seguimiento">×</button></div>' : rowBtn;
      }).join('') + '</div></aside></div>' : '';

  return head('Mercados', 'Cartera ' + money(total, { d: 0 }) + ' · ' + money(day, { sign: true, d: 0 }) + ' hoy · ' + (ders.length ? dersLbl + ' (' + money(ds.equityEUR, { d: 0 }) + ')' : 'sin derivados'), refreshBtn + primaryAct)
    + (invTab === 'spot' ? marketHeader + tabBar : tabBar) + tabBody;
}

// Pregunta en un toque si el beneficiario de una transferencia eres tú (traspaso entre tus cuentas, no gasto)
function selfTransferCalloutHTML(m) {
  if (typeof selfTransferCandidates !== 'function') return '';
  const c = selfTransferCandidates(m)[0]; if (!c) return '';
  return '<div class="callout info self-xfer mb-12"><div><b>¿«' + esc(fmtMerchant(c.name)) + '» eres tú?</b><small>' + c.n + (c.n === 1 ? ' transferencia' : ' transferencias') + ' a ese nombre suman ' + money(c.total, { d: 0 }) + ' en gastos. Si es una cuenta tuya (banco, exchange o bróker) es un traspaso: no debe contar como gasto.</small></div>'
    + '<div class="row">' + btn('Sí, soy yo', 'data-act="own-name-yes" data-name="' + esc(c.name) + '"', 'primary small') + btn('No', 'data-act="own-name-no" data-name="' + esc(c.name) + '"', 'ghost small') + '</div></div>';
}
// ===== 3. Movimientos (compartido + Escritorio) =====
let movLimit = 40;
// La lista devuelta puede ser la memorizada: no ordenarla ni modificarla
function filtered() { beginCalcBatch(); try { return filterTx(); } finally { endCalcBatch(); } }
function filterTx() {
  const q = filt.q.toLowerCase();
  const base = filt.m
    ? txMemo('txm:' + filt.m, () => (txIndex().month.get(filt.m) || []).slice().sort(byDateDesc))
    : filt.acc
      ? txMemo('txad:' + filt.acc, () => (txIndex().acc.get(filt.acc) || []).slice().sort(byDateDesc))
      : txByDate();
  if (!filt.day && !filt.cat && (!filt.acc || (!filt.m && filt.acc)) && !filt.type && !q) return base;
  return base.filter(t => (!filt.day || t.date === filt.day) && (!filt.cat || t.cat === filt.cat) && (!filt.acc || t.acc === filt.acc) && (!filt.type || (filt.type === 'out' ? t.amount < 0 && !isInternal(t) : filt.type === 'in' ? t.amount > 0 && !isInternal(t) : isInternal(t))) && (!q || (t.desc + ' ' + (t.note || '')).toLowerCase().includes(q)));
}
function buildMovsContext() {
  const months = txMemo('txMonths', () => [...txIndex().month.keys()].sort().reverse());
  if ((filt.m && !months.includes(filt.m)) || (!filt.m && !filt.all)) filt.m = months[0];
  const rows = filtered();
  const agg = txMemo('movAgg:' + (filt.m || '') + ':' + (filt.type || ''), () => {
    let inc = 0, exp = 0, intMoved = 0;
    const byCat = {};
    const src = filt.m ? (txIndex().month.get(filt.m) || []) : state.tx;
    for (let i = 0, len = src.length; i < len; i++) {
      const t = src[i];
      const a = txEur(t);
      if (a == null) continue;
      if (isInternal(t)) {
        if (a < 0) {
          intMoved -= a;
          if (filt.type === 'int') { const c = catById(t.cat).kind === 'internal' ? t.cat : 'interno'; byCat[c] = (byCat[c] || 0) - a; }
        }
        continue;
      }
      if (a > 0 && catById(t.cat).kind === 'income') inc += a;
      else if (a < 0) { exp -= a; if (filt.type !== 'int') byCat[t.cat] = (byCat[t.cat] || 0) - a; }
    }
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    return { inc, exp, intMoved, cats, maxCat: cats[0]?.[1] || 1 };
  });
  const { inc, exp, intMoved, cats, maxCat } = agg;
  const heroLbl = filt.type === 'in' ? 'Ingresado' : filt.type === 'int' ? 'Traspasos internos' : 'Gastado';
  const heroVal = filt.type === 'in' ? inc : filt.type === 'int' ? intMoved : exp;
  const catTot = filt.type === 'int' ? intMoved : exp;
  const prevM = filt.m ? monthAdd(filt.m, -1) : '', prevExp = prevM ? monthTotals(prevM, filt.m === monthKey(today()) ? prevM + '-' + today().slice(8) : '').exp : 0;
  const otrosCount = txMemo('otrosCount', () => state.tx.filter(t => t.cat === 'otros').length);
  const canReapply = otrosCount > 0 && txMemo('canReapply', () => state.tx.some(t => t.cat === 'otros' && categorize(t) !== 'otros'));
  const dupCount = txMemo('dupPairs', () => typeof findBankDuplicatePairs === 'function' ? findBankDuplicatePairs(state.tx).pairs.length : 0);
  const bankAccs = state.accounts.filter(a => a.kind === 'bank' || a.kind === 'cash');
  return { months, rows, inc, exp, intMoved, heroLbl, heroVal, catTot, cats, maxCat, prevExp, otrosCount, canReapply, dupCount, bankAccs };
}
function renderMovsListHTML(rows, isDesktop) {
  if (!rows.length) return '<div class="empty">Nada con estos filtros.' + (isDesktop ? '<div class="row mt-12 center">' + btn('Quitar filtros', 'data-act="clear-filt"', 'small') + '</div>' : btn('Limpiar', 'data-act="clear-filt"', 'small')) + '</div>';
  const lim = Math.max(isDesktop ? 100 : 40, movLimit);
  const slice = rows.slice(0, lim), curY = today().slice(0, 4);
  const byDay = {}; for (const t of slice) (byDay[t.date] = byDay[t.date] || []).push(t);
  return Object.entries(byDay).map(([d, ts]) => {
    const lbl = isDesktop
      ? fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: d.slice(0, 4) === curY ? undefined : 'numeric' })
      : fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
    return '<div class="day"><span>' + lbl + '</span><span class="num">' + money(sum(ts.map(t => t.amount)), { sign: true }) + '</span></div>' + ts.map(txItem).join('');
  }).join('') + (rows.length > lim ? '<div class="row center mt-12">' + btn('Mostrar más (' + (rows.length - lim) + ' restantes)', 'data-act="mov-more"', 'ghost small') + '</div>' : '');
}
// Piezas comunes de Movimientos: las usan la vista móvil y la de escritorio
const monthStripHTML = months => '<div class="months">' + months.map(m => '<button type="button" data-month="' + m + '" aria-pressed="' + (filt.m === m) + '">' + MONTHS[+m.slice(5) - 1] + (m.slice(0, 4) !== today().slice(0, 4) ? ' ' + m.slice(2, 4) : '') + '</button>').join('') + '<button type="button" data-month="" aria-pressed="' + (!filt.m) + '">Todo</button></div>';
const movTypeSegHTML = (clsName = '') => segBtns('data-ftype', [['', 'Todo'], ['out', 'Gastos'], ['in', 'Ingresos'], ['int', 'Internos']], filt.type, clsName);
const movViewSegHTML = cal => filt.m ? segBtns('data-movview', [['list', 'Barras'], ['cal', cal]], movView) : '';
const movSearchHTML = ph => '<div class="search mov-search">' + ico('search') + '<input type="search" id="f-q" value="' + esc(filt.q) + '" placeholder="' + ph + '" aria-label="Buscar"></div>';
const movAccSelHTML = (accs, clsName) => accs.length > 1 ? '<select id="f-acc" aria-label="Filtrar por cuenta" class="' + clsName + '"><option value="">Todas las cuentas</option>' + accs.map(a => '<option value="' + esc(a.id) + '"' + (filt.acc === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select>' : '';
const movCountHTML = rows => {
  const tot = filt.m ? (txIndex().month.get(filt.m) || []).length : state.tx.length;
  const filteredActive = !!(filt.q || filt.cat || filt.acc || filt.type || filt.day);
  return '<div id="mov-count" class="mov-count">' + (filteredActive ? rows.length + ' de ' + tot + ' movimientos' : rows.length + (rows.length === 1 ? ' movimiento' : ' movimientos')) + '</div>';
};
const movBadgesHTML = (extra = '') => {
  const h = (filt.cat ? '<button type="button" class="chip" aria-pressed="true" data-fcat="">' + esc(catById(filt.cat).name) + ' ×</button>' : '')
    + (filt.day ? '<button type="button" class="chip" aria-pressed="true" data-day="' + esc(filt.day) + '">Día ' + (+filt.day.slice(8)) + ' ×</button>' : '') + extra;
  return h ? '<div class="row mb-12">' + h + '</div>' : '';
};
const movCatsHTML = c => '<div class="module-title"><b>' + (filt.type === 'int' ? 'Traspasos por tipo' : 'Por categoría') + '</b>' + (filt.cat ? '<button type="button" class="link-btn" data-fcat="">Todas</button>' : '') + '</div>'
  + (c.cats.length ? c.cats.slice(0, 5).map(([k, v]) => catRow(k, v, c.maxCat, c.catTot, 'data-fcat="' + (filt.cat === k ? '' : k) + '"' + (filt.cat && filt.cat !== k ? ' style="opacity:.42"' : ''))).join('') : '<p class="muted">' + (filt.type === 'int' ? 'Sin traspasos entre tus cuentas.' : 'Sin gastos.') + '</p>');
const movVsPrevHTML = c => {
  if (!filt.m || !c.prevExp || filt.type === 'in' || filt.type === 'int') return '';
  const good = c.exp <= c.prevExp, pm = monthAdd(filt.m, -1);
  return '<div class="position-status mt-4"><span class="pill ' + (good ? 'up' : 'down') + '">' + (good ? '▼ ' : '▲ ') + nf(Math.abs((c.exp - c.prevExp) / c.prevExp * 100), 0, 0) + '\u00A0%</span><span>vs. ' + (narrow() ? MONTHS[+pm.slice(5) - 1] : monthLong(pm).split(' ')[0]) + ' (' + money(c.prevExp, { d: 0 }) + ')</span></div>';
};
const movDupHTML = n => n ? callout('<span><b>' + n + (n === 1 ? ' posible duplicado' : ' posibles duplicados') + '</b> por cambio de fecha bancaria.</span>' + bAct('Limpiar', 'dedupe-tx', 'primary small'), 'warn mb-12') : '';
function vMovsDesktop() {
  if (!state.tx.length) {
    return head('Movimientos', 'Ingresos, gastos, suscripciones y flujo mensual')
      + '<div class="panel"><div class="empty"><b>Aún no hay movimientos</b>Importa el extracto de tu banco o conecta Open Banking.<div class="row mt-12 center">' + bAct(ico('upload') + 'Importar extracto', 'import', 'primary') + bAct(ico('link') + 'Conectar banco', 'bank-connect') + '</div></div></div>';
  }
  const c = buildMovsContext(), { months, rows, inc, exp, heroLbl, heroVal, otrosCount, canReapply, dupCount, bankAccs } = c;
  const mName = filt.m ? monthLong(filt.m) : 'todo el historial', recs = recurring().slice(0, 5);
  return head('Movimientos', 'Actividad de ' + mName,
    (canReapply ? bAct('Reaplicar reglas', 'reapply-rules', 'ghost') : '')
    + (otrosCount ? bAct(ico('brain') + 'Clasificar ' + otrosCount, 'ai-cat', 'ghost') : '')
    + bAct(ico('upload') + 'Importar', 'import', 'ghost') + bAct(ico('plus') + 'Apuntar', 'quick', 'primary'))
    + '<div class="mb-16">' + monthStripHTML(months) + '</div>' + selfTransferCalloutHTML(filt.m) + '<div class="grid">'
    + '<section class="panel span8"><div class="mov-hero-head"><div><div class="faint mov-eyebrow">' + heroLbl + ' en ' + mName + '</div><div class="big mt-4">' + moneyBig(heroVal) + '</div>' + movVsPrevHTML(c) + '</div>'
    + '<div class="mov-hero-right"><div class="inline-metrics"><div><small>Ingresos</small><b class="up">' + money(inc, { d: 0 }) + '</b></div><div><small>Balance</small><b class="' + cls(inc - exp) + '">' + money(inc - exp, { sign: true, d: 0 }) + '</b></div></div>' + movViewSegHTML('Calendario') + '</div></div>'
    + (filt.m ? (movView === 'cal' ? spendCalendarHTML(filt.m) : svgDays(filt.m) + '<p class="note">' + (filt.day ? 'Día ' + (+filt.day.slice(8)) + ' seleccionado · toca otra vez para quitarlo' : 'Toca una barra para filtrar por día') + '</p>') : svgMonths(months.slice(0, 12).reverse())) + '</section>'
    + '<aside class="panel span4">' + movCatsHTML(c)
    + (recs.length ? '<div class="label">Gastos recurrentes</div>' + recs.map(r => { const rc = catById(r.cat); return '<div class="upcoming-line rec-line">' + catAvatar(rc, 'sm') + '<span><b>' + esc(fmtMerchant(r.name)) + '</b><small>' + esc(rc.name) + ' · ' + r.months + ' meses</small></span><strong>' + money(-r.amount, { d: 0 }) + '</strong></div>'; }).join('') : '') + '</aside>'
    + '<section class="panel span12"><div class="mov-filter-bar">' + movSearchHTML('Buscar comercio, persona, concepto…') + movAccSelHTML(bankAccs, 'mov-acc-sel') + movTypeSegHTML()
    + btn('CSV', 'data-act="export-tx-csv" title="Exportar movimientos filtrados"', 'ghost small') + '</div>' + movBadgesHTML() + movDupHTML(dupCount) + movCountHTML(rows) + '<div id="mov-list">' + renderMovsListHTML(rows, true) + '</div></section></div>';
}

// ===== 4. Cuentas y Detalle de Cuenta =====
function vAccountDetail(accId) {
  const a = accById(accId); if (!a) { activeAccId = ''; return vCuentasDesktop(); }
  const nw = netWorth(), valAcc = accValue(a, nw.rows), rows = nw.rows.filter(r => r.acc === a.id).sort((x, y) => y.eur - x.eur);
  const txs = txMemo('txad:' + a.id, () => (txIndex().acc.get(a.id) || []).slice().sort(byDateDesc));
  const ops = state.ledger.filter(l => l.acc === a.id).sort((x, y) => y.t.localeCompare(x.t));
  const ders = derivRows().filter(d => d.acc === a.id);
  const isCash = a.kind === 'bank' || a.kind === 'cash';
  const apiSyncTs = a.ebBalTs || state.apiBal[a.id]?.ts;
  const ebOpen = !!(a.kind === 'bank' && state.workerInfo?.openBanking);
  const ebRenew = a.ebUid && (a.ebLastError || (a.ebValidUntil && a.ebValidUntil <= addDays(today(), 14)));
  const isSan = instKey(a) === 'santander';
  const acts = bAct('← Todas', 'acc-back', 'ghost') + bAct('Editar', 'edit-acc', 'ghost', a.id)
    + (isCash
      ? (a.ebUid
        ? bAct(ico('sync') + 'Sincronizar', 'sync-banks', 'primary') + (ebRenew ? bAct('Renovar PSD2', 'bank-connect', 'ghost') : '') + bAct(ico('upload') + 'Importar extracto', 'import', 'ghost')
        : (ebOpen ? bAct(ico('bank') + 'Conectar Enable Banking', isSan ? 'eb-quick-santander' : 'bank-connect', 'primary') + bAct(ico('upload') + 'Importar extracto', 'import', 'ghost') : bAct(ico('upload') + 'Importar extracto', 'import', 'primary')))
      : (a.api ? bAct(ico('sync') + 'Sincronizar', 'refresh', 'primary') : bAct('+ Operación', 'add-op', 'primary')));

  const ebWarn = a.ebUid && a.ebValidUntil && a.ebValidUntil <= addDays(today(), 7) ? callout('Autorización PSD2 próxima a caducar o caducada (' + esc(a.ebValidUntil.slice(0, 10)) + '). ' + bAct('Renovar', 'bank-connect', 'small'), 'warn mt-12') : '';
  const ebErr = a.ebUid && a.ebLastError ? callout(esc(a.ebLastError) + ' ' + bAct('Reautorizar', isSan ? 'eb-quick-santander' : 'bank-connect', 'small'), 'err mt-12') : '';
  const ebExcelCallout = (a.kind === 'bank' && !a.ebUid && typeof hasUploadedBankExcel === 'function' && hasUploadedBankExcel(a.id))
    ? callout('Esta cuenta muestra datos de un Excel subido manualmente. ' + bAct('Eliminar Excel y usar solo Enable Banking', 'purge-bank-excel', 'small', a.id), 'warn mt-12')
    : (a.kind === 'bank' && !a.ebUid && a.ebPending)
      ? callout('Excel eliminado. Autoriza tu cuenta en Enable Banking para sincronizar saldo y movimientos en vivo. ' + bAct(isSan ? 'Autorizar Santander ahora' : 'Autorizar banco', isSan ? 'eb-quick-santander' : 'bank-connect', 'primary small'), 'info mt-12') : '';

  return head(esc(a.name), (KIND_NAMES[a.kind] || 'Cuenta') + (a.iban ? ' · •••• ' + esc(a.iban.slice(-4)) : '') + (a.address ? ' · ' + esc(a.address.slice(0, 10) + '…' + a.address.slice(-6)) : ''), acts)
    + '<div class="grid"><section class="panel span4"><div class="position-eyebrow">Saldo en cuenta</div><div class="position-value">' + moneyBig(valAcc) + '</div><div class="position-status">' + (a.ebUid ? tag('Open Banking PSD2', 'ok') : state.apiBal[a.id] ? tag('Sincronización API', 'ok') : tag('Manual / Importada')) + (apiSyncTs ? ' <small class="faint">' + fmtDate(new Date(apiSyncTs).toISOString().slice(0, 10)) + '</small>' : '') + '</div>'
    + ebErr + ebWarn + ebExcelCallout
    + (!isCash ? '<div class="label">Activos en cartera (' + rows.length + ')</div>' + (rows.length ? '<div class="kv">' + rows.map(r => '<dt>' + esc(r.asset) + ' <span class="faint">' + nf(r.qty, r.qty < 1 ? 6 : 2, 0) + '</span></dt><dd>' + money(r.eur, { d: 0 }) + '</dd>').join('') + '</div>' : '<p class="muted">Sin activos registrados.</p>') : '')
    + (ders.length ? '<div class="label">Derivados (' + ders.length + ')</div>' + ders.map(d => '<button type="button" class="upcoming-line rec-line acc-deriv-row" ' + (d.api ? 'data-select-sym="' + esc(d.markSym) + '"' : 'data-deriv="' + esc(d.id) + '"') + '>' + tag((d.side === 'short' ? 'Corto' : 'Largo') + (d.lev ? ' ' + d.lev + '×' : ''), d.side === 'short' ? 'err' : 'ok') + '<span><b>' + esc(d.instr) + '</b><small>Margen ' + money(d.marginEUR, { d: 0 }) + '</small></span><strong class="' + cls(d.pnlEUR) + '">' + money(d.pnlEUR, { sign: true }) + '</strong></button>').join('') : '')
    + (!isCash && state.apiBal[a.id] && !ops.length ? callout('Saldos en vivo por API. Importa tu historial CSV si necesitas coste FIFO.', 'info mt-12') : '') + '</section>'
    + panel(isCash ? 'Movimientos (' + txs.length + ')' : 'Operaciones registradas (' + ops.length + ')', isCash ? (txs.length ? txs.slice(0, 80).map(txItem).join('') + (txs.length > 80 ? '<p class="note trunc-note">Mostrando 80 de ' + txs.length + ' movimientos. Abre «Ver en Movimientos» para el historial completo.</p>' : '') : compactEmpty('Sin movimientos', 'Importa un extracto o apunta un gasto.')) : opsTable(ops, true), 'span8', isCash && txs.length ? '<button type="button" class="link-btn" ' + goMovs({ acc: a.id, all: true, m: '', type: '' }) + '>Ver en Movimientos</button>' : '')
    + '</div>';
}

const ACC_GROUPS = [['bank', 'Bancos'], ['cash', 'Efectivo'], ['exchange', 'Exchanges'], ['broker', 'Brókeres y fondos'], ['wallet', 'Monederos']];
function accGroupsHTML(nw, tpl) {
  return ACC_GROUPS.map(([k, t]) => {
    const accs = state.accounts.filter(a => a.kind === k).map(a => [a, accValue(a, nw.rows)]).sort((a, b) => b[1] - a[1]);
    return accs.length ? tpl(t, money(sum(accs.map(x => x[1])), { d: 0 }), accs.map(x => x[0])) : '';
  }).join('');
}
const hasAutoAccounts = () => workerEndpoints().length && state.accounts.some(a => a.api || a.ebUid || a.address);
function vCuentasDesktop() {
  if (activeAccId) return vAccountDetail(activeAccId);
  const nw = netWorth();
  if (!state.accounts.length) {
    return head('Cuentas', 'Conecta tus bancos, exchanges, brókeres y wallets.', bAct(ico('link') + 'Conectar', 'connect-hub', 'primary'))
      + '<div class="panel"><div class="empty"><b>Sin cuentas todavía</b>Pulsa «Conectar» para añadir Santander, KuCoin, Kraken, Revolut o cualquier wallet/bróker.</div></div>';
  }
  return head('Cuentas', state.accounts.length + ' cuentas · ' + money(nw.total, { d: 0 }),
    (hasAutoAccounts() ? btn(ico('sync'), 'data-act="refresh" aria-label="Sincronizar cuentas" title="Sincronizar cuentas"', 'ghost iconbtn') : '')
    + bAct(ico('plus') + 'Manual', 'add-acc', 'ghost') + bAct(ico('link') + 'Conectar', 'connect-hub', 'primary'))
    + accGroupsHTML(nw, (t, tot, accs) => '<div class="acc-group-head"><h2>' + t + '</h2><b class="num">' + tot + '</b></div><div class="cards-grid">' + accs.map(a => accCard(a, nw.rows)).join('') + '</div>');
}

// ===== 5. Presupuestos y Alertas de precio =====
function vGoalsDesktop() {
  const m = monthKey(today()), mt = monthTotals(m), avg = {};
  const prevMs = lastMonths(4).slice(0, 3).map(mm => monthTotals(mm)).filter(t => t.exp > 0), div = prevMs.length || 1;
  for (const t of prevMs) for (const [k, v] of Object.entries(t.byCat)) avg[k] = (avg[k] || 0) + v / div;
  const bRow = c => {
    const lim = state.budgets[c.id] || 0, g = mt.byCat[c.id] || 0, pp = lim ? g / lim * 100 : 0;
    return '<div class="budget-row"><div class="budget-info"><div class="budget-top">' + catAvatar(c, 'sm') + '<span class="budget-txt"><span class="budget-name">' + esc(c.name) + '</span><small class="faint num">' + nf(g, 0) + (lim ? ' de ' + nf(lim, 0) : '') + ' € · media ' + nf(avg[c.id] || 0, 0) + ' €</small></span></div>' + (lim ? '<div class="bar"><i style="width:' + Math.min(100, pp) + '%;background:' + (pp > 100 ? 'var(--down)' : pp > 85 ? 'var(--warn)' : 'var(--up)') + '"></i></div>' : '') + '</div><input type="number" min="0" step="5" data-budget="' + c.id + '" value="' + (lim || '') + '" placeholder="Sin límite" aria-label="Límite de ' + esc(c.name) + '"></div>';
  };
  const exp = CATS.filter(c => c.kind === 'expense'), used = c => state.budgets[c.id] || mt.byCat[c.id] || (avg[c.id] || 0) >= 1;
  const main = exp.filter(used).sort((a, b) => (state.budgets[b.id] ? 1 : 0) - (state.budgets[a.id] ? 1 : 0) || (mt.byCat[b.id] || avg[b.id] || 0) - (mt.byCat[a.id] || avg[a.id] || 0)), rest = exp.filter(c => !used(c));
  const paRows = (state.priceAlerts || []).length ? state.priceAlerts.map(pa => { const dDec = pa.target < 1 ? 4 : 2; return '<div class="decision-line' + (pa.active === false ? ' pa-paused' : '') + '"><b>' + esc(pa.sym) + ' ' + (pa.dir === 'above' ? '≥' : '≤') + ' ' + nf(pa.target, dDec) + ' € <span class="faint">(ahora ' + nf(priceEUR(pa.sym), dDec) + ' €' + (pa.active === false ? ' · pausada' : '') + ')</span></b><span class="row"><button type="button" class="link-btn" data-act="pa-toggle" data-id="' + esc(pa.id) + '">' + (pa.active === false ? 'Activar' : 'Pausar') + '</button><button type="button" class="pa-x" data-act="pa-del" data-id="' + esc(pa.id) + '" aria-label="Eliminar alerta">×</button></span></div>'; }).join('') : '<p class="muted">Sin alertas de precio configuradas.</p>';
  return head('Presupuestos y Alertas', 'Bolsillos de ahorro, alertas de precio y límites de gasto.', bAct(ico('plus') + 'Nuevo bolsillo', 'goal-new', 'primary'))
    + '<div class="grid">'
    + panel('Bolsillos de ahorro', (state.goals.length ? state.goals.map(goalRow).join('') : compactEmpty('Sin bolsillos creados', 'Separa dinero para un objetivo o colchón de emergencia.')) + '<div class="module-title mt-20"><b>Alertas de precio en directo</b>' + bAct('+ Nueva', 'add-price-alert', 'ghost small') + '</div>' + paRows, 'span6')
    + panel('Presupuestos de ' + monthLong(m).split(' ')[0], '<div class="list">' + main.map(bRow).join('') + (rest.length ? '<details class="budget-more"><summary>Otras categorías (' + rest.length + ')</summary>' + rest.map(bRow).join('') + '</details>' : '') + '</div>', 'span6', '<span class="faint">Media 3 meses</span>') + '</div>';
}

// ===== 6. Impuestos España =====
function vTax() {
  const years = [...new Set([...state.ledger.map(l => taxLocalDate(l.t).slice(0, 4)), ...state.derivs.filter(d => d.closeDate).map(d => taxLocalDate(d.closeDate).slice(0, 4))])].sort().reverse();
  const yNow = String(new Date().getFullYear()), year = String(state.settings.taxYear || (years.includes(String(+yNow - 1)) ? +yNow - 1 : years[0] || yNow));
  if (!state.ledger.length && !state.derivs.length) {
    return head('Impuestos', 'Cálculo FIFO orientativo (España) y Modelo 721.')
      + '<div class="panel"><div class="empty"><b>Sin operaciones de inversión</b>Importa el historial de KuCoin, Kraken o Binance para calcular tus ganancias FIFO.<div class="row mt-12 center">' + bAct(ico('upload') + 'Importar historial', 'import', 'primary') + '</div></div></div>';
  }
  const s = taxSummary(year, taxExtra), coins = byCoin(s.disp), gaps = s.r.gaps.filter(g => (g.d || taxLocalDate(g.t)).slice(0, 4) <= year);
  return head('Impuestos <span class="title-year">' + year + '</span>', 'Borrador orientativo de IRPF (España). No constituye asesoramiento fiscal.',
    '<label class="tax-year-label"><span>Ejercicio</span><select id="tax-year">' + [...new Set([...years, yNow])].sort().reverse().map(y => '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></label>'
    + btn(taxBusy ? 'Descargando…' : 'Recalcular precios', 'data-act="tax-prices"' + (taxBusy ? ' disabled' : ''), 'primary'))
    + '<div class="grid">'
    + (s.r.missingPrice.length ? callout('Faltan precios históricos de ' + esc(s.r.missingPrice.join(', ')) + '. Pulsa «Recalcular precios».', 'span12') : '')
    + panel('Resumen del ejercicio', '<div class="stats">'
      + statCard('Ganancias', money(s.gain, { d: 0 }), 'up') + statCard('Pérdidas', money(s.loss, { d: 0 }), 'down') + statCard('Derivados', money(s.der, { d: 0 }), cls(s.der))
      + statCard('Staking e intereses', money(s.rew, { d: 0 })) + statCard('Base del ahorro', money(s.base, { d: 0 })) + statCard('Cuota estimada', money(s.cuota, { d: 0 })) + '</div>'
      + fIn('tax-extra', 'Otras rentas del ahorro (dividendos, intereses…)', taxExtra || '', 'number', 'step="any" placeholder="0"', 'tax-extra-field')
      + '<p class="note">Tramos base del ahorro: 19% hasta 6.000 €, 21% hasta 50.000 €, 23% hasta 200.000 €, 27% hasta 300.000 € y 30% en adelante.</p>', 'span8')
    + panel('Borrador y Modelo 721', '<div class="row">' + bAct('Descargar CSV', 'tax-csv', 'primary') + bAct('Copiar resumen', 'tax-ai', 'ghost') + '</div>'
      + '<div class="mt-16"><div class="label mt-0">Modelo 721 (cripto extranjero)</div>' + (m721 && m721.year === year ? ('<p class="m-0">Saldo a 31/12 en exchanges extranjeros: <b>' + money(m721.total, { d: 0 }) + '</b>. ' + (m721.total > 50000 ? tag('Supera 50.000 €', 'err') : tag('No supera 50.000 €', 'ok')) + '</p>') : bAct('Comprobar 721', 'tax-721', 'small')) + '</div>', 'span4')
    + panel('Por moneda', (coins.length ? tblHTML([['Moneda'], ['Contraprestación'], ['Ventas', 'r'], ['Transmisión', 'r'], ['Adquisición', 'r'], ['Resultado', 'r']], coins.map(c => '<tr><td><b>' + esc(c.asset) + '</b></td><td>' + (c.contra === 'fiat' ? 'Fiat' : 'Otra cripto') + '</td><td class="r">' + c.n + '</td><td class="r">' + money(c.proceeds) + '</td><td class="r">' + money(c.cost) + '</td><td class="r ' + cls(c.gain) + '"><b>' + money(c.gain, { sign: true }) + '</b></td></tr>').join('')) : '<p class="muted">Sin ventas ni permutas en ' + year + '.</p>')
      + (s.disp.length ? '<details class="mt-12"><summary>Ver cada operación (' + s.disp.length + ')</summary>' + tblHTML([['Fecha'], ['Moneda'], ['Cantidad', 'r'], ['Transmisión', 'r'], ['Adquisición', 'r'], ['Resultado', 'r']], s.disp.map(d => '<tr><td class="num">' + (d.d || taxLocalDate(d.t)) + '</td><td>' + esc(d.asset) + (d.missing ? ' ' + tag('sin coste', 'warn') : '') + '</td><td class="r">' + nf(d.qty, 8, 0) + '</td><td class="r">' + nf(d.proceeds) + '</td><td class="r">' + nf(d.cost) + '</td><td class="r ' + cls(d.gain) + '">' + nf(d.gain) + '</td></tr>').join('')) + '</details>' : ''), 'span12')
    + panel('Completar datos (' + gaps.length + ')', gaps.length ? tblHTML([['Fecha'], ['Detalle'], ['Moneda'], ['Cantidad', 'r'], ['Coste en €', 'r']], gaps.slice(0, 100).map(g => '<tr><td class="num">' + esc(g.d || taxLocalDate(g.t)) + '</td><td>' + (g.type === 'deposito' ? 'Depósito sin coste' : 'Venta sin compra previa') + '</td><td>' + esc(g.asset) + '</td><td class="r">' + nf(g.qty, 8, 0) + '</td><td class="r">' + (g.type === 'deposito' ? '<input type="number" step="any" data-cost="' + esc(g.id) + '" value="' + (state.costs[g.id] ?? '') + '" class="tax-cost-in" placeholder="€">' : '<span class="faint">importa compra</span>') + '</td></tr>').join('')) : '<p class="muted">No falta ningún dato de compra.</p>', 'span12') + '</div>';
}

// ===== 7. Copiloto Studio (Escritorio) =====
const chatLogHTML = (th, title, sub) => '<div class="ai-messages">' + (th.msgs.length ? th.msgs.map(renderAIMsgHTML).join('') : '<div class="empty ai-empty"><b>' + title + '</b><p class="note">' + sub + '</p></div>') + (aiChatBusy ? '<div class="ai-msg assistant">Pensando…</div>' : '') + '</div>';
const chatAsksHTML = (th, asks, extra = '') => th.msgs.length ? '' : '<div class="ai-suggestions">' + extra + asks.map(([q, t]) => '<button type="button" class="chip" data-chat-ask="' + q + '">' + t + '</button>').join('') + '</div>';
function vCopilotDesktop() {
  const th = getActiveChat(), prov = state.settings.aiProvider === 'local' ? 'Modo local (sin API)' : state.settings.worker ? 'Gemini conectado' : 'Modo local automático';
  const presetBtn = (k, t) => '<button type="button" class="ai-preset" data-act="ai-run" data-id="' + k + '"><span>' + t + '</span><span>→</span></button>';
  const has = th.msgs.length > 0;
  return head('Copiloto', 'Consultas privadas sobre tus cuentas, cartera, derivados y gastos.', (has ? btn(ico('plus') + 'Nuevo chat', 'data-act="ai-new-chat"', 'primary') : '') + btn(ico('gear') + 'Configurar', 'data-go="ajustes"', 'ghost'))
    + '<div class="ai-studio"><aside class="ai-sidebar">'
    + '<div class="ai-prov-line"><span class="dot ' + (state.settings.worker && state.settings.aiProvider !== 'local' ? 'ok' : '') + '"></span><span>' + esc(prov) + '</span></div>'
    + '<div class="label mt-8">Conversaciones</div>'
    + state.aiChats.slice(0, 8).map(c => '<div class="ai-thread-row"><button type="button" class="ai-thread" data-chat-id="' + esc(c.id) + '" aria-current="' + (c.id === th.id) + '">' + esc(c.title || 'Chat') + '</button>' + (state.aiChats.length > 1 || c.msgs.length ? '<button type="button" class="ai-thread-del" data-act="ai-del-chat" data-id="' + esc(c.id) + '" aria-label="Borrar conversación" title="Borrar">×</button>' : '') + '</div>').join('')
    + '<div class="label">Análisis rápidos</div>'
    + presetBtn('brief', 'Posición hoy') + presetBtn('portfolio', 'Cartera y derivados') + presetBtn('spend', 'Análisis de gasto') + presetBtn('risk', 'Riesgos 30 días')
    + '</aside><section class="ai-chat-main">'
    + chatLogHTML(th, '¿Qué quieres analizar hoy?', 'Puedo revisar tus posiciones abiertas, márgenes de derivados, liquidaciones o gastos. La IA no opera ni garantiza beneficios.')
    + chatAsksHTML(th, [['¿Qué posiciones tengo abiertas ahora y cuál es mi riesgo de liquidación?', 'Posiciones y liquidación'], ['¿En qué estoy gastando más este mes y cuánto puedo gastar al día?', 'Gastos este mes'], ['¿Qué riesgos principales ves en mi patrimonio y cartera?', 'Consejos de riesgo']])
    + '<form class="ai-composer" data-chat-form><input type="text" placeholder="Escribe tu pregunta sobre tus finanzas…" aria-label="Escribe tu pregunta"><button class="btn primary" type="submit">' + ico('send') + 'Enviar</button></form>'
    + '</section></div>';
}

// ===== 8. Ajustes =====
const WORKER_STEPS = ['Entra en <b>dash.cloudflare.com</b> → Workers y Pages.', 'Abre tu Worker <code>finanzas</code> → <b>Edit code</b>, pega el contenido de <code>worker.js</code> (w6) y pulsa <b>Deploy</b>.', 'Conserva el KV enlazado como <code>CAUDAL</code> y el secreto <code>TOKEN</code>.', 'En <b>Settings → Variables and Secrets</b> comprueba <code>ALLOWED_ORIGIN</code> con <code>' + location.origin + '</code> (sin barra final).', 'Añade como secretos tus claves de solo lectura: KuCoin (<code>KUCOIN_KEY</code>, <code>KUCOIN_SECRET</code>, <code>KUCOIN_PASSPHRASE</code>), Kraken (<code>KRAKEN_KEY</code>, <code>KRAKEN_SECRET</code>) y <code>GEMINI_API_KEY</code>.', 'Pulsa <b>Guardar y probar</b> aquí debajo para confirmar <b>w6</b>.'];
function vAjustes() {
  const s = state.settings, on = (s.worker || s.workerFallback || (s.workerMirrors && s.workerMirrors.length)) && s.token;
  const seg = (k, opts) => '<div class="seg">' + opts.map(([v, n]) => '<button type="button" data-set="' + k + '" data-val="' + v + '" aria-pressed="' + (s[k] === v) + '">' + n + '</button>').join('') + '</div>';
  const sRow = (t, sub, ctrl, extra = '') => '<div class="settings-row' + extra + '"><span><b>' + t + '</b><small>' + sub + '</small></span>' + ctrl + '</div>';
  return head('Ajustes', '') + '<div class="grid">'
    + panel('Apariencia y privacidad', '<div class="settings-stack">'
      + sRow('Tema', 'Oscuro, claro o según dispositivo', seg('theme', [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']]))
      + sRow('Moneda visible', 'No modifica los datos reales', seg('show', [['EUR', '€'], ['USD', '$'], ['BTC', 'BTC']]))
      + sRow('Privacidad rápida', 'Difumina importes y saldos', seg('hide', [[false, 'Visible'], [true, 'Oculto']]))
      + sRow('Aviso saldo bajo (€)', 'Alerta por cuenta bancaria', '<input type="number" id="set-low" value="' + (s.lowBal ?? 100) + '" class="set-low-in">')
      + sRow('Tus nombres como titular', 'Las transferencias a o desde estos nombres son traspasos entre tus cuentas (no cuentan como gasto ni ingreso). Separa con comas.', '<span class="row"><input type="text" id="set-own-names" value="' + esc(s.ownNames || '') + '" placeholder="Nombre Apellido1 Apellido2" autocomplete="off">' + bAct('Guardar', 'own-names-save', 'small') + '</span>')
      + '</div>', 'span5')
    + panel('Sincronización entre dispositivos', '<p data-syncstate class="muted mt-0"></p>'
      + ((s.sync && (state.syncError || syncState === 'err')) ? callout('<b>Sincronización detenida:</b> ' + esc(state.syncError || 'No se pudo conectar con tu servidor.') + '<div class="row mt-8">' + bAct('Reintentar ahora', 'sync-now', 'small') + '</div>', 'err mb-12') : '')
      + (!on ? '<p class="muted">Conecta primero tu servidor gratuito debajo para sincronizar tus datos cifrados entre ordenador y móvil.</p>' : s.sync ? '<p>Tus datos se cifran en este dispositivo con tu clave privada antes de guardarse en la nube.</p><div class="row">' + bAct('Vincular con QR', 'pair', 'primary', 'qr') + bAct('Copiar enlace', 'pair', '', 'copy') + (navigator.share ? bAct('Enviar enlace', 'pair', '', 'share') : '') + bAct('Sincronizar ahora', 'sync-now', 'ghost') + bAct('Desactivar', 'sync-off', 'ghost small') + '</div><p class="note">El QR y el enlace contienen tu clave de descifrado: compártelo solo contigo.</p>' : '<p>Activa la sincronización cifrada para ver lo mismo en PC y móvil en tiempo real.</p>' + bAct('Activar sincronización', 'sync-on', 'primary'))
      + (on ? sRow('Avisos con la app cerrada', 'Precios, riesgo de liquidación, saldo bajo y cargos previstos. Al activarlos, tu servidor guarda (cifrado con su clave) lo justo para comprobarlo: activos, precios de aviso, nombres de cuentas y comercios.', s.pushOn ? '<span class="row">' + bAct('Probar', 'push-test', 'ghost small') + bAct('Desactivar', 'push', 'small', 'off') + '</span>' : bAct(ico('bell') + 'Activar', 'push', 'small', 'on'), ' mt-16') : ''), 'span7')
    + '<section class="span12"><details class="settings-group"' + (on && state.workerInfo?.version === 'w6' ? '' : ' open') + '><summary>Conexiones automáticas: Bancos PSD2, KuCoin y Kraken</summary><div class="settings-body"><p class="muted">Servidor personal gratuito en Cloudflare Workers para sincronizar PC/móvil, leer tus exchanges, bancos y conectar Gemini IA sin coste.</p>'
    + '<div class="form">' + fIn('set-worker', 'Dirección del Worker', s.worker, 'url', 'placeholder="https://finanzas.tu-nombre.workers.dev"') + fIn('set-worker-fallback', 'URL de respaldo (anti-bloqueos)', s.workerFallback || '', 'url', 'placeholder="https://tu-respaldo.netlify.app"') + fIn('set-token', 'Código TOKEN', '', 'password', 'autocomplete="new-password" placeholder="' + (s.token ? 'Guardado · déjalo vacío para conservarlo' : 'Pega o genera uno nuevo') + '"') + '</div>'
    + '<p class="note"><b>Si aparece HTTP 403:</b> en Cloudflare, <code>ALLOWED_ORIGIN</code> debe ser exactamente <code>' + location.origin + '</code> (sin barra final). El TOKEN nunca se muestra por seguridad.</p>'
    + '<div class="row mt-12">' + bAct('Guardar y probar', 'worker-test', 'primary') + bAct('Generar TOKEN', 'gen-token') + bAct('Copiar TOKEN', 'copy-token', 'ghost') + bAct('Copiar worker.js', 'copy-worker', 'ghost') + '</div>'
    + '<div id="worker-res" class="mt-12">' + (state.workerInfo ? workerInfoHTML(state.workerInfo) : '') + '</div>'
    + '<details class="mt-12"><summary><b>Guía rápida de secretos (solo lectura)</b></summary><ol class="steps mt-12">' + WORKER_STEPS.map(x => '<li><div>' + x + '</div></li>').join('') + '</ol>'
    + '<div class="kv mt-12"><dt>KuCoin (Spot + Futuros)</dt><dd><code>KUCOIN_KEY</code> + <code>KUCOIN_SECRET</code> + <code>KUCOIN_PASSPHRASE</code></dd><dt>Kraken Spot</dt><dd><code>KRAKEN_KEY</code> + <code>KRAKEN_SECRET</code></dd><dt>Kraken Futures</dt><dd><code>KRAKEN_FUTURES_KEY</code> + <code>KRAKEN_FUTURES_SECRET</code></dd><dt>Binance / OKX / Bybit</dt><dd><code>BINANCE_KEY/SECRET</code> · <code>OKX_*</code> · <code>BYBIT_*</code></dd><dt>Bancos PSD2 (Enable Banking)</dt><dd><code>ENABLE_BANKING_APP_ID</code> + <code>ENABLE_BANKING_PRIVATE_KEY</code></dd></div></details></div></details></section>'
    + panel('Copiloto Gemini IA',
      (/^gemini-(1\.|2\.0|2\.5-flash-lite)/i.test(s.aiModel || '') ? callout('El modelo guardado (<code>' + esc(s.aiModel) + '</code>) está retirado o limitado. ' + bAct('Usar automático', 'ai-model-reset', 'small'), 'warn mb-10') : '')
      + '<details class="mb-10"><summary class="faint" style="cursor:pointer;font-size:12.5px">Cómo activar Gemini gratis</summary><p class="note">' + (on ? 'Guarda tu clave gratuita de Google AI Studio como secreto <code>GEMINI_API_KEY</code> en Cloudflare o en la Bóveda inferior.' : 'Funciona gratis en modo local sin configurar nada, y mejora con Gemini añadiendo <code>GEMINI_API_KEY</code> en tu Worker.') + '</p></details>'
      + '<div class="form">' + fSel('set-ai-provider', 'Proveedor', [['auto', 'Automático (Gemini primero)'], ['local', 'Local · sin API'], ['gemini', 'Gemini'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['custom', 'Compatible OpenAI']], s.aiProvider)
      + fIn('set-ai-model', 'Modelo opcional', s.aiModel || '', 'text', 'placeholder="gemini-3.5-flash-lite"')
      + fIn('vc-gemini-key', 'Clave Gemini en Bóveda (opcional)', '', 'password', 'autocomplete="new-password" placeholder="AIza... (se cifra en tu Worker)"')
      + fField('', '<input type="checkbox" id="set-ai-details"' + (s.aiShareDetails ? ' checked' : '') + '><span>Permitir enviar los últimos 30 movimientos (comercio, fecha, importe y categoría).</span>', 'wide row') + '</div><div class="row mt-12">' + bAct('Guardar IA', 'ai-settings', 'primary') + bAct('Guardar clave en Bóveda', 'vault-save-gemini', 'small') + btn('Abrir Copiloto', 'data-go="copiloto"', 'ghost') + '</div>', 'span7')
    + panel('Instalación y copias de seguridad', '<p class="note mt-0">App: <b>' + ({ instalada: 'Instalada', disponible: 'Lista para instalar', navegador: 'Navegador web' }[installState()]) + '</b> · Copias locales: <b>' + backupInfo().count + ' / 7</b></p><div class="row mt-12">' + bAct(ico('install') + 'Instalar app', 'install', 'small') + bAct('Descargar copia', 'export', 'small') + bAct('Recuperar copia', 'backup-restore', 'small') + bAct('Historial nube (30 d)', 'cloud-backups', 'small') + bAct('Actualizar caché', 'repair-pwa', 'ghost small') + '</div>'
      + '<div class="wipe-row"><span class="faint">Reiniciar este dispositivo</span>' + bAct('Borrar todos los datos', 'wipe', 'danger small') + '</div>'
      + (state.rules.length ? '<div class="label">Reglas aprendidas (' + state.rules.length + ')</div><div class="rules-scroll">' + state.rules.map((r, i) => '<div class="decision-line"><b>' + esc(r.match) + ' → ' + esc(catById(r.cat).name) + '</b><button type="button" data-act="rule-del" data-id="' + i + '">×</button></div>').join('') + '</div>' : ''), 'span5')
    + '</div>';
}
