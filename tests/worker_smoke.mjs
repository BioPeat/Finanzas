import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const source = await fs.readFile(new URL('../worker.js', import.meta.url), 'utf8');
const mod = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const worker = mod.default;
const store = new Map();
const CAUDAL = {
  async get(k, type) { const v = store.get(k) ?? null; return type === 'json' && v ? JSON.parse(v) : v; },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); }
};
const env = { TOKEN: 'TOKEN-DE-PRUEBA-1234567890', ALLOWED_ORIGIN: 'https://usuario.github.io', CAUDAL };
const call = async (path, { method = 'GET', origin = env.ALLOWED_ORIGIN, token = env.TOKEN, body } = {}) =>
  worker.fetch(new Request('https://worker.test' + path, { method, headers: { Origin: origin, 'X-Caudal-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body }), env);

let r = await call('/ping');
assert.equal(r.status, 200); let j = await r.json();
assert.equal(j.version, 'w6'); assert.equal(j.kv, true); assert.equal(j.originProtected, true);
assert.equal(j.onchain, true); assert.equal(j.ohlcv, true);
assert.equal('kraken_futures' in j.exchanges, true); assert.equal('kucoin' in j.exchanges, true);

r = await call('/ping', { origin: 'https://otra.example' }); j = await r.json();
assert.equal(r.status, 403); assert.equal(r.headers.get('access-control-allow-origin'), 'https://otra.example');
assert.match(j.fix, /ALLOWED_ORIGIN/); assert.equal(j.expected, env.ALLOWED_ORIGIN);

r = await call('/ping', { token: 'incorrecto' }); assert.equal(r.status, 401);
r = await call('/ping', { method: 'OPTIONS', token: '' }); assert.equal(r.status, 204);

const id = 'a'.repeat(32), payload = { updated: 100, baseUpdated: 0, device: 'pc', data: 'CIFRADO_SIN_DATOS_REALES' };
r = await call('/sync/' + id, { method: 'PUT', body: JSON.stringify(payload) }); assert.equal(r.status, 200);
r = await call('/sync/' + id); j = await r.json(); assert.equal(j.data, payload.data); assert.equal(JSON.stringify(j).includes('Santander'), false);
r = await call('/sync/' + id, { method: 'PUT', body: JSON.stringify({ ...payload, updated: 101, baseUpdated: 99 }) }); assert.equal(r.status, 409);
const conflictBody = await r.json();
assert.equal(conflictBody.currentUpdated, 100);
assert.equal(conflictBody.current?.data, payload.data);

r = await call('/sync/' + id, { method: 'PUT', body: JSON.stringify({ ...payload, updated: 102, baseUpdated: 100, data: 'CIFRADO_V2_SIN_DATOS' }) }); assert.equal(r.status, 200);
r = await call('/backups/' + id); assert.equal(r.status, 200);
const bkList = await r.json();
assert.ok(Array.isArray(bkList.items) && bkList.items.length >= 1);
r = await call('/backups/' + id + '/' + bkList.items[0].updated); assert.equal(r.status, 200);
const bkData = await r.json();
assert.equal(bkData.data, payload.data);

// Unknown >= 24-char token from ALLOWED_ORIGIN MUST be rejected with 401 once owner is bound
const unknownLongToken = 'TOKEN-DESCONOCIDO-LARGO-2026-XYZ-999';
r = await call('/ping', { token: unknownLongToken }); assert.equal(r.status, 401);
r = await call('/sync/' + id, { token: unknownLongToken }); assert.equal(r.status, 401);
assert.equal(await CAUDAL.get('auth:tokens'), null);

// FIN-2: Arbitrary >= 20-char token MUST NOT hijack auth:owner_sha256 on first /sync/<id> when env.TOKEN exists,
// and rotating env.TOKEN MUST immediately invalidate any prior token or legacy auth:owner_sha256 entry in KV
store.delete('auth:owner_sha256');
const attackerToken = 'ATTACKER-BROWSER-TOKEN-2026-ABCDEF123';
r = await call('/sync/' + id, { token: attackerToken }); assert.equal(r.status, 401);
r = await call('/ping', { token: attackerToken }); assert.equal(r.status, 401);
assert.equal(await CAUDAL.get('auth:owner_sha256'), null);

// Even if a legacy auth:owner_sha256 hash exists in KV from a previous token, it must be rejected once env.TOKEN differs
const legacyHash = crypto.createHash('sha256').update(attackerToken).digest('hex');
await CAUDAL.put('auth:owner_sha256', legacyHash);
r = await call('/ping', { token: attackerToken }); assert.equal(r.status, 401);
r = await call('/sync/' + id, { token: attackerToken }); assert.equal(r.status, 401);
const envRotCheck = { ...env, TOKEN: 'TOKEN-ROTADO-INMEDIATO-2026-XYZ987654' };
r = await worker.fetch(new Request('https://worker.test/ping', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envRotCheck);
assert.equal(r.status, 401);
r = await worker.fetch(new Request('https://worker.test/sync/' + id, { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envRotCheck);
assert.equal(r.status, 401);
r = await worker.fetch(new Request('https://worker.test/ping', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': envRotCheck.TOKEN } }), envRotCheck);
assert.equal(r.status, 200);
store.delete('auth:owner_sha256');

// KV Credentials Vault (AES-GCM encrypted at rest in CAUDAL + env > KV precedence + zero secret leak)
const testSecrets = {
  OKX_KEY: 'okx_key_secret_value_111',
  OKX_SECRET: 'okx_sec_secret_value_222',
  OKX_PASSPHRASE: 'okx_pass_secret_value_333',
  OKX_ETH_KEY: 'okx_eth_key_secret_value_777',
  OKX_ETH_SECRET: 'okx_eth_sec_secret_value_888',
  OKX_ETH_PASSPHRASE: 'okx_eth_pass_secret_value_999',
  KUCOIN_KEY: 'kc_key_secret_value_444',
  KUCOIN_SECRET: 'kc_sec_secret_value_555',
  KUCOIN_PASSPHRASE: 'kc_pass_secret_value_666'
};
r = await call('/credentials', { method: 'POST', body: JSON.stringify({ set: testSecrets }) });
assert.equal(r.status, 200);
j = await r.json();
assert.equal(j.exchanges.okx, true);
assert.equal(j.exchanges.okx_eth, true);
assert.equal(j.exchanges.kucoin, true);
for (const secVal of Object.values(testSecrets)) {
  assert.equal(JSON.stringify(j).includes(secVal), false);
}
const rawVaultStr = await CAUDAL.get('vault:credentials');
assert.equal(typeof rawVaultStr, 'string');
for (const secVal of Object.values(testSecrets)) {
  assert.equal(rawVaultStr.includes(secVal), false);
}
const rawVaultObj = await CAUDAL.get('vault:credentials', 'json');
assert.equal(rawVaultObj.v, 1);
assert.equal(typeof rawVaultObj.iv, 'string');
assert.equal(typeof rawVaultObj.ct, 'string');
assert.equal('OKX_KEY' in rawVaultObj, false);

r = await call('/ping');
assert.equal(r.status, 200);
j = await r.json();
assert.equal(j.exchanges.okx, true);
assert.equal(j.exchanges.okx_eth, true);
assert.equal(j.exchanges.kucoin, true);
for (const secVal of Object.values(testSecrets)) {
  assert.equal(JSON.stringify(j).includes(secVal), false);
}

r = await call('/credentials');
assert.equal(r.status, 200);
j = await r.json();
assert.equal(j.exchanges.okx, true);
assert.equal(j.vaultLocked, false);
assert.equal(j.credentialSources.okx, 'vault');
assert.equal(j.credentialSources.okx_eth, 'vault');
assert.equal(j.credentialSources.kucoin, 'vault');
assert.equal(j.credentialSources.bybit, null);
for (const secVal of Object.values(testSecrets)) {
  assert.equal(JSON.stringify(j).includes(secVal), false);
}

// Verify env > KV precedence in credentialSources ('env' when configured in Cloudflare env)
const envWithBinance = { ...env, BINANCE_KEY: 'env_bn_key', BINANCE_SECRET: 'env_bn_sec' };
r = await worker.fetch(new Request('https://worker.test/ping', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envWithBinance);
j = await r.json();
assert.equal(r.status, 200);
assert.equal(j.credentialSources.binance, 'env');
assert.equal(j.credentialSources.okx, 'vault');

// Verify automatic migration of legacy plaintext vault JSON on read -> encrypted { v: 1, iv, ct }
await CAUDAL.put('vault:credentials', JSON.stringify({ BYBIT_KEY: 'legacy_bb_key_999', BYBIT_SECRET: 'legacy_bb_sec_999' }));
r = await call('/ping');
j = await r.json();
assert.equal(r.status, 200);
assert.equal(j.exchanges.bybit, true);
assert.equal(j.credentialSources.bybit, 'vault');
assert.equal(j.vaultLocked, false);
const migratedRaw = await CAUDAL.get('vault:credentials');
assert.equal(migratedRaw.includes('legacy_bb_key_999'), false);
const migratedObj = await CAUDAL.get('vault:credentials', 'json');
assert.equal(migratedObj.v, 1);

// Verify rotated TOKEN exposes vaultLocked: true on /ping, returns 409 on POST /credentials without forceReset, and succeeds with forceReset: true
const envRotated = { ...env, TOKEN: 'TOKEN-ROTADO-NUEVO-9876543210-ABCDEF' };
r = await worker.fetch(new Request('https://worker.test/ping', { headers: { Origin: envRotated.ALLOWED_ORIGIN, 'X-Caudal-Token': envRotated.TOKEN } }), envRotated);
j = await r.json();
assert.equal(r.status, 200);
assert.equal(j.vaultLocked, true);
assert.equal(j.exchanges.bybit, false);

r = await worker.fetch(new Request('https://worker.test/credentials', { method: 'POST', headers: { Origin: envRotated.ALLOWED_ORIGIN, 'X-Caudal-Token': envRotated.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ set: testSecrets }) }), envRotated);
j = await r.json();
assert.equal(r.status, 409);
assert.equal(j.vaultLocked, true);

r = await worker.fetch(new Request('https://worker.test/credentials', { method: 'POST', headers: { Origin: envRotated.ALLOWED_ORIGIN, 'X-Caudal-Token': envRotated.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ set: testSecrets, forceReset: true }) }), envRotated);
j = await r.json();
assert.equal(r.status, 200);
assert.equal(j.vaultLocked, false);
assert.equal(j.exchanges.okx, true);
assert.equal(j.credentialSources.okx, 'vault');

// Restore vault encrypted under original env.TOKEN for subsequent tests
r = await call('/credentials', { method: 'POST', body: JSON.stringify({ set: testSecrets, forceReset: true }) });
assert.equal(r.status, 200);

for (const body of [
  { mode: 'preset', provider: 'auto', payload: { kind: 'quality' } },
  { mode: 'chat', provider: 'auto', messages: [{ role: 'user', text: 'Hola' }], context: {} },
  { mode: 'categorize', provider: 'auto', items: ['MERCADONA'], categories: [] },
  { mode: 'parse_import', provider: 'auto', text: '01/11/2026 CAFE -2,50' }
]) {
  r = await call('/ai', { method: 'POST', body: JSON.stringify(body) });
  assert.equal(r.status, 500); j = await r.json(); assert.match(j.error, /proveedor/i);
}

r = await call('/bank/aspsps?country=ES'); assert.equal(r.status, 500);
r = await call('/history?exchange=otro'); assert.equal(r.status, 500);
r = await call('/onchain?chain=eth'); assert.equal(r.status, 500);

// Fast failover & cooldown tests for Gemini
const origFetch = globalThis.fetch;
try {
  const envGemini = { ...env, GEMINI_API_KEY: 'AIzaTestKey' };
  const tried1 = [], tried2 = [], tried3 = [], tried4 = [];
  globalThis.fetch = async (url) => {
    const m = String(url).match(/models\/([^:]+):/)?.[1] || '';
    tried1.push(m);
    if (m === 'gemini-3.5-flash-lite') return new Response(JSON.stringify({ error: { message: 'This model is currently experiencing high demand.' } }), { status: 503 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK_FAST_FALLBACK' }] } }] }), { status: 200 });
  };
  r = await call('/ai', { method: 'POST', body: JSON.stringify({ mode: 'chat', provider: 'gemini', messages: [{ role: 'user', text: 'Hola' }], context: {} }) });
  assert.equal(r.status, 500); // smoke check env without GEMINI_API_KEY still 500

  r = await worker.fetch(new Request('https://worker.test/ai', { method: 'POST', headers: { Origin: envGemini.ALLOWED_ORIGIN, 'X-Caudal-Token': envGemini.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', provider: 'gemini', messages: [{ role: 'user', text: 'Hola' }], context: {} }) }), envGemini);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(tried1, ['gemini-3.5-flash-lite', 'gemini-3.8-flash']);
  assert.equal(j.model, 'gemini-3.8-flash');

  globalThis.fetch = async (url) => {
    const m = String(url).match(/models\/([^:]+):/)?.[1] || '';
    tried2.push(m);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK_COOLDOWN' }] } }] }), { status: 200 });
  };
  r = await worker.fetch(new Request('https://worker.test/ai', { method: 'POST', headers: { Origin: envGemini.ALLOWED_ORIGIN, 'X-Caudal-Token': envGemini.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', provider: 'gemini', messages: [{ role: 'user', text: 'Hola 2' }], context: {} }) }), envGemini);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(tried2, ['gemini-3.8-flash']);
  assert.equal(j.model, 'gemini-3.8-flash');

  globalThis.fetch = async (url) => {
    const m = String(url).match(/models\/([^:]+):/)?.[1] || '';
    tried3.push(m);
    if (m === 'gemini-custom-429') return new Response(JSON.stringify({ error: { message: 'RESOURCE_EXHAUSTED' } }), { status: 429 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK_429' }] } }] }), { status: 200 });
  };
  r = await worker.fetch(new Request('https://worker.test/ai', { method: 'POST', headers: { Origin: envGemini.ALLOWED_ORIGIN, 'X-Caudal-Token': envGemini.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', provider: 'gemini', model: 'gemini-custom-429', messages: [{ role: 'user', text: 'Hola 3' }], context: {} }) }), envGemini);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(tried3, ['gemini-custom-429', 'gemini-3.8-flash']);
  assert.equal(j.model, 'gemini-3.8-flash');

  // Legacy retired model sent by client is ignored in favor of current models
  const triedLegacy = [];
  globalThis.fetch = async (url) => {
    const m = String(url).match(/models\/([^:]+):/)?.[1] || '';
    triedLegacy.push(m);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK sin legacy' }] } }] }), { status: 200 });
  };
  r = await worker.fetch(new Request('https://worker.test/ai', { method: 'POST', headers: { Origin: envGemini.ALLOWED_ORIGIN, 'X-Caudal-Token': envGemini.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', provider: 'gemini', model: 'gemini-2.5-flash-lite', messages: [{ role: 'user', text: 'Hola legacy' }], context: {} }) }), envGemini);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(triedLegacy.includes('gemini-2.5-flash-lite'), false);
  assert.equal(j.model, 'gemini-3.8-flash');

  globalThis.fetch = async (url) => {
    const m = String(url).match(/models\/([^:]+):/)?.[1] || '';
    tried4.push(m);
    return new Response(JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }), { status: 400 });
  };
  r = await worker.fetch(new Request('https://worker.test/ai', { method: 'POST', headers: { Origin: envGemini.ALLOWED_ORIGIN, 'X-Caudal-Token': envGemini.TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', provider: 'gemini', messages: [{ role: 'user', text: 'Hola 4' }], context: {} }) }), envGemini);
  j = await r.json();
  assert.equal(r.status, 500);
  assert.deepEqual(tried4, ['gemini-3.8-flash']);
  assert.match(j.error, /API key not valid/);
} finally {
  globalThis.fetch = origFetch;
}

// Mirrors, multi-origin ALLOWED_ORIGIN, Enable Banking PKCS#1 + PKCS#8, OKX EEA failover + Funding, and Kraken monotonic nonce
const envMirrors = {
  ...env,
  ALLOWED_ORIGIN: 'https://usuario.github.io, https://otro.github.io',
  FALLBACK_URLS: 'https://backup1.netlify.app/, https://backup2.example'
};
r = await worker.fetch(new Request('https://worker.test/ping', { headers: { Origin: 'https://otro.github.io', 'X-Caudal-Token': env.TOKEN } }), envMirrors);
j = await r.json();
assert.equal(r.status, 200);
assert.equal(r.headers.get('access-control-allow-origin'), 'https://otro.github.io');
assert.deepEqual(j.mirrors, ['https://backup1.netlify.app', 'https://backup2.example']);

try {
  // Enable Banking PKCS#8 and PKCS#1 JWT verification
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pkcs8Pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const pkcs1Pem = privateKey.export({ type: 'pkcs1', format: 'pem' });
  const verifiedJwts = [];
  globalThis.fetch = async (url, init) => {
    const auth = init?.headers?.Authorization || '';
    assert.match(auth, /^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    const token = auth.slice(7);
    const [h, p, s] = token.split('.');
    const valid = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), publicKey, Buffer.from(s, 'base64url'));
    assert.equal(valid, true);
    verifiedJwts.push(JSON.parse(Buffer.from(h, 'base64url').toString('utf8')).kid);
    return new Response(JSON.stringify({ aspsps: [{ name: 'Santander', country: 'ES' }] }), { status: 200 });
  };
  for (const pem of [pkcs8Pem, pkcs1Pem, pkcs1Pem.replace(/\n/g, '\\n')]) {
    const envEb = { ...env, ENABLE_BANKING_APP_ID: ' app-id-eb ', ENABLE_BANKING_PRIVATE_KEY: pem };
    r = await worker.fetch(new Request('https://worker.test/bank/aspsps?country=ES', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envEb);
    assert.equal(r.status, 200);
    j = await r.json();
    assert.equal(j.aspsps[0].name, 'Santander');
  }
  assert.deepEqual(verifiedJwts, ['app-id-eb', 'app-id-eb', 'app-id-eb']);

  // OKX EEA failover (50119 on www.okx.com -> eea.okx.com + Funding wallet) & Kraken monotonic nonces & Kraken Futures signing
  const okxUrls = [], krakenNonces = [], krFutSigned = [];
  const krSec = Buffer.from('secret_bytes_kraken').toString('base64');
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://www.okx.com')) {
      okxUrls.push(u);
      return new Response(JSON.stringify({ code: '50119', msg: "API key doesn't exist" }), { status: 200 });
    }
    if (u === 'https://eea.okx.com/api/v5/account/balance') {
      okxUrls.push(u);
      return new Response(JSON.stringify({ code: '0', data: [{ details: [{ ccy: 'BTC', eq: '0.25' }] }] }), { status: 200 });
    }
    if (u === 'https://eea.okx.com/api/v5/asset/balances') {
      okxUrls.push(u);
      return new Response(JSON.stringify({ code: '0', data: [{ ccy: 'EUR', bal: '500' }] }), { status: 200 });
    }
    if (u === 'https://eea.okx.com/api/v5/account/positions') {
      okxUrls.push(u);
      return new Response(JSON.stringify({ code: '0', data: [] }), { status: 200 });
    }
    if (u.startsWith('https://api.kraken.com/0/private/')) {
      const sp = new URLSearchParams(String(init?.body || ''));
      krakenNonces.push(BigInt(sp.get('nonce')));
      return new Response(JSON.stringify({ error: [], result: u.endsWith('/Balance') ? { ZEUR: '120' } : {} }), { status: 200 });
    }
    if (u.startsWith('https://futures.kraken.com/derivatives/api/v3/')) {
      const signPath = new URL(u).pathname.replace(/^\/derivatives(?=\/)/, '');
      const sha = crypto.createHash('sha256').update(String(init.headers.Nonce) + signPath, 'utf8').digest();
      const expectedAuthent = crypto.createHmac('sha512', Buffer.from(krSec, 'base64')).update(sha).digest('base64');
      assert.equal(init.headers.Authent, expectedAuthent);
      krFutSigned.push(signPath);
      if (signPath === '/api/v3/accounts') {
        return new Response(JSON.stringify({ result: 'success', accounts: { flex: { currencies: { usd: { quantity: 250 } } } } }), { status: 200 });
      }
      if (signPath === '/api/v3/openpositions') {
        return new Response(JSON.stringify({ result: 'success', openPositions: [] }), { status: 200 });
      }
    }
    throw new Error('Unexpected fetch URL in smoke test: ' + u);
  };
  const envEx = {
    ...env,
    OKX_KEY: ' okx_k ', OKX_SECRET: 'okx_s', OKX_PASSPHRASE: 'okx_p',
    KRAKEN_KEY: ' kr_k ', KRAKEN_SECRET: krSec,
    KRAKEN_FUTURES_KEY: ' krf_k ', KRAKEN_FUTURES_SECRET: krSec
  };
  r = await worker.fetch(new Request('https://worker.test/balances', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envEx);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.exchanges.okx.assets.BTC, 0.25);
  assert.equal(j.exchanges.okx.assets.EUR, 500);
  assert.equal(okxUrls.includes('https://www.okx.com/api/v5/account/balance'), true);
  assert.equal(okxUrls.includes('https://eea.okx.com/api/v5/account/balance'), true);
  assert.equal(okxUrls.includes('https://eea.okx.com/api/v5/asset/balances'), true);
  assert.equal(j.exchanges.kraken.assets.ZEUR, 120);
  assert.equal(krakenNonces.length, 4);
  assert.equal(krakenNonces[1] > krakenNonces[0] && krakenNonces[2] > krakenNonces[1] && krakenNonces[3] > krakenNonces[2], true);
  assert.equal(j.exchanges.kraken_futures.assets.USD, 250);
  assert.deepEqual(krFutSigned, ['/api/v3/accounts', '/api/v3/openpositions']);

  // Enable Banking /bank/sync: ITAV priority over CLAV/CLBD, Psu-* headers, PDNG filtering, and partial failure isolation
  const ebHeadersSeen = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/balances')) {
      ebHeadersSeen.push({ ip: init?.headers?.['Psu-Ip-Address'], ua: init?.headers?.['Psu-User-Agent'] });
      if (u.includes('acc_err_tx')) {
        return new Response(JSON.stringify({ balances: [{ balance_type: 'XPCD', balance_amount: { amount: '930.00', currency: 'EUR' } }] }), { status: 200 });
      }
      return new Response(JSON.stringify({
        balances: [
          { balance_type: 'CLAV', balance_amount: { amount: '412.94', currency: 'EUR' }, reference_date: '2026-11-26' },
          { balance_type: 'CLBD', balance_amount: { amount: '412.94', currency: 'EUR' }, reference_date: '2026-11-26' },
          { balance_type: 'ITAV', balance_amount: { amount: '930.00', currency: 'EUR' }, last_change_date_time: '2026-11-27T14:00:00Z' }
        ]
      }), { status: 200 });
    }
    if (u.includes('/transactions')) {
      if (u.includes('acc_err_tx')) {
        return new Response(JSON.stringify({ message: 'ASPSP_RATE_LIMIT_EXCEEDED' }), { status: 429 });
      }
      return new Response(JSON.stringify({
        transactions: [
          { entry_reference: 'eb_book_1', status: 'BOOK', booking_date: '2026-11-27', credit_debit_indicator: 'CRDT', transaction_amount: { amount: '517.06', currency: 'EUR' }, remittance_information: ['TRANSFERENCIA'], balance_after_transaction: { amount: '930.00', currency: 'EUR' } },
          { entry_reference: 'eb_pdng_1', status: 'PDNG', booking_date: '2026-11-27', credit_debit_indicator: 'DBIT', transaction_amount: { amount: '12.00', currency: 'EUR' }, remittance_information: ['RETENCION'] }
        ]
      }), { status: 200 });
    }
    throw new Error('Unexpected fetch URL in /bank/sync smoke test: ' + u);
  };
  const envEbSync = {
    ...env,
    ENABLE_BANKING_APP_ID: 'app-id-eb',
    ENABLE_BANKING_PRIVATE_KEY: pkcs8Pem
  };
  r = await worker.fetch(new Request('https://worker.test/bank/sync', {
    method: 'POST',
    headers: {
      Origin: env.ALLOWED_ORIGIN,
      'X-Caudal-Token': env.TOKEN,
      'Content-Type': 'application/json',
      'cf-connecting-ip': '203.0.113.42',
      'user-agent': 'FinanzasTest/1.0'
    },
    body: JSON.stringify({ accounts: [{ uid: 'acc_ok', currency: 'EUR' }, { uid: 'acc_err_tx', currency: 'EUR' }], dateFrom: '2026-11-01' })
  }), envEbSync);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.accounts.length, 2);
  const accOk = j.accounts.find(a => a.uid === 'acc_ok');
  const accErr = j.accounts.find(a => a.uid === 'acc_err_tx');
  assert.equal(accOk.bal, 930);
  assert.equal(accOk.balanceType, 'ITAV');
  assert.equal(accOk.tx.length, 1);
  assert.equal(accOk.tx[0].id, 'eb_book_1');
  assert.equal(accOk.tx[0].bal, 930);
  assert.equal(accErr.bal, 930);
  assert.equal(accErr.balanceType, 'XPCD');
  assert.equal(accErr.tx.length, 0);
  assert.equal(accErr.warnings.length, 1);
  assert.match(accErr.warnings[0], /429|límite temporal/i);
  assert.deepEqual(ebHeadersSeen[0], { ip: '203.0.113.42', ua: 'FinanzasTest/1.0' });

  // Enable Banking /bank/auth: consent up to 180 days (maxValidSec or /aspsps lookup)
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/aspsps?country=ES')) {
      return new Response(JSON.stringify({ aspsps: [{ name: 'Santander', country: 'ES', maximum_consent_validity: 15552000 }] }), { status: 200 });
    }
    if (u.endsWith('/auth')) {
      const body = JSON.parse(init.body);
      const days = (Date.parse(body.access.valid_until) - Date.now()) / 864e5;
      assert.equal(days > 179 && days <= 180, true);
      return new Response(JSON.stringify({ url: 'https://bank.example/auth', valid_until: body.access.valid_until }), { status: 200 });
    }
    throw new Error('Unexpected fetch URL in /bank/auth test: ' + u);
  };
  r = await worker.fetch(new Request('https://worker.test/bank/auth', {
    method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ aspspName: 'Santander', country: 'ES', redirectUrl: 'https://usuario.github.io/Finanzas/', maxValidSec: 15552000 })
  }), envEbSync);
  assert.equal(r.status, 200);
  r = await worker.fetch(new Request('https://worker.test/bank/auth', {
    method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ aspspName: 'Santander', country: 'ES', redirectUrl: 'https://usuario.github.io/Finanzas/' })
  }), envEbSync);
  assert.equal(r.status, 200);
  // FIN-4: /bank/auth must validate exact redirectUrl origin (not startsWith prefix)
  for (const badRedir of [
    'https://usuario.github.io.evil.com/Finanzas/',
    'https://usuario.github.io@evil.com/Finanzas/',
    'http://usuario.github.io/Finanzas/',
    'https://usuario.github.io:8443/Finanzas/',
    'not-a-url'
  ]) {
    r = await worker.fetch(new Request('https://worker.test/bank/auth', {
      method: 'POST',
      headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ aspspName: 'Santander', country: 'ES', redirectUrl: badRedir })
    }), envEbSync);
    assert.equal(r.status, 400, 'Expected 400 for bad redirectUrl: ' + badRedir);
  }
  // Enable Banking /bank/sync: DBIT negative balance, 422 WRONG_TRANSACTIONS_PERIOD fallback, and /bank/session accounts_data fallback
  const ebTxUrls = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.endsWith('/sessions')) {
      return new Response(JSON.stringify({ session_id: 'ses_1', accounts_data: [{ uid: 'acc_data_1', account_id: { iban: 'ES1200490001500000000001' }, currency: 'EUR' }] }), { status: 200 });
    }
    if (u.includes('/balances')) {
      return new Response(JSON.stringify({
        balances: [{ balance_type: 'ITAV', credit_debit_indicator: 'DBIT', balance_amount: { amount: '45.50', currency: 'EUR' } }]
      }), { status: 200 });
    }
    if (u.includes('/transactions')) {
      ebTxUrls.push(u);
      if (u.includes('strategy=longest')) {
        return new Response(JSON.stringify({ message: 'WRONG_TRANSACTIONS_PERIOD' }), { status: 422 });
      }
      return new Response(JSON.stringify({
        transactions: [
          { entry_reference: 'eb_fb_1', status: 'BOOK', booking_date: '2026-11-27', credit_debit_indicator: 'DBIT', transaction_amount: { amount: '15.00', currency: 'EUR' }, additional_information: 'COMISION' }
        ]
      }), { status: 200 });
    }
    throw new Error('Unexpected fetch URL in EB fallback test: ' + u);
  };
  r = await worker.fetch(new Request('https://worker.test/bank/session', {
    method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'auth_code_1' })
  }), envEbSync);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.accounts.length, 1);
  assert.equal(j.accounts[0].uid, 'acc_data_1');

  r = await worker.fetch(new Request('https://worker.test/bank/sync', {
    method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ accounts: [{ uid: 'acc_dbit', currency: 'EUR', dateFrom: '2026-08-01', strategy: 'longest' }] })
  }), envEbSync);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.accounts[0].bal, -45.5);
  assert.equal(j.accounts[0].tx.length, 1);
  assert.equal(j.accounts[0].tx[0].desc, 'COMISION');
  assert.equal(ebTxUrls.length, 2);
  assert.equal(ebTxUrls[0].includes('strategy=longest'), true);
  assert.equal(ebTxUrls[1].includes('strategy=longest'), false);
  assert.equal(j.accounts[0].tx[0].bookDate, '2026-11-27');

  // Verify /market?trending=1 falls back to OKX/KuCoin when Binance returns 403 and returns macro + volume
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('binance.vision')) return new Response('Forbidden', { status: 403 });
    if (u.includes('okx.com/api/v5/market/tickers')) {
      return new Response(JSON.stringify({
        code: '0',
        data: [
          { instId: 'BTC-USDT', last: '60000', open24h: '58000', volCcy24h: '900000000' },
          { instId: 'SOL-USDT', last: '150', open24h: '140', volCcy24h: '120000000' },
          { instId: 'USDC-USDT', last: '1', open24h: '1', volCcy24h: '50000000' }
        ]
      }), { status: 200 });
    }
    if (u.includes('query1.finance.yahoo.com/v8/finance/chart/')) {
      return new Response(JSON.stringify({
        chart: { result: [{ meta: { regularMarketPrice: 6817.24, chartPreviousClose: 6700, currency: 'USD', shortName: 'S&P 500' } }] }
      }), { status: 200 });
    }
    throw new Error('Unexpected fetch in radar test: ' + u);
  };
  r = await call('/market?trending=1');
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.source, 'OKX');
  assert.equal(j.trending.some(x => x.symbol === 'SOL'), true);
  assert.equal(j.trending.some(x => x.symbol === 'USDC'), false);
  assert.equal(j.volume[0].symbol, 'BTC');
  assert.equal(j.macro.length >= 1, true);

  // Verify Gemini 3.x omits temperature, sanitizes poisoned model turns, OKX returns openOrders, and Kraken retries 526 with fresh nonce
  let kr526Hits = 0;
  const gemPayloads = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://api.kraken.com/0/private/Balance')) {
      kr526Hits++;
      if (kr526Hits === 1) return new Response('SSL Error', { status: 526 });
      return new Response(JSON.stringify({ error: [], result: { ZEUR: '50' } }), { status: 200 });
    }
    if (u.startsWith('https://api.kraken.com/0/private/')) {
      return new Response(JSON.stringify({ error: [], result: {} }), { status: 200 });
    }
    if (u.startsWith('https://www.okx.com/api/v5/trade/orders-pending')) {
      return new Response(JSON.stringify({
        code: '0',
        data: u.includes('MARGIN') ? [{ ordId: 'ord1', instId: 'BTC-USDC', instType: 'MARGIN', side: 'buy', ordType: 'limit', px: '42000', sz: '250', accFillSz: '0', tgtCcy: 'quote_ccy', lever: '10', tdMode: 'cross', cTime: '1700000000000' }] : []
      }), { status: 200 });
    }
    if (u.startsWith('https://www.okx.com/api/v5/')) {
      if (u.includes('/account/balance')) return new Response(JSON.stringify({ code: '0', data: [{ totalEq: '850', mgnRatio: '19.6', details: [{ ccy: 'BTC', eq: '0.038', cashBal: '0.038', eqUsd: '1668', liab: '0' }, { ccy: 'USDC', eq: '-818', cashBal: '0', liab: '818' }] }] }), { status: 200 });
      return new Response(JSON.stringify({ code: '0', data: [] }), { status: 200 });
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      gemPayloads.push({ url: u, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK Gemini real' }] } }] }), { status: 200 });
    }
    throw new Error('Unexpected fetch in rev23 test: ' + u);
  };
  const envRev23 = {
    ...env,
    KRAKEN_KEY: 'kr_key', KRAKEN_SECRET: Buffer.from('kr_sec').toString('base64'),
    OKX_KEY: 'okx_k', OKX_SECRET: 'okx_s', OKX_PASSPHRASE: 'okx_p',
    GEMINI_API_KEY: 'gem_test_key'
  };
  r = await worker.fetch(new Request('https://worker.test/balances', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), envRev23);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(kr526Hits, 2);
  assert.equal(j.exchanges.kraken.assets.ZEUR, 50);
  assert.equal(j.exchanges.okx.openOrders.length, 1);
  assert.equal(j.exchanges.okx.openOrders[0].price, 42000);
  r = await worker.fetch(new Request('https://worker.test/ai', {
    method: 'POST',
    headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'chat',
      context: { summary: { netWorth: 1500 } },
      messages: [
        { role: 'user', text: 'hola' },
        { role: 'assistant', text: 'Como modelo local de respaldo (debido a un error temporal)...' },
        { role: 'user', text: '¿cómo estoy?' }
      ]
    })
  }), envRev23);
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.text, 'OK Gemini real');
  assert.equal('temperature' in gemPayloads[0].body.generationConfig, false);
  assert.equal(gemPayloads[0].body.contents.some(c => JSON.stringify(c).includes('modelo local de respaldo')), false);

  // Verify KRAKEN_PROXY_TOKEN is only sent to non-Kraken relay URLs
  const proxyHeadersSeen = [];
  globalThis.fetch = async (url, init) => {
    proxyHeadersSeen.push({ url: String(url), tok: init?.headers?.['X-Proxy-Token'] || null });
    return new Response(JSON.stringify({ error: [], result: { ZEUR: '10' } }), { status: 200 });
  };
  await worker.fetch(new Request('https://worker.test/balances', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), {
    ...env, KRAKEN_KEY: 'kr_key', KRAKEN_SECRET: Buffer.from('kr_sec').toString('base64'),
    KRAKEN_BASE: 'https://relay.example', KRAKEN_PROXY_TOKEN: 'px_123'
  });
  await worker.fetch(new Request('https://worker.test/balances', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), {
    ...env, KRAKEN_KEY: 'kr_key', KRAKEN_SECRET: Buffer.from('kr_sec').toString('base64'),
    KRAKEN_PROXY_TOKEN: 'px_123'
  });
  assert.equal(proxyHeadersSeen.some(x => x.url.startsWith('https://relay.example') && x.tok === 'px_123'), true);
  assert.equal(proxyHeadersSeen.some(x => x.url.startsWith('https://api.kraken.com') && x.tok !== null), false);

  // Batch crypto prices via Binance ?symbols=[...] + fallback only for missing symbols, and parallel OKX /history
  const priceUrls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    priceUrls.push(u);
    if (u.includes('ticker/price?symbol=EURUSDT')) return new Response(JSON.stringify({ price: '1.1' }), { status: 200 });
    if (u.includes('ticker/24hr?symbols=')) {
      return new Response(JSON.stringify([
        { symbol: 'BTCUSDT', lastPrice: '70000', priceChangePercent: '2.5' },
        { symbol: 'ETHUSDT', lastPrice: '3500', priceChangePercent: '-1.2' }
      ]), { status: 200 });
    }
    if (u.includes('api.kucoin.com/api/v1/market/stats?symbol=MYCOIN-USDT')) {
      return new Response(JSON.stringify({ data: { last: '4.2', changeRate: '0.05' } }), { status: 200 });
    }
    throw new Error('Unexpected fetch URL in batch prices test: ' + u);
  };
  r = await call('/prices?crypto=BTC,ETH,USDT,MYCOIN');
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.eurusd, 1.1);
  assert.equal(j.crypto.BTC.usd, 70000);
  assert.equal(j.crypto.ETH.usd, 3500);
  assert.equal(j.crypto.USDT.usd, 1);
  assert.equal(j.crypto.MYCOIN.usd, 4.2);
  assert.equal(priceUrls.filter(u => u.includes('ticker/24hr')).length, 1);
  assert.equal(priceUrls.some(u => u.includes('MYCOIN-USDT')), true);

  let okxHistInFlight = 0, okxHistMaxParallel = 0;
  const okxHistUrls = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    okxHistUrls.push(u);
    if (u.startsWith('https://www.okx.com')) {
      return new Response(JSON.stringify({ code: '50119', msg: "API key doesn't exist" }), { status: 200 });
    }
    okxHistInFlight++;
    okxHistMaxParallel = Math.max(okxHistMaxParallel, okxHistInFlight);
    await new Promise(res => setTimeout(res, 20));
    okxHistInFlight--;
    if (u.includes('instType=SPOT')) {
      return new Response(JSON.stringify({ code: '0', data: [{ instId: 'BTC-USDC', ts: '1700000000000', fillSz: '0.1', fillPx: '50000', side: 'buy', tradeId: 't1', fee: '-1', feeCcy: 'USDC' }] }), { status: 200 });
    }
    if (u.includes('instType=MARGIN')) {
      return new Response(JSON.stringify({ code: '0', data: [{ instId: 'ETH-USDC', ts: '1700000001000', fillSz: '1', fillPx: '3000', side: 'sell', tradeId: 't2', fee: '0', feeCcy: 'USDC' }] }), { status: 200 });
    }
    if (u.includes('/account/bills')) {
      return new Response(JSON.stringify({ code: '0', data: [{ type: '1', ccy: 'USDC', balChg: '500', ts: '1700000002000', billId: 'b1' }] }), { status: 200 });
    }
    throw new Error('Unexpected fetch URL in OKX history test: ' + u);
  };
  r = await worker.fetch(new Request('https://worker.test/history?exchange=okx', { headers: { Origin: env.ALLOWED_ORIGIN, 'X-Caudal-Token': env.TOKEN } }), {
    ...env, OKX_KEY: 'okx_k', OKX_SECRET: 'okx_s', OKX_PASSPHRASE: 'okx_p'
  });
  j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.warnings.length, 0);
  assert.equal(j.rows.some(x => x.ref === 'okx|t1' && x.asset === 'BTC'), true);
  assert.equal(j.rows.some(x => x.ref === 'okx|t2' && x.asset === 'ETH'), true);
  assert.equal(j.rows.some(x => x.ref === 'okx|b|b1' && x.kind === 'deposit'), true);
  assert.equal(okxHistMaxParallel >= 2, true);
  assert.equal(okxHistUrls.filter(u => u.startsWith('https://www.okx.com')).length, 1);
  assert.equal(okxHistUrls.filter(u => u.startsWith('https://eea.okx.com')).length, 3);
} finally {
  globalThis.fetch = origFetch;
}

