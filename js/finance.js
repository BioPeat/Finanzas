// ===== Categorías, finanzas, cartera, derivados, análisis y fiscalidad España =====
"use strict";

const CATS = [
  ['nomina', 'Nómina', 'income', '--k-nomina'], ['ingresos', 'Otros ingresos', 'income', '--k-ingresos'], ['bizum_in', 'Bizum recibido', 'income', '--k-bizum_in'],
  ['super', 'Supermercado', 'expense', '--k-super'], ['restaurantes', 'Restaurantes y bares', 'expense', '--k-restaurantes'], ['transporte', 'Transporte', 'expense', '--k-transporte'],
  ['movilidad', 'Movilidad compartida', 'expense', '--k-movilidad'], ['combustible', 'Combustible', 'expense', '--k-combustible'], ['compras', 'Compras online', 'expense', '--k-compras'],
  ['salud', 'Salud y farmacia', 'expense', '--k-salud'], ['deporte', 'Deporte', 'expense', '--k-deporte'], ['cuidado', 'Cuidado personal', 'expense', '--k-cuidado'],
  ['ocio', 'Ocio y eventos', 'expense', '--k-ocio'], ['suscripciones', 'Suscripciones', 'expense', '--k-suscripciones'], ['hogar', 'Hogar y facturas', 'expense', '--k-hogar'],
  ['bizum_out', 'Bizum enviado', 'expense', '--k-bizum_out'], ['efectivo', 'Efectivo', 'expense', '--k-efectivo'], ['comisiones', 'Comisiones', 'expense', '--k-comisiones'],
  ['otros', 'Otros gastos', 'expense', '--k-otros'], ['inversion', 'Inversión (a exchanges o brokers)', 'internal', '--k-inversion'], ['interno', 'Entre tus cuentas', 'internal', '--k-interno']
].map(([id, name, kind, color]) => ({ id, name, kind, color }));

const CAT_MAP = new Map(CATS.map(c => [c.id, c]));
const CAT_OTROS = CAT_MAP.get('otros');
const catById = id => CAT_MAP.get(id) || CAT_OTROS;

// Cachés persistentes entre renders (solo activas dentro de beginCalcBatch/endCalcBatch; fuera del lote siempre se calcula fresco).
// calcMemo: depende de precios. txMemo: solo de movimientos, cuentas y saldos; sobrevive a los tics de precio.
let _calcBatchDepth = 0, _calcCache = Object.create(null), _txCache = Object.create(null), _calcStateRef = null, _calcStateUpd = -1, _calcDay = '';
function beginCalcBatch() {
  if (++_calcBatchDepth > 1) return;
  const day = today();
  if (_calcStateRef === state && _calcStateUpd === state.updated && _calcDay === day) return;
  invalidateCalcCache(); _calcStateRef = state; _calcStateUpd = state.updated; _calcDay = day;
}
function endCalcBatch() { if (_calcBatchDepth > 0) _calcBatchDepth--; }
function invalidateCalcCache() { _calcCache = Object.create(null); _txCache = Object.create(null); _calcStateUpd = -1; }
function invalidatePriceCache(prev = state.updated) {
  _calcCache = Object.create(null);
  if (_calcStateRef === state && _calcStateUpd === prev) _calcStateUpd = state.updated;
}
function calcMemo(key, fn, cache = _calcCache) {
  if (!_calcBatchDepth) return fn();
  return key in cache ? cache[key] : (cache[key] = fn());
}
const txMemo = (key, fn) => calcMemo(key, fn, _txCache);
// Lo que convierte cuentas en otra divisa depende también del cambio; con todo en euros basta con los movimientos
const fxMemo = (key, fn) => calcMemo(key, fn, state.accounts.some(a => (a.currency || 'EUR').toUpperCase() !== 'EUR') ? _calcCache : _txCache);
const dayMs = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
// Movimientos agrupados una sola vez por mes y por cuenta. «flow» deja fuera los traspasos internos.
function txIndex() {
  return txMemo('txi', () => {
    const month = new Map(), flow = new Map(), acc = new Map(), accLast = new Map();
    let first = '', last = '';
    for (let i = 0, list = state.tx, len = list.length; i < len; i++) {
      const t = list[i], d = t.date || '', m = monthKey(d);
      let a = month.get(m); if (a) a.push(t); else month.set(m, [t]);
      if (!isInternal(t)) { a = flow.get(m); if (a) a.push(t); else flow.set(m, [t]); }
      a = acc.get(t.acc); if (a) a.push(t); else acc.set(t.acc, [t]);
      if (d) {
        if (!first || d < first) first = d;
        if (d > last) last = d;
        const al = accLast.get(t.acc); if (!al || d > al) accLast.set(t.acc, d);
      }
    }
    return { month, flow, acc, accLast, first, last };
  });
}
const flowOf = m => txIndex().flow.get(m) || [];
const byDateDesc = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (a.ord ?? 0) - (b.ord ?? 0);
const txByDate = () => txMemo('txd', () => state.tx.slice().sort(byDateDesc));
function topTx(n) {
  return txMemo('topTx:' + n, () => {
    if ('txd' in _txCache) return _txCache.txd.slice(0, n);
    const out = [];
    for (let i = 0, list = state.tx, len = list.length; i < len; i++) {
      const t = list[i];
      if (out.length < n || byDateDesc(t, out[out.length - 1]) < 0) {
        let j = out.length;
        while (j > 0 && byDateDesc(t, out[j - 1]) < 0) j--;
        out.splice(j, 0, t);
        if (out.length > n) out.pop();
      }
    }
    return out;
  });
}
const accTxAsc = id => txMemo('txa:' + id, () => (txIndex().acc.get(id) || []).slice().sort((a, b) => -byDateDesc(a, b)));

const RULES_BASE = [
  [/N[OÓ]MINA|TR NOMINA|PAGO DE N[OÓ]MINA/, 'nomina'],
  [/BINANCE|KRAKEN|KUCOIN|COINBASE|BITPANDA|BIT2ME|MYINVESTOR|TRADE REPUBLIC|INDEXA|DEGIRO|INTERACTIVE BROKERS|OKX|OKEX|OKGROUP|AUX CAYES|OKCOIN|BYBIT|PAYWARD|CLEAR JUNCTION|BANKING CIRCLE|OPENPAYD|BIFINITY|TRANSACTIVE|FORIS|CRYPTO\.COM|NEXO|LEDGER|SCALABLE|XTB|ETORO|LIGHTYEAR|FREEDOM24/, 'inversion'],
  [/TRASPASO|TRANSFERENCIA (?:INMEDIATA )?A FAVOR DE .*(PROPIA|MISMO TITULAR)|REVOLUT/, 'interno'],
  [/^BIZUM DE/, 'bizum_in'], [/^BIZUM A FAVOR/, 'bizum_out'],
  [/MERCADONA|CARREFOUR|\bDIA\b|LIDL|ALDI|ALCAMPO|EROSKI|HIPERCOR|AHORRAMAS|CONSUM|SUPERCOR|MAXIMA CHINA|ALIMENTACI/, 'super'],
  [/FARMACI|IHERB|DENTAL|CLINICA|HOSPITAL|OPTICA|SANITAS|ADESLAS/, 'salud'],
  [/REPSOL|WAYLET|SHELL|CEPSA|GALP|\bBP\b|GASOLINER|PETRONOR|PLENOIL|BALLENOIL/, 'combustible'],
  [/FREE2MOVE|WIB |VOLTIO|MOVILIDAD MMD|ACCIONA|LIME|BOLT|CABIFY|UBER|SHARE NOW|ZITY|GOTO|EMOV|YEGO|COOLTRA/, 'movilidad'],
  [/RENFE|METRO|EMT|CRTM|ALSA|IBERIA|VUELING|RYANAIR|AENA|PARKING|PEAJE|TAXI/, 'transporte'],
  [/AMAZON|PAY\.AMAZON|ALIEXPRESS|SHEIN|ZALANDO|EBAY|TEMU|PCCOMPONENTES|EL CORTE INGLES/, 'compras'],
  [/GIMNASIO|DEPORTIV|BASIC.?FIT|DECATHLON|PADEL|FITNESS|MCFIT|VIVAGYM|ALTAFIT/, 'deporte'],
  [/PELUQU|BARBER|ESTETICA/, 'cuidado'],
  [/NETFLIX|SPOTIFY|HBO|DISNEY|PRIME VIDEO|APPLE\.COM|GOOGLE \*|YOUTUBE|DAZN|MOVISTAR\+|CHATGPT|OPENAI|ICLOUD|CLAUDE/, 'suscripciones'],
  [/IBERDROLA|ENDESA|NATURGY|HOLALUZ|VODAFONE|ORANGE|MOVISTAR|DIGI|JAZZTEL|MASMOVIL|SIMYO|CANAL DE ISABEL|ALQUILER|COMUNIDAD/, 'hogar'],
  [/RESTAUR|BAR |CAFE|CAFETER|BURGER|MCDONALD|TELEPIZZA|GLOVO|JUST EAT|UBER EATS|DOMINO|KFC|STARBUCKS|TABERNA|CERVECER/, 'restaurantes'],
  [/ENTRADAS|TICKETMASTER|CINE|TEATRO|CONCIERTO|STEAM|PLAYSTATION|XBOX/, 'ocio'],
  [/CAJERO|REINTEGRO|DISPOSICI[OÓ]N/, 'efectivo'],
  [/COMISI[OÓ]N|MANTENIMIENTO|CUOTA TARJETA/, 'comisiones']
];

