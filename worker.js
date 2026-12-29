// Finanzas · Worker de Cloudflare w6 (plan gratuito). Sustituye el código anterior por este archivo entero.
// 1) Saldos e historiales mediante APIs OFICIALES y claves de SOLO LECTURA;
// 2) Precios, velas OHLCV, radar, noticias y balances on-chain gratuitos;
// 3) Open Banking PSD2 gratuito (Enable Banking) para Banco Santander y bancos europeos;
// 4) Copia cifrada entre dispositivos en KV CAUDAL; 5) Copiloto IA (Gemini/OpenAI/Anthropic).
// Obligatorio: TOKEN (>= 20 caracteres) y KV enlazado como CAUDAL. Recomendado: ALLOWED_ORIGIN.
// Exchanges opcionales: BINANCE_*, KRAKEN_*, KRAKEN_FUTURES_*, KUCOIN_*, KUCOIN_FUTURES_*, OKX_*, BYBIT_*.
// Open Banking opcional: ENABLE_BANKING_APP_ID + ENABLE_BANKING_PRIVATE_KEY (PEM PKCS#8).
const W_VERSION = 'w6';
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const b64 = b => {
  const u = new Uint8Array(b); let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
};
const b64u = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const add = (m, a, v) => { v = +v || 0; if (a && v) m[a] = (m[a] || 0) + v; };

async function hmac(hash, key, msg) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, typeof msg === 'string' ? enc.encode(msg) : msg);
}

// Petición ya lanzada que se recoge más tarde: si falla, el error salta al recogerla, no antes.
const later = p => { p.catch(() => { }); return p; };

async function getJSON(url, init = {}) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), init.timeout || 18000);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal, headers: { 'User-Agent': 'Finanzas/12 read-only', Accept: 'application/json', ...(init.headers || {}) } });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { }
    if (!r.ok) {
      const msg = (j && (j.msg || j.message || j.retMsg || j.error_description || (typeof j.error === 'string' && j.error) || (j.error && j.error.message) || (Array.isArray(j.error) && j.error.join(', '))))
        || (r.status === 526
          ? (/kraken\.com|cryptofacilities\.com/i.test(String(url)) ? 'Cloudflare Workers rechaza el TLS de Kraken (HTTP 526 · requiere relé KRAKEN_BASE)' : 'Error SSL/Cloudflare en origen (HTTP 526)')
          : ('HTTP ' + r.status));
      const err = new Error(msg);
      err.status = r.status;
      err.cfRay = r.headers.get('cf-ray') || '';
      throw err;
    }
    return j;
  } finally { clearTimeout(tm); }
}

// ---------- Binance: spot, fondos, Simple Earn y futuros USDⓈ-M ----------
async function binanceSigned(env, base, path, method = 'GET', extra = '') {
  const q = (extra ? extra + '&' : '') + 'recvWindow=10000&timestamp=' + Date.now();
  const sig = hex(await hmac('SHA-256', env.BINANCE_SECRET, q));
  return getJSON(base + path + '?' + q + '&signature=' + sig, { method, headers: { 'X-MBX-APIKEY': env.BINANCE_KEY } });
}
async function binance(env) {
  const assets = {}, positions = [], warnings = [];
  const spot = await binanceSigned(env, 'https://api.binance.com', '/api/v3/account', 'GET', 'omitZeroBalances=true');
  for (const b of spot.balances || []) add(assets, b.asset, (+b.free) + (+b.locked));
  const opt = async (name, fn) => { try { await fn(); } catch (e) { warnings.push(name + ': ' + e.message); } };
  // Las peticiones salen a la vez y se suman siempre en el mismo orden.
  const pFund = later(binanceSigned(env, 'https://api.binance.com', '/sapi/v1/asset/get-funding-asset', 'POST'));
  const pFlex = later(binanceSigned(env, 'https://api.binance.com', '/sapi/v1/simple-earn/flexible/position', 'GET', 'size=100'));
  const pLock = later(binanceSigned(env, 'https://api.binance.com', '/sapi/v1/simple-earn/locked/position', 'GET', 'size=100'));
  const pAcc = later(binanceSigned(env, 'https://fapi.binance.com', '/fapi/v2/account'));
  const pRisk = later(pAcc.then(() => binanceSigned(env, 'https://fapi.binance.com', '/fapi/v2/positionRisk')));
  await opt('fondos', async () => { const r = await pFund; for (const x of r || []) add(assets, x.asset, (+x.free) + (+x.locked) + (+x.freeze) + (+x.withdrawing)); });
  await opt('Earn flexible', async () => { const r = await pFlex; for (const x of r.rows || []) add(assets, x.asset, x.totalAmount); });
  await opt('Earn bloqueado', async () => { const r = await pLock; for (const x of r.rows || []) add(assets, x.asset, x.amount); });
  await opt('futuros', async () => {
    const acc = await pAcc;
    for (const x of acc.assets || []) add(assets, x.asset, x.marginBalance);
    const risk = await pRisk;
    for (const p of risk || []) if (+p.positionAmt) {
      const amt = +p.positionAmt, lev = +p.leverage || 1, mark = +p.markPrice || +p.entryPrice;
      const margin = +p.isolatedMargin || (Math.abs(amt) * mark / lev);
      positions.push({ symbol: p.symbol, amt, side: amt < 0 ? 'short' : 'long', entry: +p.entryPrice, mark, pnl: +p.unRealizedProfit, lev, liq: +p.liquidationPrice || null, margin, quote: 'USD', exchange: 'binance', type: 'perpetuo' });
    }
  });
  for (const k of Object.keys(assets)) if (/^LD[A-Z0-9]{2,}$/.test(k)) { add(assets, k.slice(2), assets[k]); delete assets[k]; }
  return { assets, positions, warnings };
}

// ---------- Kraken Spot + Margen ----------
let krakenLastNonce = 0, krakenFuturesLastNonce = 0;
const RETRYABLE_UPSTREAM = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526]);
const sleepMs = ms => new Promise(res => setTimeout(res, ms));
async function withUpstreamRetry(fn) {
  const delays = [350, 850];
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const retryable = (e && e.name === 'AbortError') || RETRYABLE_UPSTREAM.has(e && e.status);
      if (!retryable || i >= delays.length) throw e;
      await sleepMs(delays[i]);
    }
  }
}
function krakenProxyHeaders(env, base) {
  const tok = String(env.KRAKEN_PROXY_TOKEN || '').trim();
  if (!tok) return {};
  try {
    if (/(?:^|\.)(?:kraken\.com|cryptofacilities\.com)$/i.test(new URL(base).hostname)) return {};
  } catch (e) { return {}; }
  return { 'X-Proxy-Token': tok };
}
async function krakenPrivate(env, path, params = {}) {
  const base = String(env.KRAKEN_BASE || 'https://api.kraken.com').replace(/\/$/, '');
  const key = String(env.KRAKEN_KEY || '').trim(), sec = String(env.KRAKEN_SECRET || '').trim();
  const pxh = krakenProxyHeaders(env, base);
  return withUpstreamRetry(async () => {
    const nonce = String(krakenLastNonce = Math.max(Date.now() * 1000, krakenLastNonce + 1));
    const body = new URLSearchParams({ nonce, ...params }).toString();
    const sha = await crypto.subtle.digest('SHA-256', enc.encode(nonce + body));
    const msg = new Uint8Array([...enc.encode(path), ...new Uint8Array(sha)]);
    const sig = b64(await hmac('SHA-512', unb64(sec), msg));
    const r = await getJSON(base + path, { method: 'POST', body, headers: { 'API-Key': key, 'API-Sign': sig, 'Content-Type': 'application/x-www-form-urlencoded', ...pxh } });
    if (r.error && r.error.length) throw new Error(r.error.join(', '));
    return r.result || {};
  });
}
async function kraken(env) {
  const res = await krakenPrivate(env, '/0/private/Balance');
  const assets = {}, positions = [], openOrders = [], warnings = [];
  for (const [k, v] of Object.entries(res)) add(assets, k, v);
  let margin = null;
  try {
    const op = await krakenPrivate(env, '/0/private/OpenPositions', { docalcs: 'true' });
    for (const [id, p] of Object.entries(op || {})) {
      const vol = (+p.vol || 0) - (+p.vol_closed || 0);
      if (vol <= 0) continue;
      const cost = +p.cost || 0, value = +p.value || cost, entry = cost / vol, mark = value / vol;
      const side = p.type === 'sell' ? 'short' : 'long';
      const mgn = +p.margin || 0;
      positions.push({ id, symbol: p.pair, amt: side === 'short' ? -vol : vol, side, entry, mark, pnl: +p.net || 0, lev: mgn ? Math.round((cost / mgn) * 10) / 10 : null, liq: null, margin: mgn, fees: +p.fee || 0, quote: /EUR$/i.test(String(p.pair || '')) ? 'EUR' : 'USD', exchange: 'kraken', type: 'margen' });
    }
  } catch (e) { warnings.push('margen: ' + e.message); }
  try {
    const oo = await krakenPrivate(env, '/0/private/OpenOrders');
    for (const [id, o] of Object.entries(oo?.open || {})) {
      const d = o.descr || {}, px = +d.price || 0, vol = +o.vol || 0, rem = Math.max(0, vol - (+o.vol_exec || 0));
      if (!px || !rem) continue;
      openOrders.push({ id, symbol: d.pair || '', instType: d.leverage && d.leverage !== 'none' ? 'MARGIN' : 'SPOT', side: d.type || 'buy', ordType: d.ordertype || 'limit', price: px, sizeBase: rem, amountUsd: rem * px, lever: d.leverage && d.leverage !== 'none' ? parseFloat(String(d.leverage).split(':')[0]) || null : null, tdMode: d.leverage && d.leverage !== 'none' ? 'margin' : 'cash', ts: Math.round((+o.opentm || 0) * 1000) || Date.now(), exchange: 'kraken' });
    }
  } catch (e) { }
  try {
    const tb = await krakenPrivate(env, '/0/private/TradeBalance', { asset: 'ZUSD' });
    if (tb && (+tb.e > 0 || +tb.eb > 0 || +tb.m > 0)) {
      margin = {
        totalEq: +tb.e || +tb.eb || 0,
        adjEq: +tb.e || 0,
        mmr: +tb.m || 0,
        mgnRatio: tb.ml != null && +tb.ml > 0 ? (+tb.ml / 100) : null,
        freeMargin: +tb.mf || 0,
        unrealizedPnl: +tb.n || 0,
        source: 'kraken'
      };
    }
  } catch (e) { }
  return { assets, positions, openOrders, warnings, ...(margin ? { margin } : {}) };
}

// ---------- Kraken Futures (claves propias de futures.kraken.com) ----------
async function krakenFuturesReq(env, path, params = '') {
  const base = String(env.KRAKEN_FUTURES_BASE || 'https://futures.kraken.com').replace(/\/$/, '');
  const key = String(env.KRAKEN_FUTURES_KEY || '').trim(), sec = String(env.KRAKEN_FUTURES_SECRET || '').trim();
  const signPath = path.replace(/^\/derivatives(?=\/)/, '');
  const pxh = krakenProxyHeaders(env, base);
  return withUpstreamRetry(async () => {
    const nonce = String(krakenFuturesLastNonce = Math.max(Date.now(), krakenFuturesLastNonce + 1));
    const msg = params + nonce + signPath;
    const sha = await crypto.subtle.digest('SHA-256', enc.encode(msg));
    const authent = b64(await hmac('SHA-512', unb64(sec), sha));
    const url = base + path + (params ? '?' + params : '');
    const r = await getJSON(url, { headers: { APIKey: key, Authent: authent, Nonce: nonce, ...pxh } });
    if (r.result && r.result !== 'success') throw new Error(r.error || 'Error en Kraken Futures');
    return r;
  });
}
async function krakenFutures(env) {
  const assets = {}, positions = [], warnings = [];
  const acc = await krakenFuturesReq(env, '/derivatives/api/v3/accounts');
  const accounts = acc.accounts || {};
  if (accounts.flex && accounts.flex.currencies) {
    for (const [k, v] of Object.entries(accounts.flex.currencies)) add(assets, k.toUpperCase(), v.quantity || v.value);
  }
  for (const [name, a] of Object.entries(accounts)) {
    if (name !== 'flex' && a && a.balances) {
      for (const [k, v] of Object.entries(a.balances)) add(assets, k.toUpperCase(), v);
    }
  }
  try {
    const op = await krakenFuturesReq(env, '/derivatives/api/v3/openpositions');
    for (const p of op.openPositions || []) {
      const sz = +p.size || 0; if (!sz) continue;
      const side = p.side === 'short' ? 'short' : 'long';
      const entry = +p.price || 0, mark = +p.markPrice || entry;
      const pnl = p.pnl != null ? +p.pnl : (mark - entry) * sz * (side === 'short' ? -1 : 1);
      positions.push({ symbol: p.symbol, amt: side === 'short' ? -sz : sz, side, entry, mark, pnl, lev: +p.leverage || null, liq: +p.liquidationThreshold || null, margin: +p.initialMargin || null, funding: +p.unrealizedFunding || 0, quote: 'USD', exchange: 'kraken_futures', type: 'futuro' });
    }
  } catch (e) { warnings.push('posiciones: ' + e.message); }
  let margin = null;
  if (accounts.flex) {
    const fx = accounts.flex;
    const eq = +fx.marginEquity || +fx.portfolioValue || 0;
    const mmr = +fx.maintenanceMargin || 0;
    margin = {
      totalEq: eq,
      mmr,
      imr: +fx.initialMargin || 0,
      availMargin: +fx.availableMargin || 0,
      mgnRatio: mmr > 0 && eq > 0 ? eq / mmr : null,
      source: 'kraken_futures'
    };
  }
  return { assets, positions, warnings, ...(margin ? { margin } : {}) };
}

