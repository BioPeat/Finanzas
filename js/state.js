// ===== Estado, almacenamiento local, sincronización cifrada y utilidades =====
"use strict";
const APP_VERSION = 'v12', APP_REVISION = 45, STORE = 'caudal_v1', APP_NAME = 'Finanzas';
const BOOT = 'finanzas_inicio'; // foto regenerable de Inicio para pintar al instante al abrir (index.html)

const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_OPK = new Set(['trade', 'deposit', 'withdraw', 'fee', 'reward', 'move', 'deriv', 'other']);
const safeOpKind = k => SAFE_OPK.has(k) ? k : 'other';
const safeJsonParse = s => JSON.parse(s, (k, v) => UNSAFE_KEYS.has(k) ? undefined : v);
function stripUnsafeKeys(v) {
  if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(stripUnsafeKeys);
  const out = {};
  for (const [k, val] of Object.entries(v)) if (!UNSAFE_KEYS.has(k)) out[k] = stripUnsafeKeys(val);
  return out;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const sum = a => a.reduce((s, x) => s + (+x || 0), 0);
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const today = () => localDate(new Date());
function localDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return localDate(d); }
const monthKey = s => String(s || '').slice(0, 7);
function monthAdd(m, n) { const [y, mm] = m.split('-').map(Number), d = new Date(y, mm - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const monthLong = m => MONTHS_LONG[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const _nfCache = Object.create(null), DAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], DAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function fmtDate(s, o) {
  const str = String(s || '');
  const y = +str.slice(0, 4), m = +str.slice(5, 7), d = +str.slice(8, 10);
  if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
    if (!o || (o.day === 'numeric' && o.month === 'short' && !o.weekday && !o.year)) return d + ' ' + MONTHS[m - 1];
    if (y > 1900) {
      if (o.day === 'numeric' && o.month === 'short' && o.year === 'numeric' && !o.weekday) return d + ' ' + MONTHS[m - 1] + ' ' + y;
      if (o.month === 'short' && o.year === 'numeric' && !o.day && !o.weekday) return MONTHS[m - 1] + ' ' + y;
      if (o.weekday === 'short' && o.day === 'numeric' && o.month === 'short' && !o.year) {
        return DAYS_SHORT[new Date(y, m - 1, d).getDay()] + ', ' + d + ' ' + MONTHS[m - 1];
      }
      if (o.weekday === 'long' && o.day === 'numeric' && o.month === 'long') {
        return DAYS_LONG[new Date(y, m - 1, d).getDay()] + ', ' + d + ' de ' + MONTHS_LONG[m - 1] + (o.year === 'numeric' ? ' de ' + y : '');
      }
    }
  }
  return new Date(str.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-ES', o || { day: 'numeric', month: 'short' });
}
function nf(n, d = 2, min = d) {
  const k = d + ':' + min;
  let f = _nfCache[k];
  if (!f) f = _nfCache[k] = new Intl.NumberFormat('es-ES', { minimumFractionDigits: min, maximumFractionDigits: d, useGrouping: 'always' });
  return f.format(Number(n || 0));
}
function money(eur, opts = {}) {
  const cur = opts.cur || state.settings.show; let v = eur, s;
  if (opts.d === 0 && Math.abs(eur) < 10 && eur !== 0) opts = { ...opts, d: 2 };
  if (cur === 'USD') { v = eur * fx('USD'); s = nf(v, opts.d ?? 2) + ' $'; }
  else if (cur === 'BTC') { const p = priceEUR('BTC'); v = p ? eur / p : 0; s = nf(v, 6, 4) + ' BTC'; }
  else s = nf(v, opts.d ?? 2) + ' €';
  if (opts.sign && eur > 0) s = '+' + s;
  return '<span class="money num">' + s + '</span>';
}
function moneyBig(eur) {
  if (state.settings.show !== 'EUR') return money(eur, { d: 2 });
  const s = nf(eur, 2), i = s.lastIndexOf(',');
  return '<span class="money num">' + s.slice(0, i) + '<span class="dec">,' + s.slice(i + 1) + ' €</span></span>';
}
const pct = (n, d = 1) => (n > 0 ? '+' : '') + nf(n, d, d) + ' %';
const cls = n => n > 0.0001 ? 'up' : n < -0.0001 ? 'down' : '';
function toNum(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').replace(/[€$\s\u00a0]|EUR|USD/gi, '').replace(/^\+/, '').replace(/^−/, '-');
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s); if (neg) s = s.slice(1, -1);
  if (/^-?[\d.]+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?[\d,]+\.\d+$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?\d{1,3}(?:\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s); return neg ? -n : n;
}
// Importes en euros: nunca llevan tres decimales, así que «1.500» son mil quinientos (en cantidades de cripto sí podrían serlo)
const moneyNum = v => { const n = toNum(v), s = String(v ?? '').replace(/[€\s]|EUR/gi, ''); return typeof v === 'string' && /^[+−-]?[1-9]\d{0,2}[.,]\d{3}$/.test(s) ? Math.round(n * 1000) : n; };
function toDate(v, dmy = true) {
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return d.toISOString().slice(0, 19).replace('T', ' '); }
  const s = String(v ?? '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/))) return m[1] + '-' + m[2] + '-' + m[3] + ' ' + (m[4] || '12') + ':' + (m[5] || '00') + ':' + (m[6] || '00');
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3], a = m[1].padStart(2, '0'), b = m[2].padStart(2, '0');
    const [dd, mm] = dmy ? [a, b] : [b, a];
    return y + '-' + mm + '-' + dd + ' ' + (m[4] || '12').padStart(2, '0') + ':' + (m[5] || '00') + ':' + (m[6] || '00');
  }
  return '';
}
const val = id => $(id)?.value ?? '';
const numv = id => { const v = toNum(val(id)); return isFinite(v) ? v : null; };
function download(name, text, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(t, msg = 'Copiado') {
  try { await navigator.clipboard.writeText(t); toast(msg); }
  catch (e) { modal('Copia este texto', '<textarea style="min-height:240px">' + esc(t) + '</textarea>'); }
}
const randKey = n => b64u(crypto.getRandomValues(new Uint8Array(n)));

const ICON = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  candles: '<path d="M7 4v16M17 4v16M12 7v10"/><rect x="5" y="8" width="4" height="6" rx="1"/><rect x="15" y="7" width="4" height="7" rx="1"/>',
  tax: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 13a8 8 0 0 0 14.6 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2 0 0 0-2.5-1.5c-1.6 0-2.7.8-2.7 2s1.2 1.6 2.7 2 2.7.9 2.7 2.1-1.2 2-2.7 2A2.6 2.1 0 0 1 9.3 14M12 6v1.5M12 16.5V18"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  brain: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><circle cx="12" cy="12" r="1.1"/>',
  install: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',
  gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 14l4-4"/><circle cx="12" cy="18" r="1"/>',
  news: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.6l2.4 12h11l2-8H6.2"/>',
  fork: '<path d="M7 2v8a2 2 0 0 0 4 0V2M9 10v12"/><path d="M17 2c-1.8 1.4-2.5 3.6-2.5 6.5V13H17v9"/>',
  train: '<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M9 20l-2 2M15 20l2 2M8 16l-1 4M16 16l1 4"/><circle cx="9" cy="13" r=".8"/><circle cx="15" cy="13" r=".8"/>',
  scooter: '<circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M8 18h8l-3-12h3M13 6h-2"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M4 10h11"/><path d="M15 8l3 3v6a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  bag: '<path d="M5 7h14l-1 14H6z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
  pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M8.5 8.5l7 7"/>',
  dumbbell: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5L20 18M8 16.5L20 6"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  arrowup: '<path d="M7 17L17 7M8 7h9v9"/>',
  arrowdown: '<path d="M17 7L7 17M16 17H7V8"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.4"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'
};
const ico = (n, s = '') => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' + s + '>' + (ICON[n] || '') + '</svg>';
const PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];

