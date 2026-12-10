// ===== Vistas Móviles (Editorial Táctil) =====
"use strict";

function vResumenMobile() {
  if (!state.accounts.length) {
    return '<div class="mobile-home v12-mobile">'
      + '<section class="mobile-hero"><div class="position-eyebrow">Finanzas personales</div><div class="position-value">Todo tu dinero en directo</div><p class="muted mt-8">Conecta Santander, OKX, KuCoin, Kraken o importa tu primer archivo en segundos.</p>'
      + '<div class="row mt-16">' + btn(ico('upload') + 'Importar archivo', 'data-act="import"', 'primary') + btn(ico('link') + 'Conectar cuentas', 'data-act="connect-hub"') + '</div></section>'
      + onboarding() + '</div>';
  }
  const nw = netWorth(), inv = investmentSummary(), ds = derivSummary(), ser = netSeries(rangeDays()), pts = ser.pts;
  const cw = range === 'Máx' ? null : changeWindow(rangeDays());
  const chg = cw ? cw.value : (pts.length > 1 ? pts.at(-1)[1] - pts[0][1] : null);
  const m = flowMonth || monthKey(today()), mt = monthTotals(m), s = safeToSpend(), up = upcoming(31).slice(0, 3), al = alerts();
  const last = state.tx.slice().sort((a, b) => b.date.localeCompare(a.date) || (a.ord ?? 0) - (b.ord ?? 0)).slice(0, 4);
  const monthWord = monthLong(m).split(' ')[0], monthCap = monthWord.replace(/^./, c => c.toUpperCase());
  const cush = cushion(), avgExp = avgMonthlyExpense();

  return '<div class="mobile-home v12-mobile claridad">'
    + '<section class="mobile-hero">'
    + '<div class="position-eyebrow">Patrimonio neto</div>'
    + '<div class="position-value" data-live-nw>' + moneyBig(nw.total) + '</div>'
    + (chg == null ? '' : '<div class="hero-change"><span class="pill ' + cls(chg) + '">' + ico(chg >= 0 ? 'arrowup' : 'arrowdown') + money(Math.abs(chg), { d: 0 }) + '</span><span class="faint">' + RANGE_TXT[range] + '</span></div>')
    + '<div class="position-chart m-hero-chart">' + svgLine(pts, { id: 'nw', h: 120, axis: false }) + '</div>'
    + rangeBtns()
    + '</section>'
    + changeGridHTML('section', 'aria-label="Cambios reales"')
    + moneySplitHTML(nw, inv, ds)
    + renderFlowCard(m, monthCap, mt, s, cush, avgExp, up, true)
    + alertsHTML(al, 3)
    + '<section class="panel"><div class="section-title"><h2>Últimos movimientos</h2><button type="button" data-go="movimientos">Ver todos</button></div>' + (last.map(txItem).join('') || compactEmpty('Sin movimientos', 'Importa tu extracto.')) + '</section>'
    + (state.settings.gestureHint ? '<div class="gesture-hint"><span><b>Consejo:</b> desliza a los lados para cambiar de pestaña.</span><button type="button" data-set="gestureHint" data-val="false">Entendido</button></div>' : '')
    + '</div>';
}

