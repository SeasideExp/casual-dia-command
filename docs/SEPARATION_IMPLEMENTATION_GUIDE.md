# エンジン／シナリオデータ分離 詳細実装指示書

- **対象プロジェクト**: 江西指令 — 運行管理シミュレーター（基準バージョン: `Ver.1.14` → 完了時: `Ver.1.15`）
- **前提資料**: 現行コードの完全棚卸しおよび背景は [SEPARATION_PROPOSAL.md](SEPARATION_PROPOSAL.md) を参照。
- **用途**: 別環境・別エージェントで段階的に分離作業を実行するための確定仕様・手順書。

---

## 0. 絶対制約と確定方針

### 絶対制約（全段階共通）
1. **見かけ・挙動・ゲームバランス・文言を一切変えないこと**。分離ついでに仕様変更・バランス調整・バグ修正・文言修正をしない。
2. **ビルド不要・`file://` 直開き・静的ホスティング両対応を維持すること**。ES Modules（`type="module"` / `import` / `export`）および `fetch()` によるローカルJSON読込は禁止。すべて `<script defer>` で読み込む。
3. **既存保存データ（`localStorage`）とリプレイ `.gz` の完全後方互換を維持すること**。現行ユーザーの業務日報・称号図鑑・設定・出力済みリプレイがそのまま読み込めること。
4. **駅名・路線名・渡り線IDの直接比較をエンジンロジックから排除し、属性・設定による判定へ置き換えること**。
5. **`CHANGELOG.md` は先頭だけ読むこと**（過去のアーカイブは読まない）。
6. **ポケット時刻表（`#modal-timetable`）と運行判断モーダル（`#modal-decision`）の独立デザイン（角Rなし・ライト固定等）を崩さないこと**。

### 確定方針（全8項目＝案A）
| 項目 | 確定方針 |
|---|---|
| **ファイル配置** | エンジンは既存 `js/*.js` に維持。シナリオのみ `scenarios/kosei/` へ新規配置。既存 `assets/`（`chara_*.webp`, `ogp.png`）と `js/bgm/bgm_*.js` は**パスを変えず**シナリオ側から参照する。 |
| **種別・モード・難易度** | エンジンはスキーマと既定値のみ持ち、具体的な `TRAIN_TYPES`, `FREIGHT_GRADES`, `GAME_MODES`, `TIME_BANDS`, `PHASES`, `CONTINUOUS_PHASE`, `DIFFICULTIES` はシナリオ側へ移す。 |
| **称号・声・報告・ガイド** | `TROPHIES`, `PASSENGER_VOICE_CATALOG`, 部門報告コメント, 指令ガイド固有部は**すべてシナリオ側（`texts.js`）**へ移す。エンジンは評価・表示の仕組みのみ持つ。 |
| **旅客案内路線図** | `renderPassengerRouteMap` をデータ駆動の汎用SVG描画へ改め、座標・分岐点・表示種別・直通注記をシナリオデータ（`network.js`）から渡す。 |
| **迂回特急・豪雨特例** | エンジンのオプション機能として残し、ON/OFF・確率・時刻・文言をシナリオ設定で制御する。 |
| **路線別最長待ち時間** | エンジンはシナリオ指定の `reportLines`（未指定時は `Object.keys(LINES)`）を動的ループ。江西シナリオで `['main', 'tsuka']` を指定し `kosei_daily_report_v1` と完全互換を保つ。 |
| **既存ギャップの扱い** | 棚卸しで見つかった描画vs物理のズレ・デッドロックの隙間（末尾 §4 参照）は**分離完了まで一切修正しない**。現行挙動を100%維持する。 |
| **バージョン同期** | Stage 6 完了時に1回だけ `Ver.1.14` → `Ver.1.15` へ上げ、`index.html` `<title>`・`APP_VERSION`・`CHANGELOG.md` 先頭の3箇所を同期する。 |

---

## 1. 最終ファイル構成と読込アーキテクチャ

