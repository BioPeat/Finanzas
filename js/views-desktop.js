// ===== Vistas de Escritorio (Editorial Ledger) y componentes compartidos =====
"use strict";

const btn = (txt, attrs, clsName = '') => '<button type="button" class="btn ' + clsName + '" ' + attrs + '>' + txt + '</button>';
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
      return '<div class="alert-item alert-row lvl-' + esc(x.lvl) + ' is-' + esc(x.lvl) + '"><span class="al-ico">' + ico(x.lvl === 'err' ? 'alert' : x.lvl === 'ok' ? 'check' : 'bell') + '</span>'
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
  if (noShort) {
    const first = range === '1M'
      ? '<div class="change-cell"><small>Últimas 24 h</small><b>Sin variación</b><span>sin cambios netos</span></div>'
      : changeCell(7, 'Últimos 7 días');
    const second = range === '1M'
      ? '<div class="change-cell"><small>Últimos 7 días</small><b>Sin variación</b><span>sin cambios netos</span></div>'
      : changeCell(30, '30 días');
    const cells = [first, second].filter(Boolean);
    return cells.length ? '<' + tag + ' class="change-grid' + (cells.length === 1 ? ' cols-1' : ' cols-2') + '"' + (attrs ? ' ' + attrs : '') + '>' + cells.join('') + '</' + tag + '>' : '';
  }
  const cell1 = changeCell(1, 'Últimas 24 h');
  const cell2 = range === '1S' ? changeCell(30, '30 días') : changeCell(7, '7 días');
  let cell3 = '';
  if (range !== '1M' && range !== '1S') cell3 = changeCell(30, '30 días');
  else if (c180 && (!c30 || c180.from !== c30.from)) cell3 = changeCell(180, '6 meses');
  else {
    const inv = investmentSummary();
    cell3 = inv.cost > 0
      ? '<div class="change-cell"><small>Plusvalía FIFO</small><b class="' + cls(inv.gain) + '">' + money(inv.gain, { sign: true, d: 0 }) + '</b><span class="' + cls(inv.pct || 0) + '">' + (inv.pct != null ? pct(inv.pct) : 'coste base') + '</span></div>'
      : changeCell(180, '6 meses');
  }
  const cells = [cell1, cell2, cell3].filter(Boolean);
  if (!cells.length) return '';
  return '<' + tag + ' class="change-grid' + (cells.length === 2 ? ' cols-2' : cells.length === 1 ? ' cols-1' : '') + '"' + (attrs ? ' ' + attrs : '') + '>' + cells.join('') + '</' + tag + '>';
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
  return '<button class="item" type="button" data-tx="' + t.id + '">'
    + catAvatar(c)
    + '<span class="item-main"><b>' + esc(fmtMerchant(mer)) + '</b><small>' + esc(c.name) + (multiBank ? ' · ' + esc(accName(t.acc)) : '') + '</small></span>'
    + '<span class="item-amt"><span class="amt ' + (incoming ? 'up' : '') + '">' + money(t.amount, { sign: true }) + '</span>'
    + '<small class="faint num tx-bal">' + (t.bal != null ? '<span class="money">' + nf(t.bal) + ' €</span>' : '') + '</small></span></button>';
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
  return '<div class="goal" data-goal="' + g.id + '"><span class="ring" style="--p:' + pc.toFixed(0) + '" data-l="' + nf(pc, 0, 0) + '%"></span><div class="goal-body"><b>' + esc(g.name) + '</b><div class="faint goal-sub">' + money(saved, { d: 0 }) + ' de ' + money(g.target, { d: 0 }) + (left > 0 && months ? ' · ' + money(left / months, { d: 0 }) + '/mes hasta ' + fmtDate(g.date, { month: 'short', year: 'numeric' }) : left <= 0 ? ' · conseguido' : '') + '</div></div></div>';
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
  const lastTx = (a.kind === 'bank' || a.kind === 'cash') ? (accTxAsc(a.id).at(-1)?.date || '') : '';
  const ik = instKey(a), auto = !!(state.apiBal[a.id] || a.ebUid);
  const syncTs = a.ebBalTs || state.apiBal[a.id]?.ts || 0;
  const ebExp = a.ebUid && a.ebValidUntil && a.ebValidUntil <= addDays(today(), 7);
  const apiErr = (state.apiErrors || []).some(e => String(e).startsWith(a.name + ':'));
  const tagHTML = (a.ebUid && a.ebLastError) || apiErr ? '<span class="tag err">revisar</span>'
    : ebExp ? '<span class="tag warn">renovar</span>'
    : (a.ebPending && !a.ebUid) ? '<span class="tag warn">conectar PSD2</span>'
    : auto ? '<span class="live-tag" title="Se actualiza solo">' + (syncTs ? ago(syncTs) : 'en vivo') + '</span>'
    : '<span class="tag">' + esc(KIND_NAMES[a.kind] || '') + '</span>';
  const sub = (a.ebPending && !a.ebUid) ? 'Autorizar en Enable Banking' : (a.ebUid && a.ebLastError) ? 'Error PSD2 · toca para ver' : apiErr ? 'Sin conexión · último dato guardado' : (iban4 && !hasIbanInName) ? '•••• ' + iban4 : a.address ? a.address.slice(0, 6) + '…' + a.address.slice(-4) : n ? n + ' ' + (n === 1 ? 'activo' : 'activos') : lastTx ? 'Últ. mov. ' + fmtDate(lastTx, { day: 'numeric', month: 'short' }) : auto ? 'Sin activos' : 'Saldo manual';
  return { v, ik, tagHTML, sub };
}
function accCard(a, rows) {
  const { v, ik, tagHTML, sub } = accMeta(a, rows);
  return '<button type="button" class="acard k-' + a.kind + (ik ? ' inst-' + ik : '') + '" data-acc="' + a.id + '">'
    + '<span class="top"><span class="acc-title">' + accAvatar(a, 'sm') + '<span>' + esc(a.name) + '</span></span>' + tagHTML + '</span>'
    + '<span class="acc-bottom"><span class="val" data-live-acc="' + a.id + '">' + money(v, { d: 0 }) + '</span><span class="sub">' + esc(sub) + '</span></span></button>';
}
function accRow(a, rows) {
  const { v, tagHTML, sub } = accMeta(a, rows);
  return '<button type="button" class="acc-row" data-acc="' + a.id + '">' + accAvatar(a)
    + '<span class="acc-row-main"><b>' + esc(a.name) + '</b><small>' + esc(sub) + '</small></span>'
    + '<span class="acc-row-r"><strong data-live-acc="' + a.id + '">' + money(v, { d: 0 }) + '</strong>' + tagHTML + '</span></button>';
}
function derivCardHTML(d) {
  const col = d.riskLevel === 'danger' ? 'var(--down)' : d.riskLevel === 'warn' ? 'var(--warn)' : 'var(--up)';
  const meterW = d.liqDistPct == null ? 0 : Math.min(100, Math.max(8, 100 - d.liqDistPct * 2));
  const qUnit = d.quote === 'EUR' ? '\u00A0€' : d.quote === 'USDT' ? '\u00A0USDT' : '\u00A0$';
  const typeTag = d.isSpotMargin ? '<span class="tag brand">Spot Margin</span>' : '<span class="tag ' + (d.side === 'short' ? 'err' : 'ok') + '">' + (d.side === 'short' ? 'Corto' : 'Largo') + (d.lev ? ' ' + d.lev + '×' : '') + '</span>';
  const levTag = d.isSpotMargin && d.lev ? '<span class="tag">' + nf(d.lev, 2) + '×</span>' : '';
  return '<article class="deriv-card">'
    + '<div class="deriv-head"><div class="deriv-title">' + assetAvatar(d.markSym || d.instr, false, 'sm') + '<b>' + esc(d.instr) + '</b>' + typeTag + levTag + '<span class="tag">' + esc(EXCH[d.exchange] || d.exchange || d.type || 'manual') + '</span></div>'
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
    + '<div class="row">' + (d.isSpotMargin ? btn('Ver en Plan', 'data-go="inversiones" data-inv-plan="1"', 'small') : (d.api ? '' : btn('Editar', 'data-deriv="' + esc(d.id) + '"', 'small') + btn('Cerrar', 'data-act="dv-close" data-id="' + esc(d.id) + '"', 'small'))) + btn(ico('candles') + 'Gráfico', 'data-deriv-chart="' + esc(d.markSym) + '"', 'ghost small') + '</div>'
    + (EXCH[d.exchange] || ['okx', 'okx_eth', 'kucoin', 'kraken', 'kraken_futures', 'binance', 'bybit'].includes(d.exchange)
      ? (() => {
        const lk = exchangeTradeLink(d.exchange, d.instr, d.type);
        const lbl = String(EXCH[d.exchange] || d.exchange).split(' ')[0];
        const tip = lk.isAppIntent ? 'Abrir en la app ' + lbl + ' (o web si no está instalada)' : 'Abrir en ' + lbl;
        return '<a class="btn ghost small" ' + lk.attrs + ' title="' + esc(tip) + '">' + esc(lbl) + ' ' + ico('ext') + '</a>';
      })()
      : '')
    + '</div></article>';
}
const OPK = { trade: 'Compra/venta', deposit: 'Depósito', withdraw: 'Retirada', fee: 'Comisión', reward: 'Recompensa', move: 'Interno', deriv: 'Derivados', other: 'Otro' };
function opsTable(ops, hideAcc = false) {
  if (!ops.length) return compactEmpty('Sin operaciones registradas', 'Importa el historial de KuCoin/Kraken o añade una operación.', btn('Añadir operación', 'data-act="add-op"', 'small'));
  return '<div class="scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Tipo</th><th>Activo</th><th class="r">Cambio</th>' + (hideAcc ? '' : '<th class="hide-m">Cuenta</th>') + '<th class="hide-m">Detalle</th></tr></thead><tbody>'
    + ops.slice(0, 250).map(l => '<tr data-open data-op="' + l.id + '"><td class="num">' + l.t.slice(0, 16) + '</td><td>' + (OPK[l.kind] || l.kind) + '</td><td><b>' + esc(l.asset) + '</b></td><td class="r ' + cls(l.change) + '">' + (l.change > 0 ? '+' : '') + nf(l.change, 8, 0) + (l.asset === 'EUR' ? ' €' : '') + '</td>' + (hideAcc ? '' : '<td class="hide-m">' + esc(accName(l.acc)) + '</td>') + '<td class="hide-m faint">' + esc(l.note || '') + '</td></tr>').join('') + '</tbody></table></div>';
}
function invDonut(list) {
  const pos = list.filter(x => x.eur > 0), top = pos.slice(0, 6).map(x => [x.asset, x.eur, assetColor(x.asset), x.asset]);
  if (pos.length > 6) top.push(['_o', sum(pos.slice(6).map(x => x.eur)), 'var(--c8)', 'Resto']);
  return top;
}
function workerInfoHTML(i) {
  if (i.error) return '<div class="callout err">' + esc(i.error) + '</div>';
  const ex = Object.entries(i.exchanges || {});
  const viaBackup = typeof activeWorkerBase === 'string' && activeWorkerBase && typeof normBase === 'function' && normBase(state.settings.worker) && activeWorkerBase !== normBase(state.settings.worker);
  return '<div class="callout ok">Worker conectado' + (i.version ? ' · <b>' + esc(i.version) + '</b>' : '') + (viaBackup ? ' · <span class="tag">conectado vía respaldo</span>' : '') + (i.kv ? ' · copia cifrada lista' : ' · <b>falta enlazar el KV «CAUDAL»</b>')
    + (i.openBanking ? ' · Open Banking PSD2 activo' : '')
    + '<br>' + (ex.length ? 'Exchanges: ' + ex.map(([k, v]) => (EXCH[k] || k) + (v ? ' ✓' : ' (sin claves)')).join(' · ') : '') + '</div>';
}
function onboarding() {
  const has = x => x ? ' class="done"' : '';
  return '<div class="grid"><section class="panel span7"><h2>Empieza en 3 pasos</h2><ol class="steps">'
    + '<li' + has(state.tx.length) + '><div><b>Importa o conecta tu banco.</b><br><span class="muted">Santander (Excel/CSV), Revolut, o conexión PSD2 automática.</span><div class="row mt-10">' + btn(ico('upload') + 'Importar archivo', 'data-act="import"', 'primary') + btn(ico('link') + 'Conectar cuentas', 'data-act="connect-hub"') + '</div></div></li>'
    + '<li' + has(state.settings.worker) + '><div><b>Conecta KuCoin, Kraken y Gemini IA.</b><br><span class="muted">Saldos spot, futuros perpetuos, velas en directo e IA conversacional con coste 0 €.</span><div class="row mt-10">' + btn('Configurar Worker', 'data-go="ajustes"') + '</div></div></li>'
    + '<li' + has(state.settings.sync) + '><div><b>Sincroniza ordenador y móvil.</b><br><span class="muted">Los mismos datos cifrados de extremo a extremo entre todos tus dispositivos.</span></div></li></ol></section>'
    + '<section class="panel span5"><h2>Arrastra aquí tus extractos</h2><div class="drop" id="drop" data-act="import">' + ico('upload', 'class="drop-ico"') + '<b>Excel, CSV, OFX, QIF o captura de pantalla</b><span class="faint">Santander, Revolut, KuCoin, Kraken, Binance, Trade Republic…</span></div><p class="note">Todo se procesa primero en tu navegador. Si el formato no es estándar, Gemini IA puede extraerlo automáticamente.</p></section></div>';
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
  const prevM = monthAdd(m, -1), prevMt = monthTotals(prevM);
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
      return '<button type="button" class="flow-cat-row" data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ cat: k, m, type: 'out' })) + '\'>'
        + '<span class="flow-cat-name">' + catAvatar(c, 'xs') + '<span>' + esc(c.name) + '</span></span>'
        + '<span class="flow-cat-val"><b>' + money(v, { d: 0 }) + '</b><small>' + p + '%</small></span>'
        + '</button>';
    }).join('')
    + (otrosBig ? '<button type="button" class="flow-otros-hint" data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ cat: 'otros', m, type: 'out' })) + '\'>Mucho en «Otros gastos» (' + money(otrosVal, { d: 0 }) + '): toca para revisar o clasificar →</button>' : '')
    + '</div>'
    : '';

  const curM = monthKey(today());
  const nextM = monthAdd(m, 1);
  const canNext = nextM <= curM;
  const upSlice = up.slice(0, 2);
  const tag = isMobile ? 'section' : 'aside';
  const clsWrap = isMobile ? 'panel flow-card' : 'panel span4 hero-flow flow-card';

  return '<' + tag + ' class="' + clsWrap + '">'
    + '<div class="module-title"><div class="flow-month-nav"><button type="button" class="flow-m-btn" data-flow-month="' + esc(prevM) + '" aria-label="Mes anterior">‹</button><b>Flujo de ' + esc(monthCap) + '</b>' + (canNext ? '<button type="button" class="flow-m-btn" data-flow-month="' + esc(nextM) + '" aria-label="Mes siguiente">›</button>' : '') + '</div>'
    + '<div class="row">' + statusPill + '<button type="button" class="link-btn flow-chevron" data-act="flow-detail" data-id="' + esc(m) + '">Detalle' + ico('chevron') + '</button></div></div>'
    + '<div class="flow-dual">'
    + '<button type="button" class="flow-dual-row" data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ m, type: 'in', cat: '' })) + '\'>'
    + '<div class="flow-dual-head"><span>Ingresos</span><b class="up">' + money(mt.inc, { d: 0 }) + '</b></div>'
    + '<div class="flow-dual-track"><i style="width:' + incW.toFixed(1) + '%;background:var(--up)"></i></div>'
    + '</button>'
    + '<button type="button" class="flow-dual-row" data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ m, type: 'out', cat: '' })) + '\'>'
    + '<div class="flow-dual-head"><span>Gastos</span><b class="flow-exp">' + money(mt.exp, { d: 0 }) + '</b></div>'
    + '<div class="flow-dual-track"><i style="width:' + expW.toFixed(1) + '%;background:var(--down)"></i></div>'
    + '</button>'
    + '</div>'
    + '<div class="flow-balance-line"><span>Balance del mes</span><b class="' + cls(mt.save) + '">' + money(mt.save, { sign: true, d: 0 }) + '</b>'
    + (prevMt.exp > 0 ? '<small class="faint"> · ' + MONTHS[+prevM.slice(5) - 1] + ': ' + money(prevMt.save, { sign: true, d: 0 }) + '</small>' : '') + '</div>'
    + catsHTML
    + extraHTML
    + (upSlice.length ? '<div class="label">Próximos cargos</div>' + upSlice.map(x => '<div class="upcoming-line">' + catAvatar(catById(x.cat), 'sm') + '<span><b>' + esc(fmtMerchant(x.name)) + '</b><small>' + fmtDate(x.next, { day: 'numeric', month: 'short' }) + ' · ' + esc(fmtFreq(x.every)) + '</small></span><strong>' + money(-x.amount, { d: 0 }) + '</strong></div>').join('') : '')
    + '</' + tag + '>';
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
  const last = txByDate().slice(0, 6);
  const cats = Object.entries(mt.byCat).sort((a, b) => b[1] - a[1]), maxCat = cats[0]?.[1] || 1;
  const assets = homeAssets(nw.rows), ders = derivRows();
  const monthWord = monthLong(m).split(' ')[0];
  const monthCap = monthWord.replace(/^./, c => c.toUpperCase());
  const yearNum = m.slice(0, 4);
  const hasInv = assets.length > 0 || Math.abs(inv.value) >= 1 || ders.length > 0 || Math.abs(nw.parts.deriv || 0) >= 1;

  const assetRows = assets.slice(0, 6).map(x => '<button type="button" class="asset-line" data-asset="' + esc(x.asset) + '">' + assetAvatar(x.asset, x.eur < 0, 'sm') + '<span class="asset-main"><b>' + esc(x.eur < 0 ? 'Préstamo ' + x.asset : (state.assets[x.asset]?.name || x.asset)) + '</b><small>' + nf(x.qty, Math.abs(x.qty) < 1 ? 6 : 2, 0) + ' ' + esc(x.asset) + '</small></span><strong>' + money(x.eur, { d: 0 }) + '<small data-live-chg="' + esc(x.asset) + '" class="' + cls(state.prices[x.asset]?.chg) + '">' + (state.prices[x.asset]?.chg != null && x.eur >= 0 ? pct(state.prices[x.asset].chg) : '') + '</small></strong></button>').join('');
  const colExtra = hasInv
    ? '<div class="span6 home-col-extra col-stack">' + moneySplitHTML(nw, inv, ds)
      + (assets.length ? '<section class="panel"><div class="module-title"><b>Tus activos</b><button type="button" class="link-btn" data-go="inversiones">Mercados</button></div>' + assetRows + '</section>' : '')
      + '</div>'
    : '<section class="panel span6 home-col-extra"><div class="module-title"><b>Gastos de ' + monthWord + '</b><button type="button" class="link-btn" data-go="movimientos">Detalle</button></div>'
      + (cats.length ? cats.slice(0, 4).map(([k, v]) => catRow(k, v, maxCat, mt.exp, 'data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ cat: k, m, type: 'out' })) + '\'')).join('') : compactEmpty('Sin gastos este mes', 'Importa un extracto para ver el desglose por categorías.'))
      + '<div class="panel-foot">' + svgCompare(m) + '</div></section>';

  return head(monthCap + ' <span class="title-year">' + yearNum + '</span>', '', btn(ico('plus') + 'Apuntar', 'data-act="quick"', 'primary'))
    + '<div class="grid">'
    + '<section class="panel span8 hero-main">'
    + '<div class="hero-top"><div class="position-eyebrow"><span>Patrimonio neto</span><span class="faint">· ' + fmtDate(today(), { day: 'numeric', month: 'short' }) + '</span></div>'
    + '<div class="hero-controls">' + rangeBtns() + '</div></div>'
    + '<div class="hero-val-row"><div class="position-value" data-live-nw>' + moneyBig(nw.total) + '</div>'
    + (chg == null ? '' : '<span class="pill ' + cls(chg) + '">' + money(chg, { sign: true, d: 0 }) + ' ' + RANGE_TXT[range] + '</span>')
    + '</div>'
    + '<div class="position-chart">' + svgLine(pts, { id: 'nw', h: 200 }) + '</div>'
    + '<div class="panel-foot">' + changeGridHTML('div') + '</div>'
    + '</section>'
    + renderFlowCard(m, monthCap, mt, up, false)
    + (al.length ? '<div class="span12">' + alertsHTML(al, 4) + '</div>' : '')
    + '<section class="panel span6 home-col-tx"><div class="module-title"><b>Movimientos recientes</b><button type="button" class="link-btn" data-go="movimientos">Ver todos</button></div>'
    + (last.map(txItem).join('') || compactEmpty('Sin movimientos', 'Importa tu extracto bancario.'))
    + '</section>'
    + colExtra
    + '</div>';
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
  const tr = state.market?._trends || {};
  const ownedSet = new Set(positionRows().map(r => r.asset));
  for (const d of derivRows()) if (d.markSym) ownedSet.add(d.markSym);
  const watchSet = new Set(Object.keys(state.watchlist || {}));

  const tabs = [
    ['mine', 'Mis activos'],
    ['movers', 'Top movidos'],
    ['volume', 'Volumen'],
    ['macro', 'Índices/ETFs']
  ];
  let items = [];
  if (radarTab === 'mine') {
    const syms = trackedAssets().filter(s => !FIAT.includes(s));
    items = syms.map(s => {
      const p = state.prices[s] || {};
      const tRow = (tr.rows || []).find(x => x.symbol === s) || (tr.volume || []).find(x => x.symbol === s) || (tr.macro || []).find(x => x.symbol === s);
      return {
        symbol: s,
        name: state.assets[s]?.name || tRow?.name || s,
        priceTxt: fmtAssetPrice(s, priceEUR(s)),
        change: p.chg ?? tRow?.change ?? null,
        cls: assetCls(s),
        isMine: ownedSet.has(s),
        isWatch: watchSet.has(s)
      };
    }).sort((a, b) => (b.change != null ? Math.abs(b.change) : -1) - (a.change != null ? Math.abs(a.change) : -1));
  } else if (radarTab === 'macro') {
    const macroList = (tr.macro && tr.macro.length) ? tr.macro : [
      { symbol: '^GSPC', name: 'S&P 500', cls: 'index' },
      { symbol: '^NDX', name: 'Nasdaq 100', cls: 'index' },
      { symbol: '^IBEX', name: 'IBEX 35', cls: 'index' },
      { symbol: 'GC=F', name: 'Oro', cls: 'index' },
      { symbol: 'VWCE.DE', name: 'FTSE All-World', cls: 'etf' },
      { symbol: 'EURUSD=X', name: 'EUR / USD', cls: 'index' }
    ];
    items = macroList.map(m => {
      const p = state.prices[m.symbol];
      const pr = m.price ?? p?.raw ?? priceEUR(m.symbol);
      const isFx = /=X$/i.test(m.symbol);
      return {
        symbol: m.symbol,
        name: m.name || m.symbol,
        priceTxt: pr ? '<span class="money num">' + nf(pr, isFx ? 4 : 2) + (m.cls === 'etf' ? ' €' : isFx ? '' : ' pts') + '</span>' : '—',
        change: m.change ?? p?.chg ?? null,
        cls: m.cls || 'index',
        yahoo: m.symbol,
        isMine: ownedSet.has(m.symbol),
        isWatch: watchSet.has(m.symbol)
      };
    });
  } else {
    const srcList = radarTab === 'volume' ? (tr.volume || tr.rows || []) : (tr.rows || []);
    items = srcList.slice(0, compact ? 8 : 12).map(x => ({
      symbol: x.symbol,
      name: state.assets[x.symbol]?.name || '',
      priceTxt: x.price ? '<span class="money num">' + nf(x.price, x.price < 1 ? 4 : 2) + ' $</span>' : '—',
      change: x.change ?? 0,
      cls: 'crypto',
      isMine: ownedSet.has(x.symbol),
      isWatch: watchSet.has(x.symbol)
    }));
  }

  const maxAbs = Math.max(4, ...items.map(x => Math.abs(x.change || 0)));
  const rowsHTML = items.length
    ? '<div class="radar-list">' + items.map(x => {
      const ch = x.change;
      const barW = ch != null ? Math.min(100, Math.max(4, Math.abs(ch) / maxAbs * 100)) : 0;
      const tag = x.isMine ? '<span class="radar-badge mine">Cartera</span>' : x.isWatch ? '<span class="radar-badge watch">Siguiendo</span>' : '';
      const addBtn = (!x.isMine && !x.isWatch)
        ? '<button type="button" class="radar-add" data-act="quick-watch" data-id="' + esc(x.symbol) + '" data-watch-cls="' + esc(x.cls || 'crypto') + '" data-watch-name="' + esc(x.name || x.symbol) + '" data-watch-yahoo="' + esc(x.yahoo || '') + '" title="Añadir a seguimiento" aria-label="Seguir ' + esc(x.symbol) + '">+</button>'
        : '';
      return '<div class="radar-item">'
        + '<button type="button" class="radar-row" data-select-sym="' + esc(x.symbol) + '">'
        + assetAvatar(x.symbol, false, 'sm')
        + '<span class="radar-main"><b>' + esc(x.symbol) + tag + '</b>' + (x.name && x.name !== x.symbol ? '<small>' + esc(x.name) + '</small>' : '') + '</span>'
        + '<span class="radar-bar-wrap"><i class="radar-bar ' + (ch >= 0 ? 'up' : 'down') + '" style="width:' + barW.toFixed(0) + '%"></i></span>'
        + '<span class="radar-vals"><b>' + x.priceTxt + '</b><small class="' + cls(ch) + '">' + (ch != null ? pct(ch) : '—') + '</small></span>'
        + '</button>' + addBtn + '</div>';
    }).join('') + '</div>'
    : compactEmpty('Cargando pulso de mercado…', 'Pulsa Actualizar si no aparece en unos segundos.', btn('Actualizar', 'data-act="market-radar"', 'primary small'));

  return '<section class="panel"><div class="module-title"><b>Radar 24 h' + (tr.source ? ' · <span class="faint">' + esc(tr.source) + '</span>' : '') + '</b>' + btn(ico('sync') + 'Actualizar', 'data-act="market-radar"', 'ghost small') + '</div>'
    + '<div class="months radar-chips mb-10">' + tabs.map(([k, n]) => '<button type="button" data-radartab="' + k + '" aria-pressed="' + (radarTab === k) + '">' + n + '</button>').join('') + '</div>'
    + rowsHTML + '</section>';
}

