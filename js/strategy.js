// ===== Plan Interactivo Multi-Exchange (OKX + Kraken Spot/Margen/Futuros) =====
"use strict";

let stratSimExitUsd = 0;
let planChartTab = 'map'; // 'map' | 'whatif'
let planSaveTimer = 0;

function strategyDefaults() {
  return {
    _m: 0,
    cfg: {
      activeAsset: 'BTC',
      useLivePosition: true,
      capitalEur: 1000,
      monthlyEur: 450,
      targetLev: 2.5,
      dipStepPct: 12,
      dipLevels: 2,
      dipExtraLev: 2.8,
      minMarginBufPct: 15,
      haircutPct: 2.0,
      mmrPct: 4.0,
      usdcAprAlert: 10.0,
      mgnRatioWarn: 2.5,
      mgnRatioDanger: 1.8,
      ethBtcMax: 0.0265,
      euphoria200wMult: 2.2,
      euphoriaRsiW: 80,
      m721LimitEur: 50000,
      m721WarnEur: 40000,
      simHorizonMonths: 12,
      simShockPct: 0,
      santanderPattern: 'okx|aux cayes|okcoin|kraken|plan btc|cripto'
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
    const migrated = {
      ...def.cfg,
      ...raw,
      capitalEur: raw.capitalEur ?? raw.initialCapitalEur ?? def.cfg.capitalEur,
      targetLev: raw.targetLev ?? raw.initialLev ?? def.cfg.targetLev,
      dipExtraLev: raw.dipExtraLev ?? raw.deepPullbackLev ?? def.cfg.dipExtraLev,
      minMarginBufPct: raw.minMarginBufPct ?? raw.stopBufferPct ?? def.cfg.minMarginBufPct,
      haircutPct: raw.haircutPct ?? raw.btcHaircutPct ?? def.cfg.haircutPct
    };
    state.strategy.cfg = migrated;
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

// ===== Telemetría viva multi-exchange (OKX + Kraken Spot/Margen/Futuros) =====
function readOkxSubaccount(apiKey, sym, haircutPct, mmrPct, fallbackPrice) {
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
  const buffer = Math.min(0.4, (haircutPct + mmrPct) / 100);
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
  const ensure = sym => {
    if (!byAsset[sym]) {
      const pUsd = state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? ind.btcPrice : sym === 'ETH' ? ind.ethPrice : 0);
      byAsset[sym] = { sym, live: false, sources: new Set(), qty: 0, priceUsd: pUsd, grossUsd: 0, debtUsd: 0, equityUsd: 0, marginUsedUsd: 0, pnlUsd: 0, liqUsd: null, mgnRatio: null, apr: null, derivs: [] };
    }
    return byAsset[sym];
  };

  const targetExchanges = ['okx', 'okx_eth', 'kraken', 'kraken_futures'];
  for (const ex of targetExchanges) {
    const acc = state.accounts.find(a => a.api === ex);
    if (!acc) continue;
    const bal = state.apiBal[acc.id];
    const mgn = state.apiMargin[acc.id];
    const label = EXCH[ex] || ex;

    // 1) Activos spot / margen en cuenta
    const assets = bal?.assets || {};
    for (const [rawSym, rawQty] of Object.entries(assets)) {
      const sym = normAsset(rawSym);
      const q = +rawQty || 0;
      if (!sym || FIAT.includes(sym) || STABLE.includes(sym) || Math.abs(q) < 1e-6) continue;
      const pUsd = state.prices?.[sym]?.usd || (priceEUR(sym) * usdFx) || 0;
      if (Math.abs(q * pUsd) < 5 && q <= 0) continue;
      const row = ensure(sym);
      row.live = true;
      row.sources.add(label);
      row.qty += q;
      row.grossUsd += q * (row.priceUsd || pUsd);
    }

    // 2) Detalles de margen OKX (deudas USDC/USDT y mgnRatio)
    if (mgn) {
      const details = mgn.details || [];
      const usdcDet = details.find(d => d.ccy === 'USDC') || details.find(d => d.ccy === 'USDT');
      const debt = usdcDet ? Math.max(0, +usdcDet.liab || 0) : Object.values(mgn.liabs || {}).reduce((s, l) => s + (+l.liab || 0), 0);
      if (debt > 0 || mgn.mgnRatio != null) {
        const riskDetails = details.filter(d => !FIAT.includes(d.ccy) && !STABLE.includes(d.ccy) && +d.eq > 0);
        const mainSym = ex === 'okx_eth' ? 'ETH' : (riskDetails[0]?.ccy || 'BTC');
        const row = ensure(mainSym);
        row.debtUsd += debt;
        if (mgn.totalEq > 0 && row.equityUsd === 0 && riskDetails.length <= 1) row.equityUsd = +mgn.totalEq;
        if (mgn.mgnRatio != null) row.mgnRatio = row.mgnRatio == null ? mgn.mgnRatio : Math.min(row.mgnRatio, mgn.mgnRatio);
        if (mgn.borrowRateUsdc != null) row.apr = mgn.borrowRateUsdc;
        if (debt > 0) { row.live = true; row.sources.add(label); }
      }
    }
  }

  // 3) Posiciones abiertas de margen/futuros en OKX y Kraken
  for (const d of state.apiDerivs || []) {
    if (!targetExchanges.includes(d.exchange)) continue;
    const sym = baseSym(d.symbol);
    if (!sym) continue;
    const row = ensure(sym);
    const sz = Math.abs(+d.amt || 0);
    const markUsd = (+d.mark || row.priceUsd || 0) * (d.quote === 'EUR' ? usdFx : 1);
    const notionalUsd = sz * markUsd;
    const mgnUsd = (+d.margin || (d.lev ? notionalUsd / +d.lev : 0)) * (d.quote === 'EUR' ? usdFx : 1);
    const pnlUsd = (+d.pnl || 0) * (d.quote === 'EUR' ? usdFx : 1);
    const liqUsd = d.liq ? (+d.liq * (d.quote === 'EUR' ? usdFx : 1)) : null;

    row.live = true;
    row.sources.add((EXCH[d.exchange] || d.exchange) + (d.type ? ' · ' + d.type : ''));
    if (d.type === 'futuro' || d.type === 'perpetuo' || d.type === 'margen') {
      row.derivs.push(d);
      row.marginUsedUsd += mgnUsd;
      row.pnlUsd += pnlUsd;
      if (row.grossUsd === 0) {
        row.qty += d.side === 'short' ? -sz : sz;
        row.grossUsd += notionalUsd;
      }
      if (d.type === 'margen' && mgnUsd > 0 && notionalUsd > mgnUsd) row.debtUsd = Math.max(row.debtUsd, notionalUsd - mgnUsd);
      if (liqUsd && liqUsd > 0) row.liqUsd = row.liqUsd ? Math.max(row.liqUsd, liqUsd) : liqUsd;
    }
  }

  const buffer = Math.min(0.4, ((cfg.haircutPct || 2) + (cfg.mmrPct || 4)) / 100);
  const list = Object.values(byAsset).map(r => {
    if (r.equityUsd <= 0) r.equityUsd = Math.max(0, r.grossUsd - r.debtUsd + r.pnlUsd);
    if (r.equityUsd <= 0 && r.marginUsedUsd > 0) r.equityUsd = r.marginUsedUsd + r.pnlUsd;
    r.effLev = r.equityUsd > 0 && r.grossUsd > 0 ? r.grossUsd / r.equityUsd : (r.derivs[0]?.lev || 1);
    if (!r.liqUsd && r.qty > 0 && r.debtUsd > 0) {
      r.liqUsd = r.debtUsd / (r.qty * (1 - buffer));
    }
    r.liqDistPct = (r.liqUsd && r.priceUsd > 0) ? ((r.priceUsd - r.liqUsd) / r.priceUsd) * 100 : null;
    r.sources = [...r.sources];
    return r;
  }).filter(r => r.live);

  return { byAsset, list };
}

function computeStrategyState() {
  const st = getStrategy(), cfg = st.cfg;
  const usdFx = fx('USD') || 1.08;
  const ind = calcStrategyIndicators(cfg);
  const btc = readOkxSubaccount('okx', 'BTC', cfg.haircutPct, cfg.mmrPct, ind.btcPrice);
  const eth = readOkxSubaccount('okx_eth', 'ETH', cfg.haircutPct, cfg.mmrPct, ind.ethPrice);
  const detected = detectExchangePositions(cfg, usdFx, ind);
  const santander = detectSantanderTransfers(cfg);

  const liveRate = btc.borrowRateUsdc ?? eth.borrowRateUsdc ?? state.market?._okxRates?.usdcApr ?? 4.0;
  const totalDebtUsd = detected.list.length ? sum(detected.list.map(x => x.debtUsd)) : (btc.usdcLiab + eth.usdcLiab);
  const totalGrossUsd = detected.list.length ? sum(detected.list.map(x => x.grossUsd)) : (btc.grossUsd + btc.usdcCash + eth.grossUsd + eth.usdcCash);
  const totalNetUsd = detected.list.length ? sum(detected.list.map(x => x.equityUsd)) : (btc.totalEqUsd + eth.totalEqUsd);
  const totalGrossEur = totalGrossUsd / usdFx;
  const totalNetEur = totalNetUsd / usdFx;
  const annualIntUsd = totalDebtUsd * (liveRate / 100);
  const annualIntPreTaxUsd = annualIntUsd / (1 - 0.19);
  const anyLive = detected.list.length > 0 || (btc.connected && (btc.qty > 0 || btc.usdcLiab > 0 || btc.usdcCash > 0));

  return {
    st, cfg, usdFx, ind, btc, eth,
    byAsset: detected.byAsset,
    allLiveAssets: detected.list,
    santander, liveRate,
    totalDebtUsd, totalGrossUsd, totalNetUsd, totalGrossEur, totalNetEur,
    annualIntUsd, annualIntPreTaxUsd,
    mode: anyLive ? 'live' : 'prelaunch',
    steps: st.steps
  };
}

// ===== Motor de simulación interactiva del Plan =====
function computePlanSimulation(s) {
  const { cfg, usdFx, ind, byAsset, allLiveAssets, liveRate } = s;
  const syms = [...new Set([...allLiveAssets.map(x => x.sym), 'BTC', 'ETH', 'SOL'])];
  const sym = syms.includes(cfg.activeAsset) ? cfg.activeAsset : (allLiveAssets[0]?.sym || 'BTC');
  const live = byAsset[sym] || null;
  const usingLive = !!(cfg.useLivePosition && live && live.live && live.equityUsd > 0);

  const priceUsd = live?.priceUsd || state.prices?.[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0) || (sym === 'BTC' ? (ind.btcPrice || 60000) : sym === 'ETH' ? (ind.ethPrice || 2400) : 100);
  const equityEur = usingLive ? (live.equityUsd / usdFx) : Math.max(50, +cfg.capitalEur || 1000);
  const equityUsd = equityEur * usdFx;
  const lev = Math.max(1, Math.min(5, usingLive && !cfg._levTouched ? Math.max(1, live.effLev || cfg.targetLev) : (+cfg.targetLev || 1)));
  const notionalUsd = equityUsd * lev;
  const debtUsd = Math.max(0, notionalUsd - equityUsd);
  const qty = priceUsd > 0 ? notionalUsd / priceUsd : 0;
  const buffer = Math.min(0.4, ((cfg.haircutPct || 2) + (cfg.mmrPct || 4)) / 100);

  let liqUsd = (debtUsd > 0 && qty > 0) ? (debtUsd / (qty * (1 - buffer))) : 0;
  if (usingLive && live.liqUsd && Math.abs(lev - (live.effLev || lev)) < 0.05) liqUsd = live.liqUsd;
  const liqDistPct = (liqUsd > 0 && priceUsd > 0) ? Math.max(0, ((priceUsd - liqUsd) / priceUsd) * 100) : 100;
  const stopUsd = liqUsd > 0 ? liqUsd * (1 + Math.max(2, +cfg.minMarginBufPct || 15) / 100) : 0;
  const stopDistPct = (stopUsd > 0 && priceUsd > 0) ? ((priceUsd - stopUsd) / priceUsd) * 100 : 100;
  const mgnRatioEst = (debtUsd > 0 && cfg.mmrPct > 0) ? (notionalUsd / (debtUsd * (1 + cfg.mmrPct / 100) + notionalUsd * 0.02)) : 9.9;
  const annualCostEur = (debtUsd * (liveRate / 100)) / usdFx;

  // Escalones de compra en caídas (Dip-Pyramiding)
  const stepPct = Math.max(5, Math.min(35, +cfg.dipStepPct || 12));
  const levelsCount = Math.max(1, Math.min(3, Math.round(+cfg.dipLevels || 2)));
  const dipLev = Math.max(1, Math.min(4.5, +cfg.dipExtraLev || lev));
  const monthlyEur = Math.max(0, +cfg.monthlyEur || 0);
  const monthlyUsd = monthlyEur * usdFx;

  const dips = [];
  let runQty = qty, runDebt = debtUsd, runEq = equityUsd;
  for (let i = 1; i <= levelsCount; i++) {
    const dropPct = Math.min(70, stepPct * i);
    const trigUsd = priceUsd * (1 - dropPct / 100);
    const addBuyUsd = monthlyUsd * dipLev;
    const addDebtUsd = Math.max(0, addBuyUsd - monthlyUsd);
    const addQty = trigUsd > 0 ? addBuyUsd / trigUsd : 0;
    runQty += addQty;
    runDebt += addDebtUsd;
    runEq = Math.max(1, runQty * trigUsd - runDebt);
    const newLiq = (runDebt > 0 && runQty > 0) ? (runDebt / (runQty * (1 - buffer))) : 0;
    const newLev = (runQty * trigUsd) / runEq;
    const safe = newLiq === 0 || trigUsd > stopUsd;
    dips.push({ idx: i, dropPct, trigUsd, addEur: monthlyEur, addBuyEur: addBuyUsd / usdFx, addQty, newLiq, newLev, safe });
  }

  // Simulador ¿Qué pasa si...? (horizonte + shock)
  const horizonM = +cfg.simHorizonMonths || 12;
  const shockPct = Math.max(-50, Math.min(150, +cfg.simShockPct || 0));
  const targetPriceUsd = priceUsd * (1 + shockPct / 100);
  const totalAddedEur = monthlyEur * horizonM;
  const spotEndEur = (qty / lev) * (targetPriceUsd / usdFx) + totalAddedEur * (1 + (shockPct / 200));
  const planInterestEur = annualCostEur * (horizonM / 12);
  const planGrossEndUsd = qty * targetPriceUsd + (monthlyUsd * horizonM * lev) * (1 + (shockPct / 200));
  const planDebtEndUsd = debtUsd + monthlyUsd * horizonM * Math.max(0, lev - 1);
  const planEndEur = Math.max(0, (planGrossEndUsd - planDebtEndUsd) / usdFx - planInterestEur);
  const hitLiq = liqUsd > 0 && targetPriceUsd <= liqUsd;
  const hitStop = stopUsd > 0 && targetPriceUsd <= stopUsd && !hitLiq;

  const health = liqUsd === 0 ? { label: 'Sin riesgo liq.', cls: 'up', pct: 100 }
    : liqDistPct >= 30 ? { label: 'Holgado', cls: 'up', pct: Math.min(100, liqDistPct * 2) }
      : liqDistPct >= 18 ? { label: 'Equilibrado', cls: 'brand', pct: liqDistPct * 2 }
        : liqDistPct >= 10 ? { label: 'Ajustado', cls: 'warn', pct: liqDistPct * 2 }
          : { label: 'Peligro', cls: 'down', pct: Math.max(6, liqDistPct * 2) };

  return {
    syms, sym, live, usingLive, priceUsd, equityEur, equityUsd, lev, notionalUsd, debtUsd, qty,
    liqUsd, liqDistPct, stopUsd, stopDistPct, mgnRatioEst, annualCostEur,
    dips, monthlyEur, horizonM, shockPct, targetPriceUsd, spotEndEur, planEndEur,
    hitLiq, hitStop, health
  };
}

// ===== Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) =====
function simulateAutoRepay(s, exitPriceUsd) {
  const sim = computePlanSimulation(s);
  const sym = sim.sym || 'BTC';
  const { usdFx, liveRate } = s;
  const debtUsd = sim.debtUsd || s.btc.usdcLiab || 1500;
  const totalQty = sim.qty || (exitPriceUsd > 0 ? debtUsd / (exitPriceUsd * 0.6) : 0);
  const btcToSell = exitPriceUsd > 0 ? Math.min(totalQty, (debtUsd / exitPriceUsd) * 1.01) : 0;
  const proceedsEur = (btcToSell * exitPriceUsd) / usdFx;
  const cb = costBasis()[sym];
  const avgCostEurPerUnit = (cb && cb.qty > 0) ? (cb.cost / cb.qty) : ((sim.priceUsd || 52000) / usdFx);
  const costBasisEur = btcToSell * avgCostEurPerUnit;
  const gainEur = proceedsEur - costBasisEur;
  const irpfEur = gainEur > 0 ? cuotaAhorro(gainEur) : 0;
  const keptBtc = Math.max(0, totalQty - btcToSell);
  const netAfterTaxEur = Math.max(0, (keptBtc * exitPriceUsd) / usdFx - irpfEur);
  return { sym, exitPriceUsd, btcToSell, proceedsEur, costBasisEur, gainEur, irpfEur, keptBtc, netAfterTaxEur, usedRealFifo: !!(cb && cb.qty > 0), liveRate };
}

function strategyAlerts() {
  const s = computeStrategyState(), { cfg, ind, btc } = s;
  const out = [];
  if (s.mode === 'live' && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioDanger) {
    out.push({ id: 'strat_mgn_danger', lvl: 'err', txt: 'Plan: mgnRatio OKX en ' + nf(btc.mgnRatio, 2) + ' (peligro).' });
  } else if (s.mode === 'live' && btc.mgnRatio != null && btc.mgnRatio <= cfg.mgnRatioWarn) {
    out.push({ id: 'strat_mgn_warn', lvl: 'warn', txt: 'Plan: mgnRatio OKX en ' + nf(btc.mgnRatio, 2) + ' · vigilar margen.' });
  }
  if (s.mode === 'live' && s.liveRate >= cfg.usdcAprAlert) {
    out.push({ id: 'strat_usdc_apr', lvl: 'warn', txt: 'Plan: préstamo USDC al ' + nf(s.liveRate, 1) + ' % TAE.' });
  }
  if (ind.closedBelow50w >= 2 && s.mode === 'live' && s.totalDebtUsd > 0) {
    out.push({ id: 'strat_50w_exit', lvl: 'err', txt: 'Plan: ' + ind.closedBelow50w + ' cierres bajo 50W SMA · reducir deuda.' });
  }
  if (s.totalGrossEur >= cfg.m721WarnEur) {
    out.push({ id: 'strat_721_warn', lvl: 'warn', txt: 'Modelo 721: saldo bruto en exchanges ' + money(s.totalGrossEur, { d: 0 }) + '.' });
  }
  return out;
}

function strategySummaryForAI() {
  const s = computeStrategyState(), sim = computePlanSimulation(s);
  return {
    mode: s.mode,
    activeAsset: sim.sym,
    liveSources: s.allLiveAssets.map(x => ({ sym: x.sym, sources: x.sources, equityEur: round(x.equityUsd / s.usdFx, 0), debtUsd: round(x.debtUsd, 0), lev: round(x.effLev, 2) })),
    simulation: { equityEur: round(sim.equityEur, 0), lev: round(sim.lev, 2), monthlyEur: sim.monthlyEur, liqUsd: round(sim.liqUsd, 0), liqDistPct: round(sim.liqDistPct, 1), stopUsd: round(sim.stopUsd, 0) },
    usdcAprPct: round(s.liveRate, 2)
  };
}

// ===== Gráficos SVG del Plan =====
function renderPlanPriceMapSVG(sim) {
  const w = narrow() ? 340 : 620, h = 220, padT = 22, padB = 20, padL = 8, padR = 8;
  const ohlcv = state.ohlcv?.[sim.sym + '|1d']?.candles || [];
  const histPrices = ohlcv.slice(-60).map(c => +c[4] * (sUsdRateFallback())).filter(Number.isFinite);
  const rawHist = ohlcv.slice(-60).map(c => +c[4]).filter(Number.isFinite);
  const pricesRef = rawHist.length >= 10 ? rawHist : [sim.priceUsd * 0.92, sim.priceUsd * 1.04, sim.priceUsd * 0.96, sim.priceUsd];

  const allY = [sim.priceUsd, ...pricesRef, ...sim.dips.map(d => d.trigUsd)];
  if (sim.stopUsd > 0) allY.push(sim.stopUsd);
  if (sim.liqUsd > 0) allY.push(sim.liqUsd);
  const minY = Math.min(...allY) * 0.94, maxY = Math.max(...allY) * 1.05;
  const spanY = Math.max(1, maxY - minY);
  const Y = v => padT + (maxY - v) / spanY * (h - padT - padB);

  const splitX = Math.round(w * 0.44);
  const sparkPts = pricesRef.map((v, i) => {
    const x = padL + (i / Math.max(1, pricesRef.length - 1)) * (splitX - padL - 10);
    return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(v).toFixed(1);
  }).join(' ');

  const yNow = Y(sim.priceUsd);
  const yLiq = sim.liqUsd > 0 ? Y(sim.liqUsd) : null;
  const yStop = sim.stopUsd > 0 ? Y(sim.stopUsd) : null;

  const lines = [];
  if (yLiq != null) {
    lines.push('<rect x="' + splitX + '" y="' + yLiq.toFixed(1) + '" width="' + (w - splitX - padR) + '" height="' + Math.max(4, h - padB - yLiq).toFixed(1) + '" fill="var(--down)" opacity="0.12" rx="4"/>');
    lines.push('<line x1="' + splitX + '" x2="' + (w - padR) + '" y1="' + yLiq.toFixed(1) + '" y2="' + yLiq.toFixed(1) + '" stroke="var(--down)" stroke-width="1.6"/>');
    lines.push('<text x="' + (w - padR - 4) + '" y="' + (yLiq - 5).toFixed(1) + '" text-anchor="end" fill="var(--down)" font-size="11" font-weight="650">Liquidación ' + nf(sim.liqUsd, 0) + ' $ (−' + nf(sim.liqDistPct, 0) + '%)</text>');
  }
  if (yStop != null && (!yLiq || Math.abs(yStop - yLiq) > 16)) {
    lines.push('<line x1="' + splitX + '" x2="' + (w - padR) + '" y1="' + yStop.toFixed(1) + '" y2="' + yStop.toFixed(1) + '" stroke="var(--warn)" stroke-width="1.4" stroke-dasharray="5 4"/>');
    lines.push('<text x="' + (w - padR - 4) + '" y="' + (yStop - 5).toFixed(1) + '" text-anchor="end" fill="var(--warn)" font-size="10.5" font-weight="620">Margen mín. ' + nf(sim.stopUsd, 0) + ' $</text>');
  }
  sim.dips.forEach((d, idx) => {
    const yd = Y(d.trigUsd);
    if (yStop && Math.abs(yd - yStop) < 13) return;
    lines.push('<line x1="' + splitX + '" x2="' + (w - padR) + '" y1="' + yd.toFixed(1) + '" y2="' + yd.toFixed(1) + '" stroke="var(--up)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85"/>');
    lines.push('<text x="' + (splitX + 6) + '" y="' + (yd - 4).toFixed(1) + '" fill="var(--up)" font-size="10.5" font-weight="600">Compra ' + (idx + 1) + ' (−' + d.dropPct + '%) · ' + nf(d.trigUsd, 0) + ' $</text>');
  });
  lines.push('<line x1="' + (splitX - 6) + '" x2="' + (w - padR) + '" y1="' + yNow.toFixed(1) + '" y2="' + yNow.toFixed(1) + '" stroke="var(--brand)" stroke-width="2"/>');
  lines.push('<circle cx="' + (splitX - 6) + '" cy="' + yNow.toFixed(1) + '" r="4" fill="var(--brand)"/>');
  lines.push('<text x="' + (w - padR - 4) + '" y="' + (yNow - 6).toFixed(1) + '" text-anchor="end" fill="var(--ink)" font-size="11.5" font-weight="700">' + esc(sim.sym) + ' hoy · ' + nf(sim.priceUsd, 0) + ' $</text>');

  return '<svg class="plan-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Mapa de precio, compras y liquidación">'
    + '<path d="' + sparkPts + '" fill="none" stroke="var(--ink3)" stroke-width="1.6" opacity="0.7"/>'
    + '<line x1="' + splitX + '" x2="' + splitX + '" y1="' + padT + '" y2="' + (h - padB) + '" stroke="var(--line)" stroke-dasharray="2 3"/>'
    + lines.join('') + '</svg>';
}
function sUsdRateFallback() { return 1; }

function renderPlanScenarioSVG(sim) {
  const maxV = Math.max(100, sim.spotEndEur, sim.planEndEur);
  const spotW = Math.max(4, Math.min(100, (sim.spotEndEur / maxV) * 100));
  const planW = Math.max(4, Math.min(100, (sim.planEndEur / maxV) * 100));
  const diff = sim.planEndEur - sim.spotEndEur;
  return '<div class="plan-whatif-bars">'
    + '<div class="plan-cmp-row"><span>Solo Spot (1,0x)</span><b>' + money(sim.spotEndEur, { d: 0 }) + '</b></div>'
    + '<div class="bar"><i style="width:' + spotW.toFixed(1) + '%;background:var(--ink3)"></i></div>'
    + '<div class="plan-cmp-row mt-10"><span>Tu Plan (' + nf(sim.lev, 1) + 'x + ' + money(sim.monthlyEur, { d: 0 }) + '/m)</span><b class="' + (sim.hitLiq ? 'down' : cls(diff)) + '">' + (sim.hitLiq ? 'Liquidado (0 €)' : money(sim.planEndEur, { d: 0 })) + '</b></div>'
    + '<div class="bar"><i style="width:' + (sim.hitLiq ? 4 : planW).toFixed(1) + '%;background:' + (sim.hitLiq ? 'var(--down)' : diff >= 0 ? 'var(--up)' : 'var(--warn)') + '"></i></div>'
    + '<p class="note mt-8">' + (sim.hitLiq
      ? '<b class="down">En este escenario (' + sim.shockPct + ' %) toca liquidación (' + nf(sim.liqUsd, 0) + ' $).</b> Reduce apalancamiento o sube tu margen.'
      : sim.hitStop
        ? '<b class="warn">Aviso:</b> a ' + nf(sim.targetPriceUsd, 0) + ' $ entra por debajo de tu margen mínimo (' + nf(sim.stopUsd, 0) + ' $).'
        : 'Con el ' + esc(sim.sym) + ' a <b>' + nf(sim.targetPriceUsd, 0) + ' $</b> (' + (sim.shockPct >= 0 ? '+' : '') + sim.shockPct + ' %) a ' + sim.horizonM + ' meses, la diferencia frente a Spot es <b class="' + cls(diff) + '">' + money(diff, { sign: true, d: 0 }) + '</b>.') + '</p>'
    + '</div>';
}

function renderPlanLiveStageHTML(s, sim) {
  const { ind } = s;
  const kpis = '<div class="kpi-strip mb-12">'
    + '<div class="kpi-card"><small>' + esc(sim.sym) + ' · Capital propio</small><b>' + money(sim.equityEur, { d: 0 }) + (sim.usingLive ? ' <span class="tag ok">En vivo</span>' : ' <span class="tag">Sim.</span>') + '</b><span>' + nf(sim.qty, sim.qty < 1 ? 4 : 2) + ' ' + esc(sim.sym) + ' · deuda ' + nf(sim.debtUsd, 0) + ' $</span></div>'
    + '<div class="kpi-card"><small>Apalancamiento</small><b class="' + (sim.lev > 3.2 ? 'warn' : '') + '">' + nf(sim.lev, 2) + 'x</b><span>Exposición ' + money(sim.notionalUsd / s.usdFx, { d: 0 }) + '</span></div>'
    + '<div class="kpi-card"><small>Liquidación real</small><b class="' + sim.health.cls + '">' + (sim.liqUsd > 0 ? nf(sim.liqUsd, 0) + ' $' : 'Sin liq.') + '</b><span>' + (sim.liqUsd > 0 ? 'Aguanta caída −' + nf(sim.liqDistPct, 1) + ' %' : 'Spot 1x sin deuda') + '</span></div>'
    + '<div class="kpi-card"><small>Coste margen</small><b>' + nf(s.liveRate, 1) + ' % TAE</b><span>~' + money(sim.annualCostEur, { d: 0 }) + '/año</span></div>'
    + '</div>';

  const chartPanel = '<div class="panel">'
    + '<div class="module-title"><b>' + (planChartTab === 'map' ? 'Mapa de precio, compras y riesgo' : 'Simulador ¿Qué pasa si...?') + '</b>'
    + '<div class="seg"><button type="button" data-planchart="map" aria-pressed="' + (planChartTab === 'map') + '">Mapa</button><button type="button" data-planchart="whatif" aria-pressed="' + (planChartTab === 'whatif') + '">Escenarios</button></div></div>'
    + (planChartTab === 'map'
      ? renderPlanPriceMapSVG(sim)
        + '<div class="plan-health mt-8"><div class="plan-health-head"><small>Salud del margen</small><b class="' + sim.health.cls + '">' + sim.health.label + (sim.liqUsd > 0 ? ' (' + nf(sim.liqDistPct, 1) + ' % colchón)' : '') + '</b></div>'
        + '<div class="bar"><i style="width:' + sim.health.pct.toFixed(0) + '%;background:var(--' + (sim.health.cls === 'brand' ? 'brand' : sim.health.cls) + ')"></i></div></div>'
      : '<div class="plan-whatif-ctrl">'
        + '<div class="plan-ctrl-head"><span>Si ' + esc(sim.sym) + ' cambia</span><b id="pv-simShockPct">' + (sim.shockPct >= 0 ? '+' : '') + sim.shockPct + ' % · ' + nf(sim.targetPriceUsd, 0) + ' $</b></div>'
        + '<input type="range" min="-50" max="150" step="5" value="' + sim.shockPct + '" data-plan-ctrl="simShockPct">'
        + '<div class="row mt-8">' + [-30, -15, 0, 50, 100].map(v => '<button type="button" class="chip" aria-pressed="' + (sim.shockPct === v) + '" data-plan-set="simShockPct" data-val="' + v + '">' + (v > 0 ? '+' : '') + v + '%</button>').join('') + '</div>'
        + '</div><div id="plan-whatif-out">' + renderPlanScenarioSVG(sim) + '</div>')
    + '</div>';

  const dipsHTML = '<div class="panel mt-12"><div class="module-title"><b>Compras automáticas en caídas</b><span class="faint">' + sim.dips.length + ' escalones · ' + money(sim.monthlyEur, { d: 0 }) + '/mes</span></div>'
    + '<div class="plan-dips">' + sim.dips.map(d =>
      '<div class="plan-dip-row"><div><b>Escalón ' + d.idx + ' (−' + d.dropPct + ' %)</b><small>' + nf(d.trigUsd, 0) + ' $ · aporta ' + money(d.addEur, { d: 0 }) + ' → compra ' + nf(d.addBuyEur, 0) + ' €</small></div>'
      + '<div class="r"><span class="tag ' + (d.safe ? 'ok' : 'warn') + '">' + (d.safe ? 'Seguro' : 'Cerca stop') + '</span><small class="faint" style="display:block">Liq. ' + (d.newLiq ? nf(d.newLiq, 0) + ' $' : '—') + '</small></div></div>'
    ).join('') + '</div></div>';

  const nextAction = sim.hitLiq || (sim.liqUsd > 0 && sim.liqDistPct < 12)
    ? 'Tu margen está muy ajustado: baja el apalancamiento hacia ' + nf(Math.max(1.5, sim.lev - 0.5), 1) + 'x o añade colateral.'
    : (ind.drawdownPct <= -15 ? 'Retroceso del ' + nf(Math.abs(ind.drawdownPct), 0) + ' %: buen tramo para ejecutar tu escalón 1 con ' + nf(sim.monthlyEur, 0) + ' €.' : 'Mantén ' + nf(sim.lev, 1) + 'x y reserva tus ' + nf(sim.monthlyEur, 0) + ' €/mes para comprar si cae un −' + s.cfg.dipStepPct + ' %.');

  const summaryCard = '<div class="panel mt-12"><div class="module-title"><b>Siguiente paso sugerido</b>' + btn('Copiar resumen', 'data-act="strat-copy-order"', 'ghost small') + '</div>'
    + '<p class="m-0">' + esc(nextAction) + '</p></div>';

  return kpis + chartPanel + dipsHTML + summaryCard;
}

function stratSimOutputHTML(simTax, s) {
  const sym = simTax.sym || 'BTC';
  return '<div class="stats strat-sim-stats mt-10">'
    + '<div class="stat"><small>Vender (Auto-Repay)</small><b>' + nf(simTax.btcToSell, sym === 'BTC' ? 5 : 3) + ' ' + esc(sym) + '</b><span>' + money(simTax.proceedsEur, { d: 0 }) + '</span></div>'
    + '<div class="stat"><small>Plusvalía FIFO</small><b class="' + cls(simTax.gainEur) + '">' + money(simTax.gainEur, { sign: true, d: 0 }) + '</b><span>IRPF est. ' + money(simTax.irpfEur, { d: 0 }) + '</span></div>'
    + '</div>';
}

function renderPlanDetailsHTML(s, sim) {
  const { ind, cfg, santander } = s;
  const simExit = stratSimExitUsd || Math.max(Math.round((sim.priceUsd || ind.btcPrice || 60000) * 1.6 / 100) * 100, 100);
  const simTax = simulateAutoRepay(s, simExit);
  const m721Pct = Math.min(100, (s.totalGrossEur / cfg.m721LimitEur) * 100);
  return '<div class="strat-ind-grid">'
    + '<div class="strat-ind"><small>200W SMA</small><b>' + (ind.sma200w ? nf(ind.sma200w, 0) + ' $' : '—') + '</b><span>' + (ind.mult200w ? nf(ind.mult200w, 2) + 'x' : '—') + '</span></div>'
    + '<div class="strat-ind"><small>50W SMA</small><b>' + (ind.sma50w ? nf(ind.sma50w, 0) + ' $' : '—') + '</b><span>' + ind.closedBelow50w + ' cierres debajo</span></div>'
    + '<div class="strat-ind"><small>RSI 14 sem.</small><b>' + (ind.rsi14w != null ? nf(ind.rsi14w, 1) : '—') + '</b><span>Euforia ≥ ' + cfg.euphoriaRsiW + '</span></div>'
    + '<div class="strat-ind"><small>ETH / BTC</small><b>' + (ind.ethBtc ? nf(ind.ethBtc, 4) : '—') + '</b><span>Objetivo ≤ ' + cfg.ethBtcMax + '</span></div>'
    + '<div class="strat-ind"><small>Aportes mes</small><b>' + money(santander.monthEur, { d: 0 }) + '</b><span>de ' + money(cfg.monthlyEur, { d: 0 }) + '</span></div>'
    + '<div class="strat-ind"><small>Modelo 721</small><b>' + money(s.totalGrossEur, { d: 0 }) + '</b><span>límite ' + money(cfg.m721LimitEur, { d: 0 }) + '</span></div>'
    + '</div>'
    + '<div class="bar mt-10"><i style="width:' + m721Pct.toFixed(0) + '%;background:' + (s.totalGrossEur >= cfg.m721LimitEur ? 'var(--down)' : s.totalGrossEur >= cfg.m721WarnEur ? 'var(--warn)' : 'var(--up)') + '"></i></div>'
    + '<label class="f mt-12"><span>Simular venta Auto-Repay a precio ' + esc(sim.sym) + ' ($)</span><input type="number" id="strat-sim-price" min="1" step="100" value="' + simExit + '"></label>'
    + '<div id="strat-sim-out">' + stratSimOutputHTML(simTax, s) + '</div>';
}

function renderStrategyView(isMobile = false) {
  const s = computeStrategyState(), sim = computePlanSimulation(s), { cfg } = s;

  const detectedStrip = s.allLiveAssets.length
    ? '<div class="plan-live-strip">'
      + '<span class="tag ok">Detectado en vivo</span>'
      + s.allLiveAssets.map(a => '<button type="button" class="chip" aria-pressed="' + (sim.sym === a.sym) + '" data-plan-asset="' + esc(a.sym) + '">' + esc(a.sym) + ' · ' + esc(a.sources.join(' + ')) + ' (' + money(a.equityUsd / s.usdFx, { d: 0 }) + ')</button>').join('')
      + (!cfg.useLivePosition ? '<button type="button" class="chip" data-plan-sync-live="1">Usar saldo real</button>' : '')
      + '</div>'
    : '<div class="plan-live-strip">'
      + '<span class="tag">Modo simulador</span>'
      + '<span class="faint">Conecta OKX o Kraken (spot, margen o futuros) para que el plan lea tus posiciones automáticamente.</span>'
      + btn('Conectar', 'data-act="connect-hub" data-id="okx"', 'ghost small')
      + '</div>';

  const headerBar = '<div class="module-title mb-10">'
    + '<div><b>Plan interactivo · OKX y Kraken</b><div class="faint">Ajusta el apalancamiento, aportes y caídas en tiempo real</div></div>'
    + '<div class="row">'
    + btn(ico('sync') + 'Actualizar', 'data-act="strat-refresh"', 'ghost small')
    + btn('Restaurar', 'data-act="strat-config-reset"', 'ghost small')
    + '</div></div>' + detectedStrip;

  const controlsPanel = '<aside class="panel plan-controls">'
    + '<div class="module-title"><b>Diseña tu plan</b><span class="faint" id="plan-mode-lbl">' + (sim.usingLive ? 'Sobre saldo real' : 'Simulación libre') + '</span></div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Apalancamiento</span><b id="pv-targetLev">' + nf(sim.lev, 1) + 'x</b></div>'
    + '<input type="range" min="1" max="5" step="0.1" value="' + sim.lev.toFixed(1) + '" data-plan-ctrl="targetLev">'
    + '<div class="row mt-6">' + [1, 2, 2.5, 3].map(v => '<button type="button" class="chip" data-plan-set="targetLev" data-val="' + v + '">' + v + 'x</button>').join('') + '</div>'
    + '</div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Capital propio (€)</span><b id="pv-capitalEur">' + money(sim.equityEur, { d: 0 }) + '</b></div>'
    + '<input type="range" min="100" max="25000" step="100" value="' + Math.round(sim.equityEur) + '" data-plan-ctrl="capitalEur">'
    + '</div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Aporte mensual</span><b id="pv-monthlyEur">' + money(cfg.monthlyEur, { d: 0 }) + '/mes</b></div>'
    + '<input type="range" min="0" max="2000" step="25" value="' + Math.round(cfg.monthlyEur) + '" data-plan-ctrl="monthlyEur">'
    + '</div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Comprar más cada caída de</span><b id="pv-dipStepPct">−' + cfg.dipStepPct + ' %</b></div>'
    + '<input type="range" min="5" max="35" step="1" value="' + cfg.dipStepPct + '" data-plan-ctrl="dipStepPct">'
    + '<div class="row mt-6"><span class="faint">Escalones:</span>' + [1, 2, 3].map(n => '<button type="button" class="chip" aria-pressed="' + (cfg.dipLevels === n) + '" data-plan-set="dipLevels" data-val="' + n + '">' + n + '</button>').join('') + '</div>'
    + '</div>'
    + '<div class="plan-ctrl">'
    + '<div class="plan-ctrl-head"><span>Margen mínimo / Stop sobre liq.</span><b id="pv-minMarginBufPct">+' + cfg.minMarginBufPct + ' %</b></div>'
    + '<input type="range" min="5" max="40" step="1" value="' + cfg.minMarginBufPct + '" data-plan-ctrl="minMarginBufPct">'
    + '</div>'
    + '</aside>';

  const detailsBlock = '<details class="panel strat-details mt-12"><summary><b>Medias clave, IRPF Auto-Repay y Modelo 721</b></summary>'
    + '<div id="strat-details-body" class="mt-12">' + renderPlanDetailsHTML(s, sim) + '</div></details>';

  const layout = isMobile
    ? '<div id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div>' + controlsPanel + detailsBlock
    : '<div class="grid"><div class="span7" id="strat-live-stage">' + renderPlanLiveStageHTML(s, sim) + '</div><div class="span5">' + controlsPanel + detailsBlock + '</div></div>';

  return '<div class="strat-wrap">' + headerBar + layout + '</div>';
}

function updatePlanLiveUI(changedKey = '') {
  const s = computeStrategyState(), sim = computePlanSimulation(s);
  if (changedKey === 'simShockPct') {
    const out = $('plan-whatif-out');
    if (out) out.innerHTML = renderPlanScenarioSVG(sim);
    const lbl = $('pv-simShockPct');
    if (lbl) lbl.textContent = (sim.shockPct >= 0 ? '+' : '') + sim.shockPct + ' % · ' + nf(sim.targetPriceUsd, 0) + ' $';
    return;
  }
  const stage = $('strat-live-stage');
  if (stage) stage.innerHTML = renderPlanLiveStageHTML(s, sim);
  const det = $('strat-details-body');
  if (det) det.innerHTML = renderPlanDetailsHTML(s, sim);
  const modeLbl = $('plan-mode-lbl');
  if (modeLbl) modeLbl.textContent = sim.usingLive ? 'Sobre saldo real' : 'Simulación libre';
  const pv = (id, txt) => { const el = $(id); if (el) el.innerHTML = txt; };
  pv('pv-targetLev', nf(sim.lev, 1) + 'x');
  pv('pv-capitalEur', money(sim.equityEur, { d: 0 }));
  pv('pv-monthlyEur', money(s.cfg.monthlyEur, { d: 0 }) + '/mes');
  pv('pv-dipStepPct', '−' + s.cfg.dipStepPct + ' %');
  pv('pv-minMarginBufPct', '+' + s.cfg.minMarginBufPct + ' %');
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