### ディレクトリ構成
```text
index.html                  # シナリオ <script defer> + エンジン <script defer> を順に読込
styles.css                  # ポケット時刻表タブ列数のみ CSS 変数 --tt-tab-cols 対応（既定 6）
assets/                     # 既存のまま維持（chara_a~d.webp, ogp.png）
js/
  scenario-loader.js        # 【新規】シナリオ登録・有効化・後方互換グローバル公開
  network.js                # エンジン：NETWORK グラフ・経路探索・単線閉塞自動生成のみ
  data.js                   # エンジン：ダイヤ計算・時刻表生成・事象制御・称号評価・保存枠組み
  sim.js                    # エンジン：属性駆動シミュレーション本体
  renderer.js               # エンジン：盤面ジオメトリ生成・SVG描画・ズーム
  ui.js                     # エンジン：HUD・モーダル・汎用路線図・リザルト・リプレイ再生
  sound.js                  # エンジン：SE合成・BGMプレイヤー制御（選曲はシナリオ参照）
  app.js                    # エンジン：メインループ・速度レバー・フェーズ遷移
  bgm/
    game-bgm-engine.js      # エンジン：Web Audio BGMシンセ（変更不要）
    bgm_96bpm.js            # 既存のまま維持（シナリオ bgm.js からID参照）
    bgm_130bpm.js           # 同上
    bgm_116bpm_a.js         # 同上
    bgm_134bpm.js           # 同上
scenarios/
  kosei/
    meta.js                 # シナリオID・タイトル・URL/OGP・保存キー・時間帯・機能フラグ・reportLines
    network.js              # STATION_TIERS, STATIONS_LIST, LINES, JUNCTIONS, QUAD_CROSSOVERS, BOARD_CONFIG, ROUTE_MAP_CONFIG
    timetable.js            # TRAIN_TYPES, FREIGHT_GRADES, MIN_HEADWAY, SERVICES, CONNECTION_RULES, TIMETABLE_*, FREIGHT_SLOTS, DETOUR_EXPRESS_CONFIG, POCKET_TIMETABLE_STATIONS, TIMETABLE_HOOKS
    events.js               # GAME_MODES, TIME_BANDS, PHASES, CONTINUOUS_PHASE, DIFFICULTIES, DISRUPTION_GROUPS, ACCIDENT_EVENTS, TIMED_PHASE_LOGS, SKY_WINDOW_SCENES
    texts.js                # TROPHIES, PASSENGER_VOICE_CATALOG, DEPARTMENT_REPORTS, HELP_GUIDE_SECTIONS, UI_TEXTS
    assets.js               # CHARACTER_PROFILE, DECISION_PORTRAITS
    bgm.js                  # BGM_CONFIG（role/difficulty/時刻 → トラックID解決設定）
```

### `index.html` の `<script defer>` 読込順
```html
<!-- 1. シナリオローダー -->
<script defer src="js/scenario-loader.js"></script>

<!-- 2. シナリオデータ（別路線版ではこのブロックを差し替える） -->
<script defer src="scenarios/kosei/meta.js"></script>
<script defer src="scenarios/kosei/network.js"></script>
<script defer src="scenarios/kosei/timetable.js"></script>
<script defer src="scenarios/kosei/events.js"></script>
<script defer src="scenarios/kosei/texts.js"></script>
<script defer src="scenarios/kosei/assets.js"></script>
<script defer src="scenarios/kosei/bgm.js"></script>

<!-- 3. BGMエンジン＆トラック（トラックはシナリオ bgm.js が参照するIDを登録） -->
<script defer src="js/bgm/game-bgm-engine.js"></script>
<script defer src="js/bgm/bgm_96bpm.js"></script>
<script defer src="js/bgm/bgm_130bpm.js"></script>
<script defer src="js/bgm/bgm_116bpm_a.js"></script>
<script defer src="js/bgm/bgm_134bpm.js"></script>

<!-- 4. エンジン本体（現行依存順を維持） -->
<script defer src="js/network.js"></script>
<script defer src="js/data.js"></script>
<script defer src="js/sound.js"></script>
<script defer src="js/ui.js"></script>
<script defer src="js/sim.js"></script>
<script defer src="js/renderer.js"></script>
<script defer src="js/app.js"></script>
```

### `js/scenario-loader.js` の仕様
- `window.SCENARIO_REGISTRY = Object.create(null);`
- `window.ACTIVE_SCENARIO_ID = 'kosei';`（未指定時の既定）
- `registerScenarioPart(scenarioId, sectionName, payload)`：
  - `SCENARIO_REGISTRY[scenarioId]` に `sectionName`（`meta`, `network`, `timetable`, `events`, `texts`, `assets`, `bgm`）を登録。
- `getActiveScenario()`：
  - `SCENARIO_REGISTRY[window.ACTIVE_SCENARIO_ID]` を返す。