const _merchantCache = new Map();
function merchantOf(desc) {
  const key = String(desc || '');
  const hit = _merchantCache.get(key);
  if (hit !== undefined) return hit;
  const d = key.toUpperCase().replace(/\s+/g, ' ').trim(); let m, res;
  if ((m = d.match(/^BIZUM (?:A FAVOR DE|DE) (.+?)(?: CONCEPTO|$)/))) res = 'BIZUM ' + m[1].trim();
  else if ((m = d.match(/^(?:COMPRA(?: INTERNET)? EN|COMPRA|PAGO M[OÓ]VIL EN|PAGO CON TARJETA EN|PAGO EN) (.+?)(?:,|$)/))) res = m[1].replace(/\*.*$/, '').replace(/\s\d{4,}.*$/, '').trim();
  else if ((m = d.match(/^RECIBO (.+?)(?: N[ºO] RECIBO|,|$)/))) res = m[1].trim();
  else if ((m = d.match(/^TRANSFERENCIA (?:INMEDIATA |SEPA |NACIONAL |RECIBIDA |EMITIDA )?(?:DE|A FAVOR DE) (.+?)(?:,? CONCEPTO|,|$)/))) res = m[1].trim();
  else res = d.split(/[,*]/)[0].slice(0, 40).trim();
  if (_merchantCache.size > 8000) _merchantCache.clear();
  _merchantCache.set(key, res);
  return res;
}
function fmtMerchant(s) {
  return String(s || '').toLowerCase().replace(/(^|[\s/-])\S/g, c => c.toUpperCase());
}
function fmtFreq(days) {
  const d = +days || 30;
  if (d >= 27 && d <= 32) return 'Mensual';
  if (d >= 6 && d <= 8) return 'Semanal';
  if (d >= 13 && d <= 16) return 'Quincenal';
  if (d >= 85 && d <= 95) return 'Trimestral';
  if (d >= 360 && d <= 370) return 'Anual';
  return 'Cada ' + d + ' días';
}
const INIT_FAST_RE = /inicial|apertura/i;
const INIT_ADJUST_RE = /(?:AJUSTE|SALDO)\s+INICIAL|APERTURA\s+DE\s+CUENTA|REGULARIZACI[OÓ]N\s+INICIAL/i;
// ===== Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso =====
const normName = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function ownNames() {
  return txMemo('ownNames', () => {
    const raw = String(state.settings.ownNames || '').split(/[;,\n]/);
    for (const a of state.accounts) if (a.holder) raw.push(a.holder);
    return [...new Set(raw.map(normName).filter(n => n.length >= 6))];
  });
}
// Contraparte de una transferencia enviada o recibida («A FAVOR DE X» / «DE X»)
function transferParty(desc) {
  const d = String(desc || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const m = d.match(/^TRANSFERENCIA (?:INMEDIATA |SEPA |NACIONAL |RECIBIDA |EMITIDA )?(?:A FAVOR DE|DE) (.+?)(?:,? CONCEPTO|,|$)/);
  return m ? m[1].trim() : '';
}
function sameOwner(party, n) {
  if (!party || !n) return false;
  if (party === n || party.startsWith(n + ' ') || n.startsWith(party + ' ')) return true;
  const words = n.split(' ').filter(w => w.length > 2);
  return words.length >= 2 && words.every(w => party.split(' ').includes(w));
}
function isSelfTransfer(t) {
  const party = normName(transferParty(t?.desc));
  return !!party && ownNames().some(n => sameOwner(party, n));
}
function categorize(t) {
  const d = String(t.desc || '').toUpperCase(), mer = merchantOf(t.desc);
  if (INIT_ADJUST_RE.test(d)) return 'interno';
  for (const r of state.rules) if (r.match && (mer === r.match || d.includes(r.match))) return r.cat;
  if (isSelfTransfer(t)) return 'interno';
  if (/INGRESO EN CAJERO|INGRESO EN EFECTIVO/.test(d)) return 'ingresos';
  for (const [re, c] of RULES_BASE) if (re.test(d)) { if (c === 'inversion' || c === 'interno' || (catById(c).kind === 'expense' && t.amount < 0) || (catById(c).kind === 'income' && t.amount > 0)) return c; }
  if (/^TRANSFERENCIA DE/.test(d)) return 'ingresos';
  return t.amount > 0 ? 'ingresos' : 'otros';
}
const isInternal = t => {
  if (!t) return false;
  if (t.cat === 'interno' || CAT_MAP.get(t.cat)?.kind === 'internal') return true;
  const d = t.desc;
  return !!(d && INIT_FAST_RE.test(d) && INIT_ADJUST_RE.test(d));
};
function reapplyRules() {
  let n = 0;
  for (const t of state.tx) {
    if (t.cat !== 'otros' && !(t.cat === 'ingresos' && isSelfTransfer(t))) continue;
    const next = categorize(t);
    if (next && next !== t.cat && next !== 'otros') { t.cat = next; n++; }
  }
  return n;
}

// Beneficiarios de transferencias que aún cuentan como gasto u otros ingresos (para preguntar «¿eres tú?»)
function selfTransferCandidates(m) {
  return txMemo('selfXfer:' + (m || ''), () => {
    const by = {}, own = ownNames(), skip = new Set(String(state.settings.notOwnNames || '').split('|').filter(Boolean));
    const list = m ? (txIndex().month.get(m) || []) : state.tx;
    for (let i = 0, len = list.length; i < len; i++) {
      const t = list[i];
      if (t.amount >= 0 || t.cat !== 'otros' || isInternal(t)) continue;
      const party = transferParty(t.desc); if (!party) continue;
      const k = normName(party); if (!k || skip.has(k) || own.some(n => sameOwner(k, n))) continue;
      const x = by[k] = by[k] || { name: party, key: k, total: 0, n: 0 };
      x.total -= t.amount; x.n++;
    }
    return Object.values(by).sort((a, b) => b.total - a.total);
  });
}
// ===== Activos, divisas y normalización =====
const FIAT = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'TRY', 'BRL', 'ARS', 'MXN', 'PLN', 'SEK', 'NOK', 'DKK', 'HUF', 'CZK', 'THB', 'MAD', 'AED', 'HKD', 'SGD', 'NZD', 'ILS', 'ZAR', 'ISK'];
const STABLE = ['USDT', 'USDC', 'FDUSD', 'BUSD', 'DAI', 'TUSD', 'USDP', 'PYUSD', 'USDE', 'EURC', 'EURI', 'EURT', 'USD1'];
const EUR_STABLE = ['EURC', 'EURI', 'EURT'];
const CLASS_NAMES = { cash: 'Efectivo y cuentas', crypto: 'Cripto', stable: 'Stablecoins', etf: 'ETF', fund: 'Fondos', stock: 'Acciones', index: 'Índices', bond: 'Renta fija', deriv: 'Derivados', other: 'Otros' };
const KIND_NAMES = { bank: 'Banco', exchange: 'Exchange', broker: 'Bróker / fondos', wallet: 'Monedero / On-chain', cash: 'Efectivo' };

const ASSET_ALIAS = { XXBT: 'BTC', XBT: 'BTC', XETH: 'ETH', XXRP: 'XRP', XLTC: 'LTC', XXLM: 'XLM', XXDG: 'DOGE', XDG: 'DOGE', XETC: 'ETC', XXMR: 'XMR', XZEC: 'ZEC', ZEUR: 'EUR', ZUSD: 'USD', ZGBP: 'GBP', ZJPY: 'JPY', ZCAD: 'CAD', ETH2: 'ETH' };
function normAsset(a) {
  let s = String(a || '').toUpperCase().trim().replace(/\.(S|M|F|B|P)$/, '').replace(/^LD(?=[A-Z]{2,})/, '');
  return ASSET_ALIAS[s] || s;
}
function baseSym(instr) {
  let s = String(instr || '').toUpperCase().replace(/^(PF_|PI_|FI_)/, '').replace(/[-/_]/g, '');
  s = s.replace(/(USDTM|USDM|USDT|USDC|EUR|USD|PERP|\d{6})$/, '');
  if (s === 'XBT' || s === 'XXBT') return 'BTC';
  if (s === 'XETH') return 'ETH';
  return normAsset(s || instr);
}
function ensureAsset(sym) { if (!sym || state.assets[sym]) return; state.assets[sym] = { cls: FIAT.includes(sym) ? 'fiat' : STABLE.includes(sym) ? 'stable' : 'crypto' }; }
const assetCls = sym => FIAT.includes(sym) ? 'fiat' : state.assets[sym]?.cls || (STABLE.includes(sym) ? 'stable' : 'crypto');
function fx(cur) { if (cur === 'EUR') return 1; if (cur === 'USD') return state.prices.EURUSD?.rate || state.prices.EURUSD?.eur || 1.08; return state.prices['EUR' + cur]?.rate || 0; }
function priceEUR(sym) {
  if (sym === 'EUR' || EUR_STABLE.includes(sym)) return 1;
  if (FIAT.includes(sym)) { const r = fx(sym); return r ? 1 / r : 0; }
  return state.prices[sym]?.eur || 0;
}
function txEur(t) {
  const cur = (accById(t.acc)?.currency || 'EUR').toUpperCase();
  if (cur === 'EUR') return +t.amount || 0;
  const r = cur === 'USD' ? (state.prices.EURUSD?.rate || state.prices.EURUSD?.eur || 0) : (state.prices['EUR' + cur]?.rate || 0);
  return r > 0 ? (+t.amount || 0) / r : null;
}
const isCryptoish = s => { const c = assetCls(s); return c === 'crypto' || c === 'stable'; };
const isIndexSym = s => state.assets[s]?.cls === 'index' || /^\^/.test(String(s || '')) || /=F$|=X$/i.test(String(s || ''));
function fmtAssetPrice(sym, eur) {
  const p = state.prices[sym];
  if (isIndexSym(sym) && p?.raw) {
    const isFx = /=X$/i.test(String(sym || ''));
    return '<span class="money num">' + nf(p.raw, isFx ? 4 : 2) + (isFx ? '' : ' pts') + '</span>';
  }
  return eur ? money(eur, { d: eur < 1 ? 4 : 2 }) : '—';
}
function trackedAssets() {
  const s = new Set(['BTC', 'ETH', 'SOL']);
  for (const r of positionRows()) if (r.asset !== 'EUR') s.add(r.asset);
  for (const d of state.derivs) if (d.markSym) s.add(d.markSym);
  for (const p of state.apiDerivs || []) if (p.symbol) s.add(baseSym(p.symbol));
  for (const k of Object.keys(state.watchlist || {})) s.add(k);
  return [...s];
}

