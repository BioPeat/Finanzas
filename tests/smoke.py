# Prueba completa de Finanzas v12. La ejecuta GitHub en cada subida (y puedes ejecutarla tú: python tests/smoke.py).
# Simula el Worker w6 y los servicios de precios: no necesita internet ni claves.
import asyncio, functools, http.server, json, os, re, sys, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAILS = []
JS_MODULES = [
    'js/state.js', 'js/finance.js', 'js/charts.js', 'js/importers.js',
    'js/live.js', 'js/connectors.js', 'js/strategy.js', 'js/ai.js',
    'js/views-desktop.js', 'js/views-mobile.js', 'js/app.js'
]
def ok(m): print('  ✓', m)
def fail(m): print('  ✗', m); FAILS.append(m)

def static_checks():
    print('1. Comprobaciones del código modular')
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    css = (ROOT / 'css' / 'app.css').read_text(encoding='utf-8')
    js_all = '\n'.join((ROOT / m).read_text(encoding='utf-8') for m in JS_MODULES)
    names = re.findall(r'\bfunction\s+([A-Za-z_$][\w$]*)\s*\(', js_all)
    dup = sorted({n for n in names if names.count(n) > 1})
    fail('Funciones definidas dos veces: ' + ', '.join(dup)) if dup else ok('Ninguna función duplicada')
    reas = sorted({n for n in set(names) if re.search(r'(?<![\w$.])(?:window\.)?' + re.escape(n) + r'\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>)', js_all)})
    fail('Funciones reasignadas (parches): ' + ', '.join(reas)) if reas else ok('Ninguna función reasignada')
    for m in JS_MODULES:
        if m not in html: fail(f'Falta script {m} en index.html')
    if 'css/app.css' not in html: fail('Falta css/app.css en index.html')
    else: ok('Shell HTML y módulos JS/CSS enlazados')

    state_js = (ROOT / 'js' / 'state.js').read_text(encoding='utf-8')
    ver = re.search(r"APP_VERSION\s*=\s*'(v\d+)'", state_js)
    rev = re.search(r"APP_REVISION\s*=\s*(\d+)", state_js)
    ctx = (ROOT / 'CONTEXTO_FINANZAS.md').read_text(encoding='utf-8') if (ROOT / 'CONTEXTO_FINANZAS.md').exists() else ''
    mc = re.search(r'Versión actual:\s*\*?\*?(v\d+)', ctx)
    fail(f'CONTEXTO_FINANZAS.md no coincide con la versión {ver.group(1) if ver else "?"}') if not (ver and mc and mc.group(1) == ver.group(1)) else ok(f'Versión {ver.group(1)} (revisión {rev.group(1)}) coherente')

    markers = ["STORE = 'caudal_v1'", "'caudal:'", "'X-Caudal-Token'"]
    if all(x in js_all for x in markers): ok('Contratos caudal_v1, caudal: y X-Caudal-Token conservados')
    else: fail('Falta un contrato interno protegido')
    ok('Saldo de movimiento protegido por el modo privacidad') if '<span class="money">' in js_all and 't.bal' in js_all and '.hide-amounts .money' in css else fail('El saldo de movimiento no usa la máscara de privacidad')

