# エンジン／シナリオデータ分離 棚卸し報告・設計提案書

- **対象プロジェクト**: 江西指令 — 運行管理シミュレーター（現行 `Ver.1.14`）
- **作成目的**: 将来に別路線版（駅・路線・時刻表・キャラ・BGM を差し替えた版）を制作できるよう、見かけ・挙動・ゲームバランス・既存保存データ互換性を一切変えずに「エンジン」と「シナリオデータ」を分離するための棚卸しと設計案。
- **ステータス**: **提案・承認待ち（コード未変更）**

---

# 第1部：現行コード全体の棚卸し

全ファイル（`index.html`, `styles.css`, `js/network.js`, `js/data.js`, `js/sim.js`, `js/renderer.js`, `js/ui.js`, `js/sound.js`, `js/app.js`, `js/bgm/*`, `assets/*`）を精査した結果を以下に示す。

## 1-1. 固有名詞（駅名・路線名・列車名・キャラ・BGM・保存キー等）が直接書かれている箇所

### `index.html`（509行）
| 該当箇所 | 内容 |
|---|---|
| L6, L9–10, L17, L28, L218, L291 | ゲーム名・ブランド名「江西指令」「江西指令 - 運行管理シミュレーター」 |
| L12–13, L19 | 公開 URL・OGP 画像 URL（`https://seasideexp.github.io/casual-dia-command/...`） |
| L214, L306, L309–310 | キャラ画像パス `assets/chara_a.webp`、キャラ名「憂谷（うや）さん」・紹介文 |
| L338–339, L363–372 | ポケット時刻表凡例内の固有名詞「舞原行(本線下り)／洛条行(本線上り)」、種別凡例（特急・快速・各停・支線・直通・回送・貨物・迂回特急） |
| L385–386, L393 | 路線図モーダル見出し「江西エリア 路線図」「本線（洛条〜舞原）・津家線（栗江〜津家）停車駅ご案内」「津家線（各停・一部列車は本線直通）」 |
| L420, L422 | リザルト初期プレースホルダ時刻 `24:56`（`所定 24:56`） |
| L496–507 | 固定スクリプト読込（`bgm_96bpm.js`, `bgm_130bpm.js`, `bgm_116bpm_a.js`, `bgm_134bpm.js` を直書き） |

### `js/network.js`（1,310行）
| 該当箇所 | 内容 |
|---|---|
| L55–674 (`STATIONS_LIST`) | 本線20駅（`rakujo` 洛条 〜 `maibara` 舞原）・支線11駅（`kurie_branch` 栗江 〜 `tsuka` 津家）の全定義。`kurie` の `terminusReturnServices` (`main_d_exp_kurie` 等) と `sectionOp` (`turnbackDest: 'rakujo'`, `expressReserveServiceId: 'main_d_exp_kurie'`)、`medo` の `sectionOp` (`turnbackDest: 'maibara'`)、`tottogawa` の `turnbackStId: 'medo'`、`konan` の `turnbackStId: 'konan'`, `turnbackDest: 'tsuka'` を含む |
| L709–771 (`LINES`) | `main`（江西本線）・`tsuka`（津家支線）の駅配列・区間・純走行時分・踏切・`animal_zone` 等 |
| L777–797 (`JUNCTIONS`) | `kurie_tsuka_link`（`kurie` → `ashiyama`, `sharedSegmentKey: 'tsuka:kurie_branch->ashiyama'`, `bypassStation: 'kurie_branch'`） |
| L1096–1207 (`QUAD_CROSSOVERS`) | 複々線渡り線10本（`down_div_kawakami_e`, `down_mrg_zehi_e`, `down_div_kurie_w`, `down_mrg_kurie_w`, `down_mrg_kurie_e`, `up_div_kurie_e`, `up_div_kurie_w`, `up_mrg_minamikurie_e`, `up_div_zehi_e`, `up_mrg_kawakami_w`） |
| L1212–1310 (`BOARD_CONFIG`) | ゾーンラベル `['津','家','線']` / `['本','　','線']`、4段構成（`row_tsuka`, `row_main_1`, `row_main_2`, `row_main_3`）と全駅ID配列 |

### `js/data.js`（2,771行）
| 該当箇所 | 内容 |
|---|---|
| L4–7, L2344, L2639 | `localStorage` キー（`kosei_theme_v1`, `kosei_bgm_vol_v1`, `kosei_audio_v1`, `kosei_freight_v1`, `kosei_trophies_v4`, `kosei_daily_report_v1`） |
| L171 (`getFleetGroup`) | 支線用車両グループ `'branch_local'` |
| L182 (`isExternalOriginSlot`) | `'rakujo'`（洛条始発の下り快速・特急を外部流入と判定） |
| L252–407 (`SERVICES`) | 28系統の定義。駅ID（`rakujo`, `maibara`, `mashu`, `kurie`, `tottogawa`, `kurie_branch`, `tsuka`, `nanzuiguchi`）、エリア外行先（`姫市`, `西朱石`, `輝田`, `郭賀`）、路線ID（`main`, `tsuka`）、列車番号接尾辞（`K`, `T`） |
| L648–698 (`CONNECTION_RULES`) | 5件の接続ルール（`mashu_down_rapid_to_local`, `mashu_down_last_rapid_to_local`, `mashu_up_local_to_rapid`, `kurie_down_rapid_to_tsuka`, `kurie_up_last_tsuka_to_local`） |
| L721–1105 (`ACCIDENT_EVENTS`) | `lineIds` (`'main'`, `'tsuka'`)、`heavy_rain_slow` の `multiRanges`（`bato`〜`hikoe`, `kurie_branch`〜`tsuka`）、`final_conn_wait` (`st.id === 'rakujo'`)、`maibara_conn_wait` (`st.id === 'maibara'`) |
| L1221–1240 (`DECISION_PORTRAITS`) | キャラ画像パス `assets/chara_a.webp` 〜 `chara_d.webp` |
| L1375–1629 | `TIMETABLE_HOURLY_RULES` / `TIMETABLE_MODIFIERS` / `RAPID_MASHU_DEST_RULES`（`未来川`, `忠州赤河`） / `TIMETABLE_EXPLICIT_SLOTS` / `FREIGHT_SLOTS` 内の全駅ID・系統ID・`ctx.upRapidMashuToKurieMin` |
| L1766, L1777 (`buildDetourExpressSlotsForSet`) | `'main_d_detour_express'`, `'main_u_detour_express'` |
| L1827–1927 (`buildMasterTimetable`) | `'mashu'`, `'rakujo'`, `'kurie'`, `'maibara'`, `'medo'`、`'through_d_deadhead_tsuka'`, `'main_u_loc_mashu'`, `'main_u_loc_maibara'`, `'main_d_freight_maibara'`, `'main_u_freight_rakujo'` |
| L2039–2086 (`POCKET_TIMETABLE_STATIONS`) | 6駅タブ定義（洛条・栗江・馬洲・舞原・南瑞口・津家）と方面名（`姫市`, `鶴翼市`, `忍賀` 含む） |
| L2118–2217 (`getPocketTimetableRows`) | `'kurie'`, `'kurie_branch'`, `'rakujo'`, `'maibara'`, `'main'`, `'舞原'`, `'洛条'`, `'栗江'` |
| L2386–2387 (`getMaxLineWaitGap`) | `w.main`, `w.tsuka` |
| L2399, L2416 (`TROPHIES`) | `tc_two_hubs`（栗江・馬洲・`usedKurie`/`mashuTurnbackCount`/`usedMashuConn`）、`t_branch`（栗江・津家線・`usedKurieConn`） |
| L2521–2591 (`PASSENGER_VOICE_CATALOG`) | `pv01`（江西線）、`pv03`（関西弁）、`pv15–pv18`/`pv24`（馬洲）、`pv19–pv21`/`pv25`/`pv38`/`pv42c`（栗江・津家線）、`pv46`（複々線） |
| L2693, L2741 (`loadDailyReportData`, `recordDailyReportRun`) | `'main'`, `'tsuka'` の2路線固定 |

### `js/sim.js`（6,010行）
| 該当箇所 | 内容 |
|---|---|
| L189 (`recordEventCount`) | `'final_conn_wait'`, `'maibara_conn_wait'` |
| L375–392, L410 (`createState`) | 駅固有統計キー（`usedMashuCut`, `usedMashuConn`, `mashuTurnbackCount`, `usedKurieConn`, `usedKurie`）、`longestWaitByLine: { main: null, tsuka: null }` |
| L487, L1401, L1590, L1730 | フォールバック路線ID `'main'` |
| L982–985 (`isKonanSectionOpBusy`), L1132, L1253–1335 (`applyKonanSectionOpTurnback`), L1797, L5490–5494 | 草南（`konan`）専用の単線内区間運転折返し（`pendingSectionOpKonan`、`start: 'konan'`, `end: 'tsuka'`, `fleetGroup: 'branch_local'`, `'折り返し 津家行'`） |
| L1532–1534 (`recordLongestWaitGapIfNeeded`) | `ch.lineId === 'tsuka' ? 'tsuka' : 'main'` |
| L1903 (`findNextScheduledOppositeSlot`), L4473 (`applyTurnbackDepartureSchedule`) | 折返し先の最終フォールバック `'rakujo'` |
| L2127–2255 (`shouldOriginUseMashuDepot`, `evaluateMashuDepotExit`, `spawnMashuOriginFromDepot`), L2419, L2508–2516, L2724–2727, L2840–2845 | 馬洲（`mashu`）車庫出区の全面ハードコード（`mashu` を20箇所以上直書き） |
| L2671 (`spawnScheduledTrains`) | 地理方角の決め打ち `'以東遅れ'` / `'以西遅れ'` |
| L3061, L3085 (`triggerDisruptionEvent`) | イベントID `'heavy_rain_slow'` 直書き |
| L3244–3247 (`updateEvents`) | 予告見送り文言 `'雨量低下・規制見送り'`・`rainWarningMissCount` |
| L3390, L3413, L3417, L3619, L3641, L3648, L3655, L3673, L3691, L3739, L3755 | 本線 `'main'` 直書き（貨物抑止・複々線経路変更） |
| L3566, L3624, L3717–3718, L3825 | `'bato'`, `'kurie'`, `'up_div_kurie_e'`（複々線東端の特例判定） |
| L3593 (`getBaseQuadTrackGroupAtCont`) | 渡り線ID `'up_div_kurie_w'`（直通上りの複々線切替） |
| L4633 (`checkTimedPhaseLogs`) | `'dinner_18'` → `game.stats.dinnerBusy` |
| L4810 (`stepTrainManualConnection`), L5556 (`updateSim`) | `hubStId === 'kurie'`（直通列車の接続待ちモーダル抑止） |
| L5118–5200 (`updateDetourExpress`) | 強風迂回特急の無線文言・3セット構成 |

