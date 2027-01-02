# Corrección de los números que ve el usuario (año nuevo, rentabilidad, importadores y sincronización).
# La llama tests/smoke.py; también se puede ejecutar sola: python tests/correccion.py. Solo datos inventados, sin red.
import asyncio, functools, http.server, os, re, sys, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Se ejecuta antes de cada caso: estado limpio, 1 de enero de 2027, EUR/USD a 1,10 y BTC a 50.000 €
PREP = """()=>{clearTimeout(syncTimer);clearTimeout(syncRetryTimer);state=defaults();undoStack.length=0;invalidateCalcCache();resetWorkerRoute();
  state.prices={EURUSD:{rate:1.1,ts:Date.now()},BTC:{usd:55000,eur:50000,chg:0,ts:Date.now()}};
  state.accounts=[{id:'b1',name:'Banco',kind:'bank',inst:'Santander',currency:'EUR',manualBal:0,_m:1},{id:'k1',name:'Exchange',kind:'exchange',inst:'Kraken',api:'kraken',currency:'EUR',_m:1}];
  window.T=(id,date,desc,amount,cat='otros',x={})=>({id,acc:'b1',date,desc,amount,bal:null,cat,_m:1,...x});
  window.L=(id,t,asset,change,kind,ref,x={})=>({id,acc:'k1',t,asset,change,kind,ref,_m:1,...x});
  window.near=(a,b,e=.01)=>Math.abs(a-b)<e;
  window.imp=(rows)=>{openImport(rows,detect(rows),'prueba.csv');$('imp-ok').click()};
  window.EB=(tx,bal=100)=>{window.__api=async()=>({accounts:[{uid:'u1',bal,currency:'EUR',tx,warnings:[]}],errors:[]})};
  window.fetch=async(u,o)=>{const j=await window.__api(String(u),o);return new Response(JSON.stringify(j))};
  window.__api=async()=>({});
}"""

