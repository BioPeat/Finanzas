# AGENTS.md · Finanzas v12

## Misión
Mejorar la app real sin perder datos ni degradar privacidad, claridad o fiabilidad. Haz cambios en su lugar correcto, ejecuta todas las pruebas y no declares éxito sin `TODO OK`.

## Invariantes
1. No cambiar `caudal_v1`, `caudal:`, `X-Caudal-Token`, el KV `CAUDAL` ni el `id` `finanzas-app`.
2. El TOKEN se pinta vacío y enmascarado; nunca aparece en HTML, logs, capturas ni prompts.
3. Local-first: persistir antes de usar red. Los fallos deben quedar visibles y reintentarse sin perder cambios.
4. No introducir pagos obligatorios. Las credenciales de exchanges son solo lectura.
5. La IA es opt-in, usa mínimos datos, no ejecuta operaciones y no promete rentabilidad.
6. Toda función accesible por gesto tiene botón alternativo. Objetivos táctiles principales: 44 px en móvil.
7. Una aportación, importación inicial o traspaso no puede presentarse como rentabilidad.
8. No rellenar huecos con módulos gigantes: el escritorio es denso; el móvil prioriza y secuencia.

## Arquitectura
- `index.html` + `css/app.css` + `js/*.js`: estado, finanzas, gráficos, importadores, tiempo real, conectores, Copiloto y vistas PC/móvil.
- `worker.js` w6: CORS/origen, precios, exchanges, mercado, Enable Banking, on-chain, IA y KV `CAUDAL`.
- Proxy de respaldo Netlify (`C:\Users\drami\finanzas-proxy`, repo `BioPeat/finanzas-proxy`): Edge Function anti-bloqueos (`netlify/edge-functions/proxy.js`) que reenvía peticiones al Worker de Cloudflare cuando alguna red bloquea `.workers.dev`.
- `sw.js`: caché PWA (`finanzas-v12-*`), actualización y modo sin conexión.
- `manifest.json`: identidad PWA estable.
- `actualizar.html`: aplica parches propuestos por IA en una copia y los valida.
- `tests/`: navegador integral (`smoke.py`) y Worker (`worker_smoke.mjs`).
- `tools/`: contexto, mapa y guía.

## Jerarquía del producto
- Inicio: posición general → cambios reales → cuentas → activos → flujo → decisiones.
- Mercados: panorama → salud/datos → decisiones → posiciones → exposición → escenarios → radar/noticias.
- Móvil y PC son composiciones distintas; no basta con apilar la cuadrícula de PC.
- Azul: posición/cuentas. Bronce: inversión. Verde petróleo: flujo. Ciruela: inteligencia. Verde/rojo: estado.

## Flujo de cambio obligatorio
1. Empieza por el objetivo, los archivos señalados, los cambios actuales y sus dependencias directas: lee `CONTEXTO_FINANZAS.md` y busca símbolos puntuales en `MAPA_DEL_CODIGO.md` antes de ampliar.
2. Amplía la investigación solo cuando la evidencia lo requiera; formula el cambio y sus riesgos para datos, móvil, PC y Worker.
3. Mantén las modificaciones centradas en la tarea y en la función original; no añadas parches que reasignen funciones.
4. Consulta documentación externa vigente (Context7 `context7-mcp` o plugin de Cloudflare) solo cuando una librería, API externa o versión concreta lo justifique (Playwright, Cloudflare Workers/KV, APIs externas); evítalo en código vanilla interno.
5. Verifica de menor a mayor coste con `.agents/skills/verificar-cambios/SKILL.md`: sintaxis y chequeo estático (`check-static.mjs`) → `tests/worker_smoke.mjs` → `tests/smoke.py` + revisión visual 390×844 y 1440×900 en claro y oscuro según riesgo y antes de cerrar una entrega funcional.
6. Actualiza versión/revisión, comentarios, contexto, mapa, pruebas y guía si cambia el uso; si se modificó `worker.js` y todas las pruebas pasan con `TODO OK`, despliega automáticamente el Worker en Cloudflare vía MCP `cloudflare_cloudflare` antes de cerrar. Si el cambio afecta a CORS, cabeceras (`X-Caudal-Token`, etc.), métodos o rutas del Worker, revisa y actualiza también `C:\Users\drami\finanzas-proxy` (`netlify/edge-functions/proxy.js`) y haz commit/push para que Netlify redespliegue el respaldo.
7. Cierra con un resumen breve: archivos cambiados, comprobaciones ejecutadas con su resultado real (separando probado vs pendiente) y riesgos pendientes.

