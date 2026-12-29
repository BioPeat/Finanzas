// ===== Datos en directo (WebSocket, precios, velas OHLCV, técnico, radar y TradingView) =====
"use strict";

let pricesBusy = false, liveWS = null, liveReconnectTimer = 0, lastWSRestart = 0;
const pendingLiveTicks = new Map();
let liveFlushTimer = 0, liveFlushRaf = 0;

function startLiveStream() {
  if (typeof WebSocket !== 'function' || navigator.onLine === false || window.__NO_LIVE_WS__) return;
  if (/^https:\/\/worker\.test/.test(state.settings.worker || '')) return;
  const syms = trackedAssets().filter(s => isCryptoish(s) && !FIAT.includes(s) && !STABLE.includes(s)).slice(0, 18);
  if (!syms.length) return;
  const streams = ['eurusdt@miniTicker', ...syms.map(s => s.toLowerCase() + 'usdt@miniTicker')].join('/');
  try {
    if (liveWS) { liveWS.onclose = null; liveWS.close(); liveWS = null; }
    const ws = new WebSocket('wss://stream.binance.com:9443/stream?streams=' + streams);
    liveWS = ws;
    ws.onopen = () => { };
    ws.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data), d = msg.data; if (!d || !d.s) return;
        const rawSym = d.s, last = +d.c, open = +d.o;
        if (!isFinite(last) || last <= 0) return;
        if (rawSym === 'EURUSDT') { state.prices.EURUSD = { rate: last, ts: Date.now() }; invalidatePriceCache(); return; }
        const sym = rawSym.replace(/USDT$/, '');
        const prevEur = state.prices[sym]?.eur || 0;
        const eurusdRate = fx('USD') || 1.08;
        const eur = last / eurusdRate;
        const chg = open ? ((last / open - 1) * 100) : (state.prices[sym]?.chg ?? null);
        state.prices[sym] = { usd: last, eur, chg, ts: Date.now() };
        invalidatePriceCache();
        patchLiveDOM(sym, eur, chg, prevEur);
        checkPriceAlertsLive(sym, eur);
      } catch (e) { }
    };
    ws.onerror = () => { };
    ws.onclose = () => {
      clearTimeout(liveReconnectTimer);
      if (document.visibilityState === 'visible') liveReconnectTimer = setTimeout(startLiveStream, 12000);
    };
  } catch (e) { }
}
function stopLiveStream() {
  clearTimeout(liveReconnectTimer);
  clearTimeout(liveFlushTimer); liveFlushTimer = 0;
  if (liveFlushRaf) { cancelAnimationFrame(liveFlushRaf); liveFlushRaf = 0; }
  pendingLiveTicks.clear();
  if (liveWS) { try { liveWS.onclose = null; liveWS.close(); } catch (e) { } liveWS = null; }
}
function flushLiveDOM() {
  liveFlushTimer = 0; liveFlushRaf = 0;
  if (!pendingLiveTicks.size) return;
  if (gesture?.dragged) { liveFlushTimer = setTimeout(flushLiveDOM, 400); return; }
  const ticks = new Map(pendingLiveTicks);
  pendingLiveTicks.clear();
  liveDirty = true;
  beginCalcBatch();
  try {
    const syms = new Set();
    for (const [sym, t] of ticks) {
      syms.add(sym);
      const { eur, chg } = t;
      const priceHtml = money(eur, { d: eur < 1 ? 4 : 2 });
      for (const el of document.querySelectorAll('[data-live-price="' + sym + '"]')) {
        if (el.innerHTML !== priceHtml) el.innerHTML = priceHtml;
      }
      if (chg != null) {
        const chgTxt = pct(chg), chgCls = 'num ' + cls(chg);
        for (const el of document.querySelectorAll('[data-live-chg="' + sym + '"]')) {
          if (el.textContent !== chgTxt) el.textContent = chgTxt;
          if (el.className !== chgCls) el.className = chgCls;
        }
      }
    }
    const nwEls = document.querySelectorAll('[data-live-nw]');
    const accEls = document.querySelectorAll('[data-live-acc]');
    const holdEls = document.querySelectorAll('[data-live-hold]');
    if (nwEls.length || accEls.length || holdEls.length) {
      const nw = netWorth();
      if (nwEls.length) {
        const nwHtml = moneyBig(nw.total);
        for (const el of nwEls) if (el.innerHTML !== nwHtml) el.innerHTML = nwHtml;
      }
      // Saldos por cuenta y por activo: un solo recorrido de nw.rows para barra lateral, tarjetas y cartera
      if (accEls.length || holdEls.length) {
        const accMap = new Map(), holdMap = new Map();
        for (let i = 0, rows = nw.rows, len = rows.length; i < len; i++) {
          const r = rows[i];
          accMap.set(r.acc, (accMap.get(r.acc) || 0) + r.eur);
          if (!r.bank) holdMap.set(r.asset, (holdMap.get(r.asset) || 0) + r.eur);
        }
        for (const el of accEls) { const h = money(accMap.get(el.dataset.liveAcc) || 0, { d: 0 }); if (h !== el.innerHTML) el.innerHTML = h; }
        for (const el of holdEls) { const h = money(holdMap.get(el.dataset.liveHold) || 0, { d: 0 }); if (h !== el.innerHTML) el.innerHTML = h; }
      }
    }
    const dpnlEls = document.querySelectorAll('[data-live-dpnl]');
    if (dpnlEls.length) {
      const dpnlMap = new Map();
      for (const el of dpnlEls) dpnlMap.set(el.dataset.liveDpnl, el);
      for (const d of derivRows()) {
        if (!syms.has(d.markSym)) continue;
        const pEl = dpnlMap.get(d.id);
        if (pEl) { pEl.innerHTML = money(d.pnlEUR, { sign: true }); pEl.className = 'num ' + cls(d.pnlEUR); }
      }
    }
  } finally {
    endCalcBatch();
  }
}
function patchLiveDOM(sym, eur, chg, prevEur) {
  const prev = pendingLiveTicks.get(sym);
  pendingLiveTicks.set(sym, { eur, chg, prevEur: prev ? prev.prevEur : prevEur });
  if (!liveFlushTimer && !liveFlushRaf) {
    liveFlushTimer = setTimeout(() => {
      liveFlushTimer = 0;
      liveFlushRaf = requestAnimationFrame(flushLiveDOM);
    }, 400);
  }
}
const firedAlertsToday = new Set();
function checkPriceAlertsLive(sym, eur) {
  for (const pa of state.priceAlerts || []) {
    if (!pa.active || pa.sym !== sym) continue;
    const key = pa.id + '|' + today(); if (firedAlertsToday.has(key)) continue;
    if ((pa.dir === 'above' && eur >= pa.target) || (pa.dir === 'below' && eur <= pa.target)) {
      firedAlertsToday.add(key);
      toast('Alerta ' + sym + ': ' + nf(eur, eur < 1 ? 4 : 2) + ' € (' + (pa.dir === 'above' ? '≥' : '≤') + ' ' + nf(pa.target, 2) + ' €)');
    }
  }
}