// ---------- KuCoin Spot + Earn + Futuros ----------
async function kucoinReq(key, secret, passphrase, base, path, method = 'GET', body = '') {
  const k = String(key || '').trim(), sec = String(secret || '').trim(), passRaw = String(passphrase || '').trim();
  const ts = String(Date.now());
  const sign = b64(await hmac('SHA-256', sec, ts + method + path + body));
  const pass = b64(await hmac('SHA-256', sec, passRaw));
  const r = await getJSON(base + path, {
    method,
    body: body || undefined,
    headers: { 'KC-API-KEY': k, 'KC-API-SIGN': sign, 'KC-API-TIMESTAMP': ts, 'KC-API-PASSPHRASE': pass, 'KC-API-KEY-VERSION': '2', 'Content-Type': 'application/json' }
  });
  if (r.code && r.code !== '200000') {
    const err = new Error(r.msg || r.code);
    err.kcCode = String(r.code);
    throw err;
  }
  return r;
}
function isKucoinAuthErr(e) {
  return (e && e.status === 401) || /400003|400004|Invalid KC-API-KEY/i.test(String(e && (e.kcCode || e.message) || ''));
}
async function kucoin(env) {
  const assets = {}, positions = [], warnings = [];
  let kcBase = String(env.KUCOIN_BASE || 'https://api.kucoin.com').replace(/\/$/, '');
  let spot;
  try {
    spot = await kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/accounts');
  } catch (e) {
    if (!env.KUCOIN_BASE && isKucoinAuthErr(e)) {
      kcBase = 'https://api.kucoin.eu';
      spot = await kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/accounts');
    } else throw e;
  }
  for (const a of spot.data || []) add(assets, a.currency, a.balance);

  const fk = env.KUCOIN_FUTURES_KEY || env.KUCOIN_KEY;
  const fs = env.KUCOIN_FUTURES_SECRET || env.KUCOIN_SECRET;
  const fp = env.KUCOIN_FUTURES_PASSPHRASE || env.KUCOIN_PASSPHRASE;
  let futBase = String(env.KUCOIN_FUTURES_BASE || 'https://api-futures.kucoin.com').replace(/\/$/, '');
  const opt = async (name, fn) => { try { await fn(); } catch (e) { warnings.push(name + ': ' + e.message); } };
  const kcFutReq = async path => {
    try {
      return await kucoinReq(fk, fs, fp, futBase, path);
    } catch (e) {
      if (!env.KUCOIN_FUTURES_BASE && isKucoinAuthErr(e) && futBase !== 'https://api-futures.kucoin.eu') {
        futBase = 'https://api-futures.kucoin.eu';
        return await kucoinReq(fk, fs, fp, futBase, path);
      }
      throw e;
    }
  };

  // La primera petición de futuros decide la región (com o eu); las demás salen juntas detrás de ella.
  const futCcy = ['USDT', 'BTC', 'USDC'], overview = ccy => later(kcFutReq('/api/v1/account-overview?currency=' + ccy));
  const pEarn = later(kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/earn/hold-assets'));
  const pFirst = overview(futCcy[0]), ready = pFirst.catch(() => { });
  const pOver = [pFirst, ...futCcy.slice(1).map(ccy => later(ready.then(() => overview(ccy))))];
  const pPos = later(ready.then(() => kcFutReq('/api/v1/positions')));
  await opt('earn', async () => {
    const er = await pEarn;
    for (const item of (er.data && er.data.items) || []) add(assets, item.currency, item.holdAmount);
  });
  await opt('futuros saldo', async () => {
    for (const [i, ccy] of futCcy.entries()) {
      try {
        const ov = await pOver[i];
        if (ov.data && +ov.data.accountEquity) add(assets, ccy, ov.data.accountEquity);
      } catch (e) { }
    }
  });
  await opt('futuros posiciones', async () => {
    const pos = await pPos;
    for (const p of pos.data || []) {
      const qty = +p.currentQty || 0; if (!qty) continue;
      const side = qty < 0 ? 'short' : 'long';
      const amt = p.posCost && p.avgEntryPrice ? Math.abs(+p.posCost / +p.avgEntryPrice) * (qty < 0 ? -1 : 1) : qty;
      positions.push({ symbol: p.symbol, amt, contracts: qty, side, entry: +p.avgEntryPrice || 0, mark: +p.markPrice || +p.avgEntryPrice || 0, pnl: +p.unrealisedPnl || 0, lev: +p.realLeverage || null, liq: +p.liquidationPrice || null, margin: +p.posMargin || +p.maintMargin || null, funding: +p.unrealisedCost || 0, quote: p.settleCurrency || 'USDT', exchange: 'kucoin', type: 'perpetuo' });
    }
  });
  return { assets, positions, warnings };
}

// ---------- OKX V5 ----------
function parseOkxBorrowApr(rawRate) {
  const n = +rawRate;
  if (!Number.isFinite(n) || n <= 0) return null;
  // OKX devuelve tasa horaria (~0.000005) o diaria (~0.00011) según endpoint; normalizamos a % TAE
  if (n < 0.0005) return +(n * 24 * 365 * 100).toFixed(2);
  if (n < 0.05) return +(n * 365 * 100).toFixed(2);
  return +n.toFixed(2);
}
async function okxPublicRates(env) {
  const roots = [String(env?.OKX_BASE || 'https://www.okx.com').replace(/\/$/, '')];
  if (!env?.OKX_BASE) roots.push('https://eea.okx.com');
  for (const root of roots) {
    try {
      const r = await getJSON(root + '/api/v5/public/interest-rate-loan-quota');
      const data = r && r.data && r.data[0];
      const basic = (data && data.basic) || [];
      const pick = ccy => basic.find(x => String(x.ccy || '').toUpperCase() === ccy);
      const usdc = pick('USDC'), btc = pick('BTC'), eth = pick('ETH');
      const usdcApr = usdc ? parseOkxBorrowApr(usdc.rate) : null;
      if (usdcApr != null) {
        return {
          ok: true,
          usdcApr,
          btcApr: btc ? parseOkxBorrowApr(btc.rate) : null,
          ethApr: eth ? parseOkxBorrowApr(eth.rate) : null,
          ts: Date.now(),
          source: 'OKX'
        };
      }
    } catch (e) { }
  }
  return { ok: false, usdcApr: null, ts: Date.now(), source: 'OKX' };
}
async function okxReq(env, path, base = '', creds = null) {
  const root = (base || env.OKX_BASE || 'https://www.okx.com').replace(/\/$/, '');
  const c = creds || { key: env.OKX_KEY, sec: env.OKX_SECRET, pass: env.OKX_PASSPHRASE };
  const key = String(c.key || '').trim(), sec = String(c.sec || '').trim(), pass = String(c.pass || '').trim();
  const ts = new Date().toISOString(), pre = ts + 'GET' + path;
  const sign = b64(await hmac('SHA-256', sec, pre));
  const r = await getJSON(root + path, { headers: { 'OK-ACCESS-KEY': key, 'OK-ACCESS-SIGN': sign, 'OK-ACCESS-TIMESTAMP': ts, 'OK-ACCESS-PASSPHRASE': pass } });
  if (r.code && r.code !== '0') {
    const err = new Error(r.msg || r.code);
    err.okxCode = String(r.code);
    throw err;
  }
  return r;
}
function isOkxRegionErr(e) {
  return (e && e.status === 401) || /50119|50111|50101|API key doesn't exist|Invalid OK-ACCESS-KEY/i.test(String(e && (e.okxCode || e.message) || ''));
}
async function okxAccount(env, creds = null, exId = 'okx') {
  let okxBase = String(env.OKX_BASE || 'https://www.okx.com').replace(/\/$/, '');
  let r;
  try {
    r = await okxReq(env, '/api/v5/account/balance', okxBase, creds);
  } catch (e) {
    if (!env.OKX_BASE && isOkxRegionErr(e)) {
      okxBase = 'https://eea.okx.com';
      r = await okxReq(env, '/api/v5/account/balance', okxBase, creds);
    } else throw e;
  }
  const assets = {}, positions = [], openOrders = [], warnings = [];
  const acc = (r.data && r.data[0]) || {};
  const margin = {
    totalEq: +acc.totalEq || 0,
    adjEq: +acc.adjEq || 0,
    mmr: +acc.mmr || 0,
    imr: +acc.imr || 0,
    mgnRatio: acc.mgnRatio !== '' && acc.mgnRatio != null ? +acc.mgnRatio : null,
    isoEq: +acc.isoEq || 0,
    uTime: +acc.uTime || Date.now(),
    borrowRateUsdc: null,
    accruedInterestUsdc: 0,
    liabs: {},
    details: []
  };
  for (const d of acc.details || []) {
    add(assets, d.ccy, d.eq || d.cashBal || d.availBal);
    const liab = Math.abs(+d.liab || 0), crossLiab = Math.abs(+d.crossLiab || 0), isoLiab = Math.abs(+d.isoLiab || 0), interest = Math.abs(+d.interest || 0);
    margin.details.push({
      ccy: d.ccy,
      eq: +d.eq || 0,
      cashBal: +d.cashBal || 0,
      availBal: +d.availBal || 0,
      eqUsd: +d.eqUsd || 0,
      disEq: +d.disEq || 0,
      liab,
      crossLiab,
      isoLiab,
      interest,
      notionalLever: +d.notionalLever || 0,
      upl: +d.upl || 0
    });
    if (liab > 0 || crossLiab > 0 || isoLiab > 0 || interest > 0) {
      margin.liabs[d.ccy] = { liab, crossLiab, isoLiab, interest };
    }
  }
  // Con la región ya decidida, el resto sale a la vez y se procesa en el mismo orden de siempre.
  const ask = path => later(okxReq(env, path, okxBase, creds));
  const pFund = ask('/api/v5/asset/balances'), pPos = ask('/api/v5/account/positions');
  const pRate = ask('/api/v5/account/interest-rate?ccy=USDC'), pAccrued = ask('/api/v5/account/interest-accrued?limit=50');
  const pOrders = Promise.allSettled([ask('/api/v5/trade/orders-pending?instType=MARGIN'), ask('/api/v5/trade/orders-pending?instType=SPOT')]);
  try {
    const fr = await pFund;
    for (const d of fr.data || []) add(assets, d.ccy, d.bal != null ? d.bal : ((+d.availBal || 0) + (+d.frozenBal || 0)));
  } catch (e) { warnings.push('fondos: ' + e.message); }
  try {
    const pr = await pPos;
    for (const p of pr.data || []) {
      const sz = +p.pos || 0; if (!sz) continue;
      const side = p.posSide === 'short' || sz < 0 ? 'short' : 'long';
      const type = p.instType === 'MARGIN' ? 'margen' : 'perpetuo';
      positions.push({ symbol: p.instId, amt: side === 'short' ? -Math.abs(sz) : Math.abs(sz), side, entry: +p.avgPx || 0, mark: +p.markPx || 0, pnl: +p.upl || 0, lev: +p.lever || null, liq: +p.liqPx || null, margin: +p.margin || +p.imr || null, quote: p.ccy || 'USDT', exchange: exId, type, mgnMode: p.mgnMode || '', instType: p.instType || '' });
    }
  } catch (e) { warnings.push('posiciones: ' + e.message); }
  try {
    const ir = await pRate;
    const row = ir && ir.data && ir.data[0];
    if (row && row.interestRate != null) margin.borrowRateUsdc = parseOkxBorrowApr(row.interestRate);
  } catch (e) { }
  if (margin.borrowRateUsdc == null) {
    const pub = await okxPublicRates(env);
    if (pub && pub.usdcApr != null) margin.borrowRateUsdc = pub.usdcApr;
  }
  try {
    const ia = await pAccrued;
    let totInt = 0;
    for (const x of ia.data || []) {
      if (String(x.ccy || '').toUpperCase() === 'USDC') totInt += Math.abs(+x.interest || 0);
    }
    if (totInt > 0) margin.accruedInterestUsdc = +totInt.toFixed(4);
  } catch (e) { }
  try {
    const [mgnOrds, spotOrds] = await pOrders;
    const seenOrd = new Set();
    for (const res of [mgnOrds, spotOrds]) {
      if (res.status !== 'fulfilled') continue;
      for (const o of res.value?.data || []) {
        const id = String(o.ordId || '');
        if (!id || seenOrd.has(id)) continue;
        seenOrd.add(id);
        const px = +o.px || 0;
        if (!(px > 0)) continue;
        const szRaw = +o.sz || 0, filled = +o.accFillSz || 0;
        const isQuote = o.tgtCcy === 'quote_ccy';
        const remQuote = isQuote ? Math.max(0, szRaw - filled * px) : Math.max(0, (szRaw - filled) * px);
        const remBase = isQuote ? (px > 0 ? remQuote / px : 0) : Math.max(0, szRaw - filled);
        if (remQuote <= 0 && remBase <= 0) continue;
        openOrders.push({
          id,
          symbol: o.instId || '',
          instType: o.instType || 'MARGIN',
          side: o.side || 'buy',
          ordType: o.ordType || 'limit',
          price: px,
          sizeBase: remBase,
          amountUsd: remQuote,
          lever: +o.lever || null,
          tdMode: o.tdMode || '',
          ts: +o.cTime || Date.now(),
          exchange: exId
        });
      }
    }
  } catch (e) { }
  return { assets, positions, openOrders, warnings, margin };
}
async function okx(env) {
  return okxAccount(env, { key: env.OKX_KEY, sec: env.OKX_SECRET, pass: env.OKX_PASSPHRASE }, 'okx');
}

// ---------- Bybit V5 ----------
async function bybitReq(env, path, query) {
  const ts = String(Date.now()), recv = '10000';
  const sign = hex(await hmac('SHA-256', env.BYBIT_SECRET, ts + env.BYBIT_KEY + recv + query));
  const base = String(env.BYBIT_BASE || 'https://api.bybit.com').replace(/\/$/, '');
  const r = await getJSON(base + path + '?' + query, { headers: { 'X-BAPI-API-KEY': env.BYBIT_KEY, 'X-BAPI-SIGN': sign, 'X-BAPI-SIGN-TYPE': '2', 'X-BAPI-TIMESTAMP': ts, 'X-BAPI-RECV-WINDOW': recv } });
  if (r.retCode) throw new Error(r.retMsg || String(r.retCode));
  return r;
}
async function bybit(env) {
  const r = await bybitReq(env, '/v5/account/wallet-balance', 'accountType=UNIFIED');
  const assets = {}, positions = [], warnings = [];
  for (const c of (r.result && r.result.list && r.result.list[0] && r.result.list[0].coin) || []) add(assets, c.coin, c.walletBalance || c.equity);
  try {
    const pr = await bybitReq(env, '/v5/position/list', 'category=linear&settleCoin=USDT');
    for (const p of (pr.result && pr.result.list) || []) {
      const sz = +p.size || 0; if (!sz) continue;
      const side = p.side === 'Sell' ? 'short' : 'long';
      positions.push({ symbol: p.symbol, amt: side === 'short' ? -sz : sz, side, entry: +p.avgPrice || 0, mark: +p.markPrice || 0, pnl: +p.unrealisedPnl || 0, lev: +p.leverage || null, liq: +p.liqPrice || null, margin: +p.positionIM || null, quote: 'USDT', exchange: 'bybit', type: 'perpetuo' });
    }
  } catch (e) { warnings.push('posiciones: ' + e.message); }
  return { assets, positions, warnings };
}

const EXCHANGES = {
  binance: { fn: binance, keys: ['BINANCE_KEY', 'BINANCE_SECRET'] },
  kraken: { fn: kraken, keys: ['KRAKEN_KEY', 'KRAKEN_SECRET'] },
  kraken_futures: { fn: krakenFutures, keys: ['KRAKEN_FUTURES_KEY', 'KRAKEN_FUTURES_SECRET'] },
  kucoin: { fn: kucoin, keys: ['KUCOIN_KEY', 'KUCOIN_SECRET', 'KUCOIN_PASSPHRASE'] },
  okx: { fn: okx, keys: ['OKX_KEY', 'OKX_SECRET', 'OKX_PASSPHRASE'] },
  okx_eth: { fn: env => okxAccount(env, { key: env.OKX_ETH_KEY, sec: env.OKX_ETH_SECRET, pass: env.OKX_ETH_PASSPHRASE }, 'okx_eth'), keys: ['OKX_ETH_KEY', 'OKX_ETH_SECRET', 'OKX_ETH_PASSPHRASE'] },
  bybit: { fn: bybit, keys: ['BYBIT_KEY', 'BYBIT_SECRET'] }
};

// ---------- Historial automático (Kraken y KuCoin) ----------
function fmtISO(ms) { return new Date(ms).toISOString().slice(0, 19).replace('T', ' '); }
async function exchangeHistory(env, ex) {
  const rows = [], warnings = [];
  if (ex === 'kraken') {
    if (!EXCHANGES.kraken.keys.every(k => env[k])) throw new Error('Faltan claves de Kraken.');
    const r = await krakenPrivate(env, '/0/private/Ledgers', { without_count: 'true' });
    for (const [id, l] of Object.entries(r.ledger || {})) {
      const amt = +l.amount || 0, fee = +l.fee || 0, t = fmtISO((+l.time || 0) * 1000);
      const kindMap = { trade: 'trade', spend: 'trade', receive: 'trade', deposit: 'deposit', withdrawal: 'withdraw', staking: 'reward', dividend: 'reward', earn: 'reward', transfer: 'move', margin: 'deriv', settled: 'deriv', rollover: 'deriv' };
      const kind = kindMap[l.type] || 'other';
      if (amt) rows.push({ t, asset: l.asset, change: amt, kind, ref: 'kr|' + (l.refid || id), note: l.type + (l.subtype ? ' · ' + l.subtype : '') });
      if (fee) rows.push({ t, asset: l.asset, change: -Math.abs(fee), kind: 'fee', ref: 'kr|' + (l.refid || id), note: 'Comisión' });
    }
  } else if (ex === 'kucoin') {
    if (!EXCHANGES.kucoin.keys.every(k => env[k])) throw new Error('Faltan claves de KuCoin.');
    let kcBase = String(env.KUCOIN_BASE || 'https://api.kucoin.com').replace(/\/$/, '');
    try {
      let lg;
      try {
        lg = await kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/accounts/ledgers?pageSize=50');
      } catch (e) {
        if (!env.KUCOIN_BASE && isKucoinAuthErr(e)) {
          kcBase = 'https://api.kucoin.eu';
          lg = await kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/accounts/ledgers?pageSize=50');
        } else throw e;
      }
      for (const l of (lg.data && lg.data.items) || []) {
        const ch = (l.direction === 'out' ? -1 : 1) * Math.abs(+l.amount || 0);
        const bt = String(l.bizType || '');
        const kind = /DEPOSIT/i.test(bt) ? 'deposit' : /WITHDRAW/i.test(bt) ? 'withdraw' : /TRANSFER/i.test(bt) ? 'move' : /STAKING|REWARD|EARN|BONUS|INTEREST/i.test(bt) ? 'reward' : /TRADE|EXCHANGE|CONVERT/i.test(bt) ? 'trade' : 'other';
        if (ch) rows.push({ t: fmtISO(+l.createdAt), asset: l.currency, change: ch, kind, ref: 'kc|' + (l.id || l.createdAt), note: bt });
        if (+l.fee) rows.push({ t: fmtISO(+l.createdAt), asset: l.currency, change: -Math.abs(+l.fee), kind: 'fee', ref: 'kc|' + (l.id || l.createdAt), note: 'Comisión' });
      }
    } catch (e) { warnings.push('ledgers spot: ' + e.message); }
    try {
      const fills = await kucoinReq(env.KUCOIN_KEY, env.KUCOIN_SECRET, env.KUCOIN_PASSPHRASE, kcBase, '/api/v1/fills?pageSize=50');
      for (const f of (fills.data && fills.data.items) || []) {
        const [base, quote] = String(f.symbol || '').split('-');
        if (!base || !quote) continue;
        const t = fmtISO(+f.createdAt), sz = +f.size || 0, funds = +f.funds || (+f.price * sz), dir = f.side === 'buy' ? 1 : -1;
        const ref = 'kcf|' + (f.orderId || f.tradeId);
        rows.push({ t, asset: base, change: dir * sz, kind: 'trade', ref, note: f.side + ' ' + f.symbol });
        rows.push({ t, asset: quote, change: -dir * funds, kind: 'trade', ref, note: f.side + ' ' + f.symbol });
        if (+f.fee && f.feeCurrency) rows.push({ t, asset: f.feeCurrency, change: -Math.abs(+f.fee), kind: 'fee', ref, note: 'Comisión' });
      }
    } catch (e) { warnings.push('fills spot: ' + e.message); }
  } else if (ex === 'okx' || ex === 'okx_eth') {
    const cfg = EXCHANGES[ex];
    if (!cfg || !cfg.keys.every(k => env[k])) throw new Error('Faltan claves de ' + ex.toUpperCase() + '.');
    const creds = ex === 'okx_eth'
      ? { key: env.OKX_ETH_KEY, sec: env.OKX_ETH_SECRET, pass: env.OKX_ETH_PASSPHRASE }
      : { key: env.OKX_KEY, sec: env.OKX_SECRET, pass: env.OKX_PASSPHRASE };
    let okxBase = String(env.OKX_BASE || 'https://www.okx.com').replace(/\/$/, '');
    const reqOkx = async path => {
      try { return await okxReq(env, path, okxBase, creds); }
      catch (e) {
        if (!env.OKX_BASE && isOkxRegionErr(e)) { okxBase = 'https://eea.okx.com'; return await okxReq(env, path, okxBase, creds); }
        throw e;
      }
    };
    const pSpot = reqOkx('/api/v5/trade/fills-history?instType=SPOT&limit=100');
    const ready = env.OKX_BASE ? Promise.resolve() : pSpot.catch(() => { });
    const [spotRes, mgnRes, billsRes] = await Promise.allSettled([
      pSpot,
      ready.then(() => reqOkx('/api/v5/trade/fills-history?instType=MARGIN&limit=100')),
      ready.then(() => reqOkx('/api/v5/account/bills?limit=100'))
    ]);
    for (const [instType, res] of [['SPOT', spotRes], ['MARGIN', mgnRes]]) {
      if (res.status !== 'fulfilled') { warnings.push('fills ' + instType + ': ' + (res.reason?.message || res.reason)); continue; }
      for (const f of res.value.data || []) {
        const [base, quote] = String(f.instId || '').split('-');
        if (!base || !quote) continue;
        const t = fmtISO(+f.ts || Date.now()), sz = Math.abs(+f.fillSz || 0), px = +f.fillPx || 0;
        if (!sz || !px) continue;
        const dir = f.side === 'buy' ? 1 : -1;
        const ref = ex + '|' + (f.tradeId || f.billId || f.ordId);
        rows.push({ t, asset: base, change: dir * sz, kind: 'trade', ref, note: f.side + ' ' + f.instId + ' (' + instType + ')' });
        rows.push({ t, asset: quote, change: -dir * (sz * px), kind: 'trade', ref, note: f.side + ' ' + f.instId + ' (' + instType + ')' });
        const fee = Math.abs(+f.fee || 0);
        if (fee && f.feeCcy) rows.push({ t, asset: f.feeCcy, change: -fee, kind: 'fee', ref, note: 'Comisión OKX' });
      }
    }
    if (billsRes.status === 'fulfilled') {
      for (const b of billsRes.value.data || []) {
        const tp = String(b.type || ''), ch = +b.balChg || 0;
        if (!ch) continue;
        const t = fmtISO(+b.ts || Date.now()), ref = ex + '|b|' + (b.billId || b.ts);
        if (tp === '1') rows.push({ t, asset: b.ccy, change: Math.abs(ch), kind: 'deposit', ref, note: 'Depósito OKX' });
        else if (tp === '2') rows.push({ t, asset: b.ccy, change: -Math.abs(ch), kind: 'withdraw', ref, note: 'Retiro OKX' });
        else if (tp === '7') rows.push({ t, asset: b.ccy, change: ch, kind: 'margin_interest', ref, note: 'Interés préstamo margen OKX' });
        else if (tp === '8') rows.push({ t, asset: b.ccy, change: ch, kind: 'deriv', ref, note: 'Funding X-Perps OKX' });
        else if (tp === '22' || tp === '24') rows.push({ t, asset: b.ccy, change: ch, kind: 'move', ref, note: tp === '22' ? 'Préstamo margen' : 'Amortización margen' });
      }
    } else {
      warnings.push('bills: ' + (billsRes.reason?.message || billsRes.reason));
    }
  } else {
    throw new Error('Historial automático disponible para Kraken, KuCoin y OKX; usa CSV para el resto.');
  }
  return { exchange: ex, rows, warnings };
}

// ---------- Precios gratuitos, OHLCV, radar, búsqueda y noticias ----------
const CRYPTO_STABLES = new Set(['USDT', 'USDC', 'FDUSD', 'DAI', 'BUSD', 'TUSD', 'USDP', 'PYUSD', 'EURC', 'EURI']);
async function cryptoPriceFallback(sym) {
  const s = encodeURIComponent(sym);
  try { const t = await getJSON('https://api.kucoin.com/api/v1/market/stats?symbol=' + s + '-USDT'); if (t.data && +t.data.last) return { usd: +t.data.last, chg: +t.data.changeRate * 100 }; } catch (e) { }
  try { const t = await getJSON('https://api.kraken.com/0/public/Ticker?pair=' + s + 'USD'); const v = Object.values(t.result || {})[0]; if (v) return { usd: +v.c[0], chg: (+v.c[0] / +v.o - 1) * 100 }; } catch (e) { }
  return null;
}
async function cryptoPrice(sym, skipBinance = false) {
  const up = String(sym || '').toUpperCase();
  if (CRYPTO_STABLES.has(up)) return { usd: 1, chg: 0 };
  if (!/^[A-Z0-9]{2,15}$/.test(up)) return null;
  if (!skipBinance) {
    try { const t = await getJSON('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=' + encodeURIComponent(up + 'USDT')); if (t && t.lastPrice != null) return { usd: +t.lastPrice, chg: +t.priceChangePercent }; } catch (e) { }
  }
  return cryptoPriceFallback(up);
}
async function cryptoPrices(names) {
  const out = {}, need = [];
  for (const raw of names) {
    const up = String(raw || '').toUpperCase();
    if (!up) continue;
    if (CRYPTO_STABLES.has(up)) { out[raw] = { usd: 1, chg: 0 }; continue; }
    if (!/^[A-Z0-9]{2,15}$/.test(up)) { out[raw] = null; continue; }
    need.push([raw, up]);
  }
  if (!need.length) return out;
  if (need.length === 1) {
    const [[raw, up]] = need;
    out[raw] = await cryptoPrice(up);
    return out;
  }
  let batchOk = false;
  try {
    const pairs = [...new Set(need.map(([, up]) => up + 'USDT'))];
    const arr = await getJSON('https://data-api.binance.vision/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(pairs)));
    if (Array.isArray(arr)) {
      batchOk = true;
      const byPair = new Map();
      for (const t of arr) {
        if (t && t.symbol && t.lastPrice != null) byPair.set(t.symbol, { usd: +t.lastPrice, chg: +t.priceChangePercent });
      }
      for (const [raw, up] of need) {
        const hit = byPair.get(up + 'USDT');
        if (hit) out[raw] = hit;
      }
    }
  } catch (e) { }
  const missing = need.filter(([raw]) => !(raw in out));
  if (missing.length) {
    const vals = await Promise.all(missing.map(([, up]) => cryptoPrice(up, batchOk)));
    missing.forEach(([raw], i) => { out[raw] = vals[i]; });
  }
  return out;
}
async function yahoo(sym) {
  const j = await getJSON('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?range=5d&interval=1d');
  const m = j.chart.result[0].meta, prev = m.chartPreviousClose || m.previousClose;
  return { price: m.regularMarketPrice, cur: m.currency, chg: prev ? (m.regularMarketPrice / prev - 1) * 100 : null, name: m.longName || m.shortName || '' };
}
async function eurusd() {
  try { const t = await getJSON('https://data-api.binance.vision/api/v3/ticker/price?symbol=EURUSDT'); return +t.price; } catch (e) { }
  try { const y = await yahoo('EURUSD=X'); return y.price; } catch (e) { return null; }
}
async function prices(url) {
  const list = k => (url.searchParams.get(k) || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 40);
  const all = async (names, fn) => { const v = await Promise.all(names.map(fn)); return Object.fromEntries(names.map((s, i) => [s, v[i]])); };
  const [fx, crypto, yh] = await Promise.all([eurusd(), cryptoPrices(list('crypto')), all(list('yahoo'), s => yahoo(s).catch(() => null))]);
  return { eurusd: fx, crypto, yahoo: yh };
}
async function hist(url) {
  const sym = (url.searchParams.get('sym') || '').toUpperCase(), t = +url.searchParams.get('t'); if (!sym || !t) throw new Error('Faltan sym o t');
  const k = async s => { try { const r = await getJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + s + '&interval=1h&startTime=' + t + '&limit=1'); return r[0] ? +r[0][1] : null; } catch (e) { return null; } };
  let [eu, usd] = await Promise.all([k('EURUSDT'), ['USDT', 'USDC', 'FDUSD', 'DAI', 'BUSD', 'TUSD'].includes(sym) || sym === 'USD' ? 1 : k(sym + 'USDT')]);
  if (!usd) { try { const sec = Math.floor(t / 1000), r = await getJSON('https://api.kucoin.com/api/v1/market/candles?type=1hour&symbol=' + sym + '-USDT&startAt=' + sec + '&endAt=' + (sec + 3600)); const c = (r.data || []).at(-1); if (c) usd = +c[1]; } catch (e) { } }
  return { eur: usd && eu ? usd / eu : null };
}
async function series(url) {
  const sym = (url.searchParams.get('symbol') || '').toUpperCase(), y = url.searchParams.get('yahoo') || '';
  if (!sym) throw new Error('Falta el símbolo');
  if (!y && /^[A-Z0-9]{2,12}$/.test(sym) && !['EUR', 'USD'].includes(sym)) {
    try { const r = await getJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + sym + 'USDT&interval=1d&limit=365'); return { source: 'Binance', points: (r || []).map(x => [new Date(x[0]).toISOString().slice(0, 10), +x[4]]) }; } catch (e) { }
  }
  const ticker = y || sym;
  const r = await getJSON('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(ticker) + '?range=1y&interval=1d');
  const x = r.chart && r.chart.result && r.chart.result[0]; if (!x) return { source: 'Yahoo', points: [] };
  const q = x.indicators.quote[0].close || []; return { source: 'Yahoo', points: (x.timestamp || []).map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), +q[i]]).filter(x => Number.isFinite(x[1])) };
}
async function ohlcv(url) {
  const sym = (url.searchParams.get('symbol') || '').toUpperCase(), y = url.searchParams.get('yahoo') || '';
  const interval = url.searchParams.get('interval') || '1d';
  const limit = Math.min(365, Math.max(20, +(url.searchParams.get('limit') || 120)));
  if (!sym) throw new Error('Falta el símbolo');
  const bnInt = { '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d', '1w': '1w' }[interval] || '1d';
  if (!y && /^[A-Z0-9]{2,12}$/.test(sym) && !['EUR', 'USD'].includes(sym)) {
    const bnPair = sym === 'ETHBTC' ? 'ETHBTC' : sym + 'USDT';
    try {
      const r = await getJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + bnPair + '&interval=' + bnInt + '&limit=' + limit);
      if (Array.isArray(r) && r.length) return { source: 'Binance', interval: bnInt, candles: r.map(x => [x[0], +x[1], +x[2], +x[3], +x[4], +x[5]]) };
    } catch (e) { }
    try {
      const okxBar = { '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc', '1w': '1Wutc' }[bnInt] || '1Dutc';
      const okxPair = sym === 'ETHBTC' ? 'ETH-BTC' : sym + '-USDT';
      let all = [], after = '';
      for (let p = 0; p < 3 && all.length < limit; p++) {
        const qs = 'instId=' + encodeURIComponent(okxPair) + '&bar=' + okxBar + '&limit=' + Math.min(100, limit - all.length) + (after ? '&after=' + after : '');
        const r = await getJSON('https://www.okx.com/api/v5/market/candles?' + qs);
        const rows = Array.isArray(r?.data) ? r.data : [];
        if (!rows.length) break;
        all.push(...rows);
        after = rows[rows.length - 1][0];
        if (rows.length < 100) break;
      }
      if (all.length) {
        const candles = all.slice(0, limit).reverse().map(x => [+x[0], +x[1], +x[2], +x[3], +x[4], +x[5]]);
        return { source: 'OKX', interval: bnInt, candles };
      }
    } catch (e) { }
    const krPairMap = { BTC: 'XBTUSD', ETH: 'ETHUSD', SOL: 'SOLUSD', ETHBTC: 'ETHXBT' };
    if (krPairMap[sym]) {
      try {
        const krInt = { '15m': 15, '1h': 60, '4h': 240, '1d': 1440, '1w': 10080 }[bnInt] || 1440;
        const r = await getJSON('https://api.kraken.com/0/public/OHLC?pair=' + krPairMap[sym] + '&interval=' + krInt);
        const arr = Object.values(r?.result || {}).find(v => Array.isArray(v));
        if (arr && arr.length) {
          const candles = arr.slice(-limit).map(x => [+x[0] * 1000, +x[1], +x[2], +x[3], +x[4], +x[6]]);
          return { source: 'Kraken', interval: bnInt, candles };
        }
      } catch (e) { }
    }
    try {
      const kcInt = { '15m': '15min', '1h': '1hour', '4h': '4hour', '1d': '1day', '1w': '1week' }[bnInt] || '1day';
      const barSec = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 }[bnInt] || 86400;
      const kcPair = sym === 'ETHBTC' ? 'ETH-BTC' : sym + '-USDT';
      const nowSec = Math.floor(Date.now() / 1000);
      const startAt = nowSec - limit * barSec;
      const r = await getJSON('https://api.kucoin.com/api/v1/market/candles?type=' + kcInt + '&symbol=' + kcPair + '&startAt=' + startAt + '&endAt=' + nowSec);
      if (r && Array.isArray(r.data) && r.data.length) {
        const candles = r.data.slice(0, limit).reverse().map(x => [+x[0] * 1000, +x[1], +x[3], +x[4], +x[2], +x[5]]);
        return { source: 'KuCoin', interval: bnInt, candles };
      }
    } catch (e) { }
  }
  const yMap = { '15m': ['5d', '15m'], '1h': ['1mo', '1h'], '4h': ['3mo', '1h'], '1d': ['1y', '1d'], '1w': ['5y', '1wk'] }[bnInt] || ['1y', '1d'];
  const ticker = y || sym;
  const r = await getJSON('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(ticker) + '?range=' + yMap[0] + '&interval=' + yMap[1]);
  const x = r.chart && r.chart.result && r.chart.result[0]; if (!x) return { source: 'Yahoo', interval: bnInt, candles: [] };
  const q = x.indicators.quote[0] || {}, ts = x.timestamp || [], out = [];
  for (let i = 0; i < ts.length; i++) {
    const o = +q.open?.[i], h = +q.high?.[i], l = +q.low?.[i], c = +q.close?.[i], v = +q.volume?.[i] || 0;
    if (Number.isFinite(c)) out.push([ts[i] * 1000, Number.isFinite(o) ? o : c, Number.isFinite(h) ? h : c, Number.isFinite(l) ? l : c, c, v]);
  }
  return { source: 'Yahoo', interval: bnInt, candles: out.slice(-limit) };
}
const RADAR_STABLES = new Set(['USDT', 'USDC', 'FDUSD', 'DAI', 'TUSD', 'BUSD', 'USDP', 'PYUSD', 'USDE', 'EUR', 'EURC', 'EURI', 'EURT', 'USD1', 'USTC']);
const RADAR_MACRO = [
  { symbol: '^GSPC', name: 'S&P 500', cls: 'index' },
  { symbol: '^NDX', name: 'Nasdaq 100', cls: 'index' },
  { symbol: '^IBEX', name: 'IBEX 35', cls: 'index' },
  { symbol: 'GC=F', name: 'Oro', cls: 'index' },
  { symbol: 'VWCE.DE', name: 'FTSE All-World', cls: 'etf' },
  { symbol: 'EURUSD=X', name: 'EUR / USD', cls: 'index' }
];
async function fetchRadarCryptoRows() {
  const rank = rows => {
    const clean = rows.filter(x => x.symbol && !RADAR_STABLES.has(x.symbol) && !/(UP|DOWN|BULL|BEAR|3L|3S|5L|5S)$/i.test(x.symbol) && Number.isFinite(x.price) && x.price > 0 && x.volume >= 3e6);
    const trending = clean.slice().sort((a, b) => Math.abs(b.change) * Math.log10(Math.max(10, b.volume)) - Math.abs(a.change) * Math.log10(Math.max(10, a.volume))).slice(0, 15);
    const volume = clean.slice().sort((a, b) => b.volume - a.volume).slice(0, 15);
    return { trending, volume };
  };
  try {
    const r = await getJSON('https://www.okx.com/api/v5/market/tickers?instType=SPOT');
    const rows = (r?.data || []).filter(x => /-USDT$/.test(x.instId)).map(x => {
      const last = +x.last || 0, open = +x.open24h || 0;
      const change = open > 0 ? ((last - open) / open) * 100 : 0;
      return { symbol: x.instId.replace(/-USDT$/, ''), price: last, change, volume: +x.volCcy24h || 0 };
    });
    if (rows.length) return { ...rank(rows), source: 'OKX' };
  } catch (e) { }
  try {
    const r = await getJSON('https://api.kucoin.com/api/v1/market/allTickers');
    const rows = (r?.data?.ticker || []).filter(x => /-USDT$/.test(x.symbol)).map(x => ({
      symbol: x.symbol.replace(/-USDT$/, ''), price: +x.last || 0, change: (+x.changeRate || 0) * 100, volume: +x.volValue || 0
    }));
    if (rows.length) return { ...rank(rows), source: 'KuCoin' };
  } catch (e) { }
  try {
    const all = await getJSON('https://data-api.binance.vision/api/v3/ticker/24hr');
    const rows = (all || []).filter(x => /USDT$/.test(x.symbol)).map(x => ({
      symbol: x.symbol.replace(/USDT$/, ''), price: +x.lastPrice || 0, change: +x.priceChangePercent || 0, volume: +x.quoteVolume || 0
    }));
    if (rows.length) return { ...rank(rows), source: 'Binance' };
  } catch (e) { }
  return { trending: [], volume: [], source: '' };
}
async function market(url) {
  const out = { news: [], trending: [], volume: [], macro: [], quotes: [], source: '' };
  const sym = (url.searchParams.get('symbol') || '').toUpperCase(), q = url.searchParams.get('q') || '';
  if (url.searchParams.get('trending')) {
    const [cryptoRes, macroSettled] = await Promise.all([
      fetchRadarCryptoRows(),
      Promise.allSettled(RADAR_MACRO.map(async m => {
        const y = await yahoo(m.symbol);
        return { symbol: m.symbol, name: m.name, cls: m.cls, price: y.price, change: y.chg ?? 0, cur: y.cur || 'USD' };
      }))
    ]);
    out.trending = cryptoRes.trending;
    out.volume = cryptoRes.volume;
    out.source = cryptoRes.source;
    out.macro = macroSettled.filter(r => r.status === 'fulfilled' && r.value && Number.isFinite(r.value.price)).map(r => r.value);
  }
  if (q) {
    try {
      const r = await getJSON('https://query1.finance.yahoo.com/v1/finance/search?q=' + encodeURIComponent(q) + '&quotesCount=10&newsCount=0');
      out.quotes = (r.quotes || []).map(x => ({ symbol: x.symbol, name: x.shortname || x.longname || x.symbol, type: x.quoteType, exchange: x.exchDisp || x.exchange }));
    } catch (e) { }
  }
  if (sym) {
    try { const r = await getJSON('https://query1.finance.yahoo.com/v1/finance/search?q=' + encodeURIComponent(sym) + '&quotesCount=2&newsCount=8'); out.news = (r.news || []).map(n => ({ title: n.title, url: n.link, publisher: n.publisher, published: n.providerPublishTime })).filter(n => n.url); } catch (e) { }
  }
  return out;
}