## Decisiones técnicas y comandos comprobados
- **Stack**: PWA 100 % vanilla sin `package.json` ni bundler (`index.html`, `css/app.css`, `js/*.js`), `localStorage` (`caudal_v1`), Cloudflare Worker `w6` + KV `CAUDAL` y CI automático en `.github/workflows/check.yml`.
- **Chequeo estático rápido local**: `node .agents/skills/verificar-cambios/scripts/check-static.mjs` (respaldo: `& "$env:APPDATA\Antigravity\bin\agy-node.cmd" .agents\skills\verificar-cambios\scripts\check-static.mjs`).
- **Pruebas Worker `w6`**: `node tests/worker_smoke.mjs` (respaldo: `& "$env:APPDATA\Antigravity\bin\agy-node.cmd" tests\worker_smoke.mjs`).
- **Pruebas integrales en navegador** (Python 3.12 + Playwright Chromium instalados en usuario): `python tests/smoke.py`.
- **Sincronizar contexto y mapa**: `python tools/sincronizar_version.py` y `python tools/mapa.py`.
- **Revisión visual local**: usar el subagente integrado `browser` (`Model: "flash"`) en modo lectura/datos de prueba (no hace falta `@playwright/cli`).
- **Despliegue automático del Worker `finanzas` (Cloudflare MCP `cloudflare_cloudflare`)**:
  - Usar directamente el MCP `cloudflare_cloudflare` (`whoami` y `GET /accounts` para obtener el `account_id` en tiempo de ejecución; no depender de `list_plugin_accounts` ni de `wrangler` local).
  - **Restricciones del sandbox MCP**: no hacer `fetch()` externo desde el sandbox (devuelve `403`) ni serializar `worker.js` completo en base64 largo dentro de una llamada de tool.
  - **Procedimiento seguro en 1 llamada `execute`**:
    1. Leer el script desplegado con `GET /accounts/{account_id}/workers/scripts/finanzas/content/v2` y extraer `worker.js` normalizado a LF.
    2. Aplicar en memoria los parches del `git diff` usando `replace(oldStr, () => newStr)` (para no alterar `$`).
    3. Validar el `SHA-256` en LF frente al `worker.js` local (`node -e "const c=require('crypto'),f=require('fs');console.log(c.createHash('sha256').update(f.readFileSync('worker.js','utf8').replace(/\r\n/g,'\n').trimEnd()).digest('hex'))"`).
    4. Subir solo el código mediante `PUT /accounts/{account_id}/workers/scripts/finanzas/content` con `metadata: { main_module: "worker.js" }` (preserva intactos KV `CAUDAL` y todos los secretos).
    5. Confirmar con `GET /accounts/{account_id}/workers/scripts/finanzas/settings` que todos los bindings siguen intactos.

## Comprobaciones críticas
- Importar Santander/Binance/Kraken y reimportar sin duplicados.
- Privacidad oculta importes y saldos de movimientos.
- Historial no incluye salto artificial desde cero.
- Sincronización mezcla cambios simultáneos y respeta borrados.
- HTTP 403 explica cómo corregir `ALLOWED_ORIGIN`.
- Worker w6, Gemini local/real, radar, noticias y análisis técnico.
- Pantallas con y sin inversiones; claro/oscuro; 360–1920 px.

## Normas permanentes de rendimiento, ligereza y presupuesto de código
Todo cambio futuro de diseño o funciones debe cumplir estos estándares verificables:
1. **Latencia táctil y renderizado**: acciones inmediatas de interfaz (`theme`, `hide`, apertura de drawer/modal, filtros) `< 10 ms` en móvil 4× CPU; nunca invocar `change()` ni `render()` completo cuando basta parchear un atributo/clase o un contenedor puntual (`#mov-list`).
2. **Caché y formateo**: mantener `_calcCache` (precios) y `_txCache` (solo movimientos, cuentas y saldos) persistentes entre renders (invalidadas en `touchState()`; los precios solo con `invalidatePriceCache()`), `Intl.NumberFormat` cacheado en `nf()` y `fmtDate()` sin instanciar `Date` en el formato corto. Memoizar siempre cualquier cálculo que recorra `state.tx` o `state.snaps`.
3. **Scroll y GPU móvil**: 0 `backdrop-filter: blur(...)` en cabeceras/barras fijas o sticky (`.topbar`, `.tabs`), 0 `will-change` permanente, 0 lecturas de layout (`getComputedStyle`) en handlers de `touchstart`/`scroll`, y `content-visibility: auto` + paginación incremental (`<= 60` filas iniciales en móvil) en listas largas.
4. **Arranque y Service Worker**: todos los `<script>` con `defer`, `autoBackup()` diferido fuera del camino crítico, y `sw.js` con Stale-While-Revalidate para activos locales y Network-First con timeout (`<= 2 s`; 120 ms si hay copia) para navegación. Archivos con `?v=revisión`: tras cada cambio en `js/` o `css/` hay que subir `APP_REVISION` y ejecutar `tools/sincronizar_version.py`.
5. **Seguridad y CSP estricta**: mantener `<meta http-equiv="Content-Security-Policy">` con `script-src 'self'` (+ hash del tema) sin `onclick=` inline ni `'unsafe-eval'`; validar `https://` en URLs de Worker/respaldo/enlaces externos (`safeHref`, `isSafeWorkerUrl`), cabeceras de seguridad y rate limiting en `worker.js` y `finanzas-proxy`.
6. **Presupuesto de código**: no reintroducir capas CSS sobrescritas ni selectores/nodos muertos; mantener `css/app.css <= 82 KB` y el frontend total (`index.html` + `css/` + `js/` + `sw.js`) `<= 600 KB`, podando lo que quede en desuso al reemplazar funciones o vistas.