async function refreshPrices(force = false) {
  if (pricesBusy && !force) return; pricesBusy = true;
  try {
    const syms = trackedAssets(), cryptos = syms.filter(s => isCryptoish(s) && !FIAT.includes(s)), yahoo = syms.filter(s => !isCryptoish(s) && !FIAT.includes(s)).map(s => state.assets[s]?.yahoo || s);
    let res = null;
    if (state.settings.worker) { try { res = await api('/prices?crypto=' + encodeURIComponent(cryptos.join(',')) + '&yahoo=' + encodeURIComponent(yahoo.join(','))); } catch (e) { console.warn(e); } }
    if (!res) res = await directPrices(cryptos);
    const now = Date.now();
    if (res.eurusd) state.prices.EURUSD = { rate: res.eurusd, ts: now };
    for (const [k, v] of Object.entries(res.crypto || {})) if (v && v.usd) state.prices[k] = { usd: v.usd, eur: v.usd / (res.eurusd || fx('USD')), chg: v.chg ?? null, ts: now };
    for (const s of syms.filter(s => !isCryptoish(s) && !FIAT.includes(s))) {
      const y = res.yahoo?.[state.assets[s]?.yahoo || s];
      if (y && y.price) { const eur = y.cur === 'EUR' ? y.price : y.cur === 'GBp' ? y.price / 100 / fx('GBP') : y.price / (fx(y.cur) || fx('USD')); state.prices[s] = { eur, raw: y.price, isIndex: isIndexSym(s), chg: y.chg ?? null, ts: now, cur: y.cur }; }
    }
    saveQuiet(); if (ready) render(true);
    if (Date.now() - lastWSRestart > 60000) { lastWSRestart = Date.now(); startLiveStream(); }
  } finally { pricesBusy = false; }
}
async function directPrices(cryptos) {
  const base = 'https://data-api.binance.vision/api/v3/ticker/24hr?symbol=', out = { crypto: {} };
  const get = async s => { try { const r = await fetch(base + s); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } };
  const eu = await get('EURUSDT'); if (eu) out.eurusd = +eu.lastPrice;
  await Promise.all(cryptos.map(async c => { if (STABLE.includes(c)) { out.crypto[c] = { usd: 1, chg: 0 }; return; } const t = await get(c + 'USDT'); if (t) out.crypto[c] = { usd: +t.lastPrice, chg: +t.priceChangePercent }; }));
  return out;
}
async function priceAt(sym, t) {
  if (sym === 'EUR') return 1;
  const hour = t.slice(0, 13).replace(' ', 'T'), key = sym + '|' + hour;
  if (state.hist[key]) return state.hist[key];
  const ms = Date.parse(hour + ':00:00Z'); let v = null;
  try {
    if (state.settings.worker) { const r = await api('/hist?sym=' + sym + '&t=' + ms); v = r && r.eur; }
    else {
      const k = async s => { const r = await fetch('https://data-api.binance.vision/api/v3/klines?symbol=' + s + '&interval=1h&startTime=' + ms + '&limit=1'); if (!r.ok) return null; const j = await r.json(); return j[0] ? +j[0][1] : null; };
      const eu = await k('EURUSDT'), p = STABLE.includes(sym) && sym !== 'EURC' ? 1 : FIAT.includes(sym) ? null : await k(sym + 'USDT');
      if (eu && p) v = p / eu; else if (sym === 'USD' && eu) v = 1 / eu;
    }
  } catch (e) { }
  if (v) state.hist[key] = v;
  return v;
}