// ===== Cartera, saldos y derivados en tiempo real =====
function bankBalance(a) {
  return txMemo('bb:' + a.id, () => {
    if (a.ebUid && a.useApi !== false) {
      const cur = a.currency || 'EUR', apiVal = state.apiBal?.[a.id]?.assets?.[cur];
      if (apiVal != null && isFinite(apiVal)) return +apiVal;
      if (a.ebBal != null && isFinite(a.ebBal)) return +a.ebBal;
    }
    const txs = txIndex().acc.get(a.id);
    if (!txs || !txs.length) return +a.manualBal || 0;
    let best = null, bestIdx = -1;
    for (let i = 0, len = txs.length; i < len; i++) {
      const t = txs[i];
      if (t.bal != null && isFinite(t.bal) && (!best || byDateDesc(t, best) <= 0)) { best = t; bestIdx = i; }
    }
    if (!best) {
      let tot = +a.manualBal || 0;
      for (let i = 0, len = txs.length; i < len; i++) tot += (+txs[i].amount || 0);
      return tot;
    }
    let tot = best.bal;
    for (let i = 0, len = txs.length; i < len; i++) {
      if (i === bestIdx) continue;
      const c = byDateDesc(txs[i], best);
      if (c < 0 || (c === 0 && i > bestIdx)) tot += (+txs[i].amount || 0);
    }
    return tot;
  });
}
function positionRows() {
  return calcMemo('posRows', () => {
    const rows = [];
    let ledgerByAcc = null;
    for (const a of state.accounts) {
      if (a.kind === 'bank' || a.kind === 'cash') { rows.push({ acc: a.id, asset: a.currency || 'EUR', qty: bankBalance(a), bank: true }); continue; }
      const api = state.apiBal[a.id]; let q;
      if (api && api.assets && a.useApi !== false) q = api.assets;
      else {
        if (!ledgerByAcc) {
          ledgerByAcc = new Map();
          for (let i = 0, list = state.ledger, len = list.length; i < len; i++) {
            const l = list[i]; let m = ledgerByAcc.get(l.acc);
            if (!m) ledgerByAcc.set(l.acc, m = Object.create(null));
            m[l.asset] = (m[l.asset] || 0) + l.change;
          }
        }
        q = ledgerByAcc.get(a.id) || {};
      }
      for (const [asset, qty] of Object.entries(q)) if (Math.abs(qty) > 1e-9) rows.push({ acc: a.id, asset, qty });
    }
    for (const r of rows) { const p = priceEUR(r.asset); r.eur = r.qty * p; r.isDebt = r.qty < 0; r.priced = !!p || r.asset === 'EUR'; const c = assetCls(r.asset); r.cls = c === 'fiat' ? 'cash' : c; }
    return rows;
  });
}
function accValue(a, rows) {
  let s = 0;
  for (let i = 0, len = rows.length; i < len; i++) if (rows[i].acc === a.id) s += rows[i].eur;
  return s;
}

function derivRows() {
  return calcMemo('derivRows', () => {
  const out = [], usdFx = fx('USD') || 1.08;
  const calc = (size, entry, mark, side, lev, marginIn, liq, quote, pnlFallback = null) => {
    const dir = side === 'short' ? -1 : 1, qDiv = quote === 'EUR' ? 1 : usdFx;
    const pnl = (mark && entry) ? (mark - entry) * size * dir : (pnlFallback ?? 0);
    const pnlEUR = pnl / qDiv, notional = Math.abs(size) * (mark || entry || 0);
    const margin = +marginIn || (lev ? notional / lev : 0), marginEUR = margin / qDiv, notionalEUR = notional / qDiv;
    const liqDistPct = (liq && mark) ? ((dir > 0 ? (mark - liq) : (liq - mark)) / mark * 100) : null;
    const riskLevel = liqDistPct == null ? 'none' : liqDistPct < 8 ? 'danger' : liqDistPct < 18 ? 'warn' : 'ok';
    return { pnl, pnlEUR, margin, marginEUR, notionalEUR, roiPct: marginEUR > 0 ? (pnlEUR / marginEUR * 100) : null, liq, liqDistPct, riskLevel };
  };
  for (const d of state.derivs) {
    if (d.closeDate) continue;
    const sym = d.markSym || baseSym(d.instr), liveUsd = d.quote === 'EUR' ? priceEUR(sym) : state.prices[sym]?.usd;
    const mark = (d.markSym && liveUsd) ? liveUsd : (+d.mark || liveUsd || d.entry || 0);
    const dir = d.side === 'short' ? -1 : 1;
    const liq = +d.liq || (d.lev && d.lev > 1 ? (dir > 0 ? d.entry * (1 - 0.9 / d.lev) : d.entry * (1 + 0.9 / d.lev)) : null);
    out.push({ ...d, markSym: sym, mark, ...calc(d.size, d.entry, mark, d.side, d.lev, d.margin, liq, d.quote, 0), api: false });
  }
  for (const p of state.apiDerivs || []) {
    const sym = baseSym(p.symbol), side = p.side || (p.amt < 0 ? 'short' : 'long'), size = Math.abs(+p.amt || 0);
    const liveUsd = state.prices[sym]?.usd;
    const mark = (liveUsd && p.mark && Math.abs(liveUsd - p.mark) / Math.max(1, p.mark) < 0.25) ? liveUsd : (+p.mark || liveUsd || +p.entry || 0);
    const quote = p.quote || 'USD', entry = +p.entry || 0, lev = +p.lev || null;
    out.push({ id: p.id || ('api_' + p.symbol), instr: p.symbol, markSym: sym, type: p.type || 'perpetuo', side, size, entry, mark, lev, ...calc(size, entry, mark, side, lev, p.margin, +p.liq || null, quote, +p.pnl || 0), api: true, acc: p.acc, exchange: p.exchange || accById(p.acc)?.api || '', inBalance: true, funding: +p.funding || 0, quote });
  }
  let cbCache = null;
  const mmrBuf = Math.min(0.4, Math.max(0.01, (+(state.strategy?.cfg?.mmrBufferPct ?? 5) || 5) / 100));
  for (const a of state.accounts) {
    const mgn = state.apiMargin?.[a.id];
    if (!mgn) continue;
    const details = mgn.details || [];
    const liabDet = details.filter(d => (FIAT.includes(d.ccy) || STABLE.includes(d.ccy)) && (+d.liab || 0) > 0);
    const debtUsd = liabDet.length ? sum(liabDet.map(d => +d.liab || 0)) : Object.values(mgn.liabs || {}).reduce((s, l) => s + (+l.liab || 0), 0);
    if (debtUsd <= 1) continue;
    const balAssets = state.apiBal?.[a.id]?.assets || {};
    const riskDets = details.filter(d => !FIAT.includes(d.ccy) && !STABLE.includes(d.ccy) && (+d.eq || +d.cashBal || 0) > 1e-6);
    let sym = riskDets[0]?.ccy || (a.api === 'okx_eth' ? 'ETH' : '');
    let qty = riskDets[0] ? Math.max(0, +riskDets[0].eq || +riskDets[0].cashBal || 0) : 0;
    if (!sym || qty <= 0) {
      const cands = Object.entries(balAssets).filter(([k, v]) => !FIAT.includes(k) && !STABLE.includes(k) && +v > 1e-6).sort((x, y) => (+y[1] * priceEUR(y[0])) - (+x[1] * priceEUR(x[0])));
      if (cands.length) { sym = cands[0][0]; qty = +cands[0][1]; }
    }
    if (!sym || qty <= 0) continue;
    if (out.some(r => r.acc === a.id && r.type === 'margen' && r.markSym === sym)) continue;
    const stableDetCash = sum(details.filter(d => STABLE.includes(d.ccy) && (+d.cashBal || 0) > 0).map(d => +d.cashBal || 0));
    const stableCash = stableDetCash > 0 ? stableDetCash : (Math.max(0, +balAssets.USDC || 0) + Math.max(0, +balAssets.USDT || 0));
    const netDebtUsd = Math.max(0, debtUsd - stableCash);
    const mark = state.prices[sym]?.usd || (priceEUR(sym) ? priceEUR(sym) * usdFx : 0);
    const notionalUsd = qty * mark;
    const equityUsd = notionalUsd > 0 ? Math.max(0, notionalUsd + stableCash - debtUsd) : (mgn.totalEq > 0 ? +mgn.totalEq : 0);
    const marginEUR = equityUsd / usdFx;
    const notionalEUR = notionalUsd / usdFx;
    const lev = equityUsd > 0 && notionalUsd > 0 ? +(notionalUsd / equityUsd).toFixed(2) : 1;
    if (!cbCache) cbCache = costBasis();
    const cb = cbCache[sym];
    const cfgEntry = sym === (state.strategy?.cfg?.activeAsset || 'BTC') ? (+state.strategy?.cfg?.entryPriceUsd || 0) : 0;
    const hasRealCost = cfgEntry > 0 || (cb && cb.qty > 0 && cb.cost > 0);
    const entry = cfgEntry > 0 ? cfgEntry : (cb && cb.qty > 0 && cb.cost > 0 ? (cb.cost / cb.qty) * usdFx : mark);
    const pnl = (entry > 0 && mark > 0) ? (mark - entry) * qty : 0;
    const pnlEUR = pnl / usdFx;
    const liq = (qty > 0 && netDebtUsd > 0) ? (netDebtUsd / (qty * (1 - mmrBuf))) : null;
    const liqDistPct = (liq && mark > 0) ? ((mark - liq) / mark) * 100 : null;
    const riskLevel = liqDistPct == null ? 'none' : liqDistPct < 10 ? 'danger' : liqDistPct < 20 ? 'warn' : 'ok';
    out.push({
      id: 'mgn_' + a.id + '_' + sym,
      instr: sym + '/USDC',
      markSym: sym,
      type: 'margen',
      side: 'long',
      size: qty,
      entry,
      entryEstimated: !hasRealCost,
      mark,
      lev,
      margin: equityUsd,
      marginEUR,
      notionalEUR,
      pnl,
      pnlEUR,
      roiPct: marginEUR > 0 && hasRealCost ? (pnlEUR / marginEUR) * 100 : null,
      api: true,
      isSpotMargin: true,
      acc: a.id,
      exchange: a.api || '',
      inBalance: true,
      liq,
      liqDistPct,
      riskLevel,
      debtUsd: netDebtUsd,
      mgnRatio: mgn.mgnRatio ?? null,
      borrowApr: mgn.borrowRateUsdc ?? null,
      funding: 0,
      quote: 'USD'
    });
  }
  return out;
  });
}
function derivSummary() {
  return calcMemo('derivSum', () => {
    const rows = derivRows();
    let totalPnlEUR = 0, totalMarginEUR = 0, equityEUR = 0, manualEquityEUR = 0, grossNotionalEUR = 0, netExposureEUR = 0, minLiqDist = null, atRiskCount = 0;
    for (let i = 0, len = rows.length; i < len; i++) {
      const d = rows[i];
      totalPnlEUR += d.pnlEUR;
      totalMarginEUR += d.marginEUR;
      equityEUR += d.marginEUR + (d.isSpotMargin ? 0 : d.pnlEUR);
      if (!d.inBalance) manualEquityEUR += (+d.marginEUR || 0) + d.pnlEUR;
      grossNotionalEUR += d.notionalEUR;
      netExposureEUR += d.notionalEUR * (d.side === 'short' ? -1 : 1);
      if (d.liqDistPct != null && isFinite(d.liqDistPct) && (minLiqDist === null || d.liqDistPct < minLiqDist)) minLiqDist = d.liqDistPct;
      if (d.riskLevel === 'danger' || d.riskLevel === 'warn') atRiskCount++;
    }
    return { count: rows.length, totalPnlEUR, totalMarginEUR, equityEUR, manualEquityEUR, grossNotionalEUR, netExposureEUR, minLiqDist, atRiskCount };
  });
}