CASES = [
 # --- Año nuevo ---
 ('Año nuevo: mes, comparación con diciembre y cargos en orden', """()=>{state.tx=[T('a','2026-12-01','MERCADONA',-100,'super'),T('b','2026-12-20','MERCADONA',-200,'super'),T('c','2027-01-01','MERCADONA',-7,'super')];
   const p=pace();return near(monthTotals().exp,7)&&near(monthTotals(monthAdd(monthKey(today()),-1)).exp,300)&&p.now===7&&p.prev===100&&topTx(1)[0].id==='c'&&lastMonths(3).join()==='2026-11,2026-12,2027-01'}"""),
 ('El día 1, un ingreso pequeño no borra la nómina esperada de «Puedes gastar hoy»', """()=>{state.accounts[0].manualBal=3000;state.tx=[T('n','2026-12-28','NOMINA EMPRESA',1500,'nomina')];const antes=safeToSpend().per;
   state.tx.push(T('z','2027-01-01','BIZUM DE ANA',5,'bizum_in'));return antes>40&&safeToSpend().per>=antes}"""),
 ('La reserva de meses no promedia enero recién empezado', """()=>{state.accounts[0].manualBal=5000;state.tx=[1,2,3,4].map(i=>T('d'+i,'2026-12-0'+i,'TIENDA '+i,-300,'super'));state.tx.push(T('e','2027-01-01','CAFE',-10,'restaurantes'));return near(avgMonthlyExpense(),1200)}"""),
 ('Una suscripción dada de baja hace meses no sigue como cargo previsto', """()=>{state.tx=['01','02','03'].map(m=>T('s'+m,'2026-'+m+'-05','NETFLIX',-20,'suscripciones'));state.tx.push(T('u','2026-12-31','MERCADONA',-1,'super'));return upcoming(31).length===0&&forecast().fixed===0}"""),
 ('Un cargo mensual conserva su día al cambiar de año', """()=>{state.tx=['09','10','11','12'].map(m=>T('s'+m,'2026-'+m+'-01','NETFLIX',-20,'suscripciones'));state.tx.push(...['08','10','12'].map(m=>T('q'+m,'2026-'+m+'-31','GIMNASIO',-30,'deporte')));
   const u=upcoming(31);return u.find(x=>x.name==='NETFLIX')?.next==='2027-01-01'}"""),
 ('Una nómina de hace más de un año no se suma a la previsión', """()=>{state.tx=[T('n','2025-06-28','NOMINA ANTIGUA',1500,'nomina'),T('u','2026-12-31','MERCADONA',-1,'super')];return forecast().salary===0}"""),
 # --- Rentabilidad ---
 ('Un activo sin precio no cuenta como pérdida total', """()=>{state.ledger=[L('1','2026-01-01 10:00:00','EUR',-1000,'trade','x'),L('2','2026-01-01 10:00:00','RARO',10,'trade','x')];const i=investmentSummary();return i.gain===0&&i.cost===0}"""),
 ('Compra apuntada sin euros: coste desconocido, no ganancia', """()=>{state.ledger=[L('1','2026-01-01 10:00:00','BTC',0.1,'trade','x'),L('2','2026-01-01 10:00:00','EUR',0,'trade','x')];return investmentSummary().gain===0}"""),
 ('EURC vale 1 €, no 1 $', """()=>{state.prices.EURC={usd:1,eur:1/1.1,chg:0,ts:1};state.ledger=[L('1','2026-01-01 10:00:00','EURC',100,'deposit','x')];return near(netWorth().total,100)}"""),
 ('Acciones en francos y libras se pasan a euros con su cambio', """async()=>{state.settings.worker='https://worker.test';state.assets={NESN:{cls:'stock',yahoo:'NESN.SW'},VOD:{cls:'stock',yahoo:'VOD.L'}};state.ledger=[L('1','2026-01-01 10:00:00','NESN',1,'deposit','x'),L('2','2026-01-01 10:00:00','VOD',100,'deposit','y')];
   window.__api=async u=>{const q=new URL(u).searchParams.get('yahoo').split(','),all={'NESN.SW':{price:95,cur:'CHF'},'VOD.L':{price:85,cur:'GBp'},'EURCHF=X':{price:.95,cur:'CHF'},'EURGBP=X':{price:.85,cur:'GBP'}};return {eurusd:1.1,crypto:{},yahoo:Object.fromEntries(q.map(k=>[k,all[k]||null]))}};
   await refreshPrices(true);return near(state.prices.NESN?.eur,100)&&near(state.prices.VOD?.eur,1)}"""),
 ('Vender por dólares es venta a moneda fiat y descuenta la comisión', """()=>{const h='2026-06-01T10';state.hist={['BTC|'+h]:50000,['USD|'+h]:.9};state.ledger=[L('1','2026-01-01 10:00:00','EUR',-4000,'trade','x'),L('2','2026-01-01 10:00:00','BTC',.1,'trade','x'),
   L('3','2026-06-01 10:00:00','BTC',-.1,'trade','y'),L('4','2026-06-01 10:00:00','USD',5555.56,'trade','y'),L('5','2026-06-01 10:00:00','USD',-10,'fee','y')];const s=taxSummary('2026').disp[0];return s.contra==='fiat'&&near(s.gain,991,.1)}"""),
 ('Venta parcial, comisión y traspaso entre cuentas', """()=>{state.accounts.push({id:'k2',name:'Otro',kind:'exchange',_m:1});state.ledger=[L('1','2026-01-01 10:00:00','EUR',-4000,'trade','x'),L('2','2026-01-01 10:00:00','EUR',-10,'fee','x'),L('3','2026-01-01 10:00:00','BTC',.1,'trade','x'),
   L('4','2026-02-01 10:00:00','BTC',-.05,'trade','y'),L('5','2026-02-01 10:00:00','EUR',2500,'trade','y'),L('6','2026-03-01 10:00:00','BTC',-.05,'withdraw','w'),L('7','2026-03-01 11:00:00','BTC',.05,'deposit','d',{acc:'k2'})];
   const i=investmentSummary();return near(taxSummary('2026').gain,495)&&near(costBasis().BTC.cost,2005)&&near(costBasis().BTC.qty,.05,1e-9)}"""),
 ('El Plan valora un derivado en euros sin aplicar dos veces el cambio', """()=>{state.derivs=[{id:'d',instr:'BTCEUR',markSym:'BTC',side:'long',size:1,entry:45000,lev:5,margin:9000,quote:'EUR'}];const s=computeStrategyState(),r=s.byAsset.BTC;return near(r.grossUsd,55000,1)}"""),
 # --- Importadores ---
 ('Extracto con miles «1.500» y signo +', """()=>{imp([['Fecha','Concepto','Importe','Saldo'],['02/01/2027','ALQUILER','-1.500','8.500'],['01/01/2027','INGRESO','+1.234,56','10.000'],['31/12/2026','CAFE','-1,50','8.765,44']]);
   const a=Object.fromEntries(state.tx.map(t=>[t.desc,t]));return a.ALQUILER?.amount===-1500&&a.ALQUILER.date==='2027-01-02'&&a.ALQUILER.bal===8500&&a.INGRESO?.amount===1234.56&&a.CAFE?.amount===-1.5}"""),
 ('Apuntar «1.500» a mano guarda mil quinientos euros', """()=>{quickAdd();$('q-amt').value='1.500';if($('q-desc'))$('q-desc').value='PRUEBA';document.querySelector('[data-act="q-save"]').click();return Math.abs(state.tx[0]?.amount)===1500}"""),
 ('Dos cafés idénticos el mismo día se importan; repetir el archivo no duplica', """()=>{const f=[['Fecha','Concepto','Importe'],['30/12/2026','CAFE',-1.5],['30/12/2026','CAFE',-1.5],['29/12/2026','PAN',-1]];imp(f);const n=state.tx.length;imp(f);imp([f[0],...f.slice(1,3),['31/12/2026','CAFE',-1.5]]);return n===3&&state.tx.length===4}"""),
 ('Dos ejecuciones idénticas de Binance en el mismo segundo', """()=>{const r=['1','2026-12-31 10:00:00','Spot','Transaction Buy','BTC','0.001',''],f=[['User_ID','UTC_Time','Account','Operation','Coin','Change','Remark'],r,r];imp(f);const n=state.ledger.length;imp(f);return n===2&&state.ledger.length===2}"""),
 ('Kraken: la fila provisional repetida no duplica el depósito', """()=>{const f=[['txid','refid','time','type','subtype','aclass','asset','amount','fee','balance'],['','R1','2026-12-31 10:00:00','deposit','','currency','ZEUR','500','0',''],['L1','R1','2026-12-31 10:00:00','deposit','','currency','ZEUR','500','0','500']];imp(f);return state.ledger.length===1}"""),
 ('Extracto de más antiguo a más nuevo: el saldo es el del último movimiento', """()=>{imp([['Fecha','Concepto','Importe','Saldo'],['30/12/2026','A',-10,90],['31/12/2026','B',-20,70],['31/12/2026','C',-30,40]]);const a=state.accounts.find(x=>x.id===state.tx[0].acc);return bankBalance(a)===40}"""),
 ('Extracto de un solo día en orden ascendente', """()=>{imp([['Fecha','Concepto','Importe','Saldo'],['31/12/2026','B',-20,70],['31/12/2026','C',-30,40]]);return bankBalance(accById(state.tx[0].acc))===40}"""),
 ('Kraken API: mover a Earn no es una recompensa, y se corrige lo ya importado', """async()=>{state.settings.worker='https://worker.test';const r=(t,c,s)=>({t,asset:'ETH',change:c,kind:'reward',ref:'kr|'+s+t,note:'earn · '+s});window.__api=async()=>({rows:[r('2026-05-01 10:00:00',-1,'allocation'),r('2026-05-01 10:00:01',1,'allocation'),r('2026-05-02 10:00:00',.01,'reward')]});
   state.ledger=[L('v','2026-05-01 10:00:01','ETH',1,'reward','kr|allocation2026-05-01 10:00:01',{note:'earn · allocation'})];await syncExchangeHistory('kraken');return state.ledger.length===3&&state.ledger.filter(l=>l.kind==='reward').length===1}"""),
 # --- Sincronización ---
 ('Banco: dos cargos iguales con identificador distinto se conservan', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';const m=(id,date)=>({id,date,desc:'METRO MADRID',amount:-1.5,bal:null});EB([m('e1','2026-12-30'),m('e2','2026-12-30'),m('e3','2026-12-31')]);
   await syncConnectedBanks(true);const n=state.tx.length;await syncConnectedBanks(true);return n===3&&state.tx.length===3}"""),
 ('Sincronizar no fusiona dos cargos iguales legítimos', """async()=>{const E=x=>({src:'enablebanking',extId:x});Object.assign(state.settings,{worker:'https://worker.test',sync:randKey(32)});state.tx=[T('a1','2026-12-30','METRO MADRID',-1.5,'transporte',E('e1')),T('a2','2026-12-30','METRO MADRID',-1.5,'transporte',E('e2'))];
   const r=clone(syncPayload());r.tx.forEach((t,i)=>{t.id='b'+i});const data=await encrypt(r);window.__api=async(u,o)=>o?.method==='PUT'?{ok:true}:{updated:Date.now(),data};await syncNow();return syncState==='ok'&&state.tx.length===2&&new Set(state.tx.map(t=>t.extId)).size===2}"""),
 ('Banco: los cargos iguales antiguos no desaparecen cuando el banco deja de enviarlos', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';const E=x=>({src:'enablebanking',extId:x});state.tx=[T('a','2026-09-30','METRO MADRID',-1.5,'transporte',E('e1')),T('b','2026-09-30','METRO MADRID',-1.5,'transporte',E('e2')),T('c','2026-10-01','METRO MADRID',-1.5,'transporte',E('e3'))];
   EB([{id:'e9',date:'2026-12-30',desc:'PANADERIA',amount:-2,bal:null}]);await syncConnectedBanks(true);return state.tx.length===4}"""),
 ('Limpiar duplicados no propone borrar dos cargos del mismo día con identificador distinto', """()=>{const E=x=>({src:'enablebanking',extId:x});state.tx=[T('a1','2026-12-30','METRO MADRID',-1.5,'transporte',E('e1')),T('a2','2026-12-30','METRO MADRID',-1.5,'transporte',E('e2'))];return findBankDuplicatePairs(state.tx).pairs.length===0}"""),
 ('Banco: un provisional que cambia de fecha sigue sin duplicarse', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';state.tx=[T('p','2026-12-28','COMPRA TIENDA',-9,'otros',{src:'enablebanking',extId:'prov'})];EB([{id:'fin',date:'2026-12-30',desc:'COMPRA TIENDA',amount:-9,bal:null}]);await syncConnectedBanks(true);return state.tx.length===1}"""),
 ('Banco: una respuesta lenta y antigua no pisa el saldo nuevo', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';const real=Date.now;let now=real(),soltar;Date.now=()=>now;const r=bal=>({accounts:[{uid:'u1',bal,currency:'EUR',tx:[],warnings:[]}],errors:[]});
   try{window.__api=()=>new Promise(k=>soltar=()=>k(r(100)));const vieja=syncConnectedBanks(true);await new Promise(k=>setTimeout(k,20));now+=5000;window.__api=async()=>r(250);await syncConnectedBanks(true);now+=5000;soltar();await vieja;return bankBalance(state.accounts[0])===250}finally{Date.now=real}}"""),
 ('Móvil y PC bajan el mismo movimiento: queda uno y es el mismo en los dos', """async()=>{const e={src:'enablebanking',extId:'x1'},a=clone(state),b=clone(state);a.tx=[T('tA','2027-01-01','LUZ',-50,'hogar',e)];b.tx=[T('tB','2027-01-01','LUZ',-50,'hogar',e)];
   const una=(l,r)=>{const s=migrate(mergeStates(l,r));dedupeBankTransactions(s,{sameExt:true});return s};const s1=una(a,b),s2=una(b,a),f=mergeStates(s1,s2);return s1.tx.length===1&&s1.tx[0].id===s2.tx[0].id&&f.tx.length===1}"""),
 ('Al sincronizar dispositivos, el gasto repetido no llega a la pantalla', """async()=>{const e={src:'enablebanking',extId:'x1'};Object.assign(state.settings,{worker:'https://worker.test',sync:randKey(32)});state.tx=[T('tA','2027-01-01','LUZ',-50,'hogar',e)];const r=clone(syncPayload());r.tx[0].id='tB';const data=await encrypt(r);
   window.__api=async(u,o)=>o?.method==='PUT'?{ok:true}:{updated:Date.now(),data};await syncNow();return syncState==='ok'&&near(monthTotals().exp,50)}"""),
 ('Deshacer no borra lo que llegó después ni devuelve el saldo antiguo', """()=>{state.accounts[0].ebUid='u1';state.apiBal={b1:{ts:1,assets:{EUR:100}}};state.tx=[T('a','2026-12-30','A',-1),T('c','2026-12-30','C',-1)];change(()=>{state.tx[0].cat='ocio';state.tx=state.tx.filter(t=>t.id!=='c')});
   state.tx.push(T('nuevo','2027-01-01','LLEGA DEL PC',-5,'otros',{_m:Date.now()}));state.apiBal.b1={ts:2,assets:{EUR:95}};undo();const n=state.tx.map(t=>t.id).sort().join();return n==='a,c,nuevo'&&state.tx.find(t=>t.id==='a').cat==='otros'&&!state.deleted.nuevo&&!state.deleted.c&&bankBalance(state.accounts[0])===95}"""),
 ('Deshacer algo ya subido vuelve a subirse', """()=>{state.tx=[T('a','2026-12-30','A',-1)];change(()=>{state.tx[0].cat='ocio'});state.settings.pushed=state.dirty;undo();return state.dirty!==state.settings.pushed}"""),
 ('Deshacer una copia restaurada devuelve todo lo anterior', """()=>{state.tx=[T('a','2026-12-30','A',-1)];state.snaps={'2026-12-30':{total:7}};state.budgets={super:9};const o=defaults();o.accounts=[{id:'z',name:'Z',kind:'bank'}];importBackup(o);$('bk-ok').click();const mid=state.tx.length===0&&!!accById('z');undo();return mid&&state.tx.length===1&&state.accounts.length===2&&state.snaps['2026-12-30']?.total===7&&state.budgets.super===9}"""),
 ('Mezcla: gana lo último, lo borrado no vuelve y el saldo más reciente se queda', """()=>{const a=clone(state),b=clone(state);a.tx=[T('1','2026-12-31','X',-1,'ocio',{_m:5})];a.deleted={2:9};a.apiBal={b1:{ts:5,assets:{EUR:10}}};b.tx=[T('1','2026-12-31','X',-1,'super',{_m:7}),T('2','2026-12-31','Y',-1,'otros',{_m:3})];b.apiBal={b1:{ts:3,assets:{EUR:99}}};
   return [mergeStates(a,b),mergeStates(b,a)].every(m=>m.tx.length===1&&m.tx[0].cat==='super'&&m.apiBal.b1.assets.EUR===10)}"""),
 ('Almacenamiento lleno: avisa y conserva los datos en pantalla', """()=>{state.tx=[T('a','2026-12-30','A',-1)];const set=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('lleno','QuotaExceededError')};let r;try{r=persistState()}finally{Storage.prototype.setItem=set}return r===false&&/navegador está lleno/.test($('toast-text').textContent)&&state.tx.length===1}"""),
 # --- Regresiones corregidas ---
 ('Banco: un movimiento borrado no vuelve al sincronizar; Deshacer quita la marca y no bloquea gemelos', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';const m=(id,d='2026-12-30')=>({id,date:d,desc:'METRO MADRID',amount:-1.5,bal:null});
   EB([m('e1'),m('e2'),{id:'',date:'2026-12-29',desc:'SIN ID',amount:-3,bal:null}]);await syncConnectedBanks(true);const id1=state.tx.find(t=>t.extId==='e1').id,idNo=state.tx.find(t=>!t.extId).id;
   change(()=>{state.tx=state.tx.filter(t=>t.id!==id1&&t.id!==idNo)});await syncConnectedBanks(true);
   const trasBorrar=state.tx.length===1&&state.tx[0].extId==='e2';
   const rem=clone(state);rem.tx=[T('otro','2026-12-30','METRO MADRID',-1.5,'transporte',{src:'enablebanking',extId:'e1',_m:1})];
   const mez=mergeStates(state,rem).tx.length===1;
   undo();const trasUndo=state.tx.length===3&&!Object.keys(state.deleted).some(k=>k.startsWith('eb'));
   return trasBorrar&&mez&&trasUndo}"""),
 ('Cuenta en USD convierte con EURUSD; sin cambio queda fuera con aviso y se muestra en $', """()=>{state.accounts.push({id:'u1',name:'Banco USD',kind:'bank',currency:'USD',manualBal:0,_m:1});
   state.tx=[T('e','2027-01-01','PAN',-10,'super'),T('u','2027-01-01','CAFE',-11,'restaurantes',{acc:'u1'}),T('i','2027-01-01','PAGO',110,'nomina',{acc:'u1'})];
   const conFx=monthTotals(),enMoneda=txItem(state.tx[1]).includes('$');
   delete state.prices.EURUSD;invalidateCalcCache();const sinFx=monthTotals();
   return near(conFx.exp,20)&&near(conFx.inc,100)&&near(conFx.byCat.restaurantes,10)&&enMoneda&&near(sinFx.exp,10)&&sinFx.inc===0&&sinFx.noFx>0}"""),
 ('Media 3 meses divide entre los meses con datos, no siempre entre 3', """()=>{state.tx=[T('a','2026-12-10','MERCADONA',-300,'super')];const h=vGoalsDesktop();return h.includes('media 300 €')}"""),
 ('Día 1 compara con los mismos días del mes anterior, no con todo el mes', """()=>{state.tx=[T('a','2026-12-01','MERCADONA',-100,'super'),T('b','2026-12-20','MERCADONA',-200,'super'),T('c','2027-01-01','MERCADONA',-50,'super')];
   filt={q:'',cat:'',acc:'',type:'',m:'2027-01'};const c=buildMovsContext(),cmp=svgCompare('2027-01');
   return near(c.prevExp,100)&&/[−-]50\\s*%/.test(cmp)}"""),
 ('Impuestos usan fecha local y no UTC', """()=>{state.ledger=[L('1','2026-06-01 10:00:00','EUR',-4000,'trade','x'),L('2','2026-06-01 10:00:00','BTC',.1,'trade','x'),
   L('3','2026-12-31 23:30:00','BTC',-.1,'trade','y'),L('4','2026-12-31 23:30:00','EUR',5000,'trade','y')];
   const s26=taxSummary('2026'),s27=taxSummary('2027');return s26.disp.length===0&&s27.disp.length===1&&s27.disp[0].d==='2027-01-01'}"""),
 ('Juntar duplicados conserva la categoría editada más reciente (_m mayor)', """()=>{const e={src:'enablebanking',extId:'x1'};
   state.tx=[T('a','2026-12-30','COMPRA',-10,'super',{...e,bal:90,_m:10}),T('b','2026-12-30','COMPRA',-10,'ocio',{...e,_m:50})];
   dedupeBankTransactions(state,{sameExt:true});return state.tx.length===1&&state.tx[0].cat==='ocio'}"""),
 # --- Divisas, devoluciones, conexión y varias ventanas ---
 ('La devolución de una compra con su categoría de gasto cuenta en el mes, en el día y en Movimientos', """()=>{state.tx=[T('a','2027-01-01','TIENDA',-80,'compras'),T('b','2027-01-01','TIENDA',50,'compras')];filt={q:'',cat:'',acc:'',type:'',m:'2027-01',day:''};const m=monthTotals();return near(m.save,-30)&&m.exp===80&&dailyFlow('2027-01')['2027-01-01'].inc===50&&buildMovsContext().inc===50}"""),
 ('La previsión y el aviso de saldo bajo pasan los dólares a euros', """()=>{state.accounts.push({id:'u1',name:'Banco USD',kind:'bank',currency:'USD',manualBal:0,_m:1});state.accounts[0].manualBal=1000;
   state.tx=[T('n','2026-12-28','NOMINA',1100,'nomina',{acc:'u1'}),...['10','11','12'].map(m=>T('s'+m,'2026-'+m+'-15','NETFLIX',-11,'suscripciones',{acc:'u1'}))];state.accounts[2].manualBal=33-1100+105;
   const f=forecast();return near(f.bal,1000+105/1.1)&&near(f.fixed,10)&&near(f.salary,1000)&&near(Object.values(bankHistory(5)).at(-1),1000+105/1.1)&&alerts().some(a=>a.id.startsWith('low|u1'))}"""),
 ('Revolut con dos divisas: cada una en su cuenta, y reimportar no duplica y recoloca lo antiguo', """()=>{const f=[['Type','Product','Started Date','Completed Date','Description','Amount','Fee','Currency','State','Balance'],['CARD','Current','2026-12-30 10:00:00','2026-12-30 10:00:00','PAN','-10','0','EUR','COMPLETED','90'],['CARD','Current','2026-12-31 10:00:00','2026-12-31 10:00:00','HOTEL','-110','0','USD','COMPLETED','220']];
   state.accounts.push({id:'r',name:'Revolut',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'EUR',_m:1});state.tx=[T('v','2026-12-31','HOTEL',-110,'otros',{acc:'r',bal:220,src:'viejo.csv'})];
   imp(f);imp(f);const us=state.accounts.filter(a=>a.currency==='USD');return us.length===1&&state.tx.length===2&&state.tx.find(t=>t.id==='v').acc===us[0].id&&bankBalance(accById('r'))===90&&near(netWorth().total,290)}"""),
 ('Un intento fallido sin servidor no retrasa el siguiente', """async()=>{state.settings.worker='https://worker.test';window.__api=async()=>{throw new TypeError('sin red')};state.apiTs=5;await syncBalances();const mal=state.apiTs===5;window.__api=async u=>u.includes('/balances')?{exchanges:{},errors:{}}:{};await syncBalances();return mal&&state.apiTs>5}"""),
 ('Sin conexión el banco no pierde su turno', """async()=>{state.settings.worker='https://worker.test';state.accounts[0].ebUid='u1';window.__api=async()=>{throw new TypeError('sin red')};Object.defineProperty(navigator,'onLine',{value:false,configurable:true});try{await syncConnectedBanks()}finally{delete navigator.onLine}const libre=!state.accounts[0].ebSyncAttemptTs;EB([],77);await syncConnectedBanks();return libre&&bankBalance(state.accounts[0])===77}"""),
 ('Restaurar una copia conserva el servidor de respaldo y queda pendiente de subir', """()=>{Object.assign(state.settings,{workerFallback:'https://respaldo.test',deviceId:'dev_mio',lastRemote:9,pushed:3});state.dirty=3;const o=defaults();o.dirty=2;o.accounts=[{id:'z',name:'Z',kind:'bank'}];importBackup(o);$('bk-ok').click();const s=state.settings;return s.workerFallback==='https://respaldo.test'&&s.deviceId==='dev_mio'&&s.lastRemote===9&&state.dirty!==s.pushed}"""),
 ('Revolut: un archivo solo en dólares recoloca lo antiguo de la cuenta en euros, sin duplicarlo', """()=>{state.accounts.push({id:'r',name:'Revolut',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'EUR',_m:1});state.tx=[T('v','2026-12-31','HOTEL',-110,'otros',{acc:'r',bal:220,src:'viejo.csv'})];imp([['Type','Product','Started Date','Completed Date','Description','Amount','Fee','Currency','State','Balance'],['CARD','Current','2026-12-31 10:00:00','2026-12-31 10:00:00','HOTEL','-110','0','USD','COMPLETED','220']]);return state.tx.length===1&&near(netWorth().total,200)}"""),
 ('Revolut: si ya hay una cuenta en dólares conectada al banco, el archivo no crea otra', """()=>{state.accounts.push({id:'r',name:'Revolut',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'EUR',_m:1});state.accounts.push({id:'eu',name:'Revolut dolares',kind:'bank',inst:'Revolut',currency:'USD',ebUid:'x',ebBal:220,_m:1});imp([['Type','Product','Started Date','Completed Date','Description','Amount','Fee','Currency','State','Balance'],['CARD','Current','2026-12-30 10:00:00','2026-12-30 10:00:00','PAN','-10','0','EUR','COMPLETED','90'],['CARD','Current','2026-12-31 10:00:00','2026-12-31 10:00:00','HOTEL','-110','0','USD','COMPLETED','220']]);return state.accounts.filter(a=>a.currency==='USD').length===1}"""),
 ('Revolut en euros conectado al banco: la cuenta en dólares del archivo no se borra al abrir', """()=>{state.accounts.push({id:'r',name:'Revolut',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'EUR',_m:1});Object.assign(accById('r'),{ebUid:'u9',ebBal:90});imp([['Type','Product','Started Date','Completed Date','Description','Amount','Fee','Currency','State','Balance'],['CARD','Current','2026-12-30 10:00:00','2026-12-30 10:00:00','PAN','-10','0','EUR','COMPLETED','90'],['CARD','Current','2026-12-31 10:00:00','2026-12-31 10:00:00','HOTEL','-110','0','USD','COMPLETED','220']]);reconcileEnableBankingAccounts();return state.accounts.some(a=>a.currency==='USD')&&state.tx.map(t=>t.desc).join()==='HOTEL'}"""),
 ('Conectar el banco en euros no ocupa la cuenta en dólares del archivo', """async()=>{state.settings.worker='https://worker.test';state.accounts=[{id:'s',name:'Revolut USD',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'USD',_m:1}];state.tx=[T('v','2026-12-31','HOTEL',-110,'otros',{acc:'s',bal:220,src:'v.csv'})];
   localStorage.setItem('eb_pending',JSON.stringify({state:'eb_z',aspspName:'Revolut',ts:Date.now()}));history.replaceState(null,'','?code=c&state=eb_z');window.__api=async u=>u.includes('/bank/session')?{accounts:[{uid:'e1',currency:'EUR',account_id:{iban:'LT601010012345678901'}}],session_id:'q'}:{accounts:[{uid:'e1',bal:50,currency:'EUR',tx:[],warnings:[]}],errors:[]};
   try{await handleBankCallback()}finally{history.replaceState(null,'',location.pathname)}return near(netWorth().total,250)&&state.tx.length===1}"""),
 ('Una cuenta en florines usa su cambio', """()=>{state.accounts.push({id:'r',name:'Revolut',kind:'bank',inst:'Revolut',fmt:'revolut',currency:'EUR',_m:1});imp([['Type','Product','Started Date','Completed Date','Description','Amount','Fee','Currency','State','Balance'],['CARD','Current','2026-12-31 10:00:00','2026-12-31 10:00:00','HOTEL','-110','0','HUF','COMPLETED','220']]);state.prices.EURHUF={rate:400,ts:1};invalidateCalcCache();return near(netWorth().total,.55)}"""),
]

