# MAPA DEL CÓDIGO · Finanzas v12

Generado automáticamente a partir de los módulos `js/*.js`.


## js/state.js
### Estado, almacenamiento local, sincronización cifrada y utilidades · línea 1
- `localDate(d)` · js/state.js:13
- `addDays(s, n)` · js/state.js:14
- `monthAdd(m, n)` · js/state.js:16
- `fmtDate(s, o)` · js/state.js:21
- `nf(n, d = 2, min = d)` · js/state.js:29
- `money(eur, opts = {})` · js/state.js:35
- `moneyBig(eur)` · js/state.js:44
- `toNum(v)` · js/state.js:51
- `toDate(v, dmy = true)` · js/state.js:61
- `download(name, text, type = 'application/json')` · js/state.js:74
- `copyText(t, msg = 'Copiado')` · js/state.js:78
- `defaults()` · js/state.js:149
- `load()` · js/state.js:172
- `migrate(o)` · js/state.js:177
- `autoBackup(force = false)` · js/state.js:194
- `backupInfo()` · js/state.js:215
- `restoreAutomaticBackup()` · js/state.js:216
- `persistState(silent = false)` · js/state.js:227
- `scheduleAutoBackup()` · js/state.js:245
- `save(sync = true)` · js/state.js:250
- `saveDeferred(sync = false)` · js/state.js:257
- `stateCoreJson()` · js/state.js:265
- `stampChanges(before)` · js/state.js:269
- `change(fn, msg)` · js/state.js:285
- `undo()` · js/state.js:292
- `toast(text, canUndo = false)` · js/state.js:301
### Sincronización cifrada entre dispositivos · línea 306
- `b64u(b)` · js/state.js:307
- `syncKey()` · js/state.js:309
- `syncId()` · js/state.js:310
- `syncPayload()` · js/state.js:311
- `encrypt(obj)` · js/state.js:312
- `decrypt(s)` · js/state.js:318
- `mergeStates(local, remote)` · js/state.js:323
- `scheduleSync(ms = 1500)` · js/state.js:354
- `syncNow(manual = false)` · js/state.js:355
- `ago(t)` · js/state.js:413
- `paintSync()` · js/state.js:414
- `pairLink()` · js/state.js:421
- `isSafeWorkerUrl(u)` · js/state.js:427
- `readPair()` · js/state.js:436
- `instKey(a)` · js/state.js:471
- `assetColor(sym)` · js/state.js:480

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `beginCalcBatch()` · js/finance.js:21
- `endCalcBatch()` · js/finance.js:22
- `invalidateCalcCache()` · js/finance.js:23
- `calcMemo(key, fn)` · js/finance.js:24
- `merchantOf(desc)` · js/finance.js:51
- `fmtMerchant(s)` · js/finance.js:65
- `fmtFreq(days)` · js/finance.js:68
### Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso · línea 78
- `ownNames()` · js/finance.js:80
- `transferParty(desc)` · js/finance.js:88
- `sameOwner(party, n)` · js/finance.js:93
- `isSelfTransfer(t)` · js/finance.js:99
- `categorize(t)` · js/finance.js:103
- `reapplyRules()` · js/finance.js:114
- `selfTransferCandidates(m)` · js/finance.js:125
### Activos, divisas y normalización · línea 137
- `normAsset(a)` · js/finance.js:145
- `baseSym(instr)` · js/finance.js:150
- `ensureAsset(sym)` · js/finance.js:157
- `fx(cur)` · js/finance.js:159
- `priceEUR(sym)` · js/finance.js:160
- `fmtAssetPrice(sym, eur)` · js/finance.js:167
- `trackedAssets()` · js/finance.js:175
### Cartera, saldos y derivados en tiempo real · línea 184
- `bankBalance(a)` · js/finance.js:185
- `positionRows()` · js/finance.js:201
- `accValue(a, rows)` · js/finance.js:215
- `derivRows()` · js/finance.js:217
- `derivSummary()` · js/finance.js:329
- `netWorth()` · js/finance.js:341
- `investmentSummary()` · js/finance.js:350
- `snapshot()` · js/finance.js:363
- `bankHistory(days = 365)` · js/finance.js:369
- `reliableHistory(points)` · js/finance.js:387
- `netSeries(days)` · js/finance.js:398
- `changeWindow(days)` · js/finance.js:413
- `invSeries(days)` · js/finance.js:435
### Flujo mensual, previsiones y alertas · línea 465
- `monthTotals(m = monthKey(today()` · js/finance.js:466
- `lastMonths(n)` · js/finance.js:475
- `recurring()` · js/finance.js:477
- `liquidity()` · js/finance.js:491
- `avgMonthlyExpense()` · js/finance.js:492
- `cushion()` · js/finance.js:499
- `pace()` · js/finance.js:500
- `upcoming(days = 31)` · js/finance.js:507
- `forecast()` · js/finance.js:522
- `safeToSpend()` · js/finance.js:536
- `topMerchants(m, n = 5)` · js/finance.js:543
- `dailySpend(m)` · js/finance.js:544
- `dailyFlow(m)` · js/finance.js:551
- `goalSaved(g)` · js/finance.js:563
- `describeApiAlert(raw)` · js/finance.js:565
- `alerts()` · js/finance.js:602
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 637
- `cuotaAhorro(base)` · js/finance.js:639
- `matchTransfers(L)` · js/finance.js:640
- `taxGroups()` · js/finance.js:649
- `taxPrefetch(onStep)` · js/finance.js:654
- `taxCompute()` · js/finance.js:665
- `costBasis()` · js/finance.js:712
- `balancesAt(date)` · js/finance.js:719
- `modelo721(year)` · js/finance.js:720
- `taxSummary(year, extra = 0)` · js/finance.js:726
- `byCoin(disp)` · js/finance.js:731
- `taxCSV(year)` · js/finance.js:732
- `taxAIText(year)` · js/finance.js:741