### `js/renderer.js`（1,769行）
| 該当箇所 | 内容 |
|---|---|
| L86–88, L142–144 | `MASHU_DEPOT_OFFSET_X1` (54), `MASHU_DEPOT_OFFSET_X2` (50), `MASHU_DEPOT_END_Y` (526) — 馬洲専用座標 |
| L996, L1014, L1027, L1041 (`buildLiveBoardView`) | `phys.lineId === 'main'` 直書き |
| L1012, L1016–1017, L1273 (`buildLiveBoardView`, `computeTrackYOnRow`) | 渡り線ID `'up_div_kurie_w'` 直書き |
| L1069, L1508 (`buildLiveBoardView`, `renderTrainIcon`) | `LINES.tsuka.trainColor` 直書き（`tsuka` が存在しない路線では例外発生） |
| L848, L1059, L1548–1549, L1624, L1693 | 日本語文字列直書き（特に L1693 は `tr.bubble.text === '抑止！'` で点滅判定） |

### `js/ui.js`（3,632行）
| 該当箇所 | 内容 |
|---|---|
| L11 | `ttStationId = 'rakujo'` |
| L265–266 | `GAME_MODE_STORAGE_KEY = 'kosei_mode_v1'`, `DIFFICULTY_STORAGE_KEY = 'kosei_diff_v1'` |
| L515, L525, L576–578, L617, L1025 | フォールバック駅 `'mashu'` / `'kurie'`、馬洲下り打ち切りAIガード（`cfg.stId === 'mashu'`） |
| L792, L798–799, L1188, L1261–1304 | 区間運転モーダル文言「馬東〜舞原 抑止中」「洛条〜鶴翼市 抑止中」「栗江〜南瑞口 抑止中」、`lineId === 'main'` 分岐、`pendingSectionOpKonan` |
| L856 (`openPairConnDecision`) | `hubStId === 'kurie'` → カメラ注目駅 `'kurie_branch'` への変換 |
| L1146–1147, L1164–1165, L1329–1330, L1335 | `stId === 'kurie'` / `'mashu'` による駅別統計フラグ加算 |
| L1670, L1682, L1728–1729, L1732 (`buildDepartmentReports`) | `['main', 'tsuka']`、`'栗江折返しとは機転が効くな今日の指令は。'`、`'車庫側'`、各部門コメント群 |
| L1922–1925, L2665–2666 | `waitMap.main` / `waitMap.tsuka`・「津家線」固定2路線表示 |
| L1973, L2000, L2002, L2009–2010 (`buildResultShareText`) | `【江西指令】`、URL、ハッシュタグ `#casual_dia_command`、`取る暇がありません` 文字列判定 |
| L2155–2268 (`renderPassengerRouteMap`) | `aria-label="江西エリア 旅客案内路線図"`、`LINES.main`/`LINES.tsuka`、`'kurie'`/`'mashu'`/`'nanzuiguchi'`/`'tsuka'`、`姫市・西朱石・` / `未来川・忠州赤河 方面` |
| L2470–2502 (`renderHelpGuideBody`) | 指令ガイド全文に13駅名・江西本線・津家線・複々線・貨物待避駅・迂回特急を直書き |
| L3380, L3436, L3539 | リプレイ形式 `format: 'kosei_replay'`・出力ファイル名 `kosei_replay_*.json.gz` |

### `js/sound.js`（935行）・`js/bgm/*`・`styles.css`（4,019行）・`js/app.js`（232行）
| ファイル | 該当箇所 | 内容 |
|---|---|---|
| `js/sound.js` | L13–18 (`BGM_TRACK_IDS`) | 4曲のトラックID（`imp_neon_grid_protocol_96`, `imp_imp_arrival_at_terminal_one_130_full`, `imp_neon_grid_protocol_116`, `three_b_six`） |
| `js/sound.js` | L454, L470, L488, L910–911 | `kosei_audio_v1`, `kosei_bgm_vol_v1`, `window._koseiVisibilityHooked` |
| `js/bgm/*` | 各 `bgm_*.js` 末尾 | `window.GAME_BGM_TRACKS[id]` へのトラック定義登録（エンジン本体 `game-bgm-engine.js` は固有名詞ゼロで完全にクリーン） |
| `styles.css` | 全体 | 駅名・路線名・キャラ名・画像URLは**ゼロ**。ただし種別CSS変数 `--tt-*`（L66–70, L145–149, L2147–2152）、`[data-diff="cursed"]`（L251）、ポケット時刻表タブ列数 `repeat(6, 1fr)`（L2277, L2590）が現行構成に依存 |
| `js/app.js` | L230 | 初期環境時刻 `syncEnvironmentTimeState(12 * 60)`（固有名詞はゼロ） |

---

## 1-2. 路線固有の数値・前提がロジックの中に埋め込まれている箇所

宣言的データテーブル（`STATIONS_LIST`, `LINES`, `SERVICES`, `TIMETABLE_*`, `FREIGHT_SLOTS`, `BOARD_CONFIG` 等）とは別に、**関数ロジック内部へ直接埋め込まれている数値・前提**を以下に抽出する。

| ファイル | 該当箇所（関数・行） | 埋め込まれている数値・前提 |
|---|---|---|
| `js/data.js` | `getEnvironmentTimeState` (L545–558) | 運行時間帯 `12:00` 開始・幅 `12.5h`、空色切替時刻（`15:30`, `17:00`, `18:00`, `19:00`, `22:30`） |
| `js/data.js` | `sampleFreightExternalDelayMin` (L1634–1688) | 難易度別の確率・分布・終電上限 `24:50`・`21:30` 以降の係数 `0.65` |
| `js/data.js` | `buildDetourExpressSlotsForSet` (L1760–1787) | `hour = 13 + idx`、列車番号 `91+i*2` / `92+i*2`、接尾辞 `'E'` |
| `js/data.js` | `buildMasterTimetable` (L1805–1927) | `10..25` 時ループ、馬洲→洛条(`6.5`)・舞原→洛条(`30.1`)・直通回送(`18.0`)の事前計測、`evening_extend_down_local_to_maibara` 特例、夕方上り舞原延長時の `medo: 4.5`/`mashu: 0.5` 注入、`RAPID_MASHU_DEST_RULES` の `<= 2.0` 分照合 |
| `js/data.js` | `buildPhaseTimetable` (L2022–2029) | `peaceful`/`normal` = 休日運休(`isSundaySchedule`)、先読み `-120` 分、残存判定 `+2.5` 分 |
| `js/data.js` | `getPocketTimetableRows` (L2164–2256) | 表示時間枠 `12:00〜24:59`（12〜23時固定行生成）、無印行先の路線別判定 |
| `js/sim.js` | `addCumDelay` (L83, L93) | 20:00（`20 * 60`）での昼夜遅延分割 |
| `js/sim.js` | `createState` (L319, L353) | 魔の一日・ガッツリの豪雨特例確率 `0.18`、迂回特急3セット固定配列 `[false, false, false]` |
| `js/sim.js` | `initFleetPoolsForPhase` / `prePopulatePhase` (L2051–2099, L2527–2588) | 終着停車→入庫の `+2.0` / `+3.4` 分、`depot_pool` 繰越上限 `2` 編成 |
| `js/sim.js` | `DEPOT_EXIT_LEAD_MIN` / `DEPOT_EXIT_DUR_MIN` (L2124–2125), `evaluateMashuDepotExit` (L2168–2201) | 車庫出区リード `2.0` 分・所要 `1.5` 分、入庫優先 `dwellLeft <= 0.4`、東側シーサス占有 `up >= 0.72` / `down < 0.25`、ホーム接近 `0.45` |
| `js/sim.js` | `spawnScheduledTrains` (L2659–2868) | 貨物放出バースト上限2本＋間隔 `[4, 6, 10]` 分、ウヤ上書き `+10` 分、車両枯渇ウヤ `+5/+25/+35` 分、`isCursedEx` 指数分布 `Exp(20)` |
| `js/sim.js` | `updateEvents` / `triggerDisruptionEvent` (L3058–3262) | 貨物ON時メジャー時間 `0.85`・クールダウン `1.15`、`isCursedEx` 豪雨倍率 `1.3`・確率 `0.65`・同時上限 `2` |
| `js/sim.js` | `isTrainInQuadJudgmentZone` / `getEffectiveQuadTrackGroup` / `findQuadReroutePlan` / `isTrainOnDifferentTrack` (L3566, L3624, L3717, L3825) | `bato→kurie` 上りの `legProg >= 0.25` / `< 0.5` / `< 0.87` |
| `js/sim.js` | `updateSim` 貨物・待避・間隔調整・臨時停車 (L5027, L5070, L5340, L5356, L5603–5618, L5753–5755, L5986) | 貨物深夜抑止 `23:00`、復帰後確認 `10` 分、再確認 `6.0` 分、間隔調整 `0.73 * H`（最小8分）・クールダウン `15` 分、臨時停車 `2.33 * H`（最小25分）、待避タイムアウト `12.0`/`18.0` 分 |
| `js/renderer.js` | `BOARD_GEOM` (L86–88, L125–269) | 馬洲車庫 `54/50/526`、栗江引き上げ線東向き固定、連絡線ワープ5点曲線と `0.35/0.65` 分割、`xBypass ± 32` |
| `js/renderer.js` | `drawStaticBoard` / `computeTrackYOnRow` (L626, L672–692, L729, L825–832) | 盤面区切り縦線 `[228, 420, 612]`、単線分岐定数 `23/14/13/16/9/10` 直書き、複々線先頭駅 `rowIndex > 0` のホーム省略、段折り返し曲線 |
| `js/renderer.js` | `clampSvgViewBox` / `zoomToStation` (L376–380, L421–423, L455) | 最小表示幅 `180×176`、`bottomPad = 280`、注目駅Yオフセット `0.30` |
| `js/ui.js` | `renderHudSnapshot` / `getScheduledFinalArrivalMin` / `buildDepartmentReports` (L385, L411, L1610, L1672–1758) | 夜間切替 `19:00`、初期時計 `12:00`、終電フォールバック `24:56`、20:00以降遅延集計、部門コメントの遅延・運休閾値（`300〜5000` 分） |
| `js/ui.js` | `renderPassengerRouteMap` (L2162–2183) | `viewBox="0 0 920 298"`、`startX=152`, `stepX=37.5`（本線20駅前提）、`branchStartX=466`, `yBranch=90`（支線10駅前提） |
| `js/sound.js` | `resolveBgmTrackKey` (L507) | ゲーム中BGM昼→夜の切替時刻 `20 * 60`（20:00） |
| `js/app.js` | `startGame` / `advancePhase` / `gameLoop` (L107, L151, L178, L230) | 開始演出 `2500ms`・切替 `1500ms`・サブステップ `0.08` 分・初期時刻 `12:00` |