async def browser_checks():
    from playwright.async_api import async_playwright
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
    kv = {}
    sync_opts = {'fail_primary': False, 'stale_get': None, 'conflict_current': None, 'put_count': 0}
    async def worker(route):
        r = route.request
        if sync_opts['fail_primary'] and r.url.startswith('https://worker.test/'):
            return await route.abort()
        p = re.split(r'worker(?:-backup)?\.test', r.url, 1)[1]
        if r.headers.get('x-caudal-token') != 'TOKEN-PRUEBA': return await route.fulfill(status=401, json={'error': 'Código incorrecto'})
        if p.startswith('/ping'): return await route.fulfill(json={'ok': True, 'version': 'w6', 'kv': True, 'originProtected': True, 'openBanking': True, 'onchain': True, 'ohlcv': True, 'ai': {'gemini': True}, 'mirrors': [], 'exchanges': {'binance': True, 'kraken': True, 'kraken_futures': True, 'kucoin': True, 'okx': True, 'okx_eth': False, 'bybit': False}})
        if p.startswith('/balances'): return await route.fulfill(json={'exchanges': {
            'binance': {'assets': {'BTC': 0.05, 'ETH': 1, 'USDT': 200, 'EUR': 30}, 'positions': [{'symbol': 'BTCUSDT', 'amt': 0.01, 'side': 'long', 'entry': 60000, 'mark': 65000, 'pnl': 50, 'lev': 5, 'liq': 50000, 'margin': 130, 'exchange': 'binance'}]},
            'kucoin': {'assets': {'KCS': 40, 'USDT': 350}, 'positions': [{'symbol': 'ETHUSDTM', 'amt': 0.5, 'side': 'long', 'entry': 2900, 'mark': 3000, 'pnl': 50, 'lev': 4, 'liq': 2300, 'margin': 375, 'exchange': 'kucoin'}]},
            'kraken': {'assets': {'ETH': 0.3, 'EUR': 150}, 'positions': []},
            'okx': {'assets': {'BTC': 0.05, 'USDC': -1800}, 'positions': [], 'margin': {'totalEq': 1450, 'adjEq': 1390, 'mmr': 130, 'imr': 260, 'mgnRatio': 10.69, 'borrowRateUsdc': 4.1, 'accruedInterestUsdc': 2.5, 'liabs': {'USDC': {'liab': 1800, 'interest': 2.5}}, 'details': [{'ccy': 'BTC', 'eq': 0.05, 'cashBal': 0.05, 'liab': 0}, {'ccy': 'USDC', 'eq': -1800, 'cashBal': 0, 'liab': 1800, 'interest': 2.5}]}}
        }, 'errors': {}})
        if p.startswith('/okx-rates'): return await route.fulfill(json={'ok': True, 'usdcApr': 4.1, 'source': 'OKX'})
        if p.startswith('/prices'): return await route.fulfill(json={'eurusd': 1.08, 'crypto': {'BTC': {'usd': 65000, 'chg': 2.1}, 'ETH': {'usd': 3000, 'chg': -1}, 'USDT': {'usd': 1, 'chg': 0}, 'USDC': {'usd': 1, 'chg': 0}, 'SOL': {'usd': 150, 'chg': 9}, 'KCS': {'usd': 11.5, 'chg': 3.4}}, 'yahoo': {'VWCE.DE': {'price': 120, 'cur': 'EUR', 'chg': 0.5}}})
        if p.startswith('/ohlcv'):
            is_w = 'interval=1w' in p
            is_eb = 'ETHBTC' in p
            n = 220 if is_w else 60
            base = 0.025 if is_eb else 45000
            step = 0.00001 if is_eb else 80
            candles = [[1700000000000 + i * (604800000 if is_w else 86400000), base + i * step, base + i * step * 1.02, base + i * step * 0.98, base + i * step, 1200] for i in range(n)]
            return await route.fulfill(json={'source': 'Binance', 'interval': '1w' if is_w else '1d', 'candles': candles})
        if p.startswith('/hist'):
            sym = re.search(r'sym=(\w+)', p).group(1)
            return await route.fulfill(json={'eur': {'BTC': 50000, 'ETH': 2500, 'SOL': 120, 'USDT': 0.92}.get(sym, 1)})
        if p.startswith('/market'):
            return await route.fulfill(json={'trending': [{'symbol': 'BTC', 'price': 65000, 'change': 2.1}, {'symbol': 'SOL', 'price': 150, 'change': 9}], 'news': [{'title': 'Resumen del mercado', 'url': 'https://example.com', 'publisher': 'Fuente'}], 'quotes': []})
        if p.startswith('/ai'):
            return await route.fulfill(json={'text': '### Análisis Gemini\n- Posiciones abiertas verificadas correctamente.', 'provider': 'gemini', 'model': 'gemini-2.5-flash'})
        if p == '/bank/sync':
            req_body = json.loads(r.post_data or '{}')
            accs_out = []
            for req_acc in req_body.get('accounts', []):
                uid_b = req_acc.get('uid')
                if uid_b == 'eb_santander_1':
                    accs_out.append({
                        'uid': uid_b, 'bal': 930.00, 'currency': 'EUR', 'balanceType': 'ITAV',
                        'tx': [
                            {'id': 'eb_dup_1', 'date': '2026-11-02', 'desc': 'Bizum Ana Lopez', 'amount': 45.00, 'bal': 412.94, 'currency': 'EUR'},
                            {'id': 'eb_new_1', 'date': '2026-11-27', 'desc': 'Ingreso nómina extra', 'amount': 517.06, 'bal': 930.00, 'currency': 'EUR'}
                        ],
                        'warnings': []
                    })
                elif uid_b == 'eb_santander_only':
                    accs_out.append({
                        'uid': uid_b, 'bal': 930.00, 'currency': 'EUR', 'balanceType': 'ITAV',
                        'tx': [
                            {'id': 'eb_only_1', 'date': '2026-11-25', 'desc': 'Compra supermercado', 'amount': -18.00, 'bal': None, 'currency': 'EUR'},
                            {'id': 'eb_only_2', 'date': '2026-11-26', 'desc': 'Alquiler', 'amount': -500.00, 'bal': None, 'currency': 'EUR'}
                        ],
                        'warnings': []
                    })
            return await route.fulfill(json={'accounts': accs_out, 'errors': [], 'ts': 1764250000000})
        m = re.match(r'/sync/(\w+)', p)
        if m:
            if r.method == 'PUT':
                sync_opts['put_count'] += 1
                if sync_opts['conflict_current'] is not None:
                    cur = sync_opts['conflict_current']; sync_opts['conflict_current'] = None
                    kv[m.group(1)] = cur
                    cur_obj = json.loads(cur)
                    return await route.fulfill(status=409, json={'error': 'Conflicto de sincronización', 'currentUpdated': cur_obj['updated'], 'current': cur_obj})
                kv[m.group(1)] = r.post_data; return await route.fulfill(json={'ok': True, 'updated': json.loads(r.post_data).get('updated', 1)})
            if sync_opts['stale_get'] is not None:
                st = sync_opts['stale_get']; sync_opts['stale_get'] = None
                return await route.fulfill(body=st, content_type='application/json')
            return await route.fulfill(body=kv[m.group(1)], content_type='application/json') if m.group(1) in kv else await route.fulfill(status=404, json={'error': 'No hay copia (404)'})
        await route.fulfill(status=404, json={'error': 'ruta'})

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        ctx = await b.new_context(viewport={'width': 1300, 'height': 900}, locale='es-ES')
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://worker.test/**', worker)
        await pg.route('https://worker-backup.test/**', worker)
        await pg.route('https://data-api.binance.vision/**', lambda r: asyncio.ensure_future(r.abort()))
        await pg.route('https://s.tradingview.com/**', lambda r: asyncio.ensure_future(r.abort()))
        await pg.clock.set_fixed_time('2026-11-02T20:00:00')
        ev = pg.evaluate
        def check(name):
            if errs: fail(name + ': ' + errs[0][:200]); errs.clear()

        print('2. Arranque vacío')
        await pg.goto(url); await ev("localStorage.clear()"); await pg.reload(); await pg.wait_for_selector("body[data-ready=true]", state='attached')
        ok('Arranca y enseña los primeros pasos') if 'empieza en 3 pasos' in (await ev("document.body.innerText")).lower() else fail('No sale el inicio')
        check('Arranque')

        print('3. Importar Santander .xlsx')
        await pg.set_input_files('#file-in', str(ROOT / 'tests' / 'santander_ejemplo.xlsx')); await pg.wait_for_timeout(500)
        await ev("$('imp-ok').click()"); await pg.wait_for_timeout(300)
        r = await ev("({n:state.tx.length,bal:bankBalance(state.accounts[0]),iban:state.accounts[0].iban,otros:state.tx.filter(t=>t.cat==='otros').length,nom:state.tx.find(t=>/NOMINA/.test(t.desc))?.cat})")
        ok(f"{r['n']} movimientos, saldo {r['bal']} €, IBAN leído") if r['n'] == 40 and abs(r['bal'] - 412.94) < .01 and r['iban'] else fail('Importación Santander: ' + str(r))
        ok('Categorías automáticas') if r['nom'] == 'nomina' and r['otros'] <= 3 else fail('Categorías: ' + str(r))
        await pg.set_input_files('#file-in', str(ROOT / 'tests' / 'santander_ejemplo.xlsx')); await pg.wait_for_timeout(500)
        await ev("$('imp-ok').click()"); await pg.wait_for_timeout(300)
        ok('Reimportar no duplica') if await ev("state.tx.length") == 40 else fail('Al reimportar se duplican movimientos')
        await ev("go('resumen')"); await pg.wait_for_timeout(150)
        r_bal = await ev("({save: monthTotals().save, txt: document.body.innerText})")
        ok('Balance mensual visible en Inicio') if abs(r_bal['save']) < 0.01 or 'Balance\n0 €' not in r_bal['txt'].replace(' ', ' ') else fail('Balance mensual erróneo (0 €)')
        inc_ok = await ev("(()=>{const m=monthKey(today()),b=monthTotals(m).inc;state.tx.push({id:'t_adj',acc:state.accounts[0].id,date:today(),desc:'AJUSTE INICIAL',amount:500,cat:'otros'});const a=monthTotals(m).inc;state.tx.pop();return Math.abs(a-b)<0.01})()")
        ok('Ajuste inicial positivo no infla ingresos del mes') if inc_ok else fail('Ajuste inicial infló monthTotals().inc')
        check('Santander')

        print('4. Reglas aprendidas')
        tid = await ev("state.tx.find(t=>/MAXIMA CHINA/.test(t.desc)).id")
        await ev(f"editTx('{tid}')"); await ev("$('tx-cat').value='restaurantes'"); await ev("document.querySelector('[data-act=\"tx-save\"]').click()"); await pg.wait_for_timeout(200)
        r = await ev("state.tx.filter(t=>/MAXIMA CHINA/.test(t.desc)).every(t=>t.cat==='restaurantes')&&state.rules.length===1")
        ok('Reglas por comercio') if r else fail('Las reglas no se aplican')

        print('5. Worker w6, KuCoin, Kraken, Binance y Derivados')
        await ev("go('ajustes')"); await ev("$('set-worker').value='https://worker.test';$('set-token').value='TOKEN-PRUEBA'")
        await ev("document.querySelector('[data-act=\"worker-test\"]').click()"); await pg.wait_for_timeout(800)
        r = await ev("({acc:state.accounts.find(a=>a.api==='kucoin')?.name,btc:priceEUR('BTC'),nw:netWorth().total,der:derivRows().length,version:state.workerInfo?.version==='w6'})")
        ok(f"Worker w6 conectado, patrimonio {round(r['nw'])} €, {r['der']} derivados") if r['version'] and r['acc'] == 'KuCoin' and r['btc'] > 20000 and r['der'] >= 3 else fail('Worker w6: ' + str(r))
        # Open Banking PSD2 Santander: purga Excel previo y cuenta Excel duplicada, usa solo Enable Banking (930 €)
        r_eb = await ev("""(async()=>{
          const snap = JSON.stringify(state);
          const sAcc = state.accounts[0];
          const excelIds = state.tx.filter(t => t.acc === sAcc.id && isFileImportSrc(t.src)).map(t => t.id);
          const dupAcc = { id: 'a_san_dup', name: 'Santander Excel', kind: 'bank', inst: 'Santander', currency: 'EUR', fmt: 'santander', manualBal: 412.94 };
          state.accounts.push(dupAcc);
          state.tx.push({ id: 't_dup_excel', acc: dupAcc.id, date: '2026-11-01', desc: 'Compra Excel', amount: -10, bal: 412.94, src: 'movimientos.xlsx', cat: 'otros' });
          sAcc.ebUid = 'eb_santander_1';
          await syncConnectedBanks(true, { force: true });
          const balMerged = bankBalance(sAcc);
          const excelLeft = state.tx.filter(t => t.acc === sAcc.id && isFileImportSrc(t.src)).length;
          const dupLeft = state.accounts.some(a => a.id === 'a_san_dup');
          const deletedTracked = excelIds.every(id => state.deleted[id] > 0) && state.deleted['t_dup_excel'] > 0 && state.deleted['a_san_dup'] > 0;
          const ebCount = state.tx.filter(t => t.acc === sAcc.id && t.src === 'enablebanking').length;
          const solo = { id: 'a_eb_solo', name: 'Santander PSD2', kind: 'bank', inst: 'Santander', currency: 'EUR', manualBal: 0, ebUid: 'eb_santander_only' };
          state.accounts.push(solo);
          await syncConnectedBanks(true, { force: true });
          const balSolo = bankBalance(solo);
          const freshSkip = await syncConnectedBanks(false);
          solo.ebBalTs = Date.now() - 31 * 60e3;
          solo.ebSyncAttemptTs = Date.now() - 31 * 60e3;
          const staleRun = await syncConnectedBanks(false);
          state = migrate(JSON.parse(snap));
          save(false);
          return { balMerged, balSolo, excelLeft, dupLeft, deletedTracked, ebCount, freshSkip, staleRun };
        })()""")
        ok(f"Open Banking Santander en vivo ({r_eb['balMerged']} € / {r_eb['balSolo']} €) y purga Excel") if abs(r_eb['balMerged'] - 930.0) < 0.01 and abs(r_eb['balSolo'] - 930.0) < 0.01 and r_eb['excelLeft'] == 0 and not r_eb['dupLeft'] and r_eb['deletedTracked'] and r_eb['ebCount'] == 2 and r_eb['freshSkip']['updated'] == 0 and r_eb['staleRun']['updated'] == 1 else fail('Open Banking Santander: ' + str(r_eb))
        check('Worker')

        print('6. Historiales e impuestos FIFO')
        for f in ['binance_ejemplo.csv', 'kraken_ejemplo.csv']:
            await pg.set_input_files('#file-in', str(ROOT / 'tests' / f)); await pg.wait_for_timeout(400)
            await ev("$('imp-acc').value=[...$('imp-acc').options].find(o=>o.text==='"+('Binance' if 'binance' in f else 'Kraken')+"')?.value||'__new'"); await ev("$('imp-acc').dispatchEvent(new Event('change'))")
            await ev("$('imp-ok').click()"); await pg.wait_for_timeout(300)
        await ev("go('impuestos')"); await ev("state.settings.taxYear='2025'"); await ev("taxPrefetch()"); await pg.wait_for_timeout(300)
        r = await ev("(()=>{const s=taxSummary('2025');return {gain:s.gain,n:s.disp.length,gaps:s.r.gaps.length}})()")
        ok(f"FIFO 2025: ganancias {round(r['gain'])} €, {r['n']} ventas") if 290 < r['gain'] < 370 and r['n'] == 2 and r['gaps'] >= 1 else fail('Impuestos: ' + str(r))
        check('Impuestos')

        print('7. Sincronización cifrada y versión móvil')
        await ev("go('ajustes')"); await ev("state.settings.workerFallback='https://worker-backup.test';save(false)"); await ev("document.querySelector('[data-act=\"sync-on\"]').click()"); await pg.wait_for_timeout(800)
        link = await ev("pairLink()")
        ctx2 = await b.new_context(viewport={'width': 390, 'height': 844}, locale='es-ES'); pg2 = await ctx2.new_page()
        await pg2.route('https://worker.test/**', worker); await pg2.route('https://worker-backup.test/**', worker); await pg2.route('https://data-api.binance.vision/**', lambda r: asyncio.ensure_future(r.abort()))
        await pg2.route('https://s.tradingview.com/**', lambda r: asyncio.ensure_future(r.abort()))
        sync_opts['put_count'] = 0
        await pg2.goto(link); await pg2.wait_for_selector("body[data-ready=true]", state='attached'); await pg2.wait_for_timeout(1200)
        r = await pg2.evaluate("({home:!!document.querySelector('.mobile-home'),tabs:document.querySelectorAll('#nav-tabs button').length,fb:state.settings.workerFallback,tx:state.tx.length,ss:syncState,minTap:Math.min(...[...document.querySelectorAll('#nav-tabs button,.mobile-fab,.topbar .iconbtn')].filter(x=>x.offsetParent!==null).map(x=>Math.min(x.getBoundingClientRect().width,x.getBoundingClientRect().height)))})")
        ok('Móvil propio, 5 pestañas y controles >= 44 px') if r['home'] and r['tabs'] == 5 and r['minTap'] >= 44 else fail('Diseño móvil: ' + str(r))
        ok('Vinculación conserva respaldo y móvil vacío no fuerza PUT') if r['fb'] == 'https://worker-backup.test' and r['tx'] == 40 and r['ss'] == 'ok' and sync_opts['put_count'] == 0 else fail('Vinculación móvil: ' + str(r) + ' puts=' + str(sync_opts['put_count']))
        t_mob = await pg2.evaluate("""(()=>{
          const b=document.querySelector('#theme-top'), h=document.querySelector('#hide-top');
          const br=b?.getBoundingClientRect(), hr=h?.getBoundingClientRect();
          const before=document.documentElement.dataset.theme;
          b?.click();
          const after=document.documentElement.dataset.theme;
          b?.click();
          return {vis:!!(br&&br.width>=44&&br.height>=44&&hr),adj:!!(br&&hr&&br.left>=hr.right-2),before,after,restored:document.documentElement.dataset.theme};
        })()""")
        ok('Botón rápido claro/oscuro en móvil junto a privacidad') if t_mob['vis'] and t_mob['adj'] and t_mob['before'] != t_mob['after'] and t_mob['before'] == t_mob['restored'] else fail('Botón tema móvil: ' + str(t_mob))
        await pg2.evaluate("""(()=>{const fire=(t,x,y)=>document.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:x,clientY:y}));fire('pointerdown',4,360);fire('pointermove',125,362);fire('pointerup',125,362)})()""")
        ok('Gesto borde izquierdo abre menú') if await pg2.evaluate("document.querySelector('#mobile-drawer').classList.contains('open')") else fail('Gesto borde falló')
        await pg2.evaluate("closeDrawer()")
        await pg2.evaluate("""(()=>{const fire=(t,x,y)=>document.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:8,pointerType:'touch',isPrimary:true,clientX:x,clientY:y}));fire('pointerdown',260,320);fire('pointermove',140,322);fire('pointerup',140,322)})()""")
        ok('Gesto horizontal cambia de pestaña') if await pg2.evaluate("view==='movimientos'") else fail('Gesto swipe entre pestañas falló')
        mv_io = await pg2.evaluate("""(()=>{
          const barsInc = document.querySelectorAll('[data-chart="days"] rect[fill="var(--up)"]').length;
          const barsExp = document.querySelectorAll('[data-chart="days"] rect[fill*="var(--down)"]').length;
          const dataInc = (CHARTS.days?.data || []).some(d => d[1] > 0);
          const dataExp = (CHARTS.days?.data || []).some(d => d[2] > 0);
          document.querySelector('[data-movview="cal"]')?.click();
          const calInc = document.querySelectorAll('.cal-day .cal-inc').length;
          const calExp = document.querySelectorAll('.cal-day .cal-exp').length;
          document.querySelector('[data-movview="list"]')?.click();
          return { barsInc, barsExp, dataInc, dataExp, calInc, calExp };
        })()""")
        ok('Movimientos muestra ingresos y gastos en barras y calendario') if mv_io['barsInc'] > 0 and mv_io['barsExp'] > 0 and mv_io['dataInc'] and mv_io['dataExp'] and mv_io['calInc'] > 0 and mv_io['calExp'] > 0 else fail('Movimientos ingresos/gastos barras+calendario: ' + str(mv_io))
        await pg2.evaluate("go('inversiones')")
        mt_ok = await pg2.evaluate("""(()=>{
          const btns=[...document.querySelectorAll('.market-tabs button')];
          if(btns.length!==4)return false;
          const tops=btns.map(b=>Math.round(b.getBoundingClientRect().top));
          const ov=btns.some((b,i)=>i>0&&b.getBoundingClientRect().left<btns[i-1].getBoundingClientRect().right-1);
          return Math.max(...tops)-Math.min(...tops)<=2&&!ov;
        })()""")
        ok('Pestañas Mercados móvil en 1 fila sin solape') if mt_ok else fail('Pestañas Mercados móvil solapadas')
        await pg2.evaluate("go('resumen')")
        await pg2.evaluate("document.querySelector('.flow-card [data-act=\"flow-detail\"]').click()"); await pg2.wait_for_timeout(150)
        ok('Flujo del mes abre modal de detalle') if await pg2.evaluate("$('modal').open && /Flujo de/i.test($('modal-title').textContent)") else fail('Modal Flujo del mes no abrió')
        await pg2.evaluate("$('modal').close()")
        r_cl = await pg2.evaluate("({split:!!document.querySelector('.split-card'),av:document.querySelectorAll('.item .av').length,vacia:document.body.innerText.includes('Sin base'),h1:[...document.querySelectorAll('.head.same-title h1')].every(h=>h.offsetParent===null)})")
        ok('Inicio móvil Claridad: reparto del dinero, avatares y sin celdas vacías') if r_cl['split'] and r_cl['av'] > 0 and not r_cl['vacia'] and r_cl['h1'] else fail('Diseño Claridad: ' + str(r_cl))
        await ctx2.close()

        sync_opts['fail_primary'] = True
        r_fo = await ev("(async()=>{await syncNow(true);return {ss:syncState,base:activeWorkerBase,err:state.syncError}})()")
        sync_opts['fail_primary'] = False; await ev("resetWorkerRoute()")
        ok('Failover automático al respaldo si el Worker principal falla') if r_fo['ss'] == 'ok' and r_fo['base'] == 'https://worker-backup.test' and not r_fo['err'] else fail('Failover falló: ' + str(r_fo))

        sid = await ev("syncId()")
        stale_obj = json.loads(kv[sid]); stale_obj['updated'] = 1
        sync_opts['stale_get'] = json.dumps(stale_obj)
        sync_opts['conflict_current'] = await ev("""(async()=>{
          const p=syncPayload();
          p.aiNotes=[...(p.aiNotes||[]),{id:'ai_rem_1',kind:'brief',title:'Remota',text:'OK',t:Date.now(),_m:Date.now()+5000}];
          return JSON.stringify({updated:(state.settings.lastRemote||Date.now())+5000,baseUpdated:0,device:'rem',data:await encrypt(p)});
        })()""")
        await ev("(async()=>{change(()=>{state.aiNotes.push({id:'ai_loc_1',kind:'brief',title:'Local',text:'OK',t:Date.now()})});await syncNow(true)})()")
        r_409 = await ev("({ss:syncState,err:state.syncError,ids:state.aiNotes.map(n=>n.id)})")
        ok('Conflicto 409 + KV obsoleto se fusiona y reintenta en silencio') if r_409['ss'] == 'ok' and not r_409['err'] and 'ai_rem_1' in r_409['ids'] and 'ai_loc_1' in r_409['ids'] else fail('Merge 409 falló: ' + str(r_409))

        print('8. Mercados velas, Derivados, Copiloto Chat y Responsive')
        await ev("go('inversiones')"); await pg.wait_for_timeout(300)
        ok('Velas OHLCV renderizadas') if await ev("!!document.querySelector('[data-chart=ohlcv]')") else fail('Falta gráfico de velas')
        await ev("invTab='derivs';render()"); await ev("editDeriv('')"); await ev("$('dv-instr').value='SOLUSDT';$('dv-size').value='10';$('dv-entry').value='140';$('dv-lev').value='5';document.querySelector('[data-act=\"dv-save\"]').click()")
        ok('Derivado manual creado') if await ev("state.derivs.length===1&&derivRows().length>=3") else fail('Derivado manual falló')
        await ev("(async()=>{invTab='plan';render();await loadStrategyMarketData(true)})()")
        ok('Pestaña Plan interactivo y cálculo OKX live') if await ev("!!document.querySelector('.strat-wrap')&&computeStrategyState().mode==='live'&&computeStrategyState().btc.usdcLiab===1800&&document.querySelectorAll('.plan-rung').length===4") else fail('Plan BTC/ETH falló')
        plan_slider_ok = await ev("""(()=>{
          const inp=document.querySelector('[data-plan-ctrl="monthlyEur"]');
          if(!inp)return false;
          const prevEl=inp;
          inp.value='500';
          inp.dispatchEvent(new Event('input',{bubbles:true}));
          const sameEl=document.querySelector('[data-plan-ctrl="monthlyEur"]')===prevEl;
          return sameEl && getStrategy().cfg.monthlyEur===500 && !!document.querySelector('.plan-svg');
        })()""")
        ok('Sliders y escalera del Plan actualizan SVG sin perder foco') if plan_slider_ok else fail('Sliders del Plan fallaron')
        okx_link_ok = await ev("""(()=>{
          const web = exchangeTradeURL('okx', 'BTC/USDC', 'margen');
          const webFut = exchangeTradeURL('okx', 'BTC/USDC', 'perpetuo');
          const webNoQ = exchangeTradeURL('okx_eth', 'ETH', 'margen');
          const lkDesk = exchangeTradeLink('okx', 'BTC/USDC', 'margen', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0');
          const lkAnd = exchangeTradeLink('okx', 'BTC/USDC', 'margen', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36');
          const lkIos = exchangeTradeLink('okx', 'BTC/USDC', 'margen', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148');
          return web === 'https://www.okx.com/es-es/trade-spot/btc-usdc'
            && !/trade-margin/.test(web)
            && webFut === 'https://www.okx.com/es-es/trade-futures'
            && webNoQ === 'https://www.okx.com/es-es/trade-spot/eth-usdc'
            && !lkDesk.isAppIntent && lkDesk.href === web && /target="_blank"/.test(lkDesk.attrs)
            && !lkIos.isAppIntent && lkIos.href === web
            && lkAnd.isAppIntent && lkAnd.href.startsWith('intent://main#Intent;scheme=okx;')
            && lkAnd.href.includes('S.browser_fallback_url=' + encodeURIComponent(web))
            && !/target="_blank"/.test(lkAnd.attrs);
        })()""")
        ok('Botón OKX usa URL operativa en España y Android Intent con fallback web') if okx_link_ok else fail('Enlace/Intent OKX falló')
        plan_math_ok = await ev(r"""(()=>{
          const snap = JSON.stringify(state);
          let okxAcc = state.accounts.find(a => a.api === 'okx');
          if (!okxAcc) { okxAcc = { id: 'a_okx_m', name: 'OKX BTC_CORE', kind: 'exchange', currency: 'EUR', api: 'okx' }; state.accounts.push(okxAcc); }
          let krAcc = state.accounts.find(a => a.api === 'kraken');
          if (!krAcc) { krAcc = { id: 'a_kr_m', name: 'Kraken', kind: 'exchange', currency: 'EUR', api: 'kraken' }; state.accounts.push(krAcc); }
          state.ledger = [];
          state.prices.BTC = { usd: 46899, eur: 46899 / 1.076, chg: -1.5 };
          state.prices.EURUSD = { rate: 1.076 };
          // Añadir BTC spot en Kraken para verificar que NO contamina la liquidación Spot Margin de OKX
          state.apiBal[krAcc.id] = { assets: { BTC: 0.02, ETH: 0.3 }, ts: Date.now() };
          state.apiBal[okxAcc.id] = { assets: { BTC: 0.03806, USDC: -818.61 }, ts: Date.now() };
          state.apiMargin[okxAcc.id] = { totalEq: 966.37, adjEq: 966.37, mmr: 17, mgnRatio: 56.8, borrowRateUsdc: 5.5, liabs: { USDC: { liab: 818.61, interest: 0.2 } }, details: [{ ccy: 'BTC', eq: 0.03806, cashBal: 0.03806, liab: 0 }, { ccy: 'USDC', eq: -818.61, cashBal: 0, liab: 818.61 }] };
          const st = getStrategy();
          st.cfg.activeAsset = 'BTC'; st.cfg.entryPriceUsd = 0; st.cfg.mmrBufferPct = 5; st.cfg.monthlyEur = 475; st.cfg.applyMonthlyShield = true; st.cfg.targetExitUsd = 80000; st.cfg.okxSelectorLev = 5;
          // Orden desordenado adrede para validar ordenación consistente Plan/Mapa/Derivados
          st.cfg.ladder = [
            { id: 'r2', priceUsd: 42000, amountUsd: 1500, enabled: true, note: '' },
            { id: 'r1', priceUsd: 44000, amountUsd: 800, enabled: true, note: '' }
          ];
          save(false);
          const s = computeStrategyState();
          const sim = computePlanSimulation(s);
          const dr = derivRows().find(d => d.isSpotMargin && d.acc === okxAcc.id);
          const e1 = sim.ladder.rungs[0], e2 = sim.ladder.rungs[1];
          // Verificar que con selector 5x E2 (5.20x efectivo) pide 10x, y con 10x pasa a OK
          const need10xAt5x = e2.okxStatus === 'need10x';
          st.cfg.okxSelectorLev = 10;
          const sim10 = computePlanSimulation(computeStrategyState());
          const okAt10x = sim10.ladder.rungs[1].okxStatus === 'ok';
          // Verificar coherencia Plan vs Derivados y renderizado del Mapa sin solape ni signos rotos
          invTab = 'plan'; render();
          const planTxt = document.querySelector('.strat-wrap')?.innerText || '';
          const svgTexts = [...document.querySelectorAll('.plan-svg text')].map(el => ({ t: el.textContent, y: parseFloat(el.getAttribute('y') || '0') })).sort((a, b) => a.y - b.y);
          const svgNoOverlap = svgTexts.length >= 5 && svgTexts.every((x, i) => i === 0 || (x.y - svgTexts[i - 1].y) >= 16);
          invTab = 'derivs'; render();
          const ordLines = [...document.querySelectorAll('.deriv-ord-line')].map(el => el.innerText.replace(/\s+/g, ' ').trim());
          const checks = {
            dr: !!dr,
            qty: Math.abs(sim.real.qty - 0.03806) < 1e-6 && Math.abs((dr?.size || 0) - sim.real.qty) < 1e-6,
            debt: Math.abs(sim.real.debtUsd - 818.61) < 0.1 && Math.abs((dr?.debtUsd || 0) - sim.real.debtUsd) < 0.1,
            liq: Math.abs(sim.real.liqUsd - 22640.4) < 5 && Math.abs((dr?.liq || 0) - sim.real.liqUsd) < 1,
            order: e1.priceUsd === 44000 && e1.rungNum === 1 && e2.priceUsd === 42000 && e2.rungNum === 2,
            e1: Math.abs(e1.cumQty - 0.05623) < 0.0002 && Math.abs(e1.newLiq - 30302) < 10,
            e2: Math.abs(e2.cumQty - 0.09191) < 0.0002 && Math.abs(sim.ladder.finalAvgEntryUsd - 44444) < 5 && Math.abs(sim.ladder.finalLiqUsd - 35716) < 10 && Math.abs(sim.ladder.lowestCushionPct - 15.0) < 0.2,
            shield: Math.abs(sim.shield.activeLiqUsd - 29862) < 25,
            sel: need10xAt5x && okAt10x,
            svg: svgNoOverlap && !planTxt.includes('−−') && !planTxt.includes('+-'),
            ords: ordLines.length >= 2 && /Plan E1.*44\.000/.test(ordLines[0]) && /Plan E2.*42\.000/.test(ordLines[1])
          };
          const okRes = Object.values(checks).every(Boolean);
          const diag = okRes ? null : { checks, real: { q: sim.real.qty, d: sim.real.debtUsd, l: sim.real.liqUsd, e: sim.real.entryUsd }, dr: { q: dr?.size, d: dr?.debtUsd, l: dr?.liq }, avg: sim.ladder.finalAvgEntryUsd, fLiq: sim.ladder.finalLiqUsd, sh: sim.shield.activeLiqUsd, ordLines, svgN: svgTexts.length };
          state = migrate(JSON.parse(snap)); save(false);
          return { ok: okRes, diag };
        })()""")
        ok('Fórmulas Plan, Mapa SVG sin solape y coherencia Plan/Derivados') if plan_math_ok['ok'] else fail('Fórmulas Plan/Mapa/Derivados fallaron: ' + str(plan_math_ok['diag']))
        tv_ok = await ev("tvSymbol('^SPX')==='FOREXCOM:SPXUSD'&&tvSymbol('^IBEX')==='CAPITALCOM:SPAIN35'&&tvSymbol('^NDX')==='FOREXCOM:NSXUSD'")
        ok('Símbolos TradingView embebibles para índices (^SPX)') if tv_ok else fail('tvSymbol índices falló')
        dedup_ok = await ev("""(()=>{
          const snap=JSON.stringify(state);
          const acc=state.accounts[0];
          const t1={id:'t_eb_sat',acc:acc.id,date:'2026-11-28',desc:'INGRESO EN CAJERO AUTOMATICO 004938300020 EL 28/11/2026 A LAS 19:18',amount:230,bal:500,src:'enablebanking',cat:'otros_in'};
          const t2={id:'t_eb_mon',acc:acc.id,date:'2026-11-30',desc:'INGRESO EN CAJERO AUTOMATICO 004938300020 EL 28/11/2026 A LAS 19:18',amount:230,bal:500,src:'enablebanking',cat:'otros_in'};
          state.tx.push(t1,t2);
          const removed=dedupeBankTransactions(state,{markDeleted:true,onlyAccId:acc.id});
          const left=state.tx.filter(t=>t.id==='t_eb_sat'||t.id==='t_eb_mon').length;
          const delOk=!!state.deleted['t_eb_sat']||!!state.deleted['t_eb_mon'];
          state=migrate(JSON.parse(snap));save(false);
          return removed===1 && left===1 && delOk;
        })()""")
        ok('Deduplicación bancaria elimina fantasmas de liquidación y registra deleted') if dedup_ok else fail('Deduplicación bancaria falló')
        await ev("state.settings.aiProvider='local';save(false);go('copiloto');sendChatMessage('¿Qué posiciones abiertas tengo?')"); await pg.wait_for_timeout(200)
        ok('Chat Copiloto local responde con posiciones') if await ev("state.aiChats[0].msgs.length===2&&state.aiChats[0].msgs[1].text.includes('Posiciones abiertas')") else fail('Chat local falló')
        flow_ui_ok = await ev("(()=>{go('resumen');return !!document.querySelector('.flow-dual-row')&&!document.querySelector('.flow-kpis-grid');})()")
        ok('Flujo mensual muestra barras duales sin tarjetas grises') if flow_ui_ok else fail('Flujo dual falló')
        alert_ui_ok = await ev("""(()=>{
          const prev=[...(state.apiErrors||[])];
          state.apiErrors=['Kraken: Error SSL/Cloudflare temporal en origen (HTTP 526)'];
          const list=alerts();
          const hasObj=list.some(a=>a.actionLabel==='Reintentar'&&/526/.test(a.title));
          go('resumen'); render(); // go() no repinta si ya se está en esa pantalla
          const domOk=[...document.querySelectorAll('.alert-item')].some(x=>/526/.test(x.textContent)&&x.querySelector('.alert-actions'));
          state.apiErrors=prev;
          return hasObj&&domOk;
        })()""")
        ok('Avisos muestran título claro y botones de acción') if alert_ui_ok else fail('Avisos accionables fallaron')
        tok_ok = await ev("""(async()=>{
          const s=state.settings,keep={...s},prevE=state.apiErrors,prevS=state.syncError,prevSt=syncState,o={};let copied='';
          const cb=Object.getOwnPropertyDescriptor(navigator,'clipboard');Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{copied=t}}});
          const w=ms=>new Promise(r=>setTimeout(r,ms));
          s.worker='https://worker.test';s.token='TOKEN-GUARDADO-MALO';s.sync=randKey(32);go('ajustes');render();
          document.querySelector('[data-act="copy-token"]').click();await w(50);o.copiaGuardado=copied==='TOKEN-GUARDADO-MALO';
          document.querySelector('[data-act="gen-token"]').click();const nuevo=$('set-token').value;
          document.querySelector('[data-act="copy-token"]').click();await w(50);o.copiaNuevo=copied===nuevo&&nuevo.length===32;
          document.querySelector('[data-act="pair"][data-id="copy"]').click();await w(500);
          const p=JSON.parse(new TextDecoder().decode(ub64(copied.split('#pair=')[1])));
          o.enlaceConGuardado=p.t==='TOKEN-GUARDADO-MALO'&&s.token==='TOKEN-GUARDADO-MALO';
          o.avisoCopiado=/Enlace copiado/.test($('toast')?.textContent||document.body.textContent);
          o.error=state.syncError===TOKEN_ERR;
          state.apiErrors=[TOKEN_ERR];syncState='err';
          o.unSoloAviso=alerts().filter(a=>/no reconoce|sincronizar dispositivos/.test(a.title)).length===1;
          o.sinPintar=!document.body.innerHTML.includes('TOKEN-GUARDADO-MALO');
          if(cb)Object.defineProperty(navigator,'clipboard',cb);else delete navigator.clipboard;
          clearTimeout(syncRetryTimer);clearTimeout(syncTimer);for(const k of Object.keys(s))if(!(k in keep))delete s[k];Object.assign(s,keep);
          state.apiErrors=prevE;state.syncError=prevS;syncState=prevSt;save(false);go('resumen');return o})()""")
        ok('TOKEN: copiar, enlace y aviso claros') if all(tok_ok.values()) else fail(f'TOKEN: {tok_ok}')
        al_ok = await ev("alertGroups([{id:'a',lvl:'err',txt:'Conexión: Kraken: bloqueo SSL (HTTP 526). Detalle.'},{id:'b',lvl:'err',txt:'Conexión: Kraken Futures: bloqueo SSL (HTTP 526). Detalle.'}]).length===1")
        ok('Avisos repetidos de varias cuentas se agrupan en uno') if al_ok else fail('Agrupación de avisos falló')
        deriv_dedup_ok = await ev("""(()=>{
          const snap=JSON.stringify(state);
          const basePureSpot=computeDerivScenario(buildPortfolioContext(),-20,false).pureSpotEur;
          let okxAcc=state.accounts.find(a=>a.api==='okx');
          if(!okxAcc){ okxAcc={id:'a_okx_test',name:'OKX',kind:'exchange',currency:'EUR',api:'okx'}; state.accounts.push(okxAcc); }
          state.apiBal[okxAcc.id]={assets:{BTC:0.04,USDC:-800,ETH:1},t:Date.now()};
          state.apiMargin[okxAcc.id]={totalEq:900,mgnRatio:18,borrowRateUsdc:6,details:[{ccy:'BTC',eq:0.04,cashBal:0.04,eqUsd:1700,liab:0},{ccy:'USDC',eq:-800,cashBal:0,liab:800}]};
          state.prices.BTC=state.prices.BTC||{eur:40000,usd:43200};
          if(!priceEUR('ETH')) state.prices.ETH={eur:1500,usd:1620};
          const ethP=priceEUR('ETH');
          const ctx=buildPortfolioContext();
          const hasOkxMargin=ctx.ders.some(d=>d.isSpotMargin&&d.acc===okxAcc.id);
          const afterPureSpot=computeDerivScenario(ctx,-20,false).pureSpotEur;
          state=migrate(JSON.parse(snap));save(false);
          return hasOkxMargin && Math.abs((afterPureSpot-basePureSpot)-ethP)<1;
        })()""")
        ok('Simulador Derivados no duplica Spot Margin y conserva otros activos') if deriv_dedup_ok else fail('Deduplicación Derivados falló')
        poison_ok = await ev("isPoisonedFallbackMsg({role:'assistant',text:'Como modelo local de respaldo (debido a un error temporal con la API remota)...'})===true && isPoisonedFallbackMsg({role:'assistant',text:'Tu cartera está en 1.400 €.'})===false")
        ok('Filtro de turnos fallback envenenados de Copiloto funciona') if poison_ok else fail('isPoisonedFallbackMsg falló')
        claridad_plus_ok = await ev("""(()=>{
          const snap=JSON.stringify(state);
          state.tx.push({id:'t_okx_sepa',acc:state.accounts[0]?.id||'a1',date:today(),desc:'TRANSFERENCIA BANKING CIRCLE OKX',amount:-1000,cat:'otros',src:'test'});
          const fixed=reapplyRules();
          const catOk=state.tx.find(x=>x.id==='t_okx_sepa')?.cat==='inversion';
          const htmlSplit=moneySplitHTML({total:2000,rows:[{bank:true,eur:1200},{bank:false,asset:'BTC',eur:1550},{bank:false,asset:'USDC',eur:-750}]},{day:10},{count:0});
          const chipOk=/Con préstamo/.test(htmlSplit);
          state=migrate(JSON.parse(snap));save(false);
          return fixed>=1 && catOk && chipOk;
        })()""")
        ok('Reglas SEPA/exchange reclasifican Otros y chip Con préstamo tiene respaldo') if claridad_plus_ok else fail('Claridad+ reglas/préstamo falló')
        for width, height in [(360, 800), (390, 844), (412, 915), (768, 1024), (1024, 768), (1440, 900), (1920, 1080)]:
            await pg.set_viewport_size({'width': width, 'height': height}); await ev("go('resumen')")
            r = await ev("({overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,hero:parseFloat(getComputedStyle(document.querySelector('.position-value')).fontSize),body:parseFloat(getComputedStyle(document.body).fontSize)})")
            if r['overflow'] > 1: fail(f'Desbordamiento a {width}px: {r}')
            if width < 1024 and r['hero'] < r['body'] * 2.5: fail(f'Jerarquía móvil débil a {width}px: {r}')
        t_pc = await ev("""(()=>{
          const b=document.querySelector('#theme-side');
          const before=document.documentElement.dataset.theme;
          b?.click();
          const after=document.documentElement.dataset.theme;
          b?.click();
          return {before,after,restored:document.documentElement.dataset.theme};
        })()""")
        ok('Botón rápido claro/oscuro en escritorio') if t_pc['before'] != t_pc['after'] and t_pc['before'] == t_pc['restored'] else fail('Botón tema PC: ' + str(t_pc))
        ok('Responsive 360–1920 px sin desbordamiento')
        await b.close()