## js/charts.js
### Estado de interfaz y gráficos interactivos SVG (propios, sin librerías) · línea 1
- `rangeBtns()` · js/charts.js:14
- `fmtChartMoney(eur, d = 0, sign = false)` · js/charts.js:16
- `svgLine(pts, { h, w, id = 'nw', col, axis = true } = )` · js/charts.js:25
- `svgCandles(candles, { h, w, id = 'ohlcv', sym = 'BTC', s)` · js/charts.js:48
- `svgCompare(m)` · js/charts.js:116
- `dayReadoutHTML(k, row, hint = '')` · js/charts.js:140
- `svgDays(m)` · js/charts.js:150
- `svgMonths(months)` · js/charts.js:200
- `spendCalendarHTML(m)` · js/charts.js:207
- `donut(entries, { id = 'cats', label = 'Gastado', to)` · js/charts.js:231
- `bindCharts(root = document)` · js/charts.js:238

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
- `findBankDuplicatePairs(txList, onlyAccId = '')` · js/importers.js:197
- `_findBankDuplicatePairsRaw(txList, onlyAccId = '')` · js/importers.js:208
- `dedupeBankTransactions(stateObj, { markDeleted = true, onlyAccId = ')` · js/importers.js:237
- `parseOFX(text)` · js/importers.js:259
- `parseQIF(text)` · js/importers.js:270
- `readFile(file)` · js/importers.js:281
- `importFiles(files)` · js/importers.js:297
- `openImport(rows, det, fname, map)` · js/importers.js:311
- `openMapper(rows, fname, rawText = '')` · js/importers.js:349
- `openPositionsImport(rows, head, fname, map)` · js/importers.js:377
- `importBackup(o)` · js/importers.js:401
- `openAIImportModal(opts = {})` · js/importers.js:407

## js/live.js
### Datos en directo (WebSocket, precios, velas OHLCV, técnico, radar y TradingView) · línea 1
- `startLiveStream()` · js/live.js:8
- `stopLiveStream()` · js/live.js:42
- `flushLiveDOM()` · js/live.js:49
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:93
- `checkPriceAlertsLive(sym, eur)` · js/live.js:104
- `refreshPrices(force = false)` · js/live.js:115
- `directPrices(cryptos)` · js/live.js:133
- `priceAt(sym, t)` · js/live.js:140
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:157
- `loadStrategyMarketData(force = false)` · js/live.js:179
- `calcTechnical(closes)` · js/live.js:194
- `loadAssetIntel(sym)` · js/live.js:205
- `loadRadar(silent = false)` · js/live.js:220
- `ensureRadarFresh()` · js/live.js:281
- `searchTickers(q)` · js/live.js:285
- `tvSymbol(sym)` · js/live.js:331
- `tradingViewURL(sym)` · js/live.js:346
- `exchangeTradeURL(ex, sym, type = '')` · js/live.js:350
- `exchangeTradeLink(ex, sym, type = '', uaOverride = '')` · js/live.js:368