function marketChartDeck(sym) {
  const pr = priceEUR(sym), chg = state.prices[sym]?.chg, ohlcv = state.ohlcv?.[sym + '|' + chartInterval], pts = invSeries(rangeDays());
  const closes = (ohlcv?.candles || []).map(c => c[4]), tech = closes.length >= 15 ? calcTechnical(closes) : null;
  const intervals = ['15m', '1h', '4h', '1d', '1w'];
  const tvSym = tvSymbol(sym);
  const tvMapped = chartMode === 'tv' && (TV_EMBED_MAP[String(sym || '').toUpperCase()] || TV_EMBED_MAP[String(state.assets[sym]?.yahoo || '').toUpperCase()]);
  return '<section class="panel">'
    + '<div class="chart-toolbar">'
    + '<div class="deck-asset">' + assetAvatar(sym) + '<div class="deck-asset-info"><div class="deck-title"><b>' + esc(state.assets[sym]?.name || sym) + '</b>' + ((state.assets[sym]?.name || sym) !== sym ? '<span class="faint">' + esc(sym) + '</span>' : '') + '</div><div class="deck-price"><b class="num" data-live-price="' + esc(sym) + '">' + fmtAssetPrice(sym, pr) + '</b>' + (chg != null ? '<span class="pill ' + cls(chg) + '" data-live-chg="' + esc(sym) + '">' + pct(chg) + '</span>' : '') + '</div></div>' + (narrow() ? btn('Detalle', 'data-asset="' + esc(sym) + '"', 'ghost small') : '') + '</div>'
    + '<div class="row"><div class="seg"><button type="button" data-chartmode="candles" aria-pressed="' + (chartMode === 'candles') + '">' + ico('candles') + 'Velas</button><button type="button" data-chartmode="tv" aria-pressed="' + (chartMode === 'tv') + '">TradingView</button><button type="button" data-chartmode="portfolio" aria-pressed="' + (chartMode === 'portfolio') + '">Cartera</button></div>'
    + (narrow() ? '' : btn('Detalle', 'data-asset="' + esc(sym) + '"', 'ghost small')) + '</div></div>'
    + (chartMode === 'tv'
      ? '<iframe class="tv-frame" title="TradingView ' + esc(sym) + '" loading="lazy" referrerpolicy="origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" src="' + esc(tradingViewURL(sym)) + '"></iframe>'
        + (tvMapped ? '<p class="note mt-8">Gráfico TradingView vía <b>' + esc(tvSym) + '</b></p>' : '')
      : chartMode === 'portfolio'
        ? svgLine(pts, { id: 'inv', h: 250 }) + '<div class="mt-8">' + rangeBtns() + '</div>'
        : '<div class="deck-subbar"><div class="seg">' + intervals.map(iv => '<button type="button" data-interval="' + iv + '" aria-pressed="' + (chartInterval === iv) + '">' + iv + '</button>').join('') + '</div>'
          + (tech ? '<span class="faint tech-readout">RSI 14: <b>' + nf(tech.rsi, 0) + '</b> · Vol: <b>' + nf(tech.vol, 0) + '%</b> · Max DD: <b class="down">' + nf(tech.dd, 0) + '%</b></span>' : '') + '</div>'
          + (ohlcv?.candles?.length ? svgCandles(ohlcv.candles, { id: 'ohlcv', sym, h: 270 }) : (!candlesAvailable(sym)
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
  return '<div id="deriv-scen-out" class="scn-out">'
    + '<p class="scn-q">Si las criptos ' + mv + (sc.btcAfter > 0 ? ', BTC pasaría de <b>' + nf(sc.btcNow, 0) + ' $</b> a <b>' + nf(sc.btcAfter, 0) + ' $</b>' : '') + '.</p>'
    + '<div class="scn-result ' + tone + '"><small>Tu dinero en cripto y derivados</small>'
    + '<div class="scn-flow"><span>' + money(sc.totalBefore, { d: 0 }) + '</span><span class="scn-arrow">→</span><b>' + money(sc.totalAfter, { d: 0 }) + '</b></div>'
    + '<div class="scn-delta ' + tone + '">' + money(sc.totalImpact, { sign: true, d: 0 }) + (pctTot != null ? ' · ' + pct(pctTot, 0) : '') + '</div></div>'
    + '<div class="scn-split"><div><small>Cripto sin préstamo (1×)</small><b class="' + cls(sc.spotShock) + '">' + money(sc.spotShock, { sign: true, d: 0 }) + '</b></div><div><small>Con préstamo y derivados</small><b class="' + cls(sc.derivShock) + '">' + money(sc.derivShock, { sign: true, d: 0 }) + '</b></div></div>'
    + pos
    + (sc.planNote ? (sc.hitPlanLiq ? '<div class="callout err mt-8"><b>Escalera del Plan:</b> ' + esc(sc.planNote) + '</div>' : '<p class="note mt-8">' + esc(sc.planNote) + '</p>') : '')
    + (sc.hitLiqCount ? '<div class="callout err mt-8"><b>' + sc.hitLiqCount + (sc.hitLiqCount === 1 ? ' posición se liquidaría' : ' posiciones se liquidarían') + '</b> en este escenario: perderías su capital.</div>' : '')
    + (sc.posResults.some(p => p.isSpotMargin) ? '<p class="note mt-8">La deuda en USDC no cambia con el precio: con ' + nf(Math.max(...sc.posResults.filter(p => p.isSpotMargin).map(p => p.lev || 1)), 2) + '× tu capital se mueve unas ' + nf(Math.max(...sc.posResults.filter(p => p.isSpotMargin).map(p => p.lev || 1)), 1) + ' veces lo que se mueve el precio.</p>' : '')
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
    + '<div class="kpi-card"><small>Capital en riesgo</small><b>' + money(ds.equityEUR, { d: 0 }) + '</b><span>' + posLbl + ' · margen ' + money(ds.totalMarginEUR, { d: 0 }) + '</span></div>'
    + '<div class="kpi-card"><small>Exposición neta</small><b class="' + cls(ds.netExposureEUR) + '">' + money(ds.netExposureEUR, { sign: true, d: 0 }) + '</b><span>Bruta ' + money(ds.grossNotionalEUR, { d: 0 }) + '</span></div>'
    + '<div class="kpi-card"><small>Ganancia / pérdida</small><b class="' + cls(ds.totalPnlEUR) + '">' + money(ds.totalPnlEUR, { sign: true, d: 0 }) + '</b><span>Abierto estimado</span></div>'
    + '<div class="kpi-card"><small>Liquidación más cercana</small><b class="' + (ds.minLiqDist != null && ds.minLiqDist < 12 ? 'down' : ds.minLiqDist != null && ds.minLiqDist < 22 ? 'warn' : '') + '">' + (ds.minLiqDist != null ? '−' + nf(ds.minLiqDist, 1) + '\u00A0%' : '—') + '</b><span>' + (ds.atRiskCount ? ds.atRiskCount + ' en atención' : 'Margen holgado') + '</span></div></div>';

  const posPanel = '<section class="panel ' + (isMobile ? '' : 'span8') + '"><div class="module-title"><b>Posiciones abiertas (' + ders.length + ')</b>' + btn(ico('plus') + 'Derivado', 'data-act="add-deriv"', 'ghost small') + '</div>'
    + (ders.length ? '<div class="deriv-grid">' + ders.map(derivCardHTML).join('') + '</div>' : compactEmpty('Sin derivados ni margen abierto', 'Conecta OKX/Kraken o pulsa «+ Derivado» para registrar una posición manual.'))
    + (orders.length || planLadder.length
      ? '<div class="deriv-orders-box mt-14"><div class="module-title"><b>' + (orders.length ? 'Órdenes abiertas en OKX (' + orders.length + ')' : 'Órdenes previstas del Plan (' + planLadder.length + ')') + '</b><button type="button" class="link-btn" data-go="inversiones" data-inv-plan="1">Editar en Plan ›</button></div>'
        + (orders.length
          ? orders.slice(0, 6).map(o => '<div class="deriv-ord-line"><span class="tag ok">OKX</span><span>' + esc(o.symbol) + ' · ' + nf(o.price, 0) + ' $</span><b>' + nf(o.amountUsd, 0) + ' USDC</b></div>').join('')
          : planLadder.slice(0, 6).map(r => '<div class="deriv-ord-line"><span class="tag">Plan E' + r.rungNum + '</span><span>' + esc(planSym) + ' @ ' + nf(r.priceUsd, 0) + ' $</span><b>' + nf(r.amountUsd, 0) + ' USDC</b></div>').join(''))
        + '</div>'
      : '')
    + '</section>';

  const scenPanel = '<section class="panel scn-panel ' + (isMobile ? '' : 'span4') + '"><div class="module-title"><b>¿Y si el precio cambia?</b><b id="pv-derivShock" class="scn-pill ' + cls(marketShock) + '">' + (marketShock > 0 ? '+' : '') + marketShock + ' %</b></div>'
    + '<div class="scn-scale" aria-hidden="true"><span>−60 %</span><span>0</span><span>+150 %</span></div>'
    + '<input type="range" class="deriv-shock-slider" min="-60" max="150" step="5" value="' + marketShock + '" data-deriv-shock="1">'
    + '<div class="deriv-scen-chips my-10">' + [-40, -25, -15, 25, 50, 100].map(n => '<button type="button" class="chip" data-scenario="' + n + '" aria-pressed="' + (marketShock === n) + '">' + (n > 0 ? '+' : '−') + Math.abs(n) + '%</button>').join('') + '</div>'
    + (planLadder.length ? '<label class="deriv-plan-toggle mb-10"><input type="checkbox" ' + (derivIncludePlan ? 'checked' : '') + ' data-deriv-include-plan="1"><span>Avisar si en las bajadas entrarían las compras previstas del Plan</span></label>' : '')
    + renderDerivScenarioOutHTML(ctx)
    + '</section>';

  return kpis + (isMobile ? posPanel + scenPanel : '<div class="grid">' + posPanel + scenPanel + '</div>');
}

function vInvDesktop() {
  const ctx = buildPortfolioContext(), { list, total, day, pm, dn, gain, coverage, ders, ds, ops } = ctx;
  const wl = watchlistSymbols(list);
  const refreshBtn = btn(ico('sync'), state.settings.worker ? 'data-act="refresh" aria-label="Actualizar" title="Actualizar"' : 'data-act="prices" aria-label="Actualizar precios" title="Actualizar precios"', 'iconbtn');
  const primaryAct = invTab === 'derivs'
    ? btn(ico('plus') + 'Derivado', 'data-act="add-deriv"', 'primary')
    : invTab === 'radar'
      ? btn(ico('sync') + 'Actualizar radar', 'data-act="market-radar"', 'primary')
      : btn(ico('plus') + 'Operación', 'data-act="add-op"', 'primary');
  const acts = refreshBtn + primaryAct;

  let tabBody = '';
  if (invTab === 'plan') {
    tabBody = renderStrategyView(false);
  } else if (invTab === 'derivs') {
    tabBody = renderDerivsView(ctx, false);
  } else if (invTab === 'ops') {
    const okxHistBtns = (state.workerInfo?.exchanges?.okx ? btn('Importar OKX BTC_CORE', 'data-act="sync-hist" data-id="okx"', 'ghost small') : '') + (state.workerInfo?.exchanges?.okx_eth ? btn('Importar OKX ETH_ALPHA', 'data-act="sync-hist" data-id="okx_eth"', 'ghost small') : '');
    tabBody = '<section class="panel"><div class="module-title"><b>Historial de operaciones (' + ops.length + ')</b><div class="row">' + okxHistBtns + (state.workerInfo?.exchanges?.kucoin ? btn('Importar KuCoin API', 'data-act="sync-hist" data-id="kucoin"', 'ghost small') : '') + (state.workerInfo?.exchanges?.kraken ? btn('Importar Kraken API', 'data-act="sync-hist" data-id="kraken"', 'ghost small') : '') + '</div></div>' + opsTable(ops) + '</section>';
  } else if (invTab === 'radar') {
    const intel = state.market[selectedSymbol];
    tabBody = '<div class="grid"><div class="span7">' + renderRadarPanel(false) + '</div>'
      + '<section class="panel span5"><div class="module-title"><b>Noticias de ' + esc(selectedSymbol) + '</b>' + btn('Cargar noticias', 'data-act="asset-intel" data-id="' + esc(selectedSymbol) + '"', 'ghost small') + '</div>'
      + (intel?.news?.length ? intel.news.slice(0, 6).map(n => '<a class="account-line" href="' + safeHref(n.url) + '" target="_blank" rel="noopener noreferrer"><span class="account-mark">' + ico('news') + '</span><span><b>' + esc(n.title) + '</b><small>' + esc(n.publisher || 'Fuente externa') + '</small></span>' + ico('ext') + '</a>').join('') : compactEmpty('Sin noticias cargadas', 'Pulsa «Cargar noticias» para consultar titulares recientes de ' + esc(selectedSymbol) + '.'))
      + '</section></div>';
  } else {
    tabBody = '<div class="grid"><section class="panel span7"><div class="module-title"><b>Posiciones en cartera (' + list.length + ')</b><span class="faint">' + (coverage >= 80 ? 'Coste FIFO ' + nf(coverage, 0) + '% · ' + money(gain, { sign: true, d: 0 }) : 'Coste parcial') + '</span></div>'
      + (list.length ? list.map(holdingRow).join('') : compactEmpty('Cartera spot vacía', 'Importa un CSV o conecta un exchange.', btn('Importar', 'data-act="import"', 'small')))
      + '</section><section class="panel span5"><div class="module-title"><b>Exposición por activo</b><span class="faint">sin restar préstamos</span></div>'
      + (dn.length ? '<div class="donutwrap">' + donut(dn, { id: 'inv', label: 'expuesto', total: pm.total }) + '<div>' + dn.map(([k, v, col, n]) => '<div class="exposure-row"><i style="background:' + col + '"></i><span>' + esc(n) + '</span><b>' + nf(pm.total ? v / pm.total * 100 : 0, 1) + '\u00A0%</b></div>').join('') + '</div></div>' : compactEmpty('Sin exposición', 'Añade activos para ver la distribución.'))
      + '</section></div>';
  }

  const dersLbl = ders.length === 1 ? '1 derivado abierto' : ders.length + ' derivados abiertos';
  const tabBar = '<div class="tab-bar">'
    + '<div class="seg"><button type="button" data-invtab="spot" aria-pressed="' + (invTab === 'spot') + '">Cartera Spot (' + list.length + ')</button><button type="button" data-invtab="derivs" aria-pressed="' + (invTab === 'derivs') + '">Derivados (' + ders.length + ')</button><button type="button" data-invtab="ops" aria-pressed="' + (invTab === 'ops') + '">Operaciones (' + ops.length + ')</button><button type="button" data-invtab="radar" aria-pressed="' + (invTab === 'radar') + '">Radar y Noticias</button><button type="button" data-invtab="plan" aria-pressed="' + (invTab === 'plan') + '">Plan</button></div>'
    + '</div>';

  const marketHeader = invTab === 'spot'
    ? '<div class="market-terminal mb-16">'
      + marketChartDeck(selectedSymbol)
      + '<aside class="panel"><div class="module-title"><b>Seguimiento</b>' + btn('+ Activo', 'data-act="add-watch"', 'ghost small') + '</div>'
      + '<div class="watchlist-panel">' + wl.map(s => {
        const p = state.prices[s], eur = priceEUR(s), canRm = !!state.watchlist?.[s] && !list.some(x => x.asset === s);
        const rowBtn = '<button type="button" class="wl-row" data-select-sym="' + esc(s) + '" aria-current="' + (selectedSymbol === s) + '">' + assetAvatar(s, false, 'sm') + '<span class="wl-main"><b>' + esc(s) + '</b><small>' + esc(state.assets[s]?.name || { USDT: 'Tether', USDC: 'USD Coin' }[s] || CLASS_NAMES[assetCls(s)] || '') + '</small></span><span class="r"><b data-live-price="' + esc(s) + '">' + fmtAssetPrice(s, eur) + '</b><small data-live-chg="' + esc(s) + '" class="' + cls(p?.chg) + '">' + (p?.chg != null ? pct(p.chg) : '') + '</small></span></button>';
        return canRm ? '<div class="wl-item">' + rowBtn + '<button type="button" class="wl-rm" data-act="rm-watch" data-id="' + esc(s) + '" aria-label="Quitar ' + esc(s) + '" title="Quitar de seguimiento">×</button></div>' : rowBtn;
      }).join('') + '</div></aside></div>'
    : '';

  return head('Mercados', 'Cartera ' + money(total, { d: 0 }) + ' · ' + money(day, { sign: true, d: 0 }) + ' hoy · ' + (ders.length ? dersLbl + ' (' + money(ds.equityEUR, { d: 0 }) + ')' : 'sin derivados'), acts)
    + (invTab === 'spot' ? marketHeader + tabBar : tabBar)
    + tabBody;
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
      if (isInternal(t)) {
        if (t.amount < 0) {
          intMoved -= t.amount;
          if (filt.type === 'int') { const c = catById(t.cat).kind === 'internal' ? t.cat : 'interno'; byCat[c] = (byCat[c] || 0) - t.amount; }
        }
        continue;
      }
      if (t.amount > 0 && catById(t.cat).kind === 'income') inc += t.amount;
      else if (t.amount < 0) { exp -= t.amount; if (filt.type !== 'int') byCat[t.cat] = (byCat[t.cat] || 0) - t.amount; }
    }
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    return { inc, exp, intMoved, cats, maxCat: cats[0]?.[1] || 1 };
  });
  const { inc, exp, intMoved, cats, maxCat } = agg;
  const heroLbl = filt.type === 'in' ? 'Ingresado' : filt.type === 'int' ? 'Traspasos internos' : 'Gastado';
  const heroVal = filt.type === 'in' ? inc : filt.type === 'int' ? intMoved : exp;
  const catTot = filt.type === 'int' ? intMoved : exp;
  const prevExp = filt.m ? monthTotals(monthAdd(filt.m, -1)).exp : 0;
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
const movTypeSegHTML = (clsName = '') => '<div class="seg ' + clsName + '">' + [['', 'Todo'], ['out', 'Gastos'], ['in', 'Ingresos'], ['int', 'Internos']].map(([k, n]) => '<button type="button" data-ftype="' + k + '" aria-pressed="' + (filt.type === k) + '">' + n + '</button>').join('') + '</div>';
const movViewSegHTML = cal => filt.m ? '<div class="seg"><button type="button" data-movview="list" aria-pressed="' + (movView === 'list') + '">Barras</button><button type="button" data-movview="cal" aria-pressed="' + (movView === 'cal') + '">' + cal + '</button></div>' : '';
const movSearchHTML = ph => '<div class="search mov-search">' + ico('search') + '<input type="search" id="f-q" value="' + esc(filt.q) + '" placeholder="' + ph + '" aria-label="Buscar"></div>';
const movAccSelHTML = (accs, clsName) => accs.length > 1 ? '<select id="f-acc" aria-label="Filtrar por cuenta" class="' + clsName + '"><option value="">Todas las cuentas</option>' + accs.map(a => '<option value="' + esc(a.id) + '"' + (filt.acc === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select>' : '';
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
const movDupHTML = n => n ? '<div class="callout warn mb-12"><span><b>' + n + (n === 1 ? ' posible duplicado' : ' posibles duplicados') + '</b> por cambio de fecha bancaria.</span>' + btn('Limpiar', 'data-act="dedupe-tx"', 'primary small') + '</div>' : '';
function vMovsDesktop() {
  if (!state.tx.length) {
    return head('Movimientos', 'Ingresos, gastos, suscripciones y flujo mensual')
      + '<div class="panel"><div class="empty"><b>Aún no hay movimientos</b>Importa el extracto de tu banco o conecta Open Banking.<div class="row mt-12 center">' + btn(ico('upload') + 'Importar extracto', 'data-act="import"', 'primary') + btn(ico('link') + 'Conectar banco', 'data-act="bank-connect"') + '</div></div></div>';
  }
  const c = buildMovsContext(), { months, rows, inc, exp, heroLbl, heroVal, otrosCount, canReapply, dupCount, bankAccs } = c;
  const mName = filt.m ? monthLong(filt.m) : 'todo el historial';
  const recs = recurring().slice(0, 5);
  return head('Movimientos', 'Actividad de ' + mName,
    (canReapply ? btn('Reaplicar reglas', 'data-act="reapply-rules"', 'ghost') : '')
    + (otrosCount ? btn(ico('brain') + 'Clasificar ' + otrosCount, 'data-act="ai-cat"', 'ghost') : '')
    + btn(ico('upload') + 'Importar', 'data-act="import"', 'ghost')
    + btn(ico('plus') + 'Apuntar', 'data-act="quick"', 'primary'))
    + '<div class="mb-16">' + monthStripHTML(months) + '</div>'
    + selfTransferCalloutHTML(filt.m)
    + '<div class="grid">'
    + '<section class="panel span8"><div class="mov-hero-head"><div><div class="faint mov-eyebrow">' + heroLbl + ' en ' + mName + '</div><div class="big mt-4">' + moneyBig(heroVal) + '</div>'
    + movVsPrevHTML(c) + '</div>'
    + '<div class="mov-hero-right"><div class="inline-metrics"><div><small>Ingresos</small><b class="up">' + money(inc, { d: 0 }) + '</b></div><div><small>Balance</small><b class="' + cls(inc - exp) + '">' + money(inc - exp, { sign: true, d: 0 }) + '</b></div></div>'
    + movViewSegHTML('Calendario') + '</div></div>'
    + (filt.m ? (movView === 'cal' ? spendCalendarHTML(filt.m) : svgDays(filt.m) + '<p class="note">' + (filt.day ? 'Día ' + (+filt.day.slice(8)) + ' seleccionado · toca otra vez para quitarlo' : 'Toca una barra para filtrar por día') + '</p>') : svgMonths(months.slice(0, 12).reverse()))
    + '</section>'
    + '<aside class="panel span4">' + movCatsHTML(c)
    + (recs.length ? '<div class="label">Gastos recurrentes</div>' + recs.map(r => { const rc = catById(r.cat); return '<div class="upcoming-line rec-line">' + catAvatar(rc, 'sm') + '<span><b>' + esc(fmtMerchant(r.name)) + '</b><small>' + esc(rc.name) + ' · ' + r.months + ' meses</small></span><strong>' + money(-r.amount, { d: 0 }) + '</strong></div>'; }).join('') : '') + '</aside>'
    + '<section class="panel span12"><div class="mov-filter-bar">' + movSearchHTML('Buscar comercio, persona, concepto…') + movAccSelHTML(bankAccs, 'mov-acc-sel') + movTypeSegHTML()
    + btn('CSV', 'data-act="export-tx-csv" title="Exportar movimientos filtrados"', 'ghost small') + '</div>'
    + movBadgesHTML() + movDupHTML(dupCount)
    + '<div id="mov-list">' + renderMovsListHTML(rows, true) + '</div>'
    + '</section></div>';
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
  const acts = btn('← Todas', 'data-act="acc-back"', 'ghost') + btn('Editar', 'data-act="edit-acc" data-id="' + a.id + '"', 'ghost')
    + (isCash
      ? (a.ebUid
        ? btn(ico('sync') + 'Sincronizar', 'data-act="sync-banks"', 'primary') + (ebRenew ? btn('Renovar PSD2', 'data-act="bank-connect"', 'ghost') : '') + btn(ico('upload') + 'Importar extracto', 'data-act="import"', 'ghost')
        : (ebOpen ? btn(ico('bank') + 'Conectar Enable Banking', isSan ? 'data-act="eb-quick-santander"' : 'data-act="bank-connect"', 'primary') + btn(ico('upload') + 'Importar extracto', 'data-act="import"', 'ghost') : btn(ico('upload') + 'Importar extracto', 'data-act="import"', 'primary')))
      : (a.api ? btn(ico('sync') + 'Sincronizar', 'data-act="refresh"', 'primary') : btn('+ Operación', 'data-act="add-op"', 'primary')));

  const ebWarn = a.ebUid && a.ebValidUntil && a.ebValidUntil <= addDays(today(), 7)
    ? '<div class="callout warn mt-12">Autorización PSD2 próxima a caducar o caducada (' + esc(a.ebValidUntil.slice(0, 10)) + '). ' + btn('Renovar', 'data-act="bank-connect"', 'small') + '</div>'
    : '';
  const ebErr = a.ebUid && a.ebLastError
    ? '<div class="callout err mt-12">' + esc(a.ebLastError) + ' ' + btn('Reautorizar', isSan ? 'data-act="eb-quick-santander"' : 'data-act="bank-connect"', 'small') + '</div>'
    : '';
  const ebExcelCallout = (a.kind === 'bank' && !a.ebUid && typeof hasUploadedBankExcel === 'function' && hasUploadedBankExcel(a.id))
    ? '<div class="callout warn mt-12">Esta cuenta muestra datos de un Excel subido manualmente. ' + btn('Eliminar Excel y usar solo Enable Banking', 'data-act="purge-bank-excel" data-id="' + a.id + '"', 'small') + '</div>'
    : (a.kind === 'bank' && !a.ebUid && a.ebPending)
      ? '<div class="callout info mt-12">Excel eliminado. Autoriza tu cuenta en Enable Banking para sincronizar saldo y movimientos en vivo. ' + btn(isSan ? 'Autorizar Santander ahora' : 'Autorizar banco', isSan ? 'data-act="eb-quick-santander"' : 'data-act="bank-connect"', 'primary small') + '</div>'
      : '';

  return head(esc(a.name), (KIND_NAMES[a.kind] || 'Cuenta') + (a.iban ? ' · •••• ' + esc(a.iban.slice(-4)) : '') + (a.address ? ' · ' + esc(a.address.slice(0, 10) + '…' + a.address.slice(-6)) : ''), acts)
    + '<div class="grid">'
    + '<section class="panel span4"><div class="position-eyebrow">Saldo en cuenta</div><div class="position-value">' + moneyBig(valAcc) + '</div><div class="position-status">' + (a.ebUid ? '<span class="tag ok">Open Banking PSD2</span>' : state.apiBal[a.id] ? '<span class="tag ok">Sincronización API</span>' : '<span class="tag">Manual / Importada</span>') + (apiSyncTs ? ' <small class="faint">' + fmtDate(new Date(apiSyncTs).toISOString().slice(0, 10)) + '</small>' : '') + '</div>'
    + ebErr + ebWarn + ebExcelCallout
    + (!isCash ? '<div class="label">Activos en cartera (' + rows.length + ')</div>' + (rows.length ? '<div class="kv">' + rows.map(r => '<dt>' + esc(r.asset) + ' <span class="faint">' + nf(r.qty, r.qty < 1 ? 6 : 2, 0) + '</span></dt><dd>' + money(r.eur, { d: 0 }) + '</dd>').join('') + '</div>' : '<p class="muted">Sin activos registrados.</p>') : '')
    + (ders.length ? '<div class="label">Derivados (' + ders.length + ')</div>' + ders.map(d => '<button type="button" class="upcoming-line rec-line acc-deriv-row" ' + (d.api ? 'data-select-sym="' + esc(d.markSym) + '"' : 'data-deriv="' + esc(d.id) + '"') + '><span class="tag ' + (d.side === 'short' ? 'err' : 'ok') + '">' + (d.side === 'short' ? 'Corto' : 'Largo') + (d.lev ? ' ' + d.lev + '×' : '') + '</span><span><b>' + esc(d.instr) + '</b><small>Margen ' + money(d.marginEUR, { d: 0 }) + '</small></span><strong class="' + cls(d.pnlEUR) + '">' + money(d.pnlEUR, { sign: true }) + '</strong></button>').join('') : '')
    + (!isCash && state.apiBal[a.id] && !ops.length ? '<div class="callout info mt-12">Saldos en vivo por API. Importa tu historial CSV si necesitas coste FIFO.</div>' : '')
    + '</section>'
    + '<section class="panel span8"><div class="module-title"><b>' + (isCash ? 'Movimientos (' + txs.length + ')' : 'Operaciones registradas (' + ops.length + ')') + '</b>' + (isCash && txs.length ? '<button type="button" class="link-btn" data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ acc: a.id, all: true, m: '', type: '' })) + '\'>Ver en Movimientos</button>' : '') + '</div>'
    + (isCash ? (txs.length ? txs.slice(0, 80).map(txItem).join('') + (txs.length > 80 ? '<p class="note trunc-note">Mostrando 80 de ' + txs.length + ' movimientos. Abre «Ver en Movimientos» para el historial completo.</p>' : '') : compactEmpty('Sin movimientos', 'Importa un extracto o apunta un gasto.')) : opsTable(ops, true))
    + '</section></div>';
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
    return head('Cuentas', 'Conecta tus bancos, exchanges, brókeres y wallets.', btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary'))
      + '<div class="panel"><div class="empty"><b>Sin cuentas todavía</b>Pulsa «Conectar» para añadir Santander, KuCoin, Kraken, Revolut o cualquier wallet/bróker.</div></div>';
  }
  return head('Cuentas', state.accounts.length + ' cuentas · ' + money(nw.total, { d: 0 }),
    (hasAutoAccounts() ? btn(ico('sync'), 'data-act="refresh" aria-label="Sincronizar cuentas" title="Sincronizar cuentas"', 'ghost iconbtn') : '')
    + btn(ico('plus') + 'Manual', 'data-act="add-acc"', 'ghost') + btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary'))
    + accGroupsHTML(nw, (t, tot, accs) => '<div class="acc-group-head"><h2>' + t + '</h2><b class="num">' + tot + '</b></div><div class="cards-grid">' + accs.map(a => accCard(a, nw.rows)).join('') + '</div>');
}

// ===== 5. Presupuestos y Alertas de precio =====
function vGoalsDesktop() {
  const m = monthKey(today()), mt = monthTotals(m), avg = {};
  for (const mm of lastMonths(4).slice(0, 3)) { const t = monthTotals(mm); for (const [k, v] of Object.entries(t.byCat)) avg[k] = (avg[k] || 0) + v / 3; }
  return head('Presupuestos y Alertas', 'Bolsillos de ahorro, alertas de precio y límites de gasto.',
    btn(ico('plus') + 'Nuevo bolsillo', 'data-act="goal-new"', 'primary'))
    + '<div class="grid">'
    + '<section class="panel span6"><div class="module-title"><b>Bolsillos de ahorro</b></div>' + (state.goals.length ? state.goals.map(goalRow).join('') : compactEmpty('Sin bolsillos creados', 'Separa dinero para un objetivo o colchón de emergencia.'))
    + '<div class="module-title mt-20"><b>Alertas de precio en directo</b>' + btn('+ Nueva', 'data-act="add-price-alert"', 'ghost small') + '</div>'
    + ((state.priceAlerts || []).length ? state.priceAlerts.map(pa => { const dDec = pa.target < 1 ? 4 : 2; return '<div class="decision-line' + (pa.active === false ? ' pa-paused' : '') + '"><b>' + esc(pa.sym) + ' ' + (pa.dir === 'above' ? '≥' : '≤') + ' ' + nf(pa.target, dDec) + ' € <span class="faint">(ahora ' + nf(priceEUR(pa.sym), dDec) + ' €' + (pa.active === false ? ' · pausada' : '') + ')</span></b><span class="row"><button type="button" class="link-btn" data-act="pa-toggle" data-id="' + esc(pa.id) + '">' + (pa.active === false ? 'Activar' : 'Pausar') + '</button><button type="button" class="pa-x" data-act="pa-del" data-id="' + esc(pa.id) + '" aria-label="Eliminar alerta">×</button></span></div>'; }).join('') : '<p class="muted">Sin alertas de precio configuradas.</p>')
    + '</section>'
    + '<section class="panel span6"><div class="module-title"><b>Presupuestos de ' + monthLong(m).split(' ')[0] + '</b><span class="faint">Media 3 meses</span></div><div class="list">'
    + (() => {
      const row = c => {
        const lim = state.budgets[c.id] || 0, g = mt.byCat[c.id] || 0, pp = lim ? g / lim * 100 : 0;
        return '<div class="budget-row"><div class="budget-info"><div class="budget-top">' + catAvatar(c, 'sm') + '<span class="budget-txt"><span class="budget-name">' + esc(c.name) + '</span><small class="faint num">' + nf(g, 0) + (lim ? ' de ' + nf(lim, 0) : '') + ' € · media ' + nf(avg[c.id] || 0, 0) + ' €</small></span></div>' + (lim ? '<div class="bar"><i style="width:' + Math.min(100, pp) + '%;background:' + (pp > 100 ? 'var(--down)' : pp > 85 ? 'var(--warn)' : 'var(--up)') + '"></i></div>' : '') + '</div><input type="number" min="0" step="5" data-budget="' + c.id + '" value="' + (lim || '') + '" placeholder="Sin límite" aria-label="Límite de ' + esc(c.name) + '"></div>';
      };
      const exp = CATS.filter(c => c.kind === 'expense'), used = c => state.budgets[c.id] || mt.byCat[c.id] || (avg[c.id] || 0) >= 1;
      const main = exp.filter(used).sort((a, b) => (state.budgets[b.id] ? 1 : 0) - (state.budgets[a.id] ? 1 : 0) || (mt.byCat[b.id] || avg[b.id] || 0) - (mt.byCat[a.id] || avg[a.id] || 0)), rest = exp.filter(c => !used(c));
      return main.map(row).join('') + (rest.length ? '<details class="budget-more"><summary>Otras categorías (' + rest.length + ')</summary>' + rest.map(row).join('') + '</details>' : '');
    })() + '</div></section></div>';
}

// ===== 6. Impuestos España =====
function vTax() {
  const years = [...new Set([...state.ledger.map(l => l.t.slice(0, 4)), ...state.derivs.filter(d => d.closeDate).map(d => d.closeDate.slice(0, 4))])].sort().reverse();
  const yNow = String(new Date().getFullYear()), year = String(state.settings.taxYear || (years.includes(String(+yNow - 1)) ? +yNow - 1 : years[0] || yNow));
  if (!state.ledger.length && !state.derivs.length) {
    return head('Impuestos', 'Cálculo FIFO orientativo (España) y Modelo 721.')
      + '<div class="panel"><div class="empty"><b>Sin operaciones de inversión</b>Importa el historial de KuCoin, Kraken o Binance para calcular tus ganancias FIFO.<div class="row mt-12 center">' + btn(ico('upload') + 'Importar historial', 'data-act="import"', 'primary') + '</div></div></div>';
  }
  const s = taxSummary(year, taxExtra), coins = byCoin(s.disp), gaps = s.r.gaps.filter(g => g.t.slice(0, 4) <= year);
  return head('Impuestos <span class="title-year">' + year + '</span>', 'Borrador orientativo de IRPF (España). No constituye asesoramiento fiscal.',
    '<label class="tax-year-label"><span>Ejercicio</span><select id="tax-year">' + [...new Set([...years, yNow])].sort().reverse().map(y => '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></label>'
    + btn(taxBusy ? 'Descargando…' : 'Recalcular precios', 'data-act="tax-prices"' + (taxBusy ? ' disabled' : ''), 'primary'))
    + '<div class="grid">'
    + (s.r.missingPrice.length ? '<div class="span12 callout">Faltan precios históricos de ' + esc(s.r.missingPrice.join(', ')) + '. Pulsa «Recalcular precios».</div>' : '')
    + '<section class="panel span8"><h2>Resumen del ejercicio</h2><div class="stats">'
    + '<div class="stat"><small>Ganancias</small><b class="up">' + money(s.gain, { d: 0 }) + '</b></div><div class="stat"><small>Pérdidas</small><b class="down">' + money(s.loss, { d: 0 }) + '</b></div><div class="stat"><small>Derivados</small><b class="' + cls(s.der) + '">' + money(s.der, { d: 0 }) + '</b></div>'
    + '<div class="stat"><small>Staking e intereses</small><b>' + money(s.rew, { d: 0 }) + '</b></div><div class="stat"><small>Base del ahorro</small><b>' + money(s.base, { d: 0 }) + '</b></div><div class="stat"><small>Cuota estimada</small><b>' + money(s.cuota, { d: 0 }) + '</b></div></div>'
    + '<label class="f tax-extra-field">Otras rentas del ahorro (dividendos, intereses…)<input type="number" step="any" id="tax-extra" value="' + (taxExtra || '') + '" placeholder="0"></label>'
    + '<p class="note">Tramos base del ahorro: 19% hasta 6.000 €, 21% hasta 50.000 €, 23% hasta 200.000 €, 27% hasta 300.000 € y 30% en adelante.</p></section>'
    + '<section class="panel span4"><h2>Borrador y Modelo 721</h2><div class="row">' + btn('Descargar CSV', 'data-act="tax-csv"', 'primary') + btn('Copiar resumen', 'data-act="tax-ai"', 'ghost') + '</div>'
    + '<div class="mt-16"><div class="label mt-0">Modelo 721 (cripto extranjero)</div>' + (m721 && m721.year === year ? ('<p class="m-0">Saldo a 31/12 en exchanges extranjeros: <b>' + money(m721.total, { d: 0 }) + '</b>. ' + (m721.total > 50000 ? '<span class="tag err">Supera 50.000 €</span>' : '<span class="tag ok">No supera 50.000 €</span>') + '</p>') : btn('Comprobar 721', 'data-act="tax-721"', 'small')) + '</div></section>'
    + '<section class="panel span12"><h2>Por moneda</h2>' + (coins.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>Moneda</th><th>Contraprestación</th><th class="r">Ventas</th><th class="r">Transmisión</th><th class="r">Adquisición</th><th class="r">Resultado</th></tr></thead><tbody>' + coins.map(c => '<tr><td><b>' + esc(c.asset) + '</b></td><td>' + (c.contra === 'fiat' ? 'Fiat' : 'Otra cripto') + '</td><td class="r">' + c.n + '</td><td class="r">' + money(c.proceeds) + '</td><td class="r">' + money(c.cost) + '</td><td class="r ' + cls(c.gain) + '"><b>' + money(c.gain, { sign: true }) + '</b></td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">Sin ventas ni permutas en ' + year + '.</p>')
    + (s.disp.length ? '<details class="mt-12"><summary>Ver cada operación (' + s.disp.length + ')</summary><div class="scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Moneda</th><th class="r">Cantidad</th><th class="r">Transmisión</th><th class="r">Adquisición</th><th class="r">Resultado</th></tr></thead><tbody>' + s.disp.map(d => '<tr><td class="num">' + d.t.slice(0, 10) + '</td><td>' + esc(d.asset) + (d.missing ? ' <span class="tag warn">sin coste</span>' : '') + '</td><td class="r">' + nf(d.qty, 8, 0) + '</td><td class="r">' + nf(d.proceeds) + '</td><td class="r">' + nf(d.cost) + '</td><td class="r ' + cls(d.gain) + '">' + nf(d.gain) + '</td></tr>').join('') + '</tbody></table></div></details>' : '') + '</section>'
    + '<section class="panel span12"><h2>Completar datos (' + gaps.length + ')</h2>' + (gaps.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Detalle</th><th>Moneda</th><th class="r">Cantidad</th><th class="r">Coste en €</th></tr></thead><tbody>' + gaps.slice(0, 100).map(g => '<tr><td class="num">' + esc(g.t.slice(0, 10)) + '</td><td>' + (g.type === 'deposito' ? 'Depósito sin coste' : 'Venta sin compra previa') + '</td><td>' + esc(g.asset) + '</td><td class="r">' + nf(g.qty, 8, 0) + '</td><td class="r">' + (g.type === 'deposito' ? '<input type="number" step="any" data-cost="' + esc(g.id) + '" value="' + (state.costs[g.id] ?? '') + '" class="tax-cost-in" placeholder="€">' : '<span class="faint">importa compra</span>') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">No falta ningún dato de compra.</p>') + '</section></div>';
}

// ===== 7. Copiloto Studio (Escritorio) =====
const chatLogHTML = (th, title, sub) => '<div class="ai-messages">' + (th.msgs.length ? th.msgs.map(renderAIMsgHTML).join('') : '<div class="empty ai-empty"><b>' + title + '</b><p class="note">' + sub + '</p></div>') + (aiChatBusy ? '<div class="ai-msg assistant">Pensando…</div>' : '') + '</div>';
const chatAsksHTML = (th, asks, extra = '') => th.msgs.length ? '' : '<div class="ai-suggestions">' + extra + asks.map(([q, t]) => '<button type="button" class="chip" data-chat-ask="' + q + '">' + t + '</button>').join('') + '</div>';
function vCopilotDesktop() {
  const th = getActiveChat(), prov = state.settings.aiProvider === 'local' ? 'Modo local (sin API)' : state.settings.worker ? 'Gemini conectado' : 'Modo local automático';
  const presetBtn = (k, t) => '<button type="button" class="ai-preset" data-act="ai-run" data-id="' + k + '"><span>' + t + '</span><span>→</span></button>';
  return head('Copiloto', 'Consultas privadas sobre tus cuentas, cartera, derivados y gastos.', btn(ico('plus') + 'Nuevo chat', 'data-act="ai-new-chat"', 'primary') + btn(ico('gear') + 'Configurar', 'data-go="ajustes"', 'ghost'))
    + '<div class="ai-studio"><aside class="ai-sidebar">'
    + '<div class="ai-prov-line"><span class="dot ' + (state.settings.worker && state.settings.aiProvider !== 'local' ? 'ok' : '') + '"></span><span>' + esc(prov) + '</span></div>'
    + '<div class="label mt-8">Conversaciones</div>'
    + state.aiChats.slice(0, 8).map(c => '<button type="button" class="ai-thread" data-chat-id="' + esc(c.id) + '" aria-current="' + (c.id === th.id) + '">' + esc(c.title || 'Chat') + '</button>').join('')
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
  return head('Ajustes', '') + '<div class="grid">'
    + '<section class="panel span5"><h2>Apariencia y privacidad</h2><div class="settings-stack">'
    + '<div class="settings-row"><span><b>Tema</b><small>Oscuro, claro o según dispositivo</small></span>' + seg('theme', [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']]) + '</div>'
    + '<div class="settings-row"><span><b>Moneda visible</b><small>No modifica los datos reales</small></span>' + seg('show', [['EUR', '€'], ['USD', '$'], ['BTC', 'BTC']]) + '</div>'
    + '<div class="settings-row"><span><b>Privacidad rápida</b><small>Difumina importes y saldos</small></span>' + seg('hide', [[false, 'Visible'], [true, 'Oculto']]) + '</div>'
    + '<div class="settings-row"><span><b>Aviso saldo bajo (€)</b><small>Alerta por cuenta bancaria</small></span><input type="number" id="set-low" value="' + (s.lowBal ?? 100) + '" class="set-low-in"></div>'
    + '<div class="settings-row"><span><b>Tus nombres como titular</b><small>Las transferencias a o desde estos nombres son traspasos entre tus cuentas (no cuentan como gasto ni ingreso). Separa con comas.</small></span><span class="row"><input type="text" id="set-own-names" value="' + esc(s.ownNames || '') + '" placeholder="Nombre Apellido1 Apellido2" autocomplete="off">' + btn('Guardar', 'data-act="own-names-save"', 'small') + '</span></div>'
    + '</div></section>'
    + '<section class="panel span7"><h2>Sincronización entre dispositivos</h2><p data-syncstate class="muted mt-0"></p>'
    + ((s.sync && (state.syncError || syncState === 'err')) ? '<div class="callout err mb-12"><b>Sincronización detenida:</b> ' + esc(state.syncError || 'No se pudo conectar con tu servidor.') + '<div class="row mt-8">' + btn('Reintentar ahora', 'data-act="sync-now"', 'small') + '</div></div>' : '')
    + (!on ? '<p class="muted">Conecta primero tu servidor gratuito debajo para sincronizar tus datos cifrados entre ordenador y móvil.</p>' : s.sync ? '<p>Tus datos se cifran en este dispositivo con tu clave privada antes de guardarse en la nube.</p><div class="row">' + btn('Vincular con QR', 'data-act="pair" data-id="qr"', 'primary') + btn('Copiar enlace', 'data-act="pair" data-id="copy"') + (navigator.share ? btn('Enviar enlace', 'data-act="pair" data-id="share"') : '') + btn('Sincronizar ahora', 'data-act="sync-now"', 'ghost') + btn('Desactivar', 'data-act="sync-off"', 'ghost small') + '</div><p class="note">El QR y el enlace contienen tu clave de descifrado: compártelo solo contigo.</p>' : '<p>Activa la sincronización cifrada para ver lo mismo en PC y móvil en tiempo real.</p>' + btn('Activar sincronización', 'data-act="sync-on"', 'primary'))
    + (on ? '<div class="settings-row mt-16"><span><b>Avisos con la app cerrada</b><small>Precios, riesgo de liquidación, saldo bajo y cargos previstos. Al activarlos, tu servidor guarda (cifrado con su clave) lo justo para comprobarlo: activos, precios de aviso, nombres de cuentas y comercios.</small></span>' + (s.pushOn ? '<span class="row">' + btn('Probar', 'data-act="push-test"', 'ghost small') + btn('Desactivar', 'data-act="push" data-id="off"', 'small') + '</span>' : btn(ico('bell') + 'Activar', 'data-act="push" data-id="on"', 'small')) + '</div>' : '')
    + '</section>'
    + '<section class="span12"><details class="settings-group"' + (on && state.workerInfo?.version === 'w6' ? '' : ' open') + '><summary>Conexiones automáticas: Bancos PSD2, KuCoin y Kraken</summary><div class="settings-body"><p class="muted">Servidor personal gratuito en Cloudflare Workers para sincronizar PC/móvil, leer tus exchanges, bancos y conectar Gemini IA sin coste.</p>'
    + '<div class="form"><label class="f">Dirección del Worker<input type="url" id="set-worker" value="' + esc(s.worker) + '" placeholder="https://finanzas.tu-nombre.workers.dev"></label><label class="f">URL de respaldo (anti-bloqueos)<input type="url" id="set-worker-fallback" value="' + esc(s.workerFallback || '') + '" placeholder="https://tu-respaldo.netlify.app"></label><label class="f">Código TOKEN<input type="password" id="set-token" value="" autocomplete="new-password" placeholder="' + (s.token ? 'Guardado · déjalo vacío para conservarlo' : 'Pega o genera uno nuevo') + '"></label></div>'
    + '<p class="note"><b>Si aparece HTTP 403:</b> en Cloudflare, <code>ALLOWED_ORIGIN</code> debe ser exactamente <code>' + location.origin + '</code> (sin barra final). El TOKEN nunca se muestra por seguridad.</p>'
    + '<div class="row mt-12">' + btn('Guardar y probar', 'data-act="worker-test"', 'primary') + btn('Generar TOKEN', 'data-act="gen-token"') + btn('Copiar TOKEN', 'data-act="copy-token"', 'ghost') + btn('Copiar worker.js', 'data-act="copy-worker"', 'ghost') + '</div>'
    + '<div id="worker-res" class="mt-12">' + (state.workerInfo ? workerInfoHTML(state.workerInfo) : '') + '</div>'
    + '<details class="mt-12"><summary><b>Guía rápida de secretos (solo lectura)</b></summary><ol class="steps mt-12">' + WORKER_STEPS.map(x => '<li><div>' + x + '</div></li>').join('') + '</ol>'
    + '<div class="kv mt-12"><dt>KuCoin (Spot + Futuros)</dt><dd><code>KUCOIN_KEY</code> + <code>KUCOIN_SECRET</code> + <code>KUCOIN_PASSPHRASE</code></dd><dt>Kraken Spot</dt><dd><code>KRAKEN_KEY</code> + <code>KRAKEN_SECRET</code></dd><dt>Kraken Futures</dt><dd><code>KRAKEN_FUTURES_KEY</code> + <code>KRAKEN_FUTURES_SECRET</code></dd><dt>Binance / OKX / Bybit</dt><dd><code>BINANCE_KEY/SECRET</code> · <code>OKX_*</code> · <code>BYBIT_*</code></dd><dt>Bancos PSD2 (Enable Banking)</dt><dd><code>ENABLE_BANKING_APP_ID</code> + <code>ENABLE_BANKING_PRIVATE_KEY</code></dd></div></details></div></details></section>'
    + '<section class="panel span7"><h2>Copiloto Gemini IA</h2>'
    + (/^gemini-(1\.|2\.0|2\.5-flash-lite)/i.test(s.aiModel || '') ? '<div class="callout warn mb-10">El modelo guardado (<code>' + esc(s.aiModel) + '</code>) está retirado o limitado. ' + btn('Usar automático', 'data-act="ai-model-reset"', 'small') + '</div>' : '')
    + '<details class="mb-10"><summary class="faint" style="cursor:pointer;font-size:12.5px">Cómo activar Gemini gratis</summary><p class="note">' + (on ? 'Guarda tu clave gratuita de Google AI Studio como secreto <code>GEMINI_API_KEY</code> en Cloudflare o en la Bóveda inferior.' : 'Funciona gratis en modo local sin configurar nada, y mejora con Gemini añadiendo <code>GEMINI_API_KEY</code> en tu Worker.') + '</p></details>'
    + '<div class="form"><label class="f">Proveedor<select id="set-ai-provider"><option value="auto"' + (s.aiProvider === 'auto' ? ' selected' : '') + '>Automático (Gemini primero)</option><option value="local"' + (s.aiProvider === 'local' ? ' selected' : '') + '>Local · sin API</option><option value="gemini"' + (s.aiProvider === 'gemini' ? ' selected' : '') + '>Gemini</option><option value="openai"' + (s.aiProvider === 'openai' ? ' selected' : '') + '>OpenAI</option><option value="anthropic"' + (s.aiProvider === 'anthropic' ? ' selected' : '') + '>Anthropic</option><option value="custom"' + (s.aiProvider === 'custom' ? ' selected' : '') + '>Compatible OpenAI</option></select></label><label class="f">Modelo opcional<input id="set-ai-model" type="text" value="' + esc(s.aiModel || '') + '" placeholder="gemini-3.5-flash-lite"></label><label class="f">Clave Gemini en Bóveda (opcional)<input id="vc-gemini-key" type="password" autocomplete="new-password" placeholder="AIza... (se cifra en tu Worker)"></label><label class="f wide row"><input type="checkbox" id="set-ai-details"' + (s.aiShareDetails ? ' checked' : '') + '><span>Permitir enviar los últimos 30 movimientos (comercio, fecha, importe y categoría).</span></label></div><div class="row mt-12">' + btn('Guardar IA', 'data-act="ai-settings"', 'primary') + btn('Guardar clave en Bóveda', 'data-act="vault-save-gemini"', 'small') + btn('Abrir Copiloto', 'data-go="copiloto"', 'ghost') + '</div></section>'
    + '<section class="panel span5"><h2>Instalación y copias de seguridad</h2><p class="note mt-0">App: <b>' + ({ instalada: 'Instalada', disponible: 'Lista para instalar', navegador: 'Navegador web' }[installState()]) + '</b> · Copias locales: <b>' + backupInfo().count + ' / 7</b></p><div class="row mt-12">' + btn(ico('install') + 'Instalar app', 'data-act="install"', 'small') + btn('Descargar copia', 'data-act="export"', 'small') + btn('Recuperar copia', 'data-act="backup-restore"', 'small') + btn('Historial nube (30 d)', 'data-act="cloud-backups"', 'small') + btn('Actualizar caché', 'data-act="repair-pwa"', 'ghost small') + '</div>'
    + '<div class="wipe-row"><span class="faint">Reiniciar este dispositivo</span>' + btn('Borrar todos los datos', 'data-act="wipe"', 'danger small') + '</div>'
    + (state.rules.length ? '<div class="label">Reglas aprendidas (' + state.rules.length + ')</div><div class="rules-scroll">' + state.rules.map((r, i) => '<div class="decision-line"><b>' + esc(r.match) + ' → ' + esc(catById(r.cat).name) + '</b><button type="button" data-act="rule-del" data-id="' + i + '">×</button></div>').join('') + '</div>' : '') + '</section>'
    + '</div>';
}