function netWorth() {
  return calcMemo('netWorth', () => {
    const rows = positionRows(), parts = {};
    for (const r of rows) parts[r.cls] = (parts[r.cls] || 0) + r.eur;
    const dv = sum(derivRows().filter(d => !d.inBalance).map(d => (+d.marginEUR || 0) + d.pnlEUR));
    if (dv) parts.deriv = (parts.deriv || 0) + dv;
    return { total: sum(Object.values(parts)), parts, rows, unpriced: rows.filter(r => !r.priced && Math.abs(r.qty) > 0) };
  });
}
function investmentSummary() {
  return calcMemo('invSum', () => {
    const rows = positionRows().filter(r => !r.bank), value = sum(rows.map(r => r.eur)), by = {};
    for (const r of rows) { const x = by[r.asset] = by[r.asset] || { qty: 0, eur: 0 }; x.qty += r.qty; x.eur += r.eur; }
    const cb = costBasis(), parts = []; let covered = 0, cost = 0, day = 0;
    for (const [asset, x] of Object.entries(by)) {
      const p = state.prices[asset]; if (p && p.chg != null) day += x.eur - x.eur / (1 + p.chg / 100);
      const c = cb[asset]; if (!c || c.missing || !c.qty || !priceEUR(asset) || Math.abs(c.qty - x.qty) > Math.max(Math.abs(x.qty) * 0.05, 1e-8)) continue;
      const proportional = c.cost * (x.qty / c.qty); covered += x.eur; cost += proportional;
      parts.push({ asset, value: x.eur, cost: proportional, gain: x.eur - proportional });
    }
    const gain = covered - cost, pctGain = cost > 0 ? gain / cost * 100 : null;
    return { value, day, covered, cost, gain, pct: pctGain, coverage: value > 0 ? covered / value * 100 : 0, parts };
  });
}
function snapshot() {
  if (!state.accounts.length) return;
  beginCalcBatch(); let nw; try { nw = netWorth(); } finally { endCalcBatch(); }
  const d = today(), prev = state.snaps[d];
  const v = { total: round(nw.total), ...Object.fromEntries(Object.entries(nw.parts).map(([k, x]) => [k, round(x)])) };
  if (!prev || JSON.stringify({ ...prev, _m: 0 }) !== JSON.stringify({ ...v, _m: 0 })) { state.snaps[d] = { ...v, _m: Date.now() }; saveQuiet(); }
}
function bankHistory(days = 365) {
  const full = fxMemo('bhFull', () => {
    const end = today(), old = txIndex().first, first = old && old < end ? old : end;
    const start = addDays(first, -1), allDays = [];
    for (const curD = new Date(start + 'T12:00:00'); ; curD.setDate(curD.getDate() + 1)) {
      const ds = localDate(curD);
      allDays.push(ds);
      if (ds >= end) break;
    }
    const vals = new Array(allDays.length).fill(0);
    for (const a of state.accounts) {
      if (a.kind !== 'bank') continue;
      const rate = priceEUR((a.currency || 'EUR').toUpperCase());
      const list = txIndex().acc.get(a.id) || [], daySum = Object.create(null);
      for (let i = 0, len = list.length; i < len; i++) {
        const d = list[i].date;
        daySum[d] = (daySum[d] || 0) + list[i].amount;
      }
      const dates = Object.keys(daySum).sort(), ends = Object.create(null);
      let bal = bankBalance(a);
      for (let i = dates.length - 1; i >= 0; i--) { const d = dates[i]; ends[d] = bal; bal -= daySum[d]; }
      let cur = bal;
      for (let i = 0, len = allDays.length; i < len; i++) {
        const d = allDays[i];
        if (d in ends) cur = ends[d];
        vals[i] += cur * rate;
      }
    }
    return { days: allDays, vals };
  });
  return fxMemo('bh:' + days, () => {
    const since = addDays(today(), -days), out = Object.create(null);
    const { days: ds, vals } = full;
    for (let i = 0, len = ds.length; i < len; i++) if (ds[i] >= since) out[ds[i]] = vals[i];
    return out;
  });
}
function reliableHistory(points) {
  const pts = points.filter(x => x && x[0] && Number.isFinite(+x[1])).map(x => [x[0], +x[1]]);
  if (pts.length < 2) return pts;
  let cut = 0;
  for (let i = 1; i < Math.min(pts.length, 8); i++) {
    const prev = Math.abs(pts[i - 1][1]), now = Math.abs(pts[i][1]), jump = Math.abs(pts[i][1] - pts[i - 1][1]);
    if (now >= 100 && prev <= Math.max(5, now * 0.025) && jump >= now * 0.90) cut = i;
    else if (cut) break;
  }
  return pts.slice(cut);
}
const sortedSnapDates = () => calcMemo('snapDates', () => Object.keys(state.snaps).sort());
function netSeries(days) {
  return calcMemo('ns:' + days, () => {
    const since = addDays(today(), -days), snapDates = sortedSnapDates();
    if (snapDates.length >= 2) {
      const inWin = snapDates.filter(d => d >= since);
      const anchor = snapDates.filter(d => d < since).at(-1);
      const dates = inWin.length >= 2 ? inWin : [...(anchor ? [anchor] : []), ...inWin];
      const pts = dates.map(d => [d, +state.snaps[d].total || 0]);
      return { pts: reliableHistory(pts), src: 'snap' };
    }
    const nw = netWorth(), b = bankHistory(days), bankNow = sum(nw.rows.filter(r => r.bank).map(r => r.eur)), nonBank = nw.total - bankNow;
    const pts = Object.keys(b).sort().map(d => [d, b[d] + nonBank]).filter((p, i, a) => i % Math.max(1, Math.floor(a.length / 120)) === 0 || i === a.length - 1);
    return { pts: reliableHistory(pts), src: 'bank' };
  });
}
function changeWindow(days) {
  return calcMemo('cw:' + days, () => {
    const ns = calcMemo('ns3650ms', () => {
      const pts = netSeries(3650).pts;
      return { pts, ms: pts.map(p => dayMs(p[0])) };
    });
    const { pts, ms } = ns; if (pts.length < 2) return null;
    const lastIdx = pts.length - 1, end = pts[lastIdx][1], targetMs = ms[lastIdx] - days * 864e5;
    let best = null, bestDiff = Infinity;
    for (let i = 0; i < lastIdx; i++) {
      const diff = Math.abs(ms[i] - targetMs);
      if (diff < bestDiff) { bestDiff = diff; best = pts[i]; }
    }
    const maxGapDays = days <= 1 ? 2 : Math.max(4, Math.round(days * 0.5));
    if (!best || bestDiff / 864e5 > maxGapDays) {
      if (days <= 1) {
        const invDay = investmentSummary().day;
        if (Math.abs(invDay) > 0.01 && Math.abs(end) > 1) return { value: invDay, pct: invDay / Math.abs(end - invDay) * 100, from: today(), approx: true };
      }
      return null;
    }
    const base = best[1];
    if (!Number.isFinite(base) || Math.abs(base) < 1) return null;
    return { value: end - base, pct: (end - base) / Math.abs(base) * 100, from: best[0] };
  });
}
function invSeries(days) {
  return calcMemo('is:' + days, () => {
    const from = addDays(today(), -days);
    const snaps = sortedSnapDates().filter(d => d >= from).map(d => { const s = state.snaps[d]; return [d, (s.total || 0) - (s.cash || 0)]; });
    if (snaps.length >= 2) return snaps;
    const rows = positionRows().filter(r => !r.bank), usdFx = fx('USD') || 1.08;
    const byDate = {}; let anySeries = false;
    for (const r of rows) {
      const o = state.ohlcv?.[r.asset + '|1d']?.candles;
      if (!o || o.length < 2) continue;
      anySeries = true;
      const isC = isCryptoish(r.asset);
      const cur = state.prices[r.asset]?.cur || (/\.(MC|DE|PA|AS|MI|BR|LS)$/i.test(state.assets[r.asset]?.yahoo || r.asset) ? 'EUR' : '');
      for (const c of o) {
        const d = new Date(c[0]).toISOString().slice(0, 10);
        if (d < from) continue;
        const eur = r.asset === 'EUR' ? c[4]
          : isC ? c[4] / usdFx
          : cur === 'EUR' ? c[4]
          : cur === 'GBp' ? c[4] / 100 / (fx('GBP') || 0.85)
          : cur ? c[4] / (fx(cur) || usdFx)
          : c[4] / usdFx;
        byDate[d] = (byDate[d] || 0) + r.qty * eur;
      }
    }
    if (!anySeries) return snaps;
    return Object.keys(byDate).sort().map(d => [d, round(byDate[d])]);
  });
}

