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
- `defaults()` · js/state.js:136
- `load()` · js/state.js:159
- `migrate(o)` · js/state.js:164
- `autoBackup(force = false)` · js/state.js:181
- `backupInfo()` · js/state.js:202
- `restoreAutomaticBackup()` · js/state.js:203
- `save(sync = true)` · js/state.js:213
- `stampChanges(before)` · js/state.js:219
- `change(fn, msg)` · js/state.js:235
- `undo()` · js/state.js:242
- `toast(text, canUndo = false)` · js/state.js:251
### Sincronización cifrada entre dispositivos · línea 256
- `b64u(b)` · js/state.js:257
- `syncKey()` · js/state.js:259
- `syncId()` · js/state.js:260
- `syncPayload()` · js/state.js:261
- `encrypt(obj)` · js/state.js:262
- `decrypt(s)` · js/state.js:268
- `mergeStates(local, remote)` · js/state.js:273
- `scheduleSync(ms = 1500)` · js/state.js:304
- `syncNow(manual = false)` · js/state.js:305
- `ago(t)` · js/state.js:360
- `paintSync()` · js/state.js:361
- `pairLink()` · js/state.js:374
- `readPair()` · js/state.js:380
- `instKey(a)` · js/state.js:411
- `assetColor(sym)` · js/state.js:420
- `catInitials(c)` · js/state.js:426
- `initials(s)` · js/state.js:430

## js/finance.js
### Categorías, finanzas, cartera, derivados, análisis y fiscalidad España · línea 1
- `beginCalcBatch()` · js/finance.js:21
- `endCalcBatch()` · js/finance.js:22
- `invalidateCalcCache()` · js/finance.js:23
- `calcMemo(key, fn)` · js/finance.js:24
- `merchantOf(desc)` · js/finance.js:51
- `fmtMerchant(s)` · js/finance.js:59
- `fmtFreq(days)` · js/finance.js:62
### Traspasos a cuentas propias (titular = tú): nunca son gasto ni ingreso · línea 72
- `ownNames()` · js/finance.js:74
- `transferParty(desc)` · js/finance.js:82
- `sameOwner(party, n)` · js/finance.js:87
- `isSelfTransfer(t)` · js/finance.js:93
- `categorize(t)` · js/finance.js:97
- `reapplyRules()` · js/finance.js:108
- `selfTransferCandidates(m)` · js/finance.js:119
### Activos, divisas y normalización · línea 131
- `normAsset(a)` · js/finance.js:139
- `baseSym(instr)` · js/finance.js:144
- `ensureAsset(sym)` · js/finance.js:151
- `fx(cur)` · js/finance.js:153
- `priceEUR(sym)` · js/finance.js:154
- `fmtAssetPrice(sym, eur)` · js/finance.js:161
- `trackedAssets()` · js/finance.js:169
### Cartera, saldos y derivados en tiempo real · línea 178
- `bankBalance(a)` · js/finance.js:179
- `positionRows()` · js/finance.js:195
- `accValue(a, rows)` · js/finance.js:209
- `derivRows()` · js/finance.js:211
- `derivSummary()` · js/finance.js:323
- `netWorth()` · js/finance.js:335
- `investmentSummary()` · js/finance.js:344
- `snapshot()` · js/finance.js:357
- `bankHistory(days = 365)` · js/finance.js:363
- `reliableHistory(points)` · js/finance.js:374
- `netSeries(days)` · js/finance.js:385
- `changeWindow(days)` · js/finance.js:398
- `invSeries(days)` · js/finance.js:418
### Flujo mensual, previsiones y alertas · línea 447
- `monthTotals(m = monthKey(today()` · js/finance.js:448
- `lastMonths(n)` · js/finance.js:457
- `recurring()` · js/finance.js:459
- `liquidity()` · js/finance.js:473
- `avgMonthlyExpense()` · js/finance.js:474
- `cushion()` · js/finance.js:479
- `pace()` · js/finance.js:480
- `upcoming(days = 31)` · js/finance.js:485
- `forecast()` · js/finance.js:498
- `safeToSpend()` · js/finance.js:510
- `topMerchants(m, n = 5)` · js/finance.js:517
- `dailySpend(m)` · js/finance.js:518
- `dailyFlow(m)` · js/finance.js:525
- `goalSaved(g)` · js/finance.js:537
- `describeApiAlert(raw)` · js/finance.js:539
- `alerts()` · js/finance.js:576
### Fiscalidad España (FIFO, base del ahorro, Modelo 721) · línea 611
- `cuotaAhorro(base)` · js/finance.js:613
- `matchTransfers(L)` · js/finance.js:614
- `taxGroups()` · js/finance.js:623
- `taxPrefetch(onStep)` · js/finance.js:628
- `taxCompute()` · js/finance.js:639
- `costBasis()` · js/finance.js:686
- `balancesAt(date)` · js/finance.js:693
- `modelo721(year)` · js/finance.js:694
- `taxSummary(year, extra = 0)` · js/finance.js:700
- `byCoin(disp)` · js/finance.js:705
- `taxCSV(year)` · js/finance.js:706
- `taxAIText(year)` · js/finance.js:715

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
- `allocBar(parts)` · js/charts.js:238
- `bindCharts(root = document)` · js/charts.js:243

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
- `stopLiveStream()` · js/live.js:47
- `flushLiveDOM()` · js/live.js:55
- `patchLiveDOM(sym, eur, chg, prevEur)` · js/live.js:99
- `checkPriceAlertsLive(sym, eur)` · js/live.js:110
- `refreshPrices(force = false)` · js/live.js:121
- `directPrices(cryptos)` · js/live.js:139
- `priceAt(sym, t)` · js/live.js:146
- `loadOHLCV(sym, interval = chartInterval, force = false,)` · js/live.js:163
- `loadStrategyMarketData(force = false)` · js/live.js:185
- `calcTechnical(closes)` · js/live.js:200
- `loadAssetIntel(sym)` · js/live.js:211
- `loadRadar(silent = false)` · js/live.js:226
- `ensureRadarFresh()` · js/live.js:287
- `searchTickers(q)` · js/live.js:291
- `tvSymbol(sym)` · js/live.js:337
- `tradingViewURL(sym)` · js/live.js:352
- `exchangeTradeURL(ex, sym, type = '')` · js/live.js:356
- `exchangeTradeLink(ex, sym, type = '', uaOverride = '')` · js/live.js:374

