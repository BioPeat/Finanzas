# MAPA DEL CÓDIGO · Finanzas v12

Generado automáticamente a partir de los módulos `js/*.js`.


## js/state.js
### Estado, almacenamiento local, sincronización cifrada y utilidades · línea 1
- `stripUnsafeKeys(v)` · js/state.js:14
- `localDate(d)` · js/state.js:26
- `addDays(s, n)` · js/state.js:27
- `monthAdd(m, n)` · js/state.js:29
- `fmtDate(s, o)` · js/state.js:34
- `nf(n, d = 2, min = d)` · js/state.js:52
- `money(eur, opts = {})` · js/state.js:58
- `moneyBig(eur)` · js/state.js:67
- `toNum(v)` · js/state.js:74
- `toDate(v, dmy = true)` · js/state.js:86
- `download(name, text, type = 'application/json')` · js/state.js:99
- `copyText(t, msg = 'Copiado')` · js/state.js:103
- `defaults()` · js/state.js:171
- `load()` · js/state.js:194
- `migrate(o)` · js/state.js:199
- `bkRun(mode, fn)` · js/state.js:220
- `bkInit()` · js/state.js:232
- `autoBackup(force = false)` · js/state.js:246
- `backupInfo()` · js/state.js:261
- `restoreAutomaticBackup()` · js/state.js:262
- `persistState(silent = false)` · js/state.js:273
- `scheduleAutoBackup()` · js/state.js:293
- `touchState(light = false)` · js/state.js:303
- `clearPendingSave()` · js/state.js:310
- `flushSave()` · js/state.js:314
- `queueSave(ms, quiet = false)` · js/state.js:316
- `save(sync = true, light = false)` · js/state.js:325
- `saveDeferred(sync = false, light = true, ms = 180)` · js/state.js:327
- `saveQuiet()` · js/state.js:329
- `stateCoreJson()` · js/state.js:333
- `snapObj(x)` · js/state.js:337
- `sameObj(a, b, skipM = false)` · js/state.js:343
- `coreRest()` · js/state.js:362
- `coreSnapshot()` · js/state.js:369
- `restoreSnapshot(s, caches)` · js/state.js:383
- `markStamp(grp, key)` · js/state.js:389
- `touchSetting(key)` · js/state.js:391
- `stampChanges(before, snap)` · js/state.js:392
- `change(fn, msg)` · js/state.js:427
- `undo()` · js/state.js:438
- `toast(text, canUndo = false)` · js/state.js:460
### Sincronización cifrada entre dispositivos · línea 465
- `b64u(b)` · js/state.js:466
- `syncKey()` · js/state.js:468
- `syncId()` · js/state.js:469
- `syncPayload()` · js/state.js:471
- `encrypt(obj)` · js/state.js:472
- `decrypt(s)` · js/state.js:478
- `snapWins(a, b)` · js/state.js:484
- `ebDelKey(t)` · js/state.js:488
- `mergeStates(local, remote)` · js/state.js:492
- `scheduleSync(ms = 1500)` · js/state.js:525
- `syncNow(manual = false)` · js/state.js:526
- `ago(t)` · js/state.js:588
- `paintSync()` · js/state.js:589
- `pairLink()` · js/state.js:596
- `isPrivateHost(h)` · js/state.js:602
- `isSafeWorkerUrl(u)` · js/state.js:618
- `hostOf(u)` · js/state.js:629
- `applyPairData(cfg, hasLocal)` · js/state.js:630
- `confirmPairDialog(cfg, hasLocal, hostChanged)` · js/state.js:651
- `readPair()` · js/state.js:674
- `instKey(a)` · js/state.js:705
- `assetColor(sym)` · js/state.js:715

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `beginCalcBatch()` · js/finance.js:21
- `endCalcBatch()` · js/finance.js:27
- `invalidateCalcCache()` · js/finance.js:28
- `invalidatePriceCache(prev = state.updated)` · js/finance.js:29
- `calcMemo(key, fn, cache = _calcCache)` · js/finance.js:33
- `txIndex()` · js/finance.js:40
- `topTx(n)` · js/finance.js:61
- `merchantOf(desc)` · js/finance.js:101
- `fmtMerchant(s)` · js/finance.js:115
- `fmtFreq(days)` · js/finance.js:118
### Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso · línea 129
- `ownNames()` · js/finance.js:131
- `transferParty(desc)` · js/finance.js:139
- `sameOwner(party, n)` · js/finance.js:144
- `isSelfTransfer(t)` · js/finance.js:150
- `categorize(t)` · js/finance.js:154
- `reapplyRules()` · js/finance.js:170
- `selfTransferCandidates(m)` · js/finance.js:181
### Activos, divisas y normalización · línea 196
- `normAsset(a)` · js/finance.js:204
- `baseSym(instr)` · js/finance.js:208
- `ensureAsset(sym)` · js/finance.js:215
- `fx(cur)` · js/finance.js:217
- `priceEUR(sym)` · js/finance.js:218
- `txEur(t)` · js/finance.js:223
- `fmtAssetPrice(sym, eur)` · js/finance.js:231
- `trackedAssets()` · js/finance.js:239
### Cartera, saldos y derivados en tiempo real · línea 248
- `bankBalance(a)` · js/finance.js:249
- `positionRows()` · js/finance.js:277
- `accValue(a, rows)` · js/finance.js:302
- `derivRows()` · js/finance.js:308
- `derivSummary()` · js/finance.js:408
- `netWorth()` · js/finance.js:427
- `investmentSummary()` · js/finance.js:436
- `snapshot()` · js/finance.js:451
- `bankHistory(days = 365)` · js/finance.js:458
- `reliableHistory(points)` · js/finance.js:494
- `netSeries(days)` · js/finance.js:506
- `changeWindow(days)` · js/finance.js:521
- `invSeries(days)` · js/finance.js:547
### Flujo mensual, previsiones y alertas · línea 577
- `monthTotals(m = monthKey(today()` · js/finance.js:578
- `lastMonths(n)` · js/finance.js:591
- `recurring()` · js/finance.js:593
- `avgMonthlyExpense()` · js/finance.js:625
- `cushion()` · js/finance.js:632
- `pace()` · js/finance.js:633
- `upcoming(days = 31)` · js/finance.js:639
- `forecast()` · js/finance.js:666
- `safeToSpend()` · js/finance.js:680
- `dailySpend(m)` · js/finance.js:687
- `dailyFlow(m)` · js/finance.js:694
- `goalSaved(g)` · js/finance.js:706
- `describeApiAlert(raw)` · js/finance.js:708
- `oddSpends()` · js/finance.js:724
- `alerts()` · js/finance.js:744
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 776
- `cuotaAhorro(base)` · js/finance.js:778
- `matchTransfers(L)` · js/finance.js:779
- `taxGroups()` · js/finance.js:802
- `taxPrefetch(onStep)` · js/finance.js:807
- `taxLocalDate(t)` · js/finance.js:818
- `taxCompute()` · js/finance.js:823
- `costBasis()` · js/finance.js:872
- `balancesAt(date)` · js/finance.js:879
- `modelo721(year)` · js/finance.js:880
- `taxSummary(year, extra = 0)` · js/finance.js:886
- `byCoin(disp)` · js/finance.js:891
- `taxCSV(year)` · js/finance.js:892
- `taxAIText(year)` · js/finance.js:901