// ---------- Wallets On-Chain gratuitas (sin API key) ----------
const EVM_CHAINS = {
  eth: { sym: 'ETH', rpc: 'https://ethereum-rpc.publicnode.com', bs: 'https://eth.blockscout.com/api/v2/addresses/' },
  arb: { sym: 'ETH', rpc: 'https://arbitrum-one-rpc.publicnode.com', bs: 'https://arbitrum.blockscout.com/api/v2/addresses/' },
  base: { sym: 'ETH', rpc: 'https://base-rpc.publicnode.com', bs: 'https://base.blockscout.com/api/v2/addresses/' },
  pol: { sym: 'POL', rpc: 'https://polygon-bor-rpc.publicnode.com', bs: 'https://polygon.blockscout.com/api/v2/addresses/' }
};
async function onchain(url) {
  const chain = (url.searchParams.get('chain') || 'eth').toLowerCase();
  const address = (url.searchParams.get('address') || '').trim();
  if (!address) throw new Error('Falta la dirección pública.');
  const assets = {};
  if (chain === 'btc') {
    const r = await getJSON('https://mempool.space/api/address/' + encodeURIComponent(address));
    const c = (r.chain_stats?.funded_txo_sum || 0) - (r.chain_stats?.spent_txo_sum || 0);
    const m = (r.mempool_stats?.funded_txo_sum || 0) - (r.mempool_stats?.spent_txo_sum || 0);
    add(assets, 'BTC', (c + m) / 1e8);
  } else if (chain === 'sol') {
    const r = await getJSON('https://api.mainnet-beta.solana.com', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] }) });
    if (r.error) throw new Error(r.error.message || 'Error RPC Solana');
    add(assets, 'SOL', (+(r.result && r.result.value) || 0) / 1e9);
  } else if (EVM_CHAINS[chain]) {
    const cfg = EVM_CHAINS[chain];
    const tokens = getJSON(cfg.bs + encodeURIComponent(address) + '/token-balances', { timeout: 8000 }).catch(() => null);
    const r = await getJSON(cfg.rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [address, 'latest'] }) });
    if (r.error) throw new Error(r.error.message || 'Error RPC EVM');
    add(assets, cfg.sym, Number(BigInt(r.result || '0x0')) / 1e18);
    try {
      const bs = await tokens;
      for (const item of Array.isArray(bs) ? bs.slice(0, 15) : []) {
        const tk = item.token || {}, dec = +(tk.decimals || 18);
        if (!tk.symbol || !/^[A-Z0-9]{2,10}$/.test(tk.symbol.toUpperCase())) continue;
        const val = Number(item.value || 0) / Math.pow(10, dec);
        if (val > 0.0001) add(assets, tk.symbol.toUpperCase(), val);
      }
    } catch (e) { }
  } else {
    throw new Error('Red no soportada: ' + chain);
  }
  return { chain, address, assets, ts: Date.now() };
}

