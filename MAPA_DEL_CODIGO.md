# MAPA DEL CÓDIGO · Finanzas v12

Generado automáticamente a partir de los módulos `js/*.js`.


## js/state.js
### Estado, almacenamiento local, sincronización cifrada y utilidades · línea 1
- `localDate(d)` · js/state.js:13
- `addDays(s, n)` · js/state.js:14
- `monthAdd(m, n)` · js/state.js:16
- `fmtDate(s, o = { day: 'numeric', month: 'short' })` · js/state.js:20
- `nf(n, d = 2, min = d)` · js/state.js:21
- `money(eur, opts = {})` · js/state.js:22
- `moneyBig(eur)` · js/state.js:31
- `toNum(v)` · js/state.js:38
- `toDate(v, dmy = true)` · js/state.js:48
- `download(name, text, type = 'application/json')` · js/state.js:61
- `copyText(t, msg = 'Copiado')` · js/state.js:65
- `defaults()` · js/state.js:117
- `load()` · js/state.js:140
- `migrate(o)` · js/state.js:145
- `autoBackup(force = false)` · js/state.js:161
- `backupInfo()` · js/state.js:176
- `restoreAutomaticBackup()` · js/state.js:177
- `save(sync = true)` · js/state.js:187
- `stampChanges(before)` · js/state.js:192
- `change(fn, msg)` · js/state.js:208
- `undo()` · js/state.js:215
- `toast(text, canUndo = false)` · js/state.js:224
### Sincronización cifrada entre dispositivos · línea 229
- `b64u(b)` · js/state.js:230
- `syncKey()` · js/state.js:232
- `syncId()` · js/state.js:233
- `syncPayload()` · js/state.js:234
- `encrypt(obj)` · js/state.js:235
- `decrypt(s)` · js/state.js:241
- `mergeStates(local, remote)` · js/state.js:246
- `scheduleSync(ms = 1500)` · js/state.js:277
- `syncNow(manual = false)` · js/state.js:278
- `ago(t)` · js/state.js:333
- `paintSync()` · js/state.js:334
- `pairLink()` · js/state.js:347
- `readPair()` · js/state.js:353
- `instKey(a)` · js/state.js:384
- `assetColor(sym)` · js/state.js:393
- `catInitials(c)` · js/state.js:399
- `initials(s)` · js/state.js:403

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `merchantOf(desc)` · js/finance.js:38
- `fmtMerchant(s)` · js/finance.js:46
- `fmtFreq(days)` · js/finance.js:49
- `categorize(t)` · js/finance.js:59
### Activos, divisas y normalización · línea 70
- `normAsset(a)` · js/finance.js:78
- `baseSym(instr)` · js/finance.js:83
- `ensureAsset(sym)` · js/finance.js:90
- `fx(cur)` · js/finance.js:92
- `priceEUR(sym)` · js/finance.js:93
- `fmtAssetPrice(sym, eur)` · js/finance.js:100
- `trackedAssets()` · js/finance.js:108
### Cartera, saldos y derivados en tiempo real · línea 117
- `bankBalance(a)` · js/finance.js:118
- `positionRows()` · js/finance.js:132
- `accValue(a, rows)` · js/finance.js:144
- `derivRows()` · js/finance.js:146
- `derivSummary()` · js/finance.js:186
- `netWorth()` · js/finance.js:198
- `investmentSummary()` · js/finance.js:205
- `snapshot()` · js/finance.js:218
- `bankHistory(days = 365)` · js/finance.js:224
- `reliableHistory(points)` · js/finance.js:235
- `netSeries(days)` · js/finance.js:246
- `changeWindow(days)` · js/finance.js:259
- `invSeries(days)` · js/finance.js:279
### Flujo mensual, previsiones y alertas · línea 308
- `monthTotals(m = monthKey(today()` · js/finance.js:309
- `lastMonths(n)` · js/finance.js:316
- `recurring()` · js/finance.js:318
- `liquidity()` · js/finance.js:330
- `avgMonthlyExpense()` · js/finance.js:331
- `cushion()` · js/finance.js:336
- `pace()` · js/finance.js:337
- `upcoming(days = 31)` · js/finance.js:342
- `forecast()` · js/finance.js:355
- `safeToSpend()` · js/finance.js:367
- `topMerchants(m, n = 5)` · js/finance.js:374
- `dailySpend(m)` · js/finance.js:375
- `goalSaved(g)` · js/finance.js:376
- `alerts()` · js/finance.js:378
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 406
- `cuotaAhorro(base)` · js/finance.js:408
- `matchTransfers(L)` · js/finance.js:409
- `taxGroups()` · js/finance.js:418
- `taxPrefetch(onStep)` · js/finance.js:423
- `taxCompute()` · js/finance.js:434
- `costBasis()` · js/finance.js:481
- `balancesAt(date)` · js/finance.js:482
- `modelo721(year)` · js/finance.js:483
- `taxSummary(year, extra = 0)` · js/finance.js:489
- `byCoin(disp)` · js/finance.js:494
- `taxCSV(year)` · js/finance.js:495
- `taxAIText(year)` · js/finance.js:504

