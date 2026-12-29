// ===== Vistas Móviles (Editorial Táctil) =====
"use strict";

function vResumenMobile() {
  if (!state.accounts.length) {
    return '<div class="mobile-home v12-mobile"><section class="mobile-hero"><div class="position-eyebrow">Finanzas personales</div><div class="position-value">Todo tu dinero en directo</div><p class="muted mt-8">Conecta Santander, OKX, KuCoin, Kraken o importa tu primer archivo en segundos.</p>'
      + '<div class="row mt-16">' + bAct(ico('upload') + 'Importar archivo', 'import', 'primary') + bAct(ico('link') + 'Conectar cuentas', 'connect-hub') + '</div></section>' + onboarding() + '</div>';
  }
  const nw = netWorth(), inv = investmentSummary(), ds = derivSummary(), ser = netSeries(rangeDays()), pts = ser.pts;
  const cw = range === 'Máx' ? null : changeWindow(rangeDays());
  const chg = cw ? cw.value : (pts.length > 1 ? pts.at(-1)[1] - pts[0][1] : null);
  const m = flowMonth || monthKey(today()), mt = monthTotals(m), up = upcoming(31).slice(0, 3), al = alerts();
  const last = topTx(4);
  const monthWord = monthLong(m).split(' ')[0], monthCap = monthWord.replace(/^./, c => c.toUpperCase());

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
    + renderFlowCard(m, monthCap, mt, up, true)
    + alertsHTML(al, 3)
    + '<section class="panel"><div class="section-title"><h2>Últimos movimientos</h2><button type="button" data-go="movimientos">Ver todos</button></div>' + (last.map(txItem).join('') || compactEmpty('Sin movimientos', 'Importa tu extracto.')) + '</section>'
    + (state.settings.gestureHint ? '<div class="gesture-hint"><span><b>Consejo:</b> desliza a los lados para cambiar de pestaña, o un movimiento hacia la izquierda para cambiar su categoría.</span><button type="button" data-set="gestureHint" data-val="false">Entendido</button></div>' : '')
    + '</div>';
}

function vInvMobile() {
  const ctx = buildPortfolioContext(), { list, total, day, pm, dn, gain, coverage, ders, ds, ops } = ctx;
  const wl = watchlistSymbols(list);
  const tabs = '<div class="market-tabs" role="tablist">'
    + [['resumen', 'Directo'], ['activos', 'Cartera', list.length], ['derivs', 'Derivados', ders.length], ['plan', 'Plan']].map(([k, n, c]) => '<button type="button" data-invview="' + k + '" aria-pressed="' + (invView === k) + '"><span>' + n + '</span>' + (c ? '<span class="tab-n">' + c + '</span>' : '') + '</button>').join('')
    + '</div>';
  const refreshBtn = btn(ico('sync'), 'data-act="' + (state.settings.worker ? 'refresh' : 'prices') + '" aria-label="Actualizar"', 'ghost iconbtn');

  let body = '';
  if (invView === 'plan') {
    body = renderStrategyView(true);
  } else if (invView === 'derivs') {
    body = renderDerivsView(ctx, true);
  } else if (invView === 'activos') {
    body = '<section class="panel"><div class="position-eyebrow">Cartera Spot</div><div class="position-value">' + moneyBig(total) + '</div><div class="position-status"><b class="' + cls(day) + '">' + money(day, { sign: true, d: 0 }) + '</b><span>hoy</span>' + (coverage >= 80 ? '<b class="' + cls(gain) + '">' + money(gain, { sign: true, d: 0 }) + '</b><span>FIFO</span>' : '') + '</div></section>'
      + '<section class="panel"><div class="module-title"><b>Posiciones (' + list.length + ')</b><span class="row">' + btn(ico('plus') + 'Operación', 'data-act="add-op"', 'ghost small') + refreshBtn + '</span></div>' + (list.length ? list.map(holdingRow).join('') : compactEmpty('Cartera vacía', 'Importa CSV o conecta un exchange.', btn('Importar', 'data-act="import"', 'small'))) + '</section>'
      + (dn.length ? '<section class="panel"><div class="module-title"><b>Exposición</b><span class="faint">sin restar préstamos</span></div>' + exposureBoxHTML(dn, pm.total) + '</section>' : '')
      + (ops.length ? '<section class="panel"><div class="module-title"><b>Últimas operaciones</b></div>' + opsTable(ops.slice(0, 40)) + '</section>' : '');
  } else {
    body = '<div class="bar-row"><div class="months wl-strip">' + wl.map(s => '<button type="button" data-select-sym="' + esc(s) + '" aria-pressed="' + (selectedSymbol === s) + '">' + esc(s) + (state.prices[s]?.chg != null ? ' <span class="' + cls(state.prices[s].chg) + '">' + pct(state.prices[s].chg, 1) + '</span>' : '') + '</button>').join('') + '<button type="button" data-act="add-watch">+ Ticker</button></div>' + refreshBtn + '</div>'
      + marketChartDeck(selectedSymbol)
      + renderRadarPanel(true);
  }

  return tabs + '<div class="market-mobile">' + body + '</div>';
}