- 各エンジンファイル先頭で `const SCENARIO = getActiveScenario();` を参照し、既存のグローバル定数名（`STATIONS_LIST`, `LINES`, `SERVICES`, `TROPHIES` 等）は移行中・移行後も互換参照できるよう公開を維持する。

---

## 2. 将来拡張（複数車庫・分割併合）のために守るべき設計ルール

今回は実装しないが、分離時に以下の前提を**固めない**こと：

1. **複数車庫対応の器**:
   - 車庫関連関数から `'mashu'` を全廃し、`st.layout.turnback && st.layout.turnback.type === 'depot'` で判定する。
   - `st.layout.turnback` に以下の任意属性を持たせる（江西の馬洲に現行値をそのまま設定）：
     - `depotId`（省略時 `st.id`）
     - `exitLeadMin: 2.0`, `exitDurMin: 1.5`, `enterDurMin: 1.4`
     - `throatGuard: { side: 'east', upApproachProg: 0.72, downDepartProg: 0.25 }`
     - `geometry: { offsetX1: 54, offsetX2: 50, endY: 526, side: 'east', verticalDir: 'down', bridgeTrackKey: 'u_main' }`
   - 車両プールは既存の `${stId}|${fleetGroup}` キーを維持し、`fleetDrift` 更新はヘルパー経由にして将来 `fleetDriftByDepot` へ拡張可能にする。
2. **分割併合（増結・切り離し・多層建て）の器**:
   - 行先表示は必ず `getDestName(trainOrSlot)` 経由に統一し、`STATIONS_BY_ID[t.end].name` の直読みを増やさない（将来 `t.consists` 配列から複合行先を生成できる構造）。
   - `getLegTypeId(tplOrTrain, leg)` 経由を維持し、将来 `legTypeOverrides` に区間キー・駅範囲指定を足せるようにする。
   - `SERVICES` / `Train` / リプレイ列車スナップショットは固定タプルではなくオブジェクト形式を維持し、将来 `consists`, `splitAt`, `coupleAt` を追加しても壊れないようにする。
   - 同一番線への接近・接続待ち判定は、将来「併合許可 (`allowSameTrackCoupling`)」を差し込めるようヘルパー関数にまとめる。

---

## 3. 段階別 実装手順（Stage 0 〜 Stage 6）

### Stage 0：挙動一致検証ベースラインの作成（コード未変更）
**目的**: 分離前後で挙動が1ビットも変わっていないことを自動検証する基準データを作る。

1. プロジェクト外または一時ディレクトリに Node.js 検証スクリプトを作成（`index.html` の `<script defer>` と同じ順で `vm.runInContext` 実行し、最小限の `document`/`window`/`localStorage`/`performance` モックを提供）。
2. `Math.random` を固定シード PRNG（例: Mulberry32）に差し替え、現行 `Ver.1.14` で以下を計測・JSON保存する：
   - **静的検証**: `NETWORK.segmentsByKey`, `NETWORK.singleBlocks`, 主要駅ペアの `NETWORK.findRouteLegs()`。
   - **ダイヤ検証**: `buildMasterTimetable()`, 各フェーズの `buildPhaseTimetable()`, 全駅の `getPocketTimetableRows()`（`includeExtra: true/false`）。
   - **決定論シム検証**: 以下の組合せを `computeOptimalDecision` 自動判断で終電完走まで `dt = 0.08` 分ステップ実行し、終了時スナップショット（`simMin`, `finalTrainDelay`, `cumDelay`, `freightCumDelay`, `cancelledCount`, `eventCounts`, `longestWaitByLine`, `evaluateRunTrophies()` のID配列, 全完了列車の `slotId`/`end`/`delay`）を保存：
     - `split` × `{peaceful, normal, busy, cursed}` × `freight: false`（各2シード）
     - `split` × `{normal, cursed}` × `freight: true`（各2シード）
     - `continuous` × `{normal, cursed}` × `freight: {false, true}`（各1シード）
   - **描画検証**: `drawStaticBoard()` の各レイヤーSVG文字列、および代表時刻（12:30, 17:45, 22:15, 24:10）の全列車 `getTrainCoords()` 出力 `(x, y, forceRight)`。
3. **完了条件**: 同一シードを2回実行して完全一致（再現性100%）を確認。

---