function vInvMobile() {
  const ctx = buildPortfolioContext(), { list, total, day, pm, dn, gain, coverage, ders, ds, ops } = ctx;
  const wl = watchlistSymbols(list), trends = state.market._trends?.rows || [];
  const tabs = '<div class="market-tabs" role="tablist">'
    + [['resumen', 'Directo'], ['activos', 'Cartera', list.length], ['derivs', 'Derivados', ders.length], ['plan', 'Plan']].map(([k, n, c]) => '<button type="button" data-invview="' + k + '" aria-pressed="' + (invView === k) + '"><span>' + n + '</span>' + (c ? '<span class="tab-n">' + c + '</span>' : '') + '</button>').join('')
    + '</div>';
  const refreshBtn = btn(ico('sync'), state.settings.worker ? 'data-act="refresh" aria-label="Actualizar"' : 'data-act="prices" aria-label="Actualizar precios"', 'ghost iconbtn');
  const primaryAct = invView === 'derivs'
    ? btn(ico('plus') + 'Derivado', 'data-act="add-deriv"', 'ghost small')
    : btn(ico('plus') + 'Operación', 'data-act="add-op"', 'ghost small');
  const acts = refreshBtn + primaryAct;

  let body = '';
  if (invView === 'plan') {
    body = renderStrategyView(true);
  } else if (invView === 'derivs') {
    body = renderDerivsView(ctx, true);
  } else if (invView === 'activos') {
    body = '<section class="panel"><div class="position-eyebrow">Cartera Spot</div><div class="position-value">' + moneyBig(total) + '</div><div class="position-status"><b class="' + cls(day) + '">' + money(day, { sign: true, d: 0 }) + '</b><span>hoy</span>' + (coverage >= 80 ? '<b class="' + cls(gain) + '">' + money(gain, { sign: true, d: 0 }) + '</b><span>FIFO</span>' : '') + '</div></section>'
      + '<section class="panel"><div class="module-title"><b>Posiciones (' + list.length + ')</b></div>' + (list.length ? list.map(holdingRow).join('') : compactEmpty('Cartera vacía', 'Importa CSV o conecta un exchange.', btn('Importar', 'data-act="import"', 'small'))) + '</section>'
      + (dn.length ? '<section class="panel"><div class="module-title"><b>Exposición</b><span class="faint">sin restar préstamos</span></div><div class="donutwrap">' + donut(dn, { id: 'inv', label: 'expuesto', total: pm.total }) + '<div>' + dn.map(([k, v, col, n]) => '<div class="exposure-row"><i style="background:' + col + '"></i><span>' + esc(n) + '</span><b>' + nf(pm.total ? v / pm.total * 100 : 0, 1) + ' %</b></div>').join('') + '</div></div></section>' : '')
      + (ops.length ? '<section class="panel"><div class="module-title"><b>Últimas operaciones</b></div>' + opsTable(ops.slice(0, 40)) + '</section>' : '');
  } else {
    body = '<div class="months wl-strip">' + wl.map(s => '<button type="button" data-select-sym="' + esc(s) + '" aria-pressed="' + (selectedSymbol === s) + '">' + esc(s) + (state.prices[s]?.chg != null ? ' <span class="' + cls(state.prices[s].chg) + '">' + pct(state.prices[s].chg, 1) + '</span>' : '') + '</button>').join('') + '<button type="button" data-act="add-watch">+ Ticker</button></div>'
      + marketChartDeck(selectedSymbol)
      + renderRadarPanel(true);
  }

  return head('Mercados', '', acts) + tabs + '<div class="market-mobile">' + body + '</div>';
}