const ohlcvTry = {}; // último intento por gráfico: { ts, limit, p: promesa en curso, fail }
function loadOHLCV(sym, interval = chartInterval, force = false, limit = 180) {
  const key = sym + '|' + interval, tr = ohlcvTry[key];
  if (tr?.p && tr.limit >= limit) return tr.p;
  const cur = ohlcvTry[key] = { ts: Date.now(), limit, fail: false };
  cur.p = fetchOHLCV(sym, interval, force, limit).then(r => {
    cur.p = null; cur.fail = !r?.candles?.length;
    if (cur.fail && ready && view === 'inversiones') render();
    return r;
  });
  return cur.p;
}
const candlesAvailable = sym => !!state.settings.worker || isCryptoish(sym);
function ensureCandles() {
  if (view !== 'inversiones' || chartMode !== 'candles' || !candlesAvailable(selectedSymbol) || !document.querySelector('.deck-subbar')) return;
  const key = selectedSymbol + '|' + chartInterval, tr = ohlcvTry[key];
  if (state.ohlcv[key]?.candles?.length || (tr && (tr.p || Date.now() - tr.ts < 30e3))) return;
  loadOHLCV(selectedSymbol, chartInterval);
}
async function fetchOHLCV(sym, interval, force, limit) {
  const key = sym + '|' + interval, cached = state.ohlcv[key];
  const ttl = (interval === '15m' || interval === '1h') ? 180e3 : 900e3;
  if (!force && cached && Date.now() - (cached.ts || 0) < ttl && (cached.candles?.length || 0) >= Math.min(limit, 180)) return cached;
  let res = null;
  try {
    if (state.settings.worker) {
      res = await api('/ohlcv?symbol=' + encodeURIComponent(sym) + '&interval=' + encodeURIComponent(interval) + '&limit=' + limit + '&yahoo=' + encodeURIComponent(state.assets[sym]?.yahoo || ''));
    } else if ((isCryptoish(sym) || sym === 'ETHBTC') && !STABLE.includes(sym)) {
      const bnPair = sym === 'ETHBTC' ? 'ETHBTC' : sym + 'USDT';
      const r = await fetch('https://data-api.binance.vision/api/v3/klines?symbol=' + bnPair + '&interval=' + interval + '&limit=' + limit);
      if (r.ok) { const arr = await r.json(); res = { source: 'Binance', interval, candles: arr.map(x => [x[0], +x[1], +x[2], +x[3], +x[4], +x[5]]) }; }
    }
    if (res && res.candles?.length) {
      state.ohlcv[key] = { ts: Date.now(), source: res.source || 'Mercado', candles: res.candles };
      saveQuiet();
      if (ready && (view === 'inversiones' || $('modal')?.open)) render();
    }
  } catch (e) { console.warn('ohlcv', e.message); }
  return state.ohlcv[key] || null;
}