// ---------- Open Banking PSD2 gratuito via Enable Banking ----------
function derLen(n) {
  return n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, (n >> 8) & 0xff, n & 0xff];
}
function pkcs1ToPkcs8(der) {
  const b = der instanceof Uint8Array ? der : new Uint8Array(der);
  const ver = [0x02, 0x01, 0x00];
  const algId = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const octHead = [0x04, ...derLen(b.length)];
  const innerLen = ver.length + algId.length + octHead.length + b.length;
  const seqHead = [0x30, ...derLen(innerLen)];
  const out = new Uint8Array(seqHead.length + innerLen);
  let off = 0;
  for (const part of [seqHead, ver, algId, octHead, b]) { out.set(part, off); off += part.length; }
  return out;
}
// Firmar con RSA es lo más caro de cada petición al banco: la firma (válida 5 min) se reutiliza 4 min en memoria.
// Solo se guarda la firma terminada: en Workers, esperar una promesa creada por otra petición puede dejarla colgada.
let ebJwt = null;
async function enableBankingJWT(env) {
  const id = env.ENABLE_BANKING_APP_ID, pem = env.ENABLE_BANKING_PRIVATE_KEY, now = Date.now();
  if (ebJwt && ebJwt.id === id && ebJwt.pem === pem && now >= ebJwt.at && now - ebJwt.at < 240e3) return ebJwt.jwt;
  const jwt = await signEnableBankingJWT(env);
  ebJwt = { id, pem, at: now, jwt };
  return jwt;
}
async function signEnableBankingJWT(env) {
  if (!env.ENABLE_BANKING_APP_ID || !env.ENABLE_BANKING_PRIVATE_KEY) throw new Error('Enable Banking no está configurado en los secretos del Worker.');
  const appId = String(env.ENABLE_BANKING_APP_ID).trim().replace(/^["']|["']$/g, '');
  const rawPem = String(env.ENABLE_BANKING_PRIVATE_KEY).trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  const isPkcs1 = /-----BEGIN RSA PRIVATE KEY-----/i.test(rawPem);
  const pem = rawPem.replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '').replace(/\s+/g, '');
  let der = unb64(pem);
  if (isPkcs1) der = pkcs1ToPkcs8(der);
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: appId })));
  const pay = b64u(enc.encode(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat, exp: iat + 300 })));
  const sig = b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + pay)));
  return head + '.' + pay + '.' + sig;
}
async function ebReq(env, path, opts = {}) {
  const jwt = await enableBankingJWT(env);
  const hdrs = { Authorization: 'Bearer ' + jwt, ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) };
  return getJSON('https://api.enablebanking.com' + path, { ...opts, headers: hdrs });
}
function ebPsuHeaders(req) {
  const h = {};
  const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const ua = String(req.headers.get('user-agent') || '').trim().slice(0, 256);
  if (ip) h['Psu-Ip-Address'] = ip;
  if (ua) h['Psu-User-Agent'] = ua;
  return h;
}
function parseEbBalanceAmount(b) {
  const raw = b?.balance_amount?.amount;
  if (raw == null || raw === '') return null;
  const n = +raw;
  if (!Number.isFinite(n)) return null;
  return String(b?.credit_debit_indicator || '').toUpperCase() === 'DBIT' && n > 0 ? -n : n;
}
function pickEnableBankingBalance(bals) {
  if (!Array.isArray(bals) || !bals.length) return null;
  const order = ['ITAV', 'XPCD', 'ITBD', 'CLAV', 'CLBD', 'FWAV', 'OPAV', 'OPBD'];
  const stamp = b => String(b?.last_change_date_time || b?.reference_date || '');
  for (const tp of order) {
    const matches = bals.filter(x => x && x.balance_type === tp && parseEbBalanceAmount(x) != null);
    if (matches.length) return matches.sort((a, b) => stamp(b).localeCompare(stamp(a)))[0];
  }
  return bals.find(x => x && parseEbBalanceAmount(x) != null) || bals[0];
}
async function fetchEbTransactions(effEnv, uid, dateFrom, strategy, psuHeaders) {
  const run = async (df, strat) => {
    const qs = new URLSearchParams();
    if (df) qs.set('date_from', df);
    if (strat && strat !== 'default') qs.set('strategy', strat);
    const qStr = qs.toString();
    const first = await ebReq(effEnv, '/accounts/' + encodeURIComponent(uid) + '/transactions' + (qStr ? '?' + qStr : ''), { headers: psuHeaders });
    const raw = [...(first?.transactions || [])];
    const warnings = [];
    let cont = first?.continuation_key || '', page = 1;
    while (cont && page < 8) {
      try {
        const pqs = new URLSearchParams();
        if (df) pqs.set('date_from', df);
        pqs.set('continuation_key', cont);
        const nextTx = await ebReq(effEnv, '/accounts/' + encodeURIComponent(uid) + '/transactions?' + pqs.toString(), { headers: psuHeaders });
        raw.push(...(nextTx?.transactions || []));
        cont = nextTx?.continuation_key || '';
        page++;
      } catch (pageErr) {
        warnings.push('Movimientos (pág. ' + (page + 1) + '): ' + formatEbError(pageErr));
        break;
      }
    }
    return { raw, warnings };
  };
  try {
    return await run(dateFrom, strategy);
  } catch (e) {
    const isPeriodErr = e?.status === 422 || /WRONG_TRANSACTIONS_PERIOD|out of bound|period/i.test(String(e?.message || ''));
    if (!isPeriodErr) throw e;
    const d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    try {
      return await run(d30, 'default');
    } catch (e2) {
      const isPeriodErr2 = e2?.status === 422 || /WRONG_TRANSACTIONS_PERIOD|out of bound|period/i.test(String(e2?.message || ''));
      if (!isPeriodErr2) throw e2;
      return await run('', 'default');
    }
  }
}
function formatEbError(err) {
  const msg = String(err?.message || err || 'Error desconocido');
  if (/\b(401|403)\b|EXPIRED|UNAUTHORIZED|INVALID_SESSION/i.test(msg)) return msg + ' (sesión PSD2 caducada: vuelve a autorizar el banco en Conectar)';
  if (/\b429\b|RATE_LIMIT|ACCESS_EXCEEDED/i.test(msg)) return msg + ' (límite temporal del banco PSD2; reintenta más tarde)';
  return msg;
}
async function resolveEbValidUntil(env, aspspName, country, maxValidSec, psuHeaders) {
  let maxSec = +maxValidSec || 0;
  if (!maxSec && aspspName) {
    try {
      const list = await ebReq(env, '/aspsps?country=' + encodeURIComponent(country), { headers: psuHeaders });
      const target = String(aspspName).trim().toLowerCase();
      const found = (list?.aspsps || []).find(x => String(x?.name || '').trim().toLowerCase() === target);
      if (found && +found.maximum_consent_validity > 0) maxSec = +found.maximum_consent_validity;
    } catch (e) { }
  }
  const safeSec = maxSec > 0 ? Math.max(86400, Math.min(maxSec - 3600, 180 * 86400 - 3600)) : 89 * 86400;
  return new Date(Date.now() + safeSec * 1000).toISOString();
}

