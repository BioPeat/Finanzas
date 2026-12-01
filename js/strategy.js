// ===== Motor Cuantitativo BTC/ETH · Apalancamiento Elástico + Dip-Pyramiding + Fiscalidad España =====
let stratSimExitUsd = 0;

function strategyDefaults() {
  return {
    _m: 0,
    cfg: {
      initialCapitalEur: 1000,
      monthlyEur: 450,
      entryHighUsd: 54000,
      entryLowUsd: 51000,
      deepCapUsd: 47000,
      initialLev: 2.5,
      cruiseLev: 2.5,
      deepPullbackLev: 2.8,
      maxSafeLev: 3.2,
      btcHaircutPct: 2.0,
      ethHaircutPct: 4.0,
      mmrPct: 4.0,
      stopBufferPct: 8.0,
      pullbackAMin: 15,
      pullbackAMax: 22,
      pullbackBMin: 25,
      pullbackBMax: 35,
      euphoria200wMult: 2.2,
      euphoriaRsiW: 80,
      usdcAprAlert: 10.0,
      mgnRatioWarn: 2.5,
      mgnRatioDanger: 1.8,
      ethBtcMax: 0.0265,
      ethRequireReversal: true,
      ethMarginLev: 2.3,
      ethPerpLev: 3.5,
      m721LimitEur: 50000,
      m721WarnEur: 40000,
      santanderPattern: 'okx|aux cayes|okcoin|plan btc|cripto'
    },
    steps: [
      { id: 'st_prep', phase: 'Preparación', title: 'OKX Europe: X-Perps + Subcuentas BTC_CORE y ETH_ALPHA (solo Read)', target: 'Comisión Spot/Margin 0,08 % Maker · USDC/EUR 0,00 %', done: false, autoKey: 'okx_ready', note: '' },
      { id: 'st_f1a', phase: 'Fase 1 · Entrada', title: 'Tramo 1 BTC_CORE (50 % en zona 54.000 $ a 2,5x)', target: '~500 € colateral · Spot Margin BTC/USDC Post-Only', done: false, autoKey: 'btc_live', note: '' },
      { id: 'st_f1b', phase: 'Fase 1 · Entrada', title: 'Tramo 2 BTC_CORE (50 % en 51.000 $ o capitulación 45-48k)', target: 'Media ~52.500 $ · 2,5x-2,8x con Stop catástrofe', done: false, autoKey: 'btc_full', note: '' },
      { id: 'st_f2', phase: 'Fase 2 · Retesteo', title: 'Recuperación y retesteo 200W SMA / 21W EMA', target: 'Re-apalancar hacia 2,5x-2,8x en pullback de confirmación', done: false, autoKey: 'above_200w', note: '' },
      { id: 'st_f3', phase: 'Fase 3 · Ciclo', title: 'Dip-Pyramiding y Rotación táctica ETH_ALPHA', target: 'Nunca añadir deuda en máximos · usar aportes 450 €/mes', done: false, autoKey: '', note: '' },
      { id: 'st_f4', phase: 'Fase 4 · Salida', title: 'Desapalancamiento en euforia o 2 cierres < 50W SMA', target: 'Auto-Repay mínimo FIFO: (Deuda / Precio) × 1,01', done: false, autoKey: '', note: '' }
    ],
    logs: []
  };
}

function getStrategy() {
  const def = strategyDefaults();
  if (!state.strategy || typeof state.strategy !== 'object') {
    state.strategy = def;
  } else {
    state.strategy.cfg = { ...def.cfg, ...(state.strategy.cfg || {}) };
    if (!Array.isArray(state.strategy.steps) || !state.strategy.steps.length) state.strategy.steps = def.steps;
    if (!Array.isArray(state.strategy.logs)) state.strategy.logs = [];
  }
  return state.strategy;
}

function saveStrategy(fn, msg) {
  change(() => {
    const st = getStrategy();
    fn(st);
    st._m = Date.now();
  }, msg);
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
  // Una vela semanal 1w abierta tiene < 7 días desde su apertura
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
  const sma200d = sma(dCloses, 200);
  const ema50d = calcEMA(dCloses, 50);

  const recentHigh = dCloses.length ? Math.max(...dCloses.slice(-90), liveBtcUsd || 0) : liveBtcUsd;
  const drawdownPct = recentHigh > 0 && liveBtcUsd > 0 ? ((liveBtcUsd - recentHigh) / recentHigh) * 100 : 0;
  const mult200w = sma200w && liveBtcUsd ? liveBtcUsd / sma200w : null;

  // Contar cierres semanales consecutivos cerrados bajo la 50W SMA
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
  const btcStable = (ema50d && liveBtcUsd >= ema50d) || (ema21w && liveBtcUsd >= ema21w);

  const ebCloses = closedWeeklyCloses(ethBtcW);
  const ethBtc = (liveEthUsd && liveBtcUsd) ? (liveEthUsd / liveBtcUsd) : (ebCloses.at(-1) || 0);
  const ethBtcEma8w = calcEMA(ebCloses, 8);
  const ethBtcEma20w = calcEMA(ebCloses, 20);
  const ethBtcRsi = calcRSI(ebCloses, 14);
  const ethBtcRsiPrev = ebCloses.length > 15 ? calcRSI(ebCloses.slice(0, -1), 14) : null;
  const ethReversal = !!(
    (ethBtcEma8w && ebCloses.at(-1) > ethBtcEma8w) ||
    (ethBtcRsi != null && ethBtcRsiPrev != null && ethBtcRsiPrev <= 35 && ethBtcRsi > ethBtcRsiPrev)
  );
  const ethZoneOk = ethBtc > 0 && ethBtc <= cfg.ethBtcMax;
  const ethSignalActive = ethZoneOk && (!cfg.ethRequireReversal || ethReversal) && !!btcStable;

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
    sma200d,
    ema50d,
    recentHigh,
    drawdownPct,
    mult200w,
    closedBelow50w,
    aboveBmsb,
    btcStable: !!btcStable,
    ethBtc,
    ethBtcEma8w,
    ethBtcEma20w,
    ethBtcRsi,
    ethReversal,
    ethZoneOk,
    ethSignalActive
  };
}

