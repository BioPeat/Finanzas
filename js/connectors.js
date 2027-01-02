// ===== Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker =====
"use strict";

let activeWorkerBase = '';
const normBase = u => String(u || '').trim().replace(/\/+$/, '');
function resetWorkerRoute() { activeWorkerBase = ''; }
function workerEndpoints() {
  const raw = [activeWorkerBase, state.settings.worker, state.settings.workerFallback, ...(Array.isArray(state.settings.workerMirrors) ? state.settings.workerMirrors : [])];
  const seen = new Set(), out = [];
  for (const u of raw) {
    const n = normBase(u);
    if (n && !seen.has(n) && (typeof isSafeWorkerUrl !== 'function' || isSafeWorkerUrl(n))) { seen.add(n); out.push(n); }
  }
  return out;
}
function rememberWorkerMirrors(info) {
  if (!info || !Array.isArray(info.mirrors)) return;
  const main = normBase(state.settings.worker);
  const next = [...new Set(info.mirrors.map(normBase).filter(u => u && u !== main && (typeof isSafeWorkerUrl !== 'function' || isSafeWorkerUrl(u))))];
  const cur = Array.isArray(state.settings.workerMirrors) ? state.settings.workerMirrors : [];
  if (JSON.stringify(cur) !== JSON.stringify(next)) {
    state.settings.workerMirrors = next;
    save(false);
  }
}

const TOKEN_ERR = 'Tu servidor no reconoce el TOKEN de este dispositivo. Si Finanzas funciona en otro dispositivo, abre allí Ajustes y pulsa «Vincular con QR». Si no funciona en ninguno, pulsa «Copiar TOKEN» en Ajustes y ponlo en Cloudflare como secreto TOKEN.';
async function api(path, opts = {}) {
  flushPending(); // local primero: lo pendiente se guarda antes de usar la red
  const bases = workerEndpoints();
  if (!bases.length) throw Error('Falta configurar el Worker en Ajustes.');
  const httpErr = (msg, status, data = null) => { const e = Error(msg); e.status = status; e.data = data; return e; };
  let lastNetErr = null;
  for (let i = 0; i < bases.length; i++) {
    const base = bases[i], hasMore = i < bases.length - 1;
    const ms = (hasMore && (!opts.timeout || opts.timeout <= 20000)) ? 7500 : (opts.timeout || 20000);
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(base + path, { method: opts.method || 'GET', body: opts.body, headers: { 'X-Caudal-Token': state.settings.token || '', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, signal: ctl.signal });
      if (((r.status >= 520 && r.status <= 530) || (r.status === 504 && (!opts.method || opts.method === 'GET'))) && hasMore) continue;
      const j = await r.json().catch(() => null);
      if (r.status === 401) throw httpErr(TOKEN_ERR, r.status, j);
      if (r.status === 403) throw httpErr('Origen bloqueado. En Cloudflare, ALLOWED_ORIGIN debe ser exactamente ' + location.origin + ' (sin barra final). Guarda y vuelve a desplegar el Worker.', r.status, j);
      if (r.status === 404 && !j?.error) throw httpErr('Ruta no disponible en el Worker (actualiza worker.js a w6 en Cloudflare).', r.status, j);
      if (!r.ok) throw httpErr((j && j.error) || ('Error del Worker (' + r.status + ')'), r.status, j);
      activeWorkerBase = base;
      if (path === '/ping' || path === '/credentials') rememberWorkerMirrors(j);
      return j;
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) {
        lastNetErr = e;
        if (hasMore) continue;
        const hint = bases.length === 1
          ? ' Si usas *.workers.dev desde España durante bloqueos de red/operadora a Cloudflare, añade una URL de respaldo en Ajustes.'
          : ' Comprueba tu conexión o las URLs del servidor en Ajustes.';
        throw Error((e.name === 'AbortError' ? 'El servidor no responde (tiempo agotado).' : 'No se pudo conectar con el servidor.') + hint);
      }
      throw e;
    } finally { clearTimeout(tm); }
  }
  throw lastNetErr || Error('No se pudo conectar con el servidor.');
}

const EXCH = { binance: 'Binance', kraken: 'Kraken', kraken_futures: 'Kraken Futures', kucoin: 'KuCoin', okx: 'OKX BTC_CORE', okx_eth: 'OKX ETH_ALPHA', bybit: 'Bybit' };
let balBusy = false;

async function syncBalances(manual = false) {
  if (!workerEndpoints().length || balBusy) return; balBusy = true;
  try {
    const before = clone(state), errs = []; let structural = false;
    try {
      const r = await api('/balances', { timeout: 30000 });
      const failedEx = new Set(Object.keys(r.errors || {}));
      const okEx = new Set(Object.keys(r.exchanges || {}));
      const derivs = (state.apiDerivs || []).filter(p => !okEx.has(p.exchange || accById(p.acc)?.api) && failedEx.has(p.exchange || accById(p.acc)?.api));
      const orders = (state.apiOrders || []).filter(o => !okEx.has(o.exchange || accById(o.acc)?.api) && failedEx.has(o.exchange || accById(o.acc)?.api));
      for (const [ex, data] of Object.entries(r.exchanges || {})) {
        let a = state.accounts.find(x => x.api === ex);
        if (!a) { a = { id: 'a_api_' + ex, name: EXCH[ex] || ex, kind: 'exchange', inst: EXCH[ex] || ex, currency: 'EUR', api: ex, reportsSpain: ex === 'binance' }; state.accounts.push(a); structural = true; }
        const assets = {}; for (const [k, v] of Object.entries(data.assets || {})) { const s = normAsset(k); assets[s] = (assets[s] || 0) + (+v || 0); ensureAsset(s); }
        state.apiBal[a.id] = { ts: Date.now(), assets };
        if (data.margin) state.apiMargin[a.id] = { ts: Date.now(), ...data.margin };
        for (const p of data.positions || []) derivs.push({ ...p, acc: a.id, exchange: p.exchange || ex });
        for (const o of data.openOrders || []) orders.push({ ...o, acc: a.id, exchange: o.exchange || ex });
        for (const w of data.warnings || []) errs.push((EXCH[ex] || ex) + ': ' + w);
      }
      for (const [ex, e] of Object.entries(r.errors || {})) errs.push((EXCH[ex] || ex) + ': ' + e);
      state.apiDerivs = derivs;
      state.apiOrders = orders;
      state.apiTs = Date.now(); // solo si ha respondido: un intento sin cobertura no debe retrasar el siguiente ni ganar a los datos buenos de otro dispositivo
    } catch (exErr) {
      errs.push(exErr.message);
    }
    if (structural) { stampChanges(before); save(); } else save(false);
    await syncOnChainWallets(false);
    const bankRes = await syncConnectedBanks(false, { force: manual });
    if (bankRes?.errors?.length) errs.push(...bankRes.errors);
    state.apiErrors = errs;
    await refreshPrices();
    snapshot();
    if (manual) toast(errs.length ? 'Actualizado con avisos: ' + errs.join(' · ') : 'Saldos y derivados actualizados');
  } catch (e) { state.apiErrors = [e.message]; if (manual) toast(e.message); }
  finally { balBusy = false; if (ready) render(); }
}

async function syncExchangeHistory(ex) {
  if (!state.settings.worker) return toast('Configura el Worker en Ajustes.');
  try {
    toast('Importando historial de ' + (EXCH[ex] || ex) + '…');
    const r = await api('/history?exchange=' + encodeURIComponent(ex), { timeout: 30000 });
    const rows = r.rows || [];
    if (!rows.length) return toast('No se encontraron operaciones nuevas en ' + (EXCH[ex] || ex));
    let added = 0, dup = 0;
    change(() => {
      let a = state.accounts.find(x => x.api === ex);
      if (!a) { a = { id: 'a_api_' + ex, name: EXCH[ex] || ex, kind: 'exchange', inst: EXCH[ex] || ex, currency: 'EUR', api: ex }; state.accounts.push(a); }
      const seen = new Map(state.ledger.map(l => [lgKey(l), l]));
      rows.forEach((p, i) => {
        const asset = normAsset(p.asset); ensureAsset(asset);
        const l = { id: 'l_' + uid() + i, acc: a.id, t: p.t, asset, change: p.change, kind: safeOpKind(p.kind || 'trade'), ref: p.ref || '', note: p.note || '', src: 'api:' + ex };
        // El Worker marca todo «earn» de Kraken como recompensa; mover saldo a Earn no lo es (corrige también lo ya guardado)
        if (ex === 'kraken' && /^earn · /.test(l.note)) { const old = seen.get(lgKey(l)); l.kind = krakenKind('earn', l.note.slice(7)); if (old && old.kind !== l.kind) { old.kind = l.kind; seen.set(lgKey(old), old); } }
        const k = lgKey(l); if (seen.has(k)) { dup++; return; } seen.set(k, l); state.ledger.push(l); added++;
      });
    }, added + ' operaciones de ' + (EXCH[ex] || ex) + ' sincronizadas' + (dup ? ' · ' + dup + ' ya estaban' : ''));
  } catch (e) { toast('Historial ' + ex + ': ' + e.message); }
}