## js/charts.js
### Estado de interfaz y gráficos interactivos SVG (propios, sin librerías) · línea 1
- `rangeBtns()` · js/charts.js:14
- `fmtChartMoney(eur, d = 0, sign = false)` · js/charts.js:16
- `svgLine(pts, { h, w, id = 'nw', col, axis = true } = )` · js/charts.js:29
- `svgCandles(candles, { h, w, id = 'ohlcv', sym = 'BTC', s)` · js/charts.js:51
- `svgCompare(m)` · js/charts.js:113
- `dayReadoutHTML(k, row, hint = '')` · js/charts.js:134
- `svgDays(m)` · js/charts.js:144
- `svgMonths(months)` · js/charts.js:177
- `spendCalendarHTML(m)` · js/charts.js:184
- `donut(entries, { id = 'cats', label = 'Gastado', to)` · js/charts.js:208
- `bindCharts(root = document)` · js/charts.js:215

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
- `groupBy(list, key)` · js/importers.js:152
- `txNormDesc(s)` · js/importers.js:155
- `txDaysDiff(d1, d2)` · js/importers.js:160
- `txHasStampInDesc(desc)` · js/importers.js:166
- `txIsLikelySettlementDup(a, b)` · js/importers.js:170
- `pickKeeperTx(a, b)` · js/importers.js:190
- `findBankDuplicatePairs(txList, onlyAccId = '', distinct = null)` · js/importers.js:198
- `_findBankDuplicatePairsRaw(txList, onlyAccId = '', distinct = null)` · js/importers.js:205
- `dedupeBankTransactions(stateObj, { markDeleted = true, onlyAccId = ')` · js/importers.js:248
- `parseOFX(text)` · js/importers.js:272
- `parseQIF(text)` · js/importers.js:283
- `readFile(file)` · js/importers.js:294
- `importFiles(files)` · js/importers.js:311
- `openImport(rows, det, fname, map)` · js/importers.js:325
- `openMapper(rows, fname, rawText = '')` · js/importers.js:371
- `openPositionsImport(rows, head, fname, map)` · js/importers.js:397
- `importBackup(o)` · js/importers.js:421
- `openAIImportModal(opts = {})` · js/importers.js:428