## js/connectors.js
### Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker · línea 1
- `resetWorkerRoute()` · js/connectors.js:6
- `workerEndpoints()` · js/connectors.js:7
- `rememberWorkerMirrors(info)` · js/connectors.js:16
- `api(path, opts = {})` · js/connectors.js:27
- `syncBalances(manual = false)` · js/connectors.js:65
- `syncExchangeHistory(ex)` · js/connectors.js:104
- `syncOnChainWallets(manual = false)` · js/connectors.js:125
### Open Banking PSD2 gratuito (Enable Banking) · línea 148
- `isFileImportSrc(src)` · js/connectors.js:149
- `hasUploadedBankExcel(accId)` · js/connectors.js:153
- `purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: tru)` · js/connectors.js:156
- `purgeBankExcelByAccId(accId)` · js/connectors.js:184
- `reconcileEnableBankingAccounts()` · js/connectors.js:195
- `openBankConnectModal(initialFilter = '')` · js/connectors.js:229
- `startBankAuth(aspspName, country, maxValidSec = 0)` · js/connectors.js:269
- `quickAuthorizeSantander()` · js/connectors.js:283
- `handleBankCallback()` · js/connectors.js:299
- `syncConnectedBanks(manual = false, opts = {})` · js/connectors.js:356
- `saveVaultCredentials(group, opts = {})` · js/connectors.js:567
- `openConnectHub(initialTab = 'bancos')` · js/connectors.js:630
- `openCloudBackups()` · js/connectors.js:854
- `restoreCloudBackup(ts)` · js/connectors.js:869

## js/strategy.js
### Plan Interactivo Multi-Exchange (OKX Spot Margin + Kraken + Derivados) · línea 1
- `defaultPlanLadder()` · js/strategy.js:9
- `twoStepLadder()` · js/strategy.js:18
- `strategyDefaults()` · js/strategy.js:25
- `getStrategy()` · js/strategy.js:59
- `saveStrategy(fn, msg, sync = true)` · js/strategy.js:88
### Indicadores técnicos semanales y diarios · línea 97
- `calcEMA(arr, period)` · js/strategy.js:98
- `calcRSI(arr, period = 14)` · js/strategy.js:106
- `closedWeeklyCloses(candles)` · js/strategy.js:123
- `calcStrategyIndicators(cfg)` · js/strategy.js:131
### Detección automática de aportes bancarios · línea 183
- `detectSantanderTransfers(cfg)` · js/strategy.js:184
### Telemetría viva multi-exchange (OKX + Kraken + Derivados manuales + Órdenes) · línea 198
- `readOkxSubaccount(apiKey, sym, bufferPct, fallbackPrice)` · js/strategy.js:199
- `detectExchangePositions(cfg, usdFx, ind)` · js/strategy.js:232
- `computeStrategyState()` · js/strategy.js:387
### Motor de escalera DCA progresiva, escudo y escenarios · línea 417
- `planHealthForDist(liqDistPct, hasDebt)` · js/strategy.js:418
- `computePlanSimulation(s)` · js/strategy.js:427
### Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) · línea 626
- `simulateAutoRepay(s, exitPriceUsd, scope = planAutoRepayScope)` · js/strategy.js:627
- `strategyAlerts()` · js/strategy.js:652
- `strategySummaryForAI()` · js/strategy.js:707
### Gráfico SVG del Plan (3 zonas limpias: histórico, niveles y etiquetas sin solape) · línea 738
- `renderPlanPriceMapSVG(sim)` · js/strategy.js:739
- `renderPlanScenarioHTML(sim)` · js/strategy.js:909
- `stratSimOutputHTML(simTax)` · js/strategy.js:939
- `renderPlanAutoRepayHTML(s, sim)` · js/strategy.js:949
- `renderPlanLiveStageHTML(s, sim)` · js/strategy.js:961
- `rungMetaHTML(r, targetExitUsd)` · js/strategy.js:1012
- `renderPlanLadderPanelHTML(s, sim)` · js/strategy.js:1026
- `renderPlanDetailsHTML(s, sim)` · js/strategy.js:1074
- `renderStrategyView(isMobile = false)` · js/strategy.js:1093
- `updatePlanLiveUI(changedKey = '')` · js/strategy.js:1131
- `schedulePlanSave()` · js/strategy.js:1172