// ===== Flujo mensual, previsiones y alertas =====
function monthTotals(m = monthKey(today()), until = '') {
  return calcMemo('mt:' + m + (until ? ':' + until : ''), () => {
    const t = until ? flowOf(m).filter(x => x.date <= until) : flowOf(m);
    let inc = 0, exp = 0, noFx = 0; const byCat = {};
    for (const x of t) {
      const a = txEur(x);
      if (a == null) { noFx++; continue; }
      if (a > 0) inc += a; // también la devolución de una compra, que conserva su categoría de gasto
      else if (a < 0) { exp -= a; byCat[x.cat] = (byCat[x.cat] || 0) - a; }
    }
    return { inc, exp, save: inc - exp, rate: inc ? (inc - exp) / inc * 100 : null, byCat, n: t.length, noFx };
  });
}
function lastMonths(n) { const m = monthKey(today()), out = []; for (let i = n - 1; i >= 0; i--) out.push(monthAdd(m, -i)); return out; }
const REC_EXCLUDE = new Set(['super', 'restaurantes', 'combustible', 'compras', 'movilidad', 'efectivo', 'otros']);
function recurring() {
  return fxMemo('recurring', () => {
    const by = new Map();
    for (let i = 0, list = state.tx, len = list.length; i < len; i++) {
      const t = list[i];
      if (t.amount < 0 && !REC_EXCLUDE.has(t.cat) && !isInternal(t)) {
        const k = merchantOf(t.desc);
        let arr = by.get(k); if (arr) arr.push(t); else by.set(k, [t]);
      }
    }
    const out = [];
    for (const [k, ts] of by) {
      if (ts.length < 2) continue;
      const months = new Set();
      let last = '';
      const amts = new Array(ts.length);
      for (let i = 0; i < ts.length; i++) {
        const d = ts[i].date || '';
        months.add(d.slice(0, 7));
        if (d > last) last = d;
        amts[i] = -(txEur(ts[i]) ?? 0);
      }
      if (months.size < 2 || ts.length > months.size + 1) continue;
      amts.sort((a, b) => a - b);
      const med = amts[amts.length >> 1], tol = Math.max(2, med * 0.15);
      let ok = true;
      for (let i = 0; i < amts.length; i++) if (Math.abs(amts[i] - med) > tol) { ok = false; break; }
      if (ok) out.push({ name: k, amount: med, months: months.size, last, cat: ts[0].cat, _dates: ts.map(x => x.date).sort() });
    }
    return out.sort((a, b) => b.amount - a.amount);
  });
}
function avgMonthlyExpense() {
  return calcMemo('avgExp', () => {
    const closed = lastMonths(4).slice(0, 3).map(m => monthTotals(m)).filter(t => t.n >= 3 && t.exp > 0);
    const ms = closed.length ? closed : lastMonths(3).map(m => monthTotals(m)).filter(t => t.exp > 0);
    return ms.length ? sum(ms.map(t => t.exp)) / ms.length : monthTotals(monthKey(today())).exp;
  });
}
function cushion() { const e = avgMonthlyExpense(), bankCash = sum(netWorth().rows.filter(r => r.bank).map(r => r.eur)); return e > 0 ? bankCash / e : null; }
function pace() {
  return calcMemo('pace', () => {
    const t = today(), d = +t.slice(8), m = monthKey(t), pm = monthAdd(m, -1), lim = pm + '-' + String(d).padStart(2, '0');
    const now = monthTotals(m, t).exp, prev = monthTotals(pm, lim).exp; return { now, prev, diff: prev ? (now - prev) / prev * 100 : null };
  });
}
function upcoming(days = 31) {
  return fxMemo('up:' + Math.round(days), () => {
    const t = today(), lastTx = txIndex().last, refMs = dayMs(lastTx < t ? lastTx || t : t), lim = addDays(t, days), out = [], recs = recurring();
    for (const r of recs) {
      const ts = r._dates || [];
      if (ts.length < 2) continue;
      let gapSum = 0, gapN = 0, prevMs = dayMs(ts[0]);
      for (let i = 1; i < ts.length; i++) {
        const curMs = dayMs(ts[i]), g = (curMs - prevMs) / 864e5;
        prevMs = curMs;
        if (g > 20) { gapSum += g; gapN++; }
      }
      const every = gapN ? Math.round(gapSum / gapN) : 30;
      if ((refMs - prevMs) / 864e5 > every * 2 + 5) continue; // dos periodos sin cobrarse: ya no está activo
      // Lo mensual conserva su día del mes; sumar 30 días lo adelantaba o lo saltaba
      const last = ts.at(-1), at = k => {
        if (every < 28 || every > 31) return addDays(last, k * every);
        const m = monthAdd(monthKey(last), k), end = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
        return m + '-' + String(Math.min(+last.slice(8, 10), end)).padStart(2, '0');
      };
      let k = 1, next = at(k);
      while (next < t) next = at(++k);
      if (next <= lim) out.push({ ...r, next, every });
    }
    return out.sort((a, b) => a.next.localeCompare(b.next));
  });
}
function forecast() {
  return fxMemo('forecast', () => {
    const t = today(), m = monthKey(t), end = monthAdd(m, 1) + '-01', left = Math.max(0, (Date.parse(end) - Date.parse(t)) / 864e5 - 1);
    const bal = sum(positionRows().filter(r => r.bank).map(r => r.eur));
    const fixed = sum(upcoming(left + 1).filter(u => u.next < end).map(u => u.amount));
    const rec = new Set(recurring().map(r => r.name)), ms = lastMonths(4).slice(0, 3);
    const varSpend = sum(ms.flatMap(flowOf).filter(x => x.amount < 0 && !rec.has(merchantOf(x.desc))).map(x => -(txEur(x) ?? 0)));
    const days = ms.filter(x => txIndex().month.has(x)).length * 30 || 30;
    const daily = varSpend / days;
    const paid = (txIndex().month.get(m) || []).some(x => x.cat === 'nomina'), lastNom = txByDate().find(x => x.cat === 'nomina');
    const salary = !paid && lastNom && lastNom.date >= addDays(t, -62) ? txEur(lastNom) ?? 0 : 0;
    return { bal, fixed, variable: daily * left, salary, end: bal - fixed - daily * left + salary, left };
  });
}
function safeToSpend() {
  const f = forecast(), floor = +state.settings.lowBal || 0, left = Math.max(1, Math.round(f.left) + 1);
  const m = monthKey(today()), mt = monthTotals(m), refInc = mt.inc + f.salary;
  const monthRoom = refInc > 0 ? Math.max(0, refInc - mt.exp - f.fixed) : Math.max(0, avgMonthlyExpense() - mt.exp - f.fixed);
  const capByBal = Math.max(0, f.bal + f.salary - f.fixed - floor);
  return { per: Math.min(monthRoom, capByBal) / left, left, floor, f };
}
function dailySpend(m) {
  return calcMemo('ds:' + m, () => {
    const out = {};
    for (const x of flowOf(m)) { const a = txEur(x); if (a != null && a < 0) out[x.date] = (out[x.date] || 0) - a; }
    return out;
  });
}
function dailyFlow(m) {
  return calcMemo('df:' + m, () => {
    const out = {};
    for (const x of flowOf(m)) {
      const a = txEur(x); if (a == null) continue;
      const d = out[x.date] || (out[x.date] = { inc: 0, exp: 0 });
      if (a < 0) d.exp -= a;
      else if (a > 0) d.inc += a;
    }
    return out;
  });
}
function goalSaved(g) { if (g.acc) { const a = accById(g.acc); if (a) return sum(positionRows().filter(r => r.acc === a.id).map(r => r.eur)); } return +g.saved || 0; }