### Stage 1：シナリオローダー導入＋純データテーブルの分離
**目的**: ロジックには触れず、宣言的データテーブルだけを `scenarios/kosei/` へ移設する。

1. `js/scenario-loader.js` を新規作成（`registerScenarioPart`, `getActiveScenario`）。
2. `scenarios/kosei/` に以下を作成し、現行データを**一字一句変えずに**移設：
   - `meta.js`: `id: 'kosei'`, タイトル・URL・OGP・保存キー（`kosei_*`）・リプレイ形式（`'kosei_replay'`）・運行時間帯（`dayStartMin: 720`, `daySpanMin: 750`, `nightCutoffMin: 1140`, `bgmNightMin: 1200`, `delaySplitMin: 1200`, `defaultFinalArrMin: 1496`）・`reportLines: ['main', 'tsuka']`・`defaultPocketStationId: 'rakujo'`・`defaultFallbackStationId: 'mashu'`・`defaultTerminusStationId: 'rakujo'`。
   - `network.js`: `js/network.js` の `STATION_TIERS`, `STATIONS_LIST`（`// 駅名・路線名は全て架空のものです` コメント維持）, `LINES`, `JUNCTIONS`, `QUAD_CROSSOVERS`, `BOARD_CONFIG`。
   - `timetable.js`: `js/data.js` の `TRAIN_TYPES`, `FREIGHT_GRADES`, `MIN_HEADWAY`, `SERVICES`, `CONNECTION_RULES`, `TIMETABLE_HOURLY_RULES`, `TIMETABLE_MODIFIERS`, `RAPID_MASHU_DEST_RULES`, `TIMETABLE_EXPLICIT_SLOTS`, `FREIGHT_SLOTS`, `DETOUR_EXPRESS_CONFIG`, `POCKET_TIMETABLE_STATIONS`。
   - `events.js`: `js/data.js` の `GAME_MODES`, `TIME_BANDS`, `PHASES`, `CONTINUOUS_PHASE`, `DIFFICULTIES`, `DISRUPTION_GROUPS`, `ACCIDENT_EVENTS`, `TIMED_PHASE_LOGS`, `SKY_WINDOW_SCENES`。
   - `texts.js`: `js/data.js` の `TROPHIES`, `PASSENGER_VOICE_CATALOG`。
   - `assets.js`: `js/data.js` の `DECISION_PORTRAITS`＋キャラプロフィール（`assets/chara_a.webp`, `憂谷（うや）さん` 等）。
   - `bgm.js`: `js/sound.js` の `BGM_TRACK_IDS` と切替時刻 `20 * 60`。
3. `js/network.js` / `js/data.js` / `js/sound.js` は `getActiveScenario()` から各定数を取り出す形へ変更。
4. `index.html` に `<script defer>` を追加。
5. **完了確認**: Stage 0 の全自動検証が**100%完全一致**＋ブラウザ `file://` 直開き動作確認。

---

### Stage 2：`js/data.js` 関数内ハードコードの属性・設定化
**目的**: `js/data.js` の関数内部に残っている駅名・路線名・路線固有数値をシナリオ設定駆動へ置き換える。