// ===== Detección automática de aportes desde Santander =====
function detectSantanderTransfers(cfg) {
  const rx = new RegExp(cfg.santanderPattern || 'okx|aux cayes|okcoin|plan btc|cripto', 'i');
  const bankAccs = state.accounts.filter(a => a.kind === 'bank');
  const sanAccs = bankAccs.filter(a => /santander/i.test(a.inst || a.name || ''));
  const targetIds = new Set((sanAccs.length ? sanAccs : bankAccs).map(a => a.id));
  const curMonth = monthKey(today());
  const matches = state.tx
    .filter(t => targetIds.has(t.acc) && t.amount < 0 && (rx.test(t.desc || '') || /#plan\b/i.test(t.note || '')))
    .sort((a, b) => b.date.localeCompare(a.date));
  const monthEur = sum(matches.filter(t => monthKey(t.date) === curMonth).map(t => -t.amount));
  const totalEur = sum(matches.map(t => -t.amount));
  return {
    hasBank: bankAccs.length > 0,
    hasSantander: sanAccs.length > 0,
    monthEur,
    totalEur,
    count: matches.length,
    recent: matches.slice(0, 5)
  };
}

// ===== Telemetría viva OKX (BTC_CORE + ETH_ALPHA) =====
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
    acc,
    qty,
    priceUsd,
    grossUsd,
    usdcLiab,
    usdcCash,
    totalEqUsd,
    adjEqUsd: mgn?.adjEq || 0,
    mmrUsd: mgn?.mmr || 0,
    mgnRatio: mgn?.mgnRatio ?? null,
    borrowRateUsdc: mgn?.borrowRateUsdc ?? null,
    accruedInterestUsdc: mgn?.accruedInterestUsdc || 0,
    effLev,
    estLiqUsd,
    liqDistPct,
    derivs,
    ts: bal?.ts || mgn?.ts || 0
  };
}

function computeStrategyState() {
  const st = getStrategy(), cfg = st.cfg;
  const usdFx = fx('USD') || 1.08;
  const ind = calcStrategyIndicators(cfg);
  const btc = readOkxSubaccount('okx', 'BTC', cfg.btcHaircutPct, cfg.mmrPct, ind.btcPrice);
  const eth = readOkxSubaccount('okx_eth', 'ETH', cfg.ethHaircutPct, cfg.mmrPct, ind.ethPrice);
  const santander = detectSantanderTransfers(cfg);

  const liveRate = btc.borrowRateUsdc ?? eth.borrowRateUsdc ?? state.market?._okxRates?.usdcApr ?? 4.0;
  const totalDebtUsd = btc.usdcLiab + eth.usdcLiab;
  const totalGrossUsd = btc.grossUsd + btc.usdcCash + eth.grossUsd + eth.usdcCash;
  const totalNetUsd = btc.totalEqUsd + eth.totalEqUsd;
  const totalGrossEur = totalGrossUsd / usdFx;
  const totalNetEur = totalNetUsd / usdFx;
  const annualIntUsd = totalDebtUsd * (liveRate / 100);
  // DGT V0648-24: intereses no deducibles en IRPF (coste equivalente pre-tax ~23.5% medio)
  const annualIntPreTaxUsd = annualIntUsd / (1 - 0.19);

  const isLive = btc.connected && (btc.qty > 0 || btc.usdcLiab > 0 || btc.usdcCash > 0);
  const autoFlags = {
    okx_ready: !!(state.workerInfo?.exchanges?.okx || btc.connected),
    btc_live: btc.qty > 0.0005,
    btc_full: btc.totalEqUsd >= (cfg.initialCapitalEur * usdFx * 0.75),
    above_200w: !!(ind.sma200w && ind.btcPrice > ind.sma200w)
  };

  const steps = st.steps.map(s => ({
    ...s,
    doneEffective: s.done || (s.autoKey ? !!autoFlags[s.autoKey] : false),
    autoDone: s.autoKey ? !!autoFlags[s.autoKey] : false
  }));

  return {
    st,
    cfg,
    usdFx,
    ind,
    btc,
    eth,
    santander,
    liveRate,
    totalDebtUsd,
    totalGrossUsd,
    totalNetUsd,
    totalGrossEur,
    totalNetEur,
    annualIntUsd,
    annualIntPreTaxUsd,
    mode: isLive ? 'live' : 'prelaunch',
    steps
  };
}