---

## 1-3. どの路線でも共通に使える基幹部分（エンジン候補）

| 機能領域 | ファイル・該当箇所 | 概要 |
|---|---|---|
| ネットワークグラフ・経路探索・単線閉塞自動生成 | `js/network.js` L802–1091 (`NETWORK`) | `LINES`/`JUNCTIONS` から隣接グラフ、BFS最短経路探索 (`findRouteLegs`)、交換可能駅 (`canPass`) ベースの単線閉塞ブロック自動構築、イベント候補抽出（タグ・路線・連続区間） |
| 純走行時分ベースダイヤ生成・補間・フォーマット | `js/data.js` L151–247, L1330–1363, L1690–1740, L2268–2339 | `getSegmentRunTime`, `doesTrainStopAt`, `getScheduledDwell`, `buildTrainSchedule`, `makeSlotFromService`, `lerp`, `formatTime`, `samplePolyline` 系 |
| 事象制御・優先度・確率スケーリング | `js/data.js` L1107–1140, L1256–1325 | `EVENT_SYSTEMS`, `isEventAllowed*`, `getEffectiveEventRate`, `getEventModeDurationScale` |
| 称号評価・保存データ読み書き枠組み | `js/data.js` L2347–2382, L2475–2514, L2593–2771 | 優先度・カテゴリ分散の称号選出 (`evaluateRunTrophies`)、称号・業務日報の `localStorage` 永続化・サニタイズ（※キー名と路線リストは設定化） |
| 列車移動・連続座標・最小運転時隔クランプ・遅延伝播 | `js/sim.js` L429–511, L4351–4364, L4595–4605, L4884–5116, L5891–5978 | 経路レグ進行、O(N)ステップ事前キャッシュ、`MIN_HEADWAY` 厳守クランプ、通過駅オーバーシュート時間繰越、駅着発・停車時間・遅延集計 (`flushTrainDelay`) |
| 閉塞・単線制御・線路分離・動的番線割当・手前駅抑止 | `js/sim.js` L3277–3342, L3787–4177, L4411–4433, L4850–4882 | 支障影響判定、単線閉塞ロック (`isBlockedBySingleTrack`)、線路分離 (`isTrainOnDifferentTrack`)、動的番線選択、前詰まり抑止 (`shouldHoldAtStationForAheadDisruption`) |
| 駅待ち不満度（チャネル別待ち時間）エンジン | `js/sim.js` L1393–1717 | 方面・系統チャネル別ヘッドウェイ算出、待ち時間蓄積・不満度カーブ・終電終了判定 |
| 車両運用プール・スジ確保・ウヤ整理・リプレイ記録 | `js/sim.js` L1722–2122, L2257–2610, L202–312 | 列車生成、折返しスジ検索・重複排除、車両プール・ウヤ判定、リプレイフレーム／イベント記録 |
| 盤面描画・SVGカメラズーム・DOM差分キャッシュ・プール | `js/renderer.js` L8–81, L274–598, L901–1223, L1443–1769 | ダーク／ライトテーマ、ズーム／パン、ノードプーリング描画、ライブ／リプレイ共通ビューモデル (`buildLiveBoardView` → `renderBoardView`) |
| モーダル制御・HUD・無線ログ・時刻表枠組み・リプレイ再生・図鑑UI | `js/ui.js` L26–240, L339–512, L637–739, L1099–1114, L1471–1601, L2014–2150, L2270–2468, L2504–3632 | HUD差分更新、空窓SVG描画、判断モーダル枠＆BGMダッキング、ポケット時刻表UI骨格、業務日報・称号図鑑、リプレイ再生／スクラブ／ズーム／`.gz` 入出力 |
| Web Audio 効果音＆BGMシンセエンジン | `js/sound.js`（トラックID表・20時分岐除く）、`js/bgm/game-bgm-engine.js` | 5分類プロシージャルSE（優先度・倍速間引き・クールダウン）、フェード遷移付きBGMプレイヤー・シンセエンジン |
| メインループ・速度レバー・フェーズ進行 | `js/app.js` 全体（L230の `12*60` 除く） | 6ノッチ速度レバー、`0.08` 分サブステップ `requestAnimationFrame` ループ、フェーズ切替制御 |

---

## 1-4. デッドロックが起きそうな箇所の現状処理一覧

場当たり的なガードが各所に分散しているため、6領域ごとに「現状の仕組み」「現在の優先／回避／タイムアウト」「残存リスク」を整理する。

### (1) 単線（単線閉塞・交換駅・折返し・端末ベイ）
- **現状処理**:
  - `NETWORK`（`network.js` L845–881）が `canPass: true` の駅を境界として単線閉塞ブロックを自動生成し、連絡線（`JUNCTIONS`）の共有閉塞も結合（L908–917）。
  - `isBlockedBySingleTrack`（`sim.js` L4850–4882）が、①対向列車がブロック内、②同方向列車がブロック内（1閉塞1列車厳守）、③対向駅に同優先以上の対向待ち列車あり（タイブレークは `o.depMin < t.depMin || (o.depMin === t.depMin && o.id < t.id)`）、④行先駅に同方向先着列車あり（`isSingleTrackDestOccupied`, L4169–4177）のいずれかで進入を停止。
  - 始発抑止は `canStationAcceptDeparture`（L2264–2276）で同方向 `prox < 0.15` を確認。
  - 単線内区間運転折返しは `isKonanSectionOpBusy`（L982）＋ `applyKonanSectionOpTurnback`（L1253）で同時1本に制限し、その場で方向反転。
- **残存リスク・隙間**:
  - `isSingleTrackDestOccupied`（L4171）は `isTerminalBay` 駅に対し無条件で `false` を返すため、終端ベイの収容上限チェックがない。
  - `canStationAcceptDeparture`（L2269）は対向列車（`o.dir !== tpl.dir`）を無視するため、棒線始発・単線駅での対向重複チェックが抜け得る。
  - `shouldHoldAtStationForAheadDisruption`（L4074, L4093）は単線区間をスキップするため、複数ブロックにまたがる連鎖詰まり（A→B進入後にB→Cが詰まっている状態）の事前予防がない。

### (2) 上下共用中線（女土・河師・彦江）
- **現状処理**:
  - 占有判定は方向無視の `isCenterSidingBusy`（L549–565：`legProg >= 0.45` / `<= 0.16`）、待避線共用排他は `isSidingTrackOccupiedByTurnback`（L608–625：`legProg >= 0.35` / `<= 0.16`）および `isTurnbackTrackFull`（L627–654）。
  - 区間運転の競合制御（`evaluateSectionOpCandidate` L1045–1119）：①同一路線の引き上げ線区間運転と競合時は引き上げ線側を優先（L1053）、②同時予約は1本まで（`findCenterSidingReservation` L926）、③既に中線に待避中の旅客がいれば即時折返しを最優先（`findPassingPassengerInCenterSiding` L934 / `executeImmediateCenterSidingTurnback` L1139）、④中線が塞がっていれば手前駅で1回限り `8.0` 分抑止（`sectionOpHoldUntil` L1078–1089, L5440–5482）、⑤中線占有車が停止系（`stationHoldForBlock || blocked`、例：抑止貨物）なら予約自体を見送り（`sidingStuck` L1090–1106）。
  - 通常折返しは次発対向スジまで `25` 分以上あると中線長期占有を防ぐため提案を抑止（`evaluateTurnbackCandidate` L807–810）。
  - 進入前ガード：中線が占有済みなら後続の待避予定列車を本線へ逃がす（`updateSim` L5656–5679）、または `legProg >= 0.35` で待避予定を取消（L5699–5703）。