## js/connectors.js
### Conectores automáticos: Exchanges, Open Banking (Enable Banking), Wallets On-Chain y Worker · línea 1
- `resetWorkerRoute()` · js/connectors.js:6
- `workerEndpoints()` · js/connectors.js:7
- `rememberWorkerMirrors(info)` · js/connectors.js:13
- `api(path, opts = {})` · js/connectors.js:24
- `syncBalances(manual = false)` · js/connectors.js:62
- `syncExchangeHistory(ex)` · js/connectors.js:101
- `syncOnChainWallets(manual = false)` · js/connectors.js:122
### Open Banking PSD2 gratuito (Enable Banking) · línea 145
- `isFileImportSrc(src)` · js/connectors.js:146
- `hasUploadedBankExcel(accId)` · js/connectors.js:150
- `purgeBankExcelForAccount(acc, opts = { removeSiblingExcelAccounts: tru)` · js/connectors.js:153
- `purgeBankExcelByAccId(accId)` · js/connectors.js:181
- `reconcileEnableBankingAccounts()` · js/connectors.js:192
- `openBankConnectModal(initialFilter = '')` · js/connectors.js:226
- `startBankAuth(aspspName, country, maxValidSec = 0)` · js/connectors.js:266
- `quickAuthorizeSantander()` · js/connectors.js:280
- `handleBankCallback()` · js/connectors.js:296
- `syncConnectedBanks(manual = false, opts = {})` · js/connectors.js:353
- `saveVaultCredentials(group, opts = {})` · js/connectors.js:564
- `openConnectHub(initialTab = 'bancos')` · js/connectors.js:627
- `openCloudBackups()` · js/connectors.js:851
- `restoreCloudBackup(ts)` · js/connectors.js:866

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
- `renderDesktopTopbar()` · js/views-desktop.js:249
- `renderAIMsgHTML(m, idx)` · js/views-desktop.js:251
- `renderAIDrawer()` · js/views-desktop.js:260
- `renderFlowCard(m, monthCap, mt, s, cush, avgExp, up, isMobil)` · js/views-desktop.js:270
### 1. Inicio Escritorio (Editorial Ledger) · línea 329
- `vResumenDesktop()` · js/views-desktop.js:330
### 2. Terminal de Mercados, Velas en directo y Derivados (Escritorio) · línea 377
- `buildPortfolioContext()` · js/views-desktop.js:378
- `portfolioMetrics(list, total)` · js/views-desktop.js:389
- `watchlistSymbols(list)` · js/views-desktop.js:395
- `renderRadarPanel(compact = false)` · js/views-desktop.js:399
- `marketChartDeck(sym)` · js/views-desktop.js:488
- `computeDerivScenario(ctx, shockPct = marketShock, includePlan = de)` · js/views-desktop.js:512
- `scenTrackHTML(p)` · js/views-desktop.js:562
- `renderDerivScenarioOutHTML(ctx)` · js/views-desktop.js:574
- `renderDerivsView(ctx, isMobile = false)` · js/views-desktop.js:602
- `vInvDesktop()` · js/views-desktop.js:640
- `selfTransferCalloutHTML(m)` · js/views-desktop.js:706
### 3. Movimientos (Escritorio) · línea 712
- `filtered()` · js/views-desktop.js:713
- `vMovsDesktop()` · js/views-desktop.js:718
### 4. Cuentas y Detalle de Cuenta · línea 773
- `vAccountDetail(accId)` · js/views-desktop.js:774
- `vCuentasDesktop()` · js/views-desktop.js:817
### 5. Presupuestos y Alertas de precio · línea 834
- `vGoalsDesktop()` · js/views-desktop.js:835
### 6. Impuestos España · línea 857
- `vTax()` · js/views-desktop.js:858
### 7. Copiloto Studio (Escritorio) · línea 883
- `vCopilotDesktop()` · js/views-desktop.js:884
### 8. Ajustes · línea 905
- `vAjustes()` · js/views-desktop.js:907
- `vMasDesktop()` · js/views-desktop.js:938