## js/charts.js
### Estado de interfaz y gráficos interactivos SVG (propios, sin librerías) · línea 1
- `rangeBtns()` · js/charts.js:14
- `fmtChartMoney(eur, d = 0, sign = false)` · js/charts.js:16
- `svgLine(pts, { h, w, id = 'nw', col, axis = true } = )` · js/charts.js:25
- `svgCandles(candles, { h, w, id = 'ohlcv', sym = 'BTC', s)` · js/charts.js:48
- `svgCompare(m)` · js/charts.js:116
- `svgDays(m)` · js/charts.js:139
- `svgMonths(months)` · js/charts.js:155
- `spendCalendarHTML(m)` · js/charts.js:162
- `donut(entries, { id = 'cats', label = 'Gastado', to)` · js/charts.js:177
- `allocBar(parts)` · js/charts.js:184
- `bindCharts(root = document)` · js/charts.js:189

## js/importers.js
### Importadores universales (XLSX, CSV, OFX, QIF, JSON y extracción IA) · línea 1
- `unzip(buf)` · js/importers.js:4
- `readXlsx(buf)` · js/importers.js:19
- `parseCSV(text)` · js/importers.js:38
- `findHeader(rows, needles)` · js/importers.js:54
- `detect(rows)` · js/importers.js:66
- `col(hs, ...names)` · js/importers.js:70
- `parseBank(rows, fmt, head)` · js/importers.js:72
- `binanceKind(op, acct)` · js/importers.js:97
- `krakenKind(type, sub)` · js/importers.js:109
- `parseLedger(rows, fmt, head, map)` · js/importers.js:118
- `txNormDesc(s)` · js/importers.js:154
- `txDaysDiff(d1, d2)` · js/importers.js:162
- `txHasStampInDesc(desc)` · js/importers.js:168
- `txIsLikelySettlementDup(a, b)` · js/importers.js:172
- `pickKeeperTx(a, b)` · js/importers.js:190
- `findBankDuplicatePairs(txList, onlyAccId = '')` · js/importers.js:196
- `dedupeBankTransactions(stateObj, { markDeleted = true, onlyAccId = ')` · js/importers.js:225
- `parseOFX(text)` · js/importers.js:247
- `parseQIF(text)` · js/importers.js:258
- `readFile(file)` · js/importers.js:269
- `importFiles(files)` · js/importers.js:285
- `openImport(rows, det, fname, map)` · js/importers.js:299
- `openMapper(rows, fname, rawText = '')` · js/importers.js:336
- `openPositionsImport(rows, head, fname, map)` · js/importers.js:364
- `importBackup(o)` · js/importers.js:388
- `openAIImportModal(opts = {})` · js/importers.js:394

## js/live.js
### Datos en directo (WebSocket, precios, velas OHLCV, técnico, radar y TradingView) · línea 1
- `startLiveStream()` · js/live.js:6
- `stopLiveStream()` · js/live.js:45
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:50
- `checkPriceAlertsLive(sym, eur)` · js/live.js:72
- `refreshPrices(force = false)` · js/live.js:83
- `directPrices(cryptos)` · js/live.js:101
- `priceAt(sym, t)` · js/live.js:108
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:125
- `loadStrategyMarketData(force = false)` · js/live.js:147
- `calcTechnical(closes)` · js/live.js:162
- `loadAssetIntel(sym)` · js/live.js:173
- `loadRadar(silent = false)` · js/live.js:188
- `ensureRadarFresh()` · js/live.js:249
- `searchTickers(q)` · js/live.js:253
- `tvSymbol(sym)` · js/live.js:299
- `tradingViewURL(sym)` · js/live.js:314
- `exchangeTradeURL(ex, sym)` · js/live.js:318