- **残存リスク・隙間**:
  - 3つの占有判定ヘルパー（`isCenterSidingBusy` / `isTurnbackTrackFull` / `isSidingTrackOccupiedByTurnback`）で `freight_siding` の扱い・`stationTracks` の参照有無・接近閾値（`0.45` vs `0.35`）が微妙に食い違っている。
  - 手前駅で `sectionOpHoldUntil` / `pendingSectionOpReserve` 抑止中の列車（`state === 'held'`）が `shouldHoldAtStationForAheadDisruption` の `isStalledObstacle`（L4116–4117）に含まれておらず、後続列車の手前駅抑止が効かない。
  - `center_siding` 直接発車時は `isTurnbackExitTrackOccupied` をスキップ（L4671）して `'siding'` 上で即 `dwelling` に遷移する。

### (3) 容量1の引き上げ線（栗江）
- **現状処理**:
  - 進入前：`isTurnbackTrackFull`（L627–654）で `pocket` 在線と `pendingTurnback` 予約を合算し、満線なら着発ホーム上で `引き上げ線 空き待ち`（L5497, L5529）。
  - 所定特急優先：`isPocketReservedByScheduledExpress`（L880–924）が所定特急到着 `8.0` 分前から区間運転の引き上げ線使用を抑止。
  - 折返しスジ確保：`findTerminusPocketSlot`（L754–774）が3段階フォールバック（所定対向→遅延／待機中対向→汎用対向→合成スジ `+10` 分）で「出られない列車」を防ぎ、`reserveTurnbackOriginSlot`（L1973）で `pendingDepartures` から重複を排除。
  - 出区前：`stepTrainPocket`（L4671）が `isTurnbackExitTrackOccupied`（L586–606）で出区側ホーム（`u_loc`）の空きを確認し、占有中は `ホーム空き待ち`。
- **残存リスク・隙間**:
  - 入区待ち（ホーム占有）・出区待ち（`ホーム空き待ち`）の双方に**タイムアウトや非常逃がしがない**。出区側ホームが支障や循環待ちで詰まると引き上げ線が空かず、着発ホームも連動して詰まる構造。
  - `handleTrainStationArrival`（L5057）で満線判定前に `reserveTurnbackOriginSlot` を呼び、実際に入区する L5504 / L5536 でも再度呼ぶ二重呼び出しがある。

### (4) 接続線（栗江→足山 `kurie_tsuka_link` の `waitBay`）
- **現状処理**:
  - `getJunctionWaitBay`（L4390）＋ `isJunctionWaitBayFull`（L4396）で容量1を管理。
  - `updateSim`（L5289–5326）：本線側ホームを空けるため、次レグ（共有単線区間）が支障中かつ `waitBay` に空きがあれば `state = 'junctionWait'`, `legProg = wb.waitProg`（`0.36`）で接続線上に待機。支障解消かつ単線閉塞クリアで発車。
- **残存リスク・隙間**:
  - `junctionWait` 中の列車は `updateSim` のヘッドウェイ監視（L5899）および `isTrainInsideSingleBlock`（L4424）から**除外**されている。現行は `dir: 'down'`, `capacity: 1`, `waitProg < warpSplitFrac` のため成立しているが、将来 `capacity > 1` や双方向接続線を置くと同一座標重複・同時発車が起きる。

### (5) 車庫（馬洲）
- **現状処理**:
  - 車両プール：`initFleetPoolsForPhase`（L2020–2122）で事前シミュレーションし、構造的に不足する便は `scheduledInjections` で自動供給。`depot_pool` は繰越上限2編成＋`reserveStock`（L2077–2085）。待機便がある時は折返し整備時間を `2.0` → `1.2` 分へ短縮（L2007–2012）。
  - 入出庫線排他・優先順位：`evaluateMashuDepotExit`（L2159–2217）が、入庫中 (`toDepot`)・入出区中 (`pocket`)・終着ホーム残り `<= 0.4` 分を検知して**入庫を出区より優先**。さらに東側シーサス喉元（上り接近 `>= 0.72`／下り進出 `< 0.25`）をガードし、希望番線が塞がっていれば本線⇔待避線の代替番線へ出区（両方塞がり時のみ待機）。
  - 待ち解消（ウヤ・循環待ち解除）：`spawnScheduledTrains`（L2695–2700, L2856–2868）で①次スジ到来（`>= dep + 10` 分）による上書きウヤ、②`+5.0` 分以降の車両枯渇ウヤ、③`+25.0` 分で他駅の `pendingDepartures` 参照を打ち切る**循環待ちブレーカー**（`allowPendingRef` L2857）、④最終フェーズ `+35.0` 分強制ウヤ。
- **残存リスク・隙間**:
  - `stepTrainPocket`（L4671）で `if (!isDepot && ...)` として**車庫出区時のホーム空き確認をスキップ**している（`evaluateMashuDepotExit` で出区開始時に見た後、`DEPOT_EXIT_DUR_MIN = 1.5` 分の間に他列車がホームへ進入しても止められない）。
  - 車庫出区処理一式が `'mashu'` にハードコードされており、他駅に `turnback.type === 'depot'` を置いても出区経路・排他が動作しない。

### (6) 貨物抑止（本線支障時の退避・場外抑止・復帰解放）
- **現状処理**:
  - 場外抑止：`spawnScheduledTrains`（L2616–2665, L2741–2771）が本線抑止中の新規貨物を場外保持。復帰後は同方向2本連続放出ごとに `[4, 6, 10]` 分のバースト間引き。貨物は自動ウヤ・車両プール対象外。
  - 在線抑止：`syncMainlineHaltState`（L3344–3385）・`handleTrainStationArrival`（L5068–5104）・`updateSim`（L5328–5417）が支障手前の空き待避線へ誘導（23:00以降や手前待避なし時は最寄駅本線抑止）。
  - 相互待ち防止：`isPassengerInPrevBlockForHeldFreight`（L3472–3502）で同待避線へ向かう前閉塞旅客・ホーム停止中旅客を除外し、通常走行中または発車 `<= 1.2` 分以内の旅客のみ検知。待避線占有中の進入前逃がし（L5656–5679）で貨物と所定待避各停のデッドロックを回避。
  - 復帰解放：本線抑止貨物は支障解消時に即時解放（L5332）。待避線抑止貨物は支障解消 `10` 分後に自動／手動解放を選択させ（L5986）、手動時は `6.0` 分ごとに再確認（L5340）。解放時は `freightHaltReleasedStId` と `askedPassing[stId] = true` を設定して即再待避を防止。
  - 優先待避：M/L 貨物は上位種別（旅客・S貨物）に対しモーダルなしで自動待避（L4223, L5725）。待避タイムアウトは通常 `12.0` 分、遅延所定 M/L 貨物は `18.0` 分（L5753–5755）。
- **残存リスク・隙間**:
  - 手前待避線がすべて埋まると最寄駅本線上に抑止し（L5090, L5382, L5410）、後続旅客が詰まり得る（支障解除時の即時解放で抜ける前提）。
  - 抑止対象の判定が `d.lineId === 'main'` 固定（L3390, L3413）。

### (7) その他のアドホックな待ち解消・タイムアウト一覧
| 箇所 | 内容 |
|---|---|
| `updateSim` L5755–5765, L5804–5808 | 待避待ち強制解除：`12.0` 分（遅延所定 M/L 貨物 `18.0` 分）、または追抜対象が `incident` になった時点で即時解除 |
| `updateSim` L5815–5830 | 「待避なし先発」(`holdHigherForLower`) 抑止上限：下位列車 `legProg >= 0.35` または `4.0` 分経過で解除 |
| `updateSim` L5833–5860 | 始発 `connWait` 譲り：上位列車 `legIdx === 0 && legProg < 0.20` の間待機（※明示タイムアウトなし） |
| `stepTrainManualConnection` L4800–4822 | 接続待ち強制解除：同一番線ロック検知 (`blockedSameTrack`, `<= 0.35`) で即解除、または自動 `8.0` 分／手動 `25.0` 分上限 |
| `shouldHoldAtStationForAheadDisruption` L4121–4124 | 自分を待っている列車（`passingTargetId` / `manualConnTargetId` / `holdHigherForLower`）および待避中列車を手前抑止の障害物から除外して相互待ちを回避 |
| `updateSim` L5906 | 同一座標ヘッドウェイのタイブレーク：`distMin === 0 && t.id > o.id` で小さい ID を先行 |

---

## 1-5. 意図しない進路の現状処理一覧