// ===== Asistente Mensual (450 €/mes · Máximo ROI ajustado a riesgo y fiscalidad) =====
function computeMonthlyDecision(s) {
  const { cfg, usdFx, ind, btc, liveRate } = s;
  const addEur = cfg.monthlyEur;
  const addUsd = addEur * usdFx;
  const px = ind.btcPrice || 60000;
  const euphoria = (ind.mult200w && ind.mult200w >= cfg.euphoria200wMult) || (ind.rsi14w != null && ind.rsi14w >= cfg.euphoriaRsiW);

  let code = 'DRY_POWDER', tag = 'Reserva táctica', badge = 'info', title = 'Aparcar en USDC dentro de BTC_CORE';
  let why = 'BTC está extendido respecto a las medias semanales o sin pullback claro. Ingresa USDC sin deuda para reducir intereses horarios y espera retroceso.';
  let targetLev = btc.effLev || cfg.cruiseLev;
  let borrowUsd = 0, buyUsd = 0, coin = 'BTC', coinQty = 0, newLiq = btc.estLiqUsd;
  let orderText = '';

  if (s.mode === 'live' && ind.closedBelow50w >= 2) {
    code = 'EXIT_AUTO_REPAY';
    tag = 'Salida estructural';
    badge = 'err';
    title = '2 cierres semanales bajo 50W SMA → Desapalancar con Auto-Repay';
    why = 'Se ha roto la estructura de ciclo alcista. Prioriza cancelar deuda USDC antes de aportar capital nuevo.';
    orderText = 'Acción: Vender solo ' + nf(btc.usdcLiab / Math.max(1, px) * 1.01, 5) + ' BTC en Limit Post-Only para liquidar ' + nf(btc.usdcLiab, 0) + ' USDC de deuda (mínimo FIFO).';
  } else if (
    (btc.mgnRatio != null && btc.mgnRatio < cfg.mgnRatioWarn) ||
    btc.effLev > cfg.maxSafeLev ||
    liveRate >= cfg.usdcAprAlert ||
    (euphoria && btc.usdcLiab > 0)
  ) {
    code = 'REPAY_DEBT';
    tag = 'Escudo defensivo';
    badge = 'warn';
    title = 'Amortizar deuda USDC en BTC_CORE (0 € IRPF)';
    why = liveRate >= cfg.usdcAprAlert
      ? 'La tasa de préstamo USDC (' + nf(liveRate, 2) + ' % TAE) supera tu umbral (' + cfg.usdcAprAlert + ' %). Como los intereses no son deducibles en IRPF, amortizar deuda da rentabilidad segura libre de impuestos.'
      : euphoria
        ? 'Mercado en zona de euforia (>2,2x 200W SMA o RSI semanal ≥80). Reduce apalancamiento con euros nuevos sin generar hecho imponible.'
        : 'El apalancamiento efectivo (' + nf(btc.effLev, 2) + 'x) o mgnRatio (' + nf(btc.mgnRatio, 2) + ') exige reforzar colateral.';
    const newDebt = Math.max(0, btc.usdcLiab - addUsd);
    const buf = (cfg.btcHaircutPct + cfg.mmrPct) / 100;
    newLiq = (btc.qty > 0 && newDebt > 0) ? newDebt / (btc.qty * (1 - buf)) : null;
    orderText = '1) SEPA Santander ' + addEur + ' € → OKX (0 €)\n2) USDC/EUR Limit Post-Only → ' + nf(addUsd, 0) + ' USDC (0 %)\n3) Transferir a BTC_CORE y pulsar Repay USDC (0 € IRPF)';
  } else if (ind.ethSignalActive && ind.ethPrice > 0) {
    code = 'DEPLOY_ETH_ALPHA';
    tag = 'Rotación ETH_ALPHA';
    badge = 'ok';
    title = 'Rotar aporte mensual a ETH_ALPHA (Spot Margin ' + cfg.ethMarginLev + 'x)';
    why = 'ETH/BTC (' + nf(ind.ethBtc, 4) + ') en zona de valor ≤ ' + cfg.ethBtcMax + ' con giro semanal confirmado y BTC estable. Nunca permutes BTC→ETH; usa los ' + addEur + ' € nuevos.';
    coin = 'ETH';
    targetLev = cfg.ethMarginLev;
    buyUsd = addUsd * targetLev;
    borrowUsd = Math.max(0, buyUsd - addUsd);
    coinQty = buyUsd / ind.ethPrice;
    const buf = (cfg.ethHaircutPct + cfg.mmrPct) / 100;
    newLiq = coinQty > 0 && borrowUsd > 0 ? borrowUsd / (coinQty * (1 - buf)) : null;
    orderText = '1) SEPA ' + addEur + ' € → USDC/EUR Post-Only (' + nf(addUsd, 0) + ' USDC)\n2) Mover a Subcuenta ETH_ALPHA\n3) Spot Margin ETH/USDC Limit Post-Only: comprar ' + nf(coinQty, 4) + ' ETH (~' + nf(buyUsd, 0) + ' USDC, préstamo ' + nf(borrowUsd, 0) + ' USDC a ' + targetLev + 'x)';
  } else {
    const inDeepCap = px > 0 && px <= cfg.deepCapUsd;
    const inEntryZone = px > 0 && px <= cfg.entryHighUsd;
    const inPullbackB = ind.drawdownPct <= -cfg.pullbackBMin || (ind.sma50w && px <= ind.sma50w * 1.03);
    const inPullbackA = ind.drawdownPct <= -cfg.pullbackAMin || (ind.ema21w && px <= ind.ema21w * 1.03 && ind.aboveBmsb);

    if (inDeepCap || inEntryZone || inPullbackB || inPullbackA) {
      code = 'BUY_BTC_PULLBACK';
      badge = 'ok';
      targetLev = (inDeepCap || inPullbackB) ? cfg.deepPullbackLev : (s.mode === 'prelaunch' ? cfg.initialLev : cfg.cruiseLev);
      tag = inDeepCap ? 'Capitulación profunda' : inEntryZone ? 'Zona entrada base' : inPullbackB ? 'Pullback Nivel B (50W)' : 'Pullback Nivel A (21W)';
      title = 'Comprar BTC en BTC_CORE hasta ' + targetLev + 'x';
      why = inEntryZone
        ? 'BTC (' + nf(px, 0) + ' $) está dentro de tu zona objetivo (≤ ' + nf(cfg.entryHighUsd, 0) + ' $). Ejecuta compra con orden Post-Only (0,08 %).'
        : 'Retroceso confirmado (' + nf(ind.drawdownPct, 1) + ' % desde máximo 90d). Aprovecha el dip para acumular BTC con apalancamiento controlado.';
      const baseEq = (btc.totalEqUsd || 0) + addUsd;
      const targetGross = baseEq * targetLev;
      buyUsd = Math.max(addUsd, targetGross - btc.grossUsd);
      borrowUsd = Math.max(0, buyUsd - addUsd);
      coinQty = px > 0 ? buyUsd / px : 0;
      const newQty = btc.qty + coinQty, newDebt = btc.usdcLiab + borrowUsd;
      const buf = (cfg.btcHaircutPct + cfg.mmrPct) / 100;
      newLiq = newQty > 0 && newDebt > 0 ? newDebt / (newQty * (1 - buf)) : null;
      orderText = '1) SEPA ' + addEur + ' € → USDC/EUR Post-Only (' + nf(addUsd, 0) + ' USDC)\n2) Mover a Subcuenta BTC_CORE\n3) Spot Margin BTC/USDC Limit Post-Only: comprar ' + nf(coinQty, 5) + ' BTC (~' + nf(buyUsd, 0) + ' USDC, préstamo adicional ' + nf(borrowUsd, 0) + ' USDC, objetivo ' + targetLev + 'x)';
    } else {
      buyUsd = 0;
      orderText = '1) SEPA ' + addEur + ' € → USDC/EUR Post-Only (' + nf(addUsd, 0) + ' USDC)\n2) Dejar en BTC_CORE como USDC (reduce deuda/intereses hasta próximo pullback -15 % / 21W EMA).';
    }
  }

  return { code, tag, badge, title, why, addEur, addUsd, targetLev, borrowUsd, buyUsd, coin, coinQty, newLiq, orderText };
}

