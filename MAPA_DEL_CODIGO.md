# MAPA DEL CÓDIGO · Finanzas v12

Generado automáticamente a partir de los módulos `js/*.js`.


## js/state.js
### Estado, almacenamiento local, sincronización cifrada y utilidades · línea 1
- `localDate(d)` · js/state.js:14
- `addDays(s, n)` · js/state.js:15
- `monthAdd(m, n)` · js/state.js:17
- `fmtDate(s, o)` · js/state.js:21
- `nf(n, d = 2, min = d)` · js/state.js:32
- `money(eur, opts = {})` · js/state.js:38
- `moneyBig(eur)` · js/state.js:47
- `toNum(v)` · js/state.js:54
- `toDate(v, dmy = true)` · js/state.js:64
- `download(name, text, type = 'application/json')` · js/state.js:77
- `copyText(t, msg = 'Copiado')` · js/state.js:81
- `defaults()` · js/state.js:150
- `load()` · js/state.js:173
- `migrate(o)` · js/state.js:178
- `bkRun(mode, fn)` · js/state.js:197
- `bkInit()` · js/state.js:209
- `autoBackup(force = false)` · js/state.js:223
- `backupInfo()` · js/state.js:238
- `restoreAutomaticBackup()` · js/state.js:239
- `persistState(silent = false)` · js/state.js:250
- `scheduleAutoBackup()` · js/state.js:270
- `touchState(light = false)` · js/state.js:280
- `clearPendingSave()` · js/state.js:287
- `flushSave()` · js/state.js:291
- `queueSave(ms, quiet = false)` · js/state.js:293
- `save(sync = true, light = false)` · js/state.js:302
- `saveDeferred(sync = false, light = true, ms = 180)` · js/state.js:304
- `saveQuiet()` · js/state.js:306
- `stateCoreJson()` · js/state.js:310
- `coreSnapshot()` · js/state.js:315
- `restoreSnapshot(s, caches)` · js/state.js:320
- `markStamp(grp, key)` · js/state.js:325
- `touchSetting(key)` · js/state.js:327
- `stampChanges(before, snap)` · js/state.js:328
- `change(fn, msg)` · js/state.js:347
- `undo()` · js/state.js:356
- `toast(text, canUndo = false)` · js/state.js:365
### Sincronización cifrada entre dispositivos · línea 370
- `b64u(b)` · js/state.js:371
- `syncKey()` · js/state.js:373
- `syncId()` · js/state.js:374
- `syncPayload()` · js/state.js:376
- `encrypt(obj)` · js/state.js:377
- `decrypt(s)` · js/state.js:383
- `snapWins(a, b)` · js/state.js:389
- `mergeStates(local, remote)` · js/state.js:393
- `scheduleSync(ms = 1500)` · js/state.js:424
- `syncNow(manual = false)` · js/state.js:425
- `ago(t)` · js/state.js:485
- `paintSync()` · js/state.js:486
- `pairLink()` · js/state.js:493
- `isSafeWorkerUrl(u)` · js/state.js:499
- `readPair()` · js/state.js:508
- `instKey(a)` · js/state.js:543
- `assetColor(sym)` · js/state.js:552

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `beginCalcBatch()` · js/finance.js:21
- `endCalcBatch()` · js/finance.js:27
- `invalidateCalcCache()` · js/finance.js:28
- `invalidatePriceCache(prev = state.updated)` · js/finance.js:29
- `calcMemo(key, fn, cache = _calcCache)` · js/finance.js:33
- `txIndex()` · js/finance.js:39
- `merchantOf(desc)` · js/finance.js:81
- `fmtMerchant(s)` · js/finance.js:95
- `fmtFreq(days)` · js/finance.js:98
### Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso · línea 109
- `ownNames()` · js/finance.js:111
- `transferParty(desc)` · js/finance.js:119
- `sameOwner(party, n)` · js/finance.js:124
- `isSelfTransfer(t)` · js/finance.js:130
- `categorize(t)` · js/finance.js:134
- `reapplyRules()` · js/finance.js:150
- `selfTransferCandidates(m)` · js/finance.js:161
### Activos, divisas y normalización · línea 173
- `normAsset(a)` · js/finance.js:179
- `baseSym(instr)` · js/finance.js:184
- `ensureAsset(sym)` · js/finance.js:191
- `fx(cur)` · js/finance.js:193
- `priceEUR(sym)` · js/finance.js:194
- `fmtAssetPrice(sym, eur)` · js/finance.js:201
- `trackedAssets()` · js/finance.js:209
### Cartera, saldos y derivados en tiempo real · línea 218
- `bankBalance(a)` · js/finance.js:219
- `positionRows()` · js/finance.js:235
- `accValue(a, rows)` · js/finance.js:249
- `derivRows()` · js/finance.js:251
- `derivSummary()` · js/finance.js:363
- `netWorth()` · js/finance.js:375
- `investmentSummary()` · js/finance.js:384
- `snapshot()` · js/finance.js:397
- `bankHistory(days = 365)` · js/finance.js:404
- `reliableHistory(points)` · js/finance.js:421
- `netSeries(days)` · js/finance.js:432
- `changeWindow(days)` · js/finance.js:447
- `invSeries(days)` · js/finance.js:469
### Flujo mensual, previsiones y alertas · línea 499
- `monthTotals(m = monthKey(today()` · js/finance.js:500
- `lastMonths(n)` · js/finance.js:509
- `recurring()` · js/finance.js:511
- `avgMonthlyExpense()` · js/finance.js:543
- `cushion()` · js/finance.js:550
- `pace()` · js/finance.js:551
- `upcoming(days = 31)` · js/finance.js:558
- `forecast()` · js/finance.js:574
- `safeToSpend()` · js/finance.js:588
- `dailySpend(m)` · js/finance.js:595
- `dailyFlow(m)` · js/finance.js:602
- `goalSaved(g)` · js/finance.js:613
- `describeApiAlert(raw)` · js/finance.js:615
- `oddSpends()` · js/finance.js:653
- `alerts()` · js/finance.js:665
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 699
- `cuotaAhorro(base)` · js/finance.js:701
- `matchTransfers(L)` · js/finance.js:702
- `taxGroups()` · js/finance.js:711
- `taxPrefetch(onStep)` · js/finance.js:716
- `taxCompute()` · js/finance.js:727
- `costBasis()` · js/finance.js:774
- `balancesAt(date)` · js/finance.js:781
- `modelo721(year)` · js/finance.js:782
- `taxSummary(year, extra = 0)` · js/finance.js:788
- `byCoin(disp)` · js/finance.js:793
- `taxCSV(year)` · js/finance.js:794
- `taxAIText(year)` · js/finance.js:803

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
- `txDaysDiff(d1, d2)` · js/importers.js:159
- `txHasStampInDesc(desc)` · js/importers.js:165
- `txIsLikelySettlementDup(a, b)` · js/importers.js:169
- `pickKeeperTx(a, b)` · js/importers.js:187
- `findBankDuplicatePairs(txList, onlyAccId = '')` · js/importers.js:193
- `_findBankDuplicatePairsRaw(txList, onlyAccId = '')` · js/importers.js:200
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
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:99
- `checkPriceAlertsLive(sym, eur)` · js/live.js:110
- `refreshPrices(force = false)` · js/live.js:121
- `directPrices(cryptos)` · js/live.js:139
- `priceAt(sym, t)` · js/live.js:146
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:164
- `ensureCandles()` · js/live.js:176
- `fetchOHLCV(sym, interval, force, limit)` · js/live.js:182
- `loadStrategyMarketData(force = false)` · js/live.js:204
- `calcTechnical(closes)` · js/live.js:219
- `loadAssetIntel(sym)` · js/live.js:230
- `loadRadar(silent = false)` · js/live.js:245
- `ensureRadarFresh()` · js/live.js:306
- `searchTickers(q)` · js/live.js:310
- `tvSymbol(sym)` · js/live.js:356
- `tradingViewURL(sym)` · js/live.js:371
- `exchangeTradeURL(ex, sym, type = '')` · js/live.js:375
- `exchangeTradeLink(ex, sym, type = '', uaOverride = '')` · js/live.js:393