### A. 入れる進路がない場所への進入・異常経路
1. **`canTrackEnterTurnback` の論理OR誤判定（`sim.js` L740–752）**: `(trackGroup && tr.group === trackGroup) || (trackRole && tr.role === trackRole)` で一致を取るため、動的番線割当等で種別標準と異なる線路に在線していると別線路のエントリに誤一致し得る。
2. **`getTurnbackExitTrackRole` の暗黙フォールバック（`sim.js` L728–738）**: 全線路 `canExitTurnback: false` でも `preferredRole` を返してしまう。
3. **`getStationAssignedTrack` の架空待避フォールバック（`sim.js` L1369–1373）**: `sidingPlan[stId]` が立っているが `getUsableSidingTrackEntry` が `null`（その方向に待避線なし）でも非貨物列車に `'siding'` を返す。
4. **`stepTrainPocket` の車庫・中線出区空き確認スキップ（`sim.js` L4671）**: 車庫出区と中線直接発車では `isTurnbackExitTrackOccupied` を確認せずにホーム番線へ進入する。
5. **`applyTurnbackDepartureSchedule` の経路空チェック欠如（`sim.js` L4470–4526）**: 経路構築結果 `legs.length === 0` を検査せず、次ステップの `updateSim` L5871 で静かに消滅する設計になっている。
6. **`evaluateMashuDepotExit` の用途無視代替出区（`sim.js` L2212–2216）**: `usage` や `canExitTurnback` を見ずに `main` ⇔ `siding` を代替選択する。

### B. 渡り線を通らない移動（横ワープ・瞬間移動）
1. **停車中貨物の待避線ワープ（`sim.js` L5357–5372, L5726–5734）**: 既に本線ホーム停車中（`atSt`）の列車に対し `sidingPlan[curStId] = true; stationTracks[curStId] = ...` を書き換え、分岐器を通らず待避線へ横ワープする。
2. **到着瞬間の貨物待避ワープ（`sim.js` L5075–5080）**: 本線側で接近・到着した瞬間に `sidingPlan[arrStId] = true` を付与するケースがある。
3. **停車中の接続譲り・待避中止ワープ（`sim.js` L4037, L4828, L5764）**: 駅停車中に `sidingPlan[stId]` を `true`/`false` へ反転させ、本線⇔待避線間を瞬間移動する。
4. **進入済み区間での待避取消ワープ（`sim.js` L5656–5679, L5699–5703）**: 占有待避線を避けて `'main'` へ戻す際、`t.legProg` の上限ガードがないため、分岐器通過後（例：`legProg = 0.95`）でも本線へ横飛びし得る。
5. **中線即時折返し・草南折返し（`sim.js` L1139–1215, L1253–1335）**: 渡り線／入換ステップを経ずその場で方向・線路状態を切替える。
6. **接続線待機位置への瞬間移動（`sim.js` L5311）**: `legProg` を `0` → `wb.waitProg` (`0.36`) へ一気に代入する。

### C. 描画（`renderer.js`）と物理判定（`sim.js`）の食い違い
1. **【高】複々線トラック群の優先順位逆転（`renderer.js` L1271–1310 vs `sim.js` L3572–3601）**:
   - `sim.js` の優先順位: `quadTrackGroupOverride` → `approachCoId` → `exitCoId` → `isThroughService` → `quadReroute`
   - `renderer.js` の優先順位: **`isThroughService`（即時 `return` で `quadReroute`/`quadTrackGroupOverride` も無視）** → `approachCoId` → `exitCoId` → `quadTrackGroupOverride`（最低） → `quadReroute`
   - 直通列車に経路変更や `quadTrackGroupOverride` が適用された場合、物理は内側線・描画は外側線となる。
2. **【高】`approachCoId` の `local` 除外ガード欠落（`renderer.js` L1021–1033, L1282–1292 / `sim.js` L3574–3581）**:
   - `exitCoId` には `trackGroup !== 'local'` ガードがあるが、`approachCoId` にはない。現行ダイヤでは栗江止まり各停が存在しないため顕在化していないが、栗江止まり各停が発生すると外側線走行＋渡り線点灯になる。
3. **【中】女土（`medo`）中線からの下り発車の物理未分離（`renderer.js` L1344–1345 vs `sim.js` L3873–3874）**:
   - `medo` の `tracks.down` は長さ1（`d_main` のみ）。描画側は `centerSiding && sidingPlan['medo']` で中線上に描くが、`sim.js` の `isTrainOnDifferentTrack` は `dirTracks.length < 2` で早期スキップするため、物理的には下り本線占有扱いとなり下り特急・快速を塞ぐ。
4. **【中】連絡線 `warpSplitFrac` 未使用＋ベジェ曲線vs折れ線ズレ（`network.js` L789 vs `renderer.js` L203–204, L865, L1153, L1405）**:
   - 線路描画は2次ベジェ曲線（`Q`）だが、列車位置と待機丸印は折れ線補間（`samplePolyline`）のため、列車が描画線路から外れて走行する。また `j.warpSplitFrac` を読まず `32 / |xBypass - xTo|` で再計算している。
5. **【中】`isStationDisrupted` の静的 `trackGroup` 参照（`sim.js` L3277–3292 vs L3294–3301）**:
   - `doesDisruptionAffectTrain` は `getEffectiveQuadTrackGroup`（経路変更・直通・渡り線反映）を使うが、`isStationDisrupted` は種別の静的 `trackGroup` のみを見るため、呼出元（L4190, L4217, L5718）で判定がズレる。
6. **【中】`isTrainOnDifferentTrack` の非対称性と境界ズレ（`sim.js` L3787–3924）**:
   - 4線終端（`isTerminus4Track`, L3880）が静的 `trackGroup` 比較。
   - 待避線・複々線貨物待避の分離が「先行車 `o` が待避線」の片側のみチェック（L3857, L3912）で、「後続車 `t` が待避線進入・先行車 `o` が本線停車」を分離できない。
   - 複々線と複線の境界（L3838）で距離チェックなしに `return true`。
   - `turnoutClearFrac` のフォールバックが `0.14`（L3852, L3876）と `0.24`（L5720）で不一致、動的番線分離 `oProx <= 0.15`（L3898）とも不一致。
7. **【中】`sidingPlan` と `stationTracks` の同期漏れ（`sim.js` L1851, L2554, L3495, L4037, L4828, L5701, L5764 / `renderer.js` L1356）**:
   - 片方しか更新・参照しない箇所が混在し、描画と物理で参照先が異なる。
8. **【中】`canStationAcceptDeparture` の動的番線・経路変更無視（`sim.js` L2267–2275）**:
   - 始発空き判定が静的 `trackGroup` 比較のみで、`stationTracks` や `quadTrackGroupOverride` を見ていない。
9. **【低】未描画・装飾のみの渡り線メタデータ（`network.js` L177, L261, L461 / `renderer.js` L757–766）**:
   - `minamikurie` の `eastCrossover: 'quad_down_loc_to_main'` は複々線側で未処理。`seyama` / `hikoe` の `eastCrossover` は描画のみで物理未使用。
10. **【低】中線折返し0長ポリラインの向き反転（`renderer.js` L181, L185, L1381）**:
    - 待機中と進入中で `dx === 0` のため列車矢印の左右が反転する。

---

# 第2部：エンジン／シナリオ分離案

## 2-1. 責任分界の全体像

### エンジン側に残すもの（路線非依存の共通基盤）
1. **ネットワーク・経路エンジン**（`js/engine/network.js` 相当）
   - 駅・路線・連絡線・渡り線データからグラフ構築、BFS経路探索、単線閉塞ブロック自動生成、イベント候補抽出を行う純粋エンジン（実データ `STATIONS_LIST` 等は外出し）。
2. **ダイヤ構築・運行ルールエンジン**（`js/engine/schedule.js` 相当）
   - `buildTrainSchedule`, `makeSlotFromService`, `buildMasterTimetable`（特例ロジックはシナリオ定義の宣言的フック／モディファイアへ分離）, `buildPhaseTimetable`, `getPocketTimetableRows`, `getSegmentRunTime`, `doesTrainStopAt`, `getScheduledDwell`, ポリライン補間、時刻フォーマット、称号評価器、業務日報／称号保存フレームワーク。
3. **シミュレーションエンジン**（`js/engine/sim.js` 相当）
   - 列車移動・`MIN_HEADWAY` 厳守クランプ・遅延伝播・単線閉塞・線路分離・動的番線・手前駅抑止・待避・接続待ち・区間運転・折返し・複数車庫対応の入出庫制御・貨物抑止・駅待ち不満度・支障ライフサイクル・リプレイ記録。
   - **駅ID・路線ID・渡り線IDの直接比較を全廃**し、駅属性・路線属性・系統属性による判定へ統一。
4. **盤面レンダラー＆テーマエンジン**（`js/engine/renderer.js` 相当）
   - `BOARD_CONFIG`＋各駅の `layout` / `turnback.geometry` / `junction.geometry` に基づくSVG盤面生成、カメラズーム、DOM差分キャッシュ・ノードプーリング、ライブ／リプレイ共通描画。
5. **UI・リプレイ・アプリ進行エンジン**（`js/engine/ui.js`, `js/engine/app.js` 相当）
   - HUD、判断モーダル骨格＆自動判断AI（属性駆動）、ポケット時刻表骨格、汎用路線図レンダラー、リザルト画面、業務日報・称号図鑑、ヘルプモーダル枠、リプレイ再生／`.gz` 入出力、メインループ＆速度レバー。
6. **オーディオエンジン**（`js/engine/sound.js`, `js/bgm/game-bgm-engine.js`）
   - Web Audio API 効果音シンセ（5分類）、BGMプレイヤー＆フェード制御、音量設定UI（どの曲をいつ鳴らすかはシナリオ設定から取得）。