// ===== Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) =====
function simulateAutoRepay(s, exitPriceUsd) {
  const px = +exitPriceUsd > 0 ? +exitPriceUsd : Math.max(s.ind.btcPrice || 60000, 95000);
  const isLive = s.mode === 'live' && s.btc.qty > 0;
  const simQty = isLive ? s.btc.qty : ((s.cfg.initialCapitalEur * s.usdFx * s.cfg.initialLev) / Math.max(1, (s.cfg.entryHighUsd + s.cfg.entryLowUsd) / 2));
  const simDebtUsd = isLive ? s.btc.usdcLiab : (s.cfg.initialCapitalEur * s.usdFx * (s.cfg.initialLev - 1));
  const btcToSell = simDebtUsd > 0 ? Math.min(simQty, (simDebtUsd / px) * 1.01) : 0;
  const proceedsEur = (btcToSell * px) / s.usdFx;

  let costBasisEur = 0, usedRealFifo = false;
  if (isLive) {
    const tr = taxCompute();
    const btcLots = (tr.lots && tr.lots.BTC) || [];
    if (btcLots.length) {
      usedRealFifo = true;
      let need = btcToSell;
      for (const l of btcLots) {
        if (need <= 1e-12) break;
        const tk = Math.min(need, l.qty);
        costBasisEur += tk * l.cpu;
        need -= tk;
      }
      if (need > 1e-8) costBasisEur += need * (((s.cfg.entryHighUsd + s.cfg.entryLowUsd) / 2) / s.usdFx);
    }
  }
  if (!usedRealFifo) {
    const avgEntryEur = ((s.cfg.entryHighUsd + s.cfg.entryLowUsd) / 2) / s.usdFx;
    costBasisEur = btcToSell * avgEntryEur;
  }

  const gainEur = proceedsEur - costBasisEur;
  const irpfEur = gainEur > 0 ? cuotaAhorro(gainEur) : 0;
  const keptBtc = Math.max(0, simQty - btcToSell);
  const keptEur = (keptBtc * px) / s.usdFx;
  const netAfterTaxEur = keptEur - irpfEur;

  return {
    exitPriceUsd: px,
    isLive,
    usedRealFifo,
    simQty,
    simDebtUsd,
    btcToSell,
    proceedsEur,
    costBasisEur,
    gainEur,
    irpfEur,
    keptBtc,
    keptEur,
    netAfterTaxEur
  };
}

// ===== Alertas automáticas para Inicio y Plan =====
function strategyAlerts() {
  if (!state.strategy && !state.accounts.some(a => a.api === 'okx' || a.api === 'okx_eth')) return [];
  const s = computeStrategyState(), out = [], d = today();
  if (s.btc.mgnRatio != null && s.btc.mgnRatio < s.cfg.mgnRatioWarn) {
    out.push({ id: 'st|mgn|' + d, lvl: s.btc.mgnRatio < s.cfg.mgnRatioDanger ? 'err' : 'warn', txt: 'OKX BTC_CORE: mgnRatio en ' + nf(s.btc.mgnRatio, 2) + ' (umbral ' + s.cfg.mgnRatioWarn + '). Valora amortizar USDC.' });
  }
  if (s.liveRate >= s.cfg.usdcAprAlert) {
    out.push({ id: 'st|apr|' + d, lvl: 'warn', txt: 'OKX préstamo USDC al ' + nf(s.liveRate, 2) + ' % TAE (≥ ' + s.cfg.usdcAprAlert + ' %, no deducible en IRPF).' });
  }
  if (s.totalGrossEur >= s.cfg.m721WarnEur) {
    out.push({ id: 'st|721|' + d, lvl: s.totalGrossEur >= s.cfg.m721LimitEur ? 'err' : 'warn', txt: 'Modelo 721 OKX: saldo bruto estimado ' + nf(s.totalGrossEur, 0) + ' € (umbral 50.000 € sin restar deuda).' });
  }
  if (s.mode === 'live' && s.ind.closedBelow50w >= 2) {
    out.push({ id: 'st|50w|' + d, lvl: 'err', txt: 'BTC: 2 cierres semanales bajo la 50W SMA. Revisa salida Auto-Repay en Mercados → Plan.' });
  } else if (s.ind.ethSignalActive) {
    out.push({ id: 'st|eth|' + d, lvl: 'ok', txt: 'Señal ETH_ALPHA activa: ETH/BTC en ' + nf(s.ind.ethBtc, 4) + ' con giro semanal y BTC estable.' });
  }
  return out;
}

