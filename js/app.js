// ===== Navegación, ventanas modales, acciones, gestos y arranque =====
"use strict";

const VIEWS = [
  ['resumen', 'Inicio', 'home'],
  ['movimientos', 'Movimientos', 'list'],
  ['inversiones', 'Mercados', 'chart'],
  ['cuentas', 'Cuentas', 'bank'],
  ['copiloto', 'Copiloto IA', 'brain'],
  ['objetivos', 'Presupuestos y Alertas', 'target'],
  ['impuestos', 'Impuestos', 'tax'],
  ['ajustes', 'Ajustes', 'gear']
];
const TABS = [
  ['resumen', 'Inicio', 'home'],
  ['movimientos', 'Movimientos', 'list'],
  ['inversiones', 'Mercados', 'chart'],
  ['cuentas', 'Cuentas', 'bank'],
  ['copiloto', 'Copiloto', 'brain']
];
const CORE_VIEWS = TABS.map(x => x[0]), EASE = 'cubic-bezier(.2,.8,.2,1)';
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const vResumen = () => narrow() ? vResumenMobile() : vResumenDesktop();
const vMovs = () => narrow() ? vMovsMobile() : vMovsDesktop();
const vInv = () => narrow() ? vInvMobile() : vInvDesktop();
const vCuentas = () => narrow() ? vCuentasMobile() : vCuentasDesktop();
const vCopilot = () => narrow() ? vCopilotMobile() : vCopilotDesktop();

// Al entrar en Movimientos se parte sin filtros (salvo que se pidan)
function enterFilters(v) {
  if (v === 'movimientos') { if (view !== 'movimientos') filt = { ...filt, day: '', cat: '', acc: '', q: '' }; movLimit = narrow() ? 60 : 120; }
}
function go(v, f, swipe = null) {
  closeDrawer();
  lastSwipe = 0;
  const old = view;
  if (f) { filt = { ...filt, day: '', ...f }; movLimit = narrow() ? 60 : 120; } else enterFilters(v);
  if (v !== 'cuentas') activeAccId = '';
  if (old === v && !f) return;
  view = v;
  if (swipe) commitPane(v, swipe);
  else {
    // Se sube antes de pintar: hacerlo después obligaba a calcular la página dos veces
    dropPanes();
    if (window.scrollY) window.scrollTo(0, 0);
    render();
  }
  try { history.replaceState(null, '', '#' + v); } catch (e) { }
  if (v === 'inversiones' && chartMode === 'candles' && candlesAvailable(selectedSymbol)) loadOHLCV(selectedSymbol, chartInterval);
  if (v === 'inversiones') ensureRadarFresh();
  if (!swipe && old !== v && !lessMotion()) {
    const oi = CORE_VIEWS.indexOf(old), ni = CORE_VIEWS.indexOf(v);
    const dir = (oi >= 0 && ni >= 0 && oi !== ni) ? (ni > oi ? 18 : -18) : 0;
    $('main').animate(dir ? [{ opacity: .78, transform: 'translateX(' + dir + 'px)' }, { opacity: 1, transform: 'translateX(0)' }] : [{ opacity: .82 }, { opacity: 1 }], { duration: 160, easing: EASE });
  }
}

function navBtn(id, n, i, clsName = 'nav') {
  const alCount = id === 'objetivos' ? (state.priceAlerts || []).filter(x => x.active).length : 0;
  return '<button class="' + clsName + '" type="button" data-go="' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' + ico(i) + '<span>' + n + '</span>' + (alCount ? '<span class="nav-badge">' + alCount + '</span>' : '') + '</button>';
}
function sideNav() {
  return '<div class="nav-group-label">Principal</div>'
    + navBtn('resumen', 'Inicio', 'home')
    + navBtn('movimientos', 'Movimientos', 'list')
    + navBtn('inversiones', 'Mercados', 'chart')
    + navBtn('cuentas', 'Cuentas', 'bank')
    + navBtn('copiloto', 'Copiloto', 'brain')
    + '<div class="nav-group-label">Control</div>'
    + navBtn('objetivos', 'Presupuestos y Alertas', 'target')
    + navBtn('impuestos', 'Impuestos', 'tax')
    + navBtn('ajustes', 'Ajustes', 'gear');
}
function sideAccountsHTML() {
  if (!state.accounts.length) return '';
  const nw = netWorth();
  const isB = a => a.kind === 'bank' || a.kind === 'cash';
  const accs = state.accounts.slice().sort((a, b) => (isB(b) - isB(a)) || (accValue(b, nw.rows) - accValue(a, nw.rows))).slice(0, 8);
  return '<div class="nav-group-label side-acc-head"><span>Cuentas</span><button type="button" class="side-add-btn" data-act="connect-hub" title="Conectar cuenta" aria-label="Conectar cuenta">+</button></div>'
    + accs.map(a => {
      const ik = instKey(a), cur = view === 'cuentas' && activeAccId === a.id;
      return '<button type="button" class="side-acc" data-acc="' + a.id + '"' + (cur ? ' aria-current="true"' : '') + '>'
        + '<i class="cat-dot sm k-' + a.kind + (ik ? ' inst-' + ik : '') + '"></i>'
        + '<span class="side-acc-name">' + esc(a.name) + '</span>'
        + '<span class="side-acc-val" data-live-acc="' + a.id + '">' + money(accValue(a, nw.rows), { d: 0 }) + '</span>'
        + '</button>';
    }).join('');
}
let _drawerAlerts = -1, _verPainted = false;
function updateChromeIcons() {
  const dark = document.documentElement.dataset.theme !== 'light', hid = !!state.settings.hide;
  const themeLbl = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro', tIco = dark ? 'sun' : 'moon';
  const hideLbl = hid ? 'Mostrar importes' : 'Ocultar importes', hIco = hid ? 'eyeoff' : 'eye';
  for (const id of ['theme-side', 'theme-top']) {
    const el = $(id); if (!el) continue;
    if (el.dataset.ico !== tIco) { el.innerHTML = ico(tIco); el.dataset.ico = tIco; }
    el.title = themeLbl; el.setAttribute('aria-label', themeLbl);
  }
  for (const id of ['hide-side', 'hide-top']) {
    const el = $(id); if (!el) continue;
    if (el.dataset.ico !== hIco) { el.innerHTML = ico(hIco); el.dataset.ico = hIco; }
    el.title = hideLbl; el.setAttribute('aria-label', hideLbl); el.setAttribute('aria-pressed', String(hid));
  }
}
function renderNav() {
  if (!narrow()) {
    patchHTML($('nav-side'), sideNav() + sideAccountsHTML());
  } else {
    const alCount = (state.priceAlerts || []).filter(x => x.active).length;
    const dr = $('nav-drawer');
    if (dr) {
      if (_drawerAlerts !== alCount || !dr.childElementCount) { dr.innerHTML = sideNav(); _drawerAlerts = alCount; }
      else for (const b of dr.querySelectorAll('[data-go]')) {
        if (b.dataset.go === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      }
    }
    const nt = $('nav-tabs');
    if (!nt.childElementCount) {
      nt.innerHTML = TABS.map(([id, n, i]) => '<button type="button" data-go="' + id + '"' + (view === id ? ' aria-current="page"' : '') + '>' + ico(i) + '<span>' + n + '</span></button>').join('');
    } else {
      for (const b of nt.children) {
        if (b.dataset.go === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      }
    }
  }
  updateChromeIcons();
  if (!_verPainted) {
    if ($('ver-side')) $('ver-side').textContent = APP_VERSION;
    if ($('ver-drawer')) $('ver-drawer').textContent = APP_VERSION;
    _verPainted = true;
  }
  if ($('mobile-title')) $('mobile-title').textContent = (VIEWS.find(x => x[0] === view) || ['', 'Finanzas'])[1];
  paintSync();
}

// ===== Pintado: solo se toca lo que ha cambiado de verdad =====
function syncAttrs(a, b) {
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && a.nodeName === 'DETAILS')) a.removeAttribute(name);
}
const isField = el => /^(INPUT|TEXTAREA|SELECT)$/.test(el.nodeName);
const sameField = (a, b) => a.value === b.value && a.checked === b.checked;
function fieldsTouched(a, b) {
  const x = a.querySelectorAll('input,textarea,select'), y = x.length ? b.querySelectorAll('input,textarea,select') : [];
  return [...x].some((f, i) => !y[i] || !sameField(f, y[i]));
}
const rowIds = el => [...el.querySelectorAll('[data-tx]')].map(x => x.dataset.tx).join();
function patchNode(a, b, depth) {
  if (a.nodeType === 1 && a.nodeName === b.nodeName) {
    if (isField(a)) { if (a.nodeName !== 'SELECT' && a.type === b.type && sameField(a, b)) syncAttrs(a, b); else if (!a.isEqualNode(b) || !sameField(a, b)) a.replaceWith(b); return; }
    const same = a.isEqualNode(b);
    if (same && !fieldsTouched(a, b)) return;
    // Otra lista de movimientos: cambiarla entera cuesta mucho menos que compararla fila a fila
    if (a.id === 'mov-list' && rowIds(a) !== rowIds(b)) { a.replaceChildren(...b.childNodes); return; }
    if (depth && a.childElementCount && a.childNodes.length === b.childNodes.length && !a.matches('svg,.ichart,.donut')) {
      if (!same) syncAttrs(a, b);
      const x = [...a.childNodes], y = [...b.childNodes];
      for (let i = 0; i < x.length; i++) patchNode(x[i], y[i], depth - 1);
      return;
    }
  } else if (a.isEqualNode(b)) return;
  a.replaceWith(b);
}
function patchHTML(el, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const x = [...el.childNodes], y = [...t.content.childNodes];
  if (!x.length || x.length !== y.length) el.replaceChildren(t.content); else x.forEach((n, i) => patchNode(n, y[i], 8));
}

let mainHTML = '', liveDirty = false, renderPending = false;
const viewHTML = v => ({ resumen: vResumen, movimientos: vMovs, inversiones: vInv, copiloto: vCopilot, objetivos: vGoalsDesktop, impuestos: vTax, cuentas: vCuentas, ajustes: vAjustes, mas: vAjustes }[v] || vResumen)();
// soft: repintado de fondo (precios nuevos); si no cambia nada, no se toca la pantalla
function render(soft = false) {
  if (gesture?.pane && Date.now() - gesture.t0 < 5000) { renderPending = true; return; }
  renderPending = false;
  beginCalcBatch();
  try {
    const th = state.settings.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : state.settings.theme;
    document.documentElement.dataset.theme = th;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', th === 'light' ? '#f2f3f6' : '#0b0c0f');
    document.body.classList.toggle('hide-amounts', !!state.settings.hide);
    document.body.dataset.view = view;
    renderNav();
    const m = $('main'), html = viewHTML(view), same = m.dataset.v === view;
    if (!same) { m.innerHTML = html; m.dataset.v = view; }
    else if (!soft || liveDirty || html !== mainHTML) patchHTML(m, html);
    mainHTML = html; liveDirty = false;
    afterRender();
  } finally { endCalcBatch(); }
  afterPaint();
}
// Tareas que esperan a que la pantalla esté pintada y quieta
let calmTimer = 0;
const whenIdle = fn => typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 50);
function afterPaint() {
  panes = {}; schedulePushPlan();
  clearTimeout(calmTimer);
  calmTimer = setTimeout(() => whenIdle(() => { saveBoot(); preparePanes(); }), 350);
}
// Foto de Inicio: al abrir la app se pinta al instante mientras carga lo demás (el código que la usa está en index.html)
let bootSaved = '';
function saveBoot() {
  if (!state.accounts.length) { localStorage.removeItem(BOOT); bootSaved = ''; return; }
  if (view !== 'resumen' || range !== '1M' || flowMonth || mainHTML === bootSaved) return;
  const h = { main: mainHTML };
  for (const id of narrow() ? ['nav-tabs', 'hide-top', 'theme-top'] : ['nav-side', 'hide-side', 'theme-side']) h[id] = $(id).innerHTML;
  try { localStorage.setItem(BOOT, JSON.stringify({ v: String(APP_REVISION), n: narrow(), h })); bootSaved = mainHTML; } catch (e) { localStorage.removeItem(BOOT); }
}