function vMovsMobile() {
  if (!state.tx.length) {
    return head('Movimientos', 'Ingresos y gastos')
      + '<div class="panel"><div class="empty"><b>Aún no hay movimientos</b>Importa tu extracto de Santander o conecta Open Banking.<div class="row mt-12 center">' + btn(ico('upload') + 'Importar', 'data-act="import"', 'primary') + '</div></div></div>';
  }
  const months = [...new Set(state.tx.map(t => monthKey(t.date)))].sort().reverse();
  if ((filt.m && !months.includes(filt.m)) || (!filt.m && !filt.all)) filt.m = months[0];
  const rows = filtered(), base = state.tx.filter(t => (!filt.m || monthKey(t.date) === filt.m) && !isInternal(t));
  const inc = sum(base.filter(t => t.amount > 0 && catById(t.cat).kind === 'income').map(t => t.amount)), exp = -sum(base.filter(t => t.amount < 0).map(t => t.amount));
  const intMoved = sum(state.tx.filter(t => (!filt.m || monthKey(t.date) === filt.m) && isInternal(t) && t.amount < 0).map(t => -t.amount));
  const heroLbl = filt.type === 'in' ? 'Ingresado' : filt.type === 'int' ? 'Traspasos internos' : 'Gastado';
  const heroVal = filt.type === 'in' ? inc : filt.type === 'int' ? intMoved : exp;
  const byCat = {}; for (const t of base) if (t.amount < 0) byCat[t.cat] = (byCat[t.cat] || 0) - t.amount;
  // Con «Internos» el desglose muestra los traspasos (Inversión / Entre tus cuentas), no los gastos
  if (filt.type === 'int') { for (const k of Object.keys(byCat)) delete byCat[k]; for (const t of state.tx) if ((!filt.m || monthKey(t.date) === filt.m) && isInternal(t) && t.amount < 0) { const c = catById(t.cat).kind === 'internal' ? t.cat : 'interno'; byCat[c] = (byCat[c] || 0) - t.amount; } }
  const catTot = filt.type === 'int' ? intMoved : exp;
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), maxCat = cats[0]?.[1] || 1;
  const byDay = {}; for (const t of rows.slice(0, 250)) (byDay[t.date] = byDay[t.date] || []).push(t);
  const prevExp = filt.m ? monthTotals(monthAdd(filt.m, -1)).exp : 0;
  const otrosCount = state.tx.filter(t => t.cat === 'otros').length;
  const bankAccs = state.accounts.filter(a => a.kind === 'bank' || a.kind === 'cash');
  const activeBadges = (filt.cat ? '<button type="button" class="chip" aria-pressed="true" data-fcat="">' + esc(catById(filt.cat).name) + ' ×</button>' : '')
    + (filt.day ? '<button type="button" class="chip" aria-pressed="true" data-day="' + filt.day + '">Día ' + (+filt.day.slice(8)) + ' ×</button>' : '')
    + (otrosCount && state.tx.some(t => t.cat === 'otros' && categorize(t) !== 'otros') ? '<button type="button" class="chip" data-act="reapply-rules">Aplicar reglas</button>' : '');
  const dupCount = typeof findBankDuplicatePairs === 'function' ? findBankDuplicatePairs(state.tx).pairs.length : 0;
  const dupBanner = dupCount ? '<div class="callout warn mb-10"><span><b>' + dupCount + (dupCount === 1 ? ' duplicado' : ' duplicados') + '</b> de banco.</span>' + btn('Limpiar', 'data-act="dedupe-tx"', 'primary small') + '</div>' : '';

  return head('Movimientos', '',
    (otrosCount ? btn(ico('brain') + 'Clasificar ' + otrosCount, 'data-act="ai-cat" title="Clasificar con IA los movimientos en «Otros gastos»"', 'ghost small') : '')
    + btn(ico('upload'), 'data-act="import" aria-label="Importar extracto" title="Importar extracto"', 'ghost iconbtn'))
    + '<div class="months mb-10">' + months.map(m => '<button type="button" data-month="' + m + '" aria-pressed="' + (filt.m === m) + '">' + MONTHS[+m.slice(5) - 1] + '</button>').join('') + '<button type="button" data-month="" aria-pressed="' + (!filt.m) + '">Todo</button></div>'
    + selfTransferCalloutHTML(filt.m)
    + '<div class="grid">'
    + '<section class="panel"><div class="mov-hero-head mb-10"><div><small class="muted">' + heroLbl + (filt.m ? ' en ' + monthLong(filt.m).split(' ')[0] : '') + '</small><div class="big mt-4">' + moneyBig(heroVal) + '</div>' + (filt.m && prevExp && filt.type !== 'in' && filt.type !== 'int' ? '<div class="position-status mt-4"><span class="pill ' + (exp <= prevExp ? 'up' : 'down') + '">' + (exp <= prevExp ? '▼ ' : '▲ ') + nf(Math.abs((exp - prevExp) / prevExp * 100), 0, 0) + '\u00A0%</span><span>vs.\u00A0' + MONTHS[+monthAdd(filt.m, -1).slice(5) - 1] + ' (' + money(prevExp, { d: 0 }) + ')</span></div>' : '') + '</div>'
    + (filt.m ? '<div class="seg"><button type="button" data-movview="list" aria-pressed="' + (movView === 'list') + '">Barras</button><button type="button" data-movview="cal" aria-pressed="' + (movView === 'cal') + '">Cal.</button></div>' : '') + '</div>'
    + '<div class="flow-number cols-2 mb-12"><span><small>Ingresos</small><b class="up">' + money(inc, { sign: inc > 0, d: 0 }) + '</b></span><span><small>Te queda</small><b class="' + cls(inc - exp) + '">' + money(inc - exp, { sign: true, d: 0 }) + '</b></span></div>'
    + (filt.m ? (movView === 'cal' ? spendCalendarHTML(filt.m) : svgDays(filt.m)) : svgMonths(months.slice(0, 8).reverse())) + '</section>'
    + (cats.length ? '<section class="panel"><div class="module-title"><b>' + (filt.type === 'int' ? 'Traspasos por tipo' : 'Categorías') + '</b>' + (filt.cat ? '<button type="button" class="link-btn" data-fcat="">Todas</button>' : '') + '</div>' + cats.slice(0, 5).map(([k, v]) => catRow(k, v, maxCat, catTot, 'data-fcat="' + (filt.cat === k ? '' : k) + '"' + (filt.cat && filt.cat !== k ? ' style="opacity:.42"' : ''))).join('') + '</section>' : '')
    + '<section class="panel"><div class="search mb-10">' + ico('search') + '<input type="search" id="f-q" value="' + esc(filt.q) + '" placeholder="Buscar comercio o concepto…"></div>'
    + (bankAccs.length > 1 ? '<select id="f-acc" aria-label="Filtrar por cuenta" class="mb-10"><option value="">Todas las cuentas</option>' + bankAccs.map(a => '<option value="' + a.id + '"' + (filt.acc === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select>' : '')
    + '<div class="seg seg-full mb-10">' + [['', 'Todo'], ['out', 'Gastos'], ['in', 'Ingresos'], ['int', 'Internos']].map(([k, n]) => '<button type="button" data-ftype="' + k + '" aria-pressed="' + (filt.type === k) + '">' + n + '</button>').join('') + '</div>'
    + (activeBadges ? '<div class="row mb-10">' + activeBadges + '</div>' : '')
    + dupBanner
    + (rows.length ? Object.entries(byDay).map(([d, ts]) => '<div class="day"><span>' + fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }) + '</span><span class="num">' + money(sum(ts.map(t => t.amount)), { sign: true }) + '</span></div>' + ts.map(txItem).join('')).join('') + (rows.length > 250 ? '<p class="note trunc-note">Mostrando 250 de ' + rows.length + ' movimientos. Filtra para acotar.</p>' : '') : '<div class="empty">Nada con estos filtros.' + btn('Limpiar', 'data-act="clear-filt"', 'small') + '</div>')
    + '</section></div>';
}