async function syncOnChainWallets(manual = false) {
  const wallets = state.accounts.filter(a => a.kind === 'wallet' && a.chain && a.address);
  if (!wallets.length) return;
  let updated = 0;
  for (const w of wallets) {
    try {
      let data = null;
      if (state.settings.worker) {
        data = await api('/onchain?chain=' + encodeURIComponent(w.chain) + '&address=' + encodeURIComponent(w.address));
      } else if (w.chain === 'btc') {
        const r = await fetch('https://mempool.space/api/address/' + encodeURIComponent(w.address));
        if (r.ok) { const j = await r.json(); const c = (j.chain_stats?.funded_txo_sum || 0) - (j.chain_stats?.spent_txo_sum || 0); data = { assets: { BTC: c / 1e8 } }; }
      }
      if (data && data.assets) {
        const assets = {}; for (const [k, v] of Object.entries(data.assets)) { const s = normAsset(k); assets[s] = (+v || 0); ensureAsset(s); }
        state.apiBal[w.id] = { ts: Date.now(), assets };
        updated++;
      }
    } catch (e) { if (manual) toast(w.name + ': ' + e.message); }
  }
  if (updated) { save(false); if (manual) { await refreshPrices(); toast('Wallets on-chain actualizadas'); } }
}

// ===== Open Banking PSD2 gratuito (Enable Banking) =====
function isFileImportSrc(src) {
  const s = String(src || '');
  return !!s && s !== 'enablebanking' && s !== 'manual' && (/\.(xlsx?|csv|ofx|qfx|qif)$/i.test(s) || s === 'gemini-ia');
}
function hasUploadedBankExcel(accId) {
  return state.tx.some(t => t.acc === accId && isFileImportSrc(t.src));
}
function purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: true }) {
  if (!acc) return { removedTx: 0, removedAccs: 0 };
  const beforeTx = state.tx.length;
  state.tx = state.tx.filter(t => !(t.acc === acc.id && isFileImportSrc(t.src)));
  let removedTx = beforeTx - state.tx.length, removedAccs = 0;
  delete acc.fmt;
  delete acc.ebPending;
  acc.manualBal = 0;
  if (acc.ebUid) acc.useApi = true;
  const targetInst = instKey(acc);
  if (opts.removeSiblingExcelAccounts !== false && targetInst) {
    const siblings = state.accounts.filter(other =>
      other.id !== acc.id && other.kind === 'bank' && !other.ebUid && instKey(other) === targetInst && accCur(other) === accCur(acc)
      && (other.fmt === targetInst || state.tx.some(t => t.acc === other.id && isFileImportSrc(t.src)) || !state.tx.some(t => t.acc === other.id && t.src === 'manual'))
    );
    if (siblings.length) {
      const sibIds = new Set(siblings.map(x => x.id));
      const b2 = state.tx.length;
      state.tx = state.tx.filter(t => !sibIds.has(t.acc));
      removedTx += b2 - state.tx.length;
      state.accounts = state.accounts.filter(a => !sibIds.has(a.id));
      for (const sid of sibIds) delete state.apiBal[sid];
      removedAccs = siblings.length;
      if (typeof activeAccId === 'string' && sibIds.has(activeAccId)) activeAccId = acc.id;
    }
  }
  return { removedTx, removedAccs };
}
async function purgeBankExcelByAccId(accId) {
  const acc = accById(accId);
  if (!acc) return;
  let removed = 0;
  change(() => {
    const res = purgeBankExcelForAccount(acc, { removeSiblingExcelAccounts: true });
    removed = res.removedTx;
    if (!acc.ebUid) acc.ebPending = true;
  }, removed ? 'Excel eliminado (' + removed + ' movimientos)' : 'Datos de Excel limpiados');
  if (acc.ebUid) await syncConnectedBanks(true, { force: true, fullHistory: true });
}
function reconcileEnableBankingAccounts() {
  const ebAccs = state.accounts.filter(a => a.ebUid);
  let purged = false;
  if (ebAccs.length) {
    const needPurge = ebAccs.some(a => hasUploadedBankExcel(a.id) || (instKey(a) && state.accounts.some(o => o.id !== a.id && o.kind === 'bank' && !o.ebUid && instKey(o) === instKey(a) && accCur(o) === accCur(a))));
    if (needPurge) {
      const before = clone(state);
      for (const a of ebAccs) purgeBankExcelForAccount(a, { removeSiblingExcelAccounts: true });
      stampChanges(before);
      save();
      purged = true;
    }
  }
  const workerUrl = normBase(state.settings.worker || '');
  const isRealWorker = !!workerUrl && !/^https:\/\/worker\.test\b/i.test(workerUrl);
  if (isRealWorker && state.workerInfo?.openBanking && !state.stamps?.migrations?.santanderExcelPurged) {
    const sanExcel = state.accounts.filter(a => a.kind === 'bank' && !a.ebUid && instKey(a) === 'santander' && state.tx.some(t => t.acc === a.id && isFileImportSrc(t.src)));
    const onlySampleFixture = sanExcel.length && sanExcel.every(a => state.tx.filter(t => t.acc === a.id && isFileImportSrc(t.src)).every(t => t.src === 'santander_ejemplo.xlsx'));
    if (sanExcel.length && !onlySampleFixture) {
      if (typeof autoBackup === 'function') autoBackup(true);
      const before = clone(state);
      const keep = sanExcel[0];
      purgeBankExcelForAccount(keep, { removeSiblingExcelAccounts: true });
      keep.ebPending = true;
      state.stamps.migrations = { ...(state.stamps.migrations || {}), santanderExcelPurged: Date.now() };
      stampChanges(before);
      save();
      purged = true;
      toast('Excel de Santander eliminado. Autoriza Enable Banking en Cuentas para sincronizar.');
    }
  }
  if (purged && ready) render();
}