### シナリオデータ側へ移すもの（差し替え対象）
`scenarios/kosei/` 配下に集約する内容：
1. **メタ情報・ブランディング・保存互換設定** (`meta.js`)
   - `scenarioId: 'kosei'`, タイトル（`江西指令`）, サブ説明, 公開URL／OGP／ハッシュタグ, 路線カラー・テーマ上書き, 運行時間帯（開始 `12:00`・終電目安 `24:56`・空色切替時刻・夜間集計境界 `20:00`）, 保存キー接頭辞（現行互換 `kosei_*`）およびリプレイ形式互換 (`kosei_replay`)。
2. **路線網・駅・配線・盤面レイアウト** (`network.js`)
   - `STATION_TIERS`, `STATIONS_LIST`（各駅の属性・配線・車庫/引き上げ線/中線の幾何パラメータ・区間運転設定）, `LINES`, `JUNCTIONS`（ワープ曲線・合流比・待機位置）, `QUAD_CROSSOVERS`, `BOARD_CONFIG`（盤面サイズ・段・ゾーンラベル・区切り線）, 旅客案内路線図レイアウト定義。
3. **列車種別・運転系統・ダイヤ・時刻表** (`timetable.js`)
   - `TRAIN_TYPES`, `FREIGHT_GRADES`, `MIN_HEADWAY`, `SERVICES`, `CONNECTION_RULES`, `TIMETABLE_HOURLY_RULES`, `TIMETABLE_MODIFIERS`（現行の夕方舞原延長等の特例フックも含む）, `RAPID_MASHU_DEST_RULES` 相当の行先上書きルール, `TIMETABLE_EXPLICIT_SLOTS`, `FREIGHT_SLOTS`, `DETOUR_EXPRESS_CONFIG`, `POCKET_TIMETABLE_STATIONS`。
4. **モード・難易度・事象・時間帯ログ** (`events.js`)
   - `GAME_MODES`, `TIME_BANDS`, `PHASES`, `CONTINUOUS_PHASE`, `DIFFICULTIES`, `isCursedEx` 相当の難易度特例パラメータ, `DISRUPTION_GROUPS`, `ACCIDENT_EVENTS`（対象路線・対象区間・対象駅条件・文言）, `TIMED_PHASE_LOGS`, `SKY_WINDOW_SCENES`。
5. **称号・お客様の声・現場報告・指令ガイド・固有名詞文言** (`texts.js`)
   - `TROPHIES`（条件・閾値・説明文）, `PASSENGER_VOICE_CATALOG`, 部門別コメント定義（駅・乗務員・車両運用・保線）, 指令ガイドの路線固有セクション、区間運転／路線図／SNS共有の路線固有文言。
6. **キャラクター＆アセット** (`assets.js` + `assets/` または `scenarios/kosei/assets/`)
   - スタート画面・ゲームについて画面のキャラ画像・名前・紹介文、`DECISION_PORTRAITS`（表情差分パス・alt）。
7. **BGMトラック＆選曲ルール** (`bgm.js` + トラックファイル)
   - BGMトラックデータ（`bgm_96bpm.js` 等）と、状態・難易度・時刻に応じた選曲テーブル（`title`, `result`, `replay`, `gameDay`, `gameNight`, `gameCursed`, 切替時刻 `20:00`）。

---

## 2-2. デッドロックと進路の原則（エンジン側仕様の整理）

> **重要方針（段階適用の原則）**:
> 今回の分離プロジェクトでは**「見かけ・挙動・ゲームバランスを一切変えない」**ことが最優先条件である。
> したがって、本節で整理した原則は**エンジン仕様の設計図**として合意したうえで、
> - **分離フェーズ内**: 既存の挙動と一致する範囲で「駅名ハードコード → 属性駆動」「重複した判定関数の共通化」を行う（挙動が変わる修正は入れない）。
> - **分離完了後の別タスク（任意）**: 1-4／1-5 で検出した既存ギャップ（描画と物理の優先順位逆転、車庫出区空き確認、停車中横ワープ等）を本原則に沿って段階修正する。

### 原則1：優先順位（誰が優先か）
| 競合箇所 | 優先原則 |
|---|---|
| **単線閉塞** | ①閉塞内先着列車 → ②対向待機同士は所定発車時刻が早い列車（同刻は小さい `train.id`）→ ③行先駅の同方向ホームに空きがある列車のみ進入許可 |
| **同一線路の追抜・待避** | 種別 `priority` が高い列車を優先（`express > rapid > freight(S) > local > freight(M/L) > deadhead`）。同優先度では先着（前方位置）優先 |
| **上下共用中線（待避 vs 折返し）** | ①既に中線へ進入済みの列車（特に待避中で即時折返し対象となる旅客） → ②区間運転の予約済み折返し（引き上げ線型がある路線では引き上げ線型を優先） → ③通常待避。同時に中線を予約・占有できるのは `capacity`（通常1）まで |
| **引き上げ線（容量1）** | ①所定ダイヤ上の定期折返し特急（到着 `reserveLeadMin` 前から予約確保） → ②既に引き上げ線へ入区中・待機中の編成 → ③臨時折返し／区間運転 |
| **車庫（入庫 vs 出区）** | **入庫優先**（ホームを空けて本線の前詰まりを防ぐため、入庫進行中および入庫直前の終着列車を出区より優先）。喉元（シーサス等）通過中も出区を待つ |
| **貨物 vs 旅客** | 本線抑止中は貨物を通行・新規進入させず退避／場外待機。M/L 貨物は上位種別へ自動待避。復帰時は本線滞留貨物を最優先解放し、待避線滞留貨物は前閉塞の接近・発車直前旅客を優先した上で解放 |
| **接続待ち vs 待避** | 同一ホーム上の接続待ちと待避が競合する場合、接続先が上位なら下位を待避線へ誘導。ただし「待避なし先発」宣言済み列車は相手を待避させない |

### 原則2：逃がし先（空きがない・進路が塞がっている時）
1. **待避線・中線が占有済み**: 接近中（分岐器手前）の後続列車は `sidingPlan` を解除し、本線側（`main`）へ逃がす（待避計画をキャンセルして先発または後続通過）。
2. **中線が塞がっている区間運転**: 手前トリガー駅（`sectionOpTrigger`）で有限時間（`holdMin`）抑止し、解除時点で中線占有車がなお移動不能（抑止・閉塞停止）なら区間運転予約を見送る。
3. **車庫出区の希望番線が占有済み**: 駅属性上、出区可能な代替番線（`canExitTurnback !== false` かつ `usage` 適合）があればそちらへ出区。全出区可能番線が塞がっていれば車庫内で待機。
4. **接続先単線が支障中**: 連絡線に `waitBay` があり空きがあれば `waitBay` へ退避して本線番線を空ける。満杯なら手前本線駅で待機。
5. **本線支障中の貨物**: 支障手前の最寄り空き待避線（貨物適合 `usage`）へ退避。手前に空き待避線がない、または終電帯（`lateNightHoldMin` 以降）の場合は最寄り駅本線上で抑止。

### 原則3：待ちが解けない時（デッドロック解消ルール）
すべての待機状態には、**「解除条件」＋「上限時間または循環検知」**の対を持たせることをエンジン原則とする：
- **待避待ち**: 追抜対象が支障(`incident`)になった時点で即解除／所定上限時間（標準 `12` 分・遅延所定貨物 `18` 分）で強制解除。
- **待避なし先発抑止**: 下位列車が進出基準通過、または `4` 分経過で強制解除。
- **接続待ち**: 同一番線ロック検知で即解除／自動 `8` 分・手動 `25` 分で強制打ち切り。
- **車両待ち（`pendingDepartures`）**: 次同系統スジ到来で上書きウヤ／`+5` 分以降の流入見込みなしウヤ／`+25` 分で他駅待機便の相互参照を断つ循環待ちブレーカー／最終フェーズ `+35` 分強制ウヤ。
- **引き上げ線／車庫の入出区待ち（将来仕様として明確化）**: 現行はタイムアウトなし。将来改修時には「出区ホーム占有車がさらに引き上げ線入区待ちをしている相互ロック」の検知と非常解放ルールをエンジン仕様へ追加できる構造とする。

### 原則4：進路・描画の単一真実源（Single Source of Truth）
- **線路状態の単一化**: 駅在線・接近中の物理線路判定は単一の解決関数（`resolveTrainTrackState(t, atPoint)`）に集約し、`sim.js`（閉塞・線路分離・支障判定）と `renderer.js`（Y座標・進路点灯）が**同一の優先順位・同一の境界値**を参照する。
- **渡り線通過の明示化**: 複々線転線・待避線進入・折返し入出区は必ず駅／渡り線データに定義された接続（`canEnterTurnback`, `canExitTurnback`, `QUAD_CROSSOVERS`, `turnoutClearFrac`）を経由し、分岐器通過後や停車中の線路変更（横ワープ）を原則禁止する。
- **進入前検証**: 折返し・車庫出区・区間運転で新経路を組む際は `legs.length > 0` および出区先番線の適合性・空きを事前検証する。

---

## 2-3. 将来拡張（複数車庫・分割併合）を妨げない設計方針

今回は実装しないが、データ形式とエンジン内部の関数シグネチャにおいて以下の前提を**固めない**ようにする。