## js/connectors.js
### Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker · línea 1
- `resetWorkerRoute()` · js/connectors.js:6
- `workerEndpoints()` · js/connectors.js:7
- `rememberWorkerMirrors(info)` · js/connectors.js:16
- `api(path, opts = {})` · js/connectors.js:27
- `syncBalances(manual = false)` · js/connectors.js:66
- `syncExchangeHistory(ex)` · js/connectors.js:105
- `syncOnChainWallets(manual = false)` · js/connectors.js:126
### Open Banking PSD2 gratuito (Enable Banking) · línea 149
- `isFileImportSrc(src)` · js/connectors.js:150
- `hasUploadedBankExcel(accId)` · js/connectors.js:154
- `purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: tru)` · js/connectors.js:157
- `purgeBankExcelByAccId(accId)` · js/connectors.js:185
- `reconcileEnableBankingAccounts()` · js/connectors.js:196
- `openBankConnectModal(initialFilter = '')` · js/connectors.js:230
- `startBankAuth(aspspName, country, maxValidSec = 0)` · js/connectors.js:270
- `quickAuthorizeSantander()` · js/connectors.js:284
- `handleBankCallback()` · js/connectors.js:300
- `syncConnectedBanks(manual = false, opts = {})` · js/connectors.js:357
- `saveVaultCredentials(group, opts = {})` · js/connectors.js:568
- `openConnectHub(initialTab = 'bancos')` · js/connectors.js:631
- `openCloudBackups()` · js/connectors.js:855
- `restoreCloudBackup(ts)` · js/connectors.js:870
### Vincular otro dispositivo (enlace, compartir o QR) · línea 891
- `qrMatrix(text)` · js/connectors.js:892
- `qrSVG(text)` · js/connectors.js:939
- `pairDevice(how)` · js/connectors.js:943
### Avisos con la app cerrada (Web Push; los comprueba el Worker cada 10 minutos) · línea 958
- `pushPlan()` · js/connectors.js:960
- `uploadPushPlan(sub = null)` · js/connectors.js:970
- `schedulePushPlan()` · js/connectors.js:979
- `setPush(on)` · js/connectors.js:983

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
- `closedWeeklyCloses(candles)` · js/strategy.js:126
- `calcStrategyIndicators()` · js/strategy.js:134
### Detección automática de aportes bancarios · línea 172
- `detectSantanderTransfers(cfg)` · js/strategy.js:173
### Telemetría viva multi-exchange (OKX + Kraken + Derivados manuales + Órdenes) · línea 183
- `readOkxSubaccount(apiKey, sym, fallbackPrice)` · js/strategy.js:184
- `detectExchangePositions(cfg, usdFx, ind)` · js/strategy.js:207
- `computeStrategyState()` · js/strategy.js:355
### Motor de escalera DCA progresiva, escudo y escenarios · línea 378
- `planHealthForDist(liqDistPct, hasDebt)` · js/strategy.js:379
- `computePlanSimulation(s)` · js/strategy.js:388
### Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) · línea 552
- `simulateAutoRepay(s, exitPriceUsd, scope = planAutoRepayScope)` · js/strategy.js:553
- `strategyAlerts()` · js/strategy.js:576
- `strategySummaryForAI()` · js/strategy.js:610
### Gráfico SVG del Plan (3 zonas limpias: histórico, niveles y etiquetas sin solape) · línea 641
- `renderPlanPriceMapSVG(sim)` · js/strategy.js:642
- `renderPlanScenarioHTML(sim)` · js/strategy.js:756
- `stratSimOutputHTML(simTax)` · js/strategy.js:785
- `renderPlanAutoRepayHTML(s, sim)` · js/strategy.js:796
- `renderPlanLiveStageHTML(s, sim)` · js/strategy.js:808
- `rungMetaHTML(r, targetExitUsd)` · js/strategy.js:860
- `renderPlanLadderPanelHTML(s, sim)` · js/strategy.js:874
- `renderPlanDetailsHTML(s, sim)` · js/strategy.js:920
- `renderStrategyView(isMobile = false)` · js/strategy.js:940
- `updatePlanLiveUI(changedKey = '')` · js/strategy.js:978
- `schedulePlanSave()` · js/strategy.js:1015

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
- `homeAssets(rows)` · js/views-desktop.js:119
- `txItem(t)` · js/views-desktop.js:127
- `catRow(k, v, max, total, attrs)` · js/views-desktop.js:137
- `goalRow(g)` · js/views-desktop.js:145
- `holdingRow(x)` · js/views-desktop.js:150
- `accMeta(a, rows)` · js/views-desktop.js:158
- `accCard(a, rows)` · js/views-desktop.js:174
- `accRow(a, rows)` · js/views-desktop.js:180
- `derivCardHTML(d)` · js/views-desktop.js:186
- `opsTable(ops, hideAcc = false)` · js/views-desktop.js:218
- `invDonut(list)` · js/views-desktop.js:223
- `workerInfoHTML(i)` · js/views-desktop.js:228
- `onboarding()` · js/views-desktop.js:236
- `safeHref(u)` · js/views-desktop.js:245
- `renderAIMsgHTML(m, idx)` · js/views-desktop.js:249
- `renderFlowCard(m, monthCap, mt, up, isMobile = false, extraH)` · js/views-desktop.js:258
### 1. Inicio Escritorio (Editorial Ledger) · línea 317
- `vResumenDesktop()` · js/views-desktop.js:318
### 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) · línea 364
- `buildPortfolioContext()` · js/views-desktop.js:365
- `portfolioMetrics(list, total)` · js/views-desktop.js:376
- `watchlistSymbols(list)` · js/views-desktop.js:382
- `renderRadarPanel(compact = false)` · js/views-desktop.js:386
- `marketChartDeck(sym)` · js/views-desktop.js:475
- `computeDerivScenario(ctx, shockPct = marketShock, includePlan = de)` · js/views-desktop.js:501
- `scenTrackHTML(p)` · js/views-desktop.js:551
- `renderDerivScenarioOutHTML(ctx)` · js/views-desktop.js:563
- `renderDerivsView(ctx, isMobile = false)` · js/views-desktop.js:591
- `vInvDesktop()` · js/views-desktop.js:629
- `selfTransferCalloutHTML(m)` · js/views-desktop.js:684
### 3. Movimientos (compartido + Escritorio) · línea 690
- `filtered()` · js/views-desktop.js:693
- `filterTx()` · js/views-desktop.js:694
- `buildMovsContext()` · js/views-desktop.js:704
- `renderMovsListHTML(rows, isDesktop)` · js/views-desktop.js:732
- `vMovsDesktop()` · js/views-desktop.js:763
### 4. Cuentas y Detalle de Cuenta · línea 794
- `vAccountDetail(accId)` · js/views-desktop.js:795
- `accGroupsHTML(nw, tpl)` · js/views-desktop.js:839
- `vCuentasDesktop()` · js/views-desktop.js:846
### 5. Presupuestos y Alertas de precio · línea 859
- `vGoalsDesktop()` · js/views-desktop.js:860
### 6. Impuestos España · línea 882
- `vTax()` · js/views-desktop.js:883
### 7. Copiloto Studio (Escritorio) · línea 908
- `vCopilotDesktop()` · js/views-desktop.js:911
### 8. Ajustes · línea 928
- `vAjustes()` · js/views-desktop.js:930

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:35
- `vMovsMobile()` · js/views-mobile.js:63
- `vCuentasMobile()` · js/views-mobile.js:84
- `vCopilotMobile()` · js/views-mobile.js:96