## js/connectors.js
### Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker · línea 1
- `resetWorkerRoute()` · js/connectors.js:6
- `workerEndpoints()` · js/connectors.js:7
- `rememberWorkerMirrors(info)` · js/connectors.js:13
- `api(path, opts = {})` · js/connectors.js:24
- `syncBalances(manual = false)` · js/connectors.js:62
- `syncExchangeHistory(ex)` · js/connectors.js:96
- `syncOnChainWallets(manual = false)` · js/connectors.js:117
### Open Banking PSD2 gratuito (Enable Banking) · línea 140
- `isFileImportSrc(src)` · js/connectors.js:141
- `hasUploadedBankExcel(accId)` · js/connectors.js:145
- `purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: tru)` · js/connectors.js:148
- `purgeBankExcelByAccId(accId)` · js/connectors.js:176
- `reconcileEnableBankingAccounts()` · js/connectors.js:187
- `openBankConnectModal(initialFilter = '')` · js/connectors.js:221
- `startBankAuth(aspspName, country, maxValidSec = 0)` · js/connectors.js:261
- `quickAuthorizeSantander()` · js/connectors.js:275
- `handleBankCallback()` · js/connectors.js:291
- `syncConnectedBanks(manual = false, opts = {})` · js/connectors.js:348
- `saveVaultCredentials(group, opts = {})` · js/connectors.js:559
- `openConnectHub(initialTab = 'bancos')` · js/connectors.js:622
- `openCloudBackups()` · js/connectors.js:846
- `restoreCloudBackup(ts)` · js/connectors.js:861

## js/strategy.js
### Plan Interactivo Multi-Exchange (OKX + Kraken Spot/Margen/Futuros) · línea 1
- `strategyDefaults()` · js/strategy.js:8
- `getStrategy()` · js/strategy.js:40
- `saveStrategy(fn, msg, sync = true)` · js/strategy.js:62
### Indicadores técnicos semanales y diarios · línea 71
- `calcEMA(arr, period)` · js/strategy.js:72
- `calcRSI(arr, period = 14)` · js/strategy.js:80
- `closedWeeklyCloses(candles)` · js/strategy.js:97
- `calcStrategyIndicators(cfg)` · js/strategy.js:105
### Detección automática de aportes bancarios · línea 157
- `detectSantanderTransfers(cfg)` · js/strategy.js:158
### Telemetría viva multi-exchange (OKX + Kraken Spot/Margen/Futuros) · línea 172
- `readOkxSubaccount(apiKey, sym, haircutPct, mmrPct, fallbackPric)` · js/strategy.js:173
- `detectExchangePositions(cfg, usdFx, ind)` · js/strategy.js:206
- `computeStrategyState()` · js/strategy.js:301
### Motor de simulación interactiva del Plan · línea 332
- `computePlanSimulation(s)` · js/strategy.js:333
### Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) · línea 408
- `simulateAutoRepay(s, exitPriceUsd)` · js/strategy.js:409
- `strategyAlerts()` · js/strategy.js:427
- `strategySummaryForAI()` · js/strategy.js:447
### Gráficos SVG del Plan · línea 458
- `renderPlanPriceMapSVG(sim)` · js/strategy.js:459
- `sUsdRateFallback()` · js/strategy.js:508
- `renderPlanScenarioSVG(sim)` · js/strategy.js:510
- `renderPlanLiveStageHTML(s, sim)` · js/strategy.js:528
- `stratSimOutputHTML(simTax, s)` · js/strategy.js:567
- `renderPlanDetailsHTML(s, sim)` · js/strategy.js:575
- `renderStrategyView(isMobile = false)` · js/strategy.js:593
- `updatePlanLiveUI(changedKey = '')` · js/strategy.js:651
- `schedulePlanSave()` · js/strategy.js:674

## js/ai.js
### Copiloto de IA: Chat conversacional (Gemini / Local), análisis, categorización y extracción · línea 1
- `renderMarkdown(md)` · js/ai.js:4
- `portfolioMetricsFromPayload(rows)` · js/ai.js:36
- `aiPayload(kind)` · js/ai.js:41
- `aiContext()` · js/ai.js:60
- `localAdvice(kind)` · js/ai.js:62
- `localChatReply(q)` · js/ai.js:94
- `getActiveChat()` · js/ai.js:148
- `sendChatMessage(text)` · js/ai.js:159
- `runAI(kind)` · js/ai.js:188
- `parseJSONSafe(text)` · js/ai.js:206
- `aiCategorizeUnknowns()` · js/ai.js:212
- `aiParseImport(payload)` · js/ai.js:243