## js/ai.js
### Copiloto de IA: Chat conversacional (Gemini / Local), análisis, categorización y extracción · línea 1
- `renderMarkdown(md)` · js/ai.js:4
- `portfolioMetricsFromPayload(rows)` · js/ai.js:37
- `aiPayload(kind)` · js/ai.js:42
- `aiContext()` · js/ai.js:61
- `localAdvice(kind)` · js/ai.js:63
- `localChatReply(q)` · js/ai.js:95
- `getActiveChat()` · js/ai.js:156
- `isPoisonedFallbackMsg(m)` · js/ai.js:167
- `sendChatMessage(text, opts = {})` · js/ai.js:172
- `runAI(kind)` · js/ai.js:207
- `parseJSONSafe(text)` · js/ai.js:225
- `aiCategorizeUnknowns()` · js/ai.js:231
- `aiParseImport(payload)` · js/ai.js:269

## js/views-desktop.js
### Vistas de Escritorio (Editorial Ledger) y componentes compartidos · línea 1
- `head(title, sub, actions = '')` · js/views-desktop.js:5
- `compactEmpty(title, text, action = '')` · js/views-desktop.js:11
### Avatares, reparto del dinero y avisos agrupados (diseño «Claridad») · línea 14
- `catAvatar(c, size = '')` · js/views-desktop.js:16
- `accHue(a)` · js/views-desktop.js:19
- `accAvatar(a, size = '')` · js/views-desktop.js:25
- `assetAvatar(sym, debt = false, size = '')` · js/views-desktop.js:30
- `riskTone(dist)` · js/views-desktop.js:34
- `moneySplitHTML(nw, inv, ds)` · js/views-desktop.js:35
- `alertGroups(list)` · js/views-desktop.js:54
- `alertsHTML(list, max = 3)` · js/views-desktop.js:73
- `changeCell(days, label)` · js/views-desktop.js:86
- `changeGridHTML(tag = 'div', attrs = '')` · js/views-desktop.js:91
- `accountLine(a, rows)` · js/views-desktop.js:119
- `homeAssets(rows)` · js/views-desktop.js:123
- `txItem(t)` · js/views-desktop.js:131
- `catRow(k, v, max, total, attrs)` · js/views-desktop.js:141
- `goalRow(g)` · js/views-desktop.js:149
- `holdingRow(x)` · js/views-desktop.js:154
- `accMeta(a, rows)` · js/views-desktop.js:162
- `accCard(a, rows)` · js/views-desktop.js:178
- `accRow(a, rows)` · js/views-desktop.js:184
- `derivCardHTML(d)` · js/views-desktop.js:190
- `opsTable(ops, hideAcc = false)` · js/views-desktop.js:222
- `invDonut(list)` · js/views-desktop.js:227
- `workerInfoHTML(i)` · js/views-desktop.js:232
- `onboarding()` · js/views-desktop.js:240
- `safeHref(u)` · js/views-desktop.js:249
- `renderAIMsgHTML(m, idx)` · js/views-desktop.js:253
- `renderFlowCard(m, monthCap, mt, up, isMobile = false, extraH)` · js/views-desktop.js:262
### 1. Inicio Escritorio (Editorial Ledger) · línea 321
- `vResumenDesktop()` · js/views-desktop.js:322
### 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) · línea 368
- `buildPortfolioContext()` · js/views-desktop.js:369
- `portfolioMetrics(list, total)` · js/views-desktop.js:380
- `watchlistSymbols(list)` · js/views-desktop.js:386
- `renderRadarPanel(compact = false)` · js/views-desktop.js:390
- `marketChartDeck(sym)` · js/views-desktop.js:479
- `computeDerivScenario(ctx, shockPct = marketShock, includePlan = de)` · js/views-desktop.js:503
- `scenTrackHTML(p)` · js/views-desktop.js:553
- `renderDerivScenarioOutHTML(ctx)` · js/views-desktop.js:565
- `renderDerivsView(ctx, isMobile = false)` · js/views-desktop.js:593
- `vInvDesktop()` · js/views-desktop.js:631
- `selfTransferCalloutHTML(m)` · js/views-desktop.js:686
### 3. Movimientos (compartido + Escritorio) · línea 692
- `filtered()` · js/views-desktop.js:694
- `buildMovsContext()` · js/views-desktop.js:699
- `renderMovsListHTML(rows, isDesktop)` · js/views-desktop.js:728
- `vMovsDesktop()` · js/views-desktop.js:740
### 4. Cuentas y Detalle de Cuenta · línea 780
- `vAccountDetail(accId)` · js/views-desktop.js:781
- `vCuentasDesktop()` · js/views-desktop.js:824
### 5. Presupuestos y Alertas de precio · línea 841
- `vGoalsDesktop()` · js/views-desktop.js:842
### 6. Impuestos España · línea 864
- `vTax()` · js/views-desktop.js:865
### 7. Copiloto Studio (Escritorio) · línea 890
- `vCopilotDesktop()` · js/views-desktop.js:891
### 8. Ajustes · línea 912
- `vAjustes()` · js/views-desktop.js:914

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:35
- `vMovsMobile()` · js/views-mobile.js:66
- `vCuentasMobile()` · js/views-mobile.js:97
- `vCopilotMobile()` · js/views-mobile.js:114