function strategySummaryForAI() {
  const s = computeStrategyState(), dec = computeMonthlyDecision(s);
  return {
    mode: s.mode,
    btcPriceUsd: round(s.ind.btcPrice, 0),
    sma200w: s.ind.sma200w ? round(s.ind.sma200w, 0) : null,
    sma50w: s.ind.sma50w ? round(s.ind.sma50w, 0) : null,
    ema21w: s.ind.ema21w ? round(s.ind.ema21w, 0) : null,
    ethBtc: round(s.ind.ethBtc, 5),
    usdcBorrowAprPct: s.liveRate,
    btcCore: { qty: round(s.btc.qty, 6), debtUsd: round(s.btc.usdcLiab, 0), eqUsd: round(s.btc.totalEqUsd, 0), lev: round(s.btc.effLev, 2), mgnRatio: s.btc.mgnRatio, estLiqUsd: s.btc.estLiqUsd ? round(s.btc.estLiqUsd, 0) : null },
    monthlyDecision: { code: dec.code, title: dec.title, addEur: dec.addEur, targetLev: dec.targetLev },
    santanderMonthEur: round(s.santander.monthEur, 0),
    okxGrossEur721: round(s.totalGrossEur, 0)
  };
}

// ===== Renderizado UI (PC y Móvil · Editorial Ledger) =====
function renderStrategySummaryCard() {
  const s = computeStrategyState(), dec = computeMonthlyDecision(s);
  const doneCount = s.steps.filter(x => x.doneEffective).length;
  return '<section class="panel span12 strat-summary"><div class="module-title"><b>Plan BTC/ETH · Apalancamiento Elástico</b><div class="row">'
    + '<span class="tag ' + dec.badge + '">' + esc(dec.tag) + '</span>'
    + btn('Abrir Plan completo →', 'data-go="inversiones" data-inv-plan="1"', 'primary small')
    + '</div></div>'
    + '<div class="stats">'
    + '<div class="stat"><small>Estado OKX</small><b>' + (s.mode === 'live' ? 'En vivo' : 'Pre-lanzamiento') + '</b></div>'
    + '<div class="stat"><small>BTC / 200W SMA</small><b>' + (s.ind.btcPrice ? nf(s.ind.btcPrice, 0) + ' $' : '—') + ' <span class="faint">(' + (s.ind.sma200w ? nf(s.ind.sma200w, 0) + ' $' : '—') + ')</span></b></div>'
    + '<div class="stat"><small>Decisión ' + dec.addEur + ' €/mes</small><b>' + esc(dec.title) + '</b></div>'
    + '<div class="stat"><small>Progreso checklist</small><b>' + doneCount + ' / ' + s.steps.length + ' hitos</b></div>'
    + '</div></section>';
}

function stratSimOutputHTML(sim, s) {
  return '<div class="stats strat-sim-stats mt-12">'
    + '<div class="stat"><small>BTC a vender (Auto-Repay)</small><b>' + nf(sim.btcToSell, 5) + ' BTC</b><span>' + money(sim.proceedsEur, { d: 0 }) + ' · ' + (sim.usedRealFifo ? 'FIFO real' : 'FIFO estimado') + '</span></div>'
    + '<div class="stat"><small>Plusvalía FIFO</small><b class="' + cls(sim.gainEur) + '">' + money(sim.gainEur, { sign: true, d: 0 }) + '</b><span>Coste ' + money(sim.costBasisEur, { d: 0 }) + '</span></div>'
    + '<div class="stat"><small>IRPF ahorro estimado</small><b class="down">' + money(sim.irpfEur, { d: 0 }) + '</b><span>Tramos 19–30 %</span></div>'
    + '<div class="stat"><small>BTC libre conservado</small><b class="up">' + nf(sim.keptBtc, 5) + ' BTC</b><span>Neto tras IRPF ' + money(sim.netAfterTaxEur, { d: 0 }) + '</span></div>'
    + '</div>'
    + '<p class="note mt-10"><b>Fiscalidad España (DGT V0648-24):</b> los intereses de margen (' + nf(s.liveRate, 2) + ' % TAE ≈ ' + money(s.annualIntUsd / s.usdFx, { d: 0 }) + '/año) <b>no son deducibles</b>. Amortizar deuda con tus ' + s.cfg.monthlyEur + ' €/mes desde Santander evita vender lotes FIFO baratos (0 € IRPF).</p>';
}