// ---------- Copiloto multi-proveedor: chat, análisis, categorización e importación IA ----------
function aiProviders(env) { return { gemini: !!env.GEMINI_API_KEY, openai: !!env.OPENAI_API_KEY, anthropic: !!env.ANTHROPIC_API_KEY, custom: !!(env.AI_BASE_URL && env.AI_API_KEY) }; }
function aiPrompt(payload) {
  const tasks = { brief: 'Da un parte operativo de hoy: hechos, 3 prioridades y 3 preguntas.', spend: 'Analiza ritmo de gasto, categorías, recurrencias y anomalías. Propón comprobaciones concretas.', portfolio: 'Analiza concentración, liquidez, cambio diario, derivados/márgenes y riesgos. No des órdenes de compra o venta; formula escenarios y preguntas.', plan: 'Propón un escenario mensual prudente con caso base, adverso y holgado.', risk: 'Ordena los riesgos a 30 días por impacto y urgencia; distingue liquidez, concentración, liquidación de derivados, datos y gastos.', quality: 'Audita la calidad de los datos: precios, histórico, costes FIFO, copias y elementos que impiden conclusiones fiables.' };
  return 'Eres el copiloto financiero privado de una app de finanzas personales en España. ' + (tasks[payload.kind] || tasks.brief) + ' Separa HECHOS, INTERPRETACIÓN, ACCIONES y DATOS QUE FALTAN. No inventes precios, rentabilidades ni normativa. No prometas beneficios. Recuerda brevemente que no es asesoramiento financiero ni fiscal. Datos agregados JSON:\n' + JSON.stringify(payload);
}
const GEMINI_COOLDOWN = new Map();
const POISONED_AI_RE = /(?:modelo local de respaldo|Modo local sin API|No se pudo conectar con la IA remota|error temporal con la API remota)/i;
function sanitizeGeminiContents(contents) {
  const cleaned = [];
  for (const c of contents || []) {
    const role = c?.role === 'model' ? 'model' : 'user';
    const parts = (c?.parts || []).filter(p => p && (p.inlineData || String(p.text || '').trim()));
    if (!parts.length) continue;
    if (role === 'model' && parts.every(p => !p.inlineData && POISONED_AI_RE.test(String(p.text || '')))) continue;
    const prev = cleaned.at(-1);
    if (prev && prev.role === role) prev.parts.push(...parts);
    else cleaned.push({ role, parts: [...parts] });
  }
  while (cleaned.length && cleaned.at(-1).role === 'model') cleaned.pop();
  return cleaned;
}
async function callAIProvider(env, { provider, model, system, contents, maxTokens = 1800, temperature = 0.25 }) {
  const available = aiProviders(env);
  if (provider === 'auto' || !provider) provider = ['gemini', 'openai', 'anthropic', 'custom'].find(x => available[x]);
  if (!provider || !available[provider]) throw new Error('El proveedor elegido no está configurado en los secretos del Worker.');
  let text = '';
  if (provider === 'gemini') {
    const isLegacyModel = m => /^gemini-(1\.|2\.0|2\.5-flash-lite)/i.test(String(m || ''));
    const baseModels = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];
    const preferred = [model, env.GEMINI_MODEL].filter(m => m && !isLegacyModel(m));
    const candidates = [...new Set([...preferred, ...baseModels])];
    const now = Date.now();
    const healthy = candidates.filter(m => (GEMINI_COOLDOWN.get(m) || 0) <= now);
    const order = healthy.length ? [...healthy, ...candidates.filter(m => !healthy.includes(m))] : candidates;
    const cleanContents = sanitizeGeminiContents(contents);
    const useContents = cleanContents.length ? cleanContents : (contents || []);
    const hasMedia = useContents.some(c => (c.parts || []).some(p => p.inlineData));
    const fastMs = (hasMedia || maxTokens > 2000) ? 18000 : 15000;
    const finalMs = (hasMedia || maxTokens > 2000) ? 45000 : 40000;
    let lastErr;
    for (let i = 0; i < order.length; i++) {
      const m = order[i];
      const genCfg = { maxOutputTokens: maxTokens };
      if (/^gemini-(1\.|2\.)/i.test(m)) genCfg.temperature = temperature;
      const body = { contents: useContents, generationConfig: genCfg };
      if (system) body.systemInstruction = { parts: [{ text: system }] };
      try {
        const r = await getJSON('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', { method: 'POST', timeout: i < order.length - 1 ? fastMs : finalMs, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(body) });
        text = (r.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('');
        GEMINI_COOLDOWN.delete(m);
        model = m;
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        const st = e && e.status, em = String(e && e.message || e);
        const retryable = (e && e.name === 'AbortError') || [404, 408, 429, 500, 502, 503, 504].includes(st) || (st === 400 && /temperature|top_p|top_k|unsupported|deprecated|thinking|model|invalid argument/i.test(em)) || /no longer available|not found|high demand|overloaded|unavailable|quota|rate.?limit|resource.?exhausted|too many|capacity|timeout|abort|429|503|404/i.test(em);
        if (!retryable) throw e;
        const ttl = (st === 404 || st === 400 || /no longer available|not found/i.test(em)) ? 3600000 : (st === 429 || /quota|resource.?exhausted|rate.?limit|too many/i.test(em)) ? 900000 : 180000;
        GEMINI_COOLDOWN.set(m, Date.now() + ttl);
      }
    }
    if (lastErr) throw lastErr;
  } else if (provider === 'anthropic') {
    model = model || env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest';
    const msgs = contents.map(c => ({ role: c.role === 'model' ? 'assistant' : 'user', content: c.parts.map(p => p.text ? { type: 'text', text: p.text } : { type: 'image', source: { type: 'base64', media_type: p.inlineData.mimeType, data: p.inlineData.data } }) }));
    const r = await getJSON('https://api.anthropic.com/v1/messages', { method: 'POST', timeout: 45000, headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: maxTokens, temperature, system: system || '', messages: msgs }) });
    text = (r.content || []).map(x => x.text || '').join('');
  } else {
    const base = provider === 'openai' ? 'https://api.openai.com/v1' : String(env.AI_BASE_URL).replace(/\/$/, '');
    const key = provider === 'openai' ? env.OPENAI_API_KEY : env.AI_API_KEY;
    model = model || (provider === 'openai' ? env.OPENAI_MODEL : env.AI_MODEL) || 'gpt-4o-mini';
    const msgs = [...(system ? [{ role: 'system', content: system }] : []), ...contents.map(c => ({
      role: c.role === 'model' ? 'assistant' : 'user',
      content: c.parts.some(p => p.inlineData)
        ? c.parts.map(p => p.inlineData ? { type: 'image_url', image_url: { url: 'data:' + p.inlineData.mimeType + ';base64,' + p.inlineData.data } } : { type: 'text', text: p.text || '' })
        : c.parts.map(p => p.text || '').join('\n')
    }))];
    const r = await getJSON(base + '/chat/completions', { method: 'POST', timeout: 45000, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model, temperature, max_tokens: maxTokens, messages: msgs }) });
    text = r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content;
  }
  if (!text) throw new Error('La IA no devolvió texto.');
  return { text, provider, model };
}
async function askAI(env, req) {
  const mode = req.mode || 'preset';
  if (mode === 'chat') {
    const system = 'Eres el Copiloto de Finanzas personales del usuario en España (Gemini en directo). Responde en español claro y conciso usando Markdown (listas o tablas si ayudan). Tienes acceso al resumen en tiempo real de sus cuentas, cartera spot, derivados/márgenes/liquidaciones (`derivatives`), su Plan BTC/ETH (`strategyPlan`: posición real OKX, deuda USDC, liquidación real, MMR %, órdenes pendientes y escalera DCA), presupuestos, alertas e impuestos. Responde directamente con las cifras reales del contexto y NUNCA digas que eres un modelo local de respaldo. No inventes datos que no estén en el contexto; si falta algo, indícalo. No ejecutes órdenes ni prometas rentabilidad. CONTEXTO:\n' + JSON.stringify(req.context || {});
    const contents = (req.messages || []).slice(-12).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.text || '') }] }));
    return callAIProvider(env, { provider: req.provider, model: req.model, system, contents, maxTokens: 2000, temperature: 0.3 });
  }
  if (mode === 'categorize') {
    const system = 'Clasifica comercios bancarios en España. Devuelve EXCLUSIVAMENTE JSON válido sin markdown: {"rules":[{"merchant":"...","cat":"..."}]}. Categorías válidas: ' + JSON.stringify(req.categories || []);
    const contents = [{ role: 'user', parts: [{ text: 'Clasifica estos comercios/conceptos: ' + JSON.stringify(req.items || []) }] }];
    return callAIProvider(env, { provider: req.provider, model: req.model, system, contents, maxTokens: 1600, temperature: 0.1 });
  }
  if (mode === 'parse_import') {
    const system = 'Eres un extractor de datos financieros. Analiza el extracto bancario, historial de exchange/broker o captura de pantalla y devuelve EXCLUSIVAMENTE JSON válido sin texto extra ni bloques markdown, con este esquema exacto: {"type":"bank"|"ledger"|"positions","accountName":"nombre sugerido","rows":[...]}. Si type="bank": cada fila {"date":"YYYY-MM-DD","desc":"concepto","amount":numeroConSigno,"bal":numeroONull}. Si type="ledger": cada fila {"t":"YYYY-MM-DD HH:MM:SS","asset":"SIMBOLO","change":numeroConSigno,"kind":"trade"|"deposit"|"withdraw"|"reward"|"fee"|"deriv","note":"detalle"}. Si type="positions": cada fila {"asset":"SIMBOLO","qty":numeroPositivo,"date":"YYYY-MM-DD"}.';
    const parts = [];
    if (req.text) parts.push({ text: 'Extrae todos los movimientos o posiciones de este contenido:\n' + String(req.text).slice(0, 60000) });
    else parts.push({ text: 'Extrae todos los movimientos, operaciones o posiciones visibles en esta imagen.' });
    if (req.imageBase64 && req.imageMime) parts.push({ inlineData: { mimeType: req.imageMime, data: req.imageBase64 } });
    return callAIProvider(env, { provider: req.provider, model: req.model, system, contents: [{ role: 'user', parts }], maxTokens: 4000, temperature: 0.1 });
  }
  const prompt = aiPrompt(req.payload || {});
  return callAIProvider(env, { provider: req.provider, model: req.model, contents: [{ role: 'user', parts: [{ text: prompt }] }], maxTokens: 1400, temperature: 0.25 });
}