## js/app.js
### Navegación, ventanas modales, acciones, gestos y arranque · línea 1
- `go(v, f)` · js/app.js:30
- `navBtn(id, n, i, clsName = 'nav')` · js/app.js:54
- `sideNav()` · js/app.js:58
- `sideAccountsHTML()` · js/app.js:70
- `drawerNav()` · js/app.js:85
- `updateChromeIcons()` · js/app.js:88
- `renderNav()` · js/app.js:103
- `render()` · js/app.js:135
### PWA · línea 153
- `installState()` · js/app.js:158
- `installApp()` · js/app.js:159
- `repairPWA()` · js/app.js:164
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 170
- `modal(title, html)` · js/app.js:171
- `editTx(id)` · js/app.js:179
- `quickAdd()` · js/app.js:191
- `editOp(id)` · js/app.js:213
- `editDeriv(id)` · js/app.js:226
- `closeDerivModal(id)` · js/app.js:238
- `editAcc(id)` · js/app.js:244
- `editWalletModal()` · js/app.js:255
- `editGoal(id)` · js/app.js:263
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:273
- `openAddWatchModal()` · js/app.js:282
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:308
- `assetIntelHTML(sym)` · js/app.js:339
- `assetDetail(sym)` · js/app.js:348
- `openCommandPalette()` · js/app.js:361
### Drawer móvil y Gestos · línea 402
- `resetDrawerGesture()` · js/app.js:403
- `openDrawer()` · js/app.js:404
- `closeDrawer()` · js/app.js:405
- `showSwipePill(side, label)` · js/app.js:408
- `hideSwipePill()` · js/app.js:419
- `hasScrollableParent(el)` · js/app.js:422
- `gPoint(e)` · js/app.js:427
- `bindGestureMove()` · js/app.js:434
- `unbindGestureMove()` · js/app.js:440
- `gestureStart(e, isTouch = false)` · js/app.js:446
- `gestureMove(e, isTouch = false)` · js/app.js:474
- `gestureEnd(e, isTouch = false)` · js/app.js:533
### Acciones centralizadas · línea 565
- `confirmTwice(el)` · js/app.js:566
- `act(a, el)` · js/app.js:568
- `afterRender()` · js/app.js:1049
- `refreshAll(force)` · js/app.js:1079
- `readWorkerInputs(allowEmpty)` · js/app.js:1090
- `init()` · js/app.js:1106