const LISTS = ['accounts', 'tx', 'ledger', 'derivs', 'rules', 'goals', 'aiNotes', 'priceAlerts', 'aiChats'];
const MAPS = ['assets', 'costs', 'budgets', 'dismissed', 'watchlist'];
const SHARED = ['show', 'theme', 'hide', 'lowBal', 'autoMinutes', 'taxYear', 'aiProvider', 'aiModel', 'aiShareDetails', 'ownNames', 'notOwnNames'];
const LOCAL_ONLY = ['worker', 'workerFallback', 'workerMirrors', 'token', 'sync', 'lastSync', 'lastRemote', 'lastPush', 'pushed', 'deviceId', 'syncRetries', 'pushOn', 'pushSig'];

function defaults() {
  return {
    version: 1, appRevision: APP_REVISION, updated: 0, dirty: 0,
    accounts: [],   // {id,name,kind:'bank'|'exchange'|'broker'|'wallet'|'cash',inst,currency,iban,manualBal,reportsSpain,api,chain,address,ebUid,ebSessionId,ebValidUntil,_m}
    tx: [],         // {id,acc,date,desc,amount,bal,cat,note,src,_m}
    ledger: [],     // {id,acc,t,asset,change,kind,ref,note,src,_m}
    assets: {},     // {SYM:{cls,name,yahoo,tv}}
    derivs: [],     // derivados manuales
    goals: [],      // bolsillos de ahorro
    aiNotes: [],    // partes guardados
    priceAlerts: [],// alertas de precio {id,sym,dir:'above'|'below',target,active,_m}
    aiChats: [],    // hilos de chat IA {id,title,msgs:[{role,text,t}],_m}
    costs: {}, prices: {}, hist: {}, snaps: {}, ohlcv: {}, apiBal: {}, apiMargin: {}, apiDerivs: [], apiOrders: [],
    strategy: null,
    rules: [], budgets: {}, dismissed: {}, watchlist: {}, market: {},
    deleted: {}, stamps: {},
    settings: { show: 'EUR', theme: 'light', hide: false, lowBal: 100, worker: '', workerFallback: '', workerMirrors: [], token: '', sync: '', lastSync: 0, lastRemote: 0, lastPush: 0, pushed: 0, autoMinutes: 15, taxYear: 0, gestureHint: true, aiProvider: 'auto', aiModel: '', aiShareDetails: false, ownNames: '', notOwnNames: '', deviceId: 'dev_' + uid(), syncRetries: 0, pushOn: false, pushSig: '' }
  };
}

let state = load();
let view = 'resumen', undoStack = [], toastTimer = 0, ready = false;

