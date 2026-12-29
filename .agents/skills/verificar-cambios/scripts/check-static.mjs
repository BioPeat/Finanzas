import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const JS_MODULES = [
  'js/state.js', 'js/finance.js', 'js/charts.js', 'js/importers.js',
  'js/live.js', 'js/connectors.js', 'js/strategy.js', 'js/ai.js',
  'js/views-desktop.js', 'js/views-mobile.js', 'js/app.js'
];

const fails = [];
const ok = (msg) => console.log('  ✓', msg);
const fail = (msg) => {
  console.log('  ✗', msg);
  fails.push(msg);
};
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

console.log('Static checks · Finanzas');

// 1. Sintaxis JS de módulos y Service Worker
const jsContents = {};
let syntaxErrors = 0;
for (const file of [...JS_MODULES, 'sw.js']) {
  const fullPath = path.join(ROOT, file);
  if (!fs.existsSync(fullPath)) {
    fail(`Falta archivo ${file}`);
    syntaxErrors++;
    continue;
  }
  const code = fs.readFileSync(fullPath, 'utf8');
  if (file !== 'sw.js') jsContents[file] = code;
  try {
    new vm.Script(code, { filename: file });
  } catch (err) {
    fail(`Error de sintaxis en ${file}: ${err.message}`);
    syntaxErrors++;
  }
}
if (syntaxErrors === 0) ok(`Sintaxis válida en ${JS_MODULES.length} módulos JS y sw.js`);

const jsAll = JS_MODULES.map((m) => jsContents[m] || '').join('\n');

// 2. Funciones duplicadas y reasignadas (parches)
const counts = new Map();
for (const match of jsAll.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
  const name = match[1];
  counts.set(name, (counts.get(name) || 0) + 1);
}
const dup = [...counts.entries()].filter(([, n]) => n > 1).map(([name]) => name).sort();
if (dup.length) fail(`Funciones definidas dos veces: ${dup.join(', ')}`);
else ok('Ninguna función duplicada');

const reas = [];
for (const name of [...counts.keys()].sort()) {
  const re = new RegExp(`(?<![\\w$.])(?:window\\.)?${escapeRegExp(name)}\\s*=\\s*(?:async\\s+)?(?:function\\b|\\([^)]*\\)\\s*=>)`);
  if (re.test(jsAll)) reas.push(name);
}
if (reas.length) fail(`Funciones reasignadas (parches): ${reas.join(', ')}`);
else ok('Ninguna función reasignada');

// 3. Enlaces en index.html
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const missingInHtml = [...JS_MODULES, 'css/app.css'].filter((asset) => !html.includes(asset));
if (missingInHtml.length) fail(`Faltan enlaces en index.html: ${missingInHtml.join(', ')}`);
else ok(`index.html enlaza css/app.css y los ${JS_MODULES.length} módulos JS`);

// 4. manifest.json válido e id estable
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  if (manifest.id === 'finanzas-app') ok('manifest.json válido con id finanzas-app');
  else fail(`manifest.json tiene id inesperado: ${manifest.id}`);
} catch (err) {
  fail(`manifest.json inválido: ${err.message}`);
}

// 5. Coherencia de versiones APP_VERSION y W_VERSION con CONTEXTO_FINANZAS.md
const stateJs = jsContents['js/state.js'] || '';
const workerJs = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
const ctxMd = fs.existsSync(path.join(ROOT, 'CONTEXTO_FINANZAS.md'))
  ? fs.readFileSync(path.join(ROOT, 'CONTEXTO_FINANZAS.md'), 'utf8')
  : '';
const appVer = stateJs.match(/APP_VERSION\s*=\s*'(v\d+)'/)?.[1];
const appRev = stateJs.match(/APP_REVISION\s*=\s*(\d+)/)?.[1];
const wVer = workerJs.match(/W_VERSION\s*=\s*'(w\d+)'/)?.[1];
const ctxAppVer = ctxMd.match(/Versión actual:\s*\*?\*?(v\d+)/)?.[1];
const ctxWVer = ctxMd.match(/Worker\s+\*\*?(w\d+)\*\*?/)?.[1];