function renderStrategyView(isMobile = false) {
  const s = computeStrategyState(), dec = computeMonthlyDecision(s), { ind, cfg, btc, eth, santander } = s;
  const simExit = stratSimExitUsd || Math.max(Math.round((ind.btcPrice || 60000) * 1.6 / 1000) * 1000, 95000);
  const sim = simulateAutoRepay(s, simExit);
  const stopCatUsd = btc.estLiqUsd ? btc.estLiqUsd * (1 + cfg.stopBufferPct / 100) : null;
  const m721Pct = Math.min(100, (s.totalGrossEur / cfg.m721LimitEur) * 100);
  const sanPct = cfg.monthlyEur > 0 ? Math.min(100, (santander.monthEur / cfg.monthlyEur) * 100) : 0;

  const topActions = '<div class="row">'
    + btn(ico('sync') + 'Actualizar OKX y velas', 'data-act="strat-refresh"', 'ghost small')
    + btn('Conectar OKX', 'data-act="connect-hub" data-id="okx"', 'small')
    + btn('Editar parámetros', 'data-act="strat-config"', 'primary small')
    + '</div>';

  const kpiStrip = '<div class="kpi-strip mb-16">'
    + '<div class="kpi-card"><small>BTC_CORE · Equity neto</small><b>' + (s.mode === 'live' ? money(btc.totalEqUsd / s.usdFx, { d: 0 }) : money(cfg.initialCapitalEur, { d: 0 }) + ' <span class="tag">Sim.</span>') + '</b><span>' + (s.mode === 'live' ? nf(btc.qty, 5) + ' BTC · deuda ' + nf(btc.usdcLiab, 0) + ' USDC' : 'Entrada objetivo ' + nf(cfg.entryLowUsd, 0) + '–' + nf(cfg.entryHighUsd, 0) + ' $') + '</span></div>'
    + '<div class="kpi-card"><small>Apalancamiento efectivo</small><b class="' + (btc.effLev > cfg.maxSafeLev ? 'down' : '') + '">' + nf(s.mode === 'live' ? btc.effLev : cfg.initialLev, 2) + 'x</b><span>mgnRatio: ' + (btc.mgnRatio != null ? nf(btc.mgnRatio, 2) : '—') + ' · mín ' + cfg.mgnRatioWarn + '</span></div>'
    + '<div class="kpi-card"><small>Liquidación real (haircut)</small><b class="' + (btc.liqDistPct != null && btc.liqDistPct < 20 ? 'down' : '') + '">' + (btc.estLiqUsd ? nf(btc.estLiqUsd, 0) + '\u00A0$' : nf(cfg.entryHighUsd * (1 - 1 / cfg.initialLev) * 1.06, 0) + '\u00A0$ est.') + '</b><span>' + (btc.liqDistPct != null ? 'A ' + nf(btc.liqDistPct, 1) + '\u00A0%' : 'Stop catástrofe +' + cfg.stopBufferPct + '\u00A0%') + (stopCatUsd ? ' · Stop ' + nf(stopCatUsd, 0) + '\u00A0$' : '') + '</span></div>'
    + '<div class="kpi-card"><small>Préstamo USDC OKX</small><b class="' + (s.liveRate >= cfg.usdcAprAlert ? 'down' : 'up') + '">' + nf(s.liveRate, 2) + '\u00A0% TAE</b><span>Coste real pre-IRPF ~' + nf(s.liveRate / 0.81, 1) + '\u00A0% · acum. ' + nf(btc.accruedInterestUsdc, 2) + '\u00A0$</span></div>'
    + '</div>';

  const signalsHTML = '<section class="panel ' + (isMobile ? '' : 'span6') + '"><div class="module-title"><b>Semáforo semanal (velas cerradas)</b><span class="faint">' + (ind.hasWeekly ? ind.wCount + ' sem.' : 'Cargando velas…') + '</span></div>'
    + '<div class="strat-ind-grid">'
    + '<div class="strat-ind"><small>BTC ahora / Pico 90d</small><b>' + (ind.btcPrice ? nf(ind.btcPrice, 0) + ' $' : '—') + '</b><span class="' + cls(ind.drawdownPct) + '">' + nf(ind.drawdownPct, 1) + ' % dd</span></div>'
    + '<div class="strat-ind"><small>200W SMA (Ciclo)</small><b>' + (ind.sma200w ? nf(ind.sma200w, 0) + ' $' : '—') + '</b><span>' + (ind.mult200w ? nf(ind.mult200w, 2) + 'x' : '—') + '</span></div>'
    + '<div class="strat-ind"><small>21W EMA / 20W SMA</small><b>' + (ind.ema21w ? nf(ind.ema21w, 0) + ' $' : '—') + '</b><span>' + (ind.aboveBmsb ? 'Sobre banda' : 'Bajo banda') + '</span></div>'
    + '<div class="strat-ind"><small>50W SMA (Salida)</small><b>' + (ind.sma50w ? nf(ind.sma50w, 0) + ' $' : '—') + '</b><span class="' + (ind.closedBelow50w >= 2 ? 'down' : '') + '">' + ind.closedBelow50w + ' cierres debajo</span></div>'
    + '<div class="strat-ind"><small>ETH / BTC</small><b>' + (ind.ethBtc ? nf(ind.ethBtc, 4) : '—') + '</b><span class="' + (ind.ethSignalActive ? 'up' : '') + '">' + (ind.ethSignalActive ? 'Giro + ≤' + cfg.ethBtcMax : 'En espera (≤' + cfg.ethBtcMax + ')') + '</span></div>'
    + '<div class="strat-ind"><small>RSI 14 semanal</small><b>' + (ind.rsi14w != null ? nf(ind.rsi14w, 1) : '—') + '</b><span>Euforia ≥ ' + cfg.euphoriaRsiW + '</span></div>'
    + '</div>'
    + '<div class="mt-12"><div class="module-title"><b>Aporte Santander (' + monthKey(today()) + ')</b><span class="num">' + money(santander.monthEur, { d: 0 }) + ' / ' + money(cfg.monthlyEur, { d: 0 }) + '</span></div>'
    + '<div class="bar"><i style="width:' + sanPct.toFixed(0) + '%;background:' + (sanPct >= 100 ? 'var(--up)' : 'var(--c1)') + '"></i></div>'
    + '<p class="note mt-8">' + (santander.hasBank ? (santander.count ? 'Detectados ' + santander.count + ' envíos hacia OKX/plan (' + money(santander.totalEur, { d: 0 }) + ' acumulados).' : 'Sin transferencias detectadas este mes hacia OKX (patrón: <code>' + esc(cfg.santanderPattern) + '</code>).') : 'Conecta Santander (PSD2 o Excel) para cruzar automáticamente tus aportes mensuales.') + '</p>'
    + '</div></section>';

  const assistantHTML = '<section class="panel ' + (isMobile ? '' : 'span6') + '"><div class="module-title"><b>Asistente del mes (' + dec.addEur + ' €)</b><span class="tag ' + dec.badge + '">' + esc(dec.tag) + '</span></div>'
    + '<h3 class="m-0">' + esc(dec.title) + '</h3>'
    + '<p class="muted mt-8">' + esc(dec.why) + '</p>'
    + '<div class="stats mt-12">'
    + '<div class="stat"><small>Aporte EUR / USDC</small><b>' + money(dec.addEur, { d: 0 }) + '</b><span>~' + nf(dec.addUsd, 0) + ' USDC</span></div>'
    + '<div class="stat"><small>Objetivo apalancamiento</small><b>' + nf(dec.targetLev, 2) + 'x</b><span>Préstamo +' + nf(dec.borrowUsd, 0) + ' $</span></div>'
    + '<div class="stat"><small>Orden Post-Only (0,08\u00A0%)</small><b>' + (dec.coinQty > 0 ? nf(dec.coinQty, dec.coin === 'BTC' ? 5 : 4) + ' ' + dec.coin : 'Solo USDC') + '</b><span>Liq. tras orden ' + (dec.newLiq ? nf(dec.newLiq, 0) + '\u00A0$' : '—') + '</span></div>'
    + '</div>'
    + '<pre class="strat-order mt-12">' + esc(dec.orderText) + '</pre>'
    + '<div class="row mt-10">' + btn('Copiar orden para OKX', 'data-act="strat-copy-order"', 'primary small') + btn('Registrar ejecución', 'data-act="strat-log-new"', 'small') + '</div>'
    + '</section>';

  const checklistHTML = '<section class="panel ' + (isMobile ? '' : 'span7') + '"><div class="module-title"><b>Hoja de ruta editable (' + s.steps.filter(x => x.doneEffective).length + '/' + s.steps.length + ')</b>' + btn('+ Hito', 'data-act="strat-step-new"', 'ghost small') + '</div>'
    + '<div class="list">' + s.steps.map(st =>
      '<div class="strat-step' + (st.doneEffective ? ' is-done' : '') + '">'
      + '<button type="button" class="strat-chk" data-act="strat-step-toggle" data-id="' + esc(st.id) + '" aria-pressed="' + st.doneEffective + '" title="Marcar / desmarcar">' + (st.doneEffective ? '✓' : '') + '</button>'
      + '<div class="strat-step-body"><b>' + esc(st.phase) + ' · ' + esc(st.title) + (st.autoDone ? ' <span class="tag ok">Auto OKX</span>' : '') + '</b><small>' + esc(st.target) + (st.note ? ' · <i>' + esc(st.note) + '</i>' : '') + '</small></div>'
      + '<button type="button" class="btn ghost small" data-act="strat-step-edit" data-id="' + esc(st.id) + '">Editar</button>'
      + '</div>'
    ).join('') + '</div>'
    + '<div class="module-title mt-16"><b>Diario de ejecuciones (' + s.st.logs.length + ')</b>' + btn('+ Añadir', 'data-act="strat-log-new"', 'ghost small') + '</div>'
    + (s.st.logs.length ? '<div class="list">' + s.st.logs.slice(0, 8).map(l =>
      '<div class="decision-line"><span><b>' + esc(l.date) + ' · ' + esc(l.action) + '</b><small class="faint"> · ' + money(l.eur, { d: 0 }) + (l.note ? ' · ' + esc(l.note) : '') + '</small></span>'
      + '<button type="button" class="pa-x" data-act="strat-log-del" data-id="' + esc(l.id) + '" aria-label="Eliminar registro">×</button></div>'
    ).join('') + '</div>' : '<p class="muted m-0">Aún no has registrado ejecuciones manuales; pulsa «Registrar ejecución» tras operar en OKX.</p>')
    + '</section>';

  const taxSimHTML = '<section class="panel ' + (isMobile ? '' : 'span5') + '"><div class="module-title"><b>Simulador fiscal Auto-Repay &amp; 721</b></div>'
    + '<label class="f"><span>Precio de salida simulado BTC (USD)</span><input type="number" id="strat-sim-price" min="1000" step="500" value="' + simExit + '"></label>'
    + '<div id="strat-sim-out">' + stratSimOutputHTML(sim, s) + '</div>'
    + '<div class="mt-16"><div class="module-title"><b>Modelo 721 · Saldo bruto OKX</b><span class="num">' + money(s.totalGrossEur, { d: 0 }) + ' / ' + money(cfg.m721LimitEur, { d: 0 }) + '</span></div>'
    + '<div class="bar"><i style="width:' + m721Pct.toFixed(0) + '%;background:' + (s.totalGrossEur >= cfg.m721LimitEur ? 'var(--down)' : s.totalGrossEur >= cfg.m721WarnEur ? 'var(--warn)' : 'var(--up)') + '"></i></div>'
    + '<p class="note mt-8">En OKX Europe (Malta), Hacienda computa el saldo bruto a 31/12 sin restar deuda de margen. ETH_ALPHA: ' + (eth.connected ? nf(eth.qty, 4) + ' ETH · deuda ' + nf(eth.usdcLiab, 0) + ' USDC' : 'subcuenta opcional aún sin conectar') + '.</p>'
    + '</div></section>';

  return '<div class="strat-wrap">'
    + '<div class="module-title mb-12"><div><b>Motor Cuantitativo BTC/ETH · Solo lectura</b><div class="faint">Apalancamiento elástico + Dip-Pyramiding + FIFO España</div></div>' + topActions + '</div>'
    + kpiStrip
    + '<div class="grid">' + signalsHTML + assistantHTML + checklistHTML + taxSimHTML + '</div>'
    + '</div>';
}

