// ===== Plan Interactivo Multi-Exchange (OKX Spot Margin + Kraken + Derivados) =====
"use strict";

let stratSimExitUsd = 0;
let planChartTab = 'map'; // 'map' | 'whatif' | 'autorepay'
let planAutoRepayScope = 'real'; // 'real' | 'ladder'
let planSaveTimer = 0;

function defaultPlanLadder() {
  return [
    { id: 'r1', priceUsd: 42000, amountUsd: 250, enabled: true, note: '1ª toma antes de 40k' },
    { id: 'r2', priceUsd: 39500, amountUsd: 550, enabled: true, note: 'Barrido bajo 40k' },
    { id: 'r3', priceUsd: 37000, amountUsd: 1000, enabled: true, note: 'Grueso · Balanced Price' },
    { id: 'r4', priceUsd: 35000, amountUsd: 400, enabled: true, note: 'Mecha capitulación' }
  ];
}

function twoStepLadder() {
  return [
    { id: 'r1', priceUsd: 44000, amountUsd: 800, enabled: true, note: 'Tramo 1 asimétrico' },
    { id: 'r2', priceUsd: 37500, amountUsd: 1500, enabled: true, note: 'Tramo 2 Balanced Price' }
  ];
}

function strategyDefaults() {
  return {
    _m: 0,
    cfg: {
      activeAsset: 'BTC',
      useLivePosition: true,
      entryPriceUsd: 0,
      okxSelectorLev: 10,
      monthlyEur: 450,
      applyMonthlyShield: false,
      targetExitUsd: 100000,
      mmrBufferPct: 5.0,
      capitalEur: 1000,
      targetLev: 3.0,
      simOverride: false,
      simBtcQty: 0.03806,
      simDebtUsd: 818,
      simEntryUsd: 52500,
      usdcAprAlert: 12.0,
      mgnRatioWarn: 2.5,
      mgnRatioDanger: 1.8,
      ethBtcMax: 0.0265,
      euphoria200wMult: 2.2,
      euphoriaRsiW: 80,
      m721LimitEur: 50000,
      m721WarnEur: 40000,
      santanderPattern: 'okx|aux cayes|okcoin|kraken|plan btc|cripto',
      ladder: defaultPlanLadder()
    },
    steps: [],
    logs: []
  };
}

function getStrategy() {
  const def = strategyDefaults();
  if (!state.strategy || typeof state.strategy !== 'object') {
    state.strategy = def;
  } else {
    const raw = state.strategy.cfg || {};
    const ladder = Array.isArray(raw.ladder)
      ? raw.ladder.map((r, i) => ({
        id: String(r.id || ('r_' + i + '_' + uid())),
        priceUsd: Math.max(100, +r.priceUsd || 0),
        amountUsd: Math.max(0, +r.amountUsd || 0),
        enabled: r.enabled !== false,
        note: String(r.note || '')
      }))
      : def.cfg.ladder;
    state.strategy.cfg = {
      ...def.cfg,
      ...raw,
      mmrBufferPct: raw.mmrBufferPct ?? 5.0,
      okxSelectorLev: [3, 5, 10].includes(+raw.okxSelectorLev) ? +raw.okxSelectorLev : 10,
      targetExitUsd: Math.max(1000, +raw.targetExitUsd || 100000),
      ladder
    };
    if (!Array.isArray(state.strategy.steps)) state.strategy.steps = [];
    if (!Array.isArray(state.strategy.logs)) state.strategy.logs = [];
  }
  return state.strategy;
}

function saveStrategy(fn, msg, sync = true) {
  change(() => {
    const st = getStrategy();
    fn(st);
    st._m = Date.now();
  }, msg);
  if (!sync) save(false);
}

// ===== Indicadores técnicos semanales y diarios =====
function calcEMA(arr, period) {
  if (!arr || arr.length < period) return null;
  const k = 2 / (period + 1);
  let ema = sum(arr.slice(0, period)) / period;
  for (let i = period; i < arr.length; i++) ema = arr[i] * k + ema * (1 - k);
  return ema;
}

function calcRSI(arr, period = 14) {
  if (!arr || arr.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = arr[i] - arr[i - 1];
    if (d >= 0) gains += d; else losses -= d;
  }
  let avgG = gains / period, avgL = losses / period;
  for (let i = period + 1; i < arr.length; i++) {
    const d = arr[i] - arr[i - 1];
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
  }
  if (avgL === 0) return avgG === 0 ? 50 : 100;
  return 100 - (100 / (1 + avgG / avgL));
}

function closedWeeklyCloses(candles) {
  if (!Array.isArray(candles) || !candles.length) return [];
  const last = candles.at(-1);
  const ageMs = Date.now() - (+last[0] || 0);
  const closed = ageMs < 6.8 * 864e5 && candles.length > 1 ? candles.slice(0, -1) : candles.slice();
  return closed.map(c => +c[4]).filter(Number.isFinite);
}

function calcStrategyIndicators(cfg) {
  const btcW = state.ohlcv?.['BTC|1w']?.candles || [];
  const btcD = state.ohlcv?.['BTC|1d']?.candles || [];
  const ethBtcW = state.ohlcv?.['ETHBTC|1w']?.candles || [];

  const wCloses = closedWeeklyCloses(btcW);
  const dCloses = btcD.map(c => +c[4]).filter(Number.isFinite);
  const liveBtcUsd = state.prices?.BTC?.usd || (btcW.length ? +btcW.at(-1)[4] : 0) || (dCloses.at(-1) || 0);
  const liveEthUsd = state.prices?.ETH?.usd || 0;

  const sma = (arr, n) => arr.length >= n ? sum(arr.slice(-n)) / n : null;
  const sma200w = sma(wCloses, 200);
  const sma50w = sma(wCloses, 50);
  const sma20w = sma(wCloses, 20);
  const ema21w = calcEMA(wCloses, 21);
  const rsi14w = calcRSI(wCloses, 14);
  const recentHigh = dCloses.length ? Math.max(...dCloses.slice(-90), liveBtcUsd || 0) : liveBtcUsd;
  const drawdownPct = recentHigh > 0 && liveBtcUsd > 0 ? ((liveBtcUsd - recentHigh) / recentHigh) * 100 : 0;
  const mult200w = sma200w && liveBtcUsd ? liveBtcUsd / sma200w : null;

  let closedBelow50w = 0;
  if (wCloses.length >= 52) {
    for (let i = wCloses.length - 1; i >= 50; i--) {
      const s50 = sum(wCloses.slice(i - 50, i)) / 50;
      if (wCloses[i] < s50) closedBelow50w++;
      else break;
    }
  }
  const bmsbTop = Math.max(sma20w || 0, ema21w || 0);
  const aboveBmsb = bmsbTop > 0 && liveBtcUsd >= bmsbTop;
  const ebCloses = closedWeeklyCloses(ethBtcW);
  const ethBtc = (liveEthUsd && liveBtcUsd) ? (liveEthUsd / liveBtcUsd) : (ebCloses.at(-1) || 0);

  return {
    hasWeekly: wCloses.length >= 50,
    wCount: wCloses.length,
    btcPrice: liveBtcUsd,
    ethPrice: liveEthUsd,
    sma200w,
    sma50w,
    sma20w,
    ema21w,
    rsi14w,
    recentHigh,
    drawdownPct,
    mult200w,
    closedBelow50w,
    aboveBmsb,
    ethBtc
  };
}