if (appVer && ctxAppVer && appVer === ctxAppVer && wVer && ctxWVer && wVer === ctxWVer) {
  ok(`Versiones coherentes: ${appVer} (rev ${appRev || '?'}) · Worker ${wVer}`);
} else {
  fail(`Desajuste de versiones: state=${appVer}/${appRev}, worker=${wVer}, contexto=${ctxAppVer}/${ctxWVer}`);
}

// 5b. Archivos con ?v=revisión, caché del Service Worker y huellas CSP de los scripts en línea
const vers = [...html.matchAll(/(?:css|js)\/[\w-]+\.(?:css|js)(?:\?v=(\d+))?"/g)].map((m) => m[1]);
const swRev = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/finanzas-v\d+-(\d+)/)?.[1];
const badHash = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].filter((m) => !html.includes("'sha256-" + crypto.createHash('sha256').update(m[1].replace(/\r\n/g, '\n')).digest('base64') + "'"));
if (vers.length === JS_MODULES.length + 1 && vers.every((x) => x === appRev) && swRev === appRev && !badHash.length) ok('Revisión de archivos, caché y huellas CSP al día');
else fail('Revisión o huellas CSP desfasadas: ejecuta python tools/sincronizar_version.py');

// 5c. Los archivos ?v=revisión salen de la caché sin preguntar a la red: publicar cambios con la misma revisión no llegaría a nadie
try {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const pubRev = git('show', 'origin/main:js/state.js').match(/APP_REVISION\s*=\s*(\d+)/)?.[1];
  const changed = git('diff', '--name-only', 'origin/main', '--', 'js', 'css', 'index.html').trim();
  if (changed && +appRev <= +pubRev) fail(`Hay cambios sin subir APP_REVISION (${appRev}): súbela y ejecuta python tools/sincronizar_version.py`);
  else ok('La revisión sube cuando cambian los archivos de la app');
} catch { console.log('  · Sin origin/main: no se compara la revisión con la publicada'); }

// 6. Contratos protegidos y máscara de privacidad
const missingMarkers = ["STORE = 'caudal_v1'", "'caudal:'", "'X-Caudal-Token'"].filter((m) => !jsAll.includes(m));
if (missingMarkers.length) fail(`Faltan contratos protegidos: ${missingMarkers.join(', ')}`);
else ok('Contratos caudal_v1, caudal: y X-Caudal-Token conservados');

const css = fs.readFileSync(path.join(ROOT, 'css/app.css'), 'utf8');
if (jsAll.includes('<span class="money">') && jsAll.includes('t.bal') && css.includes('.hide-amounts .money')) {
  ok('Máscara de privacidad en importes y saldos conservada');
} else {
  fail('Falta algún marcador de máscara de privacidad');
}

// 7. Presupuesto de tamaño del frontend (AGENTS.md: css/app.css <= 82 KiB, frontend total <= 600 KiB en LF)
const lfBytes = (file) => Buffer.byteLength(fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n'), 'utf8');
const cssBytes = lfBytes('css/app.css');
const frontendFiles = ['index.html', 'sw.js', 'css/app.css', ...JS_MODULES];
const totalFrontendBytes = frontendFiles.reduce((acc, f) => acc + lfBytes(f), 0);
const MAX_CSS = 82 * 1024;
const MAX_FRONTEND = 600 * 1024;
if (cssBytes <= MAX_CSS) ok(`Presupuesto CSS: ${(cssBytes / 1024).toFixed(2)} KiB / 82 KiB (LF)`);
else fail(`css/app.css supera el presupuesto de 82 KiB: ${(cssBytes / 1024).toFixed(2)} KiB (LF)`);
if (totalFrontendBytes <= MAX_FRONTEND) ok(`Presupuesto frontend total: ${(totalFrontendBytes / 1024).toFixed(2)} KiB / 600 KiB (LF)`);
else fail(`Frontend total supera el presupuesto de 600 KiB: ${(totalFrontendBytes / 1024).toFixed(2)} KiB (LF)`);

console.log();
if (fails.length) {
  console.log(`FALLOS (${fails.length}):`);
  for (const f of fails) console.log(' -', f);
  process.exit(1);
}
console.log('Static checks: TODO OK');