## js/live.js
### Datos en directo (WebSocket, precios, velas OHLCV, técnico, radar y TradingView) · línea 1
- `startLiveStream()` · js/live.js:8
- `stopLiveStream()` · js/live.js:43
- `flushLiveDOM()` · js/live.js:50
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:110
- `checkPriceAlertsLive(sym, eur)` · js/live.js:121
- `refreshPrices(force = false)` · js/live.js:132
- `directPrices(cryptos)` · js/live.js:154
- `priceAt(sym, t)` · js/live.js:161
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:179
- `ensureCandles()` · js/live.js:191
- `fetchOHLCV(sym, interval, force, limit)` · js/live.js:197
- `loadStrategyMarketData(force = false)` · js/live.js:219
- `calcTechnical(closes)` · js/live.js:234
- `loadAssetIntel(sym)` · js/live.js:245
- `loadRadar(silent = false)` · js/live.js:260
- `ensureRadarFresh()` · js/live.js:296
- `searchTickers(q)` · js/live.js:305
- `tvSymbol(sym)` · js/live.js:340
- `tradingViewURL(sym)` · js/live.js:355
- `exchangeTradeURL(ex, sym, type = '')` · js/live.js:359
- `exchangeTradeLink(ex, sym, type = '', uaOverride = '')` · js/live.js:377

## js/connectors.js
### Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker · línea 1
- `resetWorkerRoute()` · js/connectors.js:6
- `workerEndpoints()` · js/connectors.js:7
- `rememberWorkerMirrors(info)` · js/connectors.js:16
- `api(path, opts = {})` · js/connectors.js:28
- `syncBalances(manual = false)` · js/connectors.js:67
- `syncExchangeHistory(ex)` · js/connectors.js:106
- `syncOnChainWallets(manual = false)` · js/connectors.js:129
### Open Banking PSD2 gratuito (Enable Banking) · línea 152
- `isFileImportSrc(src)` · js/connectors.js:153
- `hasUploadedBankExcel(accId)` · js/connectors.js:157
- `purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: tru)` · js/connectors.js:160
- `purgeBankExcelByAccId(accId)` · js/connectors.js:188
- `reconcileEnableBankingAccounts()` · js/connectors.js:199
- `openBankConnectModal(initialFilter = '')` · js/connectors.js:234
- `startBankAuth(aspspName, country, maxValidSec = 0)` · js/connectors.js:266
- `quickAuthorizeSantander()` · js/connectors.js:287
- `handleBankCallback()` · js/connectors.js:303
- `syncConnectedBanks(manual = false, opts = {})` · js/connectors.js:367
- `saveVaultCredentials(group, opts = {})` · js/connectors.js:515
- `openConnectHub(initialTab = 'bancos')` · js/connectors.js:578
- `openCloudBackups()` · js/connectors.js:694
- `restoreCloudBackup(ts)` · js/connectors.js:709
### Vincular otro dispositivo (enlace, compartir o QR) · línea 730
- `qrMatrix(text)` · js/connectors.js:731
- `qrSVG(text)` · js/connectors.js:778
- `pairDevice(how)` · js/connectors.js:782
### Avisos con la app cerrada (Web Push; los comprueba el Worker cada 10 minutos) · línea 797
- `pushPlan()` · js/connectors.js:799
- `uploadPushPlan(sub = null)` · js/connectors.js:809
- `schedulePushPlan()` · js/connectors.js:818
- `setPush(on)` · js/connectors.js:822