// ===== PWA =====
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { installPrompt = null; toast('Finanzas instalada. Ábrela desde tus aplicaciones.'); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installState() { return isStandalone() ? 'instalada' : installPrompt ? 'disponible' : 'navegador'; }
async function installApp() {
  if (isStandalone()) return toast('Ya estás usando la app instalada.');
  if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; return; }
  modal('Instalar o recuperar la app', '<ol class="steps"><li><div><b>Busca Finanzas en el cajón de aplicaciones.</b><br><span class="muted">Si Android dice «ya existe», la PWA sigue instalada aunque hayas quitado su icono.</span></div></li><li><div><b>Si no aparece:</b> Chrome → ⋮ → Información de la aplicación → Desinstalar.</div></li><li><div>Vuelve a esta web, recarga y pulsa <b>Instalar app</b>. El identificador se mantiene estable.</div></li></ol>');
}
async function repairPWA() {
  if (!confirm('Esto limpia solo la caché de la app y recarga. Tus datos financieros guardados no se borran. ¿Continuar?')) return;
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) if (k.startsWith('finanzas-')) await caches.delete(k); } catch (e) { }
  location.reload();
}

// ===== Modales de edición, derivados, wallets, watchlist, detalle y búsqueda =====
function modal(title, html) {
  $('modal').classList.remove('asset-dialog');
  $('modal-title').innerHTML = title;
  $('modal-body').innerHTML = html;
  if (!$('modal').open) $('modal').showModal();
  $('modal-body').scrollTop = 0;
}