// ===== Modales de edición del Plan =====
function openStrategyConfigModal() {
  const c = getStrategy().cfg;
  const f = (id, lbl, v, step = 'any') => '<label class="f"><span>' + lbl + '</span><input id="' + id + '" type="number" step="' + step + '" value="' + esc(v) + '"></label>';
  modal('Parámetros del Plan BTC/ETH', '<div class="form">'
    + f('sc-init-eur', 'Capital inicial (€)', c.initialCapitalEur, '50')
    + f('sc-mon-eur', 'Aporte mensual (€)', c.monthlyEur, '25')
    + f('sc-ent-hi', 'Entrada alta BTC ($)', c.entryHighUsd, '500')
    + f('sc-ent-lo', 'Entrada baja BTC ($)', c.entryLowUsd, '500')
    + f('sc-lev-init', 'Apalancamiento inicial (x)', c.initialLev, '0.1')
    + f('sc-lev-cruise', 'Crucero 21W EMA (x)', c.cruiseLev, '0.1')
    + f('sc-lev-deep', 'Pullback 50W SMA (x)', c.deepPullbackLev, '0.1')
    + f('sc-lev-max', 'Techo alerta (x)', c.maxSafeLev, '0.1')
    + f('sc-haircut', 'Haircut BTC OKX (%)', c.btcHaircutPct, '0.5')
    + f('sc-stop-buf', 'Buffer Stop sobre liq. (%)', c.stopBufferPct, '1')
    + f('sc-apr-alert', 'Alerta tasa USDC (% TAE)', c.usdcAprAlert, '0.5')
    + f('sc-mgn-warn', 'Alerta mgnRatio OKX', c.mgnRatioWarn, '0.1')
    + f('sc-eth-max', 'ETH/BTC máximo rotación', c.ethBtcMax, '0.0005')
    + f('sc-eth-lev', 'Apalancamiento ETH Margin (x)', c.ethMarginLev, '0.1')
    + '<label class="f" style="grid-column:1/-1"><span>Patrón transferencias Santander (regex)</span><input id="sc-san-pat" value="' + esc(c.santanderPattern) + '"></label>'
    + '</div>'
    + '<div class="row mt-16">'
    + btn('Guardar cambios', 'data-act="strat-config-save"', 'primary')
    + btn('Restaurar perfil prudente', 'data-act="strat-config-reset"', 'ghost')
    + '</div>');
}