## js/views-desktop.js
### Vistas de Escritorio (Editorial Ledger) y componentes compartidos · línea 1
- `head(title, sub, actions = '')` · js/views-desktop.js:5
- `compactEmpty(title, text, action = '')` · js/views-desktop.js:8
- `changeCell(days, label)` · js/views-desktop.js:11
- `changeGridHTML(tag = 'div', attrs = '')` · js/views-desktop.js:15
- `accountLine(a, rows)` · js/views-desktop.js:40
- `homeAssets(rows)` · js/views-desktop.js:44
- `txItem(t)` · js/views-desktop.js:52
- `catRow(k, v, max, total, attrs)` · js/views-desktop.js:62
- `goalRow(g)` · js/views-desktop.js:70
- `holdingRow(x)` · js/views-desktop.js:75
- `accCard(a, rows)` · js/views-desktop.js:83
- `derivCardHTML(d)` · js/views-desktop.js:101
- `opsTable(ops, hideAcc = false)` · js/views-desktop.js:120
- `invDonut(list)` · js/views-desktop.js:125
- `workerInfoHTML(i)` · js/views-desktop.js:130
- `onboarding()` · js/views-desktop.js:138
- `renderDesktopTopbar()` · js/views-desktop.js:147
- `renderAIDrawer()` · js/views-desktop.js:149
- `renderFlowCard(m, monthCap, mt, s, cush, avgExp, up, isMobil)` · js/views-desktop.js:159
### 1. Inicio Escritorio (Editorial Ledger) · línea 202
- `vResumenDesktop()` · js/views-desktop.js:203
### 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) · línea 285
- `buildPortfolioContext()` · js/views-desktop.js:286
- `portfolioMetrics(list, total)` · js/views-desktop.js:297
- `watchlistSymbols(list)` · js/views-desktop.js:303
- `renderRadarPanel(compact = false)` · js/views-desktop.js:307
- `marketChartDeck(sym)` · js/views-desktop.js:396
- `vInvDesktop()` · js/views-desktop.js:420
### 3. Movimientos (Escritorio) · línea 494
- `filtered()` · js/views-desktop.js:495
- `vMovsDesktop()` · js/views-desktop.js:500
### 4. Cuentas y Detalle de Cuenta · línea 549
- `vAccountDetail(accId)` · js/views-desktop.js:550
- `vCuentasDesktop()` · js/views-desktop.js:593
### 5. Presupuestos y Alertas de precio · línea 610
- `vGoalsDesktop()` · js/views-desktop.js:611
### 6. Impuestos España · línea 628
- `vTax()` · js/views-desktop.js:629
### 7. Copiloto Studio (Escritorio) · línea 654
- `vCopilotDesktop()` · js/views-desktop.js:655
### 8. Ajustes · línea 676
- `vAjustes()` · js/views-desktop.js:678
- `vMasDesktop()` · js/views-desktop.js:705

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:68
- `vMovsMobile()` · js/views-mobile.js:117
- `vCuentasMobile()` · js/views-mobile.js:159
- `vCopilotMobile()` · js/views-mobile.js:171

## js/app.js
### Navegación, ventanas modales, acciones, gestos y arranque · línea 1
- `go(v, f)` · js/app.js:31
- `navBtn(id, n, i, clsName = 'nav')` · js/app.js:54
- `sideNav()` · js/app.js:58
- `sideAccountsHTML()` · js/app.js:70
- `drawerNav()` · js/app.js:85
- `renderNav()` · js/app.js:87
- `render()` · js/app.js:114
### PWA · línea 128
- `installState()` · js/app.js:133
- `installApp()` · js/app.js:134
- `repairPWA()` · js/app.js:139
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 145
- `modal(title, html)` · js/app.js:146
- `editTx(id)` · js/app.js:154
- `quickAdd()` · js/app.js:166
- `editOp(id)` · js/app.js:188
- `editDeriv(id)` · js/app.js:201
- `closeDerivModal(id)` · js/app.js:213
- `editAcc(id)` · js/app.js:219
- `editWalletModal()` · js/app.js:230
- `editGoal(id)` · js/app.js:238
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:248
- `openAddWatchModal()` · js/app.js:257
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:283
- `assetIntelHTML(sym)` · js/app.js:314
- `assetDetail(sym)` · js/app.js:323
- `openCommandPalette()` · js/app.js:336
### Drawer móvil, Drawer IA y Gestos · línea 377
- `toggleAIDrawer(force)` · js/app.js:378
- `resetDrawerGesture()` · js/app.js:385
- `openDrawer()` · js/app.js:386
- `closeDrawer()` · js/app.js:387
- `showSwipePill(side, label)` · js/app.js:390
- `hideSwipePill()` · js/app.js:401
- `hasScrollableParent(el)` · js/app.js:404
- `gPoint(e)` · js/app.js:415
- `gestureStart(e, isTouch = false)` · js/app.js:419
- `gestureMove(e, isTouch = false)` · js/app.js:443
- `gestureEnd(e, isTouch = false)` · js/app.js:502
### Acciones centralizadas · línea 533
- `confirmTwice(el)` · js/app.js:534
- `act(a, el)` · js/app.js:536
- `afterRender()` · js/app.js:885
- `refreshAll(force)` · js/app.js:917
- `init()` · js/app.js:928