### A. 複数車庫への備え
- **駅IDハードコード排除**: `shouldOriginUseMashuDepot` / `evaluateMashuDepotExit` / `spawnMashuOriginFromDepot` を、駅属性 `st.layout.turnback.type === 'depot'` に基づく汎用関数（`shouldOriginUseDepot(tpl)` / `evaluateDepotExit(stId, ...)` / `spawnOriginFromDepot(stId, ...)`）へ置換する。
- **車庫ごとの設定オブジェクト**: `st.layout.turnback` に `depotId`（省略時は `st.id`）、`capacity`、`exitLeadMin`、`exitDurMin`、`enterDurMin`、`throatGuard`（出区時シーサス監視の向き・閾値）、`geometry`（描画側オフセット・向き・跨ぎ線路）を持たせ、`MASHU_DEPOT_*` 定数を撤去する。
- **車両プール・統計の拡張余地**:
  - スロット／系統に任意の `originDepotId` / `destDepotId` / `homeDepotId` を持てるスキーマ（省略時は従来通り発着駅の `depot` へ自動解決）。
  - `fleetPool` のキーは既に `${stId}|${fleetGroup}` なので複数車庫にそのまま対応可能。`fleetDrift` も将来 `fleetDriftByDepot[depotId]` へ拡張しやすいよう更新口をヘルパー関数化する。

### B. 列車の分割併合（増結・切り離し・多層建て列車）への備え
- **1列車＝単一行先／単一編成に固定しないスキーマ予約**:
  - `SERVICES` / スロット / `Train` オブジェクトに、将来的にオプション配列 `consists`（各編成の `unitId`, `cars`, `dest`, `destName`, `fleetGroup`, `end`）や `splitAt` / `coupleAt` を追加しても既存ロジックが壊れない設計にする。
  - 行先表示（`getDestName`）・時刻表行・判断モーダルチップはすべてヘルパー経由で解決し、直接 `t.destName` や `STATIONS_BY_ID[t.end].name` をあちこちで直読みしない。
- **`legTypeOverrides` の拡張性**: 現行 `{ main: 'deadhead' }`（路線IDキー）を維持しつつ、エンジン側 `getLegTypeId` が将来「区間キーまたは駅範囲指定」も解釈できるよう関数経由に統一する。
- **同一番線進入・ヘッドウェイの拡張フック**:
  - 現在は「同一番線への接近＝閉塞停止／接続デッドロック」だが、`canApproachOccupiedTrack(follower, leader, stId)` のような判定フックを経由させることで、将来「併合対象ペアのみ低速誘導・結合許可」を既存閉塞を壊さず差し込めるようにする。
- **車両プール・リプレイの拡張余地**:
  - 車両の消費／返却は `tryConsumeFleetForSlot` / `releaseTrainToFleetPool` を通し（将来1列車で複数ユニット消費／返却へ拡張可能）、リプレイ列車スナップショットにも将来 `consists` 等を載せられるよう固定タプルではなくオブジェクト形式を維持する。

---

## 2-4. シナリオデータの形式と読み込み方法

### シナリオデータの形式（比較と推奨案）
| 案 | 構成 | メリット | デメリット |
|---|---|---|---|
| **案A（推奨）：項目別ファイル分割** | `scenarios/kosei/` 配下に `meta.js`, `network.js`, `timetable.js`, `events.js`, `texts.js`, `assets.js`, `bgm.js`（＋ `bgm_*.js`）を配置 | 現行の責務分担に近く見通しが良い。別路線制作時に「時刻表だけ」「文言だけ」「BGMだけ」を独立編集・差分レビューしやすい。ファイル肥大化（数千行の単一JS）を防げる | `index.html` の `<script defer>` 行数が数行増える |
| **案B：1ファイル集約** | `scenarios/kosei.js` 1本に全定義を記載 | 読込 `<script>` が1行で済む | 江西シナリオだけで約4,000行超（BGM込みで約8,000行）になり、保守性・AI編集効率が著しく悪化 |

**推奨**: **案A（`scenarios/<id>/` 配下の項目別分割）**。
具体的には以下の構成を提案する：

```text
scenarios/
  kosei/
    meta.js        # シナリオID・タイトル・URL/OGP・保存キー・時間帯設定・機能フラグ
    network.js     # STATION_TIERS, STATIONS_LIST, LINES, JUNCTIONS, QUAD_CROSSOVERS, BOARD_CONFIG, 路線図設定
    timetable.js   # TRAIN_TYPES, FREIGHT_GRADES, MIN_HEADWAY, SERVICES, CONNECTION_RULES, TIMETABLE_*, FREIGHT_SLOTS, DETOUR_EXPRESS_CONFIG, POCKET_TIMETABLE_STATIONS
    events.js      # GAME_MODES, TIME_BANDS, PHASES, CONTINUOUS_PHASE, DIFFICULTIES, DISRUPTION_GROUPS, ACCIDENT_EVENTS, TIMED_PHASE_LOGS, SKY_WINDOW_SCENES
    texts.js       # TROPHIES, PASSENGER_VOICE_CATALOG, 部門報告定義, 指令ガイド固有部, SNS/区間運転文言
    assets.js      # キャラ画像・プロフィール, DECISION_PORTRAITS
    bgm.js         # BGM選曲テーブル（トラックID・切替時刻）
    bgm/           # bgm_96bpm.js, bgm_130bpm.js, bgm_116bpm_a.js, bgm_134bpm.js
    assets/        # chara_a~d.webp, ogp.png（※既存 assets/ を維持するか移動するかは第3部で確認）
```

### エンジンがシナリオデータを読み込む方法（`file://` 直開き・ES Modules 禁止を厳守）
1. **グローバル登録オブジェクト方式**:
   - 先頭に軽量な `js/scenario-loader.js`（または `js/network.js` 先頭）で `window.SCENARIO_REGISTRY` と `registerScenarioPart(scenarioId, section, data)` を定義する。
   - 各シナリオファイル（`scenarios/kosei/*.js`）は `<script defer>` で順に読み込まれ、`registerScenarioPart('kosei', 'network', { ... })` のように登録する（ES Modules・`fetch` を使わないため **`file://` 直開きで100%動作**）。
2. **エンジンの参照と後方互換ブリッジ**:
   - シナリオ全パート読込後に `activateScenario('kosei')` が走り、`ACTIVE_SCENARIO` を確定する。
   - 段階的移行の間は、既存のグローバル定数名（`STATIONS_LIST`, `LINES`, `SERVICES`, `TROPHIES` 等）を `ACTIVE_SCENARIO` から参照／公開する薄い互換レイヤを保つことで、各段階で既存コードを壊さずに安全に移行できる。
3. **将来的な別路線切替**:
   - 別路線版を作る際は `index.html` のシナリオ `<script defer>` 群を `scenarios/<new_id>/*.js` へ差し替えるだけで完結する（複数シナリオを同時ロードしてトップ画面から切り替える構成にも後からそのまま発展可能）。
4. **既存保存データの完全互換**:
   - `scenarios/kosei/meta.js` で既存 `localStorage` キー（`kosei_trophies_v4`, `kosei_daily_report_v1`, `kosei_audio_v1`, `kosei_theme_v1`, `kosei_mode_v1`, `kosei_diff_v1`, `kosei_freight_v1`）とリプレイ形式 `'kosei_replay'` を明示指定し、現行ユーザーの業務日報・称号図鑑・設定・出力済みリプレイ `.gz` を無変換でそのまま読み込めるようにする。

---

## 2-5. 作業段階（フェーズ分割）と各段階の挙動同一性確認方法

安全性を最大化するため、**8段階**に分けて1段階ずつ検証しながら進める案を提示する。

### 共通の自動検証ハーネス（Phase 0 で最初に整備）
実装開始前に、Node.js 上（ブラウザDOM非依存のモック付き・プロジェクト本体には影響しない一時検証スクリプト）で以下を計測できる **ベースラインスナップショット** を取得しておく：
1. **静的構造一致**: `NETWORK` の全エッジ・単線閉塞ブロック・全駅間経路 (`findRouteLegs`) のJSON完全一致。
2. **ダイヤ完全一致**: `buildMasterTimetable()`・各フェーズの `buildPhaseTimetable()`・全駅の `getPocketTimetableRows()` のJSON完全一致。
3. **決定論シミュレーション一致**: `Math.random` を固定シード PRNG に差し替え、`split` / `continuous` × 4難易度 × 貨物ON/OFF の複数パターンを自動判断AI (`computeOptimalDecision`) で終電完走まで回し、以下が**1ビット／1分単位で完全一致**することを確認：
   - 終了時刻 (`simMin`)、終電遅延 (`finalTrainDelay`)、積算遅延 (`cumDelay`, `freightCumDelay`)、ウヤ本数 (`cancelledCount`)、支障回数 (`eventCounts`)、最長待ち時間 (`longestWaitByLine`)、獲得称号ID一覧、全列車の着発時刻ログ。
4. **盤面座標・描画出力一致**: 代表フレームにおける全列車の `getTrainCoords()` 出力 `(x, y, forceRight)` と `drawStaticBoard()` のSVG出力比較。
5. **ブラウザ手動確認**: `index.html` を `file://` 直開きで起動し、スタート画面・時刻表・路線図・プレイ・判断モーダル・リザルト・業務日報・称号図鑑・既存 `localStorage` 読込・リプレイ再生・BGM/SE を確認。