const EB_COUNTRIES = [['ES', 'España (ES)'], ['LT', 'Lituania · Revolut (LT)'], ['DE', 'Alemania · N26 (DE)'], ['IE', 'Irlanda (IE)'], ['FR', 'Francia (FR)'], ['PT', 'Portugal (PT)'], ['IT', 'Italia (IT)'], ['NL', 'Países Bajos (NL)']];
async function openBankConnectModal(initialFilter = '') {
  const hasEB = !!(state.settings.worker && state.workerInfo?.openBanking);
  modal('Conectar banco automático (PSD2 gratuito)', !state.settings.worker
    ? callout('Para conectar tu banco automáticamente con Open Banking necesitas configurar antes tu Cloudflare Worker en Ajustes.', 'info') + '<div class="row ch-actions">' + btn('Ir a Ajustes', 'data-go="ajustes"', 'primary') + bAct('Importar Excel / CSV ahora', 'import') + '</div>'
    : !hasEB
      ? '<p class="ch-note">Finanzas soporta conexión bancaria oficial PSD2 mediante <b>Enable Banking</b> (compatible con <b>Banco Santander, Revolut, BBVA, CaixaBank, ING, Sabadell, N26 y +2.500 bancos europeos</b>).</p>'
        + callout('Guarda tu <code>ENABLE_BANKING_APP_ID</code> y <code>ENABLE_BANKING_PRIVATE_KEY</code> directamente desde el Centro de conexiones sin salir de la app.')
        + '<div class="row ch-actions">' + btn('Configurar PSD2 en la app', 'id="eb-go-hub"', 'primary') + bAct('Subir Excel / CSV mientras tanto', 'import') + '</div>'
      : '<p class="ch-note">Elige el país y tu entidad para autorizar acceso oficial PSD2 de <b>solo lectura</b> durante hasta 180 días (el máximo legal PSD2 que permite tu banco: Santander, Revolut, BBVA, CaixaBank, ING, Sabadell, N26 y +2.500 bancos).</p>'
        + '<div class="form">' + fSel('eb-country', '<span class="ch-label">País</span>', EB_COUNTRIES, 'ES', 'ch-field') + '<label class="f ch-field"><span class="ch-label">Buscar entidad</span><input type="search" id="eb-filter" class="ch-input" value="' + esc(initialFilter) + '" placeholder="Santander, Revolut, BBVA, CaixaBank, ING…"></label></div>'
        + '<div id="eb-list" class="ch-bank-list"><p class="muted">Cargando bancos autorizados…</p></div>');
  if (!hasEB && $('eb-go-hub')) $('eb-go-hub').onclick = () => openConnectHub('bancos');
  if (!hasEB) return;
  const fetchBanks = async () => {
    try {
      const c = val('eb-country') || 'ES', all = (await api('/bank/aspsps?country=' + encodeURIComponent(c))).aspsps || [];
      const paintList = () => {
        const q = val('eb-filter').toLowerCase(), list = all.filter(x => !q || String(x.name || '').toLowerCase().includes(q)).slice(0, 40);
        $('eb-list').innerHTML = list.length ? list.map(b => {
          const maxDays = +b.maximum_consent_validity ? Math.round(+b.maximum_consent_validity / 86400) : 0;
          return '<button type="button" class="account-line ch-bank-item" data-eb-name="' + esc(b.name) + '" data-eb-country="' + esc(b.country || c) + '" data-eb-max-valid="' + esc(b.maximum_consent_validity || '') + '"><span class="account-mark">' + ico('bank') + '</span><span><b>' + esc(b.name) + '</b><small>' + esc(b.country || c) + ' · PSD2' + (maxDays ? ' · hasta ' + maxDays + ' días' : '') + '</small></span>' + tag('Autorizar →', 'brand') + '</button>';
        }).join('') : '<p class="muted">Ningún banco coincide con el filtro.</p>';
        $('eb-list').onclick = e => { const b = e.target.closest('[data-eb-name]'); if (b) startBankAuth(b.dataset.ebName, b.dataset.ebCountry, +b.dataset.ebMaxValid || 0); };
      };
      $('eb-filter').oninput = paintList;
      paintList();
    } catch (e) { $('eb-list').innerHTML = callout(esc(e.message), 'err'); }
  };
  $('eb-country').onchange = fetchBanks;
  fetchBanks();
}

async function startBankAuth(aspspName, country, maxValidSec = 0) {
  try {
    toast('Preparando autorización oficial con ' + aspspName + '…');
    const redirectUrl = location.origin + location.pathname.replace(/\/index\.html$/i, '/');
    const st = 'eb_' + (typeof randKey === 'function' ? randKey(16) : uid());
    const pending = JSON.stringify({ state: st, aspspName, country, ts: Date.now() });
    try { localStorage.setItem('eb_pending', pending); } catch (e) { }
    try { sessionStorage.setItem('eb_pending', pending); } catch (e) { }
    const r = await api('/bank/auth', { method: 'POST', body: JSON.stringify({ aspspName, country, redirectUrl, state: st, maxValidSec: +maxValidSec || 0 }) });
    if (r.url) {
      const rawUrl = String(r.url).trim();
      let parsedUrl = null;
      try { parsedUrl = new URL(rawUrl); } catch (e) { }
      if (!/^https:\/\//i.test(rawUrl) || !parsedUrl || parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
        throw new Error('La URL de autorización bancaria no es válida (debe usar https://).');
      }
      location.href = parsedUrl.href;
    } else throw new Error('No se recibió URL de autorización del banco.');
  } catch (e) { toast('Open Banking: ' + e.message); }
}

async function quickAuthorizeSantander() {
  if (!state.settings.worker || !state.workerInfo?.openBanking) return openBankConnectModal('Santander');
  try {
    toast('Conectando con Banco Santander (PSD2)…');
    const r = await api('/bank/aspsps?country=ES');
    const list = (r.aspsps || []).filter(b => /santander/i.test(String(b.name || '')));
    const exact = list.find(b => /^banco santander$/i.test(String(b.name || '').trim()))
      || list.find(b => !/corporate|empresas|business|private|consumer/i.test(String(b.name || '')))
      || list[0];
    if (exact) return await startBankAuth(exact.name, exact.country || 'ES', +exact.maximum_consent_validity || 0);
  } catch (e) { toast('Open Banking: ' + e.message); }
  return openBankConnectModal('Santander');
}

const normIban = s => String(s || '').replace(/\s+/g, '').toUpperCase();

async function handleBankCallback() {
  const sp = new URLSearchParams(location.search);
  const code = sp.get('code'), st = sp.get('state'), errCode = sp.get('error'), errDesc = sp.get('error_description');
  let rawPending = '';
  try { rawPending = localStorage.getItem('eb_pending') || sessionStorage.getItem('eb_pending') || ''; } catch (e) { }
  let meta = {};
  try {
    const parsed = rawPending ? safeJsonParse(rawPending) : {};
    if (parsed && parsed.ts && Date.now() - parsed.ts <= 15 * 60e3) meta = parsed;
  } catch (e) { }
  if (errCode && (st?.startsWith('eb_') || meta.state)) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (!st || (meta.state && st === meta.state)) {
      try { localStorage.removeItem('eb_pending'); sessionStorage.removeItem('eb_pending'); } catch (e) { }
      toast('Autorización cancelada o rechazada: ' + (errDesc || errCode));
    }
    return true;
  }
  if (!code || !st || !st.startsWith('eb_')) return false;
  history.replaceState(null, '', location.pathname + location.hash);
  if (!meta.state || typeof meta.state !== 'string' || st !== meta.state) {
    if (!meta.state) { try { localStorage.removeItem('eb_pending'); sessionStorage.removeItem('eb_pending'); } catch (e) { } }
    toast('Open Banking: estado de autorización inválido o caducado. Inicia la conexión de nuevo.');
    return true;
  }
  try { localStorage.removeItem('eb_pending'); sessionStorage.removeItem('eb_pending'); } catch (e) { }
  try {
    toast('Completando conexión con ' + (meta.aspspName || 'tu banco') + '…');
    const r = await api('/bank/session', { method: 'POST', body: JSON.stringify({ code }) });
    const accs = r.accounts || r.accounts_data || [];
    if (!accs.length) { toast('El banco no devolvió cuentas autorizadas.'); return true; }
    const bankName = meta.aspspName || r.aspsp?.name || 'Banco';
    const targetInst = instKey({ name: bankName, inst: bankName });
    let totalPurged = 0;
    change(() => {
      for (const ba of accs) {
        const uidB = ba.uid, hashB = ba.identification_hash || '', iban = normIban(ba.account_id?.iban || ''), last4 = iban ? iban.slice(-4) : '';
        let a = state.accounts.find(x => x.ebUid === uidB)
          || (hashB ? state.accounts.find(x => x.ebHash === hashB) : null)
          || (iban ? state.accounts.find(x => normIban(x.iban) === iban) : null)
          || (last4 && targetInst ? state.accounts.find(x => x.kind === 'bank' && normIban(x.iban).slice(-4) === last4 && instKey(x) === targetInst) : null)
          || (targetInst ? state.accounts.find(x => x.kind === 'bank' && !x.ebUid && instKey(x) === targetInst && accCur(x) === accCur(ba)) : null);
        if (!a) {
          a = { id: 'a_' + uid(), name: bankName + (last4 ? ' ·' + last4 : ''), kind: 'bank', inst: bankName, currency: ba.currency || 'EUR', iban, manualBal: 0 };
          state.accounts.push(a);
        } else if (iban && normIban(a.iban) !== iban) {
          a.iban = iban;
        }
        if (bankName && !a.inst) a.inst = bankName;
        a.ebUid = uidB;
        if (hashB) a.ebHash = hashB;
        a.ebSessionId = r.session_id || '';
        a.ebValidUntil = r.access?.valid_until || addDays(today(), 89);
        a.ebLastError = '';
        const res = purgeBankExcelForAccount(a, { removeSiblingExcelAccounts: true });
        totalPurged += res.removedTx;
      }
    }, accs.length + ' cuenta(s) conectada(s)' + (totalPurged ? ' · Excel anterior eliminado' : ''));
    await syncConnectedBanks(true, { force: true, fullHistory: true });
    if (syncOn()) await syncNow();
    return true;
  } catch (e) { toast('Error al finalizar conexión bancaria: ' + e.message); return true; }
}