| 対象関数（現行行） | 変更内容（挙動は完全維持） |
|---|---|
| `STORAGE_KEY` 定数群 (L4–7, L2344, L2639) | `SCENARIO.meta.storageKeys.*` から取得（未指定時フォールバック維持） |
| `getFleetGroup` (L168–173) | `tplOrTrain.fleetGroup` → `LINES[lineId].defaultFleetGroup`（`tsuka` に `'branch_local'` を設定）→ `typeId` の順で解決 |
| `isExternalOriginSlot` (L178–186) | 駅属性 `st.externalConn`＋方向・種別条件（`externalOriginRules` を `meta.js` または駅属性に設定）で判定 |
| `getEnvironmentTimeState` (L545–558) | `SCENARIO.meta.timeWindow`（開始 `12:00`・幅 `12.5h`・空色切替時刻配列）を参照 |
| `sampleFreightExternalDelayMin` (L1634–1688) | 確率・分布・終電上限 `24:50`・深夜減衰 `21:30 / 0.65` を `SCENARIO.timetable.freightDelayConfig` へ外出し |
| `buildDetourExpressSlotsForSet` (L1760–1787) | `DETOUR_EXPRESS_CONFIG` に `startHour: 13`, `downServiceId`, `upServiceId`, `trainNoBase`, `trainNoSuffix` を持たせる |
| `buildMasterTimetable` (L1793–2014) | `startH`/`endH` (`10..25`)、事前プローブ定義、夕方舞原延長（`evening_extend_down_local_to_maibara` と上り延長の `medo: 4.5`/`mashu: 0.5`）、行先上書き（`RAPID_MASHU_DEST_RULES`）、貨物系統IDを `SCENARIO.timetable.timetableHooks` / 設定へ移設し、エンジン側は汎用パイプラインとして実行 |
| `buildPhaseTimetable` (L2019–2034) | `sundayScheduleDiffs: ['peaceful', 'normal']`, `lookbackMin: 120`, `endMarginMin: 2.5` を設定化 |
| `getPocketTimetableRows` (L2097–2263) | 表示時間枠 `12..24`、無印行先（路線ごとの `defaultDestNames: { down, up }`）、貨物終端駅判定（`st.externalConn`）、省略注記ルールをシナリオ設定化 |
| `getMaxLineWaitGap` (L2384–2389) | `Object.values(w)` を動的走査 |
| `loadDailyReportData` / `recordDailyReportRun` (L2652–2771) | `SCENARIO.meta.reportLines`（江西は `['main', 'tsuka']`）をループ。既存 `kosei_daily_report_v1` のフォーマットを完全維持 |

**完了確認**: Stage 0 の全自動検証が**100%完全一致**＋既存 `localStorage` の業務日報・称号図鑑がそのまま読めることを確認。

---

### Stage 3：`js/sim.js` の駅ID・路線ID・渡り線IDハードコード排除（属性駆動化）
**目的**: `js/sim.js` から固有名詞を完全排除し、複数車庫の器を整える（**§4 の既存ギャップは修正しない**）。

| 対象箇所（現行行） | 変更内容（挙動は完全維持） |
|---|---|
| `shouldOriginUseMashuDepot` / `evaluateMashuDepotExit` / `spawnMashuOriginFromDepot` (L2127–2255) および呼出元 (L2419, L2508–2516, L2724–2727, L2840–2845) | 汎用関数 `shouldOriginUseDepot(tpl)` / `evaluateDepotExit(stId, ...)` / `spawnOriginFromDepot(stId, ...)` へ改名・一般化。対象駅は `st.layout.turnback.type === 'depot'` で判定し、シーサス監視・所要時間は `tb.throatGuard` / `tb.exitLeadMin` / `tb.exitDurMin` から取得 |
| `isKonanSectionOpBusy` / `applyKonanSectionOpTurnback` (L982, L1132, L1253–1335, L1797, L5490–5494) | `pendingSectionOpInline` / `isInlineSectionOpBusy(stId, excludeId)` / `applyInlineSectionOpTurnback(t, stId, depAt)` へ汎用化。折返し先・方向・系統属性は駅の `layout.sectionOpTrigger` から取得 |
| `bato→kurie` / `up_div_kurie_e` / `up_div_kurie_w` (L3566, L3593, L3624, L3717–3718, L3825) | `QUAD_CROSSOVERS` および `JUNCTIONS` の属性（例: `approachZone: { fromSt, toSt, minProg, maxPlanProg, sepProg }`, `throughCrossoverId`）から参照 |
| `hubStId === 'kurie'` 接続モーダル抑止 (L4810, L5556) | `CONNECTION_RULES` の属性 `suppressThroughDelayedModal: true` で判定 |
| `lineId === 'main'` 固定箇所 (L3390, L3413, L3417, L3619, L3641–3655, L3673–3755) | 貨物抑止は `LINES[lineId].freightHaltEnabled`（江西 `main: true`）、複々線判定は `LINES[lineId].hasQuadSection`（または `quad` 区間有無）で判定 |
| `longestWaitByLine` (L410, L1532–1534) | `SCENARIO.meta.reportLines` から動的に初期化・分類 |
| 駅固有統計キー (`usedKurie`, `mashuTurnbackCount`, `usedMashuConn`, `usedMashuCut`, `usedKurieConn`)・`dinner_18`・`maibara_conn_wait` (L189, L375–392, L4633) | 統計は `stats.byStation[stId]` 等へ汎用記録しつつ、現行称号・部門報告との互換のためシナリオ側統計フック（`meta.js` / `texts.js` の薄いマッパー）または互換プロパティ同期を維持 |
| `updateDetourExpress` (L5118–5200) | `DETOUR_EXPRESS_CONFIG` が未定義なら即スキップ。セット数・文言・ログはすべて `DETOUR_EXPRESS_CONFIG` から参照 |
| `isCursedEx` (L319, L3060–3255) | `DIFFICULTIES[diffId].exMode` 設定（確率 `0.18`・豪雨倍率 `1.3`・同時上限 `2`・`Exp(20)` 等）から参照 |
| 地理ラベル `'以東遅れ'` / `'以西遅れ'` (L2671) | `SCENARIO.meta.externalDelayLabels[dir]` から取得 |
| フォールバック `'rakujo'` (L1903, L4473) | 路線の始点駅または `SCENARIO.meta.defaultTerminusStationId` を使用 |