async function loadStrategyMarketData(force = false) {
  const tasks = [
    loadOHLCV('BTC', '1w', force, 260),
    loadOHLCV('BTC', '1d', force, 220),
    loadOHLCV('ETHBTC', '1w', force, 120)
  ];
  if (state.settings.worker) {
    tasks.push(api('/okx-rates').then(r => {
      if (r && r.usdcApr != null) { state.market._okxRates = { ts: Date.now(), usdcApr: +r.usdcApr, source: r.source || 'OKX' }; saveQuiet(); }
    }).catch(() => { }));
  }
  await Promise.allSettled(tasks);
  if (ready && view === 'inversiones') render();
}

function calcTechnical(closes) {
  const a = closes.filter(Number.isFinite), last = a.at(-1) || 0, sma = k => a.length >= k ? sum(a.slice(-k)) / k : null;
  let gains = 0, loss = 0;
  for (let i = Math.max(1, a.length - 14); i < a.length; i++) { const d = a[i] - a[i - 1]; if (d > 0) gains += d; else loss -= d; }
  const rsi = loss ? 100 - (100 / (1 + gains / loss)) : gains ? 100 : 50;
  const rets = []; for (let i = 1; i < a.length; i++) rets.push(a[i] / a[i - 1] - 1);
  const mean = rets.length ? sum(rets) / rets.length : 0;
  const vol = rets.length ? Math.sqrt(sum(rets.map(x => (x - mean) ** 2)) / rets.length) * Math.sqrt(365) * 100 : 0;
  let peak = 0, dd = 0; for (const x of a) { peak = Math.max(peak, x); if (peak) dd = Math.min(dd, x / peak - 1); }
  return { last, sma20: sma(20), sma50: sma(50), rsi, vol, dd: dd * 100, trend: sma(20) && sma(50) ? (sma(20) > sma(50) ? 'Impulso positivo (SMA20 > SMA50)' : 'Impulso débil (SMA20 < SMA50)') : 'Historial insuficiente' };
}
async function loadAssetIntel(sym) {
  toast('Cargando velas, análisis técnico y noticias…');
  const tasks = [loadOHLCV(sym, '1d', true)];
  if (state.settings.worker) {
    tasks.push(api('/series?symbol=' + encodeURIComponent(sym) + '&yahoo=' + encodeURIComponent(state.assets[sym]?.yahoo || '')));
    tasks.push(api('/market?symbol=' + encodeURIComponent(sym)));
  }
  const [ohlcv, ser, mkt] = await Promise.all(tasks);
  const pts = ser?.points?.length ? ser.points : (ohlcv?.candles || []).map(c => [new Date(c[0]).toISOString().slice(0, 10), c[4]]);
  state.market[sym] = { ts: Date.now(), series: pts, news: mkt?.news || [] };
  saveQuiet();
  if ($('modal')?.open) assetDetail(sym);
  else if (ready) render();
}
let radarBusy = false;
async function loadRadar(silent = false) {
  if (radarBusy) return;
  radarBusy = true;
  try {
    let rows = [], volume = [], macro = [], source = '';
    if (state.settings.worker) {
      const r = await api('/market?trending=1');
      rows = r.trending || [];
      volume = r.volume || [];
      macro = r.macro || [];
      source = r.source || '';
    } else {
      const stables = new Set(['USDT', 'USDC', 'FDUSD', 'DAI', 'TUSD', 'BUSD', 'USDP', 'PYUSD', 'USDE', 'EUR', 'EURC', 'EURI', 'USTC']);
      let raw = [];
      try {
        const r = await fetch('https://www.okx.com/api/v5/market/tickers?instType=SPOT');
        if (r.ok) {
          const j = await r.json();
          raw = (j?.data || []).filter(x => /-USDT$/.test(x.instId)).map(x => ({
            symbol: x.instId.replace(/-USDT$/, ''), price: +x.last || 0, change: +x.open24h > 0 ? ((+x.last - +x.open24h) / +x.open24h) * 100 : 0, volume: +x.volCcy24h || 0
          }));
          if (raw.length) source = 'OKX';
        }
      } catch (e) { }
      if (!raw.length) {
        try {
          const r = await fetch('https://api.kucoin.com/api/v1/market/allTickers');
          if (r.ok) {
            const j = await r.json();
            raw = (j?.data?.ticker || []).filter(x => /-USDT$/.test(x.symbol)).map(x => ({
              symbol: x.symbol.replace(/-USDT$/, ''), price: +x.last || 0, change: (+x.changeRate || 0) * 100, volume: +x.volValue || 0
            }));
            if (raw.length) source = 'KuCoin';
          }
        } catch (e) { }
      }
      if (!raw.length) {
        try {
          const r = await fetch('https://data-api.binance.vision/api/v3/ticker/24hr');
          if (r.ok) {
            const j = await r.json();
            raw = (j || []).filter(x => /USDT$/.test(x.symbol)).map(x => ({
              symbol: x.symbol.replace(/USDT$/, ''), price: +x.lastPrice || 0, change: +x.priceChangePercent || 0, volume: +x.quoteVolume || 0
            }));
            if (raw.length) source = 'Binance';
          }
        } catch (e) { }
      }
      const clean = raw.filter(x => x.symbol && !stables.has(x.symbol) && !/(UP|DOWN|BULL|BEAR|3L|3S|5L|5S)$/i.test(x.symbol) && x.price > 0 && x.volume > 3e6);
      rows = clean.slice().sort((a, b) => Math.abs(b.change) * Math.log10(Math.max(10, b.volume)) - Math.abs(a.change) * Math.log10(Math.max(10, a.volume))).slice(0, 15);
      volume = clean.slice().sort((a, b) => b.volume - a.volume).slice(0, 15);
    }
    state.market._trends = { ts: Date.now(), rows, volume, macro, source };
    saveQuiet();
    if (ready) render();
  } catch (e) {
    if (!silent) toast('Radar: ' + e.message);
  } finally {
    radarBusy = false;
  }
}
function ensureRadarFresh() {
  const ts = state.market?._trends?.ts || 0;
  if (!ts || Date.now() - ts > 5 * 60e3) loadRadar(true);
}
async function searchTickers(q) {
  q = String(q || '').trim(); if (!q) return [];
  const defaults = [
    { symbol: 'BTC', name: 'Bitcoin', cls: 'crypto' }, { symbol: 'ETH', name: 'Ethereum', cls: 'crypto' }, { symbol: 'SOL', name: 'Solana', cls: 'crypto' },
    { symbol: 'XRP', name: 'Ripple', cls: 'crypto' }, { symbol: 'KCS', name: 'KuCoin Token', cls: 'crypto' }, { symbol: 'ADA', name: 'Cardano', cls: 'crypto' },
    { symbol: '^GSPC', name: 'S&P 500 Index', cls: 'index', yahoo: '^GSPC' }, { symbol: '^NDX', name: 'Nasdaq 100', cls: 'index', yahoo: '^NDX' },
    { symbol: '^IBEX', name: 'IBEX 35', cls: 'index', yahoo: '^IBEX' }, { symbol: 'GC=F', name: 'Oro (Gold)', cls: 'index', yahoo: 'GC=F' },
    { symbol: 'VWCE.DE', name: 'Vanguard FTSE All-World ETF', cls: 'etf', yahoo: 'VWCE.DE' }, { symbol: 'AAPL', name: 'Apple Inc.', cls: 'stock' }, { symbol: 'NVDA', name: 'NVIDIA Corp.', cls: 'stock' }, { symbol: 'SAN.MC', name: 'Banco Santander', cls: 'stock', yahoo: 'SAN.MC' }
  ];
  const ql = q.toLowerCase();
  const localMatches = defaults.filter(x => x.symbol.toLowerCase().includes(ql) || x.name.toLowerCase().includes(ql));
  if (!state.settings.worker) return localMatches;
  try {
    const r = await api('/market?q=' + encodeURIComponent(q));
    return [...localMatches, ...(r.quotes || []).map(x => ({
      symbol: x.symbol,
      name: x.name,
      cls: x.type === 'ETF' ? 'etf' : x.type === 'CRYPTOCURRENCY' ? 'crypto' : (x.type === 'INDEX' || /^\^/.test(x.symbol) || /=F$|=X$/i.test(x.symbol)) ? 'index' : 'stock',
      yahoo: x.symbol,
      exchange: x.exchange || ''
    }))].slice(0, 12);
  } catch (e) { return localMatches; }
}