## js/strategy.js
### Plan Interactivo Multi-Exchange (OKX Spot Margin + Kraken + Derivados) · línea 1
- `defaultPlanLadder()` · js/strategy.js:9
- `twoStepLadder()` · js/strategy.js:12
- `strategyDefaults()` · js/strategy.js:15
- `getStrategy()` · js/strategy.js:22
- `saveStrategy(fn, msg, sync = true)` · js/strategy.js:51
### Indicadores técnicos semanales y diarios · línea 60
- `calcEMA(arr, period)` · js/strategy.js:61
- `calcRSI(arr, period = 14)` · js/strategy.js:69
- `closedWeeklyCloses(candles)` · js/strategy.js:89
- `calcStrategyIndicators()` · js/strategy.js:97
### Detección automática de aportes bancarios · línea 138
- `detectSantanderTransfers(cfg)` · js/strategy.js:139
### Telemetría viva multi-exchange (OKX + Kraken + Derivados manuales + Órdenes) · línea 157
- `readOkxSubaccount(apiKey, sym, fallbackPrice)` · js/strategy.js:158
- `detectExchangePositions(cfg, usdFx, ind)` · js/strategy.js:181
- `computeStrategyState()` · js/strategy.js:276
### Motor de escalera DCA progresiva, escudo y escenarios · línea 299
- `planHealthForDist(liqDistPct, hasDebt)` · js/strategy.js:300
- `computePlanSimulation(s)` · js/strategy.js:309
### Simulador Fiscal Auto-Repay (FIFO España + DGT V0648-24) · línea 400
- `simulateAutoRepay(s, exitPriceUsd, scope = planAutoRepayScope)` · js/strategy.js:401
- `strategyAlerts()` · js/strategy.js:424
- `strategySummaryForAI()` · js/strategy.js:458
### Gráfico SVG del Plan (3 zonas limpias: histórico, niveles y etiquetas sin solape) · línea 469
- `renderPlanPriceMapSVG(sim)` · js/strategy.js:470
- `planWhatIfOutHTML(sim)` · js/strategy.js:573
- `renderPlanScenarioHTML(sim)` · js/strategy.js:584
- `stratSimOutputHTML(simTax)` · js/strategy.js:597
- `renderPlanAutoRepayHTML(s, sim)` · js/strategy.js:608
- `renderPlanLiveStageHTML(s, sim)` · js/strategy.js:620
- `rungMetaHTML(r, targetExitUsd)` · js/strategy.js:664
- `planLadderSummaryHTML(sim)` · js/strategy.js:678
- `renderPlanLadderPanelHTML(s, sim)` · js/strategy.js:690
- `renderPlanDetailsHTML(s, sim)` · js/strategy.js:711
- `renderStrategyView(isMobile = false)` · js/strategy.js:731
- `updatePlanLiveUI(changedKey = '')` · js/strategy.js:748
- `schedulePlanSave()` · js/strategy.js:781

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
- `sendChatMessage(text, opts = {})` · js/ai.js:175
- `runAI(kind)` · js/ai.js:199
- `parseJSONSafe(text)` · js/ai.js:211
- `aiCategorizeUnknowns()` · js/ai.js:217
- `aiParseImport(payload)` · js/ai.js:245

