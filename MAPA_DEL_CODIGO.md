# MAPA DEL CÓDIGO · Finanzas v12

Generado automáticamente a partir de los módulos `js/*.js`.


## js/state.js
### Estado, almacenamiento local, sincronización cifrada y utilidades · línea 1
- `localDate(d)` · js/state.js:13
- `addDays(s, n)` · js/state.js:14
- `monthAdd(m, n)` · js/state.js:16
- `fmtDate(s, o)` · js/state.js:21
- `nf(n, d = 2, min = d)` · js/state.js:32
- `money(eur, opts = {})` · js/state.js:38
- `moneyBig(eur)` · js/state.js:47
- `toNum(v)` · js/state.js:54
- `toDate(v, dmy = true)` · js/state.js:64
- `download(name, text, type = 'application/json')` · js/state.js:77
- `copyText(t, msg = 'Copiado')` · js/state.js:81
- `defaults()` · js/state.js:152
- `load()` · js/state.js:175
- `migrate(o)` · js/state.js:180
- `bkRun(mode, fn)` · js/state.js:199
- `bkInit()` · js/state.js:211
- `autoBackup(force = false)` · js/state.js:225
- `backupInfo()` · js/state.js:240
- `restoreAutomaticBackup()` · js/state.js:241
- `persistState(silent = false)` · js/state.js:253
- `scheduleAutoBackup()` · js/state.js:271
- `save(sync = true)` · js/state.js:276
- `saveDeferred(sync = false)` · js/state.js:283
- `stateCoreJson()` · js/state.js:291
- `markStamp(grp, key)` · js/state.js:295
- `touchSetting(key)` · js/state.js:297
- `stampChanges(before)` · js/state.js:298
- `change(fn, msg)` · js/state.js:313
- `undo()` · js/state.js:320
- `toast(text, canUndo = false)` · js/state.js:329
### Sincronización cifrada entre dispositivos · línea 334
- `b64u(b)` · js/state.js:335
- `syncKey()` · js/state.js:337
- `syncId()` · js/state.js:338
- `syncPayload()` · js/state.js:339
- `encrypt(obj)` · js/state.js:340
- `decrypt(s)` · js/state.js:346
- `snapWins(a, b)` · js/state.js:352
- `mergeStates(local, remote)` · js/state.js:356
- `scheduleSync(ms = 1500)` · js/state.js:387
- `syncNow(manual = false)` · js/state.js:388
- `ago(t)` · js/state.js:448
- `paintSync()` · js/state.js:449
- `pairLink()` · js/state.js:456
- `isSafeWorkerUrl(u)` · js/state.js:462
- `readPair()` · js/state.js:471
- `instKey(a)` · js/state.js:506
- `assetColor(sym)` · js/state.js:515

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `beginCalcBatch()` · js/finance.js:21
- `endCalcBatch()` · js/finance.js:30
- `invalidateCalcCache()` · js/finance.js:31
- `calcMemo(key, fn)` · js/finance.js:32
- `merchantOf(desc)` · js/finance.js:60
- `fmtMerchant(s)` · js/finance.js:74
- `fmtFreq(days)` · js/finance.js:77
### Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso · línea 87
- `ownNames()` · js/finance.js:89
- `transferParty(desc)` · js/finance.js:97
- `sameOwner(party, n)` · js/finance.js:102
- `isSelfTransfer(t)` · js/finance.js:108
- `categorize(t)` · js/finance.js:112
- `reapplyRules()` · js/finance.js:123
- `selfTransferCandidates(m)` · js/finance.js:134
### Activos, divisas y normalización · línea 146
- `normAsset(a)` · js/finance.js:154
- `baseSym(instr)` · js/finance.js:159
- `ensureAsset(sym)` · js/finance.js:166
- `fx(cur)` · js/finance.js:168
- `priceEUR(sym)` · js/finance.js:169
- `fmtAssetPrice(sym, eur)` · js/finance.js:176
- `trackedAssets()` · js/finance.js:184
### Cartera, saldos y derivados en tiempo real · línea 193
- `bankBalance(a)` · js/finance.js:194
- `positionRows()` · js/finance.js:210
- `accValue(a, rows)` · js/finance.js:224
- `derivRows()` · js/finance.js:226
- `derivSummary()` · js/finance.js:338
- `netWorth()` · js/finance.js:350
- `investmentSummary()` · js/finance.js:359
- `snapshot()` · js/finance.js:372
- `bankHistory(days = 365)` · js/finance.js:378
- `reliableHistory(points)` · js/finance.js:396
- `netSeries(days)` · js/finance.js:407
- `changeWindow(days)` · js/finance.js:422
- `invSeries(days)` · js/finance.js:444
### Flujo mensual, previsiones y alertas · línea 474
- `monthTotals(m = monthKey(today()` · js/finance.js:475
- `lastMonths(n)` · js/finance.js:484
- `recurring()` · js/finance.js:486
- `liquidity()` · js/finance.js:500
- `avgMonthlyExpense()` · js/finance.js:501
- `cushion()` · js/finance.js:508
- `pace()` · js/finance.js:509
- `upcoming(days = 31)` · js/finance.js:516
- `forecast()` · js/finance.js:531
- `safeToSpend()` · js/finance.js:545
- `topMerchants(m, n = 5)` · js/finance.js:552
- `dailySpend(m)` · js/finance.js:553
- `dailyFlow(m)` · js/finance.js:560
- `goalSaved(g)` · js/finance.js:572
- `describeApiAlert(raw)` · js/finance.js:574
- `alerts()` · js/finance.js:611
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 646
- `cuotaAhorro(base)` · js/finance.js:648
- `matchTransfers(L)` · js/finance.js:649
- `taxGroups()` · js/finance.js:658
- `taxPrefetch(onStep)` · js/finance.js:663
- `taxCompute()` · js/finance.js:674
- `costBasis()` · js/finance.js:721
- `balancesAt(date)` · js/finance.js:728
- `modelo721(year)` · js/finance.js:729
- `taxSummary(year, extra = 0)` · js/finance.js:735
- `byCoin(disp)` · js/finance.js:740
- `taxCSV(year)` · js/finance.js:741
- `taxAIText(year)` · js/finance.js:750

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
- `dedupeBankTransactions(stateObj, { markDeleted = true, onlyAccId = ')` · js/importers.js:241
- `parseOFX(text)` · js/importers.js:263
- `parseQIF(text)` · js/importers.js:274
- `readFile(file)` · js/importers.js:285
- `importFiles(files)` · js/importers.js:301
- `openImport(rows, det, fname, map)` · js/importers.js:315
- `openMapper(rows, fname, rawText = '')` · js/importers.js:353
- `openPositionsImport(rows, head, fname, map)` · js/importers.js:381
- `importBackup(o)` · js/importers.js:405
- `openAIImportModal(opts = {})` · js/importers.js:411