function parseAllowedOrigins(env) {
  return String(env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
}
function isOriginAllowed(origin, allowedList) {
  if (!allowedList.length || !origin) return true;
  const o = origin.toLowerCase();
  return allowedList.some(a => a.toLowerCase() === o);
}
function workerMirrors(env) {
  return String(env.FALLBACK_URLS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
}
function cors(req, env, revealError = false) {
  const origin = (req.headers.get('Origin') || '').replace(/\/$/, ''), allowedList = parseAllowedOrigins(env);
  const matched = origin && allowedList.find(a => a.toLowerCase() === origin.toLowerCase());
  const exposed = (revealError && origin) ? origin : (matched || allowedList[0] || '*');
  return {
    'Access-Control-Allow-Origin': exposed, Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'X-Caudal-Token,Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
  };
}
const _authFails = new Map();
function clientIp(req) {
  return (req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For') || '').split(',')[0].trim() || 'unknown';
}
function checkAuthRateLimit(ip) {
  if (!ip || ip === 'unknown') return true;
  const now = Date.now(), rec = _authFails.get(ip);
  if (!rec || now - rec.ts > 60e3) return true;
  return rec.n < 15;
}
function recordAuthFail(ip) {
  if (!ip || ip === 'unknown') return;
  const now = Date.now(), rec = _authFails.get(ip);
  if (!rec || now - rec.ts > 60e3) _authFails.set(ip, { n: 1, ts: now });
  else rec.n++;
  if (_authFails.size > 500) { for (const [k, v] of _authFails) if (now - v.ts > 60e3) _authFails.delete(k); }
}
async function readBoundedJSON(req, maxBytes = 256 * 1024) {
  const text = await req.text();
  if (text.length > maxBytes) { const e = Error('Cuerpo demasiado grande'); e.status = 413; throw e; }
  return JSON.parse(text || '{}');
}

const VAULT_ALLOWLIST = [
  'KUCOIN_KEY', 'KUCOIN_SECRET', 'KUCOIN_PASSPHRASE',
  'KUCOIN_FUTURES_KEY', 'KUCOIN_FUTURES_SECRET', 'KUCOIN_FUTURES_PASSPHRASE',
  'KRAKEN_KEY', 'KRAKEN_SECRET',
  'KRAKEN_FUTURES_KEY', 'KRAKEN_FUTURES_SECRET',
  'OKX_KEY', 'OKX_SECRET', 'OKX_PASSPHRASE',
  'OKX_ETH_KEY', 'OKX_ETH_SECRET', 'OKX_ETH_PASSPHRASE',
  'BINANCE_KEY', 'BINANCE_SECRET',
  'BYBIT_KEY', 'BYBIT_SECRET',
  'ENABLE_BANKING_APP_ID', 'ENABLE_BANKING_PRIVATE_KEY',
  'GEMINI_API_KEY'
];

const PROVIDER_KEYS = {
  eb: ['ENABLE_BANKING_APP_ID', 'ENABLE_BANKING_PRIVATE_KEY'],
  kucoin: EXCHANGES.kucoin.keys,
  kraken: EXCHANGES.kraken.keys,
  kraken_futures: EXCHANGES.kraken_futures.keys,
  okx: EXCHANGES.okx.keys,
  okx_eth: EXCHANGES.okx_eth.keys,
  binance: EXCHANGES.binance.keys,
  bybit: EXCHANGES.bybit.keys,
  gemini: ['GEMINI_API_KEY']
};

async function safeEq(a, b) {
  const sa = String(a || ''), sb = String(b || '');
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(sa)),
    crypto.subtle.digest('SHA-256', enc.encode(sb))
  ]);
  const ua = new Uint8Array(ha), ub = new Uint8Array(hb);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

async function checkToken(tok, env) {
  const t = String(tok || '');
  if (t.length < 20) return false;
  return await safeEq(t, env.TOKEN);
}

async function vaultKey(env) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('caudal-vault-v1:' + String(env.TOKEN || '')));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function sealPut(env, key, obj) {
  const k = await vaultKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj || {})));
  await env.CAUDAL.put(key, JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) }));
}
async function sealGet(env, key) {
  const s = await env.CAUDAL.get(key, 'json'); if (!s) return null;
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, await vaultKey(env), unb64(s.ct)))); }
  catch (e) { return null; } // TOKEN cambiado: se empieza de cero
}
const writeVault = (env, obj) => sealPut(env, 'vault:credentials', obj);