## js/views-desktop.js
### Vistas de Escritorio (Editorial Ledger) y componentes compartidos · línea 1
- `head(title, sub, actions = '')` · js/views-desktop.js:20
- `compactEmpty(title, text, action = '')` · js/views-desktop.js:26
### Avatares, reparto del dinero y avisos agrupados (diseño «Claridad») · línea 29
- `catAvatar(c, size = '')` · js/views-desktop.js:31
- `accHue(a)` · js/views-desktop.js:36
- `accAvatar(a, size = '')` · js/views-desktop.js:41
- `assetAvatar(sym, debt = false, size = '')` · js/views-desktop.js:46
- `riskTone(dist)` · js/views-desktop.js:50
- `moneySplitHTML(nw, inv, ds)` · js/views-desktop.js:51
- `alertGroups(list)` · js/views-desktop.js:70
- `alertsHTML(list, max = 3)` · js/views-desktop.js:89
- `changeCell(days, label)` · js/views-desktop.js:102
- `changeGridHTML(tag = 'div', attrs = '')` · js/views-desktop.js:107
- `homeAssets(rows)` · js/views-desktop.js:125
- `txItem(t)` · js/views-desktop.js:133
- `catRow(k, v, max, total, attrs)` · js/views-desktop.js:145
- `goalRow(g)` · js/views-desktop.js:153
- `holdingRow(x)` · js/views-desktop.js:158
- `accMeta(a, rows)` · js/views-desktop.js:166
- `accCard(a, rows)` · js/views-desktop.js:182
- `accRow(a, rows)` · js/views-desktop.js:188
- `derivCardHTML(d)` · js/views-desktop.js:194
- `opsTable(ops, hideAcc = false)` · js/views-desktop.js:225
- `invDonut(list)` · js/views-desktop.js:230
- `workerInfoHTML(i)` · js/views-desktop.js:235
- `onboarding()` · js/views-desktop.js:243
- `safeHref(u)` · js/views-desktop.js:252
- `renderAIMsgHTML(m, idx)` · js/views-desktop.js:256
- `renderFlowCard(m, monthCap, mt, up, isMobile = false, extraH)` · js/views-desktop.js:265
### 1. Inicio Escritorio (Editorial Ledger) · línea 310
- `vResumenDesktop()` · js/views-desktop.js:311
### 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) · línea 347
- `buildPortfolioContext()` · js/views-desktop.js:348
- `portfolioMetrics(list, total)` · js/views-desktop.js:359
- `watchlistSymbols(list)` · js/views-desktop.js:365
- `renderRadarPanel(compact = false)` · js/views-desktop.js:369
- `marketChartDeck(sym)` · js/views-desktop.js:408
- `computeDerivScenario(ctx, shockPct = marketShock, includePlan = de)` · js/views-desktop.js:436
- `scenTrackHTML(p)` · js/views-desktop.js:486
- `renderDerivScenarioOutHTML(ctx)` · js/views-desktop.js:498
- `renderDerivsView(ctx, isMobile = false)` · js/views-desktop.js:527
- `vInvDesktop()` · js/views-desktop.js:564
- `selfTransferCalloutHTML(m)` · js/views-desktop.js:603
### 3. Movimientos (compartido + Escritorio) · línea 609
- `filtered()` · js/views-desktop.js:612
- `filterTx()` · js/views-desktop.js:613
- `buildMovsContext()` · js/views-desktop.js:623
- `renderMovsListHTML(rows, isDesktop)` · js/views-desktop.js:659
- `vMovsDesktop()` · js/views-desktop.js:695
### 4. Cuentas y Detalle de Cuenta · línea 716
- `vAccountDetail(accId)` · js/views-desktop.js:717
- `accGroupsHTML(nw, tpl)` · js/views-desktop.js:753
- `vCuentasDesktop()` · js/views-desktop.js:760
### 5. Presupuestos y Alertas de precio · línea 773
- `vGoalsDesktop()` · js/views-desktop.js:774
### 6. Impuestos España · línea 791
- `vTax()` · js/views-desktop.js:792
### 7. Copiloto Studio (Escritorio) · línea 817
- `vCopilotDesktop()` · js/views-desktop.js:820
### 8. Ajustes · línea 838
- `vAjustes()` · js/views-desktop.js:840

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:33
- `vMovsMobile()` · js/views-mobile.js:61
- `vCuentasMobile()` · js/views-mobile.js:82
- `vCopilotMobile()` · js/views-mobile.js:94