**完了確認**: Stage 0 の全決定論シム・スナップショットが**100%完全一致**。

---

### Stage 4：`js/renderer.js` の路線依存ハードコード排除
**目的**: `js/renderer.js` から馬洲・栗江・津家線・`'main'` への直書きを排除する（**描画座標は1pxも変えない**）。

| 対象箇所（現行行） | 変更内容（描画結果は完全一致） |
|---|---|
| `MASHU_DEPOT_OFFSET_X1/X2/END_Y` (L86–88, L142–144, L842–850) | 駅の `layout.turnback.geometry`（`offsetX1`, `offsetX2`, `endY`, `bridgeTrackKey`）から取得。複数車庫が別段にあっても破綻しない形にする |
| `LINES.tsuka.trainColor` (L1069, L1508) | `LINES[t.lineId]` または `LINES[leg.lineId]` の `trainColor` を参照（支線フラグ時は該当支線色） |
| `phys.lineId === 'main'` (L996, L1014, L1027, L1041) | 対象渡り線の `lineId === phys.lineId` で判定 |
| `up_div_kurie_w` (L1012, L1016–1017, L1273) | `BOARD_GEOM.throughCrossovers[t.dir]`（`QUAD_CROSSOVERS` の `isThroughCrossover: true` から自動索引）を参照 |
| 盤面区切り線 `[228, 420, 612]` (L626) | `BOARD_CONFIG.panelDividers` から取得 |
| `tr.bubble.text === '抑止！'` (L1693) | `tr.bubble.blink || tr.bubble.text === '抑止！'`（既存互換を保ちつつフラグ優先化） |

**完了確認**: Stage 0 の `drawStaticBoard()` SVG出力と全代表フレームの `getTrainCoords()` が**完全一致**。

---

### Stage 5：`js/ui.js`・`js/sound.js`・`js/app.js`・`index.html`・`styles.css` のシナリオ駆動化
**目的**: UI文言・路線図・ヘルプ・部門報告・BGM選曲・HTML初期表示をシナリオデータから注入する。

1. **`js/ui.js`**:
   - `ttStationId` 初期値 (L11)・フォールバック駅 `'mashu'`/`'kurie'` (L515, L525, L617, L1025) → `SCENARIO.meta` から取得。
   - `computeOptimalDecision` の馬洲下り打ち切りガード (L576–600) → `st.layout.turnback.type === 'depot' && st.layout.turnback.guardDownstreamWait` 属性駆動へ。
   - `openSectionOpDecision` / `applyDecisionOutcome` (L792–808, L1188–1304) → 抑止区間ラベル・待機時間・種別ラベルを駅の `sectionOp` / `sectionOpTrigger` 設定から取得。
   - `openPairConnDecision` (L856) → 駅の `connFocusStationId`（栗江に `'kurie_branch'` を設定）から取得。
   - `buildDepartmentReports` (L1663–1761) → コメント定義と条件を `SCENARIO.texts.departmentReports` へ移設し、エンジンは評価・ランダム選出のみ実行。
   - `renderResultFromRunData` (L1922–1925) / `switchReportTab` (L2665–2666) → `SCENARIO.meta.reportLines` で動的描画。
   - `buildResultShareText` (L1973–2012) → タイトル・URL・ハッシュタグ・夕食ネタ判定を `SCENARIO.meta.share` へ移設。
   - `renderPassengerRouteMap` (L2155–2268) → `SCENARIO.network.routeMap`（`viewBox`, `lines[]`, `branchLinks[]`, `externalArrows[]`, `emphasisStations`）を読む汎用SVGレンダラーへ。
   - `renderHelpGuideBody` (L2470–2502) → 共通操作部＋`SCENARIO.texts.helpSections` 結合へ。
   - リプレイ形式名・ファイル名接頭辞 (L3380, L3436, L3539) → `SCENARIO.meta.replayFormat`（`'kosei_replay'`）参照。