function load() {
  let raw = null; try { raw = localStorage.getItem(STORE); } catch (e) { }
  if (!raw) return defaults();
  try { return migrate(safeJsonParse(raw)); } catch (e) { console.error(e); return defaults(); }
}
function migrate(o) {
  const clean = stripUnsafeKeys(o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const d = defaults(), s = { ...d, ...clean, settings: { ...d.settings, ...(clean.settings && typeof clean.settings === 'object' && !Array.isArray(clean.settings) ? clean.settings : {}) } };
  for (const k of [...LISTS, 'apiDerivs', 'apiOrders']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['assets', 'costs', 'prices', 'hist', 'snaps', 'ohlcv', 'apiBal', 'apiMargin', 'budgets', 'dismissed', 'watchlist', 'market', 'deleted', 'stamps']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  if (s.strategy && (typeof s.strategy !== 'object' || Array.isArray(s.strategy))) s.strategy = null;
  for (const r of s.rules) if (r && !r.id) r.id = 'r:' + r.match;
  for (const l of s.ledger) if (l && !SAFE_OPK.has(l.kind)) l.kind = 'other';
  for (const t of s.tx) if (t && t.cat === 'otros' && /(?:AJUSTE|SALDO)\s+INICIAL|APERTURA\s+DE\s+CUENTA|REGULARIZACI[OÓ]N\s+INICIAL/i.test(String(t.desc || ''))) t.cat = 'interno';
  if ((+clean?.appRevision || 0) < 22 && typeof dedupeBankTransactions === 'function') {
    const cleaned = dedupeBankTransactions(s, { markDeleted: true, onlyEb: true });
    if (cleaned > 0) s.dirty = (s.dirty || 0) + 1;
  }
  s.appRevision = APP_REVISION;
  if (!Array.isArray(s.settings.workerMirrors)) s.settings.workerMirrors = [];
  if (!s.settings.deviceId) s.settings.deviceId = 'dev_' + uid();
  return s;
}
// Copias automáticas (las 7 últimas, una por día): en IndexedDB, para no llenar el localStorage donde viven los datos.
// Si IndexedDB no está disponible se siguen guardando en localStorage como antes.
let _bkReady = null, _bkDays = [], _bkLast = { day: '', ts: 0 };
function bkRun(mode, fn) {
  return new Promise((ok, no) => {
    const r = indexedDB.open('finanzas-copias', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copias');
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const db = r.result, end = (f, x) => { db.close(); f(x); };
      try { const t = db.transaction('copias', mode), q = fn(t.objectStore('copias')); t.oncomplete = () => end(ok, q.result); t.onabort = () => end(no, t.error); } catch (e) { end(no, e); }
    };
  });
}
const bkOldKeys = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('caudal_backup_')).sort().reverse(); } catch (e) { return []; } };
async function bkInit() {
  // Traslado de las copias antiguas: cada una se relee y se compara antes de borrar la original
  for (const k of bkOldKeys()) try {
    const day = k.slice(14), old = localStorage.getItem(k), cur = await bkRun('readonly', s => s.get(day));
    const ts = x => { try { return JSON.parse(x).created || 0; } catch (e) { return -1; } };
    if (!cur || ts(old) > ts(cur)) await bkRun('readwrite', s => s.put(old, day));
    const saved = await bkRun('readonly', s => s.get(day));
    if (saved && (saved === old || ts(saved) >= ts(old))) localStorage.removeItem(k);
  } catch (e) { }
  try {
    _bkDays = (await bkRun('readonly', s => s.getAllKeys())).sort().reverse();
    if (_bkDays[0]) _bkLast = { day: _bkDays[0], ts: JSON.parse(await bkRun('readonly', s => s.get(_bkDays[0]))).created || 0 };
  } catch (e) { }
}
async function autoBackup(force = false) {
  if (!state.accounts.length && !state.tx.length && !state.ledger.length) return;
  const make = () => JSON.stringify({ created: Date.now(), version: APP_VERSION, data: syncPayload() });
  let json = force ? make() : ''; // la forzada se toma ya, antes de que cambien los datos
  await (_bkReady = _bkReady || bkInit());
  const day = today(), now = Date.now();
  if (!force && _bkLast.day === day && now - _bkLast.ts < 6 * 3600e3) return;
  json = json || make();
  _bkLast = { day, ts: now };
  try {
    await bkRun('readwrite', s => s.put(json, day));
    _bkDays = [day, ..._bkDays.filter(d => d !== day)].sort().reverse();
    for (const d of _bkDays.splice(7)) await bkRun('readwrite', s => s.delete(d));
  } catch (e) { try { localStorage.setItem('caudal_backup_' + day, json); bkOldKeys().slice(7).forEach(k => localStorage.removeItem(k)); } catch (e2) { } }
}
function backupInfo() { const days = [...new Set([..._bkDays, ...bkOldKeys().map(k => k.slice(14))])].sort().reverse(); return { count: days.length, last: days[0] || '' }; }
async function restoreAutomaticBackup() {
  await (_bkReady = _bkReady || bkInit());
  const { last } = backupInfo(); if (!last) return toast('Todavía no hay una copia automática.');
  if (!confirm('Se mezclará la última copia automática con tus datos actuales. ¿Continuar?')) return;
  try {
    const o = safeJsonParse(localStorage.getItem('caudal_backup_' + last) || await bkRun('readonly', s => s.get(last))), keep = {};
    for (const k of LOCAL_ONLY) keep[k] = state.settings[k];
    state = migrate(mergeStates(state, migrate(o.data))); Object.assign(state.settings, keep);
    state.dirty = (state.dirty || 0) + 1; save(); render(); toast('Copia automática recuperada y mezclada.');
  } catch (e) { toast('No se pudo recuperar: ' + e.message); }
}
function persistState(silent = false) {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
    if (savePending()) { clearPendingSave(); scheduleAutoBackup(); } // lo pendiente ya va incluido: no se escribe dos veces
    return true;
  } catch (e) {
    // Recuperación ante QuotaExceededError: purga cachés regenerables y backups viejos antes de rendirse
    try {
      const bks = Object.keys(localStorage).filter(k => k.startsWith('caudal_backup_')).sort();
      for (const k of bks.slice(0, Math.max(1, bks.length - 1))) localStorage.removeItem(k);
      localStorage.removeItem(BOOT);
      state.ohlcv = {}; state.hist = {}; state.market = {};
      localStorage.setItem(STORE, JSON.stringify(state));
      return true;
    } catch (e2) {
      if (!silent) toast('No se pudo guardar: el navegador está lleno. Exporta una copia.');
      return false;
    }
  }
}
function scheduleAutoBackup() {
  if (_backupDefTimer) return;
  const run = () => {
    _backupDefTimer = 0;
    autoBackup();
  };
  // Deja libre el arranque, pero como mucho a los 3 s
  _backupDefTimer = setTimeout(() => typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 1500 }) : run(), 1500);
}
// Marca el estado como cambiado. «light»: solo precios, patrimonio diario o ajustes de pantalla; lo calculado con los movimientos sigue valiendo.
function touchState(light = false) {
  const prev = state.updated; state.updated = Date.now();
  if (light) invalidatePriceCache(prev); else invalidateCalcCache();
}
// Un solo guardado pendiente a la vez: lo que se escribe es siempre el estado más reciente
let _saveDefTimer = 0, _saveDefIdle = 0, _saveDefAt = 0, _backupDefTimer = 0;
const savePending = () => !!(_saveDefTimer || _saveDefIdle);
function clearPendingSave() {
  clearTimeout(_saveDefTimer); if (_saveDefIdle) cancelIdleCallback(_saveDefIdle);
  _saveDefTimer = _saveDefIdle = _saveDefAt = 0;
}
function flushSave() { clearPendingSave(); if (persistState()) scheduleAutoBackup(); }
// Nunca retrasa un guardado que ya estaba en marcha. «quiet» espera además a que la app esté libre (2,1 s como mucho).
function queueSave(ms, quiet = false) {
  const at = performance.now() + ms;
  if (savePending() && (quiet || (_saveDefTimer && _saveDefAt <= at))) return;
  clearPendingSave(); _saveDefAt = at;
  _saveDefTimer = setTimeout(() => {
    if (!quiet || typeof requestIdleCallback !== 'function') return flushSave();
    _saveDefTimer = 0; _saveDefIdle = requestIdleCallback(flushSave, { timeout: 1500 });
  }, ms);
}
function save(sync = true, light = false) { touchState(light); flushSave(); if (sync) scheduleSync(); }
// Cambios del usuario: se guardan en cuanto la pantalla ya se ha pintado. Si la app se oculta, se cierra o va a usar la red, se escribe antes (flushSave).
function saveDeferred(sync = false, light = true, ms = 180) { touchState(light); queueSave(ms); if (sync) scheduleSync(); }
// Solo para lo que se vuelve a obtener solo (precios, velas, radar, patrimonio de hoy): nunca para algo que haya hecho el usuario
function saveQuiet() { touchState(true); queueSave(600, true); }
const flushPending = () => { if (savePending()) flushSave(); };
addEventListener('pagehide', flushPending);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPending(); });
// Finanzas abierta dos veces en el mismo aparato (app y pestaña): se mezcla lo que guarda la otra; si no, la siguiente escritura de esta lo borraría
addEventListener('storage', e => {
  if (e.key !== STORE || !e.newValue) return;
  try {
    const o = migrate(safeJsonParse(e.newValue)), pending = (state.dirty || 0) !== (state.settings.pushed || 0), dirty = state.dirty || 0;
    state = migrate(mergeStates(state, o));
    for (const k of LOCAL_ONLY) state.settings[k] = o.settings[k];
    state.dirty = pending ? Math.max(dirty, o.dirty || 0, o.settings.pushed || 0) + 1 : o.dirty || 0;
    // Si las dos escribieron a la vez, en el disco falta lo de esta: se vuelve a guardar ya mezclado
    const older = (m, k, v) => !(m?.[k] >= v), falta = LISTS.some(k => { const m = Object.fromEntries(o[k].map(x => [x.id, x._m || 0])); return state[k].some(x => x.id && older(m, x.id, x._m || 0)); })
      || Object.entries(state.deleted).some(([k, v]) => older(o.deleted, k, v)) || Object.entries(state.stamps).some(([g, s]) => Object.entries(s).some(([k, v]) => older(o.stamps[g], k, v)));
    if (falta) queueSave(300);
    invalidateCalcCache(); if (ready) render(true);
  } catch (err) { console.warn(err); }
});
function stateCoreJson() {
  const { ohlcv, hist, market, ...core } = state;
  return JSON.stringify(core);
}
function snapObj(x) {
  if (!x || typeof x !== 'object') return x;
  const o = Array.isArray(x) ? new Array(x.length) : {};
  for (const k in x) { const v = x[k]; o[k] = (v && typeof v === 'object') ? clone(v) : v; }
  return o;
}
function sameObj(a, b, skipM = false) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  let na = 0, nb = 0;
  for (const k in a) {
    const va = a[k];
    if (va === undefined || (skipM && k === '_m')) continue;
    na++;
    const vb = b[k];
    if (va !== vb) {
      if (va && vb && typeof va === 'object' && typeof vb === 'object') {
        if (JSON.stringify(va) !== JSON.stringify(vb)) return false;
      } else return false;
    }
  }
  for (const k in b) if (b[k] !== undefined && !(skipM && k === '_m')) nb++;
  return na === nb;
}
// Foto previa a un cambio: copias rápidas sin JSON.stringify por fila
function coreRest() {
  const { ohlcv, hist, market, ...core } = state, metaObj = { settings: {} };
  for (const k of LISTS) delete core[k];
  for (const k of MAPS) { metaObj[k] = core[k]; delete core[k]; }
  for (const key of SHARED) metaObj.settings[key] = core.settings?.[key];
  return { meta: JSON.stringify(metaObj), rest: JSON.stringify(core) };
}
function coreSnapshot() {
  const lists = {}, prevMaps = {};
  for (const k of LISTS) {
    const arr = state[k], len = arr.length, copy = new Array(len), pm = new Map();
    const flat = k !== 'aiChats' && k !== 'aiNotes';
    for (let i = 0; i < len; i++) {
      const s = flat ? { ...arr[i] } : snapObj(arr[i]);
      copy[i] = s;
      if (s && s.id) pm.set(s.id, s);
    }
    lists[k] = copy; prevMaps[k] = pm;
  }
  return { lists, prevMaps, ...coreRest() };
}
function restoreSnapshot(s, caches) {
  const o = JSON.parse(s.rest), meta = JSON.parse(s.meta);
  for (const k of MAPS) o[k] = meta[k];
  for (const k of LISTS) o[k] = s.lists[k].map(snapObj);
  return migrate(Object.assign(o, caches));
}
function markStamp(grp, key) { const g = state.stamps[grp] = state.stamps[grp] || {}; g[key] = Math.max(Date.now(), (g[key] || 0) + 1); }
// Ajuste compartido cambiado sin pasar por change(): se sella para que llegue al otro dispositivo
function touchSetting(key) { markStamp('settings', key); state.dirty = (state.dirty || 0) + 1; saveDeferred(true); }
function stampChanges(before, snap) {
  const now = Date.now(), touched = new Set();
  for (const k of LISTS) {
    const prev = snap ? snap.prevMaps[k] : new Map((before[k] || []).map(x => [x.id, x]));
    const arr = state[k], len = arr.length;
    for (let i = 0; i < len; i++) {
      const x = arr[i];
      if (!x.id) continue;
      const p = prev.get(x.id);
      if (p !== undefined) {
        prev.delete(x.id);
        if (sameObj(p, x, true)) continue;
      }
      x._m = Math.max(now, ((p && p._m) || 0) + 1, (state.deleted[x.id] || 0) + 1); touched.add(k + x.id);
    }
      if (prev.size) {
        const liveEb = k === 'tx' ? new Set(arr.map(ebDelKey).filter(Boolean)) : null;
        for (const [id, p] of prev) if (id) {
          const ts = Math.max(now, (p._m || 0) + 1); state.deleted[id] = ts; touched.add(k + id);
          if (liveEb) { const dk = ebDelKey(p); if (dk && !liveEb.has(dk)) state.deleted[dk] = Math.max(ts, state.deleted[dk] || 0); }
        }
      }
  }
  for (const k of MAPS) {
    const a = before[k] || {}, b = state[k] || {};
    for (const key in a) if (a[key] !== b[key] && JSON.stringify(a[key]) !== JSON.stringify(b[key])) markStamp(k, key);
    for (const key in b) if (!(key in a) && b[key] !== undefined) markStamp(k, key);
  }
  for (const key of SHARED) {
    const a = before.settings?.[key], b = state.settings[key];
    if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) markStamp('settings', key);
  }
  state.dirty = (state.dirty || 0) + 1;
  return touched;
}
function change(fn, msg) {
  const before = coreSnapshot(), caches = { ohlcv: state.ohlcv, hist: state.hist, market: state.market };
  try { fn(); } catch (e) { state = restoreSnapshot(before, caches); toast(e.message); return false; }
  before.touched = stampChanges(JSON.parse(before.meta), before);
  before.prevMaps = null; before.after = coreRest();
  undoStack.push(before); if (undoStack.length > 15) undoStack.shift();
  saveDeferred(true, false, 60); render();
  if (_saveDefTimer) { clearPendingSave(); queueSave(60); } // se cuenta desde aquí para que primero se vea el cambio; si el pintado falla, vale el aviso anterior
  if (msg) toast(msg, true); return true;
}
// Solo se revierte lo que tocó aquel cambio: lo llegado después del banco o del otro dispositivo se queda
function undo() {
  const b = undoStack.pop(); if (!b) return;
  const cur = JSON.parse(stateCoreJson()), [was, then, mWas, mThen] = [b.rest, b.after.rest, b.meta, b.after.meta].map(s => JSON.parse(s)), hit = (k, x) => b.touched.has(k + x.id);
  const keep = (p = {}, q = {}, c = {}) => {
    const o = {};
    for (const k of new Set([...Object.keys(p), ...Object.keys(c)])) { const v = JSON.stringify(p[k]) === JSON.stringify(q[k]) ? c[k] : p[k]; if (v !== undefined) o[k] = v; }
    return o;
  };
  const rest = keep(was, then, cur);
  for (const k of ['settings', 'prices', 'snaps', 'apiBal', 'apiMargin']) rest[k] = keep(was[k], then[k], cur[k]);
  for (const k of MAPS) rest[k] = keep(mWas[k], mThen[k], cur[k]);
  if (rest.strategy && rest.strategy !== cur.strategy) rest.strategy._m = Date.now();
  for (const k of LOCAL_ONLY) rest.settings[k] = cur.settings[k];
  state = restoreSnapshot(b, { ohlcv: state.ohlcv, hist: state.hist, market: state.market });
  for (const k of LISTS) {
    const live = new Map(cur[k].map(x => [x.id, x])), old = new Set(state[k].map(x => x.id));
    rest[k] = state[k].filter(x => !x.id || hit(k, x) || live.has(x.id)).map(x => !x.id || hit(k, x) ? x : live.get(x.id)).concat(cur[k].filter(x => x.id && !old.has(x.id) && !hit(k, x)));
    for (const x of rest[k]) if (x.id) { delete cur.deleted[x.id]; if (k === 'tx') { const dk = ebDelKey(x); if (dk) delete cur.deleted[dk]; } }
  }
  Object.assign(state, rest, { deleted: cur.deleted, stamps: cur.stamps, dirty: cur.dirty });
  stampChanges(cur); save(); render(); toast('Cambio deshecho');
}
function toast(text, canUndo = false) {
  clearTimeout(toastTimer); $('toast-text').textContent = text; $('toast-undo').hidden = !canUndo; $('toast').hidden = false;
  toastTimer = setTimeout(() => $('toast').hidden = true, canUndo ? 6000 : 4000);
}