# Dos ventanas abiertas a la vez, y una actualización que se queda a medias
SW_TEST = """async code=>{const run=async falla=>{const on={},puts=[];const c={add:async r=>{if(r.url.includes(falla))throw Error('red');puts.push(r.url)}};
  new Function('self','caches','location',code)({addEventListener:(t,f)=>on[t]=f,skipWaiting(){},clients:{}},{open:async()=>c},location);let p;on.install({waitUntil:x=>p=x});try{await p;return 'ok'}catch(e){return 'no'}};
  return [await run('js/app.js'),await run('icon-512'),await run('#nada')].join()}"""
TWO_TABS = [
 ('Dos ventanas: el gasto apuntado en una no lo borra la otra', "()=>{state.accounts=[{id:'b1',name:'B',kind:'bank',currency:'EUR',manualBal:0,_m:1}];state.tx=[];save(false)}",
  "()=>{change(()=>state.tx.push({id:'nuevo',acc:'b1',date:today(),desc:'CAFE',amount:-2,cat:'otros'}));state.settings.token='NUEVO';save(false)}",
  "()=>{save(false);const s=JSON.parse(localStorage.getItem(STORE));return s.tx.some(t=>t.id==='nuevo')&&s.settings.token==='NUEVO'&&s.dirty!==s.settings.pushed}"),
 ('Dos ventanas: lo borrado en una no vuelve desde la otra', None, "()=>{change(()=>{state.tx=[]});save(false)}", "()=>{save(false);return JSON.parse(localStorage.getItem(STORE)).tx.length===0}"),
 ('Dos ventanas que guardan a la vez: el disco acaba con lo de las dos', "()=>{state.accounts=[{id:'b1',name:'B',kind:'bank',currency:'EUR',manualBal:0,_m:1}];state.tx=[];save(false);change(()=>state.tx.push({id:'X',acc:'b1',date:today(),desc:'CAFE',amount:-2,cat:'otros'}));save(false)}",
  "async()=>{const s=JSON.parse(localStorage.getItem(STORE));s.tx=[{id:'Y',acc:'b1',date:'2027-01-01',desc:'PAN',amount:-1,cat:'otros',_m:Date.now()}];localStorage.setItem(STORE,JSON.stringify(s));await new Promise(k=>setTimeout(k,1200))}",
  "()=>JSON.parse(localStorage.getItem(STORE)).tx.map(t=>t.id).sort().join()==='X,Y'"),
]