const sameMerchant = mer => state.tx.filter(x => merchantOf(x.desc) === mer).length;
const applyAllHTML = (mer, n) => n > 1 ? '<label class="row mt-12"><input type="checkbox" id="tx-all" checked> Aplicar a los ' + n + ' movimientos de «' + esc(mer) + '» y a los futuros</label>' : '';
const catGridHTML = (cur, attr) => '<div class="catgrid" id="tx-cats">' + CATS.map(c => '<button type="button" class="chip" ' + attr + '="' + c.id + '" aria-pressed="' + (c.id === cur) + '">' + catAvatar(c, 'xs') + esc(c.name) + '</button>').join('') + '</div>';
function setTxCategory(t, cat, all) {
  const mer = merchantOf(t.desc); t.cat = cat;
  if (!all) return;
  state.rules = state.rules.filter(r => r.match !== mer); state.rules.unshift({ id: 'r:' + mer, match: mer, cat });
  for (const x of state.tx) if (merchantOf(x.desc) === mer) x.cat = cat;
}
// Cambio rápido de categoría (deslizar un movimiento a la izquierda): un toque y listo
let quickCatId = '';
function quickCat(id) {
  const t = state.tx.find(x => x.id === id); if (!t) return;
  const mer = merchantOf(t.desc); quickCatId = id;
  modal('Categoría de ' + esc(fmtMerchant(mer)), '<p class="muted m-0 mb-12">' + money(t.amount, { sign: true }) + ' · ' + fmtDate(t.date) + '</p>' + catGridHTML(t.cat, 'data-quick-cat') + applyAllHTML(mer, sameMerchant(mer)));
}
function editTx(id) {
  const t = state.tx.find(x => x.id === id); if (!t) return quickAdd();
  const mer = merchantOf(t.desc);
  modal(esc(mer), '<div class="big ' + (t.amount > 0 ? 'up' : '') + ' mb-10">' + money(t.amount, { sign: true }) + '</div><p class="muted m-0">' + fmtDate(t.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + esc(accName(t.acc)) + '</p><p class="faint mt-4 mb-12">' + esc(t.desc) + '</p>'
    + '<div class="label mt-0">Categoría</div>' + catGridHTML(t.cat, 'data-pick') + '<input type="hidden" id="tx-cat" value="' + t.cat + '">'
    + applyAllHTML(mer, sameMerchant(mer))
    + '<label class="f mt-12">Nota<input type="text" id="tx-note" value="' + esc(t.note || '') + '" placeholder="Opcional"></label>'
    + '<details class="mt-12"><summary>Editar importe, fecha o concepto</summary><div class="form mt-10"><label class="f">Importe (€)<input type="number" step="any" id="tx-amt" value="' + t.amount + '"></label><label class="f">Fecha<input type="date" id="tx-date" value="' + t.date.slice(0, 10) + '"></label><label class="f wide">Concepto<input type="text" id="tx-desc" value="' + esc(t.desc) + '"></label></div></details>'
    + '<div class="row mt-16">' + btn('Guardar', 'data-act="tx-save" data-id="' + t.id + '"', 'primary') + btn('Eliminar', 'data-act="tx-del" data-id="' + t.id + '"', 'danger') + '</div>');
}

let qType = 'out';
function quickAdd() {
  const accs = state.accounts.filter(a => a.kind === 'bank' || a.kind === 'cash');
  if (qType === 'xfer' && accs.length < 2) qType = 'out';
  const kind = qType === 'out' ? 'expense' : 'income', cats = CATS.filter(c => c.kind === kind);
  const recent = [...new Set(state.tx.filter(t => catById(t.cat).kind === kind).sort((a, b) => b.date.localeCompare(a.date)).map(t => t.cat))];
  const suggested = [...recent, ...cats.map(c => c.id)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 6), selected = suggested[0] || cats[0].id;
  const title = qType === 'out' ? 'Añadir gasto' : qType === 'in' ? 'Añadir ingreso' : 'Traspaso entre cuentas';
  const tabs = '<div class="quick' + (accs.length >= 2 ? ' cols-3' : '') + '"><button type="button" data-qtype="out" aria-pressed="' + (qType === 'out') + '">' + ico('coin') + 'Gasto</button><button type="button" data-qtype="in" aria-pressed="' + (qType === 'in') + '">' + ico('trend') + 'Ingreso</button>' + (accs.length >= 2 ? '<button type="button" data-qtype="xfer" aria-pressed="' + (qType === 'xfer') + '">' + ico('repeat') + 'Traspaso</button>' : '') + '</div>';
  const catFields = qType === 'xfer'
    ? '<div class="form mt-12"><label class="f">Cuenta origen<select id="q-acc">' + accs.map(a => '<option value="' + a.id + '">' + esc(a.name) + '</option>').join('') + '</select></label><label class="f">Cuenta destino<select id="q-acc-to">' + accs.map((a, i) => '<option value="' + a.id + '"' + (i === 1 ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select></label><label class="f wide">Fecha<input type="date" id="q-date" value="' + today() + '"></label></div>'
    : '<div class="label">Categoría</div><div class="quick-cats">' + suggested.map(id => { const c = catById(id); return '<button type="button" class="quick-cat" data-qcat="' + c.id + '" aria-pressed="' + (c.id === selected) + '">' + catAvatar(c, 'xs') + esc(c.name) + '</button>'; }).join('') + '</div>'
      + '<label class="f mt-8">Todas las categorías<select id="q-cat">' + cats.map(c => '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>'
      + '<div class="form mt-12"><label class="f">Fecha<input type="date" id="q-date" value="' + today() + '"></label><label class="f">Cuenta<select id="q-acc">' + accs.map(a => '<option value="' + a.id + '">' + esc(a.name) + '</option>').join('') + '<option value="__cash">' + (accs.some(a => a.kind === 'cash') ? '+ Otra de efectivo' : 'Efectivo (nueva)') + '</option></select></label></div>';
  modal(title, tabs
    + '<input type="text" inputmode="decimal" id="q-amt" class="amount-in" placeholder="0,00 €" autocomplete="off" aria-label="Importe">'
    + '<label class="f mt-12">Concepto<input type="text" id="q-desc" placeholder="' + (qType === 'out' ? 'Ej.: café, cena, taxi…' : qType === 'in' ? 'Ej.: venta, regalo…' : 'Traspaso entre cuentas') + '"></label>'
    + catFields
    + '<button type="button" class="btn primary full mt-16" data-act="q-save">Guardar ' + (qType === 'out' ? 'gasto' : qType === 'in' ? 'ingreso' : 'traspaso') + '</button>'
    + '<div class="row mt-10 center quick-more">' + btn(ico('upload') + 'Extracto', 'data-act="import"', 'ghost small') + btn(ico('chart') + 'Inversión', 'data-act="add-op"', 'ghost small') + btn(ico('trend') + 'Derivado', 'data-act="add-deriv"', 'ghost small') + '</div>');
  setTimeout(() => $('q-amt')?.focus(), 60);
}

function editOp(id) {
  const l = state.ledger.find(x => x.id === id), accs = state.accounts.filter(a => a.kind !== 'bank');
  const v = l || { acc: accs[0]?.id || '', t: today() + ' 12:00:00', asset: '', change: 0, kind: 'trade' };
  modal(l ? 'Operación' : 'Añadir operación', (accs.length ? '' : '<p class="callout">Primero crea una cuenta de exchange, bróker o monedero en Cuentas.</p>') + '<div class="form">'
    + '<label class="f">Cuenta<select id="op-acc">' + accs.map(a => '<option value="' + a.id + '"' + (a.id === v.acc ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select></label>'
    + '<label class="f">Fecha<input type="date" id="op-date" value="' + v.t.slice(0, 10) + '"></label>'
    + (l ? '<label class="f">Activo<input type="text" id="op-asset" value="' + esc(v.asset) + '"></label><label class="f">Cambio (con signo)<input type="number" step="any" id="op-qty" value="' + v.change + '"></label><label class="f wide">Tipo<select id="op-kind">' + Object.entries(OPK).map(([k, n]) => '<option value="' + k + '"' + (k === v.kind ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>'
      : '<label class="f">Tipo<select id="op-kind"><option value="buy">Compra</option><option value="sell">Venta</option><option value="deposit">Ya lo tenía / depósito</option><option value="reward">Recompensa (staking, interés)</option><option value="withdraw">Retirada</option></select></label>'
        + '<label class="f">Activo<input type="text" id="op-asset" placeholder="BTC, ETH, VWCE…"></label><label class="f">Cantidad<input type="number" step="any" id="op-qty"></label>'
        + '<label class="f">Importe total en euros<input type="number" step="any" id="op-eur" placeholder="Lo que pagaste o cobraste"></label><label class="f">Comisión (€)<input type="number" step="any" id="op-fee" value="0"></label>')
    + '</div><div class="row" style="margin-top:12px">' + btn('Guardar', 'data-act="op-save" data-id="' + (l ? l.id : '') + '"', 'primary') + (l ? btn('Eliminar', 'data-act="op-del" data-id="' + l.id + '"', 'danger') : '') + '</div>');
}

function editDeriv(id) {
  const d = state.derivs.find(x => x.id === id) || { id: '', acc: '', instr: '', type: 'perpetuo', side: 'long', size: '', entry: '', lev: '', margin: '', liq: '', markSym: '', quote: 'USD' };
  const f = (k, l, t = 'number', x = '') => '<label class="f">' + l + '<input type="' + t + '" step="any" id="dv-' + k + '" value="' + esc(d[k] ?? '') + '" ' + x + '></label>';
  modal(d.id ? esc(d.instr) : 'Nueva posición de derivado', '<div class="form">' + f('instr', 'Instrumento', 'text', 'placeholder="BTCUSDT perpetuo, ETHUSDTM, AAPL call…"')
    + '<label class="f">Tipo<select id="dv-type">' + ['perpetuo', 'futuro', 'margen', 'opción', 'CFD', 'otro'].map(x => '<option' + (x === d.type ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>'
    + '<label class="f">Lado<select id="dv-side"><option value="long"' + (d.side === 'long' ? ' selected' : '') + '>Largo (Long)</option><option value="short"' + (d.side === 'short' ? ' selected' : '') + '>Corto (Short)</option></select></label>'
    + f('size', 'Tamaño (unidades del subyacente)') + f('entry', 'Precio de entrada') + f('lev', 'Apalancamiento (ej. 5)') + f('margin', 'Margen bloqueado') + f('liq', 'Precio de liquidación (opcional)')
    + '<label class="f">Moneda<select id="dv-quote"><option' + (d.quote !== 'EUR' ? ' selected' : '') + '>USD</option><option' + (d.quote === 'EUR' ? ' selected' : '') + '>EUR</option></select></label>'
    + f('markSym', 'Precio en directo de (símbolo)', 'text', 'placeholder="BTC"') + f('mark', 'O precio actual manual')
    + f('closeDate', 'Fecha de cierre (si ya cerró)', 'date') + f('exit', 'Precio de salida') + f('fees', 'Comisiones y funding')
    + '</div><div class="row" style="margin-top:14px">' + btn('Guardar', 'data-act="dv-save" data-id="' + d.id + '"', 'primary') + (d.id ? btn('Eliminar', 'data-act="dv-del" data-id="' + d.id + '"', 'danger') : '') + '</div>');
}
function closeDerivModal(id) {
  const d = state.derivs.find(x => x.id === id); if (!d) return;
  const sym = d.markSym || baseSym(d.instr), live = d.quote === 'EUR' ? priceEUR(sym) : state.prices[sym]?.usd;
  modal('Cerrar ' + esc(d.instr), '<div class="form"><label class="f">Fecha de cierre<input type="date" id="dvc-date" value="' + today() + '"></label><label class="f">Precio de salida<input type="number" step="any" id="dvc-exit" value="' + esc(live || d.mark || d.entry) + '"></label><label class="f wide">Comisiones / funding totales<input type="number" step="any" id="dvc-fees" value="' + esc(d.fees || 0) + '"></label></div><p class="note">Al cerrarlo pasa al historial fiscal del ejercicio correspondiente.</p><div class="row" style="margin-top:14px">' + btn('Confirmar cierre', 'data-act="dv-close-save" data-id="' + d.id + '"', 'primary') + '</div>');
}

function editAcc(id) {
  const a = accById(id) || { id: '', name: '', kind: 'wallet', inst: '', currency: 'EUR', manualBal: '' };
  modal(a.id ? esc(a.name) : 'Nueva cuenta', '<div class="form"><label class="f wide">Nombre<input type="text" id="ac-name" value="' + esc(a.name) + '"></label>'
    + '<label class="f">Tipo<select id="ac-kind">' + Object.entries(KIND_NAMES).map(([k, n]) => '<option value="' + k + '"' + (k === a.kind ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>'
    + '<label class="f">Entidad<input type="text" id="ac-inst" value="' + esc(a.inst || '') + '" placeholder="Santander, KuCoin, Kraken, Revolut…"></label>'
    + '<label class="f" id="ac-bal-w">Saldo inicial o manual (€)<input type="number" step="any" id="ac-bal" value="' + esc(a.manualBal ?? '') + '"></label>'
    + '<label class="f wide row" style="gap:8px"><input type="checkbox" id="ac-rs"' + (a.reportsSpain ? ' checked' : '') + '> Esta plataforma informa a Hacienda (entidad española). Si no, cuenta para el modelo 721.</label>'
    + ((a.api || a.ebUid) ? '<label class="f wide row" style="gap:8px"><input type="checkbox" id="ac-api"' + (a.useApi !== false ? ' checked' : '') + '> Usar saldo automático ' + (a.ebUid ? 'de Open Banking (PSD2)' : 'de la API') + '</label>' : '')
    + '</div><div class="row" style="margin-top:12px">' + btn('Guardar', 'data-act="acc-save" data-id="' + a.id + '"', 'primary') + (a.id ? btn('Eliminar con sus datos', 'data-act="acc-del" data-id="' + a.id + '"', 'danger') : '') + '</div>');
}

function editWalletModal() {
  modal('Añadir wallet On-Chain (gratis)', '<p class="muted">Consulta balances públicos en bloque sin claves privadas ni comisiones.</p><div class="form">'
    + '<label class="f">Red<select id="wl-chain"><option value="btc">Bitcoin (mempool.space)</option><option value="eth">Ethereum (EVM + tokens)</option><option value="arb">Arbitrum</option><option value="base">Base</option><option value="pol">Polygon</option><option value="sol">Solana</option></select></label>'
    + '<label class="f">Nombre<input type="text" id="wl-name" placeholder="Ej.: Ledger BTC, MetaMask…"></label>'
    + '<label class="f wide">Dirección pública<input type="text" id="wl-addr" placeholder="bc1… / 0x… / dirección Solana"></label>'
    + '</div><div class="row" style="margin-top:14px">' + btn('Guardar y consultar saldo', 'data-act="wallet-save"', 'primary') + '</div>');
}

function editGoal(id) {
  const g = state.goals.find(x => x.id === id) || { id: '', name: '', target: '', saved: '', acc: '', date: '' };
  modal(g.id ? esc(g.name) : 'Nuevo bolsillo', '<div class="form"><label class="f wide">Nombre<input type="text" id="g-name" value="' + esc(g.name) + '" placeholder="Viaje a Japón, colchón, coche…"></label>'
    + '<label class="f">Cuánto quieres reunir (€)<input type="number" step="any" id="g-target" value="' + esc(g.target) + '"></label><label class="f">Para cuándo (opcional)<input type="date" id="g-date" value="' + esc(g.date || '') + '"></label>'
    + '<label class="f wide">Cómo se mide lo ahorrado<select id="g-acc"><option value="">Lo apunto yo a mano</option>' + state.accounts.map(a => '<option value="' + a.id + '"' + (a.id === g.acc ? ' selected' : '') + '>Saldo de «' + esc(a.name) + '»</option>').join('') + '</select></label>'
    + '<label class="f wide" id="g-saved-w">Lo que llevas ahorrado (€)<input type="number" step="any" id="g-saved" value="' + esc(g.saved) + '"></label></div>'
    + '<div class="row" style="margin-top:16px">' + btn('Guardar', 'data-act="goal-save" data-id="' + g.id + '"', 'primary') + (g.id ? btn('Eliminar', 'data-act="goal-del" data-id="' + g.id + '"', 'danger') : '') + '</div>');
  const syncW = () => { $('g-saved-w').hidden = !!$('g-acc').value; }; $('g-acc').onchange = syncW; syncW();
}

function editPriceAlertModal(defaultSym = selectedSymbol || 'BTC') {
  const p = priceEUR(defaultSym);
  modal('Nueva alerta de precio en directo', '<div class="form">'
    + '<label class="f">Activo<input type="text" id="pa-sym" value="' + esc(defaultSym) + '" placeholder="BTC, ETH, VWCE.DE…"></label>'
    + '<label class="f">Condición<select id="pa-dir"><option value="above">Cuando suba a (≥ €)</option><option value="below">Cuando baje a (≤ €)</option></select></label>'
    + '<label class="f wide">Precio objetivo en €<input type="number" step="any" id="pa-target" value="' + (p ? round(p * 1.05, p < 1 ? 4 : 2) : '') + '"></label>'
    + '</div><p class="note">Se evalúa al instante con el stream en directo y con cada actualización de precios.</p><div class="row" style="margin-top:14px">' + btn('Crear alerta', 'data-act="pa-save"', 'primary') + '</div>');
}

function openAddWatchModal() {
  modal('Buscar y seguir activo', '<div class="search">' + ico('search') + '<input type="search" id="wl-q" placeholder="BTC, SOL, VWCE.DE, AAPL, SAN.MC…" autofocus></div><div id="wl-res" style="margin-top:12px"></div>');
  const run = async () => {
    const q = val('wl-q').trim() || 'BTC';
    const items = await searchTickers(q);
    $('wl-res').innerHTML = (items.length ? items : [{ symbol: q.toUpperCase(), name: q.toUpperCase(), cls: /^\^/.test(q) ? 'index' : 'stock', yahoo: q.toUpperCase() }]).map(x => '<button type="button" class="account-line" data-pick-watch="' + esc(x.symbol) + '" data-watch-cls="' + esc(x.cls || 'crypto') + '" data-watch-name="' + esc(x.name || x.symbol) + '" data-watch-yahoo="' + esc(x.yahoo || '') + '" data-watch-exch="' + esc(x.exchange || '') + '"><span class="account-mark">' + esc(x.symbol.slice(0, 4)) + '</span><span><b>' + esc(x.symbol) + '</b><small>' + esc(x.name || '') + '</small></span><span class="tag brand">Seguir</span></button>').join('');
    $$('[data-pick-watch]', $('wl-res')).forEach(b => {
      b.onclick = () => {
        const sym = b.dataset.pickWatch.toUpperCase();
        const cls = b.dataset.watchCls || 'crypto';
        const yahoo = b.dataset.watchYahoo || (sym.includes('.') || /^\^|=/.test(sym) ? sym : '');
        const exchange = b.dataset.watchExch || '';
        change(() => {
          const prev = state.assets[sym] || {};
          state.assets[sym] = { ...prev, cls: prev.cls || cls, name: prev.name || b.dataset.watchName || sym, yahoo: prev.yahoo || yahoo, exchange: prev.exchange || exchange };
          state.watchlist[sym] = { sym, added: Date.now() };
          selectedSymbol = sym;
        }, sym + ' añadido a seguimiento');
        $('modal').close(); refreshPrices(true); loadOHLCV(sym, chartInterval, true);
      };
    });
  };
  $('wl-q').oninput = () => { clearTimeout($('wl-q')._t); $('wl-q')._t = setTimeout(run, 250); };
  run();
}

function openFlowDetailModal(m = monthKey(today())) {
  const mt = monthTotals(m), s = safeToSpend(), cush = cushion(), avgExp = avgMonthlyExpense();
  const up = upcoming(31), cats = Object.entries(mt.byCat).sort((a, b) => b[1] - a[1]), maxCat = cats[0]?.[1] || 1;
  const bankCash = sum(netWorth().rows.filter(r => r.bank).map(r => r.eur));
  const mLong = monthLong(m);
  const mCap = mLong.replace(/^./, c => c.toUpperCase());
  const months = lastMonths(4).reverse();
  const savePct = mt.inc > 0 ? Math.round((mt.save / mt.inc) * 100) : null;
  const isCur = m === monthKey(today());

  modal('Flujo de ' + mCap,
    '<div class="months mb-12">' + months.map(mm => '<button type="button" data-act="flow-detail" data-id="' + mm + '" aria-pressed="' + (mm === m) + '">' + MONTHS[+mm.slice(5) - 1] + ' ' + mm.slice(2, 4) + '</button>').join('') + '</div>'
    + '<div class="flow-nums mb-10">'
    + '<div><small>Ingresos</small><b class="up">' + money(mt.inc, { d: 0 }) + '</b></div>'
    + '<div><small>Gastos</small><b class="flow-exp">' + money(mt.exp, { d: 0 }) + '</b></div>'
    + '<div><small>Balance' + (savePct != null && savePct >= -100 ? ' (' + savePct + ' %)' : '') + '</small><b class="' + cls(mt.save) + '">' + money(mt.save, { sign: true, d: 0 }) + '</b></div>'
    + '</div>'
    + '<div class="mb-12">' + svgDays(m) + '</div>'
    + '<div class="mb-12">' + svgCompare(m) + '</div>'
    + '<div class="label">¿Qué significa cada número?</div>'
    + '<div class="flow-explain">'
    + '<div class="flow-exp-row"><b>Puedes gastar hoy: ' + money(s.per, { d: 0 }) + '/día</b><small>' + (isCur ? 'Calculado sobre los ' + s.left + ' días que quedan de mes, descontando ' + money(s.f.fixed, { d: 0 }) + ' en cargos fijos pendientes y tu suelo de seguridad (' + money(s.floor, { d: 0 }) + ').' : 'Ritmo diario disponible calculado para el mes en curso.') + '</small></div>'
    + '<div class="flow-exp-row"><b>Reserva: ' + (cush == null ? '—' : nf(cush, 1) + ' meses') + '</b><small>Tienes ' + money(bankCash, { d: 0 }) + ' en bancos dividido entre tu gasto medio habitual de ' + money(avgExp, { d: 0 }) + '/mes.</small></div>'
    + '<div class="flow-exp-row"><b>Fin de mes estimado: ' + money(s.f.end, { d: 0 }) + '</b><small>Saldo bancario actual (' + money(s.f.bal, { d: 0 }) + ') menos fijos pendientes (' + money(s.f.fixed, { d: 0 }) + ') y gasto variable estimado (' + money(s.f.variable, { d: 0 }) + ')' + (s.f.salary ? ' más nómina esperada (' + money(s.f.salary, { d: 0 }) + ')' : '') + '.</small></div>'
    + '</div>'
    + (cats.length ? '<div class="label mt-12">Gastos por categoría</div>' + cats.slice(0, 6).map(([k, v]) => catRow(k, v, maxCat, mt.exp, 'data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ cat: k, m, type: 'out' })) + '\'')).join('') : '')
    + (up.length ? '<div class="label mt-12">Próximos cargos previstos</div>' + up.map(x => '<div class="upcoming-line">' + catAvatar(catById(x.cat), 'sm') + '<span><b>' + esc(fmtMerchant(x.name)) + '</b><small>' + fmtDate(x.next, { day: 'numeric', month: 'short' }) + ' · ' + esc(fmtFreq(x.every)) + '</small></span><strong>' + money(-x.amount, { d: 0 }) + '</strong></div>').join('') : '')
    + '<div class="row mt-16">' + btn('Ver movimientos de ' + mLong.split(' ')[0], 'data-go="movimientos" data-gof=\'' + esc(JSON.stringify({ m, type: 'out', cat: '' })) + '\'', 'primary') + '</div>');
  bindCharts($('modal-body'));
}

function assetIntelHTML(sym) {
  const d = state.market[sym];
  if (!d) return '<div class="row" style="margin-top:12px">' + btn(ico('gauge') + 'Cargar técnico y noticias', 'data-act="asset-intel" data-id="' + esc(sym) + '"', 'primary small') + '</div>';
  const t = calcTechnical((d.series || []).map(x => +x[1]));
  return '<section style="margin-top:16px"><div class="module-title"><b>Lectura técnica diaria</b></div><div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">'
    + '<div class="stat"><small>RSI 14</small><b>' + nf(t.rsi, 0) + '</b></div><div class="stat"><small>SMA 20</small><b>' + nf(t.sma20 || 0, 2) + '</b></div><div class="stat"><small>SMA 50</small><b>' + nf(t.sma50 || 0, 2) + '</b></div><div class="stat"><small>Volatilidad</small><b>' + nf(t.vol, 0) + ' %</b></div><div class="stat"><small>Máx. caída</small><b class="down">' + nf(t.dd, 0) + ' %</b></div></div><p class="note">' + esc(t.trend) + '</p></section>'
    + (d.news?.length ? '<section style="margin-top:14px"><div class="module-title"><b>Noticias recientes</b></div>' + d.news.slice(0, 6).map(n => '<a class="account-line" href="' + safeHref(n.url) + '" target="_blank" rel="noopener noreferrer"><span class="account-mark">' + ico('news') + '</span><span><b>' + esc(n.title) + '</b><small>' + esc(n.publisher || 'Fuente externa') + '</small></span>' + ico('ext') + '</a>').join('') + '</section>' : '');
}

function assetDetail(sym) {
  const a = state.assets[sym] || {}, rows = positionRows().filter(r => r.asset === sym), cb = costBasis()[sym], ops = state.ledger.filter(l => l.asset === sym).sort((x, y) => y.t.localeCompare(x.t)), pr = priceEUR(sym), chg = state.prices[sym]?.chg;
  modal(esc(a.name || sym), '<div class="quote-head"><div><span class="tag ok">Tiempo real</span><div class="big" data-live-price="' + esc(sym) + '">' + fmtAssetPrice(sym, pr) + '</div>' + (chg != null ? '<span class="pill ' + cls(chg) + '" data-live-chg="' + esc(sym) + '">' + pct(chg) + ' hoy</span>' : '') + '</div><div style="text-align:right"><b>' + money(sum(rows.map(r => r.eur)), { d: 0 }) + '</b><small class="faint" style="display:block">tu posición</small><div class="row" style="margin-top:6px;justify-content:flex-end">' + btn(ico('bell') + 'Alerta', 'data-act="add-price-alert" data-id="' + esc(sym) + '"', 'small') + '</div></div></div>'
    + '<iframe class="tv-frame" title="Gráfico en tiempo real de ' + esc(sym) + '" loading="lazy" referrerpolicy="origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" src="' + esc(tradingViewURL(sym)) + '"></iframe>'
    + assetIntelHTML(sym)
    + '<div class="kv" style="margin-top:16px">' + rows.map(r => '<dt>' + esc(accName(r.acc)) + '</dt><dd>' + nf(r.qty, 8, 0) + ' · ' + money(r.eur) + '</dd>').join('') + '</div>'
    + (cb ? '<p class="note">Coste FIFO restante: ' + money(cb.cost) + ' por ' + nf(cb.qty, 8, 0) + ' (' + nf(cb.qty ? cb.cost / cb.qty : 0, 4, 2) + ' €/u).' + (cb.missing ? ' Falta coste en algún depósito.' : '') + '</p>' : '')
    + '<details style="margin-top:16px"><summary>Ajustar activo y símbolo</summary><div class="form" style="margin-top:12px"><label class="f">Tipo de activo<select id="as-cls">' + ['crypto', 'stable', 'etf', 'fund', 'stock', 'bond', 'other'].map(c => '<option value="' + c + '"' + (assetCls(sym) === c ? ' selected' : '') + '>' + CLASS_NAMES[c] + '</option>').join('') + '</select></label>'
    + '<label class="f">Ticker Yahoo<input type="text" id="as-yahoo" value="' + esc(a.yahoo || '') + '" placeholder="Ej.: VWCE.DE, AAPL"></label><label class="f">Símbolo TradingView<input type="text" id="as-tv" value="' + esc(a.tv || tvSymbol(sym)) + '" placeholder="Ej.: BINANCE:BTCUSDT"></label><label class="f">Nombre<input type="text" id="as-name" value="' + esc(a.name || '') + '"></label></div><div class="row" style="margin-top:10px">' + btn('Guardar', 'data-act="asset-save" data-id="' + esc(sym) + '"', 'primary') + '</div></details>'
    + '<details style="margin-top:16px"><summary>Operaciones (' + ops.length + ')</summary>' + opsTable(ops) + '</details>');
  $('modal').classList.add('asset-dialog');
}

function openCommandPalette() {
  modal('Ir a o buscar…', '<div class="search">' + ico('search') + '<input type="search" id="cmd-in" placeholder="Escribe pantalla, cuenta, activo o acción…" autofocus></div><div class="cmd-list" id="cmd-list"></div>');
  const items = [
    ...VIEWS.map(([id, n]) => ({ t: n, sub: 'Pantalla', run: () => go(id) })),
    ...state.accounts.map(a => ({ t: a.name, sub: KIND_NAMES[a.kind] || 'Cuenta', run: () => { activeAccId = a.id; go('cuentas'); } })),
    ...trackedAssets().map(s => ({ t: s + (state.assets[s]?.name ? ' · ' + state.assets[s].name : ''), sub: 'Activo / Gráfico', run: () => { selectedSymbol = s; go('inversiones'); } })),
    { t: 'Añadir gasto, ingreso o traspaso', sub: 'Acción rápida', run: () => quickAdd() },
    { t: 'Nuevo derivado / posición', sub: 'Acción rápida', run: () => editDeriv('') },
    { t: 'Conectar banco, exchange o wallet', sub: 'Conexiones', run: () => openConnectHub() },
    { t: 'Importar archivo o captura', sub: 'Importador', run: () => $('file-in').click() },
    { t: 'Cambiar tema claro u oscuro', sub: 'Preferencia', run: () => act('theme', document.body) },
    { t: 'Activar u ocultar modo privacidad', sub: 'Privacidad', run: () => act('hide', document.body) },
    { t: 'Exportar movimientos filtrados (CSV)', sub: 'Exportar', run: () => act('export-tx-csv', document.body) },
    { t: 'Descargar copia de seguridad (JSON)', sub: 'Copia local', run: () => act('export', document.body) }
  ];
  let sel = 0, curList = [];
  const syncSel = () => {
    const btns = $$('[data-cmd-i]', $('cmd-list'));
    btns.forEach((b, i) => b.classList.toggle('on', i === sel));
    btns[sel]?.scrollIntoView({ block: 'nearest' });
  };
  const paint = () => {
    const q = val('cmd-in').toLowerCase();
    curList = items.filter(x => !q || x.t.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q)).slice(0, 12);
    sel = 0;
    $('cmd-list').innerHTML = curList.map((x, i) => '<button type="button" class="cmd-item' + (i === 0 ? ' on' : '') + '" data-cmd-i="' + i + '"><b>' + esc(x.t) + '</b><small>' + esc(x.sub) + '</small></button>').join('') || '<p class="muted">Sin coincidencias.</p>';
    $$('[data-cmd-i]', $('cmd-list')).forEach(b => {
      b.onclick = () => { $('modal').close(); curList[+b.dataset.cmdI].run(); };
    });
  };
  $('cmd-in').oninput = paint;
  $('cmd-in').onkeydown = e => {
    if (!curList.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % curList.length; syncSel(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + curList.length) % curList.length; syncSel(); }
    else if (e.key === 'Enter') { e.preventDefault(); $('modal').close(); curList[sel]?.run(); }
  };
  paint();
  setTimeout(() => $('cmd-in')?.focus(), 40);
}

// ===== Drawer móvil y Gestos =====
function resetDrawerGesture() { const d = $('mobile-drawer'), s = $('drawer-scrim'); if (!d) return; d.classList.remove('gesture'); s.classList.remove('gesture'); d.style.transform = ''; s.style.opacity = ''; }
function openDrawer() { const d = $('mobile-drawer'), s = $('drawer-scrim'); if (!d) return; resetDrawerGesture(); d.classList.add('open'); s.classList.add('open'); d.setAttribute('aria-hidden', 'false'); document.querySelector('[data-act=drawer]')?.setAttribute('aria-expanded', 'true'); }
function closeDrawer() { const d = $('mobile-drawer'), s = $('drawer-scrim'); if (!d) return; resetDrawerGesture(); d.classList.remove('open'); s.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); document.querySelector('[data-act=drawer]')?.setAttribute('aria-expanded', 'false'); }

let gesture = null, lastSwipe = 0, lastTouchTs = 0, swipePillEl = null;
// Pestañas vecinas ya preparadas en reposo: al deslizar solo hay que colocarlas y moverlas
let panes = {}, leaving = null;
const neighbor = dir => { const i = CORE_VIEWS.indexOf(view); return i < 0 ? '' : CORE_VIEWS[i + dir] || ''; };
function buildPane(v) {
  const keep = { view, filt, movLimit, activeAccId };
  let html = '';
  beginCalcBatch();
  try { enterFilters(v); activeAccId = ''; view = v; html = viewHTML(v); }
  finally { endCalcBatch(); ({ view, filt, movLimit, activeAccId } = keep); }
  const el = document.createElement('main');
  el.className = 'vpane'; el.dataset.v = v; el.inert = true; el.innerHTML = html;
  return panes[v] = { v, el, html };
}
function preparePanes() {
  if (!narrow() || gesture || document.hidden || $('modal').open) return;
  const v = [1, -1].map(neighbor).find(x => x && !panes[x] && (x !== 'copiloto' || state.aiChats.length));
  if (v) { buildPane(v); whenIdle(preparePanes); }
}
function dropPanes() {
  if (leaving) { for (const a of leaving.anims) a.cancel(); for (const el of leaving.els) el.remove(); leaving = null; }
}
const slideX = (el, x) => { el.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : ''; };
function showPane(g, dir) {
  const v = neighbor(dir);
  if (g.pane && g.pane.v !== v) { g.pane.el.remove(); g.pane = null; }
  if (!v || g.pane) return;
  const p = panes[v] || buildPane(v), m = $('main');
  p.el.style.top = (g.top + window.scrollY) + 'px';
  slideX(p.el, dir * g.w); m.after(p.el);
  g.pane = p;
}
function dragPage(g, dx) {
  const m = $('main'), dir = dx < 0 ? 1 : -1;
  if (!g.w) { g.w = m.offsetWidth; g.top = m.offsetTop; }
  showPane(g, dir);
  // Sin más pestañas en ese lado: tope elástico
  g.off = g.pane ? Math.max(-g.w, Math.min(g.w, dx)) : -dir * g.w * .5 * (1 - 1 / (Math.abs(dx) * .55 / g.w + 1));
  slideX(m, g.off);
  if (g.pane) slideX(g.pane.el, g.off + dir * g.w);
}
const slideMs = (left, v) => Math.round(Math.max(130, Math.min(280, left / Math.max(Math.abs(v), 1.1))));
function slideOut(els, from, to, ms, drop) {
  const anims = els.map((el, i) => { slideX(el, to[i]); return el.animate([{ transform: 'translate3d(' + from[i] + 'px,0,0)' }, { transform: 'translate3d(' + to[i] + 'px,0,0)' }], { duration: lessMotion() ? 1 : ms, easing: EASE }); });
  const me = leaving = { anims, els: drop };
  anims[0].onfinish = () => { if (leaving === me) dropPanes(); };
}
// El gesto termina cambiando de pestaña: la vecina pasa a ser la pantalla y la anterior sale sin volver a pintarse
function commitPane(v, g) {
  const old = $('main'), p = g.pane, dir = g.off < 0 ? 1 : -1, y = window.scrollY;
  old.id = ''; old.inert = true; old.classList.add('vpane'); old.style.top = (g.top - y) + 'px';
  p.el.id = 'main'; p.el.inert = false; p.el.classList.remove('vpane'); p.el.style.top = '';
  if (y) window.scrollTo(0, 0);
  mainHTML = p.html; liveDirty = false;
  render(true);
  slideOut([p.el, old], [g.off + dir * g.w, g.off], [0, -dir * g.w], slideMs(g.w - Math.abs(g.off), g.v), [old]);
}
function cancelPane(g) {
  const m = $('main'), dir = g.off < 0 ? 1 : -1, els = g.pane ? [m, g.pane.el] : [m];
  slideOut(els, [g.off, g.off + dir * g.w], [0, dir * g.w], slideMs(Math.abs(g.off), g.v), els.slice(1));
  if (renderPending) setTimeout(render, 300);
}
function showSwipePill(side, label) {
  if (!swipePillEl) {
    swipePillEl = document.createElement('div');
    swipePillEl.className = 'swipe-hint-pill';
    swipePillEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(swipePillEl);
  }
  swipePillEl.textContent = side === 'left' ? '‹ ' + label : label + ' ›';
  swipePillEl.dataset.side = side;
  swipePillEl.classList.add('on');
}
function hideSwipePill() {
  if (swipePillEl) swipePillEl.classList.remove('on');
}
function hasScrollableParent(el) {
  // Sin getComputedStyle() para evitar layout forced reflow en cada touchstart
  const box = el.closest?.('.scroll, .table-wrap, .months, .wl-strip, .ai-suggestions');
  return !!(box && box.scrollWidth > box.clientWidth + 6);
}
function gPoint(e) {
  const t = e.touches?.[0] || e.changedTouches?.[0] || e;
  return { x: t.clientX, y: t.clientY, id: t.identifier ?? e.pointerId ?? 0 };
}
// Los toques se escuchan en el propio elemento tocado: si un precio nuevo lo sustituye a mitad del gesto, siguen llegando
let gestureEl = null;
const _onTouchMove = e => gestureMove(e, true), _onTouchEnd = e => gestureEnd(e, true);
const _onPointerMove = e => gestureMove(e, false);
const touchEvents = [['touchmove', _onTouchMove], ['touchend', _onTouchEnd], ['touchcancel', _onTouchEnd]];
function bindGestureMove(el) {
  unbindGestureMove();
  gestureEl = el;
  for (const [t, fn] of touchEvents) el.addEventListener(t, fn, { passive: false });
  document.addEventListener('pointermove', _onPointerMove, { passive: false });
}
function unbindGestureMove() {
  if (!gestureEl) return;
  for (const [t, fn] of touchEvents) gestureEl.removeEventListener(t, fn);
  document.removeEventListener('pointermove', _onPointerMove);
  gestureEl = null;
}
function gestureStart(e, isTouch = false) {
  if (isTouch) lastTouchTs = Date.now();
  else if (Date.now() - lastTouchTs < 500) return;
  if (!narrow() || e.isPrimary === false || (e.pointerType === 'mouse' && e.buttons === 0)) return;
  if (gesture?.dragged) cancelPane(gesture); // un segundo dedo, o un gesto que se quedó sin final
  gesture = null;
  if (e.touches && e.touches.length > 1) { unbindGestureMove(); return; }
  dropPanes();
  const pt = gPoint(e), target = e.target instanceof Element ? e.target : document.body;
  if ($('modal')?.open) {
    if (!target.closest('input,select,textarea,.tv-frame') && (target.closest('.dlg-h') || ($('modal-body')?.scrollTop || 0) <= 2)) {
      gesture = { mode: 'sheet', x: pt.x, y: pt.y, id: pt.id, t0: Date.now(), locked: '' };
      bindGestureMove(e.target);
    }
    return;
  }
  if ($('mobile-drawer')?.classList.contains('open')) {
    gesture = { mode: 'drawer', x: pt.x, y: pt.y, id: pt.id, t0: Date.now(), locked: '', drawerW: $('mobile-drawer')?.offsetWidth || 320 };
    bindGestureMove(e.target);
    return;
  }
  if (target.closest('input,select,textarea,[type=range],.tabs,.ichart,.m-carousel,.scroll,.months,.wl-strip,.catgrid,.quick-cats,.ai-suggestions,.tv-frame,.tbl,[data-no-swipe]') || hasScrollableParent(target)) return;
  if (pt.x <= 48) {
    gesture = { mode: 'edge', x: pt.x, y: pt.y, id: pt.id, t0: Date.now(), locked: '', drawerW: $('mobile-drawer')?.offsetWidth || 320 };
    bindGestureMove(e.target);
    return;
  }
  const onTopbar = !!target.closest('.topbar');
  gesture = { mode: onTopbar ? 'edge' : 'page', x: pt.x, y: pt.y, id: pt.id, t0: Date.now(), locked: '', onTopbar, row: onTopbar ? null : target.closest('.item[data-tx]'), drawerW: $('mobile-drawer')?.offsetWidth || 320 };
  bindGestureMove(e.target);
}
function gestureMove(e, isTouch = false) {
  if (isTouch) lastTouchTs = Date.now();
  else if (Date.now() - lastTouchTs < 500) return;
  if (!gesture) { unbindGestureMove(); return; }
  const pt = gPoint(e);
  if (gesture.id != null && pt.id != null && pt.id !== gesture.id) return;
  const dx = pt.x - gesture.x, dy = pt.y - gesture.y;
  // Velocidad del dedo en el último tramo (px/ms): decide si el gesto sigue o vuelve
  const now = performance.now(), dtm = Math.max(4, now - (gesture.lt || now - 16));
  gesture.v = .7 * (dx - (gesture.dx || 0)) / dtm + .3 * (gesture.v || 0); gesture.vy = .7 * (dy - (gesture.dy || 0)) / dtm + .3 * (gesture.vy || 0); gesture.lt = now;
  gesture.dx = dx; gesture.dy = dy;

  if (!gesture.locked) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (gesture.mode === 'sheet') {
      gesture.locked = Math.abs(dy) >= Math.abs(dx) ? 'v' : 'x';
    } else {
      gesture.locked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'h' : 'v';
    }
    if (gesture.locked === 'v' && gesture.mode !== 'sheet') { gesture = null; unbindGestureMove(); return; }
    if (gesture.locked === 'x' && gesture.mode === 'sheet') { gesture = null; unbindGestureMove(); return; }
  }
  if (gesture.locked === 'v' && gesture.mode !== 'sheet') return;

  if (gesture.mode === 'page' && dx > 12 && !gesture.dragged && CORE_VIEWS.indexOf(view) <= 0) gesture.mode = 'edge';

  if (gesture.mode === 'edge') {
    if (dx <= 0) return;
    if (e.cancelable) e.preventDefault();
    gesture.swiped = true;
    const d = $('mobile-drawer'), w = gesture.drawerW || 320, x = Math.min(w, dx);
    d.classList.add('gesture'); $('drawer-scrim').classList.add('gesture', 'open');
    d.style.transform = 'translateX(' + (-w + x) + 'px)';
    $('drawer-scrim').style.opacity = String(x / w * 0.9);
    showSwipePill('left', 'Menú');
  } else if (gesture.mode === 'drawer') {
    if (dx >= 0) return;
    if (e.cancelable) e.preventDefault();
    gesture.swiped = true;
    const d = $('mobile-drawer'), w = gesture.drawerW || 320, x = Math.max(-w, dx);
    d.classList.add('gesture'); $('drawer-scrim').classList.add('gesture');
    d.style.transform = 'translateX(' + x + 'px)';
    $('drawer-scrim').style.opacity = String(Math.max(0, 1 + x / w));
  } else if (gesture.mode === 'sheet') {
    if (dy <= 0) return;
    if (e.cancelable) e.preventDefault();
    gesture.swiped = true;
    $('modal').classList.add('dragging');
    $('modal').style.transform = 'translateY(' + dy + 'px)';
  } else if (gesture.mode === 'page') {
    if (e.cancelable) e.preventDefault();
    gesture.swiped = true;
    if (gesture.row && !gesture.dragged && dx < 0) {
      gesture.row.style.transform = 'translateX(' + Math.max(-84, dx * 0.5) + 'px)';
      showSwipePill('right', 'Categoría'); return;
    }
    if (gesture.row) { gesture.row.style.transform = ''; gesture.row = null; hideSwipePill(); }
    gesture.dragged = true;
    dragPage(gesture, dx);
  }
}
function gestureEnd(e, isTouch = false) {
  if (isTouch) lastTouchTs = Date.now();
  else if (Date.now() - lastTouchTs < 500) return;
  unbindGestureMove();
  if (!gesture) return;
  const pt = gPoint(e);
  if (gesture.id != null && pt.id != null && pt.id !== gesture.id) return;
  const g = gesture; gesture = null;
  hideSwipePill();
  const dt = Math.max(16, Date.now() - (g.t0 || Date.now()));
  const dx = g.dx || 0, dy = g.dy || 0, vx = dx / dt;
  const rowCat = g.row && dx < 0 && !g.dragged && g.locked === 'h' && (dx < -54 || (dx < -26 && vx < -0.32));
  if (g.row) g.row.style.transform = '';
  if (performance.now() - (g.lt || 0) > 90) g.v = g.vy = 0; // el dedo se paró antes de soltar
  if (g.swiped) lastSwipe = Date.now();

  if (g.mode === 'edge') {
    if (dx > 52 || (dx > 24 && vx > 0.3)) openDrawer(); else closeDrawer();
  } else if (g.mode === 'drawer') {
    if (dx < -52 || (dx < -24 && vx < -0.3)) closeDrawer(); else openDrawer();
  } else if (g.mode === 'sheet') {
    const m = $('modal'); m.classList.remove('dragging'); m.style.transform = '';
    if (dy > 90 && g.vy > -0.2 || (dy > 24 && g.vy > 0.5)) m.close();
  } else if (rowCat) quickCat(g.row.dataset.tx);
  else if (g.dragged) {
    const ahead = g.v * Math.sign(g.off); // > 0: sigue hacia la vecina
    if (e.type !== 'touchcancel' && e.type !== 'pointercancel' && g.pane && (ahead > 0.3 || (Math.abs(g.off) > g.w * .28 && ahead > -0.15))) go(g.pane.v, null, g);
    else cancelPane(g);
  }
}

// ===== Acciones centralizadas =====
function confirmTwice(el) { if (el.dataset.sure) return true; el.dataset.sure = '1'; el.textContent = 'Toca otra vez para confirmar'; setTimeout(() => { delete el.dataset.sure; }, 4000); return false; }

async function act(a, el) {
  const id = el.dataset.id;
  switch (a) {
    case 'drawer': openDrawer(); break;
    case 'drawer-close': closeDrawer(); break;
    case 'cmd-open': openCommandPalette(); break;
    case 'connect-hub': openConnectHub(el.dataset.tab); break;
    case 'bank-connect': await openBankConnectModal(); break;
    case 'install': await installApp(); break;
    case 'repair-pwa': await repairPWA(); break;
    case 'backup-restore': restoreAutomaticBackup(); break;
    case 'cloud-backups': await openCloudBackups(); break;
    case 'cloud-backup-restore': await restoreCloudBackup(id); break;
    case 'vault-save-gemini': await saveVaultCredentials('gemini'); break;
    case 'ai-run': try { el.disabled = true; el.textContent = 'Analizando…'; await runAI(id); } catch (e) { toast('No se pudo analizar: ' + e.message); } finally { el.disabled = false; } break;
    case 'ai-new-chat': change(() => { const th = { id: 'ch_' + uid(), title: 'Nuevo chat', msgs: [] }; state.aiChats.unshift(th); activeChatId = th.id; }); break;
    case 'ai-cat': try { await aiCategorizeUnknowns(); } catch (e) { toast('IA categorías: ' + e.message); } break;
    case 'reapply-rules': {
      let fixed = 0;
      const hasAny = state.tx.some(t => t.cat === 'otros' && categorize(t) !== 'otros');
      if (!hasAny) { toast('Todas las reglas locales ya están aplicadas.'); break; }
      change(() => { fixed = reapplyRules(); });
      toast(fixed + (fixed === 1 ? ' movimiento reclasificado' : ' movimientos reclasificados'));
      break;
    }
    case 'ai-model-reset': {
      change(() => { state.settings.aiModel = ''; }, 'Modelo automático activado');
      break;
    }
    case 'ai-import': openAIImportModal({}); break;
    case 'ai-settings': change(() => { state.settings.aiProvider = val('set-ai-provider'); state.settings.aiModel = val('set-ai-model').trim(); state.settings.aiShareDetails = !!$('set-ai-details')?.checked; }, 'Copiloto configurado'); break;
    case 'asset-intel': try { await loadAssetIntel(id); } catch (e) { toast(e.message); } break;
    case 'market-radar': try { await loadRadar(false); } catch (e) { toast(e.message); } break;
    case 'quick-watch': {
      const sym = String(id || '').toUpperCase();
      if (!sym) break;
      const cls = el.dataset.watchCls || 'crypto';
      const wName = el.dataset.watchName || sym;
      const wYahoo = el.dataset.watchYahoo || (sym.includes('.') || /^\^|=/.test(sym) ? sym : '');
      change(() => {
        const prev = state.assets[sym] || {};
        state.assets[sym] = { ...prev, cls: prev.cls || cls, name: prev.name || wName, yahoo: prev.yahoo || wYahoo };
        state.watchlist[sym] = { sym, added: Date.now() };
      }, sym + ' añadido a seguimiento');
      refreshPrices(true);
      break;
    }
    case 'load-ohlcv': await loadOHLCV(id || selectedSymbol, chartInterval, true); break;
    case 'add-watch': openAddWatchModal(); break;
    case 'flow-detail': beginCalcBatch(); try { openFlowDetailModal(id || monthKey(today())); } finally { endCalcBatch(); } break;
    case 'import': $('file-in').click(); break;
    case 'refresh': await syncBalances(true); break;
    case 'sync-banks': await syncConnectedBanks(true); break;
    case 'eb-quick-santander': await quickAuthorizeSantander(); break;
    case 'purge-bank-excel': await purgeBankExcelByAccId(id); break;
    case 'dedupe-tx': {
      let removed = 0;
      change(() => { removed = dedupeBankTransactions(state, { markDeleted: true }); }, removed ? removed + ' duplicados eliminados' : 'No había duplicados');
      break;
    }
    case 'sync-hist': await syncExchangeHistory(id); break;
    case 'prices': await refreshPrices(true); toast('Precios actualizados'); break;
    case 'own-name-yes': {
      const name = String(el.dataset.name || '').trim(); if (!name) break;
      let fixed = 0;
      change(() => {
        const cur = String(state.settings.ownNames || '').split(/[;,\n]/).map(x => x.trim()).filter(Boolean);
        if (!cur.some(x => normName(x) === normName(name))) cur.push(name);
        state.settings.ownNames = cur.join(', ');
        invalidateCalcCache();
        fixed = reapplyRules();
      });
      toast(fixed + (fixed === 1 ? ' transferencia pasa' : ' transferencias pasan') + ' a «Entre tus cuentas»: ya no cuentan como gasto.', true);
      break;
    }
    case 'own-name-no': {
      const key = normName(el.dataset.name || ''); if (!key) break;
      change(() => { const cur = String(state.settings.notOwnNames || '').split('|').filter(Boolean); if (!cur.includes(key)) cur.push(key); state.settings.notOwnNames = cur.join('|'); });
      break;
    }
    case 'own-names-save': {
      let fixed = 0;
      change(() => { state.settings.ownNames = val('set-own-names').trim(); invalidateCalcCache(); fixed = reapplyRules(); }, 'Titulares guardados');
      if (fixed) toast(fixed + ' movimientos reclasificados como traspaso interno', true);
      break;
    }
    case 'clear-filt': filt = { q: '', m: filt.m, cat: '', acc: '', type: '', day: '' }; movLimit = narrow() ? 60 : 120; render(); break;
    case 'mov-more': {
      movLimit += 80;
      const box = $('mov-list');
      if (box) box.innerHTML = renderMovsListHTML(filtered(), !narrow());
      break;
    }
    case 'quick': quickAdd(); break;
    case 'q-save': {
      const amt = Math.abs(numv('q-amt') || 0);
      if (!amt) return toast('Escribe el importe.');
      if (qType === 'xfer') {
        const from = val('q-acc'), to = val('q-acc-to'), dt = val('q-date') || today();
        if (!from || !to || from === to) return toast('Elige dos cuentas distintas.');
        const desc = val('q-desc').trim() || ('Traspaso · ' + accName(from) + ' → ' + accName(to));
        change(() => {
          state.tx.push(
            { id: 't_' + uid(), acc: from, date: dt, desc, amount: round(-amt), bal: null, cat: 'interno', note: '', src: 'manual' },
            { id: 't_' + uid(), acc: to, date: dt, desc, amount: round(amt), bal: null, cat: 'interno', note: '', src: 'manual' }
          );
        }, 'Traspaso guardado');
        $('modal').close(); break;
      }
      const desc = val('q-desc').trim() || catById(val('q-cat')).name;
      change(() => {
        let acc = val('q-acc');
        if (acc === '__cash') { const newA = { id: 'a_' + uid(), name: 'Efectivo', kind: 'cash', inst: '', currency: 'EUR', manualBal: 0 }; state.accounts.push(newA); acc = newA.id; }
        state.tx.push({ id: 't_' + uid(), acc, date: val('q-date') || today(), desc, amount: round(qType === 'out' ? -amt : amt), bal: null, cat: val('q-cat'), note: '', src: 'manual' });
      }, (qType === 'out' ? 'Gasto' : 'Ingreso') + ' añadido');
      $('modal').close(); break;
    }
    case 'goal-new': editGoal(''); break;
    case 'goal-save': {
      const name = val('g-name').trim(), target = numv('g-target'); if (!name || !target) return toast('Pon un nombre y una cantidad.');
      change(() => { let g = state.goals.find(x => x.id === id); if (!g) { g = { id: 'g_' + uid() }; state.goals.push(g); } Object.assign(g, { name, target, date: val('g-date'), acc: val('g-acc'), saved: numv('g-saved') || 0 }); }, 'Bolsillo guardado');
      $('modal').close(); break;
    }
    case 'goal-del': change(() => { state.goals = state.goals.filter(x => x.id !== id); }, 'Bolsillo eliminado'); $('modal').close(); break;
    case 'add-price-alert': editPriceAlertModal(id || selectedSymbol); break;
    case 'pa-save': {
      const sym = normAsset(val('pa-sym')), target = numv('pa-target'); if (!sym || !target) return toast('Indica activo y precio.');
      change(() => { ensureAsset(sym); state.priceAlerts.unshift({ id: 'pa_' + uid(), sym, dir: val('pa-dir'), target, active: true }); }, 'Alerta de precio creada');
      $('modal').close(); break;
    }
    case 'pa-toggle': change(() => { const pa = (state.priceAlerts || []).find(x => x.id === id); if (pa) pa.active = !pa.active; }, 'Alerta actualizada'); break;
    case 'pa-del': change(() => { state.priceAlerts = state.priceAlerts.filter(x => x.id !== id); }, 'Alerta eliminada'); break;
    case 'rm-watch': change(() => { delete state.watchlist[id]; if (selectedSymbol === id) selectedSymbol = watchlistSymbols(buildPortfolioContext().list)[0] || 'BTC'; }, id + ' quitado de seguimiento'); break;
    case 'export-tx-csv': {
      const rows = filtered();
      if (!rows.length) return toast('No hay movimientos para exportar.');
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = '\uFEFFFecha;Cuenta;Comercio;Concepto;Categoría;Importe;Saldo;Nota\n'
        + rows.map(t => [t.date, accName(t.acc), merchantOf(t.desc), t.desc, catById(t.cat).name, t.amount, t.bal ?? '', t.note || ''].map(q).join(';')).join('\n');
      download('Movimientos_' + (filt.m || 'todos') + '.csv', csv, 'text/csv;charset=utf-8');
      toast(rows.length + ' movimientos exportados a CSV'); break;
    }
    case 'theme': {
      const th = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      state.settings.theme = th;
      document.documentElement.dataset.theme = th;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', th === 'light' ? '#f2f3f6' : '#0b0c0f');
      updateChromeIcons();
      if (view === 'ajustes') $$('[data-set="theme"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === th)));
      touchSetting('theme');
      break;
    }
    case 'hide': {
      state.settings.hide = !state.settings.hide;
      document.body.classList.toggle('hide-amounts', !!state.settings.hide);
      updateChromeIcons();
      if (view === 'ajustes') $$('[data-set="hide"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === String(state.settings.hide))));
      touchSetting('hide');
      break;
    }
    case 'menu': go('ajustes'); break;
    case 'forecast': {
      const f = forecast();
      modal('Previsión a fin de mes', '<div class="kv"><dt>Saldo de hoy (banco y efectivo)</dt><dd>' + money(f.bal) + '</dd>' + (f.salary ? '<dt>Nómina pendiente</dt><dd class="up">' + money(f.salary, { sign: true }) + '</dd>' : '') + '<dt>Cargos fijos pendientes</dt><dd>' + money(-f.fixed) + '</dd><dt>Gasto variable previsto (' + Math.round(f.left) + ' días)</dt><dd>' + money(-f.variable) + '</dd><dt><b>Saldo estimado</b></dt><dd><b>' + money(f.end) + '</b></dd></div>');
      break;
    }
    case 'tx-save': {
      const cat = val('tx-cat'), note = val('tx-note').trim(), newAmt = numv('tx-amt'), newDate = val('tx-date'), newDesc = val('tx-desc').trim();
      const t = state.tx.find(x => x.id === id), mer = merchantOf(t.desc), all = $('tx-all')?.checked;
      change(() => {
        setTxCategory(t, cat, all); t.note = note;
        if (isFinite(newAmt) && newAmt !== 0) t.amount = round(newAmt);
        if (newDate) t.date = newDate;
        if (newDesc) t.desc = newDesc;
      }, all ? 'Categoría aplicada a «' + mer + '» (y futuros)' : 'Guardado');
      $('modal').close(); break;
    }
    case 'tx-del': change(() => { state.tx = state.tx.filter(x => x.id !== id); }, 'Movimiento eliminado'); $('modal').close(); break;
    case 'add-op': editOp(''); break;
    case 'op-save': {
      const acc = val('op-acc'), date = val('op-date') + ' 12:00:00', asset = normAsset(val('op-asset')), qty = numv('op-qty');
      if (!acc || !asset || !qty) return toast('Completa cuenta, activo y cantidad.');
      if (id) { change(() => { const l = state.ledger.find(x => x.id === id); Object.assign(l, { acc, t: l.t.slice(0, 10) === val('op-date') ? l.t : date, asset, change: qty, kind: val('op-kind') }); }, 'Operación guardada'); }
      else {
        const k = val('op-kind'), eur = numv('op-eur'), fee = numv('op-fee') || 0, ref = 'man|' + uid();
        change(() => {
          ensureAsset(asset);
          const pushL = o => state.ledger.push({ id: 'l_' + uid(), acc, t: date, ref, src: 'manual', note: 'Manual', ...o });
          if (k === 'buy') { pushL({ asset, change: Math.abs(qty), kind: 'trade' }); pushL({ asset: 'EUR', change: -Math.abs(eur || 0) - fee, kind: 'trade' }); }
          else if (k === 'sell') { pushL({ asset, change: -Math.abs(qty), kind: 'trade' }); pushL({ asset: 'EUR', change: Math.abs(eur || 0) - fee, kind: 'trade' }); }
          else if (k === 'deposit') { const l = { id: 'l_' + uid(), acc, t: date, ref, asset, change: Math.abs(qty), kind: 'deposit', src: 'manual', note: 'Manual' }; state.ledger.push(l); if (eur != null) state.costs[l.id] = Math.abs(eur) + fee; }
          else if (k === 'reward') pushL({ asset, change: Math.abs(qty), kind: 'reward' });
          else pushL({ asset, change: -Math.abs(qty), kind: 'withdraw' });
        }, 'Operación añadida');
        refreshPrices();
      }
      $('modal').close(); break;
    }
    case 'op-del': {
      const l = state.ledger.find(x => x.id === id);
      const paired = l && /^man\|/.test(l.ref || '') && state.ledger.filter(x => x.ref === l.ref).length > 1;
      change(() => {
        state.ledger = paired ? state.ledger.filter(x => x.ref !== l.ref) : state.ledger.filter(x => x.id !== id);
      }, paired ? 'Operación y contrapartida eliminadas' : 'Operación eliminada');
      $('modal').close(); break;
    }
    case 'asset-save': change(() => { const x = state.assets[id] = state.assets[id] || {}; x.cls = val('as-cls'); x.yahoo = val('as-yahoo').trim(); x.tv = val('as-tv').trim(); x.name = val('as-name').trim(); }, 'Activo guardado'); $('modal').close(); refreshPrices(); break;
    case 'add-deriv': editDeriv(''); break;
    case 'dv-save': {
      const g = k => val('dv-' + k), n = k => numv('dv-' + k);
      const d = { id: id || 'd_' + uid(), instr: g('instr').trim(), type: g('type'), side: g('side'), size: n('size'), entry: n('entry'), lev: n('lev'), margin: n('margin'), liq: n('liq'), quote: g('quote'), markSym: normAsset(g('markSym')), mark: n('mark'), closeDate: g('closeDate'), exit: n('exit'), fees: n('fees') };
      if (!d.instr || !d.size || !d.entry) return toast('Pon instrumento, tamaño y precio de entrada.');
      change(() => { const i = state.derivs.findIndex(x => x.id === d.id); if (i >= 0) state.derivs[i] = d; else state.derivs.push(d); }, 'Posición de derivado guardada');
      $('modal').close(); if (d.markSym) refreshPrices(); break;
    }
    case 'dv-close': closeDerivModal(id); break;
    case 'dv-close-save': {
      const exPrice = numv('dvc-exit'); if (!exPrice) return toast('Indica el precio de salida.');
      change(() => { const d = state.derivs.find(x => x.id === id); if (d) Object.assign(d, { closeDate: val('dvc-date') || today(), exit: exPrice, fees: numv('dvc-fees') || 0 }); }, 'Posición cerrada y registrada en fiscalidad');
      $('modal').close(); break;
    }
    case 'dv-del': change(() => { state.derivs = state.derivs.filter(x => x.id !== id); state.deleted[id] = Date.now(); }, 'Posición eliminada'); $('modal').close(); break;
    case 'add-acc': editAcc(''); break;
    case 'edit-acc': editAcc(id); break;
    case 'acc-back': activeAccId = ''; render(); break;
    case 'add-wallet': editWalletModal(); break;
    case 'wallet-save': {
      const addr = val('wl-addr').trim(), chain = val('wl-chain'); if (!addr) return toast('Pega la dirección pública.');
      change(() => { state.accounts.push({ id: 'a_' + uid(), name: val('wl-name').trim() || ('Wallet ' + chain.toUpperCase()), kind: 'wallet', inst: chain.toUpperCase(), currency: 'EUR', chain, address: addr }); }, 'Wallet añadida');
      $('modal').close(); await syncOnChainWallets(true); break;
    }
    case 'acc-save': {
      const name = val('ac-name').trim(); if (!name) return toast('Ponle un nombre.');
      change(() => { let a = accById(id); if (!a) { a = { id: 'a_' + uid(), currency: 'EUR' }; state.accounts.push(a); } Object.assign(a, { name, kind: val('ac-kind'), inst: val('ac-inst').trim(), manualBal: numv('ac-bal'), reportsSpain: $('ac-rs').checked }); if ($('ac-api')) a.useApi = $('ac-api').checked; }, 'Cuenta guardada');
      $('modal').close(); break;
    }
    case 'acc-del': if (!confirmTwice(el)) return; change(() => { state.accounts = state.accounts.filter(a => a.id !== id); state.tx = state.tx.filter(t => t.acc !== id); state.ledger = state.ledger.filter(l => l.acc !== id); delete state.apiBal[id]; state.deleted[id] = Date.now(); if (activeAccId === id) activeAccId = ''; }, 'Cuenta eliminada'); $('modal').close(); break;
    case 'rule-del': change(() => state.rules.splice(+id, 1), 'Regla quitada'); break;
    case 'export': download('Finanzas_copia_' + today() + '.json', JSON.stringify(syncPayload(), null, 1)); break;
    case 'wipe': if (!confirmTwice(el)) return; localStorage.removeItem(BOOT); { const keep = clone(state.settings); change(() => { state = defaults(); state.settings = keep; }, 'Datos borrados'); } break;
    case 'gen-token': $('set-token').value = randKey(24); $('set-token').dataset.fresh = '1'; toast('TOKEN nuevo generado y enmascarado. Cópialo y cámbialo también en Cloudflare.'); break;
    case 'copy-token': { const t = val('set-token'); if (!t) return toast('Primero genera o pega un TOKEN nuevo.'); await copyText(t, 'TOKEN nuevo copiado. Pégalo como secreto TOKEN en Cloudflare.'); break; }
    case 'copy-worker': try { const r = await fetch('worker.js', { cache: 'no-store' }); if (!r.ok) throw 0; await copyText(await r.text(), 'Código del Worker copiado.'); } catch (e) { toast('No encuentro worker.js junto a la app.'); } break;
    case 'worker-test': {
      if (!readWorkerInputs(true)) break;
      if (typeof resetWorkerRoute === 'function') resetWorkerRoute();
      save(false);
      $('worker-res').innerHTML = '<p class="muted">Probando conexión…</p>';
      try { state.workerInfo = await api('/ping'); } catch (e) { state.workerInfo = { error: e.message }; }
      $('worker-res').innerHTML = workerInfoHTML(state.workerInfo);
      if (!state.workerInfo.error) { syncBalances(); if (state.settings.sync) syncNow(); }
      break;
    }
    case 'sync-on': state.settings.sync = randKey(32); state.settings.lastSync = 0; state.settings.lastRemote = 0; state.settings.lastPush = 0; state.settings.pushed = -1; save(false); await syncNow(true); render(); break;
    case 'sync-off': state.settings.sync = ''; save(false); render(); break;
    case 'sync-now': {
      if (!readWorkerInputs(false)) break;
      save(false);
      if (!syncOn()) { go('ajustes'); toast('Activa la sincronización en Ajustes.'); break; }
      await syncNow(true); if (workerEndpoints().length) syncBalances(); break;
    }
    case 'pair': pairDevice(id); break;
    case 'push': try { el.disabled = true; await setPush(id === 'on'); } catch (e) { toast('Avisos: ' + e.message); } finally { el.disabled = false; } break;
    case 'push-test': try { await api('/push/test', { method: 'POST', body: JSON.stringify({ device: state.settings.deviceId }) }); toast('Aviso de prueba enviado'); } catch (e) { toast('Avisos: ' + e.message); } break;
    case 'tax-prices': { taxBusy = true; render(); try { const n = await taxPrefetch((i, t) => { const b = document.querySelector('[data-act="tax-prices"]'); if (b) b.textContent = 'Precios ' + i + ' de ' + t + '…'; }); toast(n ? 'Precios históricos descargados: ' + n : 'Ya estaban todos los precios'); } catch (e) { toast(e.message); } taxBusy = false; render(); break; }
    case 'tax-csv': taxCSV(String(state.settings.taxYear || val('tax-year'))); break;
    case 'tax-ai': copyText(taxAIText(val('tax-year')), 'Copiado: pégalo en el Copiloto IA o en tu gestor.'); break;
    case 'tax-721': { const y = val('tax-year'); el.textContent = 'Calculando…'; const r = await modelo721(y); m721 = { ...r, year: y }; render(); break; }
    case 'strat-refresh': {
      toast('Actualizando velas y datos OKX/Kraken…');
      await Promise.allSettled([loadStrategyMarketData(true), workerEndpoints().length ? syncBalances(false) : refreshPrices(true)]);
      render();
      break;
    }
    case 'strat-config-reset': {
      saveStrategy(st => { st.cfg = strategyDefaults().cfg; }, 'Plan restaurado');
      break;
    }
    case 'ai-retry': {
      const th = getActiveChat(), idx = +id;
      const msg = th.msgs[idx];
      if (msg && msg.retryText && !aiChatBusy) {
        th.msgs.splice(idx, 1);
        await sendChatMessage(msg.retryText, { retry: true });
      }
      break;
    }
  }
}

document.addEventListener('click', async e => {
  if (Date.now() - lastSwipe < 350) { e.preventDefault(); return; }
  const ask = e.target.closest('[data-chat-ask]');
  if (ask) { sendChatMessage(ask.dataset.chatAsk); return; }
  const t = e.target.closest('[data-go],[data-act],[data-tx],[data-range],[data-dismiss],[data-asset],[data-acc],[data-deriv],[data-op],[data-set],[data-invview],[data-invtab],[data-radartab],[data-planchart],[data-plan-asset],[data-plan-sync-live],[data-plan-set],[data-plan-shield],[data-plan-preset],[data-plan-import-orders],[data-plan-add-rung],[data-plan-rm-rung],[data-plan-selector],[data-plan-autorepay-scope],[data-flow-month],[data-select-sym],[data-deriv-chart],[data-chartmode],[data-interval],[data-movview],[data-fcat],[data-day],[data-qtype],[data-pick],[data-quick-cat],[data-goal],[data-month],[data-ftype],[data-qcat],[data-scenario],[data-chat-id]');
  if (!t) return;
  const d = t.dataset;
  if (d.act) { e.preventDefault(); await act(d.act, t); return; }
  if (d.go) { if ($('modal').open) $('modal').close(); if (d.invDeriv) { invView = 'derivs'; invTab = 'derivs'; } if (d.invPlan) { invView = 'plan'; invTab = 'plan'; loadStrategyMarketData(false); } go(d.go, d.gof ? JSON.parse(d.gof) : null); return; }
  if (d.tx) { editTx(d.tx); return; }
  if (d.fcat != null) { filt.cat = d.fcat; render(); return; }
  if (d.day) { filt.day = filt.day === d.day ? '' : d.day; filt.m = d.day.slice(0, 7); render(); return; }
  if (d.qtype) { qType = d.qtype; const keep = { a: val('q-amt'), d: val('q-desc'), dt: val('q-date'), acc: val('q-acc') }; quickAdd(); if ($('q-amt')) $('q-amt').value = keep.a; if ($('q-desc')) $('q-desc').value = keep.d; if ($('q-date')) $('q-date').value = keep.dt; if ($('q-acc') && keep.acc && keep.acc !== '__cash') $('q-acc').value = keep.acc; return; }
  if (d.qcat) { $('q-cat').value = d.qcat; $$('[data-qcat]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return; }
  if (d.pick) { const box = t.parentElement; box.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); const h = box.nextElementSibling; if (h && h.type === 'hidden') h.value = d.pick; return; }
  if (d.quickCat) {
    const tx = state.tx.find(x => x.id === quickCatId), all = !!$('tx-all')?.checked;
    if (tx) change(() => setTxCategory(tx, d.quickCat, all), 'Categoría cambiada a «' + catById(d.quickCat).name + '»');
    $('modal').close(); return;
  }
  if (d.goal) { editGoal(d.goal); return; }
  if (d.month != null) { if (view !== 'movimientos') go('movimientos', { m: d.month, all: !d.month, type: 'out', cat: '' }); else { filt.m = d.month; filt.all = !d.month; filt.day = ''; render(); } return; }
  if (d.ftype != null) {
    filt.type = d.ftype;
    // Evita combinaciones imposibles (p. ej. «Internos» + «Otros gastos»): la categoría debe pertenecer al tipo elegido
    if (filt.cat) { const k = catById(filt.cat).kind; if ((filt.type === 'int' && k !== 'internal') || (filt.type === 'out' && k !== 'expense') || (filt.type === 'in' && k !== 'income')) filt.cat = ''; }
    render(); return;
  }
  if (d.range) { range = d.range; render(); return; }
  if (d.invview) { invView = d.invview; render(); if (invView === 'plan') loadStrategyMarketData(false); if (invView === 'resumen') ensureRadarFresh(); return; }
  if (d.invtab) { invTab = d.invtab; render(); if (invTab === 'plan') loadStrategyMarketData(false); if (invTab === 'radar') ensureRadarFresh(); return; }
  if (d.radartab) { radarTab = d.radartab; render(); ensureRadarFresh(); return; }
  if (d.flowMonth != null) { flowMonth = d.flowMonth; render(); return; }
  if (d.planchart) { planChartTab = d.planchart; updatePlanLiveUI(); return; }
  if (d.planAsset) { const st = getStrategy(); st.cfg.activeAsset = d.planAsset; st.cfg.useLivePosition = true; render(); schedulePlanSave(); return; }
  if (d.planSyncLive) { const st = getStrategy(); st.cfg.useLivePosition = true; render(); schedulePlanSave(); return; }
  if (d.planShield != null) { const st = getStrategy(); st.cfg.applyMonthlyShield = d.planShield === '1'; render(); schedulePlanSave(); return; }
  if (d.planSelector) { const st = getStrategy(); st.cfg.okxSelectorLev = +d.planSelector; render(); schedulePlanSave(); return; }
  if (d.planAutorepayScope) { planAutoRepayScope = d.planAutorepayScope; updatePlanLiveUI(); return; }
  if (d.planPreset) {
    const st = getStrategy();
    if (d.planPreset === 'dca4') st.cfg.ladder = defaultPlanLadder();
    else if (d.planPreset === 'two2') st.cfg.ladder = twoStepLadder();
    else if (d.planPreset === 'clear') st.cfg.ladder = [];
    render(); schedulePlanSave(); return;
  }
  if (d.planImportOrders) {
    const s = computeStrategyState(), sim = computePlanSimulation(s);
    const ords = (state.apiOrders || []).filter(o => baseSym(o.symbol) === sim.sym && o.side === 'buy');
    if (ords.length) {
      const st = getStrategy();
      st.cfg.ladder = ords.map((o, i) => ({ id: 'okx_' + (o.id || i), priceUsd: Math.round(o.price), amountUsd: Math.round(o.amountUsd || o.sizeBase * o.price), enabled: true, note: 'OKX abierta' }));
      render(); schedulePlanSave(); toast(ords.length + ' órdenes importadas a la escalera');
    }
    return;
  }
  if (d.planAddRung) {
    const st = getStrategy();
    const lastPx = st.cfg.ladder.length ? Math.min(...st.cfg.ladder.map(r => +r.priceUsd || 40000)) : 42000;
    st.cfg.ladder.push({ id: 'r_' + uid(), priceUsd: Math.max(1000, Math.round(lastPx * 0.94 / 100) * 100), amountUsd: 500, enabled: true, note: '' });
    render(); schedulePlanSave(); return;
  }
  if (d.planRmRung) {
    const st = getStrategy();
    st.cfg.ladder = st.cfg.ladder.filter(r => r.id !== d.planRmRung);
    render(); schedulePlanSave(); return;
  }
  if (d.planSet) {
    const k = d.planSet, v = +t.dataset.val;
    const st = getStrategy();
    st.cfg[k] = v;
    const inp = document.querySelector('[data-plan-ctrl="' + k + '"]');
    if (inp) inp.value = String(v);
    updatePlanLiveUI(k);
    schedulePlanSave();
    return;
  }
  if (d.derivChart) {
    // Abre el gráfico de velas de la posición (pestaña con gráfico) y sube hasta él
    selectedSymbol = d.derivChart; chartMode = 'candles';
    if (narrow()) invView = 'resumen'; else invTab = 'spot';
    if (view !== 'inversiones') go('inversiones'); else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    loadOHLCV(selectedSymbol, chartInterval);
    return;
  }
  if (d.selectSym) { selectedSymbol = d.selectSym; if (view !== 'inversiones') go('inversiones'); else { render(); if (invTab === 'radar' && !narrow() && !state.market[selectedSymbol]) loadAssetIntel(selectedSymbol); else if (chartMode === 'candles') loadOHLCV(selectedSymbol, chartInterval); } return; }
  if (d.chartmode) { chartMode = d.chartmode; render(); if (chartMode === 'candles') loadOHLCV(selectedSymbol, chartInterval); return; }
  if (d.interval) { chartInterval = d.interval; render(); loadOHLCV(selectedSymbol, chartInterval); return; }
  if (d.movview) { movView = d.movview; render(); return; }
  if (d.scenario) { marketShock = +d.scenario; render(); return; }
  if (d.dismiss) { for (const k of d.dismiss.split('||')) state.dismissed[k] = Date.now(); save(false); render(); return; }
  if (d.asset) { assetDetail(d.asset); return; }
  if (d.acc) { activeAccId = d.acc; go('cuentas'); return; }
  if (d.deriv) { editDeriv(d.deriv); return; }
  if (d.op) { editOp(d.op); return; }
  if (d.chatId) { activeChatId = d.chatId; render(); return; }
  if (d.set) { let v = d.val; if (v === 'true' || v === 'false') v = v === 'true'; change(() => { state.settings[d.set] = v; }); if (d.set === 'show') refreshPrices(); }
});

document.addEventListener('submit', e => {
  const form = e.target.closest('[data-chat-form]');
  if (!form) return;
  e.preventDefault();
  const inp = form.querySelector('input');
  if (inp && inp.value.trim()) { const txt = inp.value; inp.value = ''; sendChatMessage(txt); }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && t.dataset.planCtrl) {
    const k = t.dataset.planCtrl, v = +t.value;
    const st = getStrategy();
    st.cfg[k] = v;
    updatePlanLiveUI(k);
    schedulePlanSave();
    return;
  }
  if (t.dataset && t.dataset.ladderId && t.dataset.ladderField) {
    const st = getStrategy();
    const r = st.cfg.ladder.find(x => x.id === t.dataset.ladderId);
    if (r) {
      r[t.dataset.ladderField] = Math.max(0, +t.value || 0);
      updatePlanLiveUI('ladder');
      schedulePlanSave();
    }
    return;
  }
  if (t.dataset && t.dataset.derivShock) {
    marketShock = +t.value;
    const lbl = $('pv-derivShock');
    if (lbl) { lbl.textContent = (marketShock > 0 ? '+' : '') + marketShock + ' %'; lbl.className = cls(marketShock); }
    document.querySelectorAll('[data-scenario]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.scenario === marketShock)));
    const out = $('deriv-scen-out');
    if (out) out.outerHTML = renderDerivScenarioOutHTML(buildPortfolioContext());
    return;
  }
  if (t.id === 'f-q') {
    filt.q = t.value;
    clearTimeout(t._tm);
    t._tm = setTimeout(() => {
      movLimit = narrow() ? 60 : 120;
      const box = $('mov-list');
      if (box) box.innerHTML = renderMovsListHTML(filtered(), !narrow());
      else { const pos = t.selectionStart; render(); const n = $('f-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    }, 100);
  }
  if (t.id === 'strat-sim-price') {
    const v = toNum(t.value);
    if (v > 0) {
      stratSimExitUsd = v;
      const out = $('strat-sim-out');
      if (out) { const s = computeStrategyState(); out.innerHTML = stratSimOutputHTML(simulateAutoRepay(s, v), s); }
    }
  }
});
document.addEventListener('change', e => {
  const t = e.target, m = { 'f-m': 'm', 'f-cat': 'cat', 'f-type': 'type', 'f-acc': 'acc' }[t.id];
  if (m) { filt[m] = t.value; render(); return; }
  if (t.dataset && t.dataset.planToggleRung) {
    const st = getStrategy();
    const r = st.cfg.ladder.find(x => x.id === t.dataset.planToggleRung);
    if (r) { r.enabled = !!t.checked; updatePlanLiveUI('ladder'); schedulePlanSave(); }
    return;
  }
  if (t.dataset && t.dataset.derivIncludePlan) {
    derivIncludePlan = !!t.checked;
    const out = $('deriv-scen-out');
    if (out) out.outerHTML = renderDerivScenarioOutHTML(buildPortfolioContext());
    return;
  }
  if (t.id === 'tax-year') { state.settings.taxYear = t.value; m721 = null; save(false); render(); return; }
  if (t.id === 'tax-extra') { taxExtra = toNum(t.value) || 0; render(); return; }
  if (t.id === 'set-low') { change(() => { state.settings.lowBal = toNum(t.value) || 0; }); return; }
  if (t.dataset.budget) { const v = toNum(t.value); change(() => { if (v > 0) state.budgets[t.dataset.budget] = v; else delete state.budgets[t.dataset.budget]; }); return; }
  if (t.dataset.cost) { const v = toNum(t.value); change(() => { if (isFinite(v)) state.costs[t.dataset.cost] = v; else delete state.costs[t.dataset.cost]; }, 'Coste guardado'); return; }
  if (t.id === 'file-in') { importFiles([...t.files]); t.value = ''; }
});

// El desplegable de gráfico y categorías (móvil) recuerda si estaba abierto entre repintados
document.addEventListener('toggle', e => { if (e.target.id === 'mov-det') movDetOpen = e.target.open; }, true);
async function openShared() {
  try {
    history.replaceState(null, '', location.pathname);
    const c = await caches.open('compartido-finanzas'), files = [];
    for (const k of await c.keys()) { const r = await c.match(k), b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get('x-name') || 'archivo'), { type: r.headers.get('content-type') || '' })); }
    await caches.delete('compartido-finanzas');
    if (files.length) await importFiles(files); else toast('No ha llegado ningún archivo.');
  } catch (e) { toast('No se pudo abrir lo compartido: ' + e.message); }
}
function afterRender() {
  bindCharts();
  ensureCandles();
  const drop = $('drop');
  if (drop && !drop._b) {
    drop._b = 1;
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('on'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('on'); }));
    drop.addEventListener('drop', e => importFiles([...e.dataTransfer.files]));
  }
}

document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { if (!e.target.closest('#drop')) { e.preventDefault(); if (e.dataTransfer?.files?.length) importFiles([...e.dataTransfer.files]); } });
$('modal-close').onclick = () => { $('modal').close(); $('modal').classList.remove('asset-dialog'); };
document.addEventListener('touchstart', e => gestureStart(e, true), { passive: true });
document.addEventListener('pointerdown', e => gestureStart(e, false), { passive: true });
document.addEventListener('pointerup', e => gestureEnd(e, false), { passive: true });
document.addEventListener('pointercancel', e => gestureEnd(e, false), { passive: true });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeDrawer();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCommandPalette(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target?.matches?.('[role=button][data-act]')) { e.preventDefault(); act(e.target.dataset.act, e.target); }
});
$('toast-undo').onclick = undo;
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.settings.theme === 'auto') render(); });
let lastNarrow = narrow();
addEventListener('resize', () => { const n = narrow(); if (ready && n !== lastNarrow) { lastNarrow = n; render(); } });

function refreshAll(force) {
  snapshot();
  if (syncOn()) syncNow();
  if (workerEndpoints().length) {
    if (force || Date.now() - (state.apiTs || 0) > 5 * 60e3) syncBalances();
    else if (state.accounts.some(a => a.ebUid && (!a.ebBalTs || Date.now() - Math.max(a.ebBalTs || 0, a.ebSyncAttemptTs || 0) >= 30 * 60e3))) syncConnectedBanks(false);
  }
  else if (state.accounts.length) refreshPrices();
  startLiveStream();
}

function readWorkerInputs(allowEmpty) {
  const wEl = $('set-worker'), fEl = $('set-worker-fallback'), tEl = $('set-token');
  if (wEl) {
    const w = wEl.value.trim().replace(/\/+$/, '');
    if (w && !isSafeWorkerUrl(w)) { toast('La dirección del Worker debe usar https://'); return false; }
    if (allowEmpty || w) state.settings.worker = w;
  }
  if (fEl) {
    const fb = fEl.value.trim().replace(/\/+$/, '');
    if (fb && !isSafeWorkerUrl(fb)) { toast('La URL de respaldo debe usar https://'); return false; }
    state.settings.workerFallback = fb;
  }
  if (tEl && tEl.value.trim()) state.settings.token = tEl.value.trim();
  return true;
}

function init() {
  const paired = readPair();
  addEventListener('hashchange', () => {
    if (location.hash.startsWith('#pair=')) { readPair(); return; }
    const ch = location.hash.slice(1);
    if (VIEWS.some(v => v[0] === ch) && view !== ch) go(ch);
  });
  try {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').then(r => r && r.update()).catch(() => { });
    }
  } catch (e) { }
  const h = location.hash.slice(1); if (VIEWS.some(v => v[0] === h) || h === 'mas') view = h;
  if (h === 'quick' || h === 'compartido') view = 'resumen';
  let maxM = ''; for (const t of state.tx) { const mk = monthKey(t.date); if (mk > maxM) maxM = mk; }
  filt.m = maxM;
  ready = true;
  beginCalcBatch(); try { snapshot(); render(); } finally { endCalcBatch(); }
  scheduleAutoBackup();
  document.body.dataset.ready = 'true';
  if (h === 'compartido') openShared();
  if (state.accounts.length) refreshPrices();
  startLiveStream();
  if (workerEndpoints().length) {
    (async () => {
      if (!state.workerInfo) {
        try { state.workerInfo = await api('/ping'); save(false); } catch (e) { }
      } else {
        api('/ping').then(x => { state.workerInfo = x; save(false); if (view === 'ajustes') render(); }).catch(() => { });
      }
      if (!paired) await syncNow();
      const handledBank = await handleBankCallback();
      reconcileEnableBankingAccounts();
      if (!handledBank && !paired) await syncBalances();
    })();
  } else {
    handleBankCallback();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); else stopLiveStream(); });
  addEventListener('online', () => refreshAll());
  addEventListener('focus', () => { if (syncOn() && !syncRetryTimer) syncNow(); });
  setInterval(() => { if (document.visibilityState === 'visible' && syncOn() && !syncRetryTimer) syncNow(); paintSync(); }, 60e3);
  setInterval(() => { if (document.visibilityState !== 'visible') return; if (workerEndpoints().length) syncBalances(); else if (state.accounts.length) refreshPrices(); snapshot(); }, Math.max(5, +state.settings.autoMinutes || 15) * 60e3);
}
// Con la foto de Inicio ya en pantalla, se deja que el navegador la enseñe antes de seguir; los toques hechos mientras tanto se atienden después
const boot = window.__boot;
if (boot) {
  document.removeEventListener('click', boot.tap, true);
  mainHTML = boot.html;
  const start = () => { if (ready) return; init(); if (boot.el?.isConnected) boot.el.click(); };
  requestAnimationFrame(() => setTimeout(start)); setTimeout(start, 300);
} else init();