### 段階計画
| 段階 | 作業内容 | 変更しないもの | 完了時の確認項目 |
|---|---|---|---|
| **Stage 0** | 検証ベースライン作成（現行 `Ver.1.14` の静的データ・ダイヤ・固定シード通しシム・描画座標スナップショット取得） | 本体コード一切変更なし | ベースライン取得・再現性確認（同シード2回実行で完全一致） |
| **Stage 1** | シナリオ登録機構の導入＋**純データテーブルの分離**（`network.js` の駅/路線/連絡線/渡り線/盤面設定、`data.js` の種別/系統/ダイヤ定義/事象/称号/お客様の声、キャラ・BGM設定を `scenarios/kosei/` へ移設） | ロジック本体・見た目・保存キー | ベースラインと全項目完全一致（`buildMasterTimetable`・シム・座標・ブラウザ目視） |
| **Stage 2** | **`js/data.js` 関数内ハードコードの属性・設定化**（`isExternalOriginSlot`, `getFleetGroup`, `buildMasterTimetable` の夕方延長等のシナリオフック化、`getPocketTimetableRows`, `sampleFreightExternalDelayMin`, `getMaxLineWaitGap`, `DailyReport` の路線リスト設定化、環境時刻・保存キー参照化） | ダイヤ時刻・確率分布・UI見た目 | ダイヤ全スジ完全一致・全シードシム完全一致・既存 `localStorage` 日報/称号読込確認 |
| **Stage 3** | **`js/sim.js` の駅ID・路線IDハードコード排除（属性駆動化）**（馬洲車庫の汎用複数車庫対応化、草南単線折返しの汎用 `inline_turnback` 化、栗江直通接続・複々線渡り線・`bato→kurie` 特例・本線貨物抑止の属性化、統計フックの汎用化） | 閉塞・待避・デッドロック回避の挙動・バランス | 全シード通しシムがベースラインと完全一致（遅延・ウヤ・称号・全列車着発） |
| **Stage 4** | **`js/renderer.js` の路線依存ハードコード排除**（`MASHU_DEPOT_*` → 駅 `turnback.geometry`、`LINES.tsuka.trainColor` → 路線属性、`up_div_kurie_w` / `phys.lineId === 'main'` → 渡り線属性、連絡線ワープ幾何・区切り線の設定化、`tr.bubble.blink` 化） | SVG座標・色・線の太さ・ズーム挙動 | `drawStaticBoard` SVG差分ゼロ・代表フレーム `getTrainCoords` 座標完全一致 |
| **Stage 5** | **`js/ui.js`・`js/sound.js`・`js/app.js`・`index.html`・`styles.css` のシナリオ駆動化**（タイトル/OGP/キャラ/ヘルプ/部門報告/路線図/SNS共有/ポケット時刻表凡例/BGM選曲/タブ列数CSS変数をシナリオデータから生成） | 全画面の見た目・レイアウト・文言・音 | DOMテキスト・スタイル目視比較、全モーダル・リプレイ `.gz` 互換・BGM切替確認 |
| **Stage 6** | **ファイル構成の最終整理＆ドキュメント同期**（`AGENTS.md`, `docs/PROJECT_MAP.md`, `index.html` `<title>`, `APP_VERSION`, `CHANGELOG.md` 先頭の同期。別路線ダミーシナリオでの起動スモークテストでエンジン非依存性を実証） | ゲームバランス・江西版挙動 | 江西版の全ベースライン完全一致＋ミニマル別路線ダミーでエラーゼロ動作を確認 |

> ※バージョン番号（`title` / `APP_VERSION` / `CHANGELOG.md` 先頭の3箇所同期）は、各段階の区切りまたは最終完了時の運用方針をユーザー承認時に確定する。

---

# 第3部：判断に迷う箇所（ご判断をお願いしたい項目）

以下は「エンジン側かシナリオ側か」「どこまで分離・変更するか」が曖昧な箇所であり、独断で決めずに方針をご相談したい項目です。

### Q1. 既存フォルダ構成の整理範囲（`js/`・`assets/` の配置）
- **A（最小移動・推奨）**: エンジンは既存 `js/*.js` のまま残し、シナリオのみ新規 `scenarios/kosei/` に配置。既存 `assets/`（`chara_*.webp`, `ogp.png`）と `js/bgm/bgm_*.js` は**パスを変えずに** `scenarios/kosei/assets.js`・`bgm.js` から参照する（OGPの絶対URL `assets/ogp.png` や既存参照が一切壊れない）。
- **B（完全同居）**: キャラ画像や BGM トラックファイルもすべて `scenarios/kosei/` 配下へ物理移動する（ただし OGP URL や `index.html` の静的 `og:image` 等も連動更新が必要）。

### Q2. 「列車種別（特急・快速・各停・貨物等）」「運行モード（手軽・ガッツリ）」「難易度（平和〜魔の一日）」の所属
- **A（エンジン既定＋シナリオ上書き・推奨）**: 基本構造（4難易度枠・2モード枠・標準種別スキーマ）はエンジンが理解する共通フォーマットとし、具体的な名称・倍率・時間帯（昼/夕/終電や朝ラッシュ等）・種別一覧・貨物有無はシナリオデータ側で定義する。
- **B（完全にエンジン固定）**: モード・難易度・基本5種別は全路線共通のゲームルールとしてエンジン側に固定し、シナリオ側は路線・駅・ダイヤ・文言のみ差し替える。

### Q3. 称号・お客様の声・現場報告（駅/乗務員/車両運用/保線）・指令ガイドの扱い
- 現行の称号59件のうち約45件、お客様の声62件のうち約47件は路線名を含まない汎用文ですが、**数値閾値**（積算遅延180分、満員15駅、26:30超え等）は現行路線の規模（31駅・12:00〜24:56）に調整されています。
- **A（丸ごとシナリオ側へ移す・推奨）**: 称号・お客様の声・部門コメント・指令ガイドの路線説明をすべてシナリオデータ（`texts.js`）に置き、エンジン側は「評価・表示の仕組み」のみを持つ（別路線で閾値や口調・方言を自由に変えられる。共通テンプレートは別路線作成時にコピーして使える）。
- **B（共通＋シナリオ追加の2層構造）**: 汎用称号・汎用コメントをエンジン側に残し、路線固有分だけシナリオ側からマージする（ただし別路線で遅延スケールが違う場合、エンジン側閾値の再上書きが必要になる）。

### Q4. 旅客案内路線図（`renderPassengerRouteMap`）の扱い
- 現行は `viewBox="0 0 920 298"` 上に「本線1本＋上向き支線1本（栗江分岐）＋快速/各停2本線」の固定座標でSVGを組み立てています。
- **A（座標・路線構成をシナリオデータ化し、描画関数は汎用化・推奨）**: 「どの路線をどのY座標・分岐点で引くか」「どの種別線を描くか」「他線直通矢印の文言」をシナリオデータに定義し、エンジンがそれをSVG描画する。
- **B（路線図SVG生成関数ごとシナリオ側プラグインにする）**: 複雑な路線網（環状線・Y字分岐・複数支線）に備え、路線図レンダラー自体をシナリオ側が差し替え可能にする（既定レンダラーはエンジンに置く）。

### Q5. 迂回特急（`DETOUR_EXPRESS_CONFIG`）や「魔の一日・豪雨特例（`isCursedEx`）」などの特殊イベント
- **A（エンジン側のオプション機能として残し、ON/OFF・設定をシナリオ側へ移す・推奨）**: エンジンは「時間帯抽選による臨時スジ投入」「難易度による特殊天候・事象上書き」という汎用フックを持ち、江西シナリオで強風迂回特急や豪雨特例を有効化する（他路線でも「イベント臨時列車」「大雪特例」等に転用可能）。
- **B（江西シナリオ専用フックとしてシナリオ側へ完全隔離する）**: エンジンには汎用ライフサイクルフック（`onTick` / `onPhaseStart` 等）だけ用意し、迂回特急のロジック自体を `scenarios/kosei/` に移す。

### Q6. リザルト・業務日報の「路線別最長待ち時間」と保存データ互換
- 現行は `main` / `tsuka` の2路線固定で保存・表示しています。
- **A（保存形式互換を保ちつつエンジン側は任意路線数に対応・推奨）**: エンジン内部では `Object.keys(LINES)`（またはシナリオ指定の `reportLines`）をループし、江西シナリオでは `['main', 'tsuka']` を指定することで、見た目も既存 `localStorage`（`kosei_daily_report_v1`）の読み書きも完全に一致させる。

### Q7. 棚卸しで見つかった「既存ギャップ（描画と物理のズレ・デッドロックの隙間）」の扱い
- 1-4／1-5 で検出した項目（例：`computeTrackYOnRow` の優先順位逆転、女土中線下り発車の物理未分離、連絡線のベジェvs折れ線ズレ、車庫出区時のホーム空き確認スキップ、停車中貨物の待避線横ワープ 等）について：
- **A（分離完了まで一切触らない・推奨）**: 「挙動を一切変えない」方針を厳守し、分離作業（Stage 1〜6）では現行挙動を100%維持する。分離完了後、別タスクとして修正するかどうか改めて判断する。
- **B（明らかなバグのみ分離中に同時修正する）**: 現行挙動がわずかに変わる可能性を許容し、分離と同時に該当箇所を直す（※この場合、ベースライン完全一致テストでは差分を個別に承認する運用が必要）。

### Q8. バージョン番号同期のタイミング
- `index.html` の `<title>`、`js/data.js`（移行後はシナリオまたはエンジン定数）の `APP_VERSION`、`CHANGELOG.md` 先頭の3箇所同期について：
- **A（全段階完了時に1回だけ `Ver.1.15` へ上げる・推奨）**: 分離作業全体で1バージョン（`Ver.1.14` → `Ver.1.15`）とする。
- **B（段階ごとに小刻みに上げる）**: Stage ごとに `1.14a` → `1.14b` … あるいは番号を上げる。

---

*ご承認および Q1〜Q8 のご回答をいただき次第、Stage 0（検証ベースライン取得）から順に着手します。*