function vCuentasMobile() {
  if (activeAccId) return vAccountDetail(activeAccId);
  const nw = netWorth();
  if (!state.accounts.length) {
    return head('Cuentas', 'Conecta bancos, exchanges y wallets', btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary small'))
      + '<div class="panel"><div class="empty"><b>Sin cuentas</b>Pulsa Conectar para empezar.</div></div>';
  }
  const hasAuto = workerEndpoints().length && state.accounts.some(a => a.api || a.ebUid || a.address);
  const groups = [['bank', 'Bancos'], ['cash', 'Efectivo'], ['exchange', 'Exchanges'], ['broker', 'Brókeres y fondos'], ['wallet', 'Monederos']];
  return head('Cuentas', '', (hasAuto ? btn(ico('sync'), 'data-act="refresh" aria-label="Sincronizar cuentas" title="Sincronizar"', 'ghost iconbtn') : '') + btn(ico('plus'), 'data-act="add-acc" aria-label="Añadir cuenta manual" title="Añadir cuenta manual"', 'ghost iconbtn') + btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary small'))
    + '<section class="acc-total"><small>Total en ' + state.accounts.length + ' cuentas</small><div class="position-value">' + moneyBig(nw.total) + '</div></section>'
    + groups.filter(([k]) => state.accounts.some(a => a.kind === k)).map(([k, t]) => {
      const accs = state.accounts.filter(a => a.kind === k).sort((a, b) => accValue(b, nw.rows) - accValue(a, nw.rows)), tot = sum(accs.map(a => accValue(a, nw.rows)));
      return '<section class="panel acc-group"><div class="section-title"><h2>' + t + '</h2><b class="num">' + money(tot, { d: 0 }) + '</b></div>' + accs.map(a => accRow(a, nw.rows)).join('') + '</section>';
    }).join('');
}

function vCopilotMobile() {
  const th = getActiveChat();
  return head('Copiloto', '', btn(ico('bulb') + 'Resumen de hoy', 'data-act="ai-run" data-id="brief"', 'ghost small') + btn(ico('plus'), 'data-act="ai-new-chat" aria-label="Nuevo chat" title="Nuevo chat"', 'ghost iconbtn'))
    + '<div class="ai-studio"><section class="ai-chat-main">'
    + '<div class="ai-messages">' + (th.msgs.length ? th.msgs.map((m, i) => renderAIMsgHTML(m, i)).join('') : '<div class="empty ai-empty"><b>Hola, soy tu Copiloto</b><p class="note">Pregúntame qué posiciones tienes abiertas, cómo están tus márgenes o revisa tus gastos.</p></div>') + (aiChatBusy ? '<div class="ai-msg assistant">Pensando…</div>' : '') + '</div>'
    + (!th.msgs.length ? '<div class="ai-suggestions">'
      + '<button type="button" class="chip" data-chat-ask="¿Qué posiciones abiertas tengo y cómo están mis márgenes?">Posiciones y márgenes</button>'
      + '<button type="button" class="chip" data-chat-ask="Resumen de mi mes y cuánto puedo gastar hoy">Gastos del mes</button>'
      + '<button type="button" class="chip" data-chat-ask="¿Qué riesgos principales ves en mi cartera?">Riesgos</button>'
      + '</div>' : '')
    + '<form class="ai-composer" data-chat-form><input type="text" placeholder="Pregunta a Gemini…" aria-label="Pregunta"><button class="btn primary small" type="submit">' + ico('send') + '</button></form>'
    + '</section></div>';
}