## js/app.js
### Navegación, ventanas modales, acciones, gestos y arranque · línea 1
- `enterFilters(v)` · js/app.js:31
- `go(v, f, swipe = null)` · js/app.js:34
- `navBtn(id, n, i, clsName = 'nav')` · js/app.js:59
- `sideNav()` · js/app.js:63
- `sideAccountsHTML()` · js/app.js:75
- `updateChromeIcons()` · js/app.js:91
- `renderNav()` · js/app.js:106
### Pintado: solo se toca lo que ha cambiado de verdad · línea 137
- `syncAttrs(a, b)` · js/app.js:138
- `fieldsTouched(a, b)` · js/app.js:144
- `patchNode(a, b, depth)` · js/app.js:148
- `patchHTML(el, html)` · js/app.js:162
- `render(soft = false)` · js/app.js:171
- `afterPaint()` · js/app.js:193
- `saveBoot()` · js/app.js:200
### PWA · línea 208
- `installState()` · js/app.js:213
- `installApp()` · js/app.js:214
- `repairPWA()` · js/app.js:219
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 225
- `modal(title, html)` · js/app.js:226
- `setTxCategory(t, cat, all)` · js/app.js:237
- `quickCat(id)` · js/app.js:245
- `editTx(id)` · js/app.js:250
- `quickAdd()` · js/app.js:262
- `editOp(id)` · js/app.js:284
- `editDeriv(id)` · js/app.js:297
- `closeDerivModal(id)` · js/app.js:309
- `editAcc(id)` · js/app.js:315
- `editWalletModal()` · js/app.js:326
- `editGoal(id)` · js/app.js:334
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:344
- `openAddWatchModal()` · js/app.js:353
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:379
- `assetIntelHTML(sym)` · js/app.js:410
- `assetDetail(sym)` · js/app.js:419
- `openCommandPalette()` · js/app.js:432
### Drawer móvil y Gestos · línea 473
- `resetDrawerGesture()` · js/app.js:474
- `openDrawer()` · js/app.js:475
- `closeDrawer()` · js/app.js:476
- `buildPane(v)` · js/app.js:482
- `preparePanes()` · js/app.js:492
- `dropPanes()` · js/app.js:497
- `showPane(g, dir)` · js/app.js:501
- `dragPage(g, dx)` · js/app.js:510
- `slideOut(els, from, to, ms, drop)` · js/app.js:520
- `commitPane(v, g)` · js/app.js:526
- `cancelPane(g)` · js/app.js:535
- `showSwipePill(side, label)` · js/app.js:540
- `hideSwipePill()` · js/app.js:551
- `hasScrollableParent(el)` · js/app.js:554
- `gPoint(e)` · js/app.js:559
- `bindGestureMove(el)` · js/app.js:568
- `unbindGestureMove()` · js/app.js:574
- `gestureStart(e, isTouch = false)` · js/app.js:580
- `gestureMove(e, isTouch = false)` · js/app.js:611
- `gestureEnd(e, isTouch = false)` · js/app.js:672
### Acciones centralizadas · línea 703
- `confirmTwice(el)` · js/app.js:704
- `act(a, el)` · js/app.js:706
- `openShared()` · js/app.js:1176
- `afterRender()` · js/app.js:1185
- `refreshAll(force)` · js/app.js:1214
- `readWorkerInputs(allowEmpty)` · js/app.js:1225
- `init()` · js/app.js:1241
