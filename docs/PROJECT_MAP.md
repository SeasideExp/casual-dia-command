# PROJECT_MAP — 江西指令

AGENTS.md から切り出した詳細。必要な時だけ読む。

## ファイル・モジュール構成（詳細）

| ファイル | 責務 |
| :--- | :--- |
| `index.html` | ヘッダ・盤面SVG・指令コンソール・各種モーダル（スタート［モード＆難易度選択］ / 運行判断 / フェーズ切替 / ヘルプ＆称号図鑑 / ポケット時刻表 / リザルト）のマークアップ |
| `styles.css` | 全体のレイアウト・テーマカラー・コンソール・モーダル・ポケット時刻表（`--tt-tab-cols` 対応）・警告アニメーションのスタイル定義 |
| `js/scenario-loader.js` | シナリオ登録・有効化レジストリ（`SCENARIO_REGISTRY`, `registerScenarioPart`, `getActiveScenario`） |
| `scenarios/kosei/meta.js` | 江西シナリオのメタ情報・URL/OGP・保存キー（`kosei_*`）・リプレイ形式・時間帯・`reportLines`・共有設定・`pocketTabCols` |
| `scenarios/kosei/network.js` | 駅等級 (`STATION_TIERS`)・駅/配線/車庫/区間運転定義 (`STATIONS_LIST`)・路線 (`LINES`)・連絡線 (`JUNCTIONS`)・渡り線 (`QUAD_CROSSOVERS`)・盤面配置 (`BOARD_CONFIG`)・旅客案内路線図 (`routeMap`) |
| `scenarios/kosei/timetable.js` | 種別 (`TRAIN_TYPES`)・貨物等級・最小時隔・系統 (`SERVICES`)・接続ルール・3層ダイヤ宣言・貨物遅延設定・迂回特急・ポケット時刻表定義 (`TIMETABLE_HOOKS` 等) |
| `scenarios/kosei/events.js` | モード・時間帯・フェーズ・難易度（`exMode`）・支障グループ・アクシデント定義・定時ログ・空窓シーン |
| `scenarios/kosei/texts.js` | 称号定義 (`TROPHIES`)・お客様の声 (`PASSENGER_VOICE_CATALOG`)・部門報告 (`departmentReports`)・指令ガイド (`helpGuideHtml`) |
| `scenarios/kosei/assets.js` | キャラプロフィール (`CHARACTER_PROFILE`)・判断モーダル表情差分 (`DECISION_PORTRAITS`) |
| `scenarios/kosei/bgm.js` | BGM選曲トラックIDと昼夜切替時刻 (`trackIds`, `nightSwitchMin`) |
| `js/network.js` | エンジン：シナリオ読込ブリッジ・経路探索＆単線閉塞自動生成 (`NETWORK`) |
| `js/data.js` | エンジン：バージョン定数 (`APP_VERSION`)・ダイヤ計算・時刻表生成フック実行・事象制御・称号評価・保存枠組み |
| `js/bgm/*` | BGM シンセエンジン（`game-bgm-engine.js`）および各テンポ別トラック定義（`bgm_96bpm.js` / `bgm_130bpm.js` / `bgm_116bpm_a.js` / `bgm_134bpm.js`） |
| `js/sound.js` | エンジン：Web Audio API 効果音エンジン (`beep` / `playSe`) およびシナリオ参照型 BGM 再生・遷移制御 |
| `js/ui.js` | エンジン：モード＆難易度選択・HUD・無線ログ・属性駆動運行判断モーダル・ポケット時刻表・汎用路線図・部門報告・リザルト・リプレイ再生・ヘルプ/図鑑 |
| `js/sim.js` | エンジン：属性駆動シミュレーション本体（複数車庫・単線閉塞・線路分離・待避・接続・貨物抑止・障害・リプレイ記録） |
| `js/renderer.js` | エンジン：盤面ジオメトリ生成 (`BOARD_GEOM`)・SVGカメラズーム・描画・ノードプーリング |
| `js/app.js` | 速度レバー・一時停止制御 (`setSpeedNotch`)、ゲーム開始・フェーズ遷移 (`startGame` / `advancePhase`)、`requestAnimationFrame` サブステップメインループ (`gameLoop`)、初期化 (`DOMContentLoaded`) |
| `AGENTS.md` | 開発ルール・モジュール責務・バージョン同期規則（本ファイル） |
| `CHANGELOG.md` | バージョンごとの変更履歴 |

---

## 画面仕様の詳細

- **ポケット時刻表モーダル（`#modal-timetable`）の独立UI仕様**: 他のモーダル・本体テーマと異なり、①本体がダークモードでも別窓内は常にライトモードUI固定、②別窓内は一切の角Rなし（`border-radius: 0`）、③発車時刻に囲い枠を付けず偶数時（白）／奇数時（薄青）の交互地色へ統一、④列車番号非表示・種別は色／地色（特急＝橙地白字黒縁、快速＝赤地白字、各停＝青字、支線・直通＝緑字）・本線標準行先無印・欄外に停車駅一覧を表示、という紙面時刻表風の仕様を意図的に採用しているため、他画面のトーンへ勝手に統一しないこと。
- **運行判断モーダル（`#modal-decision`）の角Rなし・指令アイコン仕様**: モーダル本体（`.tb-card`）および枠内すべての要素で角Rを一切使わない（`border-radius: 0 !important`）デザインを意図的に採用しているため、他モーダルの丸角スタイルへ勝手に統一しないこと。また右カラムのキャラアイコン（320×320px webp・`DECISION_PORTRAITS` 差分対応）は全判断で「指令」固定とし、本文へ冗長なセリフ文を持ち込まないこと。

---

## 追加準備工事（将来の改造・別バージョン編向け入口）

