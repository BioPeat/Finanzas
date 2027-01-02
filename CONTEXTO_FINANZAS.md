# CONTEXTO · Finanzas

**Versión actual: v12** · revisión 44 · Worker **w6**

## Qué es
PWA privada y local-first para unificar bancos, exchanges (KuCoin, Kraken, Binance, OKX, Bybit), brókeres, wallets on-chain, derivados en vivo, flujo mensual, fiscalidad española y Copiloto IA (Gemini). Se publica en GitHub Pages con un Cloudflare Worker gratuito (`w6`).

## Contratos estables
- `caudal_v1`: almacenamiento local en el navegador.
- `caudal:`: derivación del identificador de sincronización.
- `X-Caudal-Token`: cabecera de autenticación del Worker.
- `CAUDAL`: binding KV de Cloudflare.
- `finanzas-app`: identidad estable del manifest PWA.

## Diseño v12 (Editorial Ledger · Obsidian Dark & Warm Paper)
- **Escritorio (`>= 1024px`)**: barra lateral izquierda fija de `248px` con buscador `Ctrl+K`, navegación agrupada y lista viva de cuentas con puntos semánticos de `6px`; lienzo editorial limpio sin barra superior saturada, bento de 2 filas equilibrado en Inicio (Patrimonio + Flujo, Movimientos + Cartera/Gastos), terminal de Mercados con un único simulador en Derivados, y estudio conversacional neutro para Copiloto.
- **Móvil (`< 1024px`)**: cabecera ligera con menú, privacidad y `+` rápido (sin botón flotante duplicado); hero de patrimonio directo sobre el lienzo con micro-insight, distribución en inversión y curva spline; filas planas separadas por hairlines; barra inferior de 5 pestañas y controles `>= 44 px`.

## Conexiones y APIs (solo lectura y coste 0 €)
- **Bancos**: Open Banking PSD2 gratuito via Enable Banking (`ENABLE_BANKING_APP_ID` + `ENABLE_BANKING_PRIVATE_KEY`) + importador Santander/Revolut/BBVA/OFX/QIF + extractor multimodal con Gemini IA.
- **Exchanges**: KuCoin (Spot + Earn + Futuros), Kraken (Spot + Margen + Futuros), Binance (Spot + Fondos + Earn + Futuros), OKX, Bybit e importación de historial API (`/history`).
- **On-chain**: consulta gratuita de BTC (`mempool.space`), Ethereum, Arbitrum, Base, Polygon y Solana.
- **IA**: Copiloto conversacional multi-turno (Gemini / OpenAI / Anthropic / Local sin clave), autocategorización de comercios desconocidos y lectura de extractos/capturas.

## Avisos con la app cerrada
- Se activan por dispositivo en Ajustes (`setPush`). `pushPlan()` sube al Worker lo mínimo para comprobarlos; se guarda cifrado en KV (`push:data`, `push:fired`, `push:vapid`).
- `scheduled()` del Worker cada 10 min (`*/10 * * * *`): precio, liquidación (<15 % y <8 %), saldo bajo (una consulta diaria al banco) y cargos previstos. Usa las posiciones de la última apertura de la app.
- Rutas: `/push/key`, `/push`, `/push/test` (también permitidas en `finanzas-proxy`).
- Copias en la nube: como mucho una cada 6 h, o siempre que la nueva encoja más de un 20 %.

## Historial y copias locales
- `snaps[día]._m`: hora del registro. Al mezclar gana el más reciente (`snapWins`), igual en todos los dispositivos.
- Dos ventanas en el mismo aparato: el evento `storage` mezcla lo que guarda la otra (`mergeStates`) antes de que esta vuelva a escribir.
- Copias automáticas: IndexedDB `finanzas-copias` (7 días); si falla, `localStorage` (`caudal_backup_*`). `bkInit` traslada las antiguas releyéndolas antes de borrar.

## Rendimiento
- **Abrir**: `saveBoot()` guarda la última pantalla de Inicio en `finanzas_inicio` (regenerable; se borra con los datos) y el script en línea de `index.html` la pinta antes de cargar la app. Solo vale para la misma revisión y formato de pantalla.
- **Versiones**: los archivos llevan `?v=revisión`, que en `sw.js` no cambia nunca. Tras subir `APP_REVISION`, ejecutar `tools/sincronizar_version.py` (pone la revisión y recalcula las huellas CSP). La navegación da 120 ms a la red si hay copia; una versión nueva entra en la siguiente apertura, ya descargada entera.
- **Cálculos**: `txMemo` para lo que solo depende de movimientos, cuentas y saldos (sobrevive a los precios) y `calcMemo` para lo que usa precios. `txIndex()`, `flowOf(mes)`, `txByDate()` evitan recorrer `state.tx`.
- **Divisas**: lo que pasa cuentas a euros usa `fxMemo` (con todo en euros equivale a `txMemo`).
- **Instalar versión**: si falla un archivo de `CORE` en `sw.js`, no se instala y sigue la anterior.
- **Pintar**: `render()` compara y cambia solo lo distinto (`patchHTML`). `render(true)` es el repintado de fondo.
- **Guardar**: `change()` pinta primero y escribe a los 60 ms; `flushSave()` lo adelanta si la app se oculta, se cierra o va a usar la red.
- **Deslizar**: la pestaña vecina se prepara en reposo (`preparePanes`) y se mueve con el dedo; al soltar, `commitPane` la convierte en `#main` sin repintar. Los toques se escuchan en el elemento tocado (`bindGestureMove`) y los precios en directo esperan a que acabe el gesto: si un repintado quita ese elemento, el documento deja de recibir el dedo.

## Archivos
- `index.html` + `css/app.css` + `js/*.js`: aplicación modular completa.
- `worker.js`: Worker `w6`.
- `sw.js`: caché `finanzas-v12-<revisión>` (ver «Rendimiento»), recepción de archivos compartidos (`/share` → `#compartido`) y avisos push.
- `tests/smoke.py`: batería integral en navegador.
- `tests/worker_smoke.mjs`: pruebas de rutas, CORS, TOKEN y KV del Worker `w6`.
- `tools/`: generación de mapa y sincronización de versión.
