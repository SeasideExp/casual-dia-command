# PROJECT_MAP — 江西指令

AGENTS.md から切り出した詳細。必要な時だけ読む。

## ファイル・モジュール構成（詳細）

| ファイル | 責務 |
| :--- | :--- |
| `index.html` | ヘッダ・盤面SVG・指令コンソール・各種モーダル（スタート［モード＆難易度選択］ / 運行判断 / フェーズ切替 / ヘルプ＆称号図鑑 / ポケット時刻表 / リザルト）のマークアップ |
| `styles.css` | 全体のレイアウト・テーマカラー・コンソール・モーダル・ポケット時刻表・警告アニメーションのスタイル定義 |
| `js/network.js` | 駅等級マスター (`STATION_TIERS`: 主要駅／通常駅／無人駅)、文字列IDベースの駅・配線・折返し設備定義 (`STATIONS_LIST`, `STATIONS_BY_ID`)、路線・区間別純走行時分 (`LINES`)、連絡線 (`JUNCTIONS`)、経路探索＆単線閉塞自動生成 (`NETWORK`)、盤面段構成 (`BOARD_CONFIG`) |
| `js/data.js` | バージョン定数 (`APP_VERSION`)、列車種別マスター (`TRAIN_TYPES`: 特急・快速・各停・貨物等)、運転系統定義 (`SERVICES`)、運行モード・時間帯バンド・フェーズ・難易度・接続ルール (`GAME_MODES`, `TIME_BANDS`, `PHASES`, `CONTINUOUS_PHASE`, `DIFFICULTIES`, `CONNECTION_RULES`)、時間経過ビジュアルフック (`TIME_VISUAL_HOOKS`, `syncEnvironmentTimeState`)、データ駆動アクシデントカタログ (`ACCIDENT_EVENTS`, `DISRUPTION_GROUPS`)、純走行時分ベースダイヤ計算 (`buildTrainSchedule`)、3層宣言マスターダイヤ＆フェーズ切出し (`buildMasterTimetable`, `buildPhaseTimetable`)、ポケット時刻表クエリ (`POCKET_TIMETABLE_STATIONS`, `getPocketTimetableRows`)、ポリライン補間・称号定義 (`TROPHIES`)・`localStorage` 保存 |
| `js/bgm/*` | BGM シンセエンジン（`game-bgm-engine.js`）および各テンポ別トラック定義（`bgm_96bpm.js` / `bgm_116bpm_a.js` / `bgm_134bpm.js`） |
| `js/sound.js` | Web Audio API による効果音エンジン (`beep`) および BGM 再生・遷移フェードアウト・トップ画面音量管理 (`initBgmSystem`, `playBgmForState`, `stopBgmWithFadeOut`, `setBgmVolumePercent`) |
| `js/ui.js` | モード＆難易度選択 (`selectGameMode`, `selectDifficulty`)、HUD更新 (`renderHud`)、無線ログ (`pushRadio`)、運行判断モーダル制御 (`showDecisionModal` / `resolveDecision`)、ポケット時刻表モーダル (`openTimetableModal` / `renderPocketTimetable`)、リザルト集計 (`finishGame`)、ヘルプ・称号図鑑 (`openHelp` / `switchHelpTab`) |
| `js/sim.js` | ゲーム状態 (`game`, `pendingDecision`, `createState`, `getActivePhase`, `getActiveTimeBand`)、経路レグ進行ベースの列車生成・初期配置 (`createTrain`, `prePopulatePhase`, `spawnScheduledTrains`)、データ駆動障害イベント (`updateEvents`)、線路ID・線群・優先度ベースの閉塞・追抜分離・メインシミュレーション (`updateSim`) |
| `js/renderer.js` | 盤面ジオメトリ単一生成 (`BOARD_GEOM`, `getTurnbackPolyline`)、SVGカメラズーム (`zoomToStation` / `resetZoom`)、データ駆動静的路線盤面描画 (`drawStaticBoard`)、共通ジオメトリ上の列車座標計算 (`getTrainCoords`)、盤面・全駅混雑・列車・吹き出し描画 (`renderBoard`) |
| `js/app.js` | 速度レバー・一時停止制御 (`setSpeedNotch`)、ゲーム開始・フェーズ遷移 (`startGame` / `advancePhase`)、`requestAnimationFrame` サブステップメインループ (`gameLoop`)、初期化 (`DOMContentLoaded`) |
| `AGENTS.md` | 開発ルール・モジュール責務・バージョン同期規則（本ファイル） |
| `CHANGELOG.md` | バージョンごとの変更履歴 |

---

## 画面仕様の詳細

- **ポケット時刻表モーダル（`#modal-timetable`）の独立UI仕様**: 他のモーダル・本体テーマと異なり、①本体がダークモードでも別窓内は常にライトモードUI固定、②別窓内は一切の角Rなし（`border-radius: 0`）、③発車時刻に囲い枠を付けず偶数時（白）／奇数時（薄青）の交互地色へ統一、④列車番号非表示・種別は色／地色（特急＝橙地白字黒縁、快速＝赤地白字、各停＝青字、支線・直通＝緑字）・本線標準行先無印・欄外に停車駅一覧を表示、という紙面時刻表風の仕様を意図的に採用しているため、他画面のトーンへ勝手に統一しないこと。
- **運行判断モーダル（`#modal-decision`）の角Rなし・指令アイコン仕様**: モーダル本体（`.tb-card`）および枠内すべての要素で角Rを一切使わない（`border-radius: 0 !important`）デザインを意図的に採用しているため、他モーダルの丸角スタイルへ勝手に統一しないこと。また右カラムのキャラアイコン（320×320px webp・`DECISION_PORTRAITS` 差分対応）は全判断で「指令」固定とし、本文へ冗長なセリフ文を持ち込まないこと。