async function readVault(env) {
  if (!env.CAUDAL) return { data: {}, locked: false };
  let stored = null;
  try {
    stored = await env.CAUDAL.get('vault:credentials', 'json');
  } catch (e) {
    return { data: {}, locked: false };
  }
  if (!stored || typeof stored !== 'object') return { data: {}, locked: false };
  if (stored.v === 1 && typeof stored.iv === 'string' && typeof stored.ct === 'string') {
    try {
      const k = await vaultKey(env);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(stored.iv) }, k, unb64(stored.ct));
      const dec = JSON.parse(new TextDecoder().decode(pt));
      return { data: (dec && typeof dec === 'object') ? dec : {}, locked: false };
    } catch (e) {
      return { data: {}, locked: true };
    }
  }
  const clean = Object.fromEntries(Object.entries(stored).filter(([k, v]) => VAULT_ALLOWLIST.includes(k) && typeof v === 'string' && v.trim()));
  try { await writeVault(env, clean); } catch (e) { }
  return { data: clean, locked: false };
}

async function withVault(env) {
  const { data: vault, locked } = await readVault(env);
  const fromVault = {};
  for (const [k, v] of Object.entries(vault)) {
    if (typeof v === 'string' && v.trim() && !(typeof env[k] === 'string' && env[k].trim())) {
      fromVault[k] = v.trim();
    }
  }
  return { ...env, ...fromVault, __vaultLocked: !!locked };
}

function credentialSources(rawEnv, effEnv) {
  const hasVal = (o, k) => typeof o[k] === 'string' && o[k].trim().length > 0;
  return Object.fromEntries(Object.entries(PROVIDER_KEYS).map(([p, keys]) => {
    if (!keys.every(k => hasVal(effEnv, k))) return [p, null];
    if (keys.every(k => hasVal(rawEnv, k))) return [p, 'env'];
    return [p, 'vault'];
  }));
}