let movDetOpen = false;
function vMovsMobile() {
  if (!state.tx.length) {
    return head('Movimientos', 'Ingresos y gastos')
      + '<div class="panel"><div class="empty"><b>Aún no hay movimientos</b>Importa tu extracto de Santander o conecta Open Banking.<div class="row mt-12 center">' + btn(ico('upload') + 'Importar', 'data-act="import"', 'primary') + '</div></div></div>';
  }
  const c = buildMovsContext(), { months, rows, inc, exp, heroLbl, heroVal, otrosCount, canReapply, dupCount, bankAccs } = c;
  return '<div class="mb-10">' + monthStripHTML(months) + '</div>'
    + selfTransferCalloutHTML(filt.m)
    + '<div class="grid">'
    + '<section class="panel"><small class="muted">' + heroLbl + (filt.m ? ' en ' + monthLong(filt.m).split(' ')[0] : '') + '</small><div class="big mt-4">' + moneyBig(heroVal) + '</div>' + movVsPrevHTML(c)
    + '<div class="flow-number cols-2 mt-8"><span><small>Ingresos</small><b class="up">' + money(inc, { sign: inc > 0, d: 0 }) + '</b></span><span><small>Te queda</small><b class="' + cls(inc - exp) + '">' + money(inc - exp, { sign: true, d: 0 }) + '</b></span></div>'
    + '<details class="mov-det" id="mov-det"' + (movDetOpen ? ' open' : '') + '><summary>Gráfico y categorías</summary>' + movViewSegHTML('Calendario')
    + '<div class="my-10">' + (filt.m ? (movView === 'cal' ? spendCalendarHTML(filt.m) : svgDays(filt.m)) : svgMonths(months.slice(0, 8).reverse())) + '</div>' + movCatsHTML(c) + '</details></section>'
    + '<section class="panel"><div class="bar-row mb-10">' + movSearchHTML('Buscar…') + btn(ico('upload'), 'data-act="import" aria-label="Importar extracto" title="Importar extracto"', 'ghost iconbtn') + '</div>'
    + movAccSelHTML(bankAccs, 'mb-10') + '<div class="mb-10">' + movTypeSegHTML('seg-full') + '</div>'
    + movBadgesHTML((canReapply ? '<button type="button" class="chip" data-act="reapply-rules">Aplicar reglas</button>' : '') + (otrosCount ? '<button type="button" class="chip" data-act="ai-cat">' + ico('brain') + 'Clasificar ' + otrosCount + '</button>' : ''))
    + movDupHTML(dupCount) + movCountHTML(rows)
    + '<div id="mov-list">' + renderMovsListHTML(rows, false) + '</div>'
    + '</section></div>';
}

function vCuentasMobile() {
  if (activeAccId) return vAccountDetail(activeAccId);
  const nw = netWorth();
  if (!state.accounts.length) {
    return head('Cuentas', 'Conecta bancos, exchanges y wallets', btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary small'))
      + '<div class="panel"><div class="empty"><b>Sin cuentas</b>Pulsa Conectar para empezar.</div></div>';
  }
  return '<section class="acc-total"><div><small>Total en ' + state.accounts.length + ' cuentas</small><div class="position-value" data-live-nw>' + moneyBig(nw.total) + '</div></div><div class="row">'
    + (hasAutoAccounts() ? btn(ico('sync'), 'data-act="refresh" aria-label="Sincronizar cuentas" title="Sincronizar"', 'ghost iconbtn') : '') + btn(ico('plus'), 'data-act="add-acc" aria-label="Añadir cuenta manual" title="Añadir cuenta manual"', 'ghost iconbtn') + btn(ico('link') + 'Conectar', 'data-act="connect-hub"', 'primary small') + '</div></section>'
    + accGroupsHTML(nw, (t, tot, accs) => '<section class="panel acc-group"><div class="section-title"><h2>' + t + '</h2><b class="num">' + tot + '</b></div>' + accs.map(a => accRow(a, nw.rows)).join('') + '</section>');
}

function vCopilotMobile() {
  const th = getActiveChat();
  const has = th.msgs.length > 0;
  const chatBar = state.aiChats.length > 1
    ? '<div class="ai-chat-bar"><select id="ai-chat-sel" aria-label="Conversaciones">' + state.aiChats.slice(0, 12).map(c => '<option value="' + esc(c.id) + '"' + (c.id === th.id ? ' selected' : '') + '>' + esc(c.title || 'Nuevo chat') + '</option>').join('') + '</select>'
      + '<button type="button" class="btn ghost iconbtn" data-act="ai-del-chat" data-id="' + esc(th.id) + '" aria-label="Borrar conversación" title="Borrar">×</button></div>'
    : '';
  return (has ? head('Copiloto', '', btn(ico('bulb') + 'Resumen', 'data-act="ai-run" data-id="brief"', 'ghost small') + btn(ico('plus'), 'data-act="ai-new-chat" aria-label="Nuevo chat" title="Nuevo chat"', 'ghost iconbtn')) : '')
    + chatBar
    + '<div class="ai-studio' + (has ? '' : ' solo') + '"><section class="ai-chat-main">'
    + chatLogHTML(th, 'Hola, soy tu Copiloto', 'Pregúntame qué posiciones tienes abiertas, cómo están tus márgenes o revisa tus gastos.')
    + chatAsksHTML(th, [['¿Qué posiciones abiertas tengo y cómo están mis márgenes?', 'Posiciones y márgenes'], ['Resumen de mi mes y cuánto puedo gastar hoy', 'Gastos del mes'], ['¿Qué riesgos principales ves en mi cartera?', 'Riesgos']], '<button type="button" class="chip" data-act="ai-run" data-id="brief">Resumen de hoy</button>')
    + '<form class="ai-composer" data-chat-form><input type="text" placeholder="Pregunta a Gemini…" aria-label="Pregunta"><button class="btn primary small" type="submit">' + ico('send') + '</button></form>'
    + '</section></div>';
}