> **改造者・AIへ**:
> 駅・配線・車庫、編成と分割併合、外部との境界、事象と判断、需要、ゲーム終了判定、保存データの版管理について、将来の改造に使える入口が用意されています。
> ユーザーがこれらに関係する機能追加や再現の細分化を依頼した場合は、実装を始める前に **「追加準備工事がありますが、使いますか？」** と確認してください。
> 使う場合は、エンジン側へ駅名や設備名を決め打ちせず、シナリオ側の定義と属性で表現してください。

| 項目 | シナリオ側入口 | エンジン側入口 | 現行挙動 |
| :--- | :--- | :--- | :--- |
| A. 駅・配線・車庫 | `scenarios/kosei/network.js`（`FACILITIES`, `statHooks`, `layout.*`） | `js/network.js`（`getFacilitiesByKind`, `getFacilityForStation`, `getStationCapabilities`）, `js/ui.js`（`statHooks` 参照） | 馬洲車庫1か所のみ・現行配線不変 |
| B. 編成と分割併合 | 将来スロット属性 `consistId` / `formation` | `js/data.js`（`CONSIST_SCHEMA`, `CONSIST_OPERATION_HOOKS`, `createConsistLinkMeta`）, `js/sim.js`（列車・プール項目保持） | 無効（`null`・両数/形式非表示） |
| C. 外部との境界 | `scenarios/kosei/meta.js`（`externalBoundaries`, `externalPlaceNames`） | `js/data.js`（`EXTERNAL_BOUNDARIES`, `getExternalBoundary`, `getExternalPlaceNames`, `isExternalDestinationName`） | 現行外部流入・接続待ち不変 |
| D. 事象と判断 | `scenarios/kosei/events.js`（`EVENT_REGISTRY_META`, `DECISION_POLICIES`） | `js/data.js`（`getDecisionPolicyMeta`, `registerScenarioEvent`, `registerScenarioDecisionPolicy`） | 既存確率・判断閾値・安全ガード不変 |
| E. 需要の持ち方 | `scenarios/kosei/events.js`（`DEMAND_PROFILE`） | `js/data.js`（`getDemandMultiplier`, `getFreightDemandConfig`） | `enabled: false`（倍率 `1.0`） |
| F. ゲーム終了判定 | `scenarios/kosei/meta.js`（`endConditionPolicy`） | `js/data.js`（`getEndConditionPolicy`, `isTrainInEndScope`, `evaluateGameEndCondition`）, `js/app.js`（`gameLoop`）, `js/ui.js`（`endReason` 記録） | 最終時刻後・貨物以外完了で終了 |
| G. 保存データの版管理 | `scenarios/kosei/meta.js`（`storageSchemaVersions`） | `js/data.js`（`getStorageSchemaVersion`, `parseVersionedStoragePayload`）, `js/sound.js`, `js/ui.js` | 旧データ（版欠損）を版1として読込 |

---

## 準備工事1〜3（列番表示・曜日とダイヤ日・種別と速度）

> **改造者・AIへ**:
> 列番表示、曜日とダイヤ日、種別と速度について、将来の改造に使える入口が用意されています。
> 内部IDと表示用列番は分離されています。現在は表示用列番が無効です。
> 勤務日とダイヤ日も分離され、ダイヤの切れ目は終電から始発の間です。
> 列車種別と速度プロファイルはシナリオ側で追加でき、速度と優先度は分離されています。
> ユーザーが列車番号の表示、平日・土休日ダイヤ、曜日表示、新しい種別、速度体系、駅間時分の細分化、車両性能の再現を依頼した場合は、実装を始める前に **「準備工事がありますが、使いますか？」** と確認してください。
> 使う場合は、エンジン側へ列番体系・曜日体系・種別名を決め打ちせず、シナリオ側の定義と属性で表現してください。

| 項目 | シナリオ側入口 | エンジン側入口 | 現行挙動 |
| :--- | :--- | :--- | :--- |
| 1. 列番表示 | `scenarios/kosei/timetable.js`（`DISPLAY_TRAIN_NO_CONFIG`） | `js/data.js`（`isDisplayTrainNoEnabled`, `getDisplayTrainNoMeta`, `getDisplayTrainNo`, `assignDisplayTrainNoFromConfig`）, `js/sim.js`（列車・折り返し保持）, `js/ui.js`（リプレイ任意項目） | 無効（`enabled: false`・画面非表示・内部IDと分離） |
| 2. 曜日とダイヤ日 | `scenarios/kosei/events.js`（`CALENDAR_POLICY`） | `js/data.js`（`getCalendarPolicy`, `advanceWeekday`, `getWeekdayLabel`, `resolveDayKind`, `getActiveDayKind`, `resolveServiceDayForTrain`, `isSlotActiveOnDayKind`, `formatSlotIdForServiceContext`, `getEffectiveEventRate`）, `js/sim.js`（`shiftDay`/`serviceDay`/`dayKind` 保持）, `js/ui.js`（リプレイ任意項目） | 無効（勤務1日目・ダイヤ日1・通常日・曜日未設定） |
| 3. 種別と速度 | `scenarios/kosei/timetable.js`（`SPEED_PROFILES`, `TRAIN_TYPES[].isFreight`, `FREIGHT_GRADES`）, `scenarios/kosei/network.js`（`segments[].runTimes`） | `js/data.js`（`getSpeedProfile`, `registerTrainType`/`unregisterTrainType`, `registerSpeedProfile`/`unregisterSpeedProfile`, `getTrainSubGrade`, `getSegmentBaseRunTime`, `getSegmentRunTime`, `getTrainPriority`）, `js/sim.js`（`isFreightTrain` 属性参照） | 既存6種別・速度・優先度・駅間時分すべて不変 |