## js/views-mobile.js
### Vistas Móviles (Editorial Táctil) · línea 1
- `vResumenMobile()` · js/views-mobile.js:4
- `vInvMobile()` · js/views-mobile.js:36
- `vMovsMobile()` · js/views-mobile.js:67
- `vCuentasMobile()` · js/views-mobile.js:114
- `vCopilotMobile()` · js/views-mobile.js:131

## js/app.js
### Navegación, ventanas modales, acciones, gestos y arranque · línea 1
- `go(v, f)` · js/app.js:31
- `navBtn(id, n, i, clsName = 'nav')` · js/app.js:53
- `sideNav()` · js/app.js:57
- `sideAccountsHTML()` · js/app.js:69
- `drawerNav()` · js/app.js:84
- `renderNav()` · js/app.js:86
- `render()` · js/app.js:116
### PWA · línea 136
- `installState()` · js/app.js:141
- `installApp()` · js/app.js:142
- `repairPWA()` · js/app.js:147
### Modales de edición, derivados, wallets, watchlist, detalle y búsqueda · línea 153
- `modal(title, html)` · js/app.js:154
- `editTx(id)` · js/app.js:162
- `quickAdd()` · js/app.js:174
- `editOp(id)` · js/app.js:196
- `editDeriv(id)` · js/app.js:209
- `closeDerivModal(id)` · js/app.js:221
- `editAcc(id)` · js/app.js:227
- `editWalletModal()` · js/app.js:238
- `editGoal(id)` · js/app.js:246
- `editPriceAlertModal(defaultSym = selectedSymbol || 'BTC')` · js/app.js:256
- `openAddWatchModal()` · js/app.js:265
- `openFlowDetailModal(m = monthKey(today()` · js/app.js:291
- `assetIntelHTML(sym)` · js/app.js:322
- `assetDetail(sym)` · js/app.js:331
- `openCommandPalette()` · js/app.js:344
### Drawer móvil, Drawer IA y Gestos · línea 385
- `toggleAIDrawer(force)` · js/app.js:386
- `resetDrawerGesture()` · js/app.js:393
- `openDrawer()` · js/app.js:394
- `closeDrawer()` · js/app.js:395
- `showSwipePill(side, label)` · js/app.js:398
- `hideSwipePill()` · js/app.js:409
- `hasScrollableParent(el)` · js/app.js:412
- `gPoint(e)` · js/app.js:423
- `bindGestureMove()` · js/app.js:430
- `unbindGestureMove()` · js/app.js:436
- `gestureStart(e, isTouch = false)` · js/app.js:442
- `gestureMove(e, isTouch = false)` · js/app.js:470
- `gestureEnd(e, isTouch = false)` · js/app.js:529
### Acciones centralizadas · línea 561
- `confirmTwice(el)` · js/app.js:562
- `act(a, el)` · js/app.js:564
- `afterRender()` · js/app.js:1028
- `refreshAll(force)` · js/app.js:1058
- `init()` · js/app.js:1069