async def correction_checks():
    from playwright.async_api import async_playwright
    out = []
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        pg = await (await b.new_context(viewport={'width': 1300, 'height': 900}, locale='es-ES', timezone_id='Europe/Madrid', service_workers='block')).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route(re.compile(r'^https://'), lambda r: r.abort())
        await pg.clock.set_fixed_time('2027-01-01T10:00:00+01:00')
        await pg.add_init_script('window.__NO_LIVE_WS__=true')
        await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); await pg.wait_for_selector('body[data-ready=true]', state='attached')
        for name, js in CASES:
            try:
                await pg.evaluate("()=>{if($('modal').open)$('modal').close()}"); await pg.evaluate(PREP)
                good = await pg.evaluate(js) is True; why = ''
            except Exception as e: good, why = False, ' · ' + str(e).split('\n')[0][:160]
            out.append((good, name + why))
        out.append((await pg.evaluate(SW_TEST, (ROOT / 'sw.js').read_text(encoding='utf-8')) == 'no,ok,ok', 'Una actualización descargada a medias no sustituye a la versión que funciona'))
        pg2 = await pg.context.new_page(); await pg2.route(re.compile(r'^https://'), lambda r: r.abort())
        await pg2.add_init_script('window.__NO_LIVE_WS__=true'); await pg2.goto(pg.url.split('#')[0]); await pg2.wait_for_selector('body[data-ready=true]', state='attached')
        await pg.evaluate(PREP)
        for name, prep, one, other in TWO_TABS:
            if prep: await pg.evaluate(prep); await pg.wait_for_timeout(200)
            await pg2.evaluate(one); await pg.wait_for_timeout(300)
            out.append((await pg.evaluate(other) is True, name))
        if errs: out.append((False, 'Errores de página: ' + '; '.join(errs)[:300]))
        await b.close()
    return out

if __name__ == '__main__':
    res = asyncio.run(correction_checks())
    for good, msg in res: print('  ✓' if good else '  ✗', msg)
    sys.exit(any(not g for g, _ in res))