## js/app.js
### Navegación, ventanas modales, acciones, gestos y arranque · línea 1
- `enterFilters(v)` · js/app.js:31
- `go(v, f, swipe = null)` · js/app.js:34
- `navBtn(id, n, i, clsName = 'nav')` · js/app.js:59
- `sideNav()` · js/app.js:63
- `sideAccountsHTML()` · js/app.js:75
- `updateChromeIcons()` · js/app.js:92
- `renderNav()` · js/app.js:108
### Pintado: solo se toca lo que ha cambiado de verdad · línea 141
- `syncAttrs(a, b)` · js/app.js:142
- `fieldsTouched(a, b)` · js/app.js:148
- `patchNode(a, b, depth, hasFields)` · js/app.js:152
- `patchHTML(el, html)` · js/app.js:166
- `render(soft = false)` · js/app.js:177
- `afterPaint()` · js/app.js:198
- `saveBoot()` · js/app.js:205
### PWA · línea 213
- `installState()` · js/app.js:218
- `installApp()` · js/app.js:219
- `repairPWA()` · js/app.js:224
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 230
- `modal(title, html)` · js/app.js:231
- `setTxCategory(t, cat, all)` · js/app.js:242
- `quickCat(id)` · js/app.js:250
- `editTx(id)` · js/app.js:256
- `quickAdd()` · js/app.js:268
- `editOp(id)` · js/app.js:292
- `editDeriv(id)` · js/app.js:304
- `closeDerivModal(id)` · js/app.js:316
- `editAcc(id)` · js/app.js:322
- `editWalletModal()` · js/app.js:333
- `editGoal(id)` · js/app.js:341
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:351
- `openAddWatchModal()` · js/app.js:360
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:386
- `assetIntelHTML(sym)` · js/app.js:417
- `assetDetail(sym)` · js/app.js:426
- `openCommandPalette()` · js/app.js:439
### Drawer móvil y Gestos · línea 480
- `resetDrawerGesture()` · js/app.js:481
- `openDrawer()` · js/app.js:482
- `closeDrawer()` · js/app.js:483
- `buildPane(v)` · js/app.js:489
- `preparePanes()` · js/app.js:499
- `dropPanes()` · js/app.js:504
- `showPane(g, dir)` · js/app.js:508
- `dragPage(g, dx)` · js/app.js:517
- `slideOut(els, from, to, ms, drop)` · js/app.js:527
- `commitPane(v, g)` · js/app.js:533
- `cancelPane(g)` · js/app.js:542
- `showSwipePill(side, label)` · js/app.js:547
- `hideSwipePill()` · js/app.js:558
- `hasScrollableParent(el)` · js/app.js:561
- `gPoint(e)` · js/app.js:566
- `bindGestureMove(el)` · js/app.js:575
- `unbindGestureMove()` · js/app.js:581
- `gestureStart(e, isTouch = false)` · js/app.js:587
- `gestureMove(e, isTouch = false)` · js/app.js:618
- `gestureEnd(e, isTouch = false)` · js/app.js:679
### Acciones centralizadas · línea 710
- `confirmTwice(el)` · js/app.js:711
- `act(a, el)` · js/app.js:735
- `openShared()` · js/app.js:1077
- `afterRender()` · js/app.js:1086
- `refreshAll(force)` · js/app.js:1115
- `readWorkerInputs(allowEmpty)` · js/app.js:1126
- `init()` · js/app.js:1143