function describeApiAlert(raw) {
  const s = String(raw || ''), low = s.toLowerCase();
  const hubTab = ['kraken', 'okx', 'kucoin', 'binance', 'bybit'].find(k => low.includes(k)) || 'bancos';
  const exName = s.split(':')[0].trim() || 'Conexión';
  const retry = { actionLabel: 'Reintentar', actionAttr: 'data-act="refresh"' };
  const conn = { secondaryLabel: 'Conexiones', secondaryAttr: 'data-act="connect-hub" data-id="' + hubTab + '"' };
  if (s === TOKEN_ERR) return { title: 'Tu servidor no reconoce este dispositivo', desc: s, actionLabel: 'Ir a Ajustes', actionAttr: 'data-go="ajustes"', secondaryLabel: 'Reintentar', secondaryAttr: 'data-act="refresh"' };
  if (/526|ssl/i.test(s)) {
    const isKr = /kraken/i.test(low);
    return { title: isKr ? exName + ': bloqueo SSL desde Cloudflare (HTTP 526)' : exName + ' no respondió (error SSL 526)', desc: isKr ? 'Cloudflare Workers rechaza el certificado interno de Kraken aunque funcione en tu navegador. Tus datos previos siguen guardados; configura un relé gratuito (KRAKEN_BASE) o importa CSV.' : 'Fallo del servidor al validar SSL. Tus datos previos siguen guardados; pulsa Reintentar o revisa tus claves.', ...retry, ...conn };
  }
  if (/invalid key|invalid sign|401|403|50119|50111|50101|claves|api-key|authent/i.test(s)) return { title: exName + ': revisa tus claves API', desc: 'El exchange rechazó la autenticación de solo lectura. Comprueba o actualiza las claves en Conexiones.', actionLabel: 'Conexiones', actionAttr: conn.secondaryAttr };
  if (/timeout|tardó demasiado|no responde/i.test(s)) return { title: exName + ' tardó demasiado en responder', desc: 'La petición superó el tiempo de espera. Pulsa Reintentar en unos segundos.', ...retry };
  return { title: 'Conexión: ' + s, desc: 'Revisa el estado de la conexión o vuelve a sincronizar tus cuentas.', ...retry, ...conn };
}
// Gastos de los últimos 10 días que triplican la mediana de su categoría
function oddSpends() {
  return txMemo('odd', () => {
    const old = addDays(today(), -30), recent = addDays(today(), -10), hist = Object.create(null), cand = [];
    for (let i = 0, list = state.tx, len = list.length; i < len; i++) {
      const t = list[i];
      if (t.amount >= 0 || isInternal(t)) continue;
      if (t.date < old) (hist[t.cat] = hist[t.cat] || []).push(-t.amount);
      else if (t.amount < -50 && t.date >= recent) cand.push(t);
    }
    if (!cand.length) return [];
    const med = Object.create(null);
    return cand.filter(t => {
      if (!(t.cat in med)) {
        const h = hist[t.cat];
        med[t.cat] = h && h.length >= 4 ? (h.sort((a, b) => a - b), h[h.length >> 1] * 3) : Infinity;
      }
      return -t.amount > med[t.cat];
    });
  });
}
function alerts() {
  const out = [], m = monthKey(today()), mt = monthTotals(m), td = today();
  const add = (id, lvl, txt, title, desc = '', actionLabel = '', actionAttr = '', extra = {}) => {
    if (state.dismissed[id]) return;
    out.push({ id, lvl, title: title || txt, desc, txt, actionLabel, actionAttr, secondaryLabel: extra.secondaryLabel || '', secondaryAttr: extra.secondaryAttr || '' });
  };
  for (const a of state.accounts) {
    if (a.ebUid && a.ebLastError) add('eb|err|' + a.id + '|' + td, 'err', 'Banco ' + a.name + ': ' + a.ebLastError, 'Banco ' + a.name + ': sesión caducada o error', a.ebLastError, 'Reconectar', 'data-act="connect-hub" data-id="bancos"');
    else if (a.ebPending && !a.ebUid) add('eb|pend|' + a.id, 'warn', a.name + ': Excel eliminado · autoriza Enable Banking en Cuentas.', a.name + ' pendiente de autorizar', 'Conecta el banco por Open Banking PSD2 para recibir saldo y movimientos en vivo.', 'Conectar banco', 'data-act="connect-hub" data-id="bancos"');
    if (a.kind === 'bank') { const rate = priceEUR((a.currency || 'EUR').toUpperCase()), b = bankBalance(a) * rate, low = +state.settings.lowBal || 0; if (rate && b < low) add('low|' + a.id + '|' + td, 'err', a.name + ': saldo bajo (' + nf(b) + ' €).', a.name + ': saldo bajo (' + nf(b) + ' €)', 'Por debajo de tu suelo de seguridad de ' + nf(low, 0) + ' €.', 'Ver cuenta', 'data-acc="' + esc(a.id) + '"'); }
  }
  for (const [c, lim] of Object.entries(state.budgets)) { const g = mt.byCat[c] || 0; if (lim > 0 && g >= lim * 0.9) add('bud|' + c + '|' + m, g > lim ? 'err' : 'warn', 'Presupuesto de ' + catById(c).name + ': ' + nf(g, 0) + ' de ' + nf(lim, 0) + ' €.', 'Presupuesto ' + catById(c).name + ': ' + nf(g, 0) + ' / ' + nf(lim, 0) + ' €', g > lim ? 'Has superado el límite mensual fijado.' : 'Estás cerca del límite mensual.', 'Ver gastos', 'data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ cat: c, m, type: 'out' })) + '\''); }
  for (const d of derivRows()) if (d.liqDistPct != null && d.liqDistPct < 15) add('liq|' + d.id + '|' + td, d.liqDistPct < 8 ? 'err' : 'warn', d.instr + ' (' + d.side + '): precio a ' + nf(d.liqDistPct, 1) + ' % de liquidación.', d.instr + ': liquidación a ' + nf(d.liqDistPct, 1) + ' %', 'Añade colateral o reduce apalancamiento para alejar la liquidación.', 'Ver Derivados', 'data-go="inversiones" data-inv-deriv="1"');
  for (const pa of state.priceAlerts || []) {
    if (!pa.active) continue;
    const p = priceEUR(pa.sym);
    if (p && ((pa.dir === 'above' && p >= pa.target) || (pa.dir === 'below' && p <= pa.target))) {
      const pTxt = nf(p, p < 1 ? 4 : 2) + ' €', cond = (pa.dir === 'above' ? '≥' : '≤') + ' ' + nf(pa.target, 2) + ' €';
      add('pa|' + pa.id + '|' + td, 'info', 'Alerta de precio ' + pa.sym + ': ' + pTxt + ' (' + cond + ').', pa.sym + ' alcanzó ' + pTxt, 'Se cumplió tu alerta (' + cond + ').', 'Ver gráfico', 'data-select-sym="' + esc(pa.sym) + '"');
    }
  }
  for (const t of oddSpends()) add('odd|' + t.id, 'warn', 'Gasto poco habitual: ' + merchantOf(t.desc) + ' · ' + nf(-t.amount) + ' € (' + fmtDate(t.date) + ').', 'Gasto poco habitual: ' + fmtMerchant(merchantOf(t.desc)) + ' (' + nf(-t.amount, 0) + ' €)', 'Triplica tu gasto típico en ' + catById(t.cat).name + '.', 'Revisar', 'data-tx="' + esc(t.id) + '"');
  const nw = netWorth();
  for (const r of nw.rows) { const p = state.prices[r.asset]; if (p && p.chg != null && Math.abs(p.chg) >= 8 && r.eur > nw.total * 0.05) add('mv|' + r.asset + '|' + td, p.chg < 0 ? 'err' : 'ok', r.asset + ' ' + pct(p.chg) + ' en 24 h (' + nf(r.eur, 0) + ' € en ' + accName(r.acc) + ').', r.asset + ' ' + pct(p.chg) + ' en 24 h', nf(r.eur, 0) + ' € en ' + accName(r.acc) + '.', 'Ver activo', 'data-asset="' + esc(r.asset) + '"'); }
  if (nw.unpriced.length) { const syms = [...new Set(nw.unpriced.map(r => r.asset))].join(', '); add('np|' + nw.unpriced.map(r => r.asset).join(), 'info', 'Sin precio: ' + syms + '. Revisa su ticker en Mercados.', 'Activos sin cotización', syms + ' no tienen precio en vivo.', 'Ir a Mercados', 'data-go="inversiones"'); }
  for (const e of state.apiErrors || []) { const d = describeApiAlert(e); add('api|' + e, 'err', 'Conexión: ' + e, d.title, d.desc, d.actionLabel, d.actionAttr, d); }
  if (state.settings.sync && syncState === 'err' && !(state.apiErrors || []).includes(state.syncError)) add('sync|err', 'err', 'La sincronización falló: ' + (state.syncError || ''), 'Error al sincronizar dispositivos', state.syncError || 'No se pudo subir o descargar la copia cifrada.', 'Reintentar', 'data-act="sync-now"');
  const lastTx = txIndex().last; if (state.accounts.some(a => a.kind === 'bank') && lastTx && lastTx < addDays(td, -20)) add('old|' + m, 'info', 'El último movimiento bancario es del ' + fmtDate(lastTx) + '. Actualiza o importa el extracto.', 'Extracto bancario desactualizado', 'Último movimiento del ' + fmtDate(lastTx) + '.', 'Actualizar', 'data-act="refresh"');
  if (typeof strategyAlerts === 'function') for (const a of strategyAlerts()) add(a.id, a.lvl, a.txt, a.title, a.desc, a.actionLabel, a.actionAttr, a);
  return out;
}