// Copias: subidas seguidas = 1 sola escritura; si la copia encoge mucho, se guarda la anterior
{
  const id2 = 'b'.repeat(32), up = (updated, baseUpdated, data) => call('/sync/' + id2, { method: 'PUT', body: JSON.stringify({ updated, baseUpdated, device: 'pc', data }) });
  await up(1, 0, 'x'.repeat(1000)); await up(2, 1, 'x'.repeat(1000));
  let writes = 0; const put = CAUDAL.put; CAUDAL.put = async (...a) => { writes++; return put(...a); };
  await up(3, 2, 'x'.repeat(1010)); assert.equal(writes, 1);
  await up(4, 3, 'x'.repeat(100)); assert.equal(writes, 4);
  CAUDAL.put = put;
  assert.equal((await (await call('/backups/' + id2)).json()).items[0].updated, 3);
}

// Avisos con la app cerrada: suscripción, cifrado RFC 8291, firma VAPID y tarea programada
try {
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
  const post = (p, b) => call(p, { method: 'POST', body: JSON.stringify(b) });
  const { key } = await (await call('/push/key')).json(); assert.equal(Buffer.from(key, 'base64url').length, 65);
  assert.equal((await (await call('/push/key')).json()).key, key);
  r = await call('/push/key', { token: 'incorrecto' }); assert.equal(r.status, 401);
  r = await post('/push', { device: 'dev_1', sub: { ...sub, endpoint: 'https://malo.example/x' } }); assert.equal(r.status, 400);
  const plan = { low: 100, alerts: [{ id: 'a1', sym: 'BTC', dir: 'above', target: 50000, yahoo: '' }, { id: 'a2', sym: 'BTC', dir: 'below', target: 10, yahoo: '' }], derivs: [{ id: 'd1', name: 'BTC/USDC', sym: 'BTC', side: 'long', liq: 60000, eur: false }], banks: [], charges: [{ id: 'Netflix|2026-11-03', name: 'Netflix', date: '2026-11-03' }] };
  j = await (await post('/push', { device: 'dev_1', plan, sub })).json(); assert.equal(j.active, true);
  j = await (await post('/push', { device: 'dev_2', plan })).json(); assert.equal(j.active, false);
  assert.equal((await CAUDAL.get('push:data')).includes('Netflix'), false);
  assert.equal((await post('/push/test', { device: 'dev_2' })).status, 404);
  const got = []; let status = 201;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith('https://fcm.googleapis.com')) {
      const [, jwt, k] = init.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/), [h, p, s] = jwt.split('.'), raw = Buffer.from(k, 'base64url');
      const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
      assert.equal(crypto.verify('SHA256', Buffer.from(h + '.' + p), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), true);
      const claims = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(claims.aud, 'https://fcm.googleapis.com'); assert.equal(claims.sub, env.ALLOWED_ORIGIN);
      const b = Buffer.from(init.body), salt = b.subarray(0, 16), as = b.subarray(21, 86), ct = b.subarray(86);
      const hk = (sa, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, sa, info, n));
      const ikm = hk(auth, ua.computeSecret(as), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as]), 32);
      const d = crypto.createDecipheriv('aes-128-gcm', hk(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), hk(salt, ikm, 'Content-Encoding: nonce\0', 12));
      d.setAuthTag(ct.subarray(-16)); const pt = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]); assert.equal(pt.at(-1), 2);
      got.push(JSON.parse(pt.subarray(0, -1))); return new Response(null, { status });
    }
    if (/EUR/.test(u) && !/BTC/.test(u)) return new Response(JSON.stringify({ price: '1' }), { status: 200 });
    if (/BTC/.test(u)) return new Response(JSON.stringify({ lastPrice: '65000', priceChangePercent: '1' }), { status: 200 });
    return new Response('{}', { status: 500 });
  };
  assert.equal((await post('/push/test', { device: 'dev_1' })).status, 200); assert.equal(got.length, 1); got.length = 0;
  const cron = async iso => { const w = []; await worker.scheduled({ scheduledTime: Date.parse(iso) }, env, { waitUntil: p => w.push(p) }); await Promise.all(w); };
  await cron('2026-11-02T07:00:00Z'); // 8:00 en Madrid: aún sin cargos
  assert.deepEqual(got.map(x => x.tag.split('|')[0]).sort(), ['liq', 'pa']); got.length = 0;
  await cron('2026-11-02T07:10:00Z'); assert.equal(got.length, 0); // no se repiten
  await cron('2026-11-02T08:00:00Z'); assert.equal(got.length, 1); assert.match(got[0].title, /mañana: Netflix/); got.length = 0;
  status = 410; await cron('2026-11-03T07:00:00Z'); status = 201; got.length = 0; // suscripción caducada: se borra sola
  await cron('2026-11-03T09:00:00Z'); assert.equal(got.length, 0);
  j = await (await post('/push', { device: 'dev_1', plan })).json(); assert.equal(j.active, false);
} finally { globalThis.fetch = origFetch; }

console.log('Worker smoke: TODO OK');