## js/live.js
### Datos en directo (WebSocket, precios, velas OHLCV, técnico, radar y TradingView) · línea 1
- `startLiveStream()` · js/live.js:8
- `stopLiveStream()` · js/live.js:43
- `flushLiveDOM()` · js/live.js:50
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:98
- `checkPriceAlertsLive(sym, eur)` · js/live.js:109
- `refreshPrices(force = false)` · js/live.js:120
- `directPrices(cryptos)` · js/live.js:138
- `priceAt(sym, t)` · js/live.js:145
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:163
- `ensureCandles()` · js/live.js:175
- `fetchOHLCV(sym, interval, force, limit)` · js/live.js:181
- `loadStrategyMarketData(force = false)` · js/live.js:203
- `calcTechnical(closes)` · js/live.js:218
- `loadAssetIntel(sym)` · js/live.js:229
- `loadRadar(silent = false)` · js/live.js:244
- `ensureRadarFresh()` · js/live.js:305
- `searchTickers(q)` · js/live.js:309
- `tvSymbol(sym)` · js/live.js:355
- `tradingViewURL(sym)` · js/live.js:370
- `exchangeTradeURL(ex, sym, type = '')` · js/live.js:374
- `exchangeTradeLink(ex, sym, type = '', uaOverride = '')` · js/live.js:392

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
### Vincular otro dispositivo (enlace, compartir o QR) · línea 890
- `qrMatrix(text)` · js/connectors.js:891
- `qrSVG(text)` · js/connectors.js:938
- `pairDevice(how)` · js/connectors.js:942
### Avisos con la app cerrada (Web Push; los comprueba el Worker cada 10 minutos) · línea 957
- `pushPlan()` · js/connectors.js:959
- `uploadPushPlan(sub = null)` · js/connectors.js:969
- `schedulePushPlan()` · js/connectors.js:978
- `setPush(on)` · js/connectors.js:982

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
- `computeDerivScenario(ctx, shockPct = marketShock, includePlan = de)` · js/views-desktop.js:505
- `scenTrackHTML(p)` · js/views-desktop.js:555
- `renderDerivScenarioOutHTML(ctx)` · js/views-desktop.js:567
- `renderDerivsView(ctx, isMobile = false)` · js/views-desktop.js:595
- `vInvDesktop()` · js/views-desktop.js:633
- `selfTransferCalloutHTML(m)` · js/views-desktop.js:688
### 3. Movimientos (compartido + Escritorio) · línea 694
- `filtered()` · js/views-desktop.js:696
- `buildMovsContext()` · js/views-desktop.js:701
- `renderMovsListHTML(rows, isDesktop)` · js/views-desktop.js:730
- `vMovsDesktop()` · js/views-desktop.js:761
### 4. Cuentas y Detalle de Cuenta · línea 792
- `vAccountDetail(accId)` · js/views-desktop.js:793
- `accGroupsHTML(nw, tpl)` · js/views-desktop.js:837
- `vCuentasDesktop()` · js/views-desktop.js:844
### 5. Presupuestos y Alertas de precio · línea 857
- `vGoalsDesktop()` · js/views-desktop.js:858
### 6. Impuestos España · línea 880
- `vTax()` · js/views-desktop.js:881
### 7. Copiloto Studio (Escritorio) · línea 906
- `vCopilotDesktop()` · js/views-desktop.js:909
### 8. Ajustes · línea 926
- `vAjustes()` · js/views-desktop.js:928

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:35
- `vMovsMobile()` · js/views-mobile.js:63
- `vCuentasMobile()` · js/views-mobile.js:84
- `vCopilotMobile()` · js/views-mobile.js:96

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
### PWA · línea 154
- `installState()` · js/app.js:159
- `installApp()` · js/app.js:160
- `repairPWA()` · js/app.js:165
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 171
- `modal(title, html)` · js/app.js:172
- `setTxCategory(t, cat, all)` · js/app.js:183
- `quickCat(id)` · js/app.js:191
- `editTx(id)` · js/app.js:196
- `quickAdd()` · js/app.js:208
- `editOp(id)` · js/app.js:230
- `editDeriv(id)` · js/app.js:243
- `closeDerivModal(id)` · js/app.js:255
- `editAcc(id)` · js/app.js:261
- `editWalletModal()` · js/app.js:272
- `editGoal(id)` · js/app.js:280
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:290
- `openAddWatchModal()` · js/app.js:299
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:325
- `assetIntelHTML(sym)` · js/app.js:356
- `assetDetail(sym)` · js/app.js:365
- `openCommandPalette()` · js/app.js:378
### Drawer móvil y Gestos · línea 419
- `resetDrawerGesture()` · js/app.js:420
- `openDrawer()` · js/app.js:421
- `closeDrawer()` · js/app.js:422
- `showSwipePill(side, label)` · js/app.js:425
- `hideSwipePill()` · js/app.js:436
- `hasScrollableParent(el)` · js/app.js:439
- `gPoint(e)` · js/app.js:444
- `bindGestureMove()` · js/app.js:451
- `unbindGestureMove()` · js/app.js:457
- `gestureStart(e, isTouch = false)` · js/app.js:463
- `gestureMove(e, isTouch = false)` · js/app.js:491
- `gestureEnd(e, isTouch = false)` · js/app.js:554
### Acciones centralizadas · línea 590
- `confirmTwice(el)` · js/app.js:591
- `act(a, el)` · js/app.js:593
- `openShared()` · js/app.js:1069
- `afterRender()` · js/app.js:1078
- `refreshAll(force)` · js/app.js:1109
- `readWorkerInputs(allowEmpty)` · js/app.js:1120
- `init()` · js/app.js:1136