async function syncConnectedBanks(manual = false, opts = {}) {
  const ebAccs = state.accounts.filter(a => a.ebUid);
  if (!ebAccs.length || !workerEndpoints().length) return { updated: 0, added: 0, errors: [] };
  // Sin conexión no se gasta el turno: si no, al volver la cobertura habría que esperar media hora
  if (navigator.onLine === false) { if (manual) toast('Bancos PSD2: sin conexión.'); return { updated: 0, added: 0, errors: [] }; }
  const force = !!(manual || opts.force);
  const now = Date.now();
  const dueAccs = force ? ebAccs : ebAccs.filter(a => {
    const last = Math.max(a.ebBalTs || 0, a.ebSyncAttemptTs || 0);
    const wait = a.ebLastError ? 10 * 60e3 : 30 * 60e3;
    return !last || (now - last) >= wait;
  });
  if (!dueAccs.length) return { updated: 0, added: 0, errors: [] };
  try {
    const reqAccounts = dueAccs.map(a => {
      const needsFull = !!(opts.fullHistory || !state.tx.some(t => t.acc === a.id && t.src === 'enablebanking'));
      return { uid: a.ebUid, currency: a.currency || 'EUR', dateFrom: addDays(today(), needsFull ? -90 : -60), strategy: needsFull ? 'longest' : 'default' };
    });
    const r = await api('/bank/sync', { method: 'POST', timeout: 30000, body: JSON.stringify({ accounts: reqAccounts, dateFrom: addDays(today(), -60) }) });
    let added = 0, updated = 0, structural = false;
    const bankErrs = [];
    const before = clone(state);
    for (const a of dueAccs) {
      const p = purgeBankExcelForAccount(a, { removeSiblingExcelAccounts: true });
      if (p.removedTx || p.removedAccs) structural = true;
    }
    for (const rawErr of r.errors || []) {
      const m = String(rawErr || '').match(/^([^:]+):\s*(.*)$/);
      const a = m && state.accounts.find(x => x.ebUid === m[1]);
      const msg = m ? m[2] : String(rawErr || 'Error desconocido');
      if (a) {
        a.ebSyncAttemptTs = Date.now();
        if ((a.ebLastError || '') !== msg) { a.ebLastError = msg; structural = true; }
        bankErrs.push(a.name + ': ' + msg);
      } else {
        bankErrs.push(msg);
      }
    }
    const seenKey = new Set(state.tx.map(txKey));
    for (const res of r.accounts || []) {
      const a = state.accounts.find(x => x.ebUid === res.uid); if (!a) continue;
      a.ebSyncAttemptTs = Date.now();
      const warnMsg = (res.warnings || []).join(' · ');
      if ((a.ebLastError || '') !== warnMsg) { a.ebLastError = warnMsg; structural = true; }
      for (const w of res.warnings || []) bankErrs.push(a.name + ': ' + w);
      // Si mientras esperábamos llegó un saldo pedido después (otra consulta u otro dispositivo), este ya es antiguo
      const balTs = state.apiBal[a.id]?.ts || 0;
      if (res.bal != null && isFinite(res.bal) && !(balTs > now && balTs <= Date.now())) {
        const cur = res.currency || a.currency || 'EUR', valBal = round(res.bal);
        state.apiBal[a.id] = { ts: now, assets: { [cur]: valBal }, src: 'enablebanking', balanceType: res.balanceType || '' };
        if (a.ebBal !== valBal) { a.ebBal = valBal; structural = true; }
        a.ebBalTs = Date.now();
        updated++;
      }
      const seenExt = new Map();
      const seenAccKey = new Map();
      const ebExisting = [];
      for (const t of state.tx) {
        if (t.acc !== a.id) continue;
        if (t.extId) seenExt.set(t.extId, t);
        seenAccKey.set(txKey(t), t);
        if (t.src === 'enablebanking') ebExisting.push(t);
      }
      const matchedExisting = new Set(), respIds = new Set((res.tx || []).map(p => p.id).filter(Boolean));
      (res.tx || []).forEach((p, i) => {
        const dk = ebDelKey({ acc: a.id, date: p.date, amount: round(p.amount), desc: p.desc, src: 'enablebanking', extId: p.id || '' });
        if (dk && state.deleted?.[dk]) return;
        const balVal = p.bal != null && isFinite(p.bal) ? round(p.bal) : null;
        if (p.id && seenExt.has(p.id)) {
          const old = seenExt.get(p.id);
          matchedExisting.add(old.id);
          if (old.bal == null && balVal != null) { old.bal = balVal; structural = true; }
          return;
        }
        const t = { id: 't_' + uid() + i, acc: a.id, date: p.date, desc: p.desc, amount: round(p.amount), bal: balVal, ord: i, src: 'enablebanking', ...(p.id ? { extId: p.id } : {}) };
        t.cat = categorize(t);
        const k = txKey(t);
        const same = seenAccKey.get(k);
        // Igual a otro que el banco también envía ahora con su propio id: son dos movimientos
        const twin = !!(p.id && same?.extId && same.extId !== p.id && respIds.has(same.extId));
        if (!twin && (seenKey.has(k) || same)) {
          const old = same;
          if (old) {
            matchedExisting.add(old.id);
            if (!old.extId && p.id) { old.extId = p.id; seenExt.set(p.id, old); }
          }
          return;
        }
        // Reconciliar movimiento provisional que cambió de fecha al liquidarse (p. ej. sáb 28 -> lun 30)
        const normP = typeof txNormDesc === 'function' ? txNormDesc(p.desc) : '';
        const settledMatch = typeof txDaysDiff === 'function' ? ebExisting.find(old =>
          !matchedExisting.has(old.id)
          && old.date !== t.date
          && (!old.extId || !p.id || old.extId === p.id)
          && (old.bal == null || balVal == null || Math.abs(old.bal - balVal) < 0.005)
          && Math.abs((+old.amount || 0) - t.amount) < 0.005
          && normP.length >= 4 && txNormDesc(old.desc) === normP
          && txDaysDiff(old.date, t.date) <= 4
        ) : null;
        if (settledMatch) {
          matchedExisting.add(settledMatch.id);
          if (settledMatch.date !== t.date) { settledMatch.date = t.date; structural = true; }
          if (p.id && settledMatch.extId !== p.id) { settledMatch.extId = p.id; seenExt.set(p.id, settledMatch); structural = true; }
          if (balVal != null && settledMatch.bal !== balVal) { settledMatch.bal = balVal; structural = true; }
          settledMatch.ord = i;
          seenKey.add(txKey(settledMatch));
          return;
        }
        seenKey.add(k);
        seenAccKey.set(k, t);
        if (p.id) seenExt.set(p.id, t);
        matchedExisting.add(t.id);
        state.tx.push(t);
        added++;
        structural = true;
      });
      if (!res.warnings?.length && (res.tx || []).length && typeof dedupeBankTransactions === 'function') {
        const cleaned = dedupeBankTransactions(state, { markDeleted: true, onlyAccId: a.id, onlyEb: true, distinct: matchedExisting });
        if (cleaned > 0) structural = true;
      }
    }
    const ebPrefix = new RegExp('^(' + ebAccs.map(a => a.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '):');
    state.apiErrors = [...(state.apiErrors || []).filter(e => !ebPrefix.test(e) && !/^Bancos PSD2:/i.test(e)), ...bankErrs];
    if (structural) { stampChanges(before); save(); } else save(false);
    snapshot();
    if (manual) {
      if (bankErrs.length) toast('Bancos PSD2: ' + bankErrs.join(' · '));
      else toast(added ? added + ' movimientos bancarios sincronizados' : updated ? 'Saldo bancario actualizado' : 'Bancos conectados al día');
      if (ready) render();
    }
    return { updated, added, errors: bankErrs };
  } catch (e) {
    dueAccs.forEach(a => { a.ebSyncAttemptTs = Date.now(); });
    save(false);
    if (manual) toast('Bancos PSD2: ' + e.message);
    return { updated: 0, added: 0, errors: ['Bancos PSD2: ' + e.message] };
  }
}

const VAULT_GROUPS = {
  eb: { label: 'Open Banking PSD2', tab: 'bancos', fields: [['vc-eb-id', 'ENABLE_BANKING_APP_ID'], ['vc-eb-key', 'ENABLE_BANKING_PRIVATE_KEY']], required: ['ENABLE_BANKING_APP_ID', 'ENABLE_BANKING_PRIVATE_KEY'] },
  kucoin: { label: 'KuCoin', tab: 'kucoin', fields: [['vc-kc-key', 'KUCOIN_KEY'], ['vc-kc-sec', 'KUCOIN_SECRET'], ['vc-kc-pass', 'KUCOIN_PASSPHRASE'], ['vc-kcf-key', 'KUCOIN_FUTURES_KEY'], ['vc-kcf-sec', 'KUCOIN_FUTURES_SECRET'], ['vc-kcf-pass', 'KUCOIN_FUTURES_PASSPHRASE']], required: ['KUCOIN_KEY', 'KUCOIN_SECRET', 'KUCOIN_PASSPHRASE'] },
  kraken: { label: 'Kraken', tab: 'kraken', fields: [['vc-kr-key', 'KRAKEN_KEY'], ['vc-kr-sec', 'KRAKEN_SECRET'], ['vc-krf-key', 'KRAKEN_FUTURES_KEY'], ['vc-krf-sec', 'KRAKEN_FUTURES_SECRET']], required: [] },
  okx: { label: 'OKX · BTC_CORE', tab: 'okx', fields: [['vc-okx-key', 'OKX_KEY'], ['vc-okx-sec', 'OKX_SECRET'], ['vc-okx-pass', 'OKX_PASSPHRASE']], required: ['OKX_KEY', 'OKX_SECRET', 'OKX_PASSPHRASE'] },
  okx_eth: { label: 'OKX · ETH_ALPHA', tab: 'okx', fields: [['vc-okx-eth-key', 'OKX_ETH_KEY'], ['vc-okx-eth-sec', 'OKX_ETH_SECRET'], ['vc-okx-eth-pass', 'OKX_ETH_PASSPHRASE']], required: ['OKX_ETH_KEY', 'OKX_ETH_SECRET', 'OKX_ETH_PASSPHRASE'] },
  binance: { label: 'Binance', tab: 'binance-bybit', fields: [['vc-bn-key', 'BINANCE_KEY'], ['vc-bn-sec', 'BINANCE_SECRET']], required: ['BINANCE_KEY', 'BINANCE_SECRET'] },
  bybit: { label: 'Bybit', tab: 'binance-bybit', fields: [['vc-bb-key', 'BYBIT_KEY'], ['vc-bb-sec', 'BYBIT_SECRET']], required: ['BYBIT_KEY', 'BYBIT_SECRET'] },
  gemini: { label: 'Gemini IA', tab: 'gemini', fields: [['vc-gemini-key', 'GEMINI_API_KEY']], required: ['GEMINI_API_KEY'] }
};

async function saveVaultCredentials(group, opts = {}) {
  const cfg = VAULT_GROUPS[group];
  if (!cfg) return;
  if (!state.settings.worker) return toast('Configura primero la URL de tu Worker en Ajustes.');
  try {
    let forceReset = !!opts.forceReset;
    if (state.workerInfo?.vaultLocked && !forceReset) {
      if (!opts.skipConfirm && typeof confirm === 'function' && !confirm('Bóveda bloqueada tras cambiar el TOKEN. ¿Deseas reemplazar la copia anterior de la bóveda?')) return;
      forceReset = true;
    }
    if (opts.clear === true) {
      if (!opts.skipConfirm && typeof confirm === 'function' && !confirm('¿Seguro que deseas desconectar ' + cfg.label + ' y eliminar sus claves de la bóveda del Worker?')) return;
      const clear = cfg.fields.map(([, envKey]) => envKey);
      const info = await api('/credentials', { method: 'POST', body: JSON.stringify({ clear, ...(forceReset ? { forceReset: true } : {}) }) });
      state.workerInfo = info;
      save(false);
      cfg.fields.forEach(([id]) => { const el = $(id); if (el) el.value = ''; });
      toast(cfg.label + ' desconectado del Worker.');
      openConnectHub(cfg.tab);
      if (ready) render();
      return;
    }
    const set = {};
    for (const [inputId, envKey] of cfg.fields) {
      const v = val(inputId);
      if (v) set[envKey] = v;
    }
    if (group === 'kraken') {
      const hasSpot = !!(set.KRAKEN_KEY && set.KRAKEN_SECRET);
      const hasFut = !!(set.KRAKEN_FUTURES_KEY && set.KRAKEN_FUTURES_SECRET);
      if (!hasSpot && !hasFut) return toast('Introduce API Key y Secret de Kraken Spot o de Kraken Futures.');
    } else if (!cfg.required.every(k => set[k])) {
      return toast('Completa todos los campos obligatorios de ' + cfg.label + '.');
    }
    toast('Guardando credenciales de ' + cfg.label + ' en el Worker…');
    let info;
    try {
      info = await api('/credentials', { method: 'POST', body: JSON.stringify({ set, ...(forceReset ? { forceReset: true } : {}) }) });
    } catch (err) {
      if (err && err.status === 409) {
        state.workerInfo = { ...(state.workerInfo || {}), vaultLocked: true };
        if (typeof confirm === 'function' && confirm('Bóveda bloqueada tras cambiar el TOKEN. ¿Confirmas sobrescribir la bóveda anterior con estas nuevas claves?')) {
          info = await api('/credentials', { method: 'POST', body: JSON.stringify({ set, forceReset: true }) });
        } else return;
      } else throw err;
    }
    state.workerInfo = info;
    save(false);
    cfg.fields.forEach(([id]) => { const el = $(id); if (el) el.value = ''; });
    if (group === 'eb') {
      toast('Enable Banking activado. Elige tu banco para autorizar PSD2.');
      openBankConnectModal();
      if (ready) render();
    } else {
      toast(cfg.label + ' conectado. Sincronizando saldos y derivados…');
      openConnectHub(cfg.tab);
      await syncBalances(true);
    }
  } catch (e) {
    toast(cfg.label + ': ' + e.message);
  }
}

function openConnectHub(initialTab = 'bancos') {
  const wi = state.workerInfo || {}, ex = wi.exchanges || {}, src = wi.credentialSources || {};
  const hasWorker = !!state.settings.worker, ebOn = !!wi.openBanking, vaultLocked = !!wi.vaultLocked;
  const ebAccsList = state.accounts.filter(a => a.ebUid), ebAccCount = ebAccsList.length;
  const wallets = state.accounts.filter(a => a.kind === 'wallet' && a.address);
  const secAttrs = 'spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"';
  const chField = ([id, label, ph]) => '<label class="f ch-field"><span class="ch-label">' + label + '</span><input type="password" class="ch-input" id="' + id + '" value="" ' + secAttrs + ' placeholder="' + (ph || ((VAULT_GROUPS[id] || '') + '…')) + '"></label>';
  const vgForm = (grp, labels, slice = [0, 99]) => '<div class="form">' + VAULT_GROUPS[grp].fields.slice(...slice).map(([id, env], i) => chField([id, labels[i], env + '…'])).join('') + '</div>';
  const badge = (on, prefix = '') => tag((prefix ? prefix + ': ' : '') + (on ? 'Conectado ✓' : 'Pendiente'), 'ch-status-pill' + (on ? ' ok' : ''));
  const isVault = (p, on) => ('credentialSources' in wi) ? src[p] === 'vault' : !!on;
  const envTag = (...ps) => ps.some(p => src[p] === 'env') ? tag('Configurado en Cloudflare (secretos del Worker)') : '';
  const wrapCreds = (on, title, inner) => on ? '<details class="ch-details"><summary>' + title + '</summary><div class="ch-details-body">' + inner + '</div></details>' : inner;
  const chHead = (title, sub, right, extra = '') => '<div class="ch-head"' + extra + '><div><b>' + title + '</b><div class="ch-note">' + sub + '</div></div><div class="row">' + right + '</div></div>';
  const saveRow = (grp, saveLbl, clearLbl, extra = '', clsB = 'primary') => '<div class="row ch-actions">' + btn(ico('sync') + saveLbl, 'data-vault-save="' + grp + '"', clsB) + extra + (clearLbl ? btn(clearLbl, 'data-vault-clear="' + grp + '"', 'small') : '') + '</div>';
  const histBtn = (id, lbl = 'Importar historial API') => bAct(lbl, 'sync-hist', 'small', id);

  const tabs = [
    ['bancos', 'Bancos · PSD2', ebOn || ebAccCount > 0],
    ['kucoin', 'KuCoin', !!ex.kucoin],
    ['kraken', 'Kraken', !!(ex.kraken || ex.kraken_futures)],
    ['okx', 'OKX', !!(ex.okx || ex.okx_eth)],
    ['binance-bybit', 'Binance / Bybit', !!(ex.binance || ex.bybit)],
    ['wallets', 'Wallets On-Chain', wallets.length > 0]
  ];
  const curTab = tabs.some(t => t[0] === initialTab) ? initialTab : 'bancos';
  const pane = (id, body) => '<div data-hub-pane="' + id + '"' + (curTab === id ? '' : ' style="display:none"') + '>' + body + '</div>';

  const banners = (hasWorker ? '' : callout('Para guardar claves de lectura en tu bóveda cifrada KV (<code>CAUDAL</code>) y sincronizar en automático, configura primero tu Worker en Ajustes. La importación por CSV/Excel funciona sin Worker.<div class="row ch-actions">' + btn('Configurar Worker en Ajustes', 'data-go="ajustes"', 'primary small') + bAct('Subir Excel / CSV', 'import', 'small') + '</div>', 'info'))
    + (vaultLocked ? callout('<b>Bóveda bloqueada tras cambiar el TOKEN.</b> Vuelve a introducir tus claves; al guardar reemplazarás la copia anterior.', 'warn') : '');

  const tabBar = '<div class="ch-tabs" role="tablist">' + tabs.map(([id, label, on]) =>
    '<button type="button" class="ch-tab' + (id === curTab ? ' on' : '') + '" role="tab" aria-selected="' + (id === curTab) + '" data-hub-tab="' + id + '">' + label + '<span class="ch-dot' + (on ? ' on' : '') + '" style="background:' + (on ? 'var(--up)' : 'var(--line2)') + '"></span></button>'
  ).join('') + '</div>';

  const ebCredsForm = '<div class="ch-head"><b>Credenciales PSD2 de Enable Banking (bóveda privada del Worker)</b> <a href="https://enablebanking.com" target="_blank" rel="noopener">enablebanking.com ↗</a></div>'
    + '<p class="ch-note">1) Regístrate en <b>enablebanking.com</b> · 2) Crea una aplicación PSD2 personal y descarga tu App ID y clave RSA (<code>.pem</code>) · 3) Guárdalos aquí:</p>'
    + '<div class="form">' + chField(['vc-eb-id', 'ENABLE_BANKING_APP_ID', 'UUID de tu aplicación Enable Banking…'])
    + '<label class="f ch-field wide"><span class="ch-label">ENABLE_BANKING_PRIVATE_KEY (PEM PKCS#8)</span><textarea class="ch-textarea" id="vc-eb-key" rows="3" ' + secAttrs + ' placeholder="-----BEGIN PRIVATE KEY-----&#10;…&#10;-----END PRIVATE KEY-----"></textarea></label></div>'
    + '<div class="row ch-actions">' + btn(ico('check') + 'Guardar y elegir banco', 'data-vault-save="eb"', 'primary small') + (isVault('eb', ebOn) ? btn('Desconectar PSD2', 'data-vault-clear="eb"', 'small') : '') + envTag('eb') + '</div>';

  const hasSanEb = ebAccsList.some(a => instKey(a) === 'santander');
  const paneBancos = pane('bancos', chHead('Open Banking PSD2 · Cualquier banco europeo', 'Enable Banking (0 € uso personal) · Acceso oficial de solo lectura', envTag('eb') + badge(ebOn))
    + '<p class="ch-note">Conecta automáticamente <b>Banco Santander, Revolut, BBVA, CaixaBank, ING, Sabadell, N26 y +2.500 bancos europeos</b>, o importa tus extractos por archivo o captura.</p>'
    + (ebOn
      ? callout('<b>Enable Banking activo en tu Worker.</b>'
        + (ebAccCount ? ' Tienes <b>' + ebAccCount + ' cuenta(s)</b> conectada(s).' : ' Aún no has autorizado ninguna cuenta bancaria: pulsa abajo para conectar tu banco.')
        + (ebAccCount ? '<div class="list mt-8">' + ebAccsList.map(a => '<div class="account-line"><span class="account-mark">' + ico('bank') + '</span><span><b>' + esc(a.name) + '</b><small>' + (a.ebLastError ? esc(a.ebLastError) : (a.ebBalTs ? 'Sync ' + ago(a.ebBalTs) : 'Conectada') + (a.ebValidUntil ? ' · válida hasta ' + esc(a.ebValidUntil.slice(0, 10)) : '')) + '</small></span>' + tag(a.ebLastError ? 'Revisar' : 'PSD2', a.ebLastError ? 'err' : 'ok') + '</div>').join('') + '</div>' : '')
        + '<div class="row ch-actions">' + (!hasSanEb ? bAct(ico('bank') + 'Conectar Banco Santander', 'eb-quick-santander', 'primary') : '')
        + bAct(ico('bank') + (hasSanEb ? 'Elegir banco y autorizar' : 'Otro banco'), 'bank-connect', hasSanEb ? 'primary' : 'small')
        + (ebAccCount ? btn(ico('sync') + 'Sincronizar bancos ahora', 'data-hub-act="sync-banks"', 'small') : '') + '</div>', ebAccsList.some(a => a.ebLastError) ? 'warn' : 'ok') : '')
    + '<div class="row ch-actions">' + (!ebOn ? bAct(ico('bank') + 'Elegir banco y autorizar', 'bank-connect', 'primary small') : '') + bAct(ico('upload') + 'Subir Excel / CSV', 'import', 'small') + bAct(ico('brain') + 'Pegar o captura con IA', 'ai-import', 'small') + '</div>'
    + wrapCreds(ebOn, 'Cambiar credenciales PSD2 (Enable Banking)', ebCredsForm));

  const exSimple = ({ id, title, sub, callout: co, on, canClear, right, form, sumTitle, syncLbl = 'Sincronizar ahora', hist = true, extra = '' }) =>
    chHead(title, sub, right, extra)
    + (co ? callout('<b>Solo lectura:</b> ' + co) : '')
    + (on ? '<div class="row ch-actions">' + bAct(ico('sync') + syncLbl, 'refresh', 'primary small') + (hist ? histBtn(id) : '') + (canClear ? btn('Desconectar', 'data-vault-clear="' + id + '"', 'small') : '') + '</div>' : '')
    + wrapCreds(on, sumTitle, form);

  const kcClear = isVault('kucoin', ex.kucoin);
  const paneKucoin = pane('kucoin', exSimple({
    id: 'kucoin', title: 'KuCoin · Spot, Earn y Futuros Perpetuos', sub: 'API v2 oficial · Saldos, earn, margen, futuros e historial',
    callout: 'En KuCoin → <i>API Management</i>, activa únicamente <b>General (Read-Only)</b>. <b>Nunca</b> marques <i>Spot/Futures Trading</i> ni <i>Withdraw</i>.',
    on: !!ex.kucoin, canClear: kcClear, right: envTag('kucoin') + badge(ex.kucoin), sumTitle: 'Cambiar credenciales de KuCoin',
    form: vgForm('kucoin', ['API Key (Spot / General)', 'API Secret', 'API Passphrase'], [0, 3])
      + '<details class="ch-details"><summary>Claves dedicadas de KuCoin Futures (opcional si difieren de Spot)</summary>' + vgForm('kucoin', ['Futures API Key', 'Futures API Secret', 'Futures Passphrase'], [3, 6]) + '</details>'
      + saveRow('kucoin', 'Guardar y sincronizar ahora', kcClear ? 'Desconectar' : '', histBtn('kucoin'))
  }));

  const krOn = !!(ex.kraken || ex.kraken_futures), krClear = ('credentialSources' in wi) ? (src.kraken === 'vault' || src.kraken_futures === 'vault') : krOn;
  const paneKraken = pane('kraken', exSimple({
    id: 'kraken', title: 'Kraken · Spot, Margen y Kraken Futures', sub: 'API oficial Kraken Pro &amp; Kraken Futures',
    callout: 'En Kraken Pro → <i>Settings → API</i>, marca únicamente <b>Query Funds</b>, <b>Query Open Orders &amp; Trades</b> y <b>Query Ledger Entries</b>. <b>Nunca</b> actives retirar fondos ni crear órdenes.',
    on: krOn, canClear: krClear, right: envTag('kraken', 'kraken_futures') + badge(ex.kraken, 'Spot') + badge(ex.kraken_futures, 'Futures'), sumTitle: 'Cambiar credenciales de Kraken',
    form: vgForm('kraken', ['Kraken Spot API Key', 'Kraken Spot Private Key (Secret)', 'Kraken Futures API Key (opcional)', 'Kraken Futures Secret (opcional)'])
      + saveRow('kraken', 'Guardar y sincronizar ahora', krClear ? 'Desconectar' : '', histBtn('kraken'))
  }));

  const okxSub = (id, tagN, labels) => vgForm(id, labels) + saveRow(id, 'Guardar ' + tagN + ' y sincronizar', isVault(id, ex[id]) ? 'Desconectar ' + tagN : '', ex[id] ? histBtn(id) : '');
  const paneOkx = pane('okx', chHead('OKX Europe · Subcuentas Spot Margin &amp; X-Perps', 'API V5 oficial (eea.okx.com) · Balances, deuda USDC, mgnRatio, tasa e historial', envTag('okx') + badge(ex.okx, 'BTC_CORE') + badge(ex.okx_eth, 'ETH_ALPHA'))
    + callout('<b>Solo lectura:</b> En OKX → <i>API → Create V5 API Key</i>, selecciona exclusivamente el permiso <b>Read</b>. <b>Nunca</b> marques <i>Trade</i> ni <i>Withdraw</i>.')
    + ((ex.okx || ex.okx_eth) ? '<div class="row ch-actions">' + bAct(ico('sync') + 'Sincronizar ahora', 'refresh', 'primary small') + (ex.okx ? histBtn('okx', 'Historial BTC_CORE') : '') + (ex.okx_eth ? histBtn('okx_eth', 'Historial ETH_ALPHA') : '') + '</div>' : '')
    + wrapCreds(!!ex.okx, 'Subcuenta 1 · BTC_CORE (OKX_KEY)', okxSub('okx', 'BTC_CORE', ['OKX API Key (BTC_CORE / Principal)', 'OKX Secret Key', 'OKX Passphrase']))
    + '<div class="mt-10">' + wrapCreds(!!ex.okx_eth, 'Subcuenta 2 · ETH_ALPHA (opcional, OKX_ETH_KEY)', okxSub('okx_eth', 'ETH_ALPHA', ['OKX ETH_ALPHA API Key (opcional)', 'OKX ETH_ALPHA Secret Key', 'OKX ETH_ALPHA Passphrase'])) + '</div>'
    + '<details class="ch-details mt-12"><summary>Guía paso a paso: crear subcuentas y claves Read en OKX Europe</summary><div class="ch-details-body"><ol class="m-0" style="padding-left:18px;line-height:1.55">'
    + '<li><b>Ingreso barato:</b> Transferencia SEPA desde Santander (0,00 €) y compra <code>USDC/EUR</code> con orden Límite <b>Post-Only</b> (0,00 % comisión).</li>'
    + '<li><b>Bajar comisiones a 0,08 % Maker:</b> Completa el test de idoneidad de derivados <code>X-Perps</code> en OKX Europe para desbloquear comisiones reducidas en Spot/Margin.</li>'
    + '<li><b>Crear 2 subcuentas:</b> Perfil → <i>Sub-accounts → Create sub-account</i>: crea <b>BTC_CORE</b> (cuenta estándar/trading unificado) y <b>ETH_ALPHA</b> (opcional hasta que toque rotar).</li>'
    + '<li><b>Crear clave API v5 Read en cada subcuenta:</b> Entra en cada subcuenta → <i>API → Create V5 API Key</i> → selecciona <b>solo permiso Read</b> (nunca Trade ni Withdraw) y pégala arriba.</li></ol></div></details>');

  const paneBinanceBybit = pane('binance-bybit',
    exSimple({ id: 'binance', title: 'Binance · Spot, Fondos, Simple Earn y Futuros USDⓈ-M', sub: 'Permiso exclusivo: Enable Reading (sin trading ni retiradas)', on: !!ex.binance, canClear: isVault('binance', ex.binance), right: envTag('binance') + badge(ex.binance), sumTitle: 'Cambiar credenciales de Binance', syncLbl: 'Sincronizar Binance', hist: false, form: vgForm('binance', ['Binance API Key', 'Binance Secret Key']) + saveRow('binance', 'Guardar y sincronizar ahora', isVault('binance', ex.binance) ? 'Desconectar' : '', '', 'primary small') })
    + exSimple({ id: 'bybit', title: 'Bybit · Cuenta Unificada V5 y Perpetuos USDT', sub: 'Permiso exclusivo: Read-Only (Contract &amp; Spot, sin órdenes ni retiradas)', on: !!ex.bybit, canClear: isVault('bybit', ex.bybit), right: envTag('bybit') + badge(ex.bybit), sumTitle: 'Cambiar credenciales de Bybit', syncLbl: 'Sincronizar Bybit', hist: false, extra: ' style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"', form: vgForm('bybit', ['Bybit API Key', 'Bybit Secret Key']) + saveRow('bybit', 'Guardar y sincronizar ahora', isVault('bybit', ex.bybit) ? 'Desconectar' : '', '', 'primary small') }));

  const paneWallets = pane('wallets', chHead('Wallets On-Chain y Brókeres', 'Bitcoin, Ethereum, Arbitrum, Base, Polygon, Solana y brókeres tradicionales', tag('Sin API key', 'ch-status-pill ok'))
    + '<p class="ch-note">Sigue direcciones públicas en modo de <b>solo lectura</b> (nunca se pide semilla ni clave privada) o añade cuentas de brókeres como Trade Republic, MyInvestor, Indexa o Interactive Brokers.</p>'
    + (wallets.length ? '<div class="list">' + wallets.map(w => '<div class="account-line"><span class="account-mark">' + ico('shield') + '</span><span><b>' + esc(w.name) + '</b><small>' + esc(String(w.chain || '').toUpperCase()) + ' · ' + esc(String(w.address || '').slice(0, 10) + '…' + String(w.address || '').slice(-6)) + '</small></span>' + tag('Activa', 'ok') + '</div>').join('') + '</div>' : '')
    + '<div class="row ch-actions">' + bAct(ico('shield') + 'Añadir wallet on-chain', 'add-wallet', 'primary small') + bAct(ico('plus') + 'Añadir cuenta / bróker', 'add-acc', 'small') + bAct(ico('upload') + 'Subir Excel / CSV', 'import', 'small') + '</div>');

  modal('Conectar bancos, exchanges y wallets', banners + tabBar + paneBancos + paneKucoin + paneKraken + paneOkx + paneBinanceBybit + paneWallets);

  const mb = $('modal-body') || $('modalBody');
  if (!mb) return;
  mb.onclick = e => {
    const t = e.target.closest('[data-hub-tab],[data-vault-save],[data-vault-clear],[data-hub-act]');
    if (!t) return;
    if (t.dataset.hubTab) {
      const target = t.dataset.hubTab;
      $$('[data-hub-tab]', mb).forEach(b => { const on = b.dataset.hubTab === target; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
      $$('[data-hub-pane]', mb).forEach(p => { p.style.display = p.dataset.hubPane === target ? '' : 'none'; });
    } else if (t.dataset.vaultSave) saveVaultCredentials(t.dataset.vaultSave);
    else if (t.dataset.vaultClear) saveVaultCredentials(t.dataset.vaultClear, { clear: true });
    else if (t.dataset.hubAct === 'sync-banks') syncConnectedBanks(true);
  };
}

async function openCloudBackups() {
  if (!state.settings.worker || !state.settings.sync) return toast('Configura Worker y clave de sincronización en Ajustes.');
  try {
    const id = await syncId();
    const res = await api('/backups/' + id);
    const items = Array.isArray(res?.items) ? res.items : [];
    const rows = items.length
      ? items.map(x => '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><div><b>' + esc(new Date(x.updated).toLocaleString('es-ES')) + '</b><div class="tiny muted">' + esc(x.device || 'Dispositivo') + '</div></div>' + btn('Restaurar', 'data-act="cloud-backup-restore" data-id="' + esc(String(x.updated)) + '"', 'small') + '</div>').join('')
      : '<p class="muted">Todavía no hay copias previas en la nube.</p>';
    modal('Historial de copias en la nube (30 días)', '<p class="note mt-0">Se guardan automáticamente hasta 10 instantáneas cifradas antes de cada subida.</p>' + rows);
  } catch (e) {
    toast('No se pudo cargar el historial: ' + e.message);
  }
}

async function restoreCloudBackup(ts) {
  if (!ts || !confirm('Se mezclará la copia en la nube del ' + new Date(+ts).toLocaleString('es-ES') + ' con tus datos actuales. ¿Continuar?')) return;
  try {
    const id = await syncId();
    const raw = await api('/backups/' + id + '/' + encodeURIComponent(ts));
    if (!raw?.data) throw Error('Copia vacía o no disponible.');
    const remote = await decrypt(raw.data);
    const keep = {};
    for (const k of LOCAL_ONLY) keep[k] = state.settings[k];
    state = migrate(mergeStates(state, migrate(remote)));
    Object.assign(state.settings, keep);
    state.dirty = (state.dirty || 0) + 1;
    save();
    $('modal').close();
    render();
    toast('Copia en la nube restaurada y mezclada.');
  } catch (e) {
    toast('No se pudo restaurar: ' + e.message);
  }
}

// ===== Vincular otro dispositivo (enlace, compartir o QR) =====
function qrMatrix(text) {
  // Modo byte, corrección L, máscara 0, versiones 1-20 (hasta 858 bytes)
  const data = new TextEncoder().encode(text);
  const ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], BLK = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r >> 3; };
  let v = 1; while (v <= 20 && data.length + (v < 10 ? 2 : 3) > raw(v) - ECC[v] * BLK[v]) v++;
  if (v > 20) throw Error('El enlace es demasiado largo para un QR.');
  const cap = raw(v) - ECC[v] * BLK[v], bits = [], push = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); };
  push(4, 4); push(data.length, v < 10 ? 8 : 16); for (const b of data) push(b, 8);
  push(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; cw.length < cap; p ^= 0xFD) cw.push(p);
  // Reed-Solomon por bloques
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 0x11D; z ^= (y >>> i & 1) * x; } return z; };
  const el = ECC[v], gen = Array(el - 1).fill(0).concat(1); let root = 1;
  for (let i = 0; i < el; i++) { for (let j = 0; j < el; j++) { gen[j] = mul(gen[j], root); if (j + 1 < el) gen[j] ^= gen[j + 1]; } root = mul(root, 2); }
  const nb = BLK[v], nShort = nb - raw(v) % nb, sl = Math.floor(raw(v) / nb) - el, blocks = [], eccs = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = cw.slice(k, k += sl + (i < nShort ? 0 : 1)), rem = Array(el).fill(0); blocks.push(d); eccs.push(rem);
    for (const b of d) { const fc = b ^ rem.shift(); rem.push(0); gen.forEach((g, j) => { rem[j] ^= mul(g, fc); }); }
  }
  const all = []; for (let i = 0; i <= sl; i++) for (const b of blocks) if (i < b.length) all.push(b[i]);
  for (let i = 0; i < el; i++) for (const e of eccs) all.push(e[i]);
  // Dibujo de la matriz
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(null)), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) m[y][x] = on ? 1 : 0; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v > 1) {
    const na = Math.floor(v / 7) + 2, st = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < na; p -= st) pos.splice(1, 0, p);
    pos.forEach((x, i) => pos.forEach((y, j) => { if ((i || j) && !(i === 0 && j === na - 1) && !(i === na - 1 && j === 0) || (i && j)) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  }
  let r = 8; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537;
  const fmt = (8 << 10 | r) ^ 0x5412, bit = i => fmt >>> i & 1;
  for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, 1);
  if (v > 6) { let q = v; for (let i = 0; i < 12; i++) q = q << 1 ^ (q >>> 11) * 0x1F25; const vb = v << 12 | q; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3); set(a, b, vb >>> i & 1); set(b, a, vb >>> i & 1); } }
  let k = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - t : t;
      if (m[y][x] === null) { m[y][x] = (k < all.length * 8 ? all[k >>> 3] >>> 7 - (k & 7) & 1 : 0) ^ ((x + y) % 2 === 0 ? 1 : 0); k++; }
    }
  }
  return m;
}
function qrSVG(text) {
  const m = qrMatrix(text), n = m.length + 8;
  return '<svg class="qr" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="Código QR para vincular"><path fill="#fff" d="M0 0h' + n + 'v' + n + 'H0z"/><path fill="#000" d="' + m.map((row, y) => row.map((on, x) => on ? 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z' : '').join('')).join('') + '"/></svg>';
}
function pairDevice(how) {
  if (!readWorkerInputs(false)) return;
  if (!state.settings.sync) state.settings.sync = randKey(32);
  state.settings.pushed = -1; save(false);
  const url = pairLink();
  if (how === 'copy') copyText(url, 'Enlace copiado. Subiendo copia cifrada para el móvil…');
  else if (how === 'share') navigator.share({ title: 'Finanzas', text: 'Vincular Finanzas', url }).catch(() => { });
  else {
    modal('Vincular con un QR', '<div id="qr-box">' + qrSVG(url) + '</div><p class="note">Ábrelo con la cámara del otro dispositivo. Contiene tu clave: no le hagas fotos ni lo compartas. Se borra solo al cerrar o al minuto.</p>');
    const wipe = () => { clearTimeout(tm); if ($('qr-box')) $('qr-box').innerHTML = '<p class="muted">Código caducado. Vuelve a pulsar «Vincular con QR».</p>'; }, tm = setTimeout(wipe, 60e3);
    $('modal').addEventListener('close', wipe, { once: true });
  }
  syncNow(how === 'share'); // al copiar, un fallo de sincronización no debe tapar «Enlace copiado»
}

// ===== Avisos con la app cerrada (Web Push; los comprueba el Worker cada 10 minutos) =====
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function pushPlan() {
  const list = (a, fn) => a.map(fn).sort((x, y) => x.id < y.id ? -1 : 1);
  return {
    low: +state.settings.lowBal || 0,
    alerts: list(state.priceAlerts.filter(a => a.active), a => ({ id: a.id, sym: a.sym, dir: a.dir, target: a.target, yahoo: isCryptoish(a.sym) ? '' : (state.assets[a.sym]?.yahoo || a.sym) })),
    derivs: list(derivRows().filter(d => d.liq && d.markSym), d => ({ id: String(d.acc || '') + d.id, name: d.instr, sym: d.markSym, side: d.side, liq: +(+d.liq).toPrecision(3), eur: d.quote === 'EUR' })),
    banks: list(state.accounts.filter(a => a.ebUid && a.useApi !== false), a => ({ id: a.id, uid: a.ebUid, name: a.name })),
    charges: list(upcoming(31), x => ({ id: x.name + '|' + x.next, name: fmtMerchant(x.name), date: x.next }))
  };
}
async function uploadPushPlan(sub = null) {
  const plan = pushPlan(), txt = JSON.stringify(plan); let h = 5381; for (let i = 0; i < txt.length; i++) h = (h * 33 ^ txt.charCodeAt(i)) >>> 0;
  if (!sub && state.settings.pushSig === String(h)) return;
  const r = await api('/push', { method: 'POST', body: JSON.stringify({ device: state.settings.deviceId, plan, sub }) });
  state.settings.pushSig = String(h);
  if (!r.active) { state.settings.pushOn = false; toast('Los avisos con la app cerrada se han desactivado. Vuelve a activarlos en Ajustes.'); }
  saveQuiet();
}
let pushTimer = 0;
function schedulePushPlan() {
  if (!state.settings.pushOn || pushTimer) return;
  pushTimer = setTimeout(() => { pushTimer = 0; uploadPushPlan().catch(() => { }); }, 8000);
}
async function setPush(on) {
  const reg = pushSupported() ? await navigator.serviceWorker.getRegistration() : null;
  if (on) {
    if (!reg) return toast('Este navegador no admite avisos. En iPhone, instala antes la app en la pantalla de inicio.');
    if (await Notification.requestPermission() !== 'granted') return toast('Has bloqueado los avisos. Permítelos en los ajustes del navegador.');
    const { key } = await api('/push/key');
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub64(key) });
    await uploadPushPlan(sub.toJSON());
    state.settings.pushOn = true; save(false); render();
    await api('/push/test', { method: 'POST', body: JSON.stringify({ device: state.settings.deviceId }) });
    toast('Avisos activados. Te acaba de llegar uno de prueba.');
  } else {
    await api('/push', { method: 'POST', body: JSON.stringify({ device: state.settings.deviceId, remove: true }) });
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
    state.settings.pushOn = false; state.settings.pushSig = ''; save(false); render(); toast('Avisos desactivados en este dispositivo');
  }
}