2. **`js/sound.js`**:
   - `BGM_TRACK_IDS` と 20:00 切替 (L13–18, L507) → `SCENARIO.bgm` から取得。
   - `localStorage` キー (L454, L470, L488) → `SCENARIO.meta.storageKeys` 参照。
3. **`js/app.js`**:
   - `DOMContentLoaded` の初期時刻 `12 * 60` (L230) → `SCENARIO.meta.timeWindow.dayStartMin`。
   - シナリオメタ情報（ブランド名・キャラ画像・ポケット時刻表凡例・路線図見出し・タブ列数 `--tt-tab-cols`）のDOM初期化フックを呼び出す。
4. **`styles.css`**:
   - `.tt-station-tabs` (L2277) を `grid-template-columns: repeat(var(--tt-tab-cols, 6), 1fr);` に変更（既定 `6` で現行と完全同一）。
5. **完了確認**: 全画面のDOMテキスト・スタイルを目視比較し、ポケット時刻表・路線図・指令ガイド・判断モーダル・リザルト・業務日報・称号図鑑・リプレイ `.gz` 読込・BGM切替が現行と完全同一であることを確認。

---

### Stage 6：最終検証・ドキュメント同期・バージョン更新
1. **江西版完全一致テスト**: Stage 0 の全自動検証（静的・ダイヤ・全シードシム・描画座標）を再実行し、差分ゼロを確認。
2. **別路線ダミー起動スモークテスト**: 一時的な最小ダミーシナリオ（例：3駅・単線1路線・1種別・1系統・車庫2箇所）を `SCENARIO_REGISTRY` に渡して `NETWORK` 構築・`buildMasterTimetable`・`createState`・`updateSim`・`drawStaticBoard` が**例外ゼロで動作する**ことを検証（テスト後ダミーは削除）。
3. **ドキュメント＆バージョン同期（3箇所＋マップ）**:
   - `index.html` の `<title>` を `Ver.1.15` へ更新。
   - `APP_VERSION` を `'Ver.1.15'` へ更新。
   - `CHANGELOG.md` の**先頭だけ**読み、先頭に `Ver.1.15` の変更履歴を追記（11件目が出た場合のみアーカイブ移動ルール適用）。
   - `AGENTS.md` と `docs/PROJECT_MAP.md` のファイル構成・読込順を更新。

---

## 4. 【重要】分離作業中は触らない既存ギャップ一覧（別タスク送り）

以下は棚卸しで検出された既存の挙動ギャップだが、**Stage 1〜6 では一切修正しないこと**（現行挙動100%維持のため）。分離完了後、別タスクとして修正を検討する：

1. `renderer.js` `computeTrackYOnRow` (L1271–1310) と `sim.js` `getBaseQuadTrackGroupAtCont` (L3572–3601) の優先順位逆転。
2. `approachCoId` における `trackGroup !== 'local'` ガード欠落（`renderer.js` L1021, L1282 / `sim.js` L3574）。
3. 女土（`medo`）中線からの下り発車が `isTrainOnDifferentTrack` (L3873) で物理未分離。
4. 連絡線の `warpSplitFrac` 未使用および2次ベジェ曲線（描画）vs折れ線補間（列車座標）のズレ（`renderer.js` L203, L865, L1405）。
5. `stepTrainPocket` (L4671) の車庫出区・中線直接発車における `isTurnbackExitTrackOccupied` スキップ。
6. `isStationDisrupted` (L3277) の静的 `trackGroup` 参照、および `isTrainOnDifferentTrack` (L3787–3924) の非対称性・`turnoutClearFrac` フォールバック不一致（`0.14` vs `0.24`）。
7. 停車中貨物・接続譲り・待避中止・`legProg` 上限なし待避取消による横ワープ（`sim.js` L4037, L4828, L5075, L5357, L5656, L5726, L5764）。
8. `canStationAcceptDeparture` (L2267) の動的番線・単線対向列車未考慮。
9. 引き上げ線入出区待ちのタイムアウト・循環検知欠如、単線終端ベイの収容上限未チェック（`isSingleTrackDestOccupied` L4171）。