// ===== Detección automática de aportes bancarios =====
function detectSantanderTransfers(cfg) {
  const rx = new RegExp(cfg.santanderPattern || 'okx|aux cayes|okcoin|kraken|plan btc|cripto', 'i');
  const bankAccs = state.accounts.filter(a => a.kind === 'bank');
  const sanAccs = bankAccs.filter(a => /santander/i.test(a.inst || a.name || ''));
  const targetIds = new Set((sanAccs.length ? sanAccs : bankAccs).map(a => a.id));
  const curMonth = monthKey(today());
  const matches = state.tx
    .filter(t => targetIds.has(t.acc) && t.amount < 0 && (rx.test(t.desc || '') || /#plan\b/i.test(t.note || '')))
    .sort((a, b) => b.date.localeCompare(a.date));
  const monthEur = sum(matches.filter(t => monthKey(t.date) === curMonth).map(t => -t.amount));
  const totalEur = sum(matches.map(t => -t.amount));
  return { hasBank: bankAccs.length > 0, monthEur, totalEur, count: matches.length };
}

// ===== Telemetría viva multi-exchange (OKX + Kraken + Derivados manuales + Órdenes) =====
function readOkxSubaccount(apiKey, sym, bufferPct, fallbackPrice) {
  const acc = state.accounts.find(a => a.api === apiKey);
  const bal = acc ? state.apiBal[acc.id] : null;
  const mgn = acc ? state.apiMargin[acc.id] : null;
  const assets = bal?.assets || {};
  const details = mgn?.details || [];
  const detCoin = details.find(d => d.ccy === sym);
  const detUsdc = details.find(d => d.ccy === 'USDC');

  const qty = detCoin ? Math.max(0, +detCoin.eq || +detCoin.cashBal || 0) : Math.max(0, +assets[sym] || 0);
  const priceUsd = state.prices?.[sym]?.usd || fallbackPrice || 0;
  const grossUsd = qty * priceUsd;
  const usdcLiab = detUsdc ? Math.max(0, +detUsdc.liab || 0) : (assets.USDC < 0 ? Math.abs(+assets.USDC) : 0);
  const usdcCash = detUsdc ? Math.max(0, +detUsdc.cashBal || 0) : Math.max(0, +assets.USDC || 0);
  const totalEqUsd = mgn?.totalEq > 0 ? +mgn.totalEq : Math.max(0, grossUsd + usdcCash - usdcLiab);
  const effLev = totalEqUsd > 0 ? grossUsd / totalEqUsd : 0;
  const buffer = Math.min(0.4, Math.max(0.01, (+bufferPct || 5) / 100));
  const estLiqUsd = (qty > 0 && usdcLiab > 0) ? (usdcLiab / (qty * (1 - buffer))) : null;
  const liqDistPct = (estLiqUsd && priceUsd > 0) ? ((priceUsd - estLiqUsd) / priceUsd) * 100 : null;
  const derivs = (state.apiDerivs || []).filter(d => d.exchange === apiKey || (acc && d.acc === acc.id));

  return {
    connected: !!acc && (!!bal || !!mgn || !!state.workerInfo?.exchanges?.[apiKey]),
    acc, qty, priceUsd, grossUsd, usdcLiab, usdcCash, totalEqUsd,
    adjEqUsd: mgn?.adjEq || 0, mmrUsd: mgn?.mmr || 0,
    mgnRatio: mgn?.mgnRatio ?? null,
    borrowRateUsdc: mgn?.borrowRateUsdc ?? null,
    accruedInterestUsdc: mgn?.accruedInterestUsdc || 0,
    effLev, estLiqUsd, liqDistPct, derivs,
    ts: bal?.ts || mgn?.ts || 0
  };
}

function detectExchangePositions(cfg, usdFx, ind) {
  const byAsset = {};
  const cb = costBasis();
  const ensure = sym => {
    if (!byAsset[sym]) {
      const pUsd = state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? ind.btcPrice : sym === 'ETH' ? ind.ethPrice : 0);
      byAsset[sym] = {
        sym, live: false, hasMarginAcc: false, sources: new Set(), qty: 0, priceUsd: pUsd,
        grossUsd: 0, debtUsd: 0, usdcCashUsd: 0, equityUsd: 0,
        marginUsedUsd: 0, pnlUsd: 0, liqUsd: null, mgnRatio: null, apr: null,
        avgEntryUsd: 0, derivs: [], orders: []
      };
    }
    return byAsset[sym];
  };

  const targetExchanges = ['okx', 'okx_eth', 'kraken', 'kraken_futures'];
  const marginAccIds = new Set();
  // Paso 1: cuentas con Spot Margin activo (deuda o mgnRatio) — su colateral y deuda van acoplados como en Derivados
  for (const ex of targetExchanges) {
    const acc = state.accounts.find(a => a.api === ex);
    if (!acc) continue;
    const bal = state.apiBal[acc.id];
    const mgn = state.apiMargin[acc.id];
    if (!mgn) continue;
    const details = mgn.details || [];
    const liabDet = details.filter(d => (FIAT.includes(d.ccy) || STABLE.includes(d.ccy)) && (+d.liab || 0) > 0);
    const debt = liabDet.length ? sum(liabDet.map(d => +d.liab || 0)) : Object.values(mgn.liabs || {}).reduce((s, l) => s + (+l.liab || 0), 0);
    if (debt <= 1 && mgn.mgnRatio == null) continue;
    marginAccIds.add(acc.id);
    const label = EXCH[ex] || ex;
    const balAssets = bal?.assets || {};
    const stableDetCash = sum(details.filter(d => STABLE.includes(d.ccy) && (+d.cashBal || 0) > 0).map(d => +d.cashBal || 0));
    const cashStable = stableDetCash > 0 ? stableDetCash : (Math.max(0, +balAssets.USDC || 0) + Math.max(0, +balAssets.USDT || 0));
    const riskDetails = details.filter(d => !FIAT.includes(d.ccy) && !STABLE.includes(d.ccy) && (+d.eq || +d.cashBal || 0) > 1e-6);
    let mainSym = riskDetails[0]?.ccy || (ex === 'okx_eth' ? 'ETH' : '');
    let qty = riskDetails[0] ? Math.max(0, +riskDetails[0].eq || +riskDetails[0].cashBal || 0) : 0;
    if (!mainSym || qty <= 0) {
      const cands = Object.entries(balAssets).filter(([k, v]) => !FIAT.includes(k) && !STABLE.includes(k) && +v > 1e-6).sort((x, y) => (+y[1] * priceEUR(y[0])) - (+x[1] * priceEUR(x[0])));
      if (cands.length) { mainSym = normAsset(cands[0][0]); qty = +cands[0][1]; }
    }
    if (!mainSym) mainSym = ex === 'okx_eth' ? 'ETH' : 'BTC';
    const row = ensure(mainSym);
    const pUsd = row.priceUsd || state.prices?.[mainSym]?.usd || (priceEUR(mainSym) * usdFx) || 0;
    row.hasMarginAcc = true;
    row.live = true;
    row.sources.add(label);
    row.qty += qty;
    row.grossUsd += qty * pUsd;
    row.debtUsd += debt;
    row.usdcCashUsd += cashStable;
    if (mgn.totalEq > 0 && riskDetails.length <= 1) row._mgnTotalEq = (row._mgnTotalEq || 0) + (+mgn.totalEq || 0);
    if (mgn.mgnRatio != null) row.mgnRatio = row.mgnRatio == null ? mgn.mgnRatio : Math.min(row.mgnRatio, mgn.mgnRatio);
    if (mgn.borrowRateUsdc != null) row.apr = mgn.borrowRateUsdc;
  }

  // Paso 2: balances spot en exchanges sin deuda de margen (no contaminan el colateral de una cuenta Spot Margin abierta)
  for (const ex of targetExchanges) {
    const acc = state.accounts.find(a => a.api === ex);
    if (!acc || marginAccIds.has(acc.id)) continue;
    const bal = state.apiBal[acc.id];
    const label = EXCH[ex] || ex;
    const assets = bal?.assets || {};
    for (const [rawSym, rawQty] of Object.entries(assets)) {
      const sym = normAsset(rawSym);
      const q = +rawQty || 0;
      if (!sym || FIAT.includes(sym) || STABLE.includes(sym) || Math.abs(q) < 1e-6) continue;
      if (byAsset[sym]?.hasMarginAcc) continue;
      const pUsd = state.prices?.[sym]?.usd || (priceEUR(sym) * usdFx) || 0;
      if (Math.abs(q * pUsd) < 5 && q <= 0) continue;
      const row = ensure(sym);
      row.live = true;
      row.sources.add(label);
      row.qty += q;
      row.grossUsd += q * (row.priceUsd || pUsd);
    }
  }

  // Derivados API + manuales (para que si añades derivados en Plan o Derivados salgan en ambos sitios)
  const allDerivs = [
    ...(state.apiDerivs || []).filter(d => targetExchanges.includes(d.exchange)).map(d => ({ ...d, _api: true })),
    ...(state.derivs || []).filter(d => !d.closeDate).map(d => ({
      id: d.id, symbol: d.instr, markSym: d.markSym, amt: d.side === 'short' ? -Math.abs(+d.size || 0) : Math.abs(+d.size || 0),
      side: d.side, entry: +d.entry || 0, mark: +d.mark || 0, lev: +d.lev || 1,
      margin: +d.margin || 0, liq: +d.liq || null, quote: d.quote || 'USD',
      exchange: d.exchange || 'manual', type: d.type || 'futuro', _api: false
    }))
  ];

  for (const d of allDerivs) {
    const sym = d.markSym || baseSym(d.symbol);
    if (!sym) continue;
    const row = ensure(sym);
    const qMul = d.quote === 'EUR' ? usdFx : 1;
    const sz = Math.abs(+d.amt || 0);
    const markUsd = (+d.mark || row.priceUsd || 0) * qMul;
    const entryUsd = (+d.entry || 0) * qMul;
    const notionalUsd = sz * markUsd;
    const mgnUsd = (+d.margin || (d.lev ? notionalUsd / +d.lev : 0)) * qMul;
    const pnlUsd = d.pnl != null ? (+d.pnl * qMul) : (entryUsd && markUsd ? (markUsd - entryUsd) * sz * (d.side === 'short' ? -1 : 1) : 0);
    const liqUsd = d.liq ? (+d.liq * qMul) : null;

    row.live = true;
    row.sources.add((EXCH[d.exchange] || d.exchange || 'Manual') + (d.type ? ' · ' + d.type : ''));
    row.derivs.push(d);
    row.marginUsedUsd += mgnUsd;
    row.pnlUsd += pnlUsd;
    if (!d._api || row.grossUsd === 0) {
      row.qty += d.side === 'short' ? -sz : sz;
      row.grossUsd += notionalUsd;
      if (d.type === 'margen' && mgnUsd > 0 && notionalUsd > mgnUsd) row.debtUsd += (notionalUsd - mgnUsd);
      else if (d.lev && d.lev > 1 && mgnUsd > 0 && notionalUsd > mgnUsd) row.debtUsd += (notionalUsd - mgnUsd);
    }
    if (entryUsd > 0 && row.avgEntryUsd === 0) row.avgEntryUsd = entryUsd;
    if (liqUsd && liqUsd > 0) row.liqUsd = row.liqUsd ? Math.max(row.liqUsd, liqUsd) : liqUsd;
  }

  // Órdenes límite abiertas sincronizadas de OKX / Kraken
  for (const o of state.apiOrders || []) {
    const sym = baseSym(o.symbol);
    if (!sym) continue;
    const row = ensure(sym);
    row.orders.push(o);
  }

  const buffer = Math.min(0.4, Math.max(0.01, (+cfg.mmrBufferPct || 5) / 100));
  const list = Object.values(byAsset).map(r => {
    r.netDebtUsd = Math.max(0, r.debtUsd - r.usdcCashUsd);
    if (r.hasMarginAcc || !r.derivs.length) {
      // En Spot Margin el valor de mercado (grossUsd) ya incluye la variación de precio; nunca volver a sumar pnlUsd
      r.equityUsd = r.grossUsd > 0 ? Math.max(0, r.grossUsd + r.usdcCashUsd - r.debtUsd) : (r._mgnTotalEq || 0);
    } else {
      r.equityUsd = r.marginUsedUsd > 0 ? Math.max(0, r.marginUsedUsd + r.pnlUsd) : Math.max(0, r.grossUsd - r.netDebtUsd);
    }
    if (r.equityUsd <= 0 && r.marginUsedUsd > 0) r.equityUsd = Math.max(0, r.marginUsedUsd + r.pnlUsd);
    r.effLev = r.equityUsd > 0 && r.grossUsd > 0 ? r.grossUsd / r.equityUsd : (r.derivs[0]?.lev || 1);
    if (!r.liqUsd && r.qty > 0 && r.netDebtUsd > 0) {
      r.liqUsd = r.netDebtUsd / (r.qty * (1 - buffer));
    }
    r.liqDistPct = (r.liqUsd && r.priceUsd > 0) ? ((r.priceUsd - r.liqUsd) / r.priceUsd) * 100 : null;
    if (!r.avgEntryUsd) {
      const c = cb[r.sym];
      if (r.sym === cfg.activeAsset && +cfg.entryPriceUsd > 0) r.avgEntryUsd = +cfg.entryPriceUsd;
      else if (c && c.qty > 0 && c.cost > 0) r.avgEntryUsd = (c.cost / c.qty) * usdFx;
    }
    if (!r.pnlUsd && r.avgEntryUsd > 0 && r.priceUsd > 0 && r.qty > 0) {
      r.pnlUsd = (r.priceUsd - r.avgEntryUsd) * r.qty;
    }
    r.sources = [...r.sources];
    return r;
  }).filter(r => r.live);

  return { byAsset, list };
}

function computeStrategyState() {
  const st = getStrategy(), cfg = st.cfg;
  const usdFx = fx('USD') || 1.08;
  const ind = calcStrategyIndicators(cfg);
  const btc = readOkxSubaccount('okx', 'BTC', cfg.mmrBufferPct, ind.btcPrice);
  const eth = readOkxSubaccount('okx_eth', 'ETH', cfg.mmrBufferPct, ind.ethPrice);
  const detected = detectExchangePositions(cfg, usdFx, ind);
  const santander = detectSantanderTransfers(cfg);

  const liveRate = btc.borrowRateUsdc ?? eth.borrowRateUsdc ?? state.market?._okxRates?.usdcApr ?? 6.0;
  const totalDebtUsd = detected.list.length ? sum(detected.list.map(x => x.netDebtUsd)) : (btc.usdcLiab + eth.usdcLiab);
  const totalGrossUsd = detected.list.length ? sum(detected.list.map(x => x.grossUsd)) : (btc.grossUsd + btc.usdcCash + eth.grossUsd + eth.usdcCash);
  const totalNetUsd = detected.list.length ? sum(detected.list.map(x => x.equityUsd)) : (btc.totalEqUsd + eth.totalEqUsd);
  const totalGrossEur = totalGrossUsd / usdFx;
  const totalNetEur = totalNetUsd / usdFx;
  const annualIntUsd = totalDebtUsd * (liveRate / 100);
  const anyLive = detected.list.length > 0 || (btc.connected && (btc.qty > 0 || btc.usdcLiab > 0 || btc.usdcCash > 0));

  return {
    st, cfg, usdFx, ind, btc, eth,
    byAsset: detected.byAsset,
    allLiveAssets: detected.list,
    santander, liveRate,
    totalDebtUsd, totalGrossUsd, totalNetUsd, totalGrossEur, totalNetEur,
    annualIntUsd,
    mode: anyLive ? 'live' : 'prelaunch',
    steps: st.steps
  };
}

// ===== Motor de escalera DCA progresiva, escudo y escenarios =====
function planHealthForDist(liqDistPct, hasDebt) {
  if (!hasDebt) return { label: 'Sin deuda', cls: 'up', pct: 100 };
  if (liqDistPct >= 40) return { label: 'Muy holgado', cls: 'up', pct: 92 };
  if (liqDistPct >= 25) return { label: 'Holgado', cls: 'up', pct: Math.min(88, liqDistPct * 1.8) };
  if (liqDistPct >= 15) return { label: 'Equilibrado', cls: 'brand', pct: Math.max(36, liqDistPct * 2) };
  if (liqDistPct >= 8) return { label: 'Ajustado', cls: 'warn', pct: Math.max(20, liqDistPct * 2.2) };
  return { label: 'Peligro', cls: 'down', pct: Math.max(8, liqDistPct * 2) };
}

function computePlanSimulation(s) {
  const { cfg, usdFx, ind, byAsset, allLiveAssets, liveRate } = s;
  const syms = [...new Set([...allLiveAssets.map(x => x.sym), 'BTC', 'ETH', 'SOL'])];
  const sym = syms.includes(cfg.activeAsset) ? cfg.activeAsset : (allLiveAssets[0]?.sym || 'BTC');
  const live = byAsset[sym] || null;
  const hasReal = !!(live && live.live && (live.qty > 0 || live.equityUsd > 0));

  const priceUsd = live?.priceUsd || state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? (ind.btcPrice || 43500) : sym === 'ETH' ? (ind.ethPrice || 1700) : 100);
  const buffer = Math.min(0.4, Math.max(0.01, (+cfg.mmrBufferPct || 5) / 100));

  // 1) Posición REAL actual (nunca se sobreescribe con la escalera)
  let baseQty = 0, baseDebtUsd = 0, baseEquityUsd = 0, baseEntryUsd = 0, baseLiqUsd = 0, mgnRatio = null;
  const baseEntryEstimated = !(+cfg.entryPriceUsd > 0) && !(hasReal && !cfg.simOverride ? live.avgEntryUsd > 0 : +cfg.simEntryUsd > 0);
  if (hasReal && !cfg.simOverride) {
    baseQty = Math.max(0, live.qty || 0);
    baseDebtUsd = Math.max(0, live.netDebtUsd ?? live.debtUsd ?? 0);
    baseEquityUsd = live.equityUsd > 0 ? live.equityUsd : Math.max(0, baseQty * priceUsd - baseDebtUsd);
    baseEntryUsd = +cfg.entryPriceUsd > 0 ? +cfg.entryPriceUsd : (live.avgEntryUsd > 0 ? live.avgEntryUsd : priceUsd);
    baseLiqUsd = live.liqUsd || (baseQty > 0 && baseDebtUsd > 0 ? baseDebtUsd / (baseQty * (1 - buffer)) : 0);
    mgnRatio = live.mgnRatio ?? (baseDebtUsd > 0 && baseQty > 0 ? (baseQty * priceUsd) / (baseDebtUsd * 1.04) : null);
  } else {
    baseQty = Math.max(0.0001, +cfg.simBtcQty || (1000 * usdFx / Math.max(1, priceUsd)));
    baseDebtUsd = Math.max(0, +cfg.simDebtUsd || 0);
    baseEntryUsd = +cfg.entryPriceUsd > 0 ? +cfg.entryPriceUsd : (+cfg.simEntryUsd || priceUsd);
    baseEquityUsd = Math.max(0, baseQty * priceUsd - baseDebtUsd);
    baseLiqUsd = baseQty > 0 && baseDebtUsd > 0 ? baseDebtUsd / (baseQty * (1 - buffer)) : 0;
  }

  const baseNotionalUsd = baseQty * priceUsd;
  const baseEquityEur = baseEquityUsd / usdFx;
  const baseLev = baseEquityUsd > 0 && baseNotionalUsd > 0 ? (baseNotionalUsd / baseEquityUsd) : 1;
  const baseLiqDistPct = (baseLiqUsd > 0 && priceUsd > 0) ? Math.max(0, ((priceUsd - baseLiqUsd) / priceUsd) * 100) : 100;
  const rawCostOwn = baseQty * (baseEntryUsd || priceUsd) - baseDebtUsd;
  const baseCostOwnUsd = rawCostOwn > 10 ? rawCostOwn : Math.max(1, baseEquityUsd);
  const spotEntryRefUsd = rawCostOwn > 10 ? (baseEntryUsd || priceUsd) : priceUsd;
  const basePnlUsd = baseEntryUsd > 0 ? (priceUsd - baseEntryUsd) * baseQty : 0;
  const baseHealth = planHealthForDist(baseLiqDistPct, baseDebtUsd > 0);
  const annualCostEur = (baseDebtUsd * (liveRate / 100)) / usdFx;

  // 2) Simulación acumulada de la Escalera DCA Progresiva
  const selectorLev = [3, 5, 10].includes(+cfg.okxSelectorLev) ? +cfg.okxSelectorLev : 10;
  const rawTargetExit = Math.max(10, +cfg.targetExitUsd || 100000);
  const targetExitUsd = (sym !== 'BTC' && priceUsd > 0 && (rawTargetExit < priceUsd * 0.2 || rawTargetExit > priceUsd * 5))
    ? Math.max(10, Math.round(priceUsd * 2))
    : rawTargetExit;
  const feeRate = 0.0008; // OKX Maker 0,08 %
  const sortedRungs = (cfg.ladder || []).slice().sort((a, b) => (+b.priceUsd || 0) - (+a.priceUsd || 0));

  let runQty = baseQty;
  let runDebt = baseDebtUsd;
  let runCostUsd = baseQty * (baseEntryUsd || priceUsd);
  let runLiq = baseLiqUsd;
  let priorLiq = false;
  const rungs = [];

  sortedRungs.forEach((r, idx) => {
    const rungNum = idx + 1;
    const px = Math.max(1, +r.priceUsd || 0);
    const amt = Math.max(0, +r.amountUsd || 0);
    if (!r.enabled || amt <= 0) {
      rungs.push({ ...r, rungNum, simulated: false, okxStatus: 'off' });
      return;
    }
    const prevLiq = runLiq;
    const equityBefore = runQty * px - runDebt;
    const addQty = (amt * (1 - feeRate)) / px;
    runQty += addQty;
    runDebt += amt;
    runCostUsd += amt;
    const newAvgEntry = runQty > 0 ? runCostUsd / runQty : px;
    runLiq = runQty > 0 && runDebt > 0 ? runDebt / (runQty * (1 - buffer)) : 0;
    const cushionBelowRungPct = runLiq > 0 ? ((px - runLiq) / px) * 100 : 100;
    // En OKX Spot Margin con selector Lx, el préstamo máximo es (L - 1) × equity ⇒ equity requerida = deuda / (L - 1)
    const equityAfter = runQty * px - runDebt;
    const reqInitMargin = runDebt / Math.max(1, selectorLev - 1);
    const reqInitMargin10x = runDebt / 9;
    const marginFree = equityAfter - reqInitMargin;
    const effLevAtFill = equityAfter > 0 ? (runQty * px) / equityAfter : 99;
    let okxStatus = 'ok';
    if (priorLiq || (prevLiq > 0 && px <= prevLiq) || equityBefore <= 0 || equityAfter <= 0 || runLiq >= px) {
      okxStatus = 'liq';
      priorLiq = true;
    } else if (equityAfter < reqInitMargin) {
      okxStatus = equityAfter >= reqInitMargin10x ? 'need10x' : 'blocked';
    }

    const hitLiqAtTarget = okxStatus === 'liq' || (runLiq > 0 && targetExitUsd <= runLiq);
    const equityAtTargetUsd = hitLiqAtTarget ? 0 : Math.max(0, runQty * targetExitUsd - runDebt);
    const roiAtTargetPct = hitLiqAtTarget ? -100 : (baseCostOwnUsd > 0 ? ((equityAtTargetUsd - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0);
    rungs.push({
      ...r,
      rungNum,
      simulated: true,
      addQty,
      cumQty: runQty,
      cumDebtUsd: runDebt,
      newAvgEntry,
      newLiq: runLiq,
      cushionBelowRungPct,
      equityBefore,
      equityAfter,
      reqInitMargin,
      marginFree,
      effLevAtFill,
      okxStatus,
      hitLiqAtTarget,
      equityAtTargetUsd,
      roiAtTargetPct
    });
  });

  const activeRungs = rungs.filter(r => r.simulated);
  const extraPlannedUsd = sum(activeRungs.map(r => +r.amountUsd || 0));
  const avgLadderEntry = activeRungs.length && (runQty - baseQty) > 0 ? extraPlannedUsd / (runQty - baseQty) : 0;
  const finalQty = runQty;
  const finalDebtUsd = runDebt;
  const finalAvgEntryUsd = finalQty > 0 ? runCostUsd / finalQty : priceUsd;
  const finalLiqUsd = finalQty > 0 && finalDebtUsd > 0 ? finalDebtUsd / (finalQty * (1 - buffer)) : 0;
  const finalLiqDistPct = finalLiqUsd > 0 && priceUsd > 0 ? ((priceUsd - finalLiqUsd) / priceUsd) * 100 : 100;
  const lowestRung = activeRungs.length ? activeRungs.at(-1) : null;
  const lowestRungPx = lowestRung ? lowestRung.priceUsd : priceUsd;
  const lowestRungNum = lowestRung ? lowestRung.rungNum : 1;
  const lowestCushionPct = finalLiqUsd > 0 && lowestRungPx > 0 ? ((lowestRungPx - finalLiqUsd) / lowestRungPx) * 100 : 100;

  // 3) Escudo mensual (amortizar deuda con euros externos = 0 € IRPF)
  const monthlyEur = Math.max(0, +cfg.monthlyEur || 0);
  const monthlyUsd = monthlyEur * usdFx;
  const shieldDebtToday = Math.max(0, baseDebtUsd - monthlyUsd);
  const shieldLiqToday = shieldDebtToday > 0 && baseQty > 0 ? shieldDebtToday / (baseQty * (1 - buffer)) : 0;
  const shieldDebtLadder = Math.max(0, finalDebtUsd - monthlyUsd);
  const shieldLiqLadder = shieldDebtLadder > 0 && finalQty > 0 ? shieldDebtLadder / (finalQty * (1 - buffer)) : 0;
  const activeShieldLiq = activeRungs.length ? shieldLiqLadder : shieldLiqToday;
  const activeShieldDebt = activeRungs.length ? shieldDebtLadder : shieldDebtToday;
  const activeShieldLiqDistPct = activeShieldLiq > 0 && priceUsd > 0 ? ((priceUsd - activeShieldLiq) / priceUsd) * 100 : 100;
  const activeShieldHealth = planHealthForDist(Math.max(0, activeShieldLiqDistPct), activeShieldDebt > 0);

  // 4) Escenarios comparativos al precio objetivo `targetExitUsd`
  const spotOnlyQty = baseCostOwnUsd / Math.max(1, spotEntryRefUsd);
  const spotEndUsd = spotOnlyQty * targetExitUsd;
  const realHitLiq = baseLiqUsd > 0 && targetExitUsd <= baseLiqUsd;
  const realEndUsd = realHitLiq ? 0 : Math.max(0, baseQty * targetExitUsd - baseDebtUsd);
  const ladderHitLiq = priorLiq || (finalLiqUsd > 0 && targetExitUsd <= finalLiqUsd);
  const ladderEndUsd = ladderHitLiq ? 0 : Math.max(0, finalQty * targetExitUsd - finalDebtUsd);

  const scenarios = {
    targetExitUsd,
    spotEndEur: spotEndUsd / usdFx,
    spotRoiPct: baseCostOwnUsd > 0 ? ((spotEndUsd - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0,
    realEndEur: realEndUsd / usdFx,
    realRoiPct: baseCostOwnUsd > 0 ? ((realEndUsd - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0,
    realHitLiq,
    ladderEndEur: ladderEndUsd / usdFx,
    ladderRoiPct: baseCostOwnUsd > 0 ? ((ladderEndUsd - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0,
    ladderHitLiq
  };

  // 5) Asistente mensual (4 prioridades de la estrategia)
  const ethBtc = ind.ethBtc || 0;
  let monthlyAction = { mode: 'DRY_POWDER', tag: 'Reserva táctica', cls: 'brand', title: 'Aparcar ' + nf(monthlyEur, 0) + ' € en USDC como colchón', detail: 'No persigas subidas verticales. Dejar los USDC en cuenta reduce deuda e intereses con 0 € de IRPF hasta la próxima caída.' };
  if ((baseDebtUsd > 0 && (baseLev > 3.2 || baseLiqDistPct < 20)) || liveRate >= (cfg.usdcAprAlert || 12)) {
    monthlyAction = { mode: 'REPAY_DEBT', tag: 'Escudo defensivo', cls: 'warn', title: 'Amortizar deuda USDC con ' + nf(monthlyEur, 0) + ' € (0 € IRPF)', detail: 'Baja tu apalancamiento y desploma la liquidación de ' + nf(baseLiqUsd, 0) + ' $ a ' + (shieldLiqToday > 0 ? nf(shieldLiqToday, 0) + ' $' : '0 $ (sin deuda)') + ' sin vender ni un satoshi.' };
  } else if (ethBtc > 0 && ethBtc <= (cfg.ethBtcMax || 0.0265) && (!ind.hasWeekly || ind.aboveBmsb || ind.drawdownPct > -12)) {
    monthlyAction = { mode: 'DEPLOY_ETH_ALPHA', tag: 'Rotación ETH/BTC', cls: 'up', title: 'Desviar ' + nf(monthlyEur, 0) + ' € a Subcuenta 2 (ETH_ALPHA)', detail: 'ETH/BTC en zona de valor (' + nf(ethBtc, 4) + ' ≤ ' + cfg.ethBtcMax + ') con BTC estable. Usa Spot Margin 2,5x o X-Perps aislado sin tocar tu BTC.' };
  } else if (activeRungs.length && priceUsd <= activeRungs[0].priceUsd * 1.08) {
    monthlyAction = { mode: 'BUY_BTC_PULLBACK', tag: 'Escalera activa', cls: 'up', title: 'Respaldar escalones de caída con ' + nf(monthlyEur, 0) + ' €', detail: 'El precio está cerca de tu primer escalón (' + nf(activeRungs[0].priceUsd, 0) + ' $). Guarda estos USDC para ejecutar o amortizar si perfora los ' + nf(lowestRungPx, 0) + ' $.' };
  }

  return {
    syms, sym, live, hasReal, usingLive: hasReal && !cfg.simOverride,
    priceUsd, usdFx, liveRate, annualCostEur,
    real: {
      qty: baseQty, debtUsd: baseDebtUsd, equityUsd: baseEquityUsd, equityEur: baseEquityEur,
      notionalUsd: baseNotionalUsd, lev: baseLev, entryUsd: baseEntryUsd, entryEstimated: baseEntryEstimated,
      pnlUsd: basePnlUsd, pnlEur: basePnlUsd / usdFx,
      liqUsd: baseLiqUsd, liqDistPct: baseLiqDistPct, mgnRatio, health: baseHealth,
      costOwnUsd: baseCostOwnUsd
    },
    ladder: {
      rungs, activeCount: activeRungs.length, extraPlannedUsd, avgLadderEntry,
      finalQty, finalDebtUsd, finalAvgEntryUsd, finalLiqUsd, finalLiqDistPct,
      lowestRungPx, lowestRungNum, lowestCushionPct,
      health: planHealthForDist(Math.max(0, finalLiqDistPct), finalDebtUsd > 0),
      anyNeed10x: activeRungs.some(r => r.okxStatus === 'need10x'),
      anyBlocked: activeRungs.some(r => r.okxStatus === 'blocked' || r.okxStatus === 'liq')
    },
    shield: {
      enabled: !!cfg.applyMonthlyShield,
      monthlyEur, monthlyUsd,
      todayLiqUsd: shieldLiqToday, ladderLiqUsd: shieldLiqLadder,
      activeLiqUsd: activeShieldLiq, activeDebtUsd: activeShieldDebt,
      activeLiqDistPct: activeShieldLiqDistPct, activeHealth: activeShieldHealth
    },
    orders: live?.orders || [],
    selectorLev,
    scenarios,
    monthlyAction
  };
}

// ===== Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) =====
function simulateAutoRepay(s, exitPriceUsd, scope = planAutoRepayScope) {
  const sim = computePlanSimulation(s);
  const sym = sim.sym || 'BTC';
  const { usdFx, liveRate } = s;
  const useLadder = scope === 'ladder' && sim.ladder.activeCount > 0;
  const debtUsd = useLadder ? sim.ladder.finalDebtUsd : sim.real.debtUsd;
  const totalQty = useLadder ? sim.ladder.finalQty : sim.real.qty;
  const btcToSell = (exitPriceUsd > 0 && debtUsd > 0) ? Math.min(totalQty, (debtUsd / exitPriceUsd) * 1.01) : 0;
  const proceedsEur = (btcToSell * exitPriceUsd) / usdFx;
  const cb = costBasis()[sym];
  const avgEntryUsd = useLadder ? sim.ladder.finalAvgEntryUsd : (sim.real.entryUsd || sim.priceUsd);
  const avgCostEurPerUnit = (cb && cb.qty > 0 && cb.cost > 0) ? (cb.cost / cb.qty) : (avgEntryUsd / usdFx);
  const costBasisEur = btcToSell * avgCostEurPerUnit;
  const gainEur = proceedsEur - costBasisEur;
  const irpfEur = gainEur > 0 ? cuotaAhorro(gainEur) : 0;
  const keptBtc = Math.max(0, totalQty - btcToSell);
  const netAfterTaxEur = Math.max(0, (keptBtc * exitPriceUsd) / usdFx - irpfEur);
  return {
    sym, scope: useLadder ? 'ladder' : 'real',
    exitPriceUsd, debtUsd, totalQty, btcToSell, proceedsEur, costBasisEur,
    gainEur, irpfEur, keptBtc, netAfterTaxEur,
    usedRealFifo: !!(cb && cb.qty > 0 && cb.cost > 0), liveRate
  };
}

function strategyAlerts() {
  const s = computeStrategyState(), { cfg, ind, btc } = s;
  const out = [];
  if (s.mode === 'live' && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioDanger) {
    out.push({
      id: 'strat_mgn_danger', lvl: 'err',
      title: 'Margen OKX en peligro (MMR ' + nf(btc.mgnRatio * 100, 0) + ' %)',
      desc: 'Aporta colateral o amortiza deuda USDC para alejar la liquidación.',
      txt: 'Plan: MMR OKX en ' + nf(btc.mgnRatio * 100, 0) + ' % (peligro).',
      actionLabel: 'Abrir Plan', actionAttr: 'data-go="inversiones" data-inv-plan="1"'
    });
  } else if (s.mode === 'live' && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioWarn) {
    out.push({
      id: 'strat_mgn_warn', lvl: 'warn',
      title: 'Vigilar margen OKX (MMR ' + nf(btc.mgnRatio * 100, 0) + ' %)',
      desc: 'El margen está por debajo del umbral de confort configurado.',
      txt: 'Plan: MMR OKX en ' + nf(btc.mgnRatio * 100, 0) + ' % · vigilar margen.',
      actionLabel: 'Abrir Plan', actionAttr: 'data-go="inversiones" data-inv-plan="1"'
    });
  }
  if (s.mode === 'live' && s.liveRate >= cfg.usdcAprAlert) {
    out.push({
      id: 'strat_usdc_apr', lvl: 'warn',
      title: 'Préstamo USDC caro (' + nf(s.liveRate, 1) + ' % TAE)',
      desc: 'Supera el ' + nf(cfg.usdcAprAlert, 0) + ' % TAE: prioriza amortizar deuda con tu aporte mensual.',
      txt: 'Plan: préstamo USDC al ' + nf(s.liveRate, 1) + ' % TAE.',
      actionLabel: 'Abrir Plan', actionAttr: 'data-go="inversiones" data-inv-plan="1"'
    });
  }
  // Solo alertar por 50W SMA si el apalancamiento o cercanía a liquidación supone riesgo real
  const activeRows = s.allLiveAssets.filter(x => x.netDebtUsd > 0);
  const maxEffLev = activeRows.length ? Math.max(...activeRows.map(x => x.effLev || 0)) : 0;
  const dists = activeRows.map(x => x.liqDistPct).filter(x => x != null && isFinite(x));
  const minLiqDist = dists.length ? Math.min(...dists) : null;
  if (ind.closedBelow50w >= 2 && s.mode === 'live' && s.totalDebtUsd > 0 && (maxEffLev >= 2.5 || (minLiqDist != null && minLiqDist < 30))) {
    out.push({
      id: 'strat_50w_exit', lvl: 'warn',
      title: 'BTC bajo la media 50W (' + ind.closedBelow50w + ' semanas)',
      desc: 'Tu apalancamiento actual es ' + nf(maxEffLev, 2) + 'x. Revisa tus escalones de caída y tu escudo mensual.',
      txt: 'Plan: ' + ind.closedBelow50w + ' cierres bajo 50W SMA · vigilar apalancamiento (' + nf(maxEffLev, 1) + 'x).',
      actionLabel: 'Abrir Plan', actionAttr: 'data-go="inversiones" data-inv-plan="1"'
    });
  }
  if (s.totalGrossEur >= cfg.m721WarnEur) {
    out.push({
      id: 'strat_721_warn', lvl: 'info',
      title: 'Cerca del umbral Modelo 721 (' + money(s.totalGrossEur, { d: 0 }) + ')',
      desc: 'Si superas 50.000 € en exchanges extranjeros a 31 de diciembre, toca declararlo.',
      txt: 'Modelo 721: saldo bruto en exchanges ' + money(s.totalGrossEur, { d: 0 }) + '.',
      actionLabel: 'Ver Impuestos', actionAttr: 'data-go="impuestos"'
    });
  }
  return out;
}

function strategySummaryForAI() {
  const s = computeStrategyState(), sim = computePlanSimulation(s);
  return {
    mode: s.mode,
    activeAsset: sim.sym,
    realPosition: {
      qty: round(sim.real.qty, 6),
      priceUsd: round(sim.priceUsd, 0),
      entryUsd: round(sim.real.entryUsd, 0),
      equityEur: round(sim.real.equityEur, 0),
      equityUsd: round(sim.real.equityUsd, 0),
      debtUsd: round(sim.real.debtUsd, 0),
      effLev: round(sim.real.lev, 2),
      liqUsd: round(sim.real.liqUsd, 0),
      liqDistPct: round(sim.real.liqDistPct, 1),
      mmrPct: sim.real.mgnRatio != null ? round(sim.real.mgnRatio * 100, 1) : null
    },
    ladder: {
      rungs: sim.ladder.rungs.filter(r => r.simulated).map(r => ({ priceUsd: r.priceUsd, amountUsd: r.amountUsd, cumQty: round(r.cumQty, 5), cumDebtUsd: round(r.cumDebtUsd, 0), newLiqUsd: round(r.newLiq, 0), okxStatus: r.okxStatus })),
      finalLiqUsd: round(sim.ladder.finalLiqUsd, 0),
      targetExitUsd: sim.scenarios.targetExitUsd,
      targetEquityEur: round(sim.scenarios.ladderEndEur, 0),
      targetRoiPct: round(sim.scenarios.ladderRoiPct, 0)
    },
    openOrders: sim.orders.map(o => ({ symbol: o.symbol, side: o.side, price: o.price, amountUsd: round(o.amountUsd, 0), lever: o.lever })),
    usdcAprPct: round(s.liveRate, 2),
    monthlyShieldEur: sim.shield.monthlyEur,
    shieldLiqUsd: round(sim.shield.activeLiqUsd, 0)
  };
}

// ===== Gráfico SVG del Plan (3 zonas limpias: histórico, niveles y etiquetas sin solape) =====
function renderPlanPriceMapSVG(sim) {
  const isMob = narrow();
  const w = isMob ? 344 : 640, padT = 18, padB = 16, padL = 6, padR = 6;
  const ohlcv = state.ohlcv?.[sim.sym + '|1d']?.candles || [];
  const rawHist = ohlcv.slice(-45).map(c => +c[4]).filter(v => Number.isFinite(v) && v > 0);
  const pricesRef = rawHist.length >= 6
    ? [...rawHist, sim.priceUsd]
    : [sim.priceUsd * 0.94, sim.priceUsd * 1.04, sim.priceUsd * 0.97, sim.priceUsd];

  const activeRungs = sim.ladder.rungs.filter(r => r.simulated);
  const openOrds = sim.orders.slice(0, 4).filter(o => (+o.price || 0) > 0 && !activeRungs.some(r => Math.abs(r.priceUsd - (+o.price || 0)) < 150));
  const shieldOn = !!sim.shield.enabled;
  const hasLadderLiq = activeRungs.length > 0 && sim.ladder.finalLiqUsd > 0 && Math.abs(sim.real.liqUsd - sim.ladder.finalLiqUsd) >= 250;
  const sameLiq = sim.real.liqUsd > 0 && !hasLadderLiq;

  // Anclar la escala vertical a la zona accionable (precio actual, escalones y liquidaciones)
  // acotando picos históricos lejanos para no aplastar los niveles en el tercio inferior.
  const levelVals = [sim.priceUsd, ...activeRungs.map(r => r.priceUsd), ...openOrds.map(o => +o.price)];
  if (sim.real.liqUsd > 0) levelVals.push(sim.real.liqUsd);
  if (activeRungs.length && sim.ladder.finalLiqUsd > 0) levelVals.push(sim.ladder.finalLiqUsd);
  if (shieldOn && sim.shield.activeLiqUsd > 0) levelVals.push(sim.shield.activeLiqUsd);

  const lvlMin = Math.min(...levelVals), lvlMax = Math.max(...levelVals);
  const lvlSpan = Math.max(lvlMax - lvlMin, sim.priceUsd * 0.16, 1);
  const histMax = Math.max(...pricesRef), histMin = Math.min(...pricesRef);
  const topBound = Math.max(lvlMax, Math.min(histMax, lvlMax + lvlSpan * 0.42));
  const botBound = Math.min(lvlMin, Math.max(histMin, Math.max(0, lvlMin - lvlSpan * 0.18)));
  const minY = Math.max(0, botBound - lvlSpan * 0.10);
  const maxY = topBound + lvlSpan * 0.10;
  const spanY = Math.max(1, maxY - minY);

  const fmtDist = pctVal => pctVal <= 0 ? 'LIQ' : '−' + nf(pctVal, 0) + '%';
  const rawLevels = [];

  if (sim.real.liqUsd > 0) {
    rawLevels.push({
      val: sim.real.liqUsd,
      color: sameLiq ? 'var(--down)' : 'var(--warn)',
      width: sameLiq ? '1.7' : '1.3',
      dash: sameLiq ? '' : '4 3',
      weight: '660',
      text: (sameLiq ? 'Liq. ' : 'Liq. hoy ') + nf(sim.real.liqUsd, 0) + ' $ (' + fmtDist(sim.real.liqDistPct) + ')'
    });
  }
  if (hasLadderLiq) {
    rawLevels.push({
      val: sim.ladder.finalLiqUsd,
      color: 'var(--down)',
      width: shieldOn ? '1.3' : '1.8',
      dash: shieldOn ? '4 3' : '',
      weight: '680',
      text: (isMob ? 'Liq. esc. ' : 'Liq. escalera ') + nf(sim.ladder.finalLiqUsd, 0) + ' $ (' + fmtDist(sim.ladder.finalLiqDistPct) + ')'
    });
  }
  if (shieldOn && sim.shield.activeLiqUsd > 0) {
    rawLevels.push({
      val: sim.shield.activeLiqUsd,
      color: 'var(--flow)',
      width: '1.6',
      dash: '3 2',
      weight: '670',
      text: (isMob ? 'Escudo · ' : 'Escudo +' + nf(sim.shield.monthlyEur, 0) + '€ · ') + nf(sim.shield.activeLiqUsd, 0) + ' $ (' + fmtDist(sim.shield.activeLiqDistPct) + ')'
    });
  }
  activeRungs.forEach(r => {
    rawLevels.push({
      val: r.priceUsd,
      color: r.okxStatus === 'liq' ? 'var(--down)' : 'var(--up)',
      width: '1.25',
      dash: '4 3',
      weight: '630',
      text: 'E' + r.rungNum + ' · ' + nf(r.priceUsd, 0) + ' $ (+' + nf(r.amountUsd, 0) + '$)'
    });
  });
  openOrds.forEach(o => {
    const px = +o.price || 0;
    rawLevels.push({
      val: px,
      color: 'var(--up)',
      width: '1.5',
      dash: '',
      weight: '660',
      text: 'OKX ' + nf(px, 0) + ' $ (' + nf(o.amountUsd, 0) + '$)'
    });
  });
  rawLevels.push({
    val: sim.priceUsd,
    color: 'var(--brand)',
    textColor: 'var(--ink)',
    width: '2',
    dash: '',
    weight: '740',
    size: isMob ? 10.5 : 11.5,
    isNow: true,
    text: esc(sim.sym) + ' hoy · ' + nf(sim.priceUsd, 0) + ' $'
  });

  const minGap = isMob ? 19 : 21;
  const h = Math.max(isMob ? 268 : 272, rawLevels.length * (minGap + 5) + padT + padB + 12);
  const Y = v => padT + (maxY - v) / spanY * (h - padT - padB);

  // 3 zonas horizontales sin solape entre líneas de precio y etiquetas
  const splitX = isMob ? 86 : 206;
  const lineEndX = isMob ? 168 : 418;
  const labelX = lineEndX + (isMob ? 10 : 14);
  const labelBoxW = w - padR - labelX;

  const sparkPts = pricesRef.map((v, i) => {
    const x = padL + (i / Math.max(1, pricesRef.length - 1)) * (splitX - padL);
    return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(v).toFixed(1);
  }).join(' ');
  const sparkArea = sparkPts + ' L' + splitX.toFixed(1) + ' ' + (h - padB).toFixed(1) + ' L' + padL.toFixed(1) + ' ' + (h - padB).toFixed(1) + ' Z';

  // Zona sombreada de liquidación (se reduce visualmente al activar el escudo mensual)
  const baseDanger = (activeRungs.length && sim.ladder.finalLiqUsd > 0) ? sim.ladder.finalLiqUsd : sim.real.liqUsd;
  const dangerLiq = shieldOn
    ? (sim.shield.activeDebtUsd > 0 ? sim.shield.activeLiqUsd : 0)
    : baseDanger;
  let dangerRect = '';
  if (dangerLiq > 0) {
    const yd = Math.max(padT, Math.min(h - padB - 4, Y(dangerLiq)));
    dangerRect = '<rect x="' + splitX + '" y="' + yd.toFixed(1) + '" width="' + (lineEndX - splitX) + '" height="' + Math.max(4, h - padB - yd).toFixed(1) + '" fill="var(--down)" opacity="0.12" rx="3"/>';
  }

  const lines = [];
  const labels = rawLevels.map(lv => {
    const y = Math.max(padT, Math.min(h - padB, Y(lv.val)));
    lines.push(
      '<line x1="' + splitX + '" x2="' + lineEndX + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + lv.color + '" stroke-width="' + lv.width + '"' + (lv.dash ? ' stroke-dasharray="' + lv.dash + '"' : '') + ' opacity="' + (lv.isNow ? '1' : '0.92') + '"/>'
      + '<circle cx="' + lineEndX + '" cy="' + y.toFixed(1) + '" r="' + (lv.isNow ? '3' : '2.2') + '" fill="' + lv.color + '"/>'
    );
    if (lv.isNow) {
      lines.push('<circle cx="' + splitX + '" cy="' + y.toFixed(1) + '" r="4.2" fill="var(--brand)" stroke="var(--panel)" stroke-width="1.5"/>');
    }
    return { ...lv, y };
  });

  // Algoritmo anti-colisión centrado en el eje Y de la columna derecha
  const topLim = padT + 7, botLim = h - padB - 4;
  const placed = labels.map((l, i) => ({ ...l, i, cy: Math.max(topLim, Math.min(botLim, l.y)) })).sort((a, b) => a.cy - b.cy);
  for (let i = 1; i < placed.length; i++) {
    if (placed[i].cy - placed[i - 1].cy < minGap) placed[i].cy = placed[i - 1].cy + minGap;
  }
  if (placed.length && placed.at(-1).cy > botLim) {
    placed[placed.length - 1].cy = botLim;
    for (let i = placed.length - 2; i >= 0; i--) {
      if (placed[i + 1].cy - placed[i].cy < minGap) placed[i].cy = placed[i + 1].cy - minGap;
    }
  }

  const labelSvg = placed.map(l => {
    const fsz = l.size || (isMob ? 9.6 : 10.6);
    const pillH = fsz + 6;
    const pillY = l.cy - pillH / 2;
    const textY = l.cy + fsz * 0.35;
    const midX = lineEndX + (labelX - lineEndX) * 0.5;
    const conn = '<path d="M' + (lineEndX + 2.5).toFixed(1) + ' ' + l.y.toFixed(1) + ' C' + midX.toFixed(1) + ' ' + l.y.toFixed(1) + ' ' + midX.toFixed(1) + ' ' + l.cy.toFixed(1) + ' ' + (labelX - 2).toFixed(1) + ' ' + l.cy.toFixed(1) + '" fill="none" stroke="' + l.color + '" stroke-width="1" opacity="' + (Math.abs(l.cy - l.y) > 2 ? '0.68' : '0.38') + '"/>';
    const bg = '<rect x="' + labelX + '" y="' + pillY.toFixed(1) + '" width="' + labelBoxW + '" height="' + pillH.toFixed(1) + '" rx="4" fill="var(--panel2)" fill-opacity="0.92" stroke="' + (l.isNow ? 'var(--brand)' : 'var(--line)') + '" stroke-opacity="' + (l.isNow ? '0.55' : '0.75') + '" stroke-width="0.7"/>';
    const txtStyle = 'fill:' + (l.textColor || l.color) + ';font-size:' + fsz + 'px;font-weight:' + l.weight + ';font-variant-numeric:tabular-nums';
    return conn + bg + '<text x="' + (labelX + 5) + '" y="' + textY.toFixed(1) + '" style="' + txtStyle + '">' + esc(l.text) + '</text>';
  }).join('');

  return '<svg class="plan-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Mapa de precio, escalones y liquidación">'
    + '<defs><clipPath id="plan-spark-clip"><rect x="' + padL + '" y="' + (padT - 4) + '" width="' + (splitX - padL + 2) + '" height="' + (h - padT - padB + 8) + '"/></clipPath>'
    + '<linearGradient id="plan-spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--ink3)" stop-opacity="0.06"/><stop offset="100%" stop-color="var(--ink3)" stop-opacity="0"/></linearGradient></defs>'
    + '<g clip-path="url(#plan-spark-clip)"><path d="' + sparkArea + '" fill="url(#plan-spark-fill)"/><path d="' + sparkPts + '" fill="none" stroke="var(--ink3)" stroke-width="1.6" opacity="0.82"/></g>'
    + '<line x1="' + splitX + '" x2="' + splitX + '" y1="' + padT + '" y2="' + (h - padB) + '" stroke="var(--line)" stroke-dasharray="2 3"/>'
    + dangerRect + lines.join('') + labelSvg + '</svg>';
}

function renderPlanScenarioHTML(sim) {
  const sc = sim.scenarios;
  const isBtc = sim.sym === 'BTC';
  const sMin = isBtc ? 20000 : Math.max(10, Math.round(sim.priceUsd * 0.4));
  const sMax = isBtc ? 150000 : Math.max(sMin * 4, Math.round(sim.priceUsd * 3.5));
  const sStep = isBtc ? 2500 : Math.max(1, Math.round((sMax - sMin) / 60));
  const chips = isBtc ? [37000, 60000, 80000, 100000, 130000] : [0.8, 1.25, 1.75, 2.25, 3].map(m => Math.max(10, Math.round(sim.priceUsd * m)));
  const fmtChip = v => v >= 10000 ? nf(v / 1000, 0) + 'k $' : nf(v, 0) + ' $';
  const maxV = Math.max(100, sc.spotEndEur, sc.realEndEur, sc.ladderEndEur);
  const wSpot = Math.max(4, Math.min(100, (sc.spotEndEur / maxV) * 100));
  const wReal = sc.realHitLiq ? 4 : Math.max(4, Math.min(100, (sc.realEndEur / maxV) * 100));
  const wLad = sc.ladderHitLiq ? 4 : Math.max(4, Math.min(100, (sc.ladderEndEur / maxV) * 100));
  return '<div class="plan-whatif-ctrl">'
    + '<div class="plan-ctrl-head"><span>Si ' + esc(sim.sym) + ' llega a</span><b id="pv-targetExitUsd">' + nf(sc.targetExitUsd, 0) + ' $</b></div>'
    + '<input type="range" min="' + sMin + '" max="' + sMax + '" step="' + sStep + '" value="' + sc.targetExitUsd + '" data-plan-ctrl="targetExitUsd">'
    + '<div class="row mt-6">' + chips.map(v => '<button type="button" class="chip" aria-pressed="' + (sc.targetExitUsd === v) + '" data-plan-set="targetExitUsd" data-val="' + v + '">' + fmtChip(v) + '</button>').join('') + '</div>'
    + '</div>'
    + '<div id="plan-whatif-out" class="plan-whatif-bars">'
    + '<div class="plan-cmp-row"><span>Spot equivalente (1x)</span><b>' + money(sc.spotEndEur, { d: 0 }) + ' <small class="' + cls(sc.spotRoiPct) + '">(' + (sc.spotRoiPct >= 0 ? '+' : '') + nf(sc.spotRoiPct, 0) + '%)</small></b></div>'
    + '<div class="bar"><i style="width:' + wSpot.toFixed(1) + '%;background:var(--ink3)"></i></div>'
    + '<div class="plan-cmp-row mt-10"><span>Posición actual (' + nf(sim.real.lev, 2) + 'x)</span><b class="' + (sc.realHitLiq ? 'down' : cls(sc.realRoiPct)) + '">' + (sc.realHitLiq ? 'Liquidada (0 €)' : money(sc.realEndEur, { d: 0 }) + ' <small>(' + (sc.realRoiPct >= 0 ? '+' : '') + nf(sc.realRoiPct, 0) + '%)</small>') + '</b></div>'
    + '<div class="bar"><i style="width:' + wReal.toFixed(1) + '%;background:' + (sc.realHitLiq ? 'var(--down)' : 'var(--brand)') + '"></i></div>'
    + (sim.ladder.activeCount ? '<div class="plan-cmp-row mt-10"><span>Con escalera (' + sim.ladder.activeCount + ' escalones)</span><b class="' + (sc.ladderHitLiq ? 'down' : cls(sc.ladderRoiPct)) + '">' + (sc.ladderHitLiq ? 'Liquidada (0 €)' : money(sc.ladderEndEur, { d: 0 }) + ' <small>(' + (sc.ladderRoiPct >= 0 ? '+' : '') + nf(sc.ladderRoiPct, 0) + '%)</small>') + '</b></div>'
      + '<div class="bar"><i style="width:' + wLad.toFixed(1) + '%;background:' + (sc.ladderHitLiq ? 'var(--down)' : 'var(--up)') + '"></i></div>' : '')
    + '<p class="note mt-8">' + (sc.ladderHitLiq
      ? '<b class="down">A ' + nf(sc.targetExitUsd, 0) + ' $ la escalera toca liquidación (' + nf(sim.ladder.finalLiqUsd, 0) + ' $).</b> Activa el escudo mensual o reduce el importe de los últimos escalones.'
      : 'Capital propio proyectado a ' + nf(sc.targetExitUsd, 0) + ' $ sin vender ' + esc(sim.sym) + ' por el camino (0 € IRPF hasta que devuelvas deuda).') + '</p>'
    + '</div>';
}

function stratSimOutputHTML(simTax) {
  const sym = simTax.sym || 'BTC';
  return '<div class="stats strat-sim-stats mt-10">'
    + '<div class="stat"><small>Vender para cancelar deuda</small><b>' + nf(simTax.btcToSell, sym === 'BTC' ? 5 : 3) + ' ' + esc(sym) + '</b><span>' + money(simTax.proceedsEur, { d: 0 }) + ' (' + nf(simTax.debtUsd, 0) + ' $)</span></div>'
    + '<div class="stat"><small>' + esc(sym) + ' libres sin deuda</small><b>' + nf(simTax.keptBtc, sym === 'BTC' ? 5 : 3) + ' ' + esc(sym) + '</b><span>' + money((simTax.keptBtc * simTax.exitPriceUsd) / (fx('USD') || 1.08), { d: 0 }) + '</span></div>'
    + '<div class="stat"><small>Plusvalía FIFO estimada</small><b class="' + cls(simTax.gainEur) + '">' + money(simTax.gainEur, { sign: true, d: 0 }) + '</b><span>' + (simTax.usedRealFifo ? 'FIFO real' : 'Sobre precio medio') + '</span></div>'
    + '<div class="stat"><small>IRPF ahorro España</small><b>' + money(simTax.irpfEur, { d: 0 }) + '</b><span>Neto libre ~' + money(simTax.netAfterTaxEur, { d: 0 }) + '</span></div>'
    + '</div>';
}

function renderPlanAutoRepayHTML(s, sim) {
  const simExit = stratSimExitUsd || Math.max(Math.round((sim.scenarios.targetExitUsd || 100000) / 100) * 100, 100);
  const simTax = simulateAutoRepay(s, simExit, planAutoRepayScope);
  return '<div class="row mb-10">'
    + '<button type="button" class="chip" aria-pressed="' + (planAutoRepayScope === 'real') + '" data-plan-autorepay-scope="real">Posición actual</button>'
    + (sim.ladder.activeCount ? '<button type="button" class="chip" aria-pressed="' + (planAutoRepayScope === 'ladder') + '" data-plan-autorepay-scope="ladder">Escalera completa</button>' : '')
    + '</div>'
    + '<label class="f"><span>Precio de salida / Auto-Repay (' + esc(sim.sym) + ' en $)</span><input type="number" id="strat-sim-price" min="1" step="500" value="' + simExit + '"></label>'
    + '<div id="strat-sim-out">' + stratSimOutputHTML(simTax) + '</div>'
    + '<p class="note mt-8">En España solo tributas por la fracción mínima vendida para pagar la deuda USDC. Si amortizas deuda con euros de Santander, pagas 0 € de IRPF.</p>';
}

function renderPlanLiveStageHTML(s, sim) {
  const r = sim.real;
  const mmrTxt = r.mgnRatio != null ? 'MMR ' + nf(r.mgnRatio * 100, 0) + ' %' : (sim.usingLive ? 'En vivo' : 'Sim.');
  const kpis = '<div class="kpi-strip mb-12">'
    + '<div class="kpi-card"><small>' + esc(sim.sym) + ' · Capital propio ' + (sim.usingLive ? '<span class="tag ok">Real</span>' : '<span class="tag">Sim.</span>') + '</small><b>' + money(r.equityEur, { d: 0 }) + '</b><span>' + nf(r.qty, r.qty < 1 ? 5 : 2) + ' ' + esc(sim.sym) + ' · entrada ' + (r.entryEstimated ? '~' : '') + nf(r.entryUsd, 0) + ' $</span></div>'
    + '<div class="kpi-card"><small>Apalancamiento</small><b class="' + (r.lev > 3.2 ? 'warn' : '') + '">' + nf(r.lev, 2) + 'x</b><span>Deuda ' + nf(r.debtUsd, 0) + ' $ · ' + mmrTxt + '</span></div>'
    + '<div class="kpi-card"><small>Liquidación real hoy</small><b class="' + r.health.cls + '">' + (r.liqUsd > 0 ? nf(r.liqUsd, 0) + ' $' : 'Sin liq.') + '</b><span>' + (r.liqUsd > 0 ? 'Aguanta −' + nf(r.liqDistPct, 1) + ' %' : 'Spot 1x sin deuda') + '</span></div>'
    + '<div class="kpi-card"><small>Coste margen</small><b>' + nf(s.liveRate, 1) + ' % TAE</b><span>~' + money(sim.annualCostEur / 12, { d: 1 }) + '/mes</span></div>'
    + '</div>';

  const shieldActive = sim.shield.enabled;
  const effHealth = shieldActive
    ? sim.shield.activeHealth
    : (sim.ladder.activeCount ? sim.ladder.health : r.health);
  const ladDistTxt = sim.ladder.finalLiqDistPct <= 0 ? 'LIQ' : nf(sim.ladder.finalLiqDistPct, 0) + '%';
  const shieldDistTxt = sim.shield.activeDebtUsd <= 0 ? 'Sin deuda' : (sim.shield.activeLiqDistPct <= 0 ? 'LIQ' : nf(sim.shield.activeLiqDistPct, 0) + '%');
  const healthSummary = sim.ladder.activeCount
    ? (shieldActive
      ? 'Hoy ' + nf(r.liqDistPct, 0) + '% → Esc. ' + ladDistTxt + ' → Escudo ' + shieldDistTxt
      : 'Hoy ' + nf(r.liqDistPct, 0) + '% → Escalera ' + ladDistTxt + ' colchón')
    : (shieldActive
      ? 'Hoy ' + nf(r.liqDistPct, 0) + '% → Escudo ' + shieldDistTxt
      : r.health.label + ' (' + nf(r.liqDistPct, 1) + '% colchón)');
  const refDebtForShield = sim.ladder.activeCount ? sim.ladder.finalDebtUsd : r.debtUsd;
  const shieldNote = shieldActive && refDebtForShield > 0
    ? (sim.shield.activeLiqUsd > 0
      ? '<small class="faint">La liquidación baja a <b>' + nf(sim.shield.activeLiqUsd, 0) + ' $</b> (−' + nf(Math.max(0, sim.shield.activeLiqDistPct), 0) + ' % · 0 € IRPF)</small>'
      : '<small class="faint">Cancela toda la deuda · <b>sin liquidación</b> (0 € IRPF)</small>')
    : '';
  const chartBody = planChartTab === 'map'
    ? renderPlanPriceMapSVG(sim)
      + '<div class="plan-health mt-8"><div class="plan-health-head"><small>' + (shieldActive ? 'Colchón' : 'Salud hoy vs tras escalera') + '</small><b class="' + effHealth.cls + '">' + healthSummary + '</b></div>'
      + '<div class="bar"><i style="width:' + effHealth.pct.toFixed(0) + '%;background:var(--' + (effHealth.cls === 'brand' ? 'brand' : effHealth.cls) + ')"></i></div>'
      + '<div class="row mt-10"><button type="button" class="chip" aria-pressed="' + shieldActive + '" data-plan-shield="' + (shieldActive ? '0' : '1') + '">🛡 Simular escudo +' + money(sim.shield.monthlyEur, { d: 0 }) + '/mes</button>'
      + shieldNote + '</div></div>'
    : (planChartTab === 'whatif' ? renderPlanScenarioHTML(sim) : renderPlanAutoRepayHTML(s, sim));

  const chartPanel = '<div class="panel">'
    + '<div class="module-title"><b>' + (planChartTab === 'map' ? 'Mapa de precio, escalones y liquidación' : planChartTab === 'whatif' ? 'Escenarios de salida y ROI' : 'Auto-Repay e IRPF España') + '</b>'
    + '<div class="seg"><button type="button" data-planchart="map" aria-pressed="' + (planChartTab === 'map') + '">Mapa</button><button type="button" data-planchart="whatif" aria-pressed="' + (planChartTab === 'whatif') + '">Escenarios</button><button type="button" data-planchart="autorepay" aria-pressed="' + (planChartTab === 'autorepay') + '">Auto-Repay</button></div></div>'
    + chartBody
    + '</div>';

  const act = sim.monthlyAction;
  const monthlyPanel = '<div class="panel mt-12"><div class="module-title"><b>Asistente mensual (' + money(sim.shield.monthlyEur, { d: 0 }) + '/mes)</b><span class="tag ' + (act.cls === 'up' ? 'ok' : act.cls === 'warn' ? 'warn' : '') + '">' + esc(act.tag) + '</span></div>'
    + '<div class="plan-action-title"><b>' + esc(act.title) + '</b></div>'
    + '<p class="note mt-4 mb-0">' + esc(act.detail) + '</p></div>';

  return kpis + chartPanel + monthlyPanel;
}

function rungMetaHTML(r, targetExitUsd) {
  if (!r.simulated) return '<small class="faint">Escalón desactivado</small>';
  const badgeCls = r.okxStatus === 'ok' ? 'ok' : r.okxStatus === 'need10x' ? 'warn' : 'err';
  const badgeTxt = r.okxStatus === 'ok' ? 'Margen OK' : r.okxStatus === 'need10x' ? 'Requiere selector 10x' : (r.okxStatus === 'liq' ? 'Liquidado' : 'Sin margen');
  const cushTxt = (r.okxStatus === 'liq' || r.cushionBelowRungPct <= 0) ? 'LIQ' : '−' + nf(r.cushionBelowRungPct, 1) + '%';
  const targetLbl = targetExitUsd >= 10000 ? nf(targetExitUsd / 1000, 0) + 'k $' : nf(targetExitUsd, 0) + ' $';
  const targetOut = r.hitLiqAtTarget
    ? '<span class="down">Liquidada (0 $)</span>'
    : nf(r.equityAtTargetUsd, 0) + ' $ (' + (r.roiAtTargetPct >= 0 ? '+' : '') + nf(r.roiAtTargetPct, 0) + '%)';
  return '<span class="tag ' + badgeCls + '">' + badgeTxt + '</span>'
    + '<small>Acum. <b>' + nf(r.cumQty, 4) + '</b> · deuda ' + nf(r.cumDebtUsd, 0) + ' $ · Liq. <b class="' + (r.cushionBelowRungPct < 10 ? 'down' : r.cushionBelowRungPct < 20 ? 'warn' : 'up') + '">' + nf(r.newLiq, 0) + ' $</b> (' + cushTxt + ')</small>'
    + '<small class="faint">En ' + targetLbl + ': ' + targetOut + '</small>';
}

function renderPlanLadderPanelHTML(s, sim) {
  const { cfg } = s;
  const lad = sim.ladder;
  const rowsHTML = lad.rungs.map(r =>
    '<div class="plan-rung" data-rung-id="' + esc(r.id) + '">'
    + '<div class="plan-rung-top">'
    + '<label class="plan-rung-chk"><input type="checkbox" ' + (r.enabled ? 'checked' : '') + ' data-plan-toggle-rung="' + esc(r.id) + '"><span class="plan-rung-num">E' + r.rungNum + '</span></label>'
    + '<div class="plan-rung-inputs">'
    + '<label><span>Precio ($)</span><input type="number" min="100" step="250" value="' + Math.round(r.priceUsd) + '" data-ladder-id="' + esc(r.id) + '" data-ladder-field="priceUsd"></label>'
    + '<label><span>Total (USDC)</span><input type="number" min="0" step="50" value="' + Math.round(r.amountUsd) + '" data-ladder-id="' + esc(r.id) + '" data-ladder-field="amountUsd"></label>'
    + '</div>'
    + '<button type="button" class="plan-rung-rm" data-plan-rm-rung="' + esc(r.id) + '" aria-label="Eliminar escalón">×</button>'
    + '</div>'
    + '<div class="plan-rung-meta" id="rung-meta-' + esc(r.id) + '">' + rungMetaHTML(r, sim.scenarios.targetExitUsd) + '</div>'
    + '</div>'
  ).join('');

  const lowCushTxt = !lad.activeCount ? '—' : (lad.lowestCushionPct <= 0 ? 'Liquidado' : '−' + nf(lad.lowestCushionPct, 1) + ' %');
  const summaryHTML = '<div id="plan-ladder-summary-wrap">'
    + '<div id="plan-ladder-summary" class="plan-ladder-summary">'
    + '<div><small>Extra planificado</small><b>' + nf(lad.extraPlannedUsd, 0) + ' USDC</b></div>'
    + '<div><small>Media global</small><b>' + (sim.real.entryEstimated ? '~' : '') + nf(lad.finalAvgEntryUsd, 0) + ' $</b></div>'
    + '<div><small>Liq. final</small><b class="' + lad.health.cls + '">' + (lad.finalLiqUsd > 0 ? nf(lad.finalLiqUsd, 0) + ' $' : '—') + '</b></div>'
    + '<div><small>Colchón bajo E' + lad.lowestRungNum + '</small><b class="' + (lad.lowestCushionPct <= 0 ? 'down' : '') + '">' + lowCushTxt + '</b></div>'
    + '</div>'
    + (lad.anyNeed10x ? '<div class="callout warn mt-10"><b>Selector OKX:</b> uno o más escalones requieren subir el selector USDC a <b>10x</b> para no bloquear el margen inicial (no sube tu liquidación si escribes el Total a mano).</div>' : '')
    + (lad.anyBlocked ? '<div class="callout err mt-10"><b>Margen insuficiente:</b> con estos importes algún escalón quedaría bloqueado o tocando liquidación. Reduce importe o activa el escudo mensual.</div>' : '')
    + '</div>';

  return '<aside class="panel plan-controls">'
    + '<div class="module-title"><b>Escalera DCA en caídas</b><div class="row">' + btn('+ Escalón', 'data-plan-add-rung="1"', 'ghost small') + '</div></div>'
    + '<div class="row mb-8"><span class="faint">Presets:</span>'
    + '<button type="button" class="chip" data-plan-preset="dca4">DCA 4 escalones</button>'
    + '<button type="button" class="chip" data-plan-preset="two2">2 asimétricas</button>'
    + '<button type="button" class="chip" data-plan-preset="clear">Vaciar</button>'
    + '</div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Selector margen OKX (solo margen inicial)</span><div class="seg">' + [3, 5, 10].map(v => '<button type="button" data-plan-selector="' + v + '" aria-pressed="' + (cfg.okxSelectorLev === v) + '">' + v + 'x</button>').join('') + '</div></div>'
    + '</div>'
    + '<div class="plan-rungs-list">' + (rowsHTML || '<p class="note">Sin escalones. Pulsa «+ Escalón» o elige un preset.</p>') + '</div>'
    + summaryHTML
    + '<div class="plan-ctrl mt-10">'
    + '<div class="plan-ctrl-head"><span>Aporte mensual (escudo / DCA)</span><b id="pv-monthlyEur">' + money(cfg.monthlyEur, { d: 0 }) + '/mes</b></div>'
    + '<input type="range" min="0" max="2000" step="25" value="' + Math.round(cfg.monthlyEur) + '" data-plan-ctrl="monthlyEur">'
    + '</div>'
    + '</aside>';
}

function renderPlanDetailsHTML(s, sim) {
  const { ind, cfg, santander } = s;
  const m721Pct = Math.min(100, (s.totalGrossEur / cfg.m721LimitEur) * 100);
  return '<div class="strat-ind-grid">'
    + '<div class="strat-ind"><small>200W SMA</small><b>' + (ind.sma200w ? nf(ind.sma200w, 0) + ' $' : '—') + '</b><span>' + (ind.mult200w ? nf(ind.mult200w, 2) + 'x' : '—') + '</span></div>'
    + '<div class="strat-ind"><small>50W SMA</small><b>' + (ind.sma50w ? nf(ind.sma50w, 0) + ' $' : '—') + '</b><span>' + ind.closedBelow50w + ' cierres debajo</span></div>'
    + '<div class="strat-ind"><small>21W EMA</small><b>' + (ind.ema21w ? nf(ind.ema21w, 0) + ' $' : '—') + '</b><span>' + (ind.aboveBmsb ? 'Sobre banda' : 'Bajo banda') + '</span></div>'
    + '<div class="strat-ind"><small>RSI 14 sem.</small><b>' + (ind.rsi14w != null ? nf(ind.rsi14w, 1) : '—') + '</b><span>Euforia ≥ ' + cfg.euphoriaRsiW + '</span></div>'
    + '<div class="strat-ind"><small>ETH / BTC</small><b>' + (ind.ethBtc ? nf(ind.ethBtc, 4) : '—') + '</b><span>Objetivo ≤ ' + cfg.ethBtcMax + '</span></div>'
    + '<div class="strat-ind"><small>Aportes mes</small><b>' + money(santander.monthEur, { d: 0 }) + '</b><span>de ' + money(cfg.monthlyEur, { d: 0 }) + '</span></div>'
    + '</div>'
    + '<div class="plan-ctrl-head mt-12"><small>Modelo 721 (saldo bruto exchanges)</small><b>' + money(s.totalGrossEur, { d: 0 }) + ' / ' + money(cfg.m721LimitEur, { d: 0 }) + '</b></div>'
    + '<div class="bar mt-6"><i style="width:' + m721Pct.toFixed(0) + '%;background:' + (s.totalGrossEur >= cfg.m721LimitEur ? 'var(--down)' : s.totalGrossEur >= cfg.m721WarnEur ? 'var(--warn)' : 'var(--up)') + '"></i></div>'
    + '<div class="grid mt-12">'
    + '<label class="f span6"><span>Precio medio entrada ($, 0=auto)</span><input type="number" min="0" step="100" value="' + Math.round(+cfg.entryPriceUsd || 0) + '" data-plan-ctrl="entryPriceUsd"></label>'
    + '<label class="f span6"><span>Colchón MMR OKX (%)</span><input type="number" min="1" max="15" step="0.5" value="' + (+cfg.mmrBufferPct || 5) + '" data-plan-ctrl="mmrBufferPct"></label>'
    + '</div>';
}

function renderStrategyView(isMobile = false) {
  const s = computeStrategyState(), sim = computePlanSimulation(s);
  const ordersBadge = sim.orders.length
    ? '<span class="tag">' + sim.orders.length + ' órdenes OKX abiertas</span>'
      + '<button type="button" class="chip" data-plan-import-orders="1">Importar a escalera</button>'
    : '';

  const detectedStrip = s.allLiveAssets.length
    ? '<div class="plan-live-strip">'
      + '<span class="tag ok">Datos reales</span>'
      + s.allLiveAssets.map(a => '<button type="button" class="chip" aria-pressed="' + (sim.sym === a.sym) + '" data-plan-asset="' + esc(a.sym) + '">' + assetAvatar(a.sym, false, 'xs') + esc(a.sym) + ' · ' + esc([...new Set(a.sources.map(x => String(x).split(' · ')[0].replace(/ BTC_CORE| ETH_ALPHA/, '')))].join(' + ')) + ' · ' + money(a.equityUsd / s.usdFx, { d: 0 }) + '</button>').join('')
      + ordersBadge
      + '</div>'
    : '<div class="plan-live-strip">'
      + '<span class="tag">Modo simulador</span>'
      + '<span class="faint">Conecta OKX o Kraken, o pulsa «+ Posición» para añadir tus datos reales.</span>'
      + btn('Conectar', 'data-act="connect-hub" data-id="okx"', 'ghost small')
      + '</div>';

  const headerBar = '<div class="module-title mb-10">'
    + '<div><b>Plan · ' + esc(sim.sym) + ' Spot Margin</b></div>'
    + '<div class="row">'
    + btn(ico('sync') + 'Actualizar', 'data-act="strat-refresh"', 'ghost small')
    + btn(ico('plus') + 'Posición', 'data-act="add-deriv"', 'ghost small')
    + btn('Restaurar', 'data-act="strat-config-reset"', 'ghost small')
    + '</div></div>' + detectedStrip;

  const ladderPanel = renderPlanLadderPanelHTML(s, sim);
  const detailsBlock = '<details class="panel strat-details mt-12"><summary><b>Medias semanales, Modelo 721 y ajustes</b></summary>'
    + '<div id="strat-details-body" class="mt-12">' + renderPlanDetailsHTML(s, sim) + '</div></details>';

  const layout = isMobile
    ? '<div id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div>' + ladderPanel + detailsBlock
    : '<div class="grid"><div class="span7" id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div><div class="span5">' + ladderPanel + detailsBlock + '</div></div>';

  return '<div class="strat-wrap">' + headerBar + layout + '</div>';
}

function updatePlanLiveUI(changedKey = '') {
  const s = computeStrategyState(), sim = computePlanSimulation(s);
  const stage = $('strat-live-stage');
  if (changedKey === 'targetExitUsd') {
    if (planChartTab === 'whatif') {
      const out = $('plan-whatif-out');
      const tmp = document.createElement('div');
      tmp.innerHTML = renderPlanScenarioHTML(sim);
      const nextOut = tmp.querySelector('#plan-whatif-out');
      if (out && nextOut) out.innerHTML = nextOut.innerHTML;
      const lbl = $('pv-targetExitUsd');
      if (lbl) lbl.textContent = nf(sim.scenarios.targetExitUsd, 0) + ' $';
      document.querySelectorAll('[data-plan-set="targetExitUsd"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.val === sim.scenarios.targetExitUsd)));
    }
    for (const r of sim.ladder.rungs) {
      const el = $('rung-meta-' + r.id);
      if (el) el.innerHTML = rungMetaHTML(r, sim.scenarios.targetExitUsd);
    }
    return;
  }
  if (stage) stage.innerHTML = renderPlanLiveStageHTML(s, sim);
  for (const r of sim.ladder.rungs) {
    const el = $('rung-meta-' + r.id);
    if (el) el.innerHTML = rungMetaHTML(r, sim.scenarios.targetExitUsd);
    const numEl = document.querySelector('.plan-rung[data-rung-id="' + r.id + '"] .plan-rung-num');
    if (numEl) numEl.textContent = 'E' + r.rungNum;
  }
  const sumWrap = $('plan-ladder-summary-wrap');
  if (sumWrap) {
    const tmp = document.createElement('div');
    tmp.innerHTML = renderPlanLadderPanelHTML(s, sim);
    const nextSum = tmp.querySelector('#plan-ladder-summary-wrap');
    if (nextSum) sumWrap.innerHTML = nextSum.innerHTML;
  }
  const pvM = $('pv-monthlyEur');
  if (pvM) pvM.innerHTML = money(s.cfg.monthlyEur, { d: 0 }) + '/mes';
  if (changedKey === 'entryPriceUsd' || changedKey === 'mmrBufferPct') return;
  const det = $('strat-details-body');
  if (det && !det.contains(document.activeElement)) det.innerHTML = renderPlanDetailsHTML(s, sim);
}

function schedulePlanSave() {
  clearTimeout(planSaveTimer);
  planSaveTimer = setTimeout(() => {
    const st = getStrategy();
    st._m = Date.now();
    state.dirty = (state.dirty || 0) + 1;
    save(true);
  }, 320);
}