const TV_EMBED_MAP = {
  '^SPX': 'FOREXCOM:SPXUSD', SPX: 'FOREXCOM:SPXUSD', '^GSPC': 'FOREXCOM:SPXUSD', GSPC: 'FOREXCOM:SPXUSD',
  '^NDX': 'FOREXCOM:NSXUSD', NDX: 'FOREXCOM:NSXUSD', '^IXIC': 'FOREXCOM:NSXUSD', IXIC: 'FOREXCOM:NSXUSD',
  '^DJI': 'FOREXCOM:DJI', DJI: 'FOREXCOM:DJI',
  '^RUT': 'AMEX:IWM', RUT: 'AMEX:IWM',
  '^VIX': 'CAPITALCOM:VIX', VIX: 'CAPITALCOM:VIX',
  '^IBEX': 'CAPITALCOM:SPAIN35', IBEX: 'CAPITALCOM:SPAIN35', IBEX35: 'CAPITALCOM:SPAIN35',
  '^GDAXI': 'FOREXCOM:GER40', GDAXI: 'FOREXCOM:GER40', DAX: 'FOREXCOM:GER40',
  '^STOXX50E': 'FOREXCOM:EU50', SX5E: 'FOREXCOM:EU50',
  '^FTSE': 'FOREXCOM:UK100', FTSE: 'FOREXCOM:UK100',
  '^N225': 'FOREXCOM:JP225', N225: 'FOREXCOM:JP225',
  'GC=F': 'OANDA:XAUUSD', XAU: 'OANDA:XAUUSD', XAUUSD: 'OANDA:XAUUSD',
  'SI=F': 'OANDA:XAGUSD', XAG: 'OANDA:XAGUSD', XAGUSD: 'OANDA:XAGUSD',
  'CL=F': 'TVC:USOIL', USOIL: 'TVC:USOIL',
  'EURUSD=X': 'FX:EURUSD', EURUSD: 'FX:EURUSD', 'GBPUSD=X': 'FX:GBPUSD', 'USDJPY=X': 'FX:USDJPY',
  SPY: 'AMEX:SPY', VOO: 'AMEX:VOO', IVV: 'AMEX:IVV', VTI: 'AMEX:VTI', QQQ: 'NASDAQ:QQQ', GLD: 'AMEX:GLD'
};
const TV_EXCHANGE_PREFIX = {
  NYQ: 'NYSE:', NYSE: 'NYSE:', NMS: 'NASDAQ:', NGM: 'NASDAQ:', NCM: 'NASDAQ:', NAS: 'NASDAQ:', NASDAQ: 'NASDAQ:',
  PCX: 'AMEX:', ASE: 'AMEX:', ARCA: 'AMEX:', MCE: 'BME:', BME: 'BME:', GER: 'XETR:', FRA: 'XETR:',
  LSE: 'LSE:', AMS: 'EURONEXT:', PAR: 'EURONEXT:', MIL: 'MIL:'
};
function tvSymbol(sym) {
  const a = state.assets[sym] || {};
  if (a.tv && !/\^|^SP:SPX$|^DJ:DJI$|^NASDAQ:\^/i.test(a.tv)) return a.tv;
  const raw = String(sym || '').toUpperCase();
  const y = String(a.yahoo || raw).toUpperCase();
  if (TV_EMBED_MAP[raw]) return TV_EMBED_MAP[raw];
  if (TV_EMBED_MAP[y]) return TV_EMBED_MAP[y];
  if (TV_EMBED_MAP[y.replace(/^\^/, '')]) return TV_EMBED_MAP[y.replace(/^\^/, '')];
  if (isCryptoish(sym) && !FIAT.includes(sym)) return 'BINANCE:' + raw + 'USDT';
  const suffix = { '.MC': 'BME:', '.DE': 'XETR:', '.AS': 'EURONEXT:', '.L': 'LSE:', '.PA': 'EURONEXT:', '.MI': 'MIL:' };
  for (const [k, v] of Object.entries(suffix)) if (y.endsWith(k)) return v + y.slice(0, -k.length);
  const exPrefix = TV_EXCHANGE_PREFIX[String(a.exchange || '').toUpperCase()];
  if (exPrefix) return exPrefix + y.replace(/^\^/, '');
  return y.includes(':') ? y : y.replace(/^\^/, '');
}
function tradingViewURL(sym) {
  const q = new URLSearchParams({ symbol: tvSymbol(sym), interval: 'D', theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', style: '1', locale: 'es', timezone: 'Europe/Madrid', withdateranges: '1', hide_side_toolbar: '0', allow_symbol_change: '1', save_image: '0' });
  return 'https://s.tradingview.com/widgetembed/?' + q;
}
function exchangeTradeURL(ex, sym, type = '') {
  const s = baseSym(sym), q = (String(sym || '').toUpperCase().match(/(USDC|USDT|EUR|USD)$/) || [])[1] || '';
  const isOkx = ex === 'okx' || ex === 'okx_eth';
  // OKX Europa (MiCA): /trade-margin/ devuelve 404 en España; Spot y Spot Margin comparten /es-es/trade-spot/<par> (USDC por defecto)
  if (isOkx) {
    const pair = (s + '-' + (q || 'USDC')).toLowerCase();
    if (type === 'perpetuo' || type === 'futuro') return 'https://www.okx.com/es-es/trade-futures';
    return 'https://www.okx.com/es-es/trade-spot/' + pair;
  }
  if (ex === 'bybit') return 'https://www.bybit.com/trade/usdt/' + s + 'USDT';
  if (ex === 'kraken_futures') return 'https://futures.kraken.com/trade/futures/PF_' + (s === 'BTC' ? 'XBT' : s) + 'USD';
  if (ex === 'kucoin') return 'https://www.kucoin.com/trade/' + s + '-USDT';
  if (ex === 'kraken') return 'https://pro.kraken.com/app/trade/' + s.toLowerCase() + '-eur';
  if (ex === 'binance') return 'https://www.binance.com/es/trade/' + s + '_USDT';
  if (ex === 'santander') return 'https://www.bancosantander.es/particulares';
  if (ex === 'revolut') return 'https://app.revolut.com';
  return 'https://es.tradingview.com/chart/?symbol=' + encodeURIComponent(tvSymbol(s));
}
function exchangeTradeLink(ex, sym, type = '', uaOverride = '') {
  const webUrl = exchangeTradeURL(ex, sym, type);
  const ua = uaOverride || (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  const isAndroid = /Android/i.test(ua);
  // En Android (incl. PWA WebAPK) intent:// con scheme=okx abre directamente la app nativa OKX (Google Play o APK)
  // y si no está instalada Chrome redirige automáticamente al fallback web operativo en España.
  if (isAndroid && (ex === 'okx' || ex === 'okx_eth')) {
    const intentUrl = 'intent://main#Intent;scheme=okx;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=' + encodeURIComponent(webUrl) + ';end';
    return { href: intentUrl, webUrl, isAppIntent: true, attrs: 'href="' + esc(intentUrl) + '" rel="noopener noreferrer"' };
  }
  return { href: webUrl, webUrl, isAppIntent: false, attrs: 'href="' + esc(webUrl) + '" target="_blank" rel="noopener noreferrer"' };
}