async def interaction_checks():
    # Va en su propio navegador, a la vez que la prueba principal
    from playwright.async_api import async_playwright
    out = []
    def chk(cond, good, bad): out.append((bool(cond), good if cond else bad))
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, locale='es-ES'); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await ctx.route(re.compile(r'^https://'), lambda r: r.abort())
        await pg.goto(base + 'index.html'); await pg.wait_for_selector("body[data-ready=true]", state='attached')
        await pg.evaluate("""()=>{state.accounts=[{id:'b1',name:'Banco',kind:'bank',inst:'Santander',currency:'EUR',_m:1},{id:'k1',name:'Kraken',kind:'exchange',inst:'Kraken',currency:'EUR',_m:1}];
          state.tx=[0,1,2,3].map(i=>({id:'t'+i,acc:'b1',date:today(),desc:i<3?'COMERCIO RARO SL':'OTRO SITIO',amount:-10-i,bal:null,cat:'otros',_m:1}));
          state.ledger=[{id:'l1',acc:'k1',t:today()+' 12:00:00',asset:'BTC',change:0.1,kind:'trade',ref:'l1',_m:1}];
          state.prices={EURUSD:{rate:1,ts:Date.now()},BTC:{usd:50000,eur:50000,chg:0,ts:Date.now()}};save(false);filt.m=monthKey(today());go('movimientos')}""")
        r = await pg.evaluate("""()=>{const row=document.querySelector('.item[data-tx="t0"]'),fire=(t,x)=>row.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:9,pointerType:'touch',isPrimary:true,clientX:x,clientY:400}));
          fire('pointerdown',300);fire('pointermove',180);fire('pointerup',180);
          return {open:$('modal').open,view,title:$('modal-title').textContent,det:!$('mov-det').open,top:Math.round($('mov-list').getBoundingClientRect().top)}}""")
        await pg.wait_for_timeout(400); await pg.click('[data-quick-cat="restaurantes"]')
        r2 = await pg.evaluate("({n:state.tx.filter(t=>t.cat==='restaurantes').length,otro:state.tx.find(t=>t.id==='t3').cat,rule:state.rules.length,open:$('modal').open})")
        chk(r['open'] and r['view'] == 'movimientos' and 'Categoría' in r['title'] and r2 == {'n': 3, 'otro': 'otros', 'rule': 1, 'open': False}, 'Deslizar un movimiento cambia su categoría', f'Gesto de categoría: {r} {r2}')
        chk(r['det'] and r['top'] < 844, 'Lista de movimientos visible sin bajar en móvil', f'Movimientos móvil: {r}')
        r = await pg.evaluate("""()=>{const acc=(n)=>{const a=[];for(let i=0;i<n;i++)a.push({id:'x'+i,acc:'z',date:addDays('2026-11-01',-(i%400)),desc:'PAGO REPETIDO SL',amount:-5,bal:i,src:'csv',extId:i%97===0?'e'+(i%194):''});return a};
          const slow=l=>{const g=[...l].sort((a,b)=>a.date.localeCompare(b.date)),u=new Set(),o=[];for(let i=0;i<g.length;i++){if(u.has(g[i].id))continue;for(let j=i+1;j<g.length;j++){if(u.has(g[j].id))continue;if(txIsLikelySettlementDup(g[i],g[j])){const[k,d]=pickKeeperTx(g[i],g[j]);u.add(d.id);o.push(k.id+'>'+d.id);if(d.id===g[i].id)break}}}return o.length};
          const l=acc(1200);l.push({id:'d1',acc:'z',date:'2026-10-31',desc:'CAFE BAR SOL',amount:-3,bal:null,src:'enablebanking'},{id:'d2',acc:'z',date:'2026-11-02',desc:'CAFE BAR SOL',amount:-3,bal:null,src:'enablebanking'});
          const t=performance.now(),p=_findBankDuplicatePairsRaw(l),n=(Array.isArray(p)?p:p.pairs||p.dups||[...Object.values(p)][0]).length??0,ms=performance.now()-t;return {n,s:slow(l.slice(0,1200))+1,ms}}""")
        chk(r['n'] == r['s'] and r['n'] > 1 and r['ms'] < 400, 'Búsqueda de duplicados rápida y con el mismo resultado', f'Duplicados: {r}')
        r = await pg.evaluate("()=>{const a=state.stamps.settings?.theme||0,d=state.dirty||0;act('theme',document.body);act('hide',document.body);const o={t:(state.stamps.settings.theme||0)>a,h:state.stamps.settings.hide>0,d:state.dirty>d};act('hide',document.body);act('theme',document.body);return o}")
        chk(all(r.values()), 'Tema y ocultar importes se sincronizan', f'Sellos de ajustes: {r}')
        r = await pg.evaluate("""async()=>{const m=qrMatrix('https://ejemplo.github.io/Finanzas/#pair='+'a'.repeat(300));const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(m.map(r=>r.join('')).join('')));
          state.settings.worker='https://worker.test';state.settings.token='TOKEN-PRUEBA';state.settings.sync=randKey(32);go('ajustes');document.querySelector('[data-act="pair"][data-id="qr"]').click();
          const o={h:[...new Uint8Array(h)].slice(0,6).map(x=>x.toString(16).padStart(2,'0')).join(''),svg:!!document.querySelector('#modal .qr'),push:!!document.querySelector('[data-act="push"]'),tok:document.body.innerHTML.includes('TOKEN-PRUEBA')};
          $('modal').close();await new Promise(r=>setTimeout(r,100));o.wiped=!document.querySelector('#modal .qr');state.settings.worker='';state.settings.sync='';save(false);return o}""")
        chk(r['h'] == '8f1fc3fad57a' and r['svg'] and r['push'] and r['wiped'] and not r['tok'], 'Vincular con QR y panel de avisos', f'QR: {r}')
        # Deslizar 1:1 con la pestaña vecina a la vista; si se arrepiente, vuelve a su sitio
        r = await pg.evaluate("""async()=>{go('resumen');const el=document.querySelector('.mobile-hero .position-eyebrow'),x=()=>new DOMMatrix(getComputedStyle($('main')).transform).m41;
          const fire=(t,x)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:11,pointerType:'touch',isPrimary:true,clientX:x,clientY:120})),w=ms=>new Promise(r=>setTimeout(r,ms));
          await w(600);fire('pointerdown',330);fire('pointermove',310);fire('pointermove',200);const o={sigue:Math.round(x()),vecina:document.querySelector('main.vpane')?.dataset.v};
          await w(120);fire('pointermove',318);await w(120);fire('pointerup',318);o.queda=view;await w(450);o.x=x();o.sobran=document.querySelectorAll('main').length;
          fire('pointerdown',330);fire('pointermove',250);fire('pointermove',90);fire('pointerup',90);o.va=view;await w(450);o.main=$('main').dataset.v+$('main').className+document.querySelectorAll('main').length+$('main').inert;
          o.igual=$('main').querySelectorAll('.item').length===state.tx.length;return o}""")
        chk(r == {'sigue': -130, 'vecina': 'movimientos', 'queda': 'resumen', 'x': 0, 'sobran': 1, 'va': 'movimientos', 'main': 'movimientos1false', 'igual': True}, 'La pantalla sigue al dedo 1:1 y vuelve si te arrepientes', f'Deslizar 1:1: {r}')
        # Toques reales: el elemento tocado desaparece a mitad del gesto (precio nuevo) y la pantalla no se queda atascada
        cdp = await pg.context.new_cdp_session(pg)
        async def dedo(t, x=None, y=0): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
        await pg.evaluate("go('resumen')"); await pg.wait_for_timeout(600)
        y = await pg.evaluate("()=>{const r=document.querySelector('.mobile-hero [data-live-nw] .money').getBoundingClientRect();return r.top+r.height/2}")
        toca = await pg.evaluate("y=>!!document.elementFromPoint(90,y).closest('[data-live-nw]')", y)
        r = []
        for cambio in ("patchLiveDOM('BTC',50100,0,50000);flushLiveDOM()", "document.querySelectorAll('[data-live-nw]').forEach(e=>e.innerHTML=moneyBig(1))"):
            await dedo('touchStart', 90, y); await dedo('touchMove', 78, y); await dedo('touchMove', 60, y); await pg.evaluate(cambio)
            await dedo('touchMove', 50, y); await pg.wait_for_timeout(120); await dedo('touchMove', 88, y); await pg.wait_for_timeout(120); await dedo('touchEnd'); await pg.wait_for_timeout(500)
            r.append(await pg.evaluate("[view,document.querySelectorAll('main').length,$('main').style.transform,gesture===null]"))
        pinta = await pg.evaluate("async()=>{for(let i=0;i<300&&pendingLiveTicks.size;i++)await new Promise(requestAnimationFrame);return !pendingLiveTicks.size}")  # el precio aplazado acaba pintándose
        chk(toca and pinta and r == [['resumen', 1, '', True]] * 2, 'Un precio en directo a mitad del gesto no atasca la pantalla', f'Gesto con precio: {toca} {r}')
        # Guardado: solo se sella lo que cambia, se escribe enseguida, se deshace y los precios no rehacen lo ya calculado
        r = await pg.evaluate("""async()=>{const at=()=>JSON.parse(localStorage.caudal_v1),m=Object.fromEntries(state.tx.map(t=>[t.id,t._m]));change(()=>{state.tx[1].note='hola';state.tx=state.tx.filter(t=>t.id!=='t3');state.budgets.super=50});
          const o={sellos:state.tx.filter(t=>t._m!==m[t.id]).map(t=>t.id).join(),borrado:state.deleted.t3>0,mapa:state.stamps.budgets.super>0};await new Promise(r=>setTimeout(r,150));const d=at();o.disco=d.tx.length===3&&d.tx.some(t=>t.note==='hola');
          change(()=>{state.tx[0].note='x'});dispatchEvent(new Event('pagehide'));o.cierre=at().tx[0].note==='x';undo();undo();o.deshacer=state.tx.length===4&&!state.tx.some(t=>t.note)&&!state.budgets.super&&!state.deleted.t3;
          go('resumen');invalidatePriceCache();state.prices.BTC.eur=77000;beginCalcBatch();const a=viewHTML('resumen');endCalcBatch();invalidateCalcCache();beginCalcBatch();const b=viewHTML('resumen');endCalcBatch();o.calculo=a===b&&/7[.]700/.test(a.replace(/<[^>]+>/g,''));state.prices.BTC.eur=50000;save(false);
          render();const n=document.createElement('main');n.innerHTML=viewHTML('resumen');o.parche=n.innerHTML===$('main').innerHTML;return o}""")
        chk(r == {'sellos': 't1', 'borrado': True, 'mapa': True, 'disco': True, 'cierre': True, 'deshacer': True, 'calculo': True, 'parche': True}, 'Guardar, deshacer y recalcular dan lo mismo que antes', f'Guardado: {r}')
        # Guardado aplazado con el navegador siempre ocupado (nunca llega el tiempo libre): nada se queda sin escribir
        r = await pg.evaluate("""async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),at=()=>JSON.parse(localStorage.caudal_v1),o={},rq=window.requestIdleCallback,cq=window.cancelIdleCallback,rf=window.fetch,set=Storage.prototype.setItem;
          window.requestIdleCallback=()=>987654;window.cancelIdleCallback=()=>{};
          const precio=v=>{state.prices.PRUEBA={usd:v,eur:v,chg:0,ts:Date.now()};typeof saveQuiet==='function'?saveQuiet():saveDeferred(false)},enDisco=()=>at().prices.PRUEBA?.usd;
          await w(200);flushSave();precio(51001);await w(750);let visto=0;window.fetch=async()=>{visto=enDisco();return new Response('{}')};
          state.settings.worker='https://worker.test';await api('/x').catch(()=>{});state.settings.worker='';window.fetch=rf;o.red=visto===51001;
          precio(51002);await w(750);dispatchEvent(new Event('pagehide'));o.cierre=enDisco()===51002;
          precio(51003);await w(750);Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.visibilityState;o.oculta=enDisco()===51003;
          precio(51004);change(()=>{state.tx[0].note='ya'});precio(51005);await w(160);o.cambio=at().tx[0].note==='ya';undo();
          act('theme',document.body);precio(51006);await w(300);o.ajuste=at().settings.theme===state.settings.theme;act('theme',document.body);flushSave();
          let n=0;Storage.prototype.setItem=function(k,v){if(k===STORE)n++;return set.call(this,k,v)};change(()=>{state.tx[0].note='z'});persistState(true);await w(250);o.unaVez=n===1&&at().tx[0].note==='z';Storage.prototype.setItem=set;undo();
          window.requestIdleCallback=rq;window.cancelIdleCallback=cq;delete state.prices.PRUEBA;save(false);return o}""")
        chk(r and all(r.values()), 'Lo pendiente se guarda antes de usar la red, al cerrar y al ocultar, y los cambios del usuario no esperan', f'Guardado aplazado: {r}')
        # Listas e índices memorizados: mismo contenido y orden que recorriéndolo todo, también tras editar, borrar, importar o sincronizar
        r = await pg.evaluate("""()=>{const guarda=[state.tx,filt],o={},ids=a=>a.map(t=>t.id).join();
          state.tx=Array.from({length:240},(_,i)=>({id:'n'+i,acc:i%3?'b1':'k1',date:i%50===7?'2026':addDays('2026-11-20',-(i%40)),ord:i%4?undefined:i%5,desc:i%2?'CAFÉ PEÑA '+i%6:'Cafe\u0301 Pen\u0303a '+i%6,amount:i%7?-5:9,bal:null,cat:i%11?'otros':'interno',_m:1}));
          const lento=()=>state.tx.slice().sort(byDateDesc).filter(t=>(!filt.m||monthKey(t.date)===filt.m)&&(!filt.acc||t.acc===filt.acc)&&(!filt.type||(filt.type==='int'?isInternal(t):t.amount<0&&!isInternal(t)))&&(!filt.q||t.desc.toLowerCase().includes(filt.q)));
          const igual=()=>['','2026-11','2026-10','2026'].every(m=>['','b1','k1'].every(acc=>['','out','int'].every(type=>['','peña'].every(q=>{filt={q,m,cat:'',acc,type,day:''};return ids(filtered())===ids(lento())}))));
          save(false);o.inicial=igual();change(()=>{state.tx[3].date='2026-10-02';state.tx[4].acc='k1'});o.editar=igual();change(()=>{state.tx=state.tx.filter((t,i)=>i%9)});o.borrar=igual();
          change(()=>{state.tx.push({id:'imp',acc:'b1',date:'2026-11-20',desc:'PEÑA',amount:-1,cat:'otros'})});o.importar=igual()&&(filt={q:'',m:'2026-11',cat:'',acc:'',type:'',day:''},filtered().some(t=>t.id==='imp'));
          const rem=clone(state);rem.tx.push({id:'rem',acc:'b1',date:'2026-11-20',desc:'PEÑA',amount:-1,cat:'otros',_m:Date.now()+9});state=migrate(mergeStates(state,rem));invalidateCalcCache();o.sincronizar=igual()&&(filt={q:'',m:'2026-11',cat:'',acc:'',type:'',day:''},filtered().some(t=>t.id==='rem'));
          const d=(id,desc,date)=>({id,acc:'z',date,desc,amount:-12.35,bal:null,src:'enablebanking'});
          o.acentos=_findBankDuplicatePairsRaw([d('a','CAFÉ  PEÑA','2026-11-01'),d('b','Cafe\u0301 pen\u0303a','2026-11-02'),d('c','CAFE PENA..','2026-11-02'),d('e','OTRO SITIO','2026-11-02')]).pairs.length===2;
          [state.tx,filt]=guarda;undoStack.length=0;save(false);return o}""")
        chk(r and all(r.values()), 'Filtros y duplicados dan lo mismo que recorriendo todos los movimientos', f'Listas memorizadas: {r}')
        r = await pg.evaluate("async()=>{go('resumen');render();for(let i=0;i<40&&!panes.movimientos;i++)await new Promise(r=>setTimeout(r,100));return !!panes.movimientos}")
        chk(r, 'La pestaña vecina está preparada antes del primer gesto', 'La pestaña vecina se construye a mitad del gesto')
        # Foto de Inicio: se pinta antes de cargar la app, respeta el modo privacidad y se borra con los datos
        r = await pg.evaluate("async()=>{state.settings.hide=true;save(false);go('cuentas');go('resumen');await new Promise(r=>setTimeout(r,900));return !!localStorage.finanzas_inicio&&!localStorage.finanzas_inicio.includes('TOKEN')}")
        await pg.goto('about:blank'); await pg.add_init_script("new MutationObserver((l,o)=>{if(document.querySelector('#main .position-value')){window.__pronto={sinApp:document.body.dataset.ready!=='true'&&typeof render==='undefined',oculto:document.body.classList.contains('hide-amounts')};o.disconnect()}}).observe(document,{subtree:true,childList:true})")
        await pg.goto(base + 'index.html'); await pg.wait_for_selector("body[data-ready=true]", state='attached')
        r2 = await pg.evaluate("()=>{const o={...window.__pronto,val:!!document.querySelector('#main [data-live-nw]')};state.settings.hide=false;save(false);render();return o}")
        chk(r and r2 == {'sinApp': True, 'oculto': True, 'val': True}, 'Inicio se pinta al instante al abrir y respeta la privacidad', f'Foto de Inicio: {r} {r2}')
        await pg.set_viewport_size({'width': 1300, 'height': 900})
        r = await pg.evaluate("()=>{go('cuentas');state.prices.BTC={usd:60000,eur:60000,chg:0,ts:Date.now()};invalidateCalcCache();patchLiveDOM('BTC',60000,0,50000);flushLiveDOM();const els=[...document.querySelectorAll('[data-live-acc=\"k1\"]')].map(e=>e.textContent.replace(/[^0-9]/g,''));return {n:els.length,els}}")
        chk(r['n'] >= 2 and r['els'] and all(x == '6000' for x in r['els']), 'Saldos por cuenta al ritmo de los precios en directo', f'Saldos en directo: {r}')
        await pg.set_viewport_size({'width': 390, 'height': 844})
        await pg.evaluate("go('inversiones')"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("({btn:[...document.querySelectorAll('#main button')].some(b=>/Cargar velas/.test(b.textContent)),tried:!!ohlcvTry['BTC|'+chartInterval]})")
        chk(not r['btn'] and r['tried'], 'Las velas se piden solas', f'Velas: {r}')
        # Compartir un extracto desde otra app y copia sin conexión siempre al día
        await pg.evaluate("async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;for(let i=0;i<50&&!navigator.serviceWorker.controller;i++)await new Promise(r=>setTimeout(r,100))}")
        await pg.evaluate("async()=>{const c=await caches.open((await caches.keys()).find(k=>k.startsWith('finanzas-')));await c.put('index.html',new Response('VIEJO'))}")
        await pg.goto(base + 'index.html?r=1'); await pg.wait_for_selector("body[data-ready=true]", state='attached'); await pg.wait_for_timeout(500)
        chk(await pg.evaluate("async()=>!(await (await caches.match('index.html')).text()).startsWith('VIEJO')"), 'La copia sin conexión se renueva al abrir', 'El Service Worker no renueva index.html')
        import base64
        x = base64.b64encode((ROOT / 'tests' / 'santander_ejemplo.xlsx').read_bytes()).decode()
        await pg.evaluate("""x=>{const f=document.createElement('form'),i=document.createElement('input'),d=new DataTransfer();f.method='POST';f.action='share';f.enctype='multipart/form-data';i.type='file';i.name='files';
          d.items.add(new File([Uint8Array.from(atob(x),c=>c.charCodeAt(0))],'extracto ñ.xlsx'));i.files=d.files;f.append(i);document.body.append(f);setTimeout(()=>f.submit(),50)}""", x)
        await pg.wait_for_timeout(1500); await pg.wait_for_selector("body[data-ready=true]", state='attached'); await pg.wait_for_timeout(700)
        r2 = await pg.evaluate("async()=>({imp:!!$('imp-ok'),left:await caches.has('compartido-finanzas'),hash:location.hash})")
        chk(r2 == {'imp': True, 'left': False, 'hash': ''}, 'Compartir un extracto abre el importador', f'Compartir: {r2}')
        r = await pg.evaluate("""async()=>{const mk=s=>{const o=defaults();o.snaps=s;return o},J=JSON.stringify;
          const same=(x,y)=>{const a=mergeStates(mk(x),mk(y)).snaps['2026-11-01'],b=mergeStates(mk(y),mk(x)).snaps['2026-11-01'];return J(a)===J(b)&&a.total};
          return [same({'2026-11-01':{total:100,_m:5}},{'2026-11-01':{total:200,_m:9}}),same({'2026-11-01':{total:300,bank:1}},{'2026-11-01':{total:200}}),same({'2026-11-01':{total:100}},{'2026-11-01':{total:200}})]}""")
        chk(r == [200, 300, 200], 'El historial de patrimonio queda igual en los dos dispositivos', f'Historial: {r}')
        await pg.evaluate("()=>{state.accounts=[{id:'b1',name:'Banco',kind:'bank',currency:'EUR',manualBal:10,_m:1}];state.tx=[{id:'q',acc:'b1',date:today(),desc:'ORIGINAL',amount:-1,cat:'otros',_m:1}];persistState();for(let i=1;i<=9;i++)localStorage.setItem('caudal_backup_'+addDays(today(),-i),JSON.stringify({created:Date.now()-i*864e5,version:'v12',data:{...syncPayload(),marca:i}}))}")
        await pg.goto('about:blank'); await pg.goto(base + 'index.html'); await pg.wait_for_selector("body[data-ready=true]", state='attached')
        r = await pg.evaluate("""async()=>{await _bkReady;await autoBackup(true);const i=backupInfo(),old=bkOldKeys().length,y=JSON.parse(await bkRun('readonly',s=>s.get(addDays(today(),-1)))).data.marca;
          const n=(await bkRun('readonly',s=>s.getAllKeys())).length;state.tx=[];window.confirm=()=>true;await restoreAutomaticBackup();const back=state.tx.map(t=>t.desc).join();
          const real=indexedDB.open;IDBFactory.prototype.open=()=>{throw Error('no')};await autoBackup(true);const fb=bkOldKeys().length;IDBFactory.prototype.open=real;
          return {last:i.last===today(),count:i.count,old,y,n,back,fb}}""")
        chk(r == {'last': True, 'count': 7, 'old': 0, 'y': 1, 'n': 7, 'back': 'ORIGINAL', 'fb': 1}, 'Copias automáticas trasladadas, recuperables y con respaldo', f'Copias: {r}')
        chk(not errs, 'Interacciones sin errores', 'Errores: ' + '; '.join(errs)[:300])
        await b.close()
    return out

async def main():
    static_checks()
    extra = asyncio.create_task(interaction_checks())
    try: await browser_checks()
    except ModuleNotFoundError: fail('Falta Playwright')
    except Exception as e: fail('Error: ' + str(e).split('\n')[0][:300])
    print('9. Gestos, QR, avisos, velas y compartir')
    try:
        for good, msg in await extra: (ok if good else fail)(msg)
    except Exception as e: fail('Error: ' + str(e).split('\n')[0][:300])
    print('10. Corrección de los números')
    try:
        from correccion import correction_checks
        for good, msg in await correction_checks(): (ok if good else fail)(msg)
    except Exception as e: fail('Error: ' + str(e).split('\n')[0][:300])
    print()
    if FAILS: print(f'FALLOS ({len(FAILS)}):'); [print(' -', f) for f in FAILS]; sys.exit(1)
    print('TODO OK')
asyncio.run(main())