// ===== Sincronización cifrada entre dispositivos =====
function b64u(b) { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function syncKey() { const raw = ub64(state.settings.sync); return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function syncId() { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('caudal:' + state.settings.sync)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40); }
// No es una copia: quien la pide la convierte en texto en el acto
function syncPayload() { const { workerInfo, syncError, ohlcv, hist, market, prices, ...o } = state; o.settings = { ...state.settings }; for (const k of LOCAL_ONLY) delete o.settings[k]; return o; }
async function encrypt(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), data = new TextEncoder().encode(JSON.stringify(obj));
  let body = data; if (typeof CompressionStream === 'function') body = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await syncKey(), body);
  return b64u(iv) + '.' + b64u(ct) + '.' + (body === data ? 'r' : 'z');
}
async function decrypt(s) {
  const [iv, ct, mode] = s.split('.'); let pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(iv) }, await syncKey(), ub64(ct)));
  if (mode === 'z') pt = new Uint8Array(await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return safeJsonParse(new TextDecoder().decode(pt));
}
// Patrimonio de un mismo día en dos dispositivos: gana el más reciente; a igualdad, el más completo y luego un orden fijo (los dos eligen el mismo)
function snapWins(a, b) {
  const d = (a._m || 0) - (b._m || 0) || Object.keys(a).length - Object.keys(b).length;
  return d ? d > 0 : JSON.stringify(a) > JSON.stringify(b);
}
function ebDelKey(t) {
  if (!t || t.src !== 'enablebanking') return '';
  return t.extId ? 'eb:' + t.acc + '|' + t.extId : 'ebk:' + t.acc + '|' + (t.date || '') + '|' + Math.round((+t.amount || 0) * 100) + '|' + String(t.desc || '').trim().toLowerCase().slice(0, 60);
}
function mergeStates(local, remote) {
  remote = stripUnsafeKeys(remote && typeof remote === 'object' ? remote : {});
  const out = clone(local), st = (o, g, k) => (o.stamps && o.stamps[g] && o.stamps[g][k]) || 0;
  out.deleted = { ...(remote.deleted || {}) }; for (const [k, v] of Object.entries(local.deleted || {})) if (!UNSAFE_KEYS.has(k)) out.deleted[k] = Math.max(v, out.deleted[k] || 0);
  for (const k of LISTS) {
    const m = new Map(); for (const x of local[k] || []) m.set(x.id || JSON.stringify(x), x);
    for (const x of remote[k] || []) { const key = x.id || JSON.stringify(x), l = m.get(key); if (!l || (x._m || 0) > (l._m || 0)) m.set(key, x); }
    out[k] = [...m.values()].filter(x => (!x.id || !(out.deleted[x.id] >= (x._m || 0))) && (k !== 'tx' || !(out.deleted[ebDelKey(x)] >= (x._m || 0))));
  }
  out.stamps = clone(local.stamps || {});
  for (const g of [...MAPS, 'settings']) {
    const lo = g === 'settings' ? local.settings : local[g] || {}, re = g === 'settings' ? remote.settings || {} : remote[g] || {}, dst = g === 'settings' ? out.settings : out[g];
    const keys = g === 'settings' ? SHARED : [...new Set([...Object.keys(lo), ...Object.keys(re), ...Object.keys((remote.stamps || {})[g] || {})])];
    for (const key of keys) {
      if (UNSAFE_KEYS.has(key)) continue;
      const rs = st(remote, g, key), ls = st(local, g, key);
      if (rs > ls) { if (re[key] === undefined) delete dst[key]; else dst[key] = clone(re[key]); (out.stamps[g] = out.stamps[g] || {})[key] = rs; }
      else if (!ls && !rs && dst[key] === undefined && re[key] !== undefined) dst[key] = clone(re[key]);
    }
  }
  for (const [k, v] of Object.entries(remote.prices || {})) if (!UNSAFE_KEYS.has(k) && (!out.prices[k] || (v.ts || 0) > (out.prices[k].ts || 0))) out.prices[k] = v;
  out.hist = { ...(remote.hist || {}), ...out.hist };
  for (const [d, v] of Object.entries(remote.snaps || {})) if (!UNSAFE_KEYS.has(d) && (!out.snaps[d] || snapWins(v, out.snaps[d]))) out.snaps[d] = v;
  out.ohlcv = { ...(remote.ohlcv || {}), ...out.ohlcv };
  for (const [k, v] of Object.entries(remote.apiBal || {})) if (!UNSAFE_KEYS.has(k) && (!out.apiBal[k] || (v.ts || 0) > (out.apiBal[k].ts || 0))) out.apiBal[k] = v;
  for (const [k, v] of Object.entries(remote.apiMargin || {})) if (!UNSAFE_KEYS.has(k) && (!out.apiMargin[k] || (v.ts || 0) > (out.apiMargin[k].ts || 0))) out.apiMargin[k] = v;
  if (remote.strategy && (!out.strategy || (remote.strategy._m || 0) > (out.strategy._m || 0))) out.strategy = clone(remote.strategy);
  if ((remote.apiTs || 0) > (local.apiTs || 0)) { out.apiDerivs = remote.apiDerivs || []; out.apiOrders = remote.apiOrders || []; out.apiTs = remote.apiTs; }
  out.updated = Math.max(local.updated || 0, remote.updated || 0);
  return out;
}
let syncTimer = 0, syncRetryTimer = 0, syncBusy = false, syncAgain = false, syncState = '';
const syncOn = () => !!(state.settings.sync && (state.settings.worker || state.settings.workerFallback || (state.settings.workerMirrors && state.settings.workerMirrors.length)));
function scheduleSync(ms = 1500) { if (!syncOn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), ms); }
async function syncNow(manual = false) {
  if (!syncOn()) return;
  if (syncBusy) { syncAgain = true; return; }
  if (navigator.onLine === false) { syncState = 'off'; paintSync(); return; }
  clearTimeout(syncRetryTimer); syncRetryTimer = 0;
  syncBusy = true; syncState = 'busy'; paintSync();
  try {
    const id = await syncId();
    let changed = false, conflictCurrent = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = conflictCurrent || await api('/sync/' + id).catch(e => { if (e.status === 404 || /404|no hay copia/i.test(e.message)) return null; throw e; });
      conflictCurrent = null;
      if (r && r.data && (r.updated || 0) > (state.settings.lastRemote || 0)) {
        const remote = migrate(await decrypt(r.data));
        // Captura LOCAL_ONLY justo antes de fusionar para no pisar cambios locales concurrentes
        const liveKeep = {}; for (const k of LOCAL_ONLY) liveKeep[k] = state.settings[k];
        state = migrate(mergeStates(state, remote)); Object.assign(state.settings, liveKeep);
        state.settings.lastRemote = r.updated; changed = true;
        // Los dos dispositivos pueden haber bajado del banco el mismo movimiento, cada uno con su id
        if (dedupeBankTransactions(state, { sameExt: true })) state.dirty = (state.dirty || 0) + 1;
        // Si aquí hay días pasados mejores que los del remoto, se suben para que ambos dispositivos muestren lo mismo
        if (Object.keys(state.snaps).some(d => d < today() && JSON.stringify(state.snaps[d]) !== JSON.stringify(remote.snaps[d]))) state.dirty = (state.dirty || 0) + 1;
        invalidateCalcCache();
        if (typeof filt === 'object' && filt && (!filt.m || !state.tx.some(t => monthKey(t.date) === filt.m)) && state.tx.length) {
          let maxM = ''; for (const t of state.tx) { const mk = monthKey(t.date); if (mk > maxM) maxM = mk; }
          filt.m = maxM;
        }
        // Persiste el merge remoto de inmediato para no perderlo si el PUT posterior falla
        persistState(true);
      }
      const needPush = !r || (state.dirty || 0) !== (state.settings.pushed || 0);
      if (!needPush) break;
      const pushing = state.dirty || 0;
      const baseUpdated = (r && r.updated) || 0;
      const up = Math.max(Date.now(), baseUpdated + 1, (state.settings.lastRemote || 0) + 1);
      try {
        await api('/sync/' + id, { method: 'PUT', body: JSON.stringify({ updated: up, baseUpdated, device: state.settings.deviceId, data: await encrypt(syncPayload()) }) });
        state.settings.lastRemote = up; state.settings.lastPush = up; state.settings.pushed = pushing;
        break;
      } catch (putErr) {
        if (putErr && putErr.status === 409 && attempt < 2) {
          conflictCurrent = (putErr.data && putErr.data.current) || null;
          continue;
        }
        throw putErr;
      }
    }
    state.settings.lastSync = Date.now(); state.settings.syncRetries = 0; state.syncError = '';
    persistState(true);
    syncState = 'ok'; if (changed && ready) render(); if (manual) toast(changed ? 'Sincronizado: hay datos nuevos del otro dispositivo' : 'Sincronizado');
  } catch (e) {
    const rawMsg = String(e.message || e);
    const niceMsg = /AES key|OperationError|atob|invalid character/i.test(rawMsg)
      ? 'La clave de sincronización es inválida o está incompleta. Genera una nueva o vuelve a vincular.'
      : rawMsg;
    syncState = 'err'; state.syncError = niceMsg; state.settings.syncRetries = (state.settings.syncRetries || 0) + 1;
    const waits = [5000, 15000, 60000, 300000], wait = waits[Math.min(state.settings.syncRetries - 1, waits.length - 1)];
    if (syncOn() && navigator.onLine !== false) syncRetryTimer = setTimeout(() => syncNow(false), wait);
    if (/conflicto/i.test(rawMsg) && state.settings.syncRetries <= 3) syncAgain = true;
    if (manual) toast('No se pudo sincronizar: ' + niceMsg + ' · se reintentará automáticamente.');
  } finally { syncBusy = false; paintSync(); if (syncAgain) { syncAgain = false; scheduleSync(450); } }
}
function ago(t) { if (!t) return ''; const s = (Date.now() - t) / 1000; return s < 60 ? 'ahora mismo' : s < 3600 ? 'hace ' + Math.floor(s / 60) + ' min' : s < 86400 ? 'hace ' + Math.floor(s / 3600) + ' h' : 'el ' + fmtDate(localDate(new Date(t))); }
function paintSync() {
  const on = syncOn(), t = state.settings.lastSync;
  const clsDot = !on ? '' : syncState === 'busy' ? 'busy' : syncState === 'err' || syncState === 'off' ? 'err' : t ? 'ok' : '';
  const txt = !on ? 'Solo local' : syncState === 'busy' ? 'Sincronizando…' : syncState === 'err' ? 'Reintentar sync' : syncState === 'off' ? 'Sin conexión' : 'Al día ' + ago(t);
  for (const id of ['sync-side', 'sync-drawer']) if ($(id)) $(id).innerHTML = '<span class="dot ' + clsDot + '"></span>' + txt;
  $$('[data-syncstate]').forEach(e => e.innerHTML = '<span class="row" style="gap:8px"><span class="dot ' + clsDot + '"></span>' + txt + (syncState === 'err' && state.syncError ? ' · <span class="down">' + esc(state.syncError) + '</span>' : '') + '</span>');
}
function pairLink() {
  const p = { w: state.settings.worker, t: state.settings.token, s: state.settings.sync };
  if (state.settings.workerFallback) p.f = state.settings.workerFallback;
  if (Array.isArray(state.settings.workerMirrors) && state.settings.workerMirrors.length) p.m = state.settings.workerMirrors;
  return location.origin + location.pathname + '#pair=' + b64u(new TextEncoder().encode(JSON.stringify(p)));
}
function isPrivateHost(h) {
  const host = String(h || '').toLowerCase().replace(/\.$/, '');
  if (!host || host.includes(':') || host.startsWith('[')) return true;
  if (host === 'localhost' || /\.(localhost|local|internal|home|lan|arpa)$/.test(host)) return true;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return !host.includes('.');
}
function isSafeWorkerUrl(u) {
  const s = String(u || '').trim();
  if (!s) return false;
  try {
    const p = new URL(s);
    if (p.username || p.password) return false;
    if (p.protocol === 'https:') return !isPrivateHost(p.hostname);
    const localApp = typeof location === 'object' && (location.hostname === '127.0.0.1' || location.hostname === 'localhost');
    return localApp && p.protocol === 'http:' && (p.hostname === '127.0.0.1' || p.hostname === 'localhost');
  } catch { return false; }
}
function hostOf(u) { try { return new URL(u).host.toLowerCase(); } catch { return ''; } }
function applyPairData(cfg, hasLocal) {
  Object.assign(state.settings, {
    worker: cfg.w,
    workerFallback: cfg.f,
    workerMirrors: cfg.mirrors,
    token: cfg.token,
    sync: cfg.sync,
    lastSync: 0, lastRemote: 0, lastPush: 0,
    pushed: hasLocal ? -1 : (state.dirty || 0),
    syncRetries: 0
  });
  if (typeof resetWorkerRoute === 'function') resetWorkerRoute();
  state.syncError = '';
  persistState(true);
  setTimeout(async () => {
    await syncNow(true);
    if (ready) render();
    if (syncState === 'ok') toast('Dispositivo vinculado: tus datos ya están aquí');
    syncBalances();
  }, 50);
}
function confirmPairDialog(cfg, hasLocal, hostChanged) {
  const hosts = [...new Set([cfg.w, cfg.f, ...cfg.mirrors].map(hostOf).filter(Boolean))];
  const destText = hosts.join(', ');
  const openDlg = () => {
    if (typeof modal === 'function' && $('modal')) {
      modal('Confirmar vinculación',
        '<div class="callout warn mb-12">Este enlace quiere conectar tu app con <b>' + esc(destText) + '</b>'
        + (hostChanged ? ' (servidor nuevo o distinto al actual)' : '')
        + '.</div>'
        + '<p class="muted">' + (hasLocal
          ? 'Este dispositivo ya tiene datos guardados. Si aceptas, se sustituirá la configuración de sincronización y tus datos locales se subirán cifrados a ese servidor.'
          : 'Este dispositivo ya tenía una sincronización configurada. Si aceptas, se sustituirá por la del enlace.') + '</p>'
        + '<div class="row mt-16">' + btn('Cancelar', 'id="pair-cancel"') + btn('Confirmar vinculación', 'id="pair-confirm"', 'danger') + '</div>');
      $('pair-cancel').onclick = () => { $('modal').close(); toast('Vinculación cancelada.'); };
      $('pair-confirm').onclick = () => { $('modal').close(); applyPairData(cfg, hasLocal); };
    } else if (confirm('¿Vincular Finanzas con ' + destText + '? Se sustituirá la configuración de sincronización' + (hasLocal ? ' y se subirán tus datos locales a ese servidor.' : '.'))) {
      applyPairData(cfg, hasLocal);
    } else {
      toast('Vinculación cancelada.');
    }
  };
  if (ready) openDlg(); else setTimeout(openDlg, 80);
}
function readPair() {
  const m = location.hash.match(/#pair=([\w-]+)/); if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const o = safeJsonParse(new TextDecoder().decode(ub64(m[1])));
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0;
    if ((o.w && !isSafeWorkerUrl(o.w)) || (o.f && !isSafeWorkerUrl(o.f))) throw 0;
    if (Array.isArray(o.m) && o.m.some(u => !isSafeWorkerUrl(u))) throw 0;
    const w = o.w ? String(o.w).trim().replace(/\/+$/, '') : '';
    const f = o.f ? String(o.f).trim().replace(/\/+$/, '') : '';
    const mirrors = Array.isArray(o.m) ? o.m.map(u => String(u).trim().replace(/\/+$/, '')) : [];
    const sync = typeof o.s === 'string' ? o.s.trim() : '';
    const token = typeof o.t === 'string' ? o.t : '';
    if (!sync || (!w && !f)) throw 0;
    const hasLocal = !!(state.accounts.length || state.tx.length || state.ledger.length || (state.derivs && state.derivs.length) || (state.goals && state.goals.length) || (state.dirty || 0) > 0);
    const curHosts = new Set([state.settings.worker, state.settings.workerFallback, ...(Array.isArray(state.settings.workerMirrors) ? state.settings.workerMirrors : [])].map(hostOf).filter(Boolean));
    const newHosts = [w, f, ...mirrors].map(hostOf).filter(Boolean);
    const hasPriorSync = !!(state.settings.sync || curHosts.size);
    const hostChanged = hasPriorSync && newHosts.some(h => !curHosts.has(h));
    const cfg = { w, f, mirrors, token, sync };
    if (hasLocal || hasPriorSync || hostChanged) {
      confirmPairDialog(cfg, hasLocal, hostChanged);
      return false;
    }
    applyPairData(cfg, false);
    return true;
  } catch (e) { setTimeout(() => toast('El enlace de vinculación no es válido o usa una URL no segura.'), 50); return false; }
}