// ---------- Avisos con la app cerrada (Web Push RFC 8291 + VAPID, tarea programada cada 10 min) ----------
const PUSH_HOSTS = /^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/;
const unb64u = s => unb64(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function vapidKeys(env) {
  let v = await sealGet(env, 'push:vapid');
  if (!v?.jwk) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    v = { jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    await sealPut(env, 'push:vapid', v);
  }
  return v;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
async function sendPush(env, sub, msg) {
  const v = await vapidKeys(env), ua = unb64u(sub.keys.p256dh), ec = { name: 'ECDH', namedCurve: 'P-256' };
  const kp = await crypto.subtle.generateKey(ec, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, ec, false, []) }, kp.privateKey, 256));
  const ikm = await hkdf(unb64u(sub.keys.auth), shared, cat(enc.encode('WebPush: info\0'), ua, pub), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12) }, key, cat(enc.encode(JSON.stringify(msg)), [2])));
  const part = o => b64u(enc.encode(JSON.stringify(o))), who = parseAllowedOrigins(env)[0] || 'https://localhost';
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: who });
  const sk = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const jwt = head + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sk, enc.encode(head)));
  const r = await fetch(sub.endpoint, { method: 'POST', body: cat(salt, [0, 0, 16, 0, 65], pub, ct), headers: { Authorization: 'vapid t=' + jwt + ', k=' + v.pub, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' }, signal: AbortSignal.timeout(10000) });
  return r.status;
}
async function pushTo(env, data, ids, msg) {
  let ok = 0; const dead = [];
  await Promise.all(ids.map(async id => { try { const st = await sendPush(env, data.devices[id], msg); if (st < 300) ok++; else if (st === 404 || st === 410) dead.push(id); } catch (e) { } }));
  if (dead.length) { const cur = await sealGet(env, 'push:data'); if (cur) { for (const id of dead) { delete cur.devices[id]; delete data.devices[id]; } await sealPut(env, 'push:data', cur); } }
  return ok;
}
async function pushSave(env, b) {
  const dev = String(b.device || ''); if (!/^[\w-]{4,60}$/.test(dev)) return { error: 'Dispositivo no válido' };
  const data = await sealGet(env, 'push:data') || { devices: {}, plan: {} };
  if (b.remove) delete data.devices[dev];
  if (b.sub) {
    let u = null; try { u = new URL(b.sub.endpoint); } catch (e) { }
    if (!u || u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname) || !b.sub.keys?.p256dh || !b.sub.keys?.auth) return { error: 'Suscripción no válida' };
    if (!data.devices[dev] && Object.keys(data.devices).length >= 10) return { error: 'Demasiados dispositivos con avisos' };
    data.devices[dev] = { endpoint: b.sub.endpoint, keys: { p256dh: String(b.sub.keys.p256dh), auth: String(b.sub.keys.auth) } };
  }
  if (b.plan && typeof b.plan === 'object') data.plan = b.plan;
  const n = Object.keys(data.devices).length; if (!n) data.plan = {};
  await sealPut(env, 'push:data', data);
  return { ok: true, active: !!data.devices[dev] };
}
async function runPushChecks(env0, now = Date.now()) {
  if (!env0.CAUDAL || !env0.TOKEN) return 0;
  const data = await sealGet(env0, 'push:data'); if (!data || !Object.keys(data.devices || {}).length) return 0;
  const env = await withVault(env0), p = data.plan || {}, arr = k => Array.isArray(p[k]) ? p[k].slice(0, 30) : [];
  const [day, time] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(now).split(' '), hour = +time.slice(0, 2);
  const tomorrow = new Date(Date.parse(day + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const fired = await sealGet(env0, 'push:fired') || {}, out = [], n = (x, d) => Number(x).toLocaleString('es-ES', { maximumFractionDigits: d ?? (Math.abs(x) < 1 ? 4 : 2) });
  let touched = false;
  const add = (k, title, body, view) => { if (!fired[k] && !out.some(o => o.k === k)) out.push({ k, title, body, view }); };
  const al = arr('alerts').filter(a => !fired['pa|' + a.id + '|' + day]), dv = arr('derivs').filter(d => !fired['liq|' + d.id + '|2|' + day]);
  if (al.length || dv.length) {
    const cr = [...new Set([...al.filter(a => !a.yahoo), ...dv].map(x => x.sym))].join(','), ya = [...new Set(al.filter(a => a.yahoo).map(a => a.yahoo))].join(',');
    const px = await prices(new URL('https://x/?crypto=' + encodeURIComponent(cr) + '&yahoo=' + encodeURIComponent(ya))).catch(() => ({ crypto: {}, yahoo: {} })), fx = +px.eurusd || 0;
    for (const a of al) {
      const y = a.yahoo ? px.yahoo[a.yahoo] : null, usd = a.yahoo ? (y?.cur === 'USD' ? y.price : 0) : px.crypto[a.sym]?.usd;
      const eur = y?.cur === 'EUR' ? y.price : usd && fx ? usd / fx : 0;
      if (eur && +a.target && (a.dir === 'above' ? eur >= +a.target : eur <= +a.target)) add('pa|' + a.id + '|' + day, a.sym + ' ha llegado a tu precio', 'Ahora ' + n(eur) + ' €. Tu aviso: ' + (a.dir === 'above' ? 'por encima de ' : 'por debajo de ') + n(a.target) + ' €.', 'objetivos');
    }
    for (const d of dv) {
      const usd = px.crypto[d.sym]?.usd, mk = d.eur ? (fx ? usd / fx : 0) : usd; if (!mk || !+d.liq) continue;
      const dist = (d.side === 'short' ? d.liq - mk : mk - d.liq) / mk * 100, lvl = dist < 8 ? 2 : dist < 15 ? 1 : 0;
      if (lvl) add('liq|' + d.id + '|' + lvl + '|' + day, d.name + (dist <= 0 ? ': precio en zona de liquidación' : ': a ' + n(dist, 1) + ' % de liquidación'), 'Calculado con la posición que había la última vez que abriste la app.', 'inversiones');
    }
  }
  if (hour >= 9) {
    for (const c of arr('charges')) if (c.date === tomorrow || c.date === day) add('chg|' + c.id, 'Cargo previsto ' + (c.date === day ? 'hoy' : 'mañana') + ': ' + c.name, 'Estimado a partir de tus cargos anteriores.', 'movimientos');
    // Bancos: una sola consulta al día (el acceso sin el usuario delante está limitado por PSD2)
    if (arr('banks').length && !fired['bank|' + day] && env.ENABLE_BANKING_APP_ID) {
      fired['bank|' + day] = now; touched = true;
      for (const b of arr('banks').slice(0, 5)) try {
        const v = parseEbBalanceAmount(pickEnableBankingBalance((await ebReq(env, '/accounts/' + encodeURIComponent(b.uid) + '/balances')).balances || []));
        if (v != null && v < (+p.low || 0)) add('low|' + b.id + '|' + day, b.name + ': saldo bajo', 'Está por debajo de tu aviso de ' + n(p.low, 0) + ' €.', 'cuentas');
      } catch (e) { }
    }
  }
  if (!out.length && !touched) return 0;
  let sent = 0;
  for (const o of out) if (await pushTo(env0, data, Object.keys(data.devices), { title: o.title, body: o.body, view: o.view, tag: o.k })) { fired[o.k] = now; sent++; }
  for (const k of Object.keys(fired)) if (now - fired[k] > 4 * 864e5) delete fired[k];
  await sealPut(env0, 'push:fired', fired);
  return sent;
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(runPushChecks(env, ev.scheduledTime || Date.now())); },
  async fetch(req, env, ctx) {
    const origin = (req.headers.get('Origin') || '').replace(/\/$/, ''), allowedList = parseAllowedOrigins(env);
    const originAllowed = isOriginAllowed(origin, allowedList);
    if (allowedList.length && origin && !originAllowed) {
      const H = cors(req, env, true);
      return new Response(JSON.stringify({ error: 'Origen no permitido', expected: allowedList[0], allowedOrigins: allowedList, received: origin, fix: 'ALLOWED_ORIGIN debe coincidir exactamente con el origen de la app, sin barra final.' }), { status: 403, headers: { ...H, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    const H = cors(req, env), respond = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...H, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
    const url = new URL(req.url);
    if (!env.TOKEN || String(env.TOKEN).length < 20) return respond({ error: 'Falta TOKEN o es demasiado corto (mínimo 20 caracteres).' }, 500);
    const ip = clientIp(req);
    if (!checkAuthRateLimit(ip)) {
      return new Response(JSON.stringify({ error: 'Demasiados intentos fallidos. Espera 1 minuto.' }), { status: 429, headers: { ...H, 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '60' } });
    }
    const tok = req.headers.get('X-Caudal-Token') || '';
    if (!(await checkToken(tok, env))) {
      recordAuthFail(ip);
      return respond({ error: 'TOKEN no coincide. En Ajustes → Vincular otro dispositivo abre el enlace desde tu sesión principal o introduce el TOKEN configurado en Cloudflare.' }, 401);
    }
    let _effEnv = null;
    const getEffEnv = async () => _effEnv || (_effEnv = await withVault(env));
    const mirrors = workerMirrors(env);
    try {
      if (url.pathname === '/ping' || (url.pathname === '/credentials' && req.method === 'GET')) {
        const effEnv = await getEffEnv();
        return respond({
          ok: true, version: W_VERSION, kv: !!effEnv.CAUDAL, originProtected: allowedList.length > 0, ai: aiProviders(effEnv),
          rollingBackups: !!effEnv.CAUDAL, openBanking: !!(effEnv.ENABLE_BANKING_APP_ID && effEnv.ENABLE_BANKING_PRIVATE_KEY),
          onchain: true, ohlcv: true, push: true, vaultLocked: !!effEnv.__vaultLocked, mirrors,
          credentialSources: credentialSources(env, effEnv),
          exchanges: Object.fromEntries(Object.entries(EXCHANGES).map(([k, x]) => [k, x.keys.every(n => effEnv[n])]))
        });
      }
      if (url.pathname === '/credentials' && req.method === 'POST') {
        if (!env.CAUDAL) return respond({ error: 'Falta enlazar el espacio KV como CAUDAL.' }, 500);
        const allow = new Set(VAULT_ALLOWLIST);
        const body = JSON.parse((await req.text()) || '{}');
        const current = await readVault(env);
        if (current.locked && !body.forceReset) {
          return respond({ error: 'La bóveda cifrada requiere confirmación para sobrescribirse tras cambiar el TOKEN.', vaultLocked: true }, 409);
        }
        const vault = current.locked ? {} : { ...current.data };
        if (body.set && typeof body.set === 'object') {
          for (const [k, v] of Object.entries(body.set)) {
            if (allow.has(k) && typeof v === 'string' && v.trim()) vault[k] = v.trim();
          }
        }
        if (Array.isArray(body.clear)) {
          for (const k of body.clear) {
            if (allow.has(k)) delete vault[k];
          }
        } else if (body.clear && typeof body.clear === 'object') {
          for (const [k, v] of Object.entries(body.clear)) {
            if (v && allow.has(k)) delete vault[k];
          }
        }
        await writeVault(env, vault);
        const merged = await withVault(env);
        return respond({
          ok: true, version: W_VERSION, kv: !!merged.CAUDAL, originProtected: allowedList.length > 0, ai: aiProviders(merged),
          rollingBackups: !!merged.CAUDAL, openBanking: !!(merged.ENABLE_BANKING_APP_ID && merged.ENABLE_BANKING_PRIVATE_KEY),
          onchain: true, ohlcv: true, push: true, vaultLocked: !!merged.__vaultLocked, mirrors,
          credentialSources: credentialSources(env, merged),
          exchanges: Object.fromEntries(Object.entries(EXCHANGES).map(([k, x]) => [k, x.keys.every(n => merged[n])]))
        });
      }
      if (url.pathname === '/balances') {
        const effEnv = await getEffEnv();
        const exchanges = {}, errors = {};
        await Promise.all(Object.entries(EXCHANGES).filter(([, x]) => x.keys.every(n => effEnv[n])).map(async ([k, x]) => { try { exchanges[k] = await x.fn(effEnv); } catch (e) { errors[k] = e.message; } }));
        return respond({ exchanges, errors, ts: Date.now() });
      }
      if (url.pathname === '/push/key' || url.pathname === '/push' || url.pathname === '/push/test') {
        if (!env.CAUDAL) return respond({ error: 'Falta CAUDAL' }, 500);
        if (url.pathname === '/push/key') return respond({ key: (await vapidKeys(env)).pub });
        if (req.method !== 'POST') return respond({ error: 'Método no permitido' }, 405);
        const b = await readBoundedJSON(req, 64 * 1024);
        if (url.pathname === '/push') { const r = await pushSave(env, b); return respond(r, r.error ? 400 : 200); }
        const data = await sealGet(env, 'push:data'), dev = String(b.device || '');
        if (!data || !Object.hasOwn(data.devices || {}, dev)) return respond({ error: 'Este dispositivo no tiene los avisos activados.' }, 404);
        return await pushTo(env, data, [dev], { title: 'Avisos activados', body: 'Así te llegarán los avisos de Finanzas.', view: 'ajustes', tag: 'prueba' }) ? respond({ ok: true }) : respond({ error: 'El servicio de avisos del navegador no ha aceptado el envío.' }, 502);
      }
      if (url.pathname === '/history') return respond(await exchangeHistory(await getEffEnv(), url.searchParams.get('exchange') || ''));
      if (url.pathname === '/prices') return respond(await prices(url));
      if (url.pathname === '/hist') return respond(await hist(url));
      if (url.pathname === '/series') return respond(await series(url));
      if (url.pathname === '/ohlcv') return respond(await ohlcv(url));
      if (url.pathname === '/okx-rates') return respond(await okxPublicRates(await getEffEnv()));
      if (url.pathname === '/market') return respond(await market(url));
      if (url.pathname === '/onchain') return respond(await onchain(url));
      if (url.pathname === '/bank/aspsps') {
        const c = (url.searchParams.get('country') || 'ES').toUpperCase();
        return respond(await ebReq(await getEffEnv(), '/aspsps?country=' + encodeURIComponent(c)));
      }
      if (url.pathname === '/bank/auth' && req.method === 'POST') {
        const effEnv = await getEffEnv();
        const psuHeaders = ebPsuHeaders(req);
        const b = await readBoundedJSON(req, 64 * 1024);
        const redir = String(b.redirectUrl || '').trim();
        let redirUrl = null;
        try { redirUrl = new URL(redir); } catch (e) { }
        const redirOrigin = redirUrl ? redirUrl.origin.toLowerCase() : '';
        const redirOk = !!redirUrl && redirUrl.protocol === 'https:' && (!allowedList.length || allowedList.some(a => {
          try { return new URL(a).origin.toLowerCase() === redirOrigin; } catch (e) { return a.toLowerCase() === redirOrigin; }
        }));
        if (!redirOk) {
          return respond({ error: 'redirectUrl no permitida' }, 400);
        }
        const country = (b.country || 'ES').toUpperCase();
        const valid = await resolveEbValidUntil(effEnv, b.aspspName, country, +b.maxValidSec || 0, psuHeaders);
        const r = await ebReq(effEnv, '/auth', { method: 'POST', headers: psuHeaders, body: JSON.stringify({ access: { balances: true, transactions: true, valid_until: valid }, aspsp: { name: b.aspspName, country }, psu_type: 'personal', redirect_url: redir, state: b.state || String(Date.now()) }) });
        return respond(r);
      }
      if (url.pathname === '/bank/session' && req.method === 'POST') {
        const b = await readBoundedJSON(req, 64 * 1024);
        const ses = await ebReq(await getEffEnv(), '/sessions', { method: 'POST', headers: ebPsuHeaders(req), body: JSON.stringify({ code: b.code }) });
        if (ses && !ses.accounts?.length && Array.isArray(ses.accounts_data)) ses.accounts = ses.accounts_data;
        return respond(ses);
      }
      if (url.pathname === '/bank/sync' && req.method === 'POST') {
        const effEnv = await getEffEnv();
        const psuHeaders = ebPsuHeaders(req);
        const b = await readBoundedJSON(req, 256 * 1024), accounts = [], errors = [];
        await Promise.all((b.accounts || []).map(async acc => {
          try {
            const df = acc.dateFrom ?? b.dateFrom ?? '';
            const strat = acc.strategy || b.strategy || 'default';
            const [balSettled, txSettled] = await Promise.allSettled([
              ebReq(effEnv, '/accounts/' + encodeURIComponent(acc.uid) + '/balances', { headers: psuHeaders }),
              fetchEbTransactions(effEnv, acc.uid, df, strat, psuHeaders)
            ]);
            if (balSettled.status === 'rejected' && txSettled.status === 'rejected') {
              errors.push(acc.uid + ': ' + formatEbError(balSettled.reason));
              return;
            }
            const warnings = [];
            let bal = null, cur = acc.currency || 'EUR', balanceType = '', referenceDate = '';
            if (balSettled.status === 'fulfilled') {
              const firstBal = pickEnableBankingBalance(balSettled.value?.balances || []);
              bal = parseEbBalanceAmount(firstBal);
              cur = firstBal?.balance_amount?.currency || cur;
              balanceType = firstBal?.balance_type || '';
              referenceDate = firstBal?.reference_date || '';
            } else {
              warnings.push('Saldo: ' + formatEbError(balSettled.reason));
            }
            const rawTx = [];
            if (txSettled.status === 'fulfilled') {
              rawTx.push(...(txSettled.value?.raw || []));
              if (txSettled.value?.warnings?.length) warnings.push(...txSettled.value.warnings);
            } else {
              warnings.push('Movimientos: ' + formatEbError(txSettled.reason));
            }
            const seenBatch = new Set();
            const tx = rawTx
              .filter(t => {
                const st = String(t?.status || '').toUpperCase();
                return !st || st === 'BOOK';
              })
              .map(t => {
                const amt = +(t.transaction_amount && t.transaction_amount.amount || 0);
                const signed = t.credit_debit_indicator === 'DBIT' ? -Math.abs(amt) : t.credit_debit_indicator === 'CRDT' ? Math.abs(amt) : amt;
                const rem = Array.isArray(t.remittance_information) ? t.remittance_information : (t.remittance_information ? [t.remittance_information] : []);
                const desc = [...rem, t.creditor?.name, t.debtor?.name, t.additional_information].filter(Boolean).join(' · ') || 'Movimiento bancario';
                const rawAfter = t.balance_after_transaction?.amount;
                const balAfter = rawAfter != null && rawAfter !== '' && Number.isFinite(+rawAfter) ? +rawAfter : null;
                const bookDate = (t.booking_date || '').slice(0, 10);
                const txDate = (t.transaction_date || t.value_date || '').slice(0, 10);
                return { id: t.entry_reference || t.transaction_id || '', date: (bookDate || txDate || '').slice(0, 10), bookDate, txDate, desc, amount: signed, bal: balAfter, currency: (t.transaction_amount && t.transaction_amount.currency) || cur };
              }).filter(x => {
                if (!x.date || !Number.isFinite(x.amount)) return false;
                const key = x.id ? ('id:' + x.id) : ('k:' + x.date + '|' + x.amount + '|' + x.desc.slice(0, 60) + '|' + (x.bal ?? ''));
                if (seenBatch.has(key)) return false;
                seenBatch.add(key);
                return true;
              });
            accounts.push({ uid: acc.uid, bal, currency: cur, balanceType, referenceDate, tx, warnings });
          } catch (e) { errors.push(acc.uid + ': ' + formatEbError(e)); }
        }));
        return respond({ accounts, errors, ts: Date.now() });
      }
      if (url.pathname === '/ai' && req.method === 'POST') {
        const raw = await req.text();
        if (raw.length > 4500000) return respond({ error: 'Solicitud demasiado grande' }, 413);
        return respond(await askAI(await getEffEnv(), JSON.parse(raw)));
      }
      const bms = url.pathname.match(/^\/backups\/([a-f0-9]{20,64})\/(\d{1,20})$/);
      if (bms) {
        if (!env.CAUDAL) return respond({ error: 'Falta CAUDAL' }, 500);
        const rawBk = await env.CAUDAL.get('backup:' + bms[1] + ':' + bms[2]);
        return rawBk ? new Response(rawBk, { headers: { ...H, 'Content-Type': 'application/json' } }) : respond({ error: 'Copia no encontrada (404)' }, 404);
      }
      const bm = url.pathname.match(/^\/backups\/([a-f0-9]{20,64})$/);
      if (bm) {
        if (!env.CAUDAL) return respond({ error: 'Falta CAUDAL' }, 500);
        return respond({ items: await env.CAUDAL.get('backup-index:' + bm[1], 'json') || [] });
      }
      const m = url.pathname.match(/^\/sync\/([a-f0-9]{20,64})$/);
      if (m) {
        if (!env.CAUDAL) return respond({ error: 'Falta enlazar el espacio KV como CAUDAL.' }, 500);
        const key = 'sync:' + m[1];
        if (req.method === 'GET') { const v = await env.CAUDAL.get(key); return v ? new Response(v, { headers: { ...H, 'Content-Type': 'application/json' } }) : respond({ error: 'No hay copia (404)' }, 404); }
        if (req.method === 'PUT') {
          const body = await req.text(); if (body.length > 20e6) return respond({ error: 'Copia demasiado grande' }, 413);
          const o = JSON.parse(body); if (!o.data || !o.updated || typeof o.data !== 'string') return respond({ error: 'Copia no válida' }, 400);
          const ikey = 'backup-index:' + m[1];
          const [previousRaw, index] = await Promise.all([env.CAUDAL.get(key), env.CAUDAL.get(ikey, 'json')]); let previous = null; try { previous = previousRaw && JSON.parse(previousRaw); } catch (e) { }
          if (previous && o.baseUpdated != null && +o.baseUpdated !== +previous.updated) return respond({ error: 'Conflicto de sincronización: hay una versión más nueva.', currentUpdated: previous.updated, current: previous }, 409);
          if (previousRaw && previous && previous.updated) {
            // Copia de la versión anterior como mucho cada 6 h, o siempre que la nueva encoja mucho (posible borrado): así casi todas las subidas son 1 sola escritura
            const old = index || [];
            if (Date.now() - (old[0]?.saved || 0) > 6 * 3600e3 || body.length < previousRaw.length * 0.8) {
              await env.CAUDAL.put('backup:' + m[1] + ':' + previous.updated, previousRaw, { expirationTtl: 2592000 });
              await env.CAUDAL.put(ikey, JSON.stringify([{ updated: previous.updated, device: previous.device || '', saved: Date.now() }, ...old.filter(x => x.updated !== previous.updated)].slice(0, 10)));
            }
          }
          await env.CAUDAL.put(key, body); return respond({ ok: true, updated: o.updated });
        }
      }
      return respond({ error: 'Ruta desconocida' }, 404);
    } catch (e) { return respond({ error: e.name === 'AbortError' ? 'El servicio externo tardó demasiado.' : e.message }, e.name === 'AbortError' ? 504 : 500); }
  }
};