function openStrategyStepModal(id) {
  const st = getStrategy(), x = st.steps.find(s => s.id === id) || { id: '', phase: 'Fase personalizada', title: '', target: '', note: '', done: false };
  modal(x.id ? 'Editar hito del plan' : 'Nuevo hito del plan', '<div class="form">'
    + '<label class="f"><span>Fase</span><input id="ss-phase" value="' + esc(x.phase) + '"></label>'
    + '<label class="f"><span>Título</span><input id="ss-title" value="' + esc(x.title) + '"></label>'
    + '<label class="f" style="grid-column:1/-1"><span>Objetivo / Criterio</span><input id="ss-target" value="' + esc(x.target) + '"></label>'
    + '<label class="f" style="grid-column:1/-1"><span>Nota personal</span><input id="ss-note" value="' + esc(x.note || '') + '" placeholder="Precio ejecutado, subcuenta, observaciones…"></label>'
    + '</div>'
    + '<div class="row mt-16">'
    + btn('Guardar hito', 'data-act="strat-step-save" data-id="' + esc(x.id) + '"', 'primary')
    + (x.id && !x.autoKey ? btn('Eliminar', 'data-act="strat-step-del" data-id="' + esc(x.id) + '"', 'danger') : '')
    + '</div>');
}

function openStrategyLogModal() {
  const s = computeStrategyState(), dec = computeMonthlyDecision(s);
  modal('Registrar ejecución del plan', '<div class="form">'
    + '<label class="f"><span>Fecha</span><input id="sl-date" type="date" value="' + today() + '"></label>'
    + '<label class="f"><span>Importe (€)</span><input id="sl-eur" type="number" step="1" value="' + dec.addEur + '"></label>'
    + '<label class="f" style="grid-column:1/-1"><span>Acción</span><input id="sl-act" value="' + esc(dec.title) + '"></label>'
    + '<label class="f" style="grid-column:1/-1"><span>Nota (precio, BTC/ETH, deuda)</span><input id="sl-note" placeholder="Ej. 0,0085 BTC a 53.200 $ · Post-Only"></label>'
    + '</div>'
    + '<div class="row mt-16">' + btn('Guardar en diario', 'data-act="strat-log-save"', 'primary') + '</div>');
}