const accById = id => (typeof txMemo === 'function' ? txMemo('accMap', () => new Map(state.accounts.map(a => [a.id, a]))).get(id) : state.accounts.find(a => a.id === id));
const accName = id => accById(id)?.name || 'Cuenta';
const accCur = a => (a.currency || 'EUR').toUpperCase();
function instKey(a) {
  const s = String(a?.inst || a?.name || a?.api || '').toLowerCase();
  if (/santander/.test(s)) return 'santander';
  if (/revolut/.test(s)) return 'revolut';
  if (/kucoin/.test(s)) return 'kucoin';
  if (/kraken/.test(s)) return 'kraken';
  if (/binance/.test(s)) return 'binance';
  return '';
}
const ASSET_COLORS = { BTC: '#f7931a', ETH: '#627eea', SOL: '#14b8a6', USDT: '#26a17b', USDC: '#2775ca', BNB: '#d8a51b', EUR: '#3b82f6', XRP: '#4b5563', ADA: '#0033ad', DOGE: '#c2a633', KCS: '#23af91', DOT: '#e6007a', AVAX: '#e84142', LINK: '#2a5ada' };
function assetColor(sym) {
  if (ASSET_COLORS[sym]) return ASSET_COLORS[sym];
  let h = 0; for (const c of String(sym || '')) h = (h * 31 + c.charCodeAt(0)) % 997;
  return PAL[h % PAL.length];
}