// ===== Fiscalidad España (FIFO, base del ahorro, Modelo 721) =====
const TRAMOS_AHORRO = [[6000, .19], [50000, .21], [200000, .23], [300000, .27], [Infinity, .30]];
function cuotaAhorro(base) { let rest = Math.max(0, base), prev = 0, t = 0; for (const [lim, r] of TRAMOS_AHORRO) { const x = Math.min(rest, lim - prev); if (x <= 0) break; t += x * r; rest -= x; prev = lim; } return t; }
function matchTransfers(L) {
  const w = [], dByAsset = new Map(), used = new Set(), pairs = new Set();
  for (let i = 0, len = L.length; i < len; i++) {
    const l = L[i];
    if (!isCryptoish(l.asset)) continue;
    if (l.kind === 'withdraw') w.push({ l, ms: Date.parse(l.t.replace(' ', 'T')) });
    else if (l.kind === 'deposit') {
      let arr = dByAsset.get(l.asset);
      const item = { l, ms: Date.parse(l.t.replace(' ', 'T')) };
      if (arr) arr.push(item); else dByAsset.set(l.asset, [item]);
    }
  }
  for (const x of w) {
    const ds = dByAsset.get(x.l.asset); if (!ds) continue;
    const xAbs = Math.abs(x.l.change), tol = xAbs * 0.02;
    for (const y of ds) {
      if (used.has(y.l.id) || x.l.acc === y.l.acc) continue;
      const dt = (y.ms - x.ms) / 864e5;
      if (dt >= -.1 && dt <= 5 && Math.abs(xAbs - y.l.change) <= tol) { used.add(y.l.id); pairs.add(x.l.id); pairs.add(y.l.id); break; }
    }
  }
  return pairs;
}
function taxGroups() {
  const L = state.ledger.slice().sort((a, b) => a.t.localeCompare(b.t)), transfers = matchTransfers(L), groups = new Map();
  for (const l of L) { if (l.kind === 'move' || transfers.has(l.id)) continue; const k = l.kind === 'trade' || l.kind === 'fee' ? l.acc + '|' + l.ref : l.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(l); }
  return { groups: [...groups.values()], transfers };
}
async function taxPrefetch(onStep) {
  const { groups } = taxGroups(), need = [];
  for (const g of groups) {
    const t = g[0].t, hasEUR = g.some(l => l.asset === 'EUR' && l.kind !== 'fee');
    for (const l of g) { if (l.asset === 'EUR') continue; if (g[0].kind === 'trade' && hasEUR && l.kind !== 'fee') continue; need.push([l.asset, t]); }
  }
  const todo = need.filter(([s, t]) => !state.hist[s + '|' + t.slice(0, 13).replace(' ', 'T')]);
  for (let i = 0; i < todo.length; i++) { await priceAt(...todo[i]); if (onStep && i % 5 === 0) onStep(i, todo.length); }
  save(false); return todo.length;
}
const histEUR = (s, t) => s === 'EUR' || EUR_STABLE.includes(s) ? 1 : state.hist[s + '|' + t.slice(0, 13).replace(' ', 'T')] || null;
function taxLocalDate(t) {
  const s = String(t || ''); if (s.length <= 10) return s;
  const d = new Date(s.includes('T') ? (/[Z+-]\d*$/.test(s) ? s : s + 'Z') : s.replace(' ', 'T') + 'Z');
  return isFinite(d) ? localDate(d) : s.slice(0, 10);
}
function taxCompute() {
  return calcMemo('taxComp', () => {
  const { groups } = taxGroups(), lots = {}, years = {}, missingPrice = new Set(), gaps = [];
  const Y = y => years[y] = years[y] || { disp: [], rewards: [], derivs: [], gain: 0, loss: 0, rew: 0, der: 0, marginInt: 0 };
  const consume = (asset, qty, t, refId, d) => {
    let need = qty, cost = 0, missing = 0; const q = lots[asset] = lots[asset] || [];
    while (need > 1e-12 && q.length) { const lot = q[0], take = Math.min(need, lot.qty); cost += lot.cpu * take; if (lot.missing) missing += take; lot.qty -= take; need -= take; if (lot.qty <= 1e-12) q.shift(); }
    if (need > 1e-9) { missing += need; gaps.push({ type: 'sin_compra', asset, qty: need, t, d, id: refId }); }
    return { cost, missing };
  };
  const addLot = (asset, qty, cost, t, missing = false) => { (lots[asset] = lots[asset] || []).push({ qty, cpu: qty ? cost / qty : 0, t, missing }); };
  for (const g of groups) {
    const t = g[0].t, d = taxLocalDate(t), y = d.slice(0, 4), kind = g.some(l => l.kind === 'trade') ? 'trade' : g[0].kind;
    if (kind === 'trade') {
      const main = g.filter(l => l.kind !== 'fee'), fees = g.filter(l => l.kind === 'fee');
      const eurLegs = main.filter(l => l.asset === 'EUR'), neg = main.filter(l => l.change < 0 && l.asset !== 'EUR'), pos = main.filter(l => l.change > 0 && l.asset !== 'EUR');
      let V = eurLegs.length ? Math.abs(sum(eurLegs.map(l => l.change))) : null;
      if (V == null) { for (const l of [...pos, ...neg]) { const p = histEUR(l.asset, t); if (p) { V = Math.abs(l.change) * p; break; } } }
      if (V == null) { [...pos, ...neg].forEach(l => missingPrice.add(l.asset)); continue; }
      let feeEUR = 0; for (const f of fees) { const p = f.asset === 'EUR' ? 1 : histEUR(f.asset, t) || 0; feeEUR += Math.abs(f.change) * p; }
      const isFiat = l => FIAT.includes(l.asset), toFiat = eurLegs.length || pos.some(isFiat), fiatOut = sum(eurLegs.map(l => l.change)) < 0 || neg.some(isFiat);
      const negV = neg.map(l => Math.abs(l.change) * (histEUR(l.asset, t) || 1)), nv = sum(negV) || 1;
      neg.forEach((l, i) => {
        if (FIAT.includes(l.asset)) return; const share = negV[i] / nv, proceeds = V * share - (pos.every(isFiat) ? feeEUR * share : 0), c = consume(l.asset, Math.abs(l.change), t, l.id, d);
        const row = { t, d, asset: l.asset, qty: Math.abs(l.change), proceeds, cost: c.cost, gain: proceeds - c.cost, missing: c.missing, contra: toFiat ? 'fiat' : 'cripto', acc: l.acc };
        Y(y).disp.push(row); row.gain >= 0 ? Y(y).gain += row.gain : Y(y).loss += row.gain;
      });
      const posV = pos.map(l => Math.abs(l.change) * (histEUR(l.asset, t) || 1)), pv = sum(posV) || 1;
      pos.forEach((l, i) => { if (FIAT.includes(l.asset)) return; addLot(l.asset, l.change, V * posV[i] / pv + (fiatOut ? feeEUR * posV[i] / pv : 0), t, !V); });
      for (const f of fees) if (f.asset !== 'EUR' && !FIAT.includes(f.asset)) consume(f.asset, Math.abs(f.change), t, f.id, d);
    } else if (kind === 'reward') {
      for (const l of g) { if (l.change <= 0 || FIAT.includes(l.asset)) continue; const p = histEUR(l.asset, t); if (!p) { missingPrice.add(l.asset); continue; } const v = l.change * p; addLot(l.asset, l.change, v, t); Y(y).rewards.push({ t, d, asset: l.asset, qty: l.change, eur: v, note: l.note }); Y(y).rew += v; }
    } else if (kind === 'deposit') {
      for (const l of g) { if (FIAT.includes(l.asset) || l.change <= 0) continue; const c = state.costs[l.id]; if (c == null) gaps.push({ type: 'deposito', asset: l.asset, qty: l.change, t, d, id: l.id }); addLot(l.asset, l.change, +c || 0, t, c == null); }
    } else if (kind === 'fee') {
      for (const l of g) if (!FIAT.includes(l.asset) && l.change < 0) consume(l.asset, -l.change, t, l.id, d);
    } else if (kind === 'deriv') {
      for (const l of g) { const p = l.asset === 'EUR' ? 1 : histEUR(l.asset, t); if (!p) { missingPrice.add(l.asset); continue; } const v = l.change * p; Y(y).derivs.push({ t, d, asset: l.asset, qty: l.change, eur: v, note: l.note }); Y(y).der += v; }
    } else if (kind === 'margin_interest') {
      for (const l of g) { const p = l.asset === 'EUR' ? 1 : histEUR(l.asset, t); if (p) Y(y).marginInt += Math.abs(l.change) * p; }
    }
  }
  for (const d of state.derivs.filter(d => d.closeDate && d.exit)) {
    const ld = taxLocalDate(d.closeDate), y = ld.slice(0, 4), dir = d.side === 'short' ? -1 : 1, pnl = (d.exit - d.entry) * d.size * dir - (+d.fees || 0), v = pnl / (d.quote === 'EUR' ? 1 : fx('USD'));
    Y(y).derivs.push({ t: d.closeDate, d: ld, asset: d.instr, qty: d.size, eur: v, note: 'Cerrado a mano' }); Y(y).der += v;
  }
  return { years, lots, gaps, missingPrice: [...missingPrice] };
  });
}
function costBasis() {
  return txMemo('costBasis', () => {
    const r = taxCompute(), out = {};
    for (const [a, ls] of Object.entries(r.lots)) { const q = sum(ls.map(l => l.qty)); out[a] = { qty: q, cost: sum(ls.map(l => l.qty * l.cpu)), missing: ls.some(l => l.missing && l.qty > 1e-9) }; }
    return out;
  });
}
function balancesAt(date) { const out = {}; for (const l of state.ledger) if (taxLocalDate(l.t) <= date) { const k = l.acc + '|' + l.asset; out[k] = (out[k] || 0) + l.change; } return out; }
async function modelo721(year) {
  const d = year + '-12-31', b = balancesAt(d), rows = [];
  for (const [k, q] of Object.entries(b)) { const [acc, asset] = k.split('|'), a = accById(acc); if (!a || a.kind !== 'exchange' || a.reportsSpain || q <= 1e-9 || FIAT.includes(asset)) continue; const p = await priceAt(asset, d + ' 23:00:00'); rows.push({ acc: a.name, asset, qty: q, eur: p ? q * p : null }); }
  save(false);
  return { rows, total: sum(rows.map(r => r.eur || 0)), unknown: rows.filter(r => r.eur == null).length };
}
function taxSummary(year, extra = 0) {
  const r = taxCompute(), y = r.years[year] || { disp: [], rewards: [], derivs: [], gain: 0, loss: 0, rew: 0, der: 0 };
  const gp = y.gain + y.loss + y.der, base = Math.max(0, gp) + y.rew + (+extra || 0);
  return { ...y, gp, base, cuota: cuotaAhorro(base), r };
}
function byCoin(disp) { const m = {}; for (const d of disp) { const k = d.asset + '|' + d.contra; const x = m[k] = m[k] || { asset: d.asset, contra: d.contra, proceeds: 0, cost: 0, gain: 0, n: 0 }; x.proceeds += d.proceeds; x.cost += d.cost; x.gain += d.gain; x.n++; } return Object.values(m).sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain)); }
function taxCSV(year) {
  const s = taxSummary(year, taxExtra), q = v => '"' + String(v).replace(/"/g, '""') + '"', n = v => nf(v, 2, 2).replace(/\./g, '');
  const L = [['Bloque', 'Fecha', 'Moneda', 'Contraprestación', 'Cantidad', 'Valor de transmisión (€)', 'Valor de adquisición (€)', 'Resultado (€)'].map(q).join(';')];
  for (const c of byCoin(s.disp)) L.push(['Resumen por moneda', '', c.asset, c.contra === 'fiat' ? 'Fiat' : 'Moneda virtual', '', n(c.proceeds), n(c.cost), n(c.gain)].map(q).join(';'));
  for (const d of s.disp) L.push(['Operación', d.d || taxLocalDate(d.t), d.asset, d.contra === 'fiat' ? 'Fiat' : 'Moneda virtual', nf(d.qty, 8, 0), n(d.proceeds), n(d.cost), n(d.gain)].map(q).join(';'));
  for (const r of s.rewards) L.push(['Recompensa', r.d || taxLocalDate(r.t), r.asset, '', nf(r.qty, 8, 0), '', '', n(r.eur)].map(q).join(';'));
  for (const r of s.derivs) L.push(['Derivados', r.d || taxLocalDate(r.t), r.asset, '', nf(r.qty, 8, 0), '', '', n(r.eur)].map(q).join(';'));
  download('Finanzas_renta_' + year + '.csv', '\ufeff' + L.join('\n'), 'text/csv');
}
function taxAIText(year) {
  const s = taxSummary(year, taxExtra), coins = byCoin(s.disp), gaps = s.r.gaps.filter(g => (g.d || taxLocalDate(g.t)).slice(0, 4) <= year);
  return ['Eres asesor fiscal en España. Prepara un borrador de la declaración de la renta (IRPF) del ejercicio ' + year + ' con estos datos de inversiones, calculados por mi app con el método FIFO. Dime en qué apartado de Renta Web va cada importe (monedas virtuales, derivados, rendimientos del capital mobiliario), qué datos me faltan, si debo presentar el modelo 721 y la cuota aproximada. Responde en español y avisa de cualquier supuesto dudoso.', '',
    'RESUMEN ' + year + ': ganancias ' + nf(s.gain) + ' €, pérdidas ' + nf(s.loss) + ' €, derivados ' + nf(s.der) + ' €, recompensas (staking/intereses) ' + nf(s.rew) + ' €, otras rentas del ahorro declaradas por mí ' + nf(taxExtra || 0) + ' €.', '',
    'POR MONEDA Y CONTRAPRESTACIÓN (valor de transmisión / valor de adquisición / resultado):', ...coins.map(c => '- ' + c.asset + ' · ' + (c.contra === 'fiat' ? 'fiat' : 'otra moneda virtual') + ': ' + nf(c.proceeds) + ' / ' + nf(c.cost) + ' / ' + nf(c.gain) + ' € (' + c.n + ' operaciones)'), '',
    'RECOMPENSAS:', ...s.rewards.slice(0, 60).map(r => '- ' + (r.d || taxLocalDate(r.t)) + ' ' + r.asset + ' ' + nf(r.qty, 8, 0) + ' = ' + nf(r.eur) + ' € (' + (r.note || '') + ')'), '',
    'DERIVADOS:', ...s.derivs.slice(0, 60).map(r => '- ' + (r.d || taxLocalDate(r.t)) + ' ' + r.asset + ' ' + nf(r.eur) + ' €'), '',
    'DATOS QUE FALTAN (' + gaps.length + '):', ...gaps.slice(0, 40).map(g => '- ' + (g.d || taxLocalDate(g.t)) + ' ' + g.asset + ' ' + nf(g.qty, 8, 0) + ' · ' + (g.type === 'deposito' ? 'depósito sin coste de adquisición' : 'venta sin compra previa registrada')), '',
    'CUENTAS: ' + state.accounts.filter(a => a.kind !== 'bank').map(a => a.name + (a.reportsSpain ? ' (informa a Hacienda)' : ' (extranjero)')).join(', ') + (m721 && m721.year === year ? '. Saldo a 31/12 en exchanges extranjeros: ' + nf(m721.total) + ' €.' : '')].join('\n');
}
