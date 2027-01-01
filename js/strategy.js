// ===== Plan Interactivo Multi-Exchange (OKX Spot Margin + Kraken + Derivados) =====
"use strict";

let stratSimExitUsd = 0;
let planChartTab = 'map'; // 'map' | 'whatif' | 'autorepay'
let planAutoRepayScope = 'real'; // 'real' | 'ladder'
let planSaveTimer = 0;

function defaultPlanLadder() {
  return [[42000, 250, '1ª toma antes de 40k'], [39500, 550, 'Barrido bajo 40k'], [37000, 1000, 'Grueso · Balanced Price'], [35000, 400, 'Mecha capitulación']].map(([priceUsd, amountUsd, note], i) => ({ id: 'r' + (i + 1), priceUsd, amountUsd, enabled: true, note }));
}
function twoStepLadder() {
  return [[44000, 800, 'Tramo 1 asimétrico'], [37500, 1500, 'Tramo 2 Balanced Price']].map(([priceUsd, amountUsd, note], i) => ({ id: 'r' + (i + 1), priceUsd, amountUsd, enabled: true, note }));
}
function strategyDefaults() {
  return {
    _m: 0, steps: [], logs: [],
    cfg: { activeAsset: 'BTC', useLivePosition: true, entryPriceUsd: 0, okxSelectorLev: 10, monthlyEur: 450, applyMonthlyShield: false, targetExitUsd: 100000, mmrBufferPct: 5, simOverride: false, simBtcQty: 0.03806, simDebtUsd: 818, simEntryUsd: 52500, usdcAprAlert: 12, mgnRatioWarn: 2.5, mgnRatioDanger: 1.8, ethBtcMax: 0.0265, euphoriaRsiW: 80, m721LimitEur: 50000, m721WarnEur: 40000, santanderPattern: 'okx|aux cayes|okcoin|kraken|plan btc|cripto', ladder: defaultPlanLadder() }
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

const liqBuffer = pct => Math.min(0.4, Math.max(0.01, (+pct || 5) / 100));
const liqPriceOf = (debt, qty, buffer) => qty > 0 && debt > 0 ? debt / (qty * (1 - buffer)) : 0;

function closedWeeklyCloses(candles) {
  if (!Array.isArray(candles) || !candles.length) return [];
  const last = candles.at(-1);
  const ageMs = Date.now() - (+last[0] || 0);
  const closed = ageMs < 6.8 * 864e5 && candles.length > 1 ? candles.slice(0, -1) : candles.slice();
  return closed.map(c => +c[4]).filter(Number.isFinite);
}

function calcStrategyIndicators() {
  return calcMemo('stratInd', () => {
    const btcW = state.ohlcv?.['BTC|1w']?.candles || [];
    const btcD = state.ohlcv?.['BTC|1d']?.candles || [];
    const ethBtcW = state.ohlcv?.['ETHBTC|1w']?.candles || [];

    const wCloses = closedWeeklyCloses(btcW);
    const dCloses = btcD.map(c => +c[4]).filter(Number.isFinite);
    const liveBtcUsd = state.prices?.BTC?.usd || (btcW.length ? +btcW.at(-1)[4] : 0) || (dCloses.at(-1) || 0);
    const liveEthUsd = state.prices?.ETH?.usd || 0;

    const sma = (arr, n) => arr.length >= n ? sum(arr.slice(-n)) / n : null;
    const sma200w = sma(wCloses, 200), sma50w = sma(wCloses, 50), sma20w = sma(wCloses, 20), ema21w = calcEMA(wCloses, 21);
    const rsi14w = calcRSI(wCloses, 14);
    const recentHigh = dCloses.length ? Math.max(...dCloses.slice(-90), liveBtcUsd || 0) : liveBtcUsd;
    const drawdownPct = recentHigh > 0 && liveBtcUsd > 0 ? ((liveBtcUsd - recentHigh) / recentHigh) * 100 : 0;
    const mult200w = sma200w && liveBtcUsd ? liveBtcUsd / sma200w : null;

    let closedBelow50w = 0;
    if (wCloses.length >= 52) {
      let win50 = sum(wCloses.slice(wCloses.length - 51, wCloses.length - 1));
      for (let i = wCloses.length - 1; i >= 50; i--) {
        if (wCloses[i] < win50 / 50) closedBelow50w++;
        else break;
        if (i > 50) win50 = win50 - wCloses[i - 1] + wCloses[i - 51];
      }
    }
    const bmsbTop = Math.max(sma20w || 0, ema21w || 0);
    const aboveBmsb = bmsbTop > 0 && liveBtcUsd >= bmsbTop;
    const ebCloses = closedWeeklyCloses(ethBtcW);
    const ethBtc = (liveEthUsd && liveBtcUsd) ? (liveEthUsd / liveBtcUsd) : (ebCloses.at(-1) || 0);

    return {
      hasWeekly: wCloses.length >= 50,
      btcPrice: liveBtcUsd,
      ethPrice: liveEthUsd,
      sma200w, sma50w, ema21w, rsi14w, drawdownPct, mult200w, closedBelow50w, aboveBmsb, ethBtc
    };
  });
}

// ===== Detección automática de aportes bancarios =====
function detectSantanderTransfers(cfg) {
  const pat = cfg.santanderPattern || 'okx|aux cayes|okcoin|kraken|plan btc|cripto';
  return txMemo('sanXfer:' + pat, () => {
    const rx = new RegExp(pat, 'i');
    const bankAccs = state.accounts.filter(a => a.kind === 'bank');
    const sanAccs = bankAccs.filter(a => /santander/i.test(a.inst || a.name || ''));
    const targetIds = new Set((sanAccs.length ? sanAccs : bankAccs).map(a => a.id));
    const curMonth = monthKey(today());
    const monthList = txIndex().month.get(curMonth) || [];
    let monthEur = 0;
    for (let i = 0, len = monthList.length; i < len; i++) {
      const t = monthList[i];
      if (t.amount < 0 && targetIds.has(t.acc) && (rx.test(t.desc || '') || /#plan\b/i.test(t.note || ''))) monthEur -= t.amount;
    }
    return { monthEur };
  });
}

// ===== Telemetría viva multi-exchange (OKX + Kraken + Derivados manuales + Órdenes) =====
function readOkxSubaccount(apiKey, sym, fallbackPrice) {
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

  return {
    connected: !!acc && (!!bal || !!mgn || !!state.workerInfo?.exchanges?.[apiKey]),
    qty, grossUsd, usdcLiab, usdcCash,
    mgnRatio: mgn?.mgnRatio ?? null,
    borrowRateUsdc: mgn?.borrowRateUsdc ?? null
  };
}

function detectExchangePositions(cfg, usdFx, ind) {
  return calcMemo('stratPos:' + (cfg.activeAsset || 'BTC') + ':' + (+cfg.entryPriceUsd || 0) + ':' + (+cfg.mmrBufferPct || 5), () => {
  const byAsset = {}, cb = costBasis(), targetExchanges = ['okx', 'okx_eth', 'kraken', 'kraken_futures'], marginAccIds = new Set();
  const ensure = sym => byAsset[sym] || (byAsset[sym] = {
    sym, live: false, hasMarginAcc: false, sources: new Set(), qty: 0,
    priceUsd: state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? ind.btcPrice : sym === 'ETH' ? ind.ethPrice : 0),
    grossUsd: 0, debtUsd: 0, usdcCashUsd: 0, equityUsd: 0, marginUsedUsd: 0, pnlUsd: 0, liqUsd: null, mgnRatio: null, avgEntryUsd: 0, derivs: [], orders: []
  });

  // Paso 1: cuentas con Spot Margin activo
  for (const ex of targetExchanges) {
    const acc = state.accounts.find(a => a.api === ex), mgn = acc && state.apiMargin[acc.id];
    if (!mgn) continue;
    const details = mgn.details || [], liabDet = details.filter(d => (FIAT.includes(d.ccy) || STABLE.includes(d.ccy)) && (+d.liab || 0) > 0);
    const debt = liabDet.length ? sum(liabDet.map(d => +d.liab || 0)) : Object.values(mgn.liabs || {}).reduce((s, l) => s + (+l.liab || 0), 0);
    if (debt <= 1 && mgn.mgnRatio == null) continue;
    marginAccIds.add(acc.id);
    const balAssets = state.apiBal[acc.id]?.assets || {};
    const stableDetCash = sum(details.filter(d => STABLE.includes(d.ccy) && (+d.cashBal || 0) > 0).map(d => +d.cashBal || 0));
    const cashStable = stableDetCash > 0 ? stableDetCash : (Math.max(0, +balAssets.USDC || 0) + Math.max(0, +balAssets.USDT || 0));
    const riskDetails = details.filter(d => !FIAT.includes(d.ccy) && !STABLE.includes(d.ccy) && (+d.eq || +d.cashBal || 0) > 1e-6);
    let mainSym = riskDetails[0]?.ccy || (ex === 'okx_eth' ? 'ETH' : ''), qty = riskDetails[0] ? Math.max(0, +riskDetails[0].eq || +riskDetails[0].cashBal || 0) : 0;
    if (!mainSym || qty <= 0) {
      const cands = Object.entries(balAssets).filter(([k, v]) => !FIAT.includes(k) && !STABLE.includes(k) && +v > 1e-6).sort((x, y) => (+y[1] * priceEUR(y[0])) - (+x[1] * priceEUR(x[0])));
      if (cands.length) { mainSym = normAsset(cands[0][0]); qty = +cands[0][1]; }
    }
    const row = ensure(mainSym || (ex === 'okx_eth' ? 'ETH' : 'BTC'));
    const pUsd = row.priceUsd || state.prices?.[row.sym]?.usd || (priceEUR(row.sym) * usdFx) || 0;
    row.hasMarginAcc = row.live = true; row.sources.add(EXCH[ex] || ex);
    row.qty += qty; row.grossUsd += qty * pUsd; row.debtUsd += debt; row.usdcCashUsd += cashStable;
    if (mgn.totalEq > 0 && riskDetails.length <= 1) row._mgnTotalEq = (row._mgnTotalEq || 0) + (+mgn.totalEq || 0);
    if (mgn.mgnRatio != null) row.mgnRatio = row.mgnRatio == null ? mgn.mgnRatio : Math.min(row.mgnRatio, mgn.mgnRatio);
  }

  // Paso 2: balances spot en exchanges sin deuda de margen
  for (const ex of targetExchanges) {
    const acc = state.accounts.find(a => a.api === ex);
    if (!acc || marginAccIds.has(acc.id)) continue;
    for (const [rawSym, rawQty] of Object.entries(state.apiBal[acc.id]?.assets || {})) {
      const sym = normAsset(rawSym), q = +rawQty || 0;
      if (!sym || FIAT.includes(sym) || STABLE.includes(sym) || Math.abs(q) < 1e-6 || byAsset[sym]?.hasMarginAcc) continue;
      const pUsd = state.prices?.[sym]?.usd || (priceEUR(sym) * usdFx) || 0;
      if (Math.abs(q * pUsd) < 5 && q <= 0) continue;
      const row = ensure(sym);
      row.live = true; row.sources.add(EXCH[ex] || ex); row.qty += q; row.grossUsd += q * (row.priceUsd || pUsd);
    }
  }

  const allDerivs = [
    ...(state.apiDerivs || []).filter(d => targetExchanges.includes(d.exchange)).map(d => ({ ...d, _api: true })),
    ...(state.derivs || []).filter(d => !d.closeDate).map(d => ({ id: d.id, symbol: d.instr, markSym: d.markSym, amt: d.side === 'short' ? -Math.abs(+d.size || 0) : Math.abs(+d.size || 0), side: d.side, entry: +d.entry || 0, mark: +d.mark || 0, lev: +d.lev || 1, margin: +d.margin || 0, liq: +d.liq || null, quote: d.quote || 'USD', exchange: d.exchange || 'manual', type: d.type || 'futuro', _api: false }))
  ];
  for (const d of allDerivs) {
    const sym = d.markSym || baseSym(d.symbol); if (!sym) continue;
    const row = ensure(sym), qMul = d.quote === 'EUR' ? usdFx : 1, sz = Math.abs(+d.amt || 0);
    // row.priceUsd ya está en dólares; en los apuntados a mano manda el precio en vivo, como en Derivados
    const markUsd = (!d._api && d.markSym && row.priceUsd) || (+d.mark || 0) * qMul || row.priceUsd || 0, entryUsd = (+d.entry || 0) * qMul, notionalUsd = sz * markUsd;
    const mgnUsd = (+d.margin || (d.lev ? notionalUsd / +d.lev : 0)) * qMul;
    const pnlUsd = d.pnl != null ? (+d.pnl * qMul) : (entryUsd && markUsd ? (markUsd - entryUsd) * sz * (d.side === 'short' ? -1 : 1) : 0);
    const liqUsd = d.liq ? (+d.liq * qMul) : null;
    row.live = true; row.sources.add((EXCH[d.exchange] || d.exchange || 'Manual') + (d.type ? ' · ' + d.type : ''));
    row.derivs.push(d); row.marginUsedUsd += mgnUsd; row.pnlUsd += pnlUsd;
    if (!d._api || row.grossUsd === 0) {
      row.qty += d.side === 'short' ? -sz : sz; row.grossUsd += notionalUsd;
      if ((d.type === 'margen' || d.lev > 1) && mgnUsd > 0 && notionalUsd > mgnUsd) row.debtUsd += notionalUsd - mgnUsd;
    }
    if (entryUsd > 0 && !row.avgEntryUsd) row.avgEntryUsd = entryUsd;
    if (liqUsd > 0) row.liqUsd = row.liqUsd ? Math.max(row.liqUsd, liqUsd) : liqUsd;
  }

  for (const o of state.apiOrders || []) { const sym = baseSym(o.symbol); if (sym) ensure(sym).orders.push(o); }

  const buffer = liqBuffer(cfg.mmrBufferPct);
  const list = Object.values(byAsset).map(r => {
    r.netDebtUsd = Math.max(0, r.debtUsd - r.usdcCashUsd);
    r.equityUsd = (r.hasMarginAcc || !r.derivs.length)
      ? (r.grossUsd > 0 ? Math.max(0, r.grossUsd + r.usdcCashUsd - r.debtUsd) : (r._mgnTotalEq || 0))
      : (r.marginUsedUsd > 0 ? Math.max(0, r.marginUsedUsd + r.pnlUsd) : Math.max(0, r.grossUsd - r.netDebtUsd));
    if (r.equityUsd <= 0 && r.marginUsedUsd > 0) r.equityUsd = Math.max(0, r.marginUsedUsd + r.pnlUsd);
    r.effLev = r.equityUsd > 0 && r.grossUsd > 0 ? r.grossUsd / r.equityUsd : (r.derivs[0]?.lev || 1);
    if (!r.liqUsd) r.liqUsd = liqPriceOf(r.netDebtUsd, r.qty, buffer) || r.liqUsd;
    r.liqDistPct = (r.liqUsd && r.priceUsd > 0) ? ((r.priceUsd - r.liqUsd) / r.priceUsd) * 100 : null;
    if (!r.avgEntryUsd) {
      const c = cb[r.sym];
      if (r.sym === cfg.activeAsset && +cfg.entryPriceUsd > 0) r.avgEntryUsd = +cfg.entryPriceUsd;
      else if (c && c.qty > 0 && c.cost > 0) r.avgEntryUsd = (c.cost / c.qty) * usdFx;
    }
    if (!r.pnlUsd && r.avgEntryUsd > 0 && r.priceUsd > 0 && r.qty > 0) r.pnlUsd = (r.priceUsd - r.avgEntryUsd) * r.qty;
    r.sources = [...r.sources];
    return r;
  }).filter(r => r.live);
  return { byAsset, list };
  });
}

function computeStrategyState() {
  const st = getStrategy(), cfg = st.cfg;
  const usdFx = fx('USD') || 1.08;
  const ind = calcStrategyIndicators();
  const btc = readOkxSubaccount('okx', 'BTC', ind.btcPrice);
  const eth = readOkxSubaccount('okx_eth', 'ETH', ind.ethPrice);
  const detected = detectExchangePositions(cfg, usdFx, ind);
  const santander = detectSantanderTransfers(cfg);

  const liveRate = btc.borrowRateUsdc ?? eth.borrowRateUsdc ?? state.market?._okxRates?.usdcApr ?? 6.0;
  const totalDebtUsd = detected.list.length ? sum(detected.list.map(x => x.netDebtUsd)) : (btc.usdcLiab + eth.usdcLiab);
  const totalGrossUsd = detected.list.length ? sum(detected.list.map(x => x.grossUsd)) : (btc.grossUsd + btc.usdcCash + eth.grossUsd + eth.usdcCash);
  const totalGrossEur = totalGrossUsd / usdFx;
  const anyLive = detected.list.length > 0 || (btc.connected && (btc.qty > 0 || btc.usdcLiab > 0 || btc.usdcCash > 0));

  return {
    st, cfg, usdFx, ind, btc, eth,
    byAsset: detected.byAsset, allLiveAssets: detected.list, santander, liveRate,
    totalDebtUsd, totalGrossEur,
    mode: anyLive ? 'live' : 'prelaunch'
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
  const live = byAsset[sym] || null, hasReal = !!(live && live.live && (live.qty > 0 || live.equityUsd > 0));
  const priceUsd = live?.priceUsd || state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? (ind.btcPrice || 43500) : sym === 'ETH' ? (ind.ethPrice || 1700) : 100);
  const buffer = liqBuffer(cfg.mmrBufferPct), usingLive = hasReal && !cfg.simOverride;

  let baseQty, baseDebtUsd, baseEquityUsd, baseEntryUsd, baseLiqUsd, mgnRatio = null;
  const baseEntryEstimated = !(+cfg.entryPriceUsd > 0) && !(usingLive ? live.avgEntryUsd > 0 : +cfg.simEntryUsd > 0);
  if (usingLive) {
    baseQty = Math.max(0, live.qty || 0); baseDebtUsd = Math.max(0, live.netDebtUsd ?? live.debtUsd ?? 0);
    baseEquityUsd = live.equityUsd > 0 ? live.equityUsd : Math.max(0, baseQty * priceUsd - baseDebtUsd);
    baseEntryUsd = +cfg.entryPriceUsd > 0 ? +cfg.entryPriceUsd : (live.avgEntryUsd > 0 ? live.avgEntryUsd : priceUsd);
    baseLiqUsd = live.liqUsd || liqPriceOf(baseDebtUsd, baseQty, buffer);
    mgnRatio = live.mgnRatio ?? (baseDebtUsd > 0 && baseQty > 0 ? (baseQty * priceUsd) / (baseDebtUsd * 1.04) : null);
  } else {
    baseQty = Math.max(0.0001, +cfg.simBtcQty || (1000 * usdFx / Math.max(1, priceUsd)));
    baseDebtUsd = Math.max(0, +cfg.simDebtUsd || 0);
    baseEntryUsd = +cfg.entryPriceUsd > 0 ? +cfg.entryPriceUsd : (+cfg.simEntryUsd || priceUsd);
    baseEquityUsd = Math.max(0, baseQty * priceUsd - baseDebtUsd);
    baseLiqUsd = liqPriceOf(baseDebtUsd, baseQty, buffer);
  }

  const baseNotionalUsd = baseQty * priceUsd, baseLev = baseEquityUsd > 0 && baseNotionalUsd > 0 ? (baseNotionalUsd / baseEquityUsd) : 1;
  const baseLiqDistPct = (baseLiqUsd > 0 && priceUsd > 0) ? Math.max(0, ((priceUsd - baseLiqUsd) / priceUsd) * 100) : 100;
  const rawCostOwn = baseQty * (baseEntryUsd || priceUsd) - baseDebtUsd;
  const baseCostOwnUsd = rawCostOwn > 10 ? rawCostOwn : Math.max(1, baseEquityUsd);
  const spotEntryRefUsd = rawCostOwn > 10 ? (baseEntryUsd || priceUsd) : priceUsd;
  const baseHealth = planHealthForDist(baseLiqDistPct, baseDebtUsd > 0), annualCostEur = (baseDebtUsd * (liveRate / 100)) / usdFx;

  const selectorLev = [3, 5, 10].includes(+cfg.okxSelectorLev) ? +cfg.okxSelectorLev : 10;
  const rawTargetExit = Math.max(10, +cfg.targetExitUsd || 100000);
  const targetExitUsd = (sym !== 'BTC' && priceUsd > 0 && (rawTargetExit < priceUsd * 0.2 || rawTargetExit > priceUsd * 5)) ? Math.max(10, Math.round(priceUsd * 2)) : rawTargetExit;
  const sortedRungs = (cfg.ladder || []).slice().sort((a, b) => (+b.priceUsd || 0) - (+a.priceUsd || 0));

  let runQty = baseQty, runDebt = baseDebtUsd, runCostUsd = baseQty * (baseEntryUsd || priceUsd), runLiq = baseLiqUsd, priorLiq = false;
  const rungs = sortedRungs.map((r, idx) => {
    const rungNum = idx + 1, px = Math.max(1, +r.priceUsd || 0), amt = Math.max(0, +r.amountUsd || 0);
    if (!r.enabled || amt <= 0) return { ...r, rungNum, simulated: false, okxStatus: 'off' };
    const prevLiq = runLiq, equityBefore = runQty * px - runDebt;
    runQty += (amt * 0.9992) / px; runDebt += amt; runCostUsd += amt;
    runLiq = liqPriceOf(runDebt, runQty, buffer);
    const cushionBelowRungPct = runLiq > 0 ? ((px - runLiq) / px) * 100 : 100, equityAfter = runQty * px - runDebt;
    let okxStatus = 'ok';
    if (priorLiq || (prevLiq > 0 && px <= prevLiq) || equityBefore <= 0 || equityAfter <= 0 || runLiq >= px) { okxStatus = 'liq'; priorLiq = true; }
    else if (equityAfter < runDebt / Math.max(1, selectorLev - 1)) okxStatus = equityAfter >= runDebt / 9 ? 'need10x' : 'blocked';
    const hitLiqAtTarget = okxStatus === 'liq' || (runLiq > 0 && targetExitUsd <= runLiq);
    const equityAtTargetUsd = hitLiqAtTarget ? 0 : Math.max(0, runQty * targetExitUsd - runDebt);
    const roiAtTargetPct = hitLiqAtTarget ? -100 : (baseCostOwnUsd > 0 ? ((equityAtTargetUsd - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0);
    return { ...r, rungNum, simulated: true, cumQty: runQty, cumDebtUsd: runDebt, newLiq: runLiq, cushionBelowRungPct, okxStatus, hitLiqAtTarget, equityAtTargetUsd, roiAtTargetPct };
  });

  const activeRungs = rungs.filter(r => r.simulated), extraPlannedUsd = sum(activeRungs.map(r => +r.amountUsd || 0));
  const finalQty = runQty, finalDebtUsd = runDebt, finalAvgEntryUsd = finalQty > 0 ? runCostUsd / finalQty : priceUsd;
  const finalLiqUsd = liqPriceOf(finalDebtUsd, finalQty, buffer);
  const finalLiqDistPct = finalLiqUsd > 0 && priceUsd > 0 ? ((priceUsd - finalLiqUsd) / priceUsd) * 100 : 100;
  const lowestRung = activeRungs.at(-1), lowestRungPx = lowestRung ? lowestRung.priceUsd : priceUsd, lowestRungNum = lowestRung ? lowestRung.rungNum : 1;
  const lowestCushionPct = finalLiqUsd > 0 && lowestRungPx > 0 ? ((lowestRungPx - finalLiqUsd) / lowestRungPx) * 100 : 100;

  const monthlyEur = Math.max(0, +cfg.monthlyEur || 0), monthlyUsd = monthlyEur * usdFx;
  const roiPct = v => baseCostOwnUsd > 0 ? ((v - baseCostOwnUsd) / baseCostOwnUsd) * 100 : 0;
  const shieldLiqToday = liqPriceOf(Math.max(0, baseDebtUsd - monthlyUsd), baseQty, buffer);
  const activeShieldDebt = Math.max(0, (activeRungs.length ? finalDebtUsd : baseDebtUsd) - monthlyUsd);
  const activeShieldLiq = liqPriceOf(activeShieldDebt, activeRungs.length ? finalQty : baseQty, buffer);
  const activeShieldLiqDistPct = activeShieldLiq > 0 && priceUsd > 0 ? ((priceUsd - activeShieldLiq) / priceUsd) * 100 : 100;

  const spotEndUsd = (baseCostOwnUsd / Math.max(1, spotEntryRefUsd)) * targetExitUsd;
  const realHitLiq = baseLiqUsd > 0 && targetExitUsd <= baseLiqUsd, realEndUsd = realHitLiq ? 0 : Math.max(0, baseQty * targetExitUsd - baseDebtUsd);
  const ladderHitLiq = priorLiq || (finalLiqUsd > 0 && targetExitUsd <= finalLiqUsd), ladderEndUsd = ladderHitLiq ? 0 : Math.max(0, finalQty * targetExitUsd - finalDebtUsd);
  const scenarios = { targetExitUsd, spotEndEur: spotEndUsd / usdFx, spotRoiPct: roiPct(spotEndUsd), realEndEur: realEndUsd / usdFx, realRoiPct: roiPct(realEndUsd), realHitLiq, ladderEndEur: ladderEndUsd / usdFx, ladderRoiPct: roiPct(ladderEndUsd), ladderHitLiq };

  const ethBtc = ind.ethBtc || 0;
  let monthlyAction = { tag: 'Reserva táctica', cls: 'brand', title: 'Aparcar ' + nf(monthlyEur, 0) + ' € en USDC como colchón', detail: 'No persigas subidas verticales. Dejar los USDC en cuenta reduce deuda e intereses con 0 € de IRPF hasta la próxima caída.' };
  if ((baseDebtUsd > 0 && (baseLev > 3.2 || baseLiqDistPct < 20)) || liveRate >= (cfg.usdcAprAlert || 12)) {
    monthlyAction = { tag: 'Escudo defensivo', cls: 'warn', title: 'Amortizar deuda USDC con ' + nf(monthlyEur, 0) + ' € (0 € IRPF)', detail: 'Baja tu apalancamiento y desploma la liquidación de ' + nf(baseLiqUsd, 0) + ' $ a ' + (shieldLiqToday > 0 ? nf(shieldLiqToday, 0) + ' $' : '0 $ (sin deuda)') + ' sin vender ni un satoshi.' };
  } else if (ethBtc > 0 && ethBtc <= (cfg.ethBtcMax || 0.0265) && (!ind.hasWeekly || ind.aboveBmsb || ind.drawdownPct > -12)) {
    monthlyAction = { tag: 'Rotación ETH/BTC', cls: 'up', title: 'Desviar ' + nf(monthlyEur, 0) + ' € a Subcuenta 2 (ETH_ALPHA)', detail: 'ETH/BTC en zona de valor (' + nf(ethBtc, 4) + ' ≤ ' + cfg.ethBtcMax + ') con BTC estable. Usa Spot Margin 2,5x o X-Perps aislado sin tocar tu BTC.' };
  } else if (activeRungs.length && priceUsd <= activeRungs[0].priceUsd * 1.08) {
    monthlyAction = { tag: 'Escalera activa', cls: 'up', title: 'Respaldar escalones de caída con ' + nf(monthlyEur, 0) + ' €', detail: 'El precio está cerca de tu primer escalón (' + nf(activeRungs[0].priceUsd, 0) + ' $). Guarda estos USDC para ejecutar o amortizar si perfora los ' + nf(lowestRungPx, 0) + ' $.' };
  }

  return {
    sym, usingLive, priceUsd, annualCostEur,
    real: { qty: baseQty, debtUsd: baseDebtUsd, equityUsd: baseEquityUsd, equityEur: baseEquityUsd / usdFx, lev: baseLev, entryUsd: baseEntryUsd, entryEstimated: baseEntryEstimated, liqUsd: baseLiqUsd, liqDistPct: baseLiqDistPct, mgnRatio, health: baseHealth },
    ladder: { rungs, activeCount: activeRungs.length, extraPlannedUsd, finalQty, finalDebtUsd, finalAvgEntryUsd, finalLiqUsd, finalLiqDistPct, lowestRungNum, lowestCushionPct, health: planHealthForDist(Math.max(0, finalLiqDistPct), finalDebtUsd > 0), anyNeed10x: activeRungs.some(r => r.okxStatus === 'need10x'), anyBlocked: activeRungs.some(r => r.okxStatus === 'blocked' || r.okxStatus === 'liq') },
    shield: { enabled: !!cfg.applyMonthlyShield, monthlyEur, activeLiqUsd: activeShieldLiq, activeDebtUsd: activeShieldDebt, activeLiqDistPct: activeShieldLiqDistPct, activeHealth: planHealthForDist(Math.max(0, activeShieldLiqDistPct), activeShieldDebt > 0) },
    orders: live?.orders || [], scenarios, monthlyAction
  };
}

// ===== Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) =====
function simulateAutoRepay(s, exitPriceUsd, scope = planAutoRepayScope) {
  const sim = computePlanSimulation(s);
  const sym = sim.sym || 'BTC';
  const { usdFx } = s;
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
    sym, exitPriceUsd, debtUsd, btcToSell, proceedsEur, gainEur, irpfEur, keptBtc, netAfterTaxEur,
    usedRealFifo: !!(cb && cb.qty > 0 && cb.cost > 0)
  };
}

function strategyAlerts() {
  const s = computeStrategyState(), { cfg, ind, btc } = s, live = s.mode === 'live';
  const out = [];
  const add = (id, lvl, title, desc, txt) => out.push({ id, lvl, title, desc, txt, actionLabel: 'Abrir Plan', actionAttr: 'data-go="inversiones" data-inv-plan="1"' });
  const mmr = nf((btc.mgnRatio || 0) * 100, 0) + ' %';
  if (live && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioDanger) {
    add('strat_mgn_danger', 'err', 'Margen OKX en peligro (MMR ' + mmr + ')', 'Aporta colateral o amortiza deuda USDC para alejar la liquidación.', 'Plan: MMR OKX en ' + mmr + ' (peligro).');
  } else if (live && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioWarn) {
    add('strat_mgn_warn', 'warn', 'Vigilar margen OKX (MMR ' + mmr + ')', 'El margen está por debajo del umbral de confort configurado.', 'Plan: MMR OKX en ' + mmr + ' · vigilar margen.');
  }
  if (live && s.liveRate >= cfg.usdcAprAlert) {
    const apr = nf(s.liveRate, 1) + ' % TAE';
    add('strat_usdc_apr', 'warn', 'Préstamo USDC caro (' + apr + ')', 'Supera el ' + nf(cfg.usdcAprAlert, 0) + ' % TAE: prioriza amortizar deuda con tu aporte mensual.', 'Plan: préstamo USDC al ' + apr + '.');
  }
  // Solo alertar por 50W SMA si el apalancamiento o cercanía a liquidación supone riesgo real
  const activeRows = s.allLiveAssets.filter(x => x.netDebtUsd > 0);
  const maxEffLev = activeRows.length ? Math.max(...activeRows.map(x => x.effLev || 0)) : 0;
  const dists = activeRows.map(x => x.liqDistPct).filter(x => x != null && isFinite(x));
  const minLiqDist = dists.length ? Math.min(...dists) : null;
  if (ind.closedBelow50w >= 2 && live && s.totalDebtUsd > 0 && (maxEffLev >= 2.5 || (minLiqDist != null && minLiqDist < 30))) {
    add('strat_50w_exit', 'warn', 'BTC bajo la media 50W (' + ind.closedBelow50w + ' semanas)', 'Tu apalancamiento actual es ' + nf(maxEffLev, 2) + 'x. Revisa tus escalones de caída y tu escudo mensual.', 'Plan: ' + ind.closedBelow50w + ' cierres bajo 50W SMA · vigilar apalancamiento (' + nf(maxEffLev, 1) + 'x).');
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
  const s = computeStrategyState(), sim = computePlanSimulation(s), rp = sim.real;
  return {
    mode: s.mode, activeAsset: sim.sym,
    realPosition: { qty: round(rp.qty, 6), priceUsd: round(sim.priceUsd, 0), entryUsd: round(rp.entryUsd, 0), equityEur: round(rp.equityEur, 0), equityUsd: round(rp.equityUsd, 0), debtUsd: round(rp.debtUsd, 0), effLev: round(rp.lev, 2), liqUsd: round(rp.liqUsd, 0), liqDistPct: round(rp.liqDistPct, 1), mmrPct: rp.mgnRatio != null ? round(rp.mgnRatio * 100, 1) : null },
    ladder: { rungs: sim.ladder.rungs.filter(r => r.simulated).map(r => ({ priceUsd: r.priceUsd, amountUsd: r.amountUsd, cumQty: round(r.cumQty, 5), cumDebtUsd: round(r.cumDebtUsd, 0), newLiqUsd: round(r.newLiq, 0), okxStatus: r.okxStatus })), finalLiqUsd: round(sim.ladder.finalLiqUsd, 0), targetExitUsd: sim.scenarios.targetExitUsd, targetEquityEur: round(sim.scenarios.ladderEndEur, 0), targetRoiPct: round(sim.scenarios.ladderRoiPct, 0) },
    openOrders: sim.orders.map(o => ({ symbol: o.symbol, side: o.side, price: o.price, amountUsd: round(o.amountUsd, 0), lever: o.lever })),
    usdcAprPct: round(s.liveRate, 2), monthlyShieldEur: sim.shield.monthlyEur, shieldLiqUsd: round(sim.shield.activeLiqUsd, 0)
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
  const level = (val, color, width, dash, weight, text, extra) => rawLevels.push({ val, color, width, dash, weight, text, ...extra });
  const usd = (v, dist) => nf(v, 0) + ' $ (' + fmtDist(dist) + ')';
  if (sim.real.liqUsd > 0) level(sim.real.liqUsd, sameLiq ? 'var(--down)' : 'var(--warn)', sameLiq ? '1.7' : '1.3', sameLiq ? '' : '4 3', '660', (sameLiq ? 'Liq. ' : 'Liq. hoy ') + usd(sim.real.liqUsd, sim.real.liqDistPct));
  if (hasLadderLiq) level(sim.ladder.finalLiqUsd, 'var(--down)', shieldOn ? '1.3' : '1.8', shieldOn ? '4 3' : '', '680', (isMob ? 'Liq. esc. ' : 'Liq. escalera ') + usd(sim.ladder.finalLiqUsd, sim.ladder.finalLiqDistPct));
  if (shieldOn && sim.shield.activeLiqUsd > 0) level(sim.shield.activeLiqUsd, 'var(--flow)', '1.6', '3 2', '670', (isMob ? 'Escudo · ' : 'Escudo +' + nf(sim.shield.monthlyEur, 0) + '€ · ') + usd(sim.shield.activeLiqUsd, sim.shield.activeLiqDistPct));
  activeRungs.forEach(r => level(r.priceUsd, r.okxStatus === 'liq' ? 'var(--down)' : 'var(--up)', '1.25', '4 3', '630', 'E' + r.rungNum + ' · ' + nf(r.priceUsd, 0) + ' $ (+' + nf(r.amountUsd, 0) + '$)'));
  openOrds.forEach(o => level(+o.price, 'var(--up)', '1.5', '', '660', 'OKX ' + nf(+o.price, 0) + ' $ (' + nf(o.amountUsd, 0) + '$)'));
  level(sim.priceUsd, 'var(--brand)', '2', '', '740', esc(sim.sym) + ' hoy · ' + nf(sim.priceUsd, 0) + ' $', { textColor: 'var(--ink)', size: isMob ? 10.5 : 11.5, isNow: true });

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

  // Zona sombreada de liquidación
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
    const y = Math.max(padT, Math.min(h - padB, Y(lv.val))), yS = y.toFixed(1);
    lines.push(sLine(splitX, lineEndX, yS, yS, lv.color, 'stroke-width="' + lv.width + '"' + (lv.dash ? ' stroke-dasharray="' + lv.dash + '"' : '') + ' opacity="' + (lv.isNow ? '1' : '0.92') + '"')
      + '<circle cx="' + lineEndX + '" cy="' + yS + '" r="' + (lv.isNow ? '3' : '2.2') + '" fill="' + lv.color + '"/>'
      + (lv.isNow ? '<circle cx="' + splitX + '" cy="' + yS + '" r="4.2" fill="var(--brand)" stroke="var(--panel)" stroke-width="1.5"/>' : ''));
    return { ...lv, y };
  });

  // Algoritmo anti-colisión centrado en el eje Y de la columna derecha
  const topLim = padT + 7, botLim = h - padB - 4;
  const placed = labels.map((l, i) => ({ ...l, i, cy: Math.max(topLim, Math.min(botLim, l.y)) })).sort((a, b) => a.cy - b.cy);
  for (let i = 1; i < placed.length; i++) if (placed[i].cy - placed[i - 1].cy < minGap) placed[i].cy = placed[i - 1].cy + minGap;
  if (placed.length && placed.at(-1).cy > botLim) {
    placed[placed.length - 1].cy = botLim;
    for (let i = placed.length - 2; i >= 0; i--) if (placed[i + 1].cy - placed[i].cy < minGap) placed[i].cy = placed[i + 1].cy - minGap;
  }

  const labelSvg = placed.map(l => {
    const fsz = l.size || (isMob ? 9.6 : 10.6), pillH = fsz + 6, midX = (lineEndX + (labelX - lineEndX) * 0.5).toFixed(1), cyS = l.cy.toFixed(1);
    return '<path d="M' + (lineEndX + 2.5).toFixed(1) + ' ' + l.y.toFixed(1) + ' C' + midX + ' ' + l.y.toFixed(1) + ' ' + midX + ' ' + cyS + ' ' + (labelX - 2).toFixed(1) + ' ' + cyS + '" fill="none" stroke="' + l.color + '" stroke-width="1" opacity="' + (Math.abs(l.cy - l.y) > 2 ? '0.68' : '0.38') + '"/>'
      + sRect(labelX, (l.cy - pillH / 2).toFixed(1), labelBoxW, pillH.toFixed(1), 'var(--panel2)', 'rx="4" fill-opacity="0.92" stroke="' + (l.isNow ? 'var(--brand)' : 'var(--line)') + '" stroke-opacity="' + (l.isNow ? '0.55' : '0.75') + '" stroke-width="0.7"')
      + '<text x="' + (labelX + 5) + '" y="' + (l.cy + fsz * 0.35).toFixed(1) + '" style="fill:' + (l.textColor || l.color) + ';font-size:' + fsz + 'px;font-weight:' + l.weight + ';font-variant-numeric:tabular-nums">' + esc(l.text) + '</text>';
  }).join('');

  return '<svg class="plan-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Mapa de precio, escalones y liquidación">'
    + '<defs><clipPath id="plan-spark-clip">' + sRect(padL, padT - 4, splitX - padL + 2, h - padT - padB + 8, '#000') + '</clipPath>'
    + '<linearGradient id="plan-spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--ink3)" stop-opacity="0.06"/><stop offset="100%" stop-color="var(--ink3)" stop-opacity="0"/></linearGradient></defs>'
    + '<g clip-path="url(#plan-spark-clip)"><path d="' + sparkArea + '" fill="url(#plan-spark-fill)"/><path d="' + sparkPts + '" fill="none" stroke="var(--ink3)" stroke-width="1.6" opacity="0.82"/></g>'
    + sLine(splitX, splitX, padT, h - padB, 'var(--line)', 'stroke-dasharray="2 3"')
    + dangerRect + lines.join('') + labelSvg + '</svg>';
}

const planCell = (box, t, v, sub, c) => '<div class="' + box + '"><small>' + t + '</small><b' + (c == null ? '' : ' class="' + c + '"') + '>' + v + '</b><span>' + sub + '</span></div>';
const roiTxt = v => '(' + (v >= 0 ? '+' : '') + nf(v, 0) + '%)';
function planWhatIfOutHTML(sim) {
  const sc = sim.scenarios, maxV = Math.max(100, sc.spotEndEur, sc.realEndEur, sc.ladderEndEur);
  const row = (lbl, val, roi, liq, bg, mt = ' mt-10') => '<div class="plan-cmp-row' + mt + '"><span>' + lbl + '</span><b' + (liq ? ' class="down"' : mt ? ' class="' + cls(roi) + '"' : '') + '>' + (liq ? 'Liquidada (0 €)' : money(val, { d: 0 }) + ' <small' + (mt ? '' : ' class="' + cls(roi) + '"') + '>' + roiTxt(roi) + '</small>') + '</b></div>'
    + '<div class="bar"><i style="width:' + (liq ? 4 : Math.max(4, Math.min(100, (val / maxV) * 100))).toFixed(1) + '%;background:' + (liq ? 'var(--down)' : bg) + '"></i></div>';
  return row('Spot equivalente (1x)', sc.spotEndEur, sc.spotRoiPct, false, 'var(--ink3)', '')
    + row('Posición actual (' + nf(sim.real.lev, 2) + 'x)', sc.realEndEur, sc.realRoiPct, sc.realHitLiq, 'var(--brand)')
    + (sim.ladder.activeCount ? row('Con escalera (' + sim.ladder.activeCount + ' escalones)', sc.ladderEndEur, sc.ladderRoiPct, sc.ladderHitLiq, 'var(--up)') : '')
    + '<p class="note mt-8">' + (sc.ladderHitLiq
      ? '<b class="down">A ' + nf(sc.targetExitUsd, 0) + ' $ la escalera toca liquidación (' + nf(sim.ladder.finalLiqUsd, 0) + ' $).</b> Activa el escudo mensual o reduce el importe de los últimos escalones.'
      : 'Capital propio proyectado a ' + nf(sc.targetExitUsd, 0) + ' $ sin vender ' + esc(sim.sym) + ' por el camino (0 € IRPF hasta que devuelvas deuda).') + '</p>';
}
function renderPlanScenarioHTML(sim) {
  const sc = sim.scenarios, isBtc = sim.sym === 'BTC';
  const sMin = isBtc ? 20000 : Math.max(10, Math.round(sim.priceUsd * 0.4));
  const sMax = isBtc ? 150000 : Math.max(sMin * 4, Math.round(sim.priceUsd * 3.5));
  const sStep = isBtc ? 2500 : Math.max(1, Math.round((sMax - sMin) / 60));
  const chips = isBtc ? [37000, 60000, 80000, 100000, 130000] : [0.8, 1.25, 1.75, 2.25, 3].map(m => Math.max(10, Math.round(sim.priceUsd * m)));
  return '<div class="plan-whatif-ctrl">'
    + '<div class="plan-ctrl-head"><span>Si ' + esc(sim.sym) + ' llega a</span><b id="pv-targetExitUsd">' + nf(sc.targetExitUsd, 0) + ' $</b></div>'
    + '<input type="range" min="' + sMin + '" max="' + sMax + '" step="' + sStep + '" value="' + sc.targetExitUsd + '" data-plan-ctrl="targetExitUsd">'
    + '<div class="row mt-6">' + chips.map(v => '<button type="button" class="chip" aria-pressed="' + (sc.targetExitUsd === v) + '" data-plan-set="targetExitUsd" data-val="' + v + '">' + (v >= 10000 ? nf(v / 1000, 0) + 'k $' : nf(v, 0) + ' $') + '</button>').join('') + '</div></div>'
    + '<div id="plan-whatif-out" class="plan-whatif-bars">' + planWhatIfOutHTML(sim) + '</div>';
}

function stratSimOutputHTML(simTax) {
  const sym = simTax.sym || 'BTC';
  const cell = (...a) => planCell('stat', ...a), qty = v => nf(v, sym === 'BTC' ? 5 : 3) + ' ' + esc(sym);
  return '<div class="stats strat-sim-stats mt-10">'
    + cell('Vender para cancelar deuda', qty(simTax.btcToSell), money(simTax.proceedsEur, { d: 0 }) + ' (' + nf(simTax.debtUsd, 0) + ' $)')
    + cell(esc(sym) + ' libres sin deuda', qty(simTax.keptBtc), money((simTax.keptBtc * simTax.exitPriceUsd) / (fx('USD') || 1.08), { d: 0 }))
    + cell('Plusvalía FIFO estimada', money(simTax.gainEur, { sign: true, d: 0 }), simTax.usedRealFifo ? 'FIFO real' : 'Sobre precio medio', cls(simTax.gainEur))
    + cell('IRPF ahorro España', money(simTax.irpfEur, { d: 0 }), 'Neto libre ~' + money(simTax.netAfterTaxEur, { d: 0 }))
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
  const cell = (...a) => planCell('kpi-card', ...a);
  const kpis = '<div class="kpi-strip mb-12">'
    + cell(esc(sim.sym) + ' · Capital propio ' + (sim.usingLive ? tag('Real', 'ok') : tag('Sim.')), money(r.equityEur, { d: 0 }), nf(r.qty, r.qty < 1 ? 5 : 2) + ' ' + esc(sim.sym) + ' · entrada ' + (r.entryEstimated ? '~' : '') + nf(r.entryUsd, 0) + ' $')
    + cell('Apalancamiento', nf(r.lev, 2) + 'x', 'Deuda ' + nf(r.debtUsd, 0) + ' $ · ' + mmrTxt, r.lev > 3.2 ? 'warn' : '')
    + cell('Liquidación real hoy', r.liqUsd > 0 ? nf(r.liqUsd, 0) + ' $' : 'Sin liq.', r.liqUsd > 0 ? 'Aguanta −' + nf(r.liqDistPct, 1) + ' %' : 'Spot 1x sin deuda', r.health.cls)
    + cell('Coste margen', nf(s.liveRate, 1) + ' % TAE', '~' + money(sim.annualCostEur / 12, { d: 1 }) + '/mes')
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

  const chartPanel = panel(planChartTab === 'map' ? 'Mapa de precio, escalones y liquidación' : planChartTab === 'whatif' ? 'Escenarios de salida y ROI' : 'Auto-Repay e IRPF España', chartBody, '', segBtns('data-planchart', [['map', 'Mapa'], ['whatif', 'Escenarios'], ['autorepay', 'Auto-Repay']], planChartTab));
  const act = sim.monthlyAction;
  const monthlyPanel = panel('Asistente mensual (' + money(sim.shield.monthlyEur, { d: 0 }) + '/mes)', '<div class="plan-action-title"><b>' + esc(act.title) + '</b></div><p class="note mt-4 mb-0">' + esc(act.detail) + '</p>', 'mt-12', tag(esc(act.tag), act.cls === 'up' ? 'ok' : act.cls === 'warn' ? 'warn' : ''));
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
    : nf(r.equityAtTargetUsd, 0) + ' $ ' + roiTxt(r.roiAtTargetPct);
  return '<span class="tag ' + badgeCls + '">' + badgeTxt + '</span>'
    + '<small>Acum. <b>' + nf(r.cumQty, 4) + '</b> · deuda ' + nf(r.cumDebtUsd, 0) + ' $ · Liq. <b class="' + (r.cushionBelowRungPct < 10 ? 'down' : r.cushionBelowRungPct < 20 ? 'warn' : 'up') + '">' + nf(r.newLiq, 0) + ' $</b> (' + cushTxt + ')</small>'
    + '<small class="faint">En ' + targetLbl + ': ' + targetOut + '</small>';
}

function planLadderSummaryHTML(sim) {
  const lad = sim.ladder;
  const lowCushTxt = !lad.activeCount ? '—' : (lad.lowestCushionPct <= 0 ? 'Liquidado' : '−' + nf(lad.lowestCushionPct, 1) + ' %');
  return '<div id="plan-ladder-summary" class="plan-ladder-summary">'
    + '<div><small>Extra planificado</small><b>' + nf(lad.extraPlannedUsd, 0) + ' USDC</b></div>'
    + '<div><small>Media global</small><b>' + (sim.real.entryEstimated ? '~' : '') + nf(lad.finalAvgEntryUsd, 0) + ' $</b></div>'
    + '<div><small>Liq. final</small><b class="' + lad.health.cls + '">' + (lad.finalLiqUsd > 0 ? nf(lad.finalLiqUsd, 0) + ' $' : '—') + '</b></div>'
    + '<div><small>Colchón bajo E' + lad.lowestRungNum + '</small><b class="' + (lad.lowestCushionPct <= 0 ? 'down' : '') + '">' + lowCushTxt + '</b></div>'
    + '</div>'
    + (lad.anyNeed10x ? callout('<b>Selector OKX:</b> uno o más escalones requieren subir el selector USDC a <b>10x</b> para no bloquear el margen inicial (no sube tu liquidación si escribes el Total a mano).', 'warn mt-10') : '')
    + (lad.anyBlocked ? callout('<b>Margen insuficiente:</b> con estos importes algún escalón quedaría bloqueado o tocando liquidación. Reduce importe o activa el escudo mensual.', 'err mt-10') : '');
}
function renderPlanLadderPanelHTML(s, sim) {
  const { cfg } = s, lad = sim.ladder;
  const rowsHTML = lad.rungs.map(r =>
    '<div class="plan-rung" data-rung-id="' + esc(r.id) + '"><div class="plan-rung-top">'
    + '<label class="plan-rung-chk"><input type="checkbox" ' + (r.enabled ? 'checked' : '') + ' data-plan-toggle-rung="' + esc(r.id) + '"><span class="plan-rung-num">E' + r.rungNum + '</span></label>'
    + '<div class="plan-rung-inputs"><label><span>Precio ($)</span><input type="number" min="100" step="250" value="' + Math.round(r.priceUsd) + '" data-ladder-id="' + esc(r.id) + '" data-ladder-field="priceUsd"></label>'
    + '<label><span>Total (USDC)</span><input type="number" min="0" step="50" value="' + Math.round(r.amountUsd) + '" data-ladder-id="' + esc(r.id) + '" data-ladder-field="amountUsd"></label></div>'
    + '<button type="button" class="plan-rung-rm" data-plan-rm-rung="' + esc(r.id) + '" aria-label="Eliminar escalón">×</button></div>'
    + '<div class="plan-rung-meta" id="rung-meta-' + esc(r.id) + '">' + rungMetaHTML(r, sim.scenarios.targetExitUsd) + '</div></div>'
  ).join('');
  return '<aside class="panel plan-controls">'
    + '<div class="module-title"><b>Escalera DCA en caídas</b><div class="row">' + btn('+ Escalón', 'data-plan-add-rung="1"', 'ghost small') + '</div></div>'
    + '<div class="row mb-8"><span class="faint">Presets:</span>'
    + [['dca4', 'DCA 4 escalones'], ['two2', '2 asimétricas'], ['clear', 'Vaciar']].map(([k, n]) => '<button type="button" class="chip" data-plan-preset="' + k + '">' + n + '</button>').join('') + '</div>'
    + '<div class="plan-ctrl"><div class="plan-ctrl-head"><span>Selector margen OKX (solo margen inicial)</span>' + segBtns('data-plan-selector', [[3, '3x'], [5, '5x'], [10, '10x']], cfg.okxSelectorLev) + '</div></div>'
    + '<div class="plan-rungs-list">' + (rowsHTML || '<p class="note">Sin escalones. Pulsa «+ Escalón» o elige un preset.</p>') + '</div>'
    + '<div id="plan-ladder-summary-wrap">' + planLadderSummaryHTML(sim) + '</div>'
    + '<div class="plan-ctrl mt-10"><div class="plan-ctrl-head"><span>Aporte mensual (escudo / DCA)</span><b id="pv-monthlyEur">' + money(cfg.monthlyEur, { d: 0 }) + '/mes</b></div>'
    + '<input type="range" min="0" max="2000" step="25" value="' + Math.round(cfg.monthlyEur) + '" data-plan-ctrl="monthlyEur"></div></aside>';
}

function renderPlanDetailsHTML(s, sim) {
  const { ind, cfg, santander } = s;
  const m721Pct = Math.min(100, (s.totalGrossEur / cfg.m721LimitEur) * 100);
  const cell = (...a) => planCell('strat-ind', ...a), usd = v => v ? nf(v, 0) + ' $' : '—';
  return '<div class="strat-ind-grid">'
    + cell('200W SMA', usd(ind.sma200w), ind.mult200w ? nf(ind.mult200w, 2) + 'x' : '—')
    + cell('50W SMA', usd(ind.sma50w), ind.closedBelow50w + ' cierres debajo')
    + cell('21W EMA', usd(ind.ema21w), ind.aboveBmsb ? 'Sobre banda' : 'Bajo banda')
    + cell('RSI 14 sem.', ind.rsi14w != null ? nf(ind.rsi14w, 1) : '—', 'Euforia ≥ ' + cfg.euphoriaRsiW)
    + cell('ETH / BTC', ind.ethBtc ? nf(ind.ethBtc, 4) : '—', 'Objetivo ≤ ' + cfg.ethBtcMax)
    + cell('Aportes mes', money(santander.monthEur, { d: 0 }), 'de ' + money(cfg.monthlyEur, { d: 0 }))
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
  const ordersBadge = sim.orders.length ? tag(sim.orders.length + ' órdenes OKX abiertas') + '<button type="button" class="chip" data-plan-import-orders="1">Importar a escalera</button>' : '';
  const detectedStrip = '<div class="plan-live-strip">' + (s.allLiveAssets.length
    ? tag('Datos reales', 'ok') + s.allLiveAssets.map(a => '<button type="button" class="chip" aria-pressed="' + (sim.sym === a.sym) + '" data-plan-asset="' + esc(a.sym) + '">' + assetAvatar(a.sym, false, 'xs') + esc(a.sym) + ' · ' + esc([...new Set(a.sources.map(x => String(x).split(' · ')[0].replace(/ BTC_CORE| ETH_ALPHA/, '')))].join(' + ')) + ' · ' + money(a.equityUsd / s.usdFx, { d: 0 }) + '</button>').join('') + ordersBadge
    : tag('Modo simulador') + '<span class="faint">Conecta OKX o Kraken, o pulsa «+ Posición» para añadir tus datos reales.</span>' + bAct('Conectar', 'connect-hub', 'ghost small', 'okx')) + '</div>';

  const headerBar = '<div class="module-title mb-10"><div><b>Plan · ' + esc(sim.sym) + ' Spot Margin</b></div><div class="row">'
    + bAct(ico('sync') + 'Actualizar', 'strat-refresh', 'ghost small') + bAct(ico('plus') + 'Posición', 'add-deriv', 'ghost small') + bAct('Restaurar', 'strat-config-reset', 'ghost small') + '</div></div>' + detectedStrip;
  const ladderPanel = renderPlanLadderPanelHTML(s, sim);
  const detailsBlock = '<details class="panel strat-details mt-12"><summary><b>Medias semanales, Modelo 721 y ajustes</b></summary><div id="strat-details-body" class="mt-12">' + renderPlanDetailsHTML(s, sim) + '</div></details>';
  const layout = isMobile
    ? '<div id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div>' + ladderPanel + detailsBlock
    : '<div class="grid"><div class="span7" id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div><div class="span5">' + ladderPanel + detailsBlock + '</div></div>';
  return '<div class="strat-wrap">' + headerBar + layout + '</div>';
}

function updatePlanLiveUI(changedKey = '') {
  beginCalcBatch();
  try {
    const s = computeStrategyState(), sim = computePlanSimulation(s);
    const stage = $('strat-live-stage');
    for (const r of sim.ladder.rungs) {
      const el = $('rung-meta-' + r.id);
      if (el) el.innerHTML = rungMetaHTML(r, sim.scenarios.targetExitUsd);
    }
    if (changedKey === 'targetExitUsd') {
      if (planChartTab === 'whatif') {
        if ($('plan-whatif-out')) $('plan-whatif-out').innerHTML = planWhatIfOutHTML(sim);
        if ($('pv-targetExitUsd')) $('pv-targetExitUsd').textContent = nf(sim.scenarios.targetExitUsd, 0) + ' $';
        document.querySelectorAll('[data-plan-set="targetExitUsd"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.val === sim.scenarios.targetExitUsd)));
      }
      return;
    }
    if (stage) stage.innerHTML = renderPlanLiveStageHTML(s, sim);
    for (const r of sim.ladder.rungs) {
      const numEl = document.querySelector('.plan-rung[data-rung-id="' + r.id + '"] .plan-rung-num');
      if (numEl) numEl.textContent = 'E' + r.rungNum;
    }
    if ($('plan-ladder-summary-wrap')) $('plan-ladder-summary-wrap').innerHTML = planLadderSummaryHTML(sim);
    const pvM = $('pv-monthlyEur');
    if (pvM) pvM.innerHTML = money(s.cfg.monthlyEur, { d: 0 }) + '/mes';
    if (changedKey === 'entryPriceUsd' || changedKey === 'mmrBufferPct') return;
    const det = $('strat-details-body');
    if (det && !det.contains(document.activeElement)) det.innerHTML = renderPlanDetailsHTML(s, sim);
  } finally {
    endCalcBatch();
  }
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
