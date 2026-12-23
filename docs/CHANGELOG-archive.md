# CHANGELOG アーカイブ

**江西指令 — 運行管理シミュレーター** の変更履歴のうち、Ver.1.23 以前の分。
通常の作業では読まなくてよい。過去の経緯を調べる時だけ開くこと。
新しいアーカイブ分は、この見出しの直下（先頭）に追記する。

## Ver.1.24 (2026-12-21)
- **称号3件の条件・説明文調整**:
  - `t_headway`（時間の調律師）：実測分布で0件だったため、条件を「間隔調整を2回以上実施しつつ積算遅延300分未満」へ緩和し、説明文を同期（`scenarios/kosei/texts.js`）。
  - `t_mild_day`（まぁ平穏な一日）：他線遅延・接続待ちを除外した「車両系・路線支障が計2件以下」で判定するよう変更し、説明文を同期（他の称号や結果画面の事象総数集計は不変）（`scenarios/kosei/texts.js`）。
  - `t_late_night_snack`（深夜3時に『おやつ』は出ない）：終電終着時刻の条件を `26:30` 超えから `26:15` 超えへ緩和し、説明文を同期（`scenarios/kosei/texts.js`）。
  - 称号ID・称号名・カテゴリ・表示順・優先度・その他のゲームバランスは変更なし。

## Ver.1.23 (2026-12-21)
- **パッチ1〜7一括適用（セキュリティ・列車保安・運行制御・カメラ描画・音声・UI・ダイヤ時刻表・将来拡張準備工事の安定化）**:
  - **Patch 1（セキュリティ＆列車保安）**: gzip 展開ボムのストリーミング上限切断、`parseReplayBytes` 許可フィールド明示構築・座標／色／統計サニタイズ、`resSysGridEl` の HTML エスケープ、接続線待機進入中の支障解除時単線閉塞ガード、右端接続単線連絡線の方向・閉塞整合および単独単線閉塞自動生成、馬洲車庫折返し出区時の `evaluateDepotExit` 安全確認＆`getDepotExitDurMin` 参照（`js/ui.js`, `js/renderer.js`, `js/network.js`, `js/sim.js`）。
  - **Patch 2（運行制御ロジック正常化）**: `connYieldAuto` の乗換待機誤解除防止、待避対象滞留時の横ワープ防止（`passReleasedStId`）、`sectionOpHoldUntil` 終了時おまかせ判断の状態上書き防止、草南折返し停車中のインシデント除外＆Step 5 確実折返し、手前駅抑止の貨物・非動的待避駅判定改善、`isStationItselfDisrupted` 新設・動的 `trackGroup` 解決、間隔調整の `pocket`/`toDepot` 除外、複々線迂回の急行線故障貨物／回送／迂回特急検知、貨物抑止退避の占有チェック抜け・横ワープ防止、女土中線折返し下り列車の別線分離、中線即時折返し／草南折返しでの遅延計上と残留フラグ整理（`js/sim.js`）。
  - **Patch 3（カメラ・描画・判断モーダル連動）**: `syncLiveZoomUi` のアニメ目標参照＆完了時同期、連続／連鎖判断時の `preDecisionViewBox` 保存元改善と同期連鎖完了後のカメラ復帰、複々線トラック群優先順位の `sim.js`/`renderer.js` 統一、判断直後・ステップ中 `_lastStepView` キャッシュ整合、`tSig` 減光状態追加、間隔調整／貨物抑止解除モーダルの対象列車ハイライト、`clientToSvgCoords` 行列式ガード・`clampSvgViewBox` 有限検証・連続 `bottomPad`、`activeJunctions` の方向込みキー化、ハザード残骸消去・連絡線ベジェ分割ポリライン共通化・`bubble.blink` 保持（`js/renderer.js`, `js/ui.js`, `js/sim.js`）。
  - **Patch 4（Web Audio / BGM / SE 安定化）**: `_opSeq` による非同期操作競合・破棄後 `TypeError`・タイマー二重生成防止、重複 `resume()` 除去、`_syncGain`/`fadeOutAndStop` の `cancelAndHoldAtTime` 対応（フォールバック付）、`fadingBgmPlayers` 追跡による2曲重なり防止・即時ミュート、タブ復帰時BGM再開・`pendingBgmKey` 競合抑止、ミュート時のスケジューラ起動スキップ、SE一時停止中破棄・Promise捕捉・LPF切断タイミング修正、時刻下限クランプ＆数値ガード（`js/sound.js`, `js/bgm/game-bgm-engine.js`）。
  - **Patch 5（UI操作・リプレイUI・CSS・HTML品質）**: 狭幅モバイル音量ポップオーバー左端クランプ、PCワイド画面リプレイの比率配分と無線ログ下限確保、リプレイ自動スクロール `offsetTop` 修正、`updateHeaderModeBadge` のリプレイ貨物有無整合、拡大復帰ボタンのクリック抑止回避、リプレイ `pointercancel` 誤ズーム／マルチタッチ保護、ライトモード種別タグ＆カットイン時刻コントラスト改善、3本指ピンチ再基準化・閾値超過時アニメ中止・`returnToStart` ライブズーム清掃、短高PC・狭幅ヘッダ保護、`.modal-title`/`.modal-sub` 定義、`index.html` の静的版数・`type="button"`・`role="dialog"`・`aria-hidden` 連動（`js/ui.js`, `js/sound.js`, `js/app.js`, `styles.css`, `index.html`）。
  - **Patch 6（ダイヤ・ポケット時刻表・統計・評価）**: 栗江23:10快速→23:34支線終電接続の `maxGapMin` 拡大（7.0→8.0）、迂回特急の外部接続駅通過表示、栗江回送直通列車の行先表示＆支線営業始発扱い、到着時 `pendingSpecial` 待ちチャネルリセット、区間運転NO時リセット移行・`askedExtraStop` 駅別化・手動接続到着同ステップ保護・出区遅延保持・非車庫始発支障ウヤ理由分離・区間運転ポケット判定・吹き出し残留／即上書き修正・マスター時刻表キャッシュ貨物有無別分離・ポケット時刻表25時台貨物掲載・お客様の声 `pv24` 条件修正・終点駅区間運転除外＆`cursedEx` 重複重大支障防止（`js/data.js`, `js/sim.js`, `js/ui.js`, `scenarios/kosei/timetable.js`, `scenarios/kosei/texts.js`）。
  - **Patch 7（メインループ・将来拡張準備工事）**: `rawDt` 下限クランプ・非最終フェーズ境界キャップ・新規判断時重複描画スキップ・`setSpeedNotch` 数値ガード、`NETWORK` イベント候補キャッシュ `.slice()` 保護・複数区間フィルタ適用・`clearEventCaches()` 公開、`localDepMin` 保持・`resolveServiceDayForTrain` 二重加算防止・`buildMasterTimetable` / `buildDetourExpressSlotsForSet` 曜日フィルタ接続・貨物外部遅延の `localDepMin` 参照、`isTrainInEndScope` 貨物判定一般化・`registerTrainType` デフォルトマージ＆`dwellMin` ガード・`toFiniteNumberOrNull` による厳密数値変換、`defaultFinalArrMin` 1498 同期・`mashu_depot` `dirOverrides` 追記（`js/app.js`, `js/network.js`, `js/data.js`, `js/sim.js`, `scenarios/kosei/meta.js`, `scenarios/kosei/network.js`）。

## Ver.1.22 (2026-12-21)
- **将来の改造・別バージョン編向けの準備工事1〜3（見た目・挙動・バランス変更なし）**:
  - 列番表示の準備工事：`DISPLAY_TRAIN_NO_CONFIG`（`enabled: false`・画面非表示）と `isDisplayTrainNoEnabled` / `getDisplayTrainNoMeta` / `getDisplayTrainNo` / `assignDisplayTrainNoFromConfig` を追加し、内部ID（`trainNo` / `slotId`）と分離した任意属性（`displayTrainNo` / `displayTrainNoBranch` / `altDisplayTrainNos`）をスロット・列車・折り返し・リプレイ・日報へ用意（未設定時は空文字・画面非表示）（`scenarios/kosei/timetable.js`, `js/data.js`, `js/sim.js`, `js/ui.js`）。
  - 曜日とダイヤ日の準備工事：`CALENDAR_POLICY`（`enabled: false`・実在日付／祝日なし）と `advanceWeekday` / `getWeekdayLabel` / `resolveDayKind` / `getActiveDayKind` / `resolveServiceDayForTrain` / `isSlotActiveOnDayKind` / `formatSlotIdForServiceContext` を追加し、勤務日（12時切替）とダイヤ日（終電〜始発間切替）を分離。`buildMasterTimetable` / `buildPhaseTimetable` / `buildDetourExpressSlotsForSet` / `getEffectiveEventRate` に任意パラメータ入口を追加し、現行は1日目・通常日・曜日未設定で不変（`scenarios/kosei/events.js`, `js/data.js`, `js/sim.js`, `js/ui.js`）。
  - 種別と速度の準備工事：`SPEED_PROFILES`（任意ID拡張・将来の性能属性枠 `performance`、物理計算は未実装）と `TRAIN_TYPES.freight.isFreight` を追加し、`getSpeedProfile` / `registerTrainType` / `unregisterTrainType` / `registerSpeedProfile` / `unregisterSpeedProfile` / `getTrainSubGrade` / `getSegmentBaseRunTime` を整備。`getSegmentRunTime` が個別上書き→プロファイル→フォールバックの順で解決し、速度と優先度（`priority`）が分離されるよう整理（`scenarios/kosei/timetable.js`, `js/data.js`, `js/sim.js`）。
  - 各入口と `docs/PROJECT_MAP.md` に改造者・AI向けの案内コメントを追記。

## Ver.1.21 (2026-12-21)
- **将来の改造・別バージョン編向けの追加準備工事（見た目・挙動・バランス変更なし）**:
  - 駅・配線・車庫の属性化：`FACILITIES` 定義（複数車庫・夜間滞泊・貨物拠点の入口）、`getFacilitiesByKind` / `getFacilityForStation` / `getStationCapabilities` を追加し、UI側の駅IDハードコード（打切り・接続・接続切断の統計フラグ）を `statHooks` 属性参照へ移行（`scenarios/kosei/network.js`, `js/network.js`, `js/ui.js`）。
  - 編成と分割併合の入口：`CONSIST_SCHEMA` / `CONSIST_OPERATION_HOOKS` / `createConsistLinkMeta` および列車・車庫プールの `consistId` / `formation` / `parentSlotIds` / `childSlotIds` 保持枠を追加（現行運用では無効・`null`）（`js/data.js`, `js/sim.js`）。
  - 外部との境界：`externalBoundaries` / `externalPlaceNames` および `getExternalBoundary` / `getExternalPlaceNames` / `isExternalDestinationName` を追加（`scenarios/kosei/meta.js`, `js/data.js`）。
  - 事象と判断の追加口：`EVENT_REGISTRY_META` / `DECISION_POLICIES`（判断閾値・おまかせ方針・安全ガード分離定義）および `getDecisionPolicyMeta` / `registerScenarioEvent` / `registerScenarioDecisionPolicy` を追加（`scenarios/kosei/events.js`, `js/data.js`）。
  - 需要の持ち方：`DEMAND_PROFILE`（`enabled: false`）および `getDemandMultiplier` / `getFreightDemandConfig`（既定倍率 `1.0`）を追加（`scenarios/kosei/events.js`, `js/data.js`）。
  - ゲーム終了判定：`endConditionPolicy`（現行は最終時刻到達＋貨物以外完了）および `getEndConditionPolicy` / `isTrainInEndScope` / `evaluateGameEndCondition` を追加し、`gameLoop` 判定と `endReason` 記録枠へ接続（`scenarios/kosei/meta.js`, `js/data.js`, `js/app.js`, `js/ui.js`）。
  - 保存データの版管理：`storageSchemaVersions` と `getStorageSchemaVersion` / `parseVersionedStoragePayload` を追加し、業務日報・称号図鑑・音量設定・リプレイで旧データ（版番号欠損）を版1として安全に読み込む互換性を整備（`scenarios/kosei/meta.js`, `js/data.js`, `js/sound.js`, `js/ui.js`）。
  - 各入口と `docs/PROJECT_MAP.md` に改造者・AI向けの案内コメントを追記。

## Ver.1.20 (2026-12-21)
- **盤面カメラ自動移動の緩急・対数ズーム補間・中断対応**:
  - `animateSvgViewBox` を等速／ease-out 固定260msから、跳ね返り・行き過ぎのない `easeInOutCubic` による緩急移動へ変更（判断モーダル注目・全体表示・拡大復帰・リプレイの共通カメラ移動へ適用）（`js/renderer.js`）。
  - 拡大率（`width`/`height`）を対数的に補間し、中心座標を同じ緩急で補間することで、見た目上のズーム速度が急に変わらないよう改善（`js/renderer.js`）。
  - 移動時間を中心移動距離と対数ズーム変化量に応じた可変時間（450〜800ms）へ調整し、ほぼ同一位置の場合は即座にスナップするよう対応（`js/renderer.js`）。
  - アニメーション中にピンチ・ドラッグ・ホイール操作があった時点で即座に自動移動を中止する `cancelSvgViewBoxAnim` を追加し、プレイ中およびリプレイ中の操作で引っ張られずに手動操作へ移行できるよう改善（`js/renderer.js`, `js/ui.js`）。

## Ver.1.19 (2026-12-21)
- **将来の指令キャラ選択・24時間勤務・5日キャンペーン向けの準備工事（見た目・挙動・バランス変更なし）**:
  - シナリオ側に指令キャラ定義一覧（`DISPATCHERS` / `DEFAULT_DISPATCHER_ID`、現在は憂谷さん1名のみ）、勤務担当定義（`SHIFT_ROSTER`）、5日キャンペーン方針・連続イベント構造（`CAMPAIGN_POLICY`、未適用）を追加（`scenarios/kosei/assets.js`, `scenarios/kosei/events.js`）。
  - エンジン側に担当キャラ解決・文言フォールバック・おまかせ判断方針・判断閾値取得ヘルパー（`getDispatcherConfig` / `getDispatcherPolicy` / `getDispatcherText` / `getConnModalThresholdMin` / `getAutoConnMaxWaitMin`）および絶対時刻から時計時刻・勤務経過分を算出するヘルパー（`getShiftClockAndElapsed`）を追加（`js/data.js`）。
  - スタート画面・このゲームについて画面・判断モーダルのキャラ画像／名前／紹介文を現在の担当キャラ定義参照へ統一し、画像欠損時のフォールバックを維持（`index.html`, `js/app.js`, `js/ui.js`）。
  - おまかせ判断閾値（打ち切り12分／接続待ち8分／間隔調整6分／臨時停車35分・不満45・遅延8分／待避・経路変更・区間運転・貨物抑止解除）および接続待ちモーダル切替閾値（4.5分）・自動接続待ち最大時間（8分）を担当キャラ定義から参照化（手動接続待ち上限25分および安全側・自己デッドロック回避ガードは固定維持）（`js/ui.js`, `js/sim.js`）。
  - ゲーム状態に `dispatcherId` / `shiftRoster` / `dayIndex` / `totalDays` / `shiftStartMin` / `shiftEndMin` / `baseDifficulty` / `dayPlan` / `continuousEvent` / `campaignStats` の器を追加（現行1日勤務は1日目・全1日）（`js/sim.js`）。
  - マスターダイヤ生成・迂回特急スロット生成へ `dayIndex` / `dayOffsetMin` の入口を追加し、既定値（1日目・オフセット0）では現行ダイヤ・`slotId` と完全一致しつつ、2日目以降の重複しない `slotId` 生成に対応（`js/data.js`, `js/sim.js`）。
  - リプレイ出力／読込および業務日報ランキング記録へ任意の `dispatcherId` / `dayIndex`（リプレイは `totalDays` も）を追加し、旧データ欠損時は既定キャラ・1日目へ安全フォールバックするよう互換性を維持（`js/data.js`, `js/ui.js`）。

## Ver.1.18 (2026-12-21)
- **支線支障時の接続線待機遷移と自己デッドロック解消**:
  - 接続線待機位置を持つ進路で前方支障がある場合、駅での停車時分（`dwellLeft`）および自動／手動接続待ち（`manualConn`）を支障抑止で凍結させず進行させ、完了・タイムアウト後に接続線待機へ移るよう修正（接続待ち中は「接続待ち」吹き出しを優先し、支障継続をログ出力）（`js/sim.js`）。
  - 複々線駅・終端4線駅で同一方向・同一線群の後方列車を接続待ちする自己デッドロックを検知し、自動接続待ちの開始抑止および開始済み自動／手動接続待ちの解除（理由ログ付き）を行うよう修正。別線群・別ホームからの通常接続待ちは維持（`js/sim.js`）。
  - 駅発車後に支障が発生した場合、待機位置手前では抑止停止せず待機位置まで進んで接続線待機へ移り（容量1を予約）、待機位置〜合流点手前では後退させずその位置で接続線待機扱いとして共有単線閉塞を占有しないよう修正。合流点以遠は単線区間内列車として扱う（`js/sim.js`, `js/network.js`）。
  - 次駅の駅支障（`kind === 'station'`）も接続線待機対象に追加し、単線区間で次駅より先の区間支障に対する手前停止（`legProg >= 0.88`）を行わないよう修正。次駅が支障列車等で受け入れ不能な場合は接続線待機へ移り、通常の行き違い待ちおよび徐行のみの支障は現行維持（`js/sim.js`）。

## Ver.1.17 (2026-12-20)
- **プレイ中の盤面拡大・移動と判断モーダル全体表示時の背景薄表示**:
  - プレイ中にピンチ操作（2本指）およびマウスホイールでの拡大・縮小（操作位置基準）、拡大中のドラッグ移動（盤面外への過大な移動は制限）、および拡大中のみ表示する「全体表示」復帰ボタンを追加（`index.html`, `styles.css`, `js/ui.js`, `js/renderer.js`, `js/app.js`）。
  - ドラッグやピンチ終了時にクリックが誤発火しないよう抑止ガードを追加し、小移動のタップは従来通り通すよう対応（`js/ui.js`）。
  - 判断モーダル表示中もカード外の盤面でピンチ拡大・ドラッグ移動が可能になるよう透過設定し、「全体を見る」「拡大へ戻る」ボタンと実際の拡大状態を同期。判断終了時は判断前の倍率・位置へ戻し、判断中に手動操作した場合はその表示を維持するよう修正（`styles.css`, `js/ui.js`）。
  - 判断モーダルの「全体を見る」表示時、対象外列車の透過率は変更せず、配線・駅名・区切り線・車庫名・対象外の進路表示を連動して薄くし、対象列車・関係進路・対象駅の目印は通常の明るさで残すよう改善（`styles.css`, `js/renderer.js`）。

## Ver.1.16 (2026-12-20)
- **臨時待避・手動接続待ちの吹き出し表示継続と待避解除条件の拡充**:
  - 臨時待避の待機中、`5` 分経過後も待機が続く間ずっと「臨時待避」吹き出しを更新・表示し続けるよう修正（`js/sim.js`）。
  - 手動接続待ちの待機中も、`6` 分経過後も待機が続く間ずっと「接続待ち」吹き出し（遅延分数付き）を更新・表示し続けるよう修正（`js/sim.js`）。
  - 臨時待避のターゲット列車が `incident` だけでなく `blocked` / `held` / `connWait` / `junctionWait` / `stationHoldForBlock` / `freightHaltHeld` で滞留している場合も待避を解除し、残った「臨時待避」吹き出しを消去するよう修正（徐行中の `running` は解除しない／連鎖待避の挙動は現行維持）（`js/sim.js`）。

## Ver.1.15 (2026-12-20)
- **エンジン／シナリオデータ分離（Stage 0〜6）**:
  - ビルド不要・`file://` 直開き・ES Modules 禁止および既存 `localStorage` / `.gz` リプレイ後方互換を維持したまま、シナリオ登録機構 `js/scenario-loader.js` を新設し、江西固有データ・文言・路線図・部門報告・ヘルプ・BGM選曲・キャラ設定を `scenarios/kosei/`（`meta.js`, `network.js`, `timetable.js`, `events.js`, `texts.js`, `assets.js`, `bgm.js`）へ分離。
  - `js/data.js`：保存キー・車両群解決・外部始発判定・時間帯・貨物遅延分布・迂回特急・マスター／フェーズ／ポケット時刻表フック・路線別集計をシナリオ設定駆動化。
  - `js/sim.js`：車庫出区判定の汎用複数車庫対応（`shouldOriginUseDepot` / `evaluateDepotExit` / `spawnOriginFromDepot`）、単線内区間運転の汎用化（`pendingSectionOpInline`）、複々線接近帯・直通渡り線・接続モーダル抑止・貨物抑止対象路線・難易度 `exMode`・迂回特急・時間帯ログ・外部遅延ラベル・`longestWaitByLine` を属性／設定駆動化（既存ギャップ §4 は挙動維持のため未変更）。
  - `js/renderer.js`：車庫幾何・分岐線色・渡り線路線判定・直通渡り線索引・盤面区切り線・`bubble.blink` フラグを属性駆動化。
  - `js/ui.js` / `js/sound.js` / `js/app.js` / `styles.css`：旅客案内路線図・部門報告・指令ガイド・SNS共有文・区間運転モーダル・リプレイ形式名・BGM切替時刻・初期時刻・ポケット時刻表タブ列数（`--tt-tab-cols`）をシナリオ駆動化。空窓シーン未定義時のフォールバックを追加。
  - ベースライン検証（静的・ダイヤ・全16シード決定論シム・描画SVG・列車座標・UI出力）で完全一致、3駅2車庫ダミーシナリオのスモークテストでエラーゼロ動作を確認。

## Ver.1.14 (2026-12-20)
- **OGPサムネイルのタイトル配置修正**:
  - X のリンクカード左下に重なるタイトルラベルとの干渉を避けるため、`assets/ogp.png` の明朝体タイトル「江西指令」を左下から左上へ移動（`assets/ogp.png`）。

## Ver.1.13 (2026-12-20)
- **OGP設定とサムネイル画像の追加**:
  - X等への投稿時にサムネイルが表示されるよう、`index.html` の `<head>` に OGP タグ（`og:title` / `og:description` / `og:url` / `og:image` 等）および `twitter:card`（`summary_large_image`）を追加。公開URL・画像URLは絶対URL（`https://seasideexp.github.io/casual-dia-command/`）で指定。
  - 1200×630 のサムネイル画像（`assets/ogp.png`）を作成・配置（左側にゲーム盤面スクリーンショット＋明朝体タイトル「江西指令」、右側に既存キャラ絵 `assets/chara_a.webp`）。

## Ver.1.12 (2026-12-20)
- **迂回特急の行先表示を変更**:
  - 他線から迂回してくる列車であることを反映し、表示上の行先を上り（洛条方面へ抜ける列車）を「輝田」行、下り（舞原方面へ抜ける列車）を「郭賀」行へ変更。運行経路（`start` / `end`）や時刻は変更なし（`js/data.js`）。

## Ver.1.11 (2026-12-20)
- **実測分布に基づく称号・お客様の声・車両運用コメントの調整**:
  - 称号3つの積算遅延閾値と説明文を実測分布（平和・手軽の最小122分／中央値232分）に合わせて調整（`t_perfect`：150分以下 → 180分以下、`t_iron`：100分未満 → 150分未満、`t_headway`：100分未満 → 150分未満）（`js/data.js`）。
  - お客様の声の低遅延文3件の積算遅延閾値を調整（`pv01`：`<25` → `<160`、`pv02`：`<35` → `<180`、`pv51`：`<60` → `<220`、文面および低優先度の設定は維持）（`js/data.js`）。
  - 現場からの報告「車両運用」コメントを、駅コメントと同様に条件を満たした候補からのランダム選出（該当なし時は通常文）へ変更し、栗江折返しコメントの埋没を解消（`js/ui.js`）。

## Ver.1.10 (2026-12-20)
- **挙動監査報告に基づく不具合・境界ズレの修正**:
  - **栗江止まり快速・特急の遅延折返し修正**: 対向スジ発車時刻以降の到着でも `pendingDepartures` 待機中の本来の対向スジを確保できるよう `findScheduledTurnbackServiceSlot()` に `allowPendingDeparture` 引数を追加し、到着時に即時予約して運休誤計上・上り快速の増殖・架空の上り特急出現を解消（`js/sim.js`）。
  - **栗江引き上げ線入出区の空き確認**: 引き上げ線進入前に `isTurnbackTrackFull()`、出区前に `isTurnbackExitTrackOccupied()` を確認し、容量1の引き上げ線・`u_loc` ホームでの編成重複を防止（`js/sim.js`）。
  - **リザルト右上カードの終電遅延表示一致化**: `stats.finalTrainDelay` を反映し、保線報告・称号判定と右上カードの終電遅延表示を一致化（`js/ui.js`）。
  - **非所定待避駅での貨物抑止解除時の瞬間縦ワープ解消**: `releaseHeldFreightTrain()` で `sidingPlan` / `stationTracks` を維持して渡り線経由で本線合流させ、`syncMainlineHaltState()` でも進入済み・停車中の待避設定を保持、`isTrainOnDifferentTrack()` に `freightHaltReleasedStId` を考慮（`js/sim.js`）。
  - **複々線 `quadReroute` 描画と物理判定の一致化**: `computeTrackYOnRow()` で `approachCrossover` / `exitCrossover` / `quadTrackGroupOverride` を先に評価し、経路変更区間外の縦ワープ・判定乖離を解消（`js/renderer.js`）。
  - **未定義関数・未使用プロパティ参照の修正**: `isTrainStoppedForDisruption()` を `js/sim.js` に定義し、`getDenseClusterInfo()` の `tr.holdAtStation` を `tr.stationHoldForBlock` へ修正（`js/sim.js`, `js/ui.js`）。
  - **称号・お客様の声の整合と丸め境界統一**: `pv01` / `pv02` の称号連動を外して遅延条件のみで選出し、`t_iron` / `t_headway` を `Math.round`、`t_late_night_snack` を `Math.floor` 判定へ統一（`js/data.js`）。
  - **直通回送区間のチャネル混入・盤面キャッシュ・細部修正**: `collectChannelDepartures()` / `doesSlotServeChannel()` / `doesTrainServeChannel()` で区間別種別 `getLegTypeId()` を参照し、`_lastStepViewSimMin` で未丸め時刻比較へ変更、迂回終了通知（`level: 'normal'`）による `lastDisruptionActiveMin` 更新を除外、`index.html` の初期バージョン表記を同期（`js/sim.js`, `js/renderer.js`, `index.html`）。

## Ver.1.09 (2026-12-20)
- **貨物抑止まわりのデッドロック・解除誤認・再待機の修正**:
  - 占有中の待避線・中線から本線へ逃がす進入前ガードを旅客列車（複々線・4線終端・動的番線駅を除く待避予定列車）にも拡大し、河師（`kashi`）等での抑止貨物と所定待避各停の相互待ち（36:00未完走）を解消（`js/sim.js`）。
  - `isPassengerInPrevBlockForHeldFreight` で、同待避線へ入ろうとしている前閉塞列車と、同駅ホームで停止系状態（`held` / `blocked` / `incident` / `connWait`）の旅客を検知対象から除外し、通常停車で発車が近い旅客（`running` または `dwelling` かつ残り1.2分以下）のみ判定（`js/sim.js`）。
  - `releaseHeldFreightTrain` で非所定待避の `stationTracks[stId]` を削除し、`askedPassing[stId] = true` と `freightHaltReleasedStId` を記録して、解除直後の所定待避・臨時待避の即再発動を防止（通常の所定待避は維持）（`js/sim.js`）。

## Ver.1.08 (2026-12-20)
- **バランス評価に基づく称号条件・リザルトコメント選出の調整**:
  - 実質不可能だった4称号の条件と説明文を緩和（`t_perfect`：平和・手軽で積算遅延150分以下／ウヤ0／終電遅れ0、`t_iron`：積算遅延100分未満、`t_mild_day`：支障3件以下、`t_late_night_snack`：26:30超え）（`js/data.js`）。
  - 現場からの報告「駅」コメントを、条件を満たした候補からランダム選出（非該当時は通常文）へ変更し、他の文面の埋没を解消（`js/ui.js`）。
  - お客様の声の選出スコア乱数幅を `+14` → `+28` に拡大し、高優先度優位を保ちつつ中位優先度のコメントも選ばれるよう調整（`js/ui.js`）。

## Ver.1.07 (2026-12-20)
- **栗江引き上げ線からの出区経路を属性駆動で修正**:
  - 栗江（`kurie`）上りの線路定義に引き上げ線出区可否属性（`canExitTurnback`：`u_loc` のみ `true`、`u_main` は `false`）を追加し、`turnback` に `exitCrossover: { up: 'up_mrg_minamikurie_e' }` を定義（`js/network.js`）。
  - 引き上げ線から上りへ出区する全列車（快速・各停・回送）がまず内側線ホーム（`u_loc`）へ出区し、標準走行線路が外側線の列車（快速・回送等）は南栗江手前の渡り線（`up_mrg_minamikurie_e`）で内側線→外側線へ転線して走行するよう統一（`js/sim.js`, `js/renderer.js`）。

## Ver.1.06d (2026-12-20)
- **タイトル表記の明朝体化・サブタイトル削除・開始時オーバーレイ中央揃え修正**:
  - トップ画面のサブタイトル「洛条〜舞原 総合指令所 運行整理シミュレーション」を削除し、余白を詰めました（`index.html`, `styles.css`）。
  - トップ画面「江西指令」（`26px` → `32px`）およびゲーム画面左上 `.brand`（サイズ維持）に、開始時オーバーレイと同一の明朝体フォント指定を適用しました（`styles.css`）。
  - 開始時オーバーレイ（`.start-interval-box`）を縦フレックス中央揃えにし、各行に `padding-left: 0.08em` を付けて `letter-spacing` の末尾余白による中心ずれを解消しました（`styles.css`）。

## Ver.1.06c (2026-12-20)
- **彦江駅東側シーサス（描画のみ）の位置を舞原寄りへ移動**:
  - `double_scissors_wide` の描画位置を幅（30px）を維持したまま `sx + 52〜82` → `sx + 80〜110`（`+28px`）へ移動し、舞原ホーム手前の分岐位置付近へ配置（`js/renderer.js`）。運行ロジックへの影響なし。

## Ver.1.06b (2026-12-20)
- **ポケット時刻表の洛条・舞原での貨物列車表示を通過表示へ変更**:
  - 「回送・貨物・当駅止まりも表示」ON時、洛条・舞原の貨物列車を始発・終着ではなく通過時刻＋通過印（`(mm)通`）で表示するよう変更（表示のみ・運行ロジックおよび回送／旅客表示は変更なし）（`js/data.js`）。

## Ver.1.06 (2026-12-20)
- **栗江止まり列車と引き上げ線打ち切り判定を配線に合わせて属性駆動化**:
  - 栗江下りの線路定義に引き上げ線進入可否属性（`canEnterTurnback`：`d_loc` のみ `true`、`d_main` / `d_freight` は `false`）を追加し、`turnback` に `approachCrossover` / `terminusAutoEnterDirs` / `terminusReturnServices`（`main_d_exp_kurie` → `main_u_deadhead_kurie`、`main_d_rap_kurie` → `main_u_rap_kurie`）を定義（`js/network.js`）。
  - 定期の栗江止まり快速・特急がいずれも駅手前の渡り線（`down_div_kurie_w`）で外側線→内側線へ転線して入線・引き上げ線へ進入するよう統一。遅延到着や対向スジ未確保時でもフォールバックしてホームで消えないよう修正（`js/sim.js`, `js/renderer.js`）。
  - `evaluateTurnbackCandidate()` で線路属性 `canEnterTurnback` を確認し、栗江下り外側線を走る列車には打ち切り折返し判定を出さないよう修正（種別名ではなく線路属性で判定）。内側線の各停等の打ち切り・区間運転は維持（`js/sim.js`）。

## Ver.1.05b (2026-12-20)
- **リザルト画面のスマホ1画面収容とPC下部ボタン切れを修正**:
  - `.res-modal-card` を縦フレックス構成（`overflow: hidden`）にし、上部サマリー・下部ボタン群を固定表示した上で中央領域のみ必要に応じてスクロールできるよう調整（`styles.css`）。
  - スマホ版では事象チップを折り返し横並び（`flex-wrap: wrap`）に戻しつつ、上段・事象記録・現場報告／お客様の声・ボタンの余白と文字サイズを圧縮してスクロールなしでボタンまで1画面に収まるように改善（`styles.css`）。
  - PC版（`min-width: 900px`）は2カラム構成・事象チップの2列格子を維持し、`.res-record-block` と `.res-chat-feed` がそれぞれ独立スクロールして下部ボタンが画面下に切れないように修正（`styles.css`）。

## Ver.1.05 (2026-12-20)
- **不具合修正・仕様統一（BUG-01〜15）**:
  - **迂回特急インデックス再構築（BUG-01）**: 迂回特急スロット追加直後に `rebuildTimetableRuntimeIndexes()` を呼び出し、未発車・最終フェーズ終了不能を修正（`js/sim.js`）。
  - **業務日報読み込み正規化（BUG-02）**: `loadDailyReportData()` で不正レコード・旧2要素キー・非数値 `gapMin` を正規化し、モーダル・`finishGame()` の例外停止を防止（`js/data.js`, `js/ui.js`）。
  - **外部リプレイ検証・SVGエスケープ（BUG-03）**: `parseReplayBytes()` に50MBサイズ上限とフレーム内 `trains` / `disruptions` の型正規化を追加し、盤面SVGのテキスト・色値をエスケープ／サニタイズ（`js/ui.js`, `js/renderer.js`）。
  - **完走履歴保持（BUG-04）**: `completedLastTrains` / `completedSlotIds` と `markTrainCompleted()` を追加し、終電完走後の後続快速の実質終電判定反転および栗江上り終電の支線接続完了見失いを修正（`js/sim.js`）。
  - **女土中線即時折返し・斗々川予約（BUG-05 / BUG-06）**: 即時折返し時に `sidingPlan` を維持して本線への縦ワープと空き誤判定を解消。不通解消時の予約自動解除、不適予約の抑止、統計加算タイミングの昇格時移行を実装（`js/sim.js`, `js/ui.js`）。
  - **中断クリーンアップ・時刻表混入防止（BUG-07）**: `returnToStart()` で `gameLoopRafId` 停止・`phaseTransitionSeq` 更新・`game` 破棄・判断モーダル／音量ポップオーバー閉鎖を実施し、トップ画面の時刻表で旧迂回特急を参照しないよう修正（`js/ui.js`, `js/data.js`）。
  - **判断モーダル／おまかせ時のループ `break` 廃止（BUG-08）**: `updateSim()` の列車ループ `break` を廃止し、後続列車のサブステップ欠落による幽霊遅延を解消（`js/sim.js`）。
  - **終電遅延 `stats.finalTrainDelay` 基準の統一（BUG-09）**: `isLastTrain` / `isEffectivelyLastTrain` 列車の終着遅延と「業務終了時刻 − 所定最終到着時刻」の大きい方に統一し、リザルト右上カード・保線報告・称号判定を一致化（`js/sim.js`, `js/ui.js`）。
  - **称号 `t_final_conn` の加算条件拡張（BUG-10）**: 既存の始発駅ランダム待機イベントに加え、馬洲・栗江でのプレイヤーの終電接続待ち選択（`pairConn`）も `stats.finalConnWaitCount` に加算（`js/ui.js`）。
  - **細部修正（BUG-11〜15）**: PC幅称号図鑑の文字サイズセレクタ修正、`clampPct` / `hasOwnProperty` 防御、`peaceful` 短縮名と `freightHaltHeldStId` 参照修正、リプレイへの `isCursedEx` 保存・再生中の `✕` 非表示、フォールバック折返し待機列車の `doesTrainServeChannel` 判定追加および `sePlayTineBell` 切断タイマー修正（`styles.css`, `js/ui.js`, `js/sound.js`, `js/sim.js`）。
- **描画・シミュレーション負荷軽減（PERF-01〜06）**:
  - 盤面SVG（在線赤線・列車・吹き出し）を `Map` による要素プール＋`transform` 差分更新へ移行し、毎フレームの `innerHTML` 全破棄を廃止（`js/renderer.js`）。
  - `buildLiveBoardView()` の1パス化・`simStepPhysPos` 再利用・`computeTrackYOnRow()` の早期スキップ・リプレイ保存間隔緩和（0.35分）と座標丸めを実施（`js/renderer.js`, `js/sim.js`）。
  - 閉塞ループの距離先判定スキップ・配列非生成化、未スポーン探索のカーソル化、`updateEvents()` のタイマー先判定、BGMミュート時のスケジューラ停止と `visibilitychange` 対応、リプレイ出来事リストの軽量スクロールを実装（`js/sim.js`, `js/app.js`, `js/sound.js`, `js/ui.js`）。

## Ver.1.04 (2026-12-20)
- **業務日報・称号図鑑のPCサイズ統一とリザルト事象ブロックの整列**:
  - 業務日報・称号図鑑モーダル（`.report-card`）をPC幅（`min-width: 900px`）でリザルト画面と同じ最大 `1040px`（`94vw`）・高さ感（本文 `min(640px, 68vh)`）へ拡張し、フィルタ・KPI・事象表（3列）・称号一覧の文字サイズをリザルト画面と同程度へ拡大（スマホ幅は現状維持）（`styles.css`）。
  - リザルト画面の事象チップ（`.res-event-chips`）を2列グリッドの等幅格子整列へ変更し、事象名を左寄せ・回数を右寄せに統一（0回非表示は維持）（`styles.css`）。
  - 「最も電車が来なかった時間」を「最長無発着」見出し＋本線／津家線の各1行表示に変更し、文中の改行崩れを解消（`js/ui.js`, `styles.css`）。

## Ver.1.03 (2026-12-20)
- **トップ画面の設定保存・BGM/効果音レイアウトを改善**:
  - 運行モード（`kosei_mode_v1`）とダイヤ状況（`kosei_diff_v1`）の保存・初回復元を追加。既存の貨物あり／なし・テーマ・BGM/効果音音量と合わせ、次回起動時に前回設定を自動復元（初回未保存時は手軽／普通）（`js/ui.js`, `js/app.js`）。
  - トップ画面の BGM と効果音を同一段の横並び（2等分）に変更し、ダーク／ライト切替段と高さを `38px` に揃えて縦伸びを解消。スライダーは操作しやすい幅（`min-width: 44px`）・高さ（`24px`）を確保し、400px以下では%数値を省略して崩れを防止（`styles.css`）。

## Ver.1.02 (2026-12-20)
- **リザルト画面のレイアウトを見直し**:
  - 称号欄の「新規解放（N/3）：」および「条件を満たしていた称号が他にN個」の説明テキストを廃止し、見出し称号と新規解放称号名のみをすっきり表示（新規なし時は見出し称号のみ）（`js/ui.js`）。
  - スマホ版のレイアウト・ボタン配置を維持しつつ、PC幅（`min-width: 900px`）では横幅を拡張（最大 `1040px`）し、発生事象と現場報告・お客様の声を左右2カラム化（`index.html`, `styles.css`）。
  - PC版で本文・チップ・報告・ボタン等の文字サイズを一回り以上拡大し、視認性を改善（`styles.css`）。

## Ver.1.01 (2026-12-20)
- **効果音APIを5分類へ統合し、優先順位と8倍速連動の間引きを導入**:
  - `playSe(category, sub, opts)` を **①`ui`（UI操作）／②`decision`（判断・整理）／③`alert`（支障・警告）／④`recovery`（運転再開）／⑤`milestone`（フェーズ移行・リザルト）** の5分類へ整理し、`app.js` / `sim.js` / `ui.js` / `sound.js` の全呼び出しを統一。
  - `js/data.js` の `ACCIDENT_EVENTS` に残っていた個別周波数・秒数（`soundFreq` / `soundDur`）を廃止し、雨による乗降遅延には高頻度間引き用の属性 `seHighFreq: true` を付与（`js/data.js`, `js/sim.js`）。
  - 4段階の優先順位（P4 `milestone` ＞ P3 `decision:open`・`alert:major` ＞ P2 `recovery`・`decision:yes/no`・`ui` ＞ P1 `alert:minor`・`alert:start`）と高優先度発音後の抑制窓（0.50〜0.65秒）を導入し、重要な警報や判断呼び出しが軽微支障で濁るのを防止（`js/sound.js`）。
  - `alert:minor` のクールダウンを倍速連動化（1〜2x: `0.35s` / 4x: `0.60s` / 6〜8x: `1.10s`、高頻度事象は 6〜8x で `1.60s`）し、8倍速プレイ時の軽微支障連発を抑制（`js/sound.js`）。

## Ver.1.00 (2026-12-20)
- **効果音（WebAudioコード合成）を全5系統へ刷新・SEマスター保護バスを導入**:
  - 音声ファイルを追加せず、`js/sound.js` にSE専用マスターバス（`seMasterGain` → 保護コンプレッサー `-12dB / 4:1`）、使い回しノイズバッファ、カテゴリ別クールダウン制御、および統一再生関数 `playSe(kind, opts)` を実装（`js/sound.js`）。
  - 全5系統を以下の方向性へ刷新し、`app.js` / `sim.js` / `ui.js` の全 `beep()` 呼び出しを差し替え（`beep()` 自体は互換維持・SEマスターバス経由化）：
    - **UI操作・設定切替**（`ui_click` / `ui_soft` / `ui_toggle`）: 音階を排したドライ物理クリック（BPFノイズ＋急降下サイン波）。
    - **運行判断 呼び出し**（`decision_open`）: 上昇ポップ＋高音 `E6` 指令着信タイン。
    - **運行判断 決定**（`decision_yes` / `decision_no`）: 無線送出スウィープ＋確認ピン（NO時は下向きスウィープ＋低め控えめ音で対比）。
    - **トラブル・障害発生**（`disruption` / `disruption_start` / `incident`）: `E5→C5` 下降2音異常チャイム（軽微インシデントは単発短め派生）。
    - **復旧・区切り・業務終了**（`recovery` / `phase` / `result`）: 完全5度上昇ベルチャイム（`C6→G6` 等）。

## Ver.0.99 (2026-12-20)
- **音量設定をBGM・効果音に分離し、プレイ画面ヘッダーにポップオーバーを追加**:
  - 保存キー `kosei_audio_v1`（`bgmVolume` / `bgmMuted` / `seVolume` / `seMuted`）を新設し、既存の `kosei_bgm_vol_v1` からの引き継ぎに対応（`js/data.js`, `js/sound.js`）。
  - `beep()` に効果音音量・ミュートを反映し、BGMと効果音をそれぞれ独立に音量調整・ミュート切替できるように変更（`js/sound.js`）。
  - ヘッダーにはスピーカーボタン（`#btn-hdr-audio`）1つだけを追加。タップするとプレイを止めずに小型ポップオーバー（`#audio-popover`）が開き、外側タップ／Escキーで閉じる（`index.html`, `styles.css`, `js/sound.js`）。
  - トップ画面側にも効果音行を追加して同一設定を即時同期し、ポップオーバーのスライダーはスマホ操作しやすいサイズ（つまみ22px）に調整（`index.html`, `styles.css`）。
## Ver.0.98 (2026-12-20)
- **本線→津家線直通列車の接続線待機位置を追加**:
  - `JUNCTIONS` エントリに属性駆動の `waitBay`（`capacity: 1`, `dir: 'down'`, `waitProg: 0.36`）を新設し、駅名の直接比較なしで接続線待機位置を管理（`js/network.js`）。
  - 津家線側（次区間／共有単線区間）の支障で進めない時のみ（定時発車前・接続待ち判定中・通常の行き違い待ち・足山より先の支障は除外）、判断モーダルを出さずに自動で接続線待機位置へ移動し、栗江の番線を空ける（満杯時は従来通り栗江待機）。待機中は共有単線閉塞を占有しないため対向列車が栗江へ進入可能。支障解消時は閉塞の空き・対向列車を確認してから足山へ再開（`js/sim.js`）。
  - 盤面の接続線（`warpPts`）上に待機位置マーカーを描画し、指令ガイド・お客様の声（`pv42c`）・ラジオログを追随（`js/renderer.js`, `js/ui.js`, `js/data.js`）。
## Ver.0.97 (2026-12-20)
- **「迂回特急の臨時運行」を追加**:
  - ガッツリモード限定・難易度「平和な一日」除外で、12:30（初回：普通6%／忙しい12%／魔18%）および13:30・14:30（継続：普通30%／忙しい45%／魔60%）に判定し、最大3セット（13:00〜16:00・上下各2本/時＝計12本）の臨時迂回特急を運行（`js/data.js`, `js/sim.js`）。
  - 新種別 `detour_express`（`stopMode: 'none'`, `canCarryPassengers: false`, `priority: 18`, `speedProfile: 'rapid'`, 洛条〜舞原ノンストップ47.5分・需要/乗降なし）を追加。影スジは下り `:08/:38`・上り `:11/:41`（既存旅客列車と干渉0件。貨物列車との干渉は既存スジを変更せず報告）（`js/data.js`）。
  - 初回外れ時は無ログ、開始・継続・終了の各ラジオログ文言を実装（3セット運行時は15:30に必ず終了ログ出力）（`js/sim.js`）。
  - リザルト（「迂回特急n本」のみ表示）・業務日報・称号2個（`tc_detour_express`「影スジが役立つ時」／`tc_detour_full`「強風の日の客人」）・お客様の声（`pv40b`）・指令ガイドを追随（`js/data.js`, `js/ui.js`）。
  - ポケット時刻表では未確定の影スジを全表示チェックONでも出さず、確定した日だけ「迂」印＋通過時刻（途中駅 `(mm)通`）で表示（`js/data.js`, `js/ui.js`, `index.html`, `styles.css`）。
## Ver.0.96 (2026-12-20)
- **ポケット時刻表に「回送・貨物・当駅止まりも表示」チェックボックスを追加**:
  - チェックON時は通常除外している回送列車・貨物列車（途中通過分含む）および馬洲以外の当駅止まり列車（栗江止まり特急・南瑞口止まり支線等）もすべて表示（`js/data.js`, `js/ui.js`, `index.html`, `styles.css`）。
  - 馬洲下りの当駅止まり例外表示を含むチェックOFF時の表示仕様は現行のまま維持し、チェックON/OFFでキャッシュキーを分離して混在を防止（`js/data.js`）。
  - 回送・貨物は灰色表示＋「回」「貨」印、途中駅では発車時刻ではなく通過時刻（`schedArr`）を `(mm)通` 形式で表示し、ON時のみ凡例にも回送・貨物・通過時刻の説明を表示。詳細欄でも通過／運転停車（着・発）および乗車不可の旨を明記（`index.html`, `styles.css`, `js/ui.js`）。
Ver.0.95d 以前の履歴は `docs/CHANGELOG-archive.md` を参照。
## Ver.0.95d (2026-12-20)
- **区間運転まわりを属性駆動へ刷新・栗江区間運転を追加**:
  - 駅属性（`layout.sectionOp` / `layout.sectionOpTrigger`：`turnback_pocket` / `turnback_center_siding` / `approach_center_siding` / `inline_turnback`）に基づく判定へ整理（`js/network.js`, `js/sim.js`, `js/ui.js`）。
  - **女土区間運転（上り）**: 中線で待避中の上り旅客列車（打ち切り待機除外）を先に即時折返し判定し、後続の斗々川停車列車へ続行判定。中線が使用中／予約済みの場合は斗々川で8分抑止（「抑止！」）後に予約判定（上限1件、中線空きまで斗々川待機、抑止中の不通解消で解除）。折返し側（舞原方面）不通時は判定を出さない（`js/sim.js`, `js/ui.js`）。
  - **栗江区間運転（下り）**: 馬東〜舞原の全列車不通時、栗江到着の下り各停を対象に既存打ち切りより優先判定（見送り時は打ち切りを出さない）。実施時は引き上げ線進入・5分後に上り洛条行各停（青色）として発車。特急栗江行の到着見込み（8分前バッファ）を予約扱いとし、女土側と両方成立時は栗江を優先（進行中の女土側には非干渉）（`js/network.js`, `js/sim.js`, `js/ui.js`）。
- **実質終電扱い（快速馬洲行）の修正**:
  - 同一方面・同一終着の終電（`isLastTrain`）より後に到達した快速を `isEffectivelyLastTrain()` で打ち切り・区間運転対象から除外（「終電」吹き出しは出さない）（`js/sim.js`）。
- **ヘルプ・お客様の声の追随**:
  - 指令ガイドに区間運転の仕様を追記し、お客様の声（`pv25b`）を追加（`js/ui.js`, `js/data.js`）。
## Ver.0.95c (2026-12-20)
- **ガッツリ×「魔の一日」に18%の内部天候変化（雷雨）を追加**:
  - 内部フラグ `game.isCursedEx`（ガッツリモード・魔の一日開始時18%、モード名は非表示）を実装。フラグなし時は従来通り（`js/data.js`, `js/sim.js`, `js/ui.js`）。
  - フラグ時は貨物の低遅延フラグ無効化、貨物120分上限・他路線遅延上限解除（終電前キャップは維持）、事象延長の複数回化、発生頻度0.8→0.85、`major` クールダウン通常55〜95分・同時2件許可、貨物軽減（時間x0.85／CDx1.15）無効化、大雨徐行時間x1.3・空振り率35%、架線に飛来物の許可を適用。
  - 空窓に雷雨シーン4種（昼/夕方/夜/深夜）を追加し、13:00の予感ログと指令ガイドの説明を追加（`js/data.js`, `js/ui.js`）。
- **不具合修正**:
  - 女土の打ち切り判定で折返しスジ待機25分以上の場合に `askedTurnback` / `judgedKeys` 登録前にスキップ（`js/sim.js`）。
  - 支線区間運転（草南折返し等）の盤面駒色を `isBranchService` 基準で緑色に統一（`js/renderer.js`）。
- **表示・UI調整**:
  - 遅延バッジ色を 3分以下=緑 / 4〜9分=黄 / 10〜29分=赤 / 30分以上=赤外縁・黒地・黄字 に変更（`js/renderer.js`）。
  - バッジ文言を「遅れ快速接続待ち」→「快速接続待ち」、「抑止による遅延」→「抑止による」へ短縮（`js/ui.js`, `js/sim.js`）。
  - リザルト画面「モード・難易度変更」を「トップに戻る」へ変更し、保線担当発言の閾値を 16〜29分／30〜59分／60分以上 へ調整（`index.html`, `js/ui.js`）。
  - 彦江駅東側シーサス（描画のみ）を舞原寄り（`+14px`）へ移動（`js/renderer.js`）。
  - 業務開始時に明朝体・黒半透明背景の2.5秒インターバル演出（`#modal-start-interval`）を追加（`index.html`, `styles.css`, `js/app.js`）。
## Ver.0.95b (2026-12-20)
- **新規事象「ポイント故障」「線路内人立入」を追加**:
  - **ポイント故障**（`point_failure`）：信号トラブル準拠（忙しい一日以上、`weight: 0.85`、支障16〜23分、ガッツリ倍率2.0〜5.0、延長32%）。`point_hub` タグを付与した栗江・馬洲・舞原・女土・南瑞口の5駅限定で発生（`js/network.js`, `js/data.js`）。
  - **線路内人立入**（`person_entry`）：踏切安全確認準拠・支障時間x0.8（通常9〜15分、ラッシュ13〜18分）、列車接近時に本線・津家線の駅間で発生。洛条〜江都間（`rakujo→kawakami`, `kawakami→koto`）は `excludeEvents` で除外（`js/network.js`, `js/data.js`）。
- **「貨物列車抑止」カウント（`stats.freightHoldCount`）を追加**:
  - 全線ストップで貨物列車が待避収容・抑止されるたびにカウント（同一列車の再収容も別カウント）し、ラジオログ出力を追加。リザルトおよび業務日報に表示し、過去保存データに項目がない場合や貨物なし設定でも破綻しないよう対応（`js/sim.js`, `js/data.js`, `js/ui.js`）。
- **お客様の声・指令ガイドの追随**:
  - 新事象2種および貨物抑止の音声（`pv37`, `pv39b`, `pv42b`）を追随させ、指令ガイド末尾に「このゲームにおいて、人身事故や脱線事故は発生しません。」を追加（`js/data.js`, `js/ui.js`）。
## Ver.0.95 (2026-12-20)
- **称号システムを全59個へ刷新・分類整理**:
  - `renderResultFromRunData()` の `runState` に `freightEnabled` / `freightDelay` を引き渡し、貨物関連称号の判定に対応（`js/ui.js`）。
  - 新規称号32個を追加（貨物系・終電遅延系・災害上位・低難易度/モード・運転整理系・臨時停車3回・終電接続・大雨徐行・雨規制予告空振り・夕食系）、既存5個（`t_calm`, `t_crowd_guard`, `t_conn`, `t_fifo`, `t_passing`）を削除し、「通過駅の救世主」を「通過駅に止まる勇気」（臨時停車1回以上）へ改名・条件変更、「昼から深夜まで鉄壁」の条件をウヤ0本＋不満度100%駅なしへ変更（`js/data.js`）。
  - 雨規制予告が見送りとなった分岐を `stats.rainWarningMissCount` で計測開始（`js/sim.js`）。
  - 全称号に分類（`cat`）・表示順（`order`）・優先度（`priority`）を付与。見出し称号は `priority` 最高のものを選出し、新規解放は1プレイ最大3個（未獲得優先・分類分散・獲得済みとフォールバックは枠消費なし）に制限。リザルトへ新規解放と「条件を満たしていた称号が他に○個」を表示（`js/data.js`, `js/ui.js`, `index.html`, `styles.css`）。
  - 称号図鑑を分類順・`order` 順に並べ替え、表示時に分類記号＋連番を生成。未解放でも解放条件（`desc`）を常時表示（名前のみ「？？？」）するよう変更（`js/ui.js`, `styles.css`）。
  - 指令ガイドおよびお客様の声（`pv12`）の参照を新仕様に追随（`js/ui.js`, `js/data.js`）。
- **SNSシェア文面を短縮・刷新**:
  - 冒頭に `【江西指令】` を付け、支障件数を簡潔化。見出し称号と重複を除いた新規解放称号行（該当なし時は省略）を追加（`js/ui.js`）。
- **業務日報・称号図鑑の個別リセット機能を追加**:
  - 各タブ最下部に「業務日報をリセット」「称号図鑑をリセット」ボタンと確認ダイアログ（`#modal-report-reset-confirm`）を追加し、確認した側の `localStorage` のみを削除・即時再描画できるよう対応（`index.html`, `styles.css`, `js/data.js`, `js/ui.js`）。
- **アーカイブ内のローカルパスリンクを除去**:
  - `docs/CHANGELOG-archive.md` 内に混入していたローカルパス形式のリンクをテキストを残して解除。
## Ver.0.94 (2026-12-18)
- **お客様の声（18件）の文言を微調整**（js/data.js）。
- **SNSシェア文に貨物設定を追加**: 「{難易度}」と「{終了時刻}」の間に「貨物あり／貨物なし」を表示（js/ui.js）。
## Ver.0.93 (2026-12-17)
- **駅名表記の統一（「馬州」→「馬洲」）**:
  - UI・ヘルプ・コメント内の表記をすべて「馬洲」へ統一しました（`js/network.js`, `js/sim.js`, `js/ui.js`）。
- **貨物列車システム（全 54 本）およびトップ画面トグルを追加**:
  - トップ画面（`#modal-start`）に「**貨物あり／貨物なし**」設定（デフォルト：`貨物あり`、`localStorage` 保存対応）を追加しました（`index.html`, `styles.css`, `js/data.js`, `js/ui.js`, `js/app.js`）。
  - 盤面表示「貨物」（列車番号末尾 `C`）として、内部的に **貨物 S**（130km/h・旅客と同格優先）・**貨物 M**（100km/h・各停並）・**貨物 L**（75km/h・各停の1.3倍所要）の 3 種別と全 54 本の時刻・所定待避ダイヤを実装しました（`js/data.js`）。
  - 運休フラグ（`★`：`平和`・`普通` では運休、下り 23:23 は運休時も所定駅でカラ待避）、低遅延フラグ（`平和`・`普通` 全便＋指定例外便は大幅遅延なし、`忙しい` では大幅遅延本数を抑制、`魔` では最大 +120 分／期待値 ~40 分）を実装しました（`js/data.js`, `js/sim.js`）。
  - 旅客列車では起きる「ドア点検」「急病人救護」等を貨物列車では除外し、貨物の遅延は旅客積算遅延とは別枠の「貨物 +nn分」としてヘッダー／結果画面／リプレイへ表示します（`index.html`, `js/ui.js`, `js/sim.js`）。
- **貨物専用待避線・貨客両用待避線の配線変更と運行整理**:
  - 赤色（貨物専用：是非上下・本岸寺上下・栗江下り・馬洲下り外・鶴翼市下り中線・彦江中線）および青色（貨客両用：鶴翼市上り・斗々川下り・河師 2 面 3 線化中線）の待避配線を実装し、河師では打ち切り折返しを行わない仕様へ変更しました（`js/network.js`, `js/renderer.js`, `js/sim.js`）。
  - 全線ストップ抑止時は盤外貨物を流入抑止（解消後に「抑止による遅延」で出現）、盤内貨物は至近の待避線（23時以降は最寄り駅可）へ自動収容し、解消 20 分後に「貨物の抑止解除」（おまかせ／個別選択）を指示できるよう実装しました（`js/sim.js`, `js/ui.js`）。
  - ダイヤ乱れ時は旅客列車（および貨物 S）を優先し、遅れた貨物 M/L が待避駅へ着くと別窓なしで自動待避するよう対応しました（`js/sim.js`）。
- **最終フェーズ終了条件を旅客終電ベースに調整**:
  - 旅客列車の終電（および回送等の旅客系運用）完了時点で業務終了となり、0 時台の貨物列車完走を待たずに終了するよう調整しました（`js/app.js`, `js/ui.js`）。
## Ver.0.92 (2026-12-17)
- **複々線区間の標準走行線路（電車線・列車線）および配線・直通経路を更新**:
  - 洛条〜栗江の複々線区間について、内側線を「**電車線**」（各停）、外側線を「**列車線**」（快速・特急・回送・貨物）としてデフォルト走行線路を入れ替えました（`js/network.js`, `js/renderer.js`）。
  - 是非・瀬萱島（各停のみ停車駅）のホーム配置を `quad_island` に変更し、他の複々線駅と同じく電車線と列車線の間に統一しました（`js/network.js`）。
  - 津家線直通列車について、下り直通は列車線（外側線）のまま栗江から津家線へ進入し、上り直通は栗江へ列車線（外側線）で進入して発車直後の栗江西渡り線（`up_div_kurie_w`）で列車線→電車線（内側線）へ転線する経路へ対応しました（`js/network.js`, `js/renderer.js`, `js/sim.js`）。
  - 経路変更や指令ガイド等の用語表記を「電車線」「列車線」へ統一しました（`js/ui.js`, `js/sim.js`, `js/data.js`）。
## Ver.0.91 (2026-12-17)
- **ゲーム画面ヘッダーに中断・やり直しボタン（`✕`）を追加**:
  - ヘッダー右上の `？` ボタン右側に `✕` ボタンを配置し、押下で別窓（`#modal-quit`）を開いて「最初からやり直す」「ゲームをやめる（トップに戻る）」「キャンセル（続ける）」を選択できるようにしました（`index.html`, `js/ui.js`, `js/app.js`）。
## Ver.0.90 (2026-12-17)
- **PC 幅広画面向け 2 カラム HUD レイアウトを実装**:
  - 横幅 `960px` 以上の通常プレイ時、ヘッダー上部に「江西指令／モード・難易度／時刻表／？」のみを残して路線盤面を上下いっぱいに拡大し、右サイドパネルへ「時計 → 窓 → 積算遅延 → ウヤ・支障系統 → 無線ログ → 速度レバー」を集約・拡大表示するよう変更（`index.html`, `styles.css`）。
  - 運行指示別窓（`#modal-decision`）も左側盤面エリア基準に配置し、別窓表示中も右パネル（時計・ログ・速度レバー等）を覆わずに操作できるよう改善（`styles.css`）。
  - 無線ログの保持件数を 3 件 → 20 件（スクロール対応）へ拡大（`js/ui.js`）。
- **速度レバーの新レイアウト化（スマホ・PC 共通）**:
  - 左側に大きな倍率表示（`nX`／`停`）＋「速度レバー」ラベル、右側に大型スライダー＋目盛りボタンを配置する横並び 2 列構成へ刷新（`index.html`, `styles.css`, `js/app.js`）。
## Ver.0.89 (2026-12-16)
- **後続各停続行時の快速臨時停車を抑止**:
  - `checkPassGapAhead()` にて、すぐ後方（10分圏内・または同駅で臨時待避中）に支障停止していない続行各停がいる場合は、先行する快速の臨時停車候補を出さない（おまかせ指示でも不適な臨時停車を行わない）よう修正（`js/sim.js`）。
- **BGM 切替時のフェード重複を解消（直列遷移化）**:
  - `transitionToBgmTrack()` を導入し、再生中 BGM のフェードアウト完了後に次曲を開始するよう変更して、切替時の音の重なりを解消（`js/sound.js`）。
## Ver.0.88 (2026-12-16)
- **新 BGM（130 BPM：`Arrival at Terminal One`）を追加し、時間帯別 BGM 切替を実装**:
  - `js/bgm/bgm_130bpm.js` を組み込み、「魔の一日」以外の難易度では **12:00〜19:59** を新 BGM（`130 BPM`）、**20:00〜** を従来 BGM（`116 BPM`）で再生し、20:00 到達時・フェーズ移行時にフェード切り替えするよう対応（`index.html`, `js/sound.js`, `js/app.js`）。
- **ヘッダー窓の時間経過（「夕方」→「夜」）を調整**:
  - ヘッダー窓の「夕方」表示を **〜18:59** までとし、**19:00 以降** は「夜」シーンに切り替わるよう調整（`js/ui.js`, `js/data.js`）。
## Ver.0.87 (2026-12-16)
- **舞原駅に各停用予備編成 1 本を追加**:
  - `maibara` の `fleetPolicy` に `reserveStock: { local: 1 }` を設定し、`initFleetPoolsForPhase()` にて `depot_pool` 以外の駅でも `reserveStock` が反映されるよう統一（`js/network.js`, `js/sim.js`）。途中駅打ち切り等で下り各停が 1 本欠けても、舞原発各停の `+7分` 折返し遅延連鎖が起きにくいよう改善。
## Ver.0.86 (2026-12-16)
- **舞原等の始発駅における他路線接続待ち中の各停先発抑止（案A）**:
  - 始発駅（舞原等）で上位列車（快速・特急）が他路線接続待ち（`state === 'connWait'`）を行っている間、同駅・同方向の下位列車（各停）の発車を `held` 状態（`接続・快速先行` 等）で自動抑止し、接続待ち完了後の先発（`legIdx === 0 && legProg < 0.20` クリア）まで待ってから発車するよう修正（`js/sim.js`）。

## Ver.0.85 (2026-12-16)
- **描画・HUD・リプレイの毎フレーム負荷を大幅削減**:
  - 盤面 SVG（`layer-hazards` / `layer-active-tracks` / `layer-trains` / `layer-bubbles`・駅不満度ゲージ・車庫待機数）へ DOM キャッシュと差分比較更新を導入し、毎フレームの全再構築と `.hazard-blink` アニメーションリセットを解消。`drawStaticBoard()` の連続 `innerHTML +=` も一括代入へ変更（`js/renderer.js`）。
  - `renderSkyWindow()` の毎フレーム `el.innerHTML` 読取（SVG シリアライズ）を `el.firstChild !== null` へ置換し、HUD 全体を値変化時のみ更新する `renderHudSnapshot()` へ統合。`syncEnvironmentTimeState()` の `<html>` 属性書込みも差分ガード化（`js/ui.js`, `js/data.js`）。
  - リプレイ再生時の無線ログ・出来事タイムラインを二分探索＋DOM 参照キャッシュ化し、一時停止中の点滅更新では盤面のみ再描画するよう改善。路線図 SVG・指令ガイド・ポケット時刻表・ポリライン長・経路探索・イベント候補をメモ化（`js/ui.js`, `js/data.js`, `js/network.js`, `js/app.js`）。
- **シミュレーション高負荷ホットループの最適化**:
  - `updateSim()` 冒頭に O(N) 事前パス（ID索引・物理位置キャッシュ・アクティブ支障／接続待機件数）を導入し、時隔閉塞ループで `distMin` 先判定による後方列車スキップと `isTrainOnDifferentTrack()` の `Set` 確保排除を実施（`js/sim.js`）。
  - `CROWD_STATION_IDS` 定数キャッシュ化、`updateStationDissatisfactions()` の二重呼び出し解消および終電帯残便走査のスロットリング、`spawnScheduledTrains()` のトリガー時刻カーソル化＆同運用群次便時刻事前計算、`captureReplayFrame()` のスナップショット共用と増分 `sysCounts` 集計、ループ内クロージャ抽出を実施（`js/sim.js`, `js/network.js`）。
- **不具合・セキュリティ・CSS レイアウトの修正**:
  - 存在しない `isTrainDisrupted()` 参照を `getBlockingDisruptionForTrain()` へ修正、中線事前打ち切り予約（`pendingTurnback`）の `slotId` を `claimedSlots` へ含めて二重割当を防止、`updateSim()` 途中 `return` による `pendingSpecial` 喪失・後処理スキップを解消、`isStationDisrupted()` / `isFirstLegHaltedByDisruption()` の `trackGroups` 考慮および折返し・手動接続の状態リセット漏れを補完（`js/sim.js`）。
  - 外部リプレイ読込時の `escapeHtml()` エスケープ・列挙値ホワイトリスト・フレーム構造検証を追加し、XSS および不正データによるクラッシュを防止。`renderResultFromRunData()` の `runState.endSimMin` 参照バグ、`exitReplayMode()` の `events` 渡し漏れ、`modal-report` 閉じ忘れおよびユーティリティモーダル一時停止状態管理を統一修正（`js/ui.js`, `js/app.js`）。
  - `makeSlotFromService()` のマップ上書き破壊をマージへ修正、`localStorage` 読込バリデーション補強、`styles.css` の `@media (max-width: 560px)` カスケード上書きバグとリプレイ空フィルタ時枠残存を修正、`index.html` の空 `src=""` 除去・アクセシビリティ補強を実施（`js/data.js`, `js/network.js`, `styles.css`, `index.html`）。
- **コード構造整理・デッドコード削減**:
  - `updateSim()` を状態別ハンドラ関数群へ分解し、`renderResultFromRunData()` から現場コメント・お客様の声選出ロジックを分離。重複していた折返しポケット進入・チャネル発車収集・単線閉塞判定を共通化し、未使用関数・未使用 CSS トークンを整理（`js/sim.js`, `js/renderer.js`, `js/ui.js`, `styles.css`）。

## Ver.0.84 (2026-12-16)
- **大幅遅延時の途中駅折返しによる終電増殖バグを修正**:
  - `findNextScheduledOppositeSlot()` にて、他駅始発の終電スジ（`tpl.isLastTrain && tpl.start !== stId`）を途中駅の折返し充当候補から除外し、本物の終電と重複発生しないように修正（`js/sim.js`）。
  - 併せて、`pendingTurnback` 事前予約分の `slotId` を `claimedSlots` へ含める補強案をコメントとして記録。
## Ver.0.83 (2026-12-16)
- **「最も電車が来なかった時間」のリザルト表示・業務日報ランキングを追加**:
  - 各駅待ち時間チャネルの次発所定時刻（`nextSchedMin`）から **+11分以上** 超過した遅延／運休起因の空白時間のみを本線・津家線別に自動記録（`js/sim.js`）。定時運行（支線60分間隔や深夜40分間隔、手軽にモードのフェーズ境界）を誤検出しないよう設計。
  - **リザルト画面**：各事象チップ欄の最下部に 1 行で本線・津家線の最大空白駅・方向・分数を表示（`index.html`, `styles.css`, `js/ui.js`）。
  - **業務日報**：`localStorage`（`kosei_daily_report_v1`）へ記録日（`YYYYMMDD`）付きでモード×難易度×路線別上位10件を保存し、選択中フィルターに連動した本線・津家線別トップ5ランキングを表示（`js/data.js`, `js/ui.js`, `styles.css`）。
## Ver.0.82 (2026-12-16)
- **SNSコピー・Xポスト共有文言の終電時刻表記を修正**:
  - `buildResultShareText()` の 2 行目を `${d.modeLabel}　${d.diffLabel}　${d.finishTimeStr}に業務終了！` に変更（`js/ui.js`）。
  - 「動物との接触」の発生設定については検証結果（魔・ガッツリ期待値 約 1.20 回）に基づき現行通り据え置き。
## Ver.0.81 (2026-12-16)
- **新規称号 2 種（「休む暇なし！」「苦情の嵐」）の純増追加**:
  - **「休む暇なし！」（ガッツリモード限定）**：定時時刻ログ（14:00・16:00・18:00・21:00・23:00）すべてで休憩不可（多忙）判定となった状態で完走した場合に獲得（`js/sim.js`, `js/data.js`）。
  - **「苦情の嵐」（全モード共通）**：駅不満度 100%（99.9%以上）の駅が同時に 10 駅以上存在した状態を経て完走した場合に獲得（`js/sim.js`, `js/data.js`）。
  - これに伴い、称号総数を全 30 個から **全 32 個**（ガッツリ限定 16 個＋共通 16 個）へ拡張。
## Ver.0.80 (2026-12-16)
- **「おまかせ」での馬州打ち切り連発・以東在線ゼロ化の回避（案A）**:
  - `computeOptimalDecision()` の馬州下り打ち切り判定について、馬州より東（龍皇口〜舞原）に走行中の下り列車が存在しない場合、または以東駅の不満度が **60% 以上** の場合は打ち切りを見送り、そのまま運転継続するよう変更（`js/ui.js`）。
- **リザルト画面最下部の拡張（「業務日報」「Xポスト」「SNSコピー」）**:
  - 2×2 操作ボタン下段へ「**業務日報**」「**Xポスト**」「**SNSコピー**」の 1 行を追加し、指定フォーマット（獲得称号名・運行モード・難易度・終電終着時刻・系統別支障／ウヤ回数・夕食取得有無・URL・`#casual_dia_command`）で投稿・コピーできるよう対応（`index.html`, `styles.css`, `js/ui.js`, `js/sim.js`）。
- **「業務日報・称号図鑑」と「指令ガイド」の完全分離 ＆ 2段ボタン化**:
  - `#modal-help` を「**指令ガイド**」単体モーダルへ分離し、ゲーム中ヘッダー `?` ボタンやトップ「指令ガイド」からシンプル・平易な最新ガイド（全6項目）を表示（`index.html`, `js/ui.js`）。
  - `#modal-report` を「**業務日報・称号図鑑**」専用モーダルとして新設（固定幅・固定高でタブ切替・フィルタ切替時も枠サイズ固定）し、運行モード×難易度別のプレイ回数・系統別累計・全遭遇事象回数を `localStorage`（`kosei_daily_report_v1`）へ永続保存（`js/data.js`, `js/ui.js`, `styles.css`）。
  - トップ画面下段ボタンを 2×2 の二段構成（「指令ガイド」「時刻表・路線図」／「業務日報・称号図鑑」「リプレイ再生(.gz)」）へ変更（`index.html`, `styles.css`）。
## Ver.0.79 (2026-12-16)
- **女土・馬州における大幅遅延時打ち切り折返し条件の方向別制御**:
  - `layout.turnback` に方向別上書き `dirOverrides` を導入し、事前判定・到着時判定の条件チェックを共通ヘルパー `evaluateTurnbackCandidate()` へ統合（`js/network.js`, `js/sim.js`）。
  - **馬州（`mashu`）上り**：各停のみ対象とし、上り快速・上り特急での打ち切り判定を抑止（下りは既存どおり）。
  - **女土（`medo`）上り**：各停のみ対象（上り快速は除外）かつ遅延 **40分以上** の場合のみ打ち切り判定を実施（下りは既存どおり各停・快速・25分以上）。
## Ver.0.78 (2026-12-16)
- **定時「時刻」ログ（14:00 / 16:00 / 21:00 / 23:00）の追加 ＆ 共通テーブル化**:
  - 従来の 18:00 ログ判定をデータ駆動テーブル `TIMED_PHASE_LOGS` と共通関数 `checkTimedPhaseLogs()` へ整理統合（`js/data.js`, `js/sim.js`）。
  - **14:00 / 21:00** に「**一服しました**」（直前30分間に支障あり＋盤面20分以上遅延あり時は「**一服する暇もありませんでした**」）、**16:00 / 23:00** に「**小休憩しました**」（同条件時は「**少し休む暇もありません**」）を「時刻」属性ログおよび指令ラジオへ出力するよう対応。
  - 「予告（〜の可能性）」「見送り」のみの気象予告は支障発生扱いから明確に除外。
## Ver.0.77 (2026-12-16)
- **足山駅上り不満度チャネル分裂バグ（定時運行中の 100% 張り付き）の修正**:
  - getBoardingChannelInfo() にて、支線内折返し上り便（`足山 → 栗江(支線)`）と本線直通上り便（`足山 → 栗江(本線)`）が別チャネル（`tsuka:up:ashiyama` / `main:up:ashiyama`）へ分裂していた不具合を修正。分岐乗換ハブ（栗江）を除き出発駅の `lineId` を基準に統一することで、足山駅の上り便をすべて `tsuka:up:ashiyama` の 1 チャネルへ統合（`js/sim.js`）。
## Ver.0.76 (2026-12-16)
- **18:00 時刻ログ（夕食コメント）の追加**:
  - `18:00` 到達時に「時刻」属性（`phase`）のログおよび指令ラジオへ通知を追加（`js/sim.js`）。
  - 通常時は「**夕食を食べながら監視します**」、`17:00〜18:00` に支障が発生しており **かつ** 盤面内に 20 分以上遅延した列車がいる場合は「**夕食の時間ですが、取る暇がありません**」を出力するよう分岐。
## Ver.0.75 (2026-12-16)
- **雨による乗降遅延の発生期待値拡大**:
  - クールダウンと周回別係数を調整し、通しの期待回数を **最低約6回〜最大約20回程度**（平均約13回前後）へ引き上げ（`js/data.js`）。
- **「手軽に」モード・低難易度の発生バランス改善**:
  - `GAME_MODES.split` に抜粋プレイ向けの圧縮倍率（`cooldownScale: 0.65`, `initDelayScale: 0.65`）を設定し、`DIFFICULTIES.peaceful`（`rate: 0.20`, `incidentRate: 0.15`）および `normal`（`rate: 0.30`, `incidentRate: 0.28`）の基礎レートを引き上げ（`door_check` の平和モード除外は維持）（`js/data.js`, `js/sim.js`）。
- **大雨徐行の「x2 / x3」表記廃止 ＆ 倍率別名称化**:
  - 盤面上の `(x2)` / `(x3)` やラジオ・リプレイログの倍率表記を削除し、区間規制バッジおよび列車吹き出しの表記を倍率 `x2` 時は **「大雨徐行」**、倍率 `x3` 時は **「豪雨徐行」** へ変更（`js/data.js`, `js/sim.js`, `js/renderer.js`）。
## Ver.0.74 (2026-12-16)
- **車両系トラブル発生バランス改善（案2-B）＆新規軽微トラブル3種追加**:
  - 既存4種（`車内清掃`・`急病人救護`・`ドア点検`・`車両点検`）について個別タイマー方式を維持したままクールダウンを約 2〜3 倍へ延長し、`車両点検` の最大延長倍率を緩和（`js/data.js`, `js/sim.js`）。
  - `車内清掃` を **有人駅限定**（`st.tier !== 'unmanned'`）とし、`getEffectiveEventRate()` による時間帯重み付け（`day: x0.3`, `evening: x0.8`, `night/late: x1.5`）を適用。
  - 新規軽微トラブルとして **「車内トラブル」**（`cabin_trouble`）・**「異音感知」**（`unusual_sound`）・**「雨による乗降遅延」**（`rain_boarding_delay`、難易度：魔の一日限定）を追加（`js/data.js`, `js/sim.js`, `js/network.js`）。
  - 「雨による乗降遅延」は `15:00〜19:00` 限定（無人駅は `15:00〜16:00` 下校時間帯のみ）、所要 `1〜2分`（モード倍率なし）、周回別降雨係数（`perRunRateRange`）により通し平均約 10 回・少ない日は約 4 回に収まるよう調整。
## Ver.0.73 (2026-12-16)
- **女土駅の打ち切り判定タイミング改善（案A・分岐手前事前判定）**:
  - 女土中線（`turnback.type === 'center_siding'`）の打ち切り折返し判断を、駅到達時点から **分岐手前（`legProg` 0.35〜0.68）での事前判定** へ変更（`js/sim.js`, `js/ui.js`）。
  - 打ち切り確定時に `sidingPlan['medo'] = true` と進入予約をセットすることで、列車が本線ホーム通過後の中線ワープを起こさず、手前渡り線を通って中線へ進入し到着後そのまま折返し待機に入るよう改修。
- **「抑止！」およびリプレイヘッダー表示の調整**:
  - 「抑止！」吹き出しの点滅間隔を倍速（2x〜8x）の影響を受けない固定 1x 速度（2秒周期・点灯8:消灯2）へ統一（`js/app.js`, `js/ui.js`）。
  - リプレイ画面ヘッダーのバッジ表記を `REPLAY` → **「再生中」** へ変更し、角Rを小さく（`2px`）した上で 2秒周期（点灯8:消灯2・倍速非依存）で点滅させるよう調整（`index.html`, `styles.css`）。
- **栗江〜津家線接続線表示・お客様の声の修正**:
  - 栗江の本線引出部から津家線ワープ合流点へ斜めに接続する線分（`fromLead` 第2区間）を、静的描画・進行ハイライトともに点線表示へ変更（`js/renderer.js`）。
  - お客様の声 `pv43` の「ウヤになってるんだが！？」表現を「**来ないんだけど！？**」へ修正（`js/data.js`）。
## Ver.0.72 (2026-12-16)
- **「抑止！」吹き出しの点滅演出の追加**:
  - 抑止中の列車に表示される「抑止！」吹き出しを、**点灯 8 : 消灯 2** の比率で点滅するよう改修（`js/renderer.js`, `js/app.js`, `js/ui.js`）。
  - 周期は通常 1x 時に 2 秒（1.6s 点灯 / 0.4s 消灯）、倍速設定時は倍率に応じて加速（2秒 ÷ 倍率）、一時停止および判断待ち停止中も 1x と同じ 2 秒周期で動作し、リプレイ画面にも対応。
- **駅名下ゲージを「混雑度」から「不満度」へ全面改修**:
  - 内部管理を「路線 × 上下方向 × 駅」の乗車待ちチャネル単位へ変更し、駅ごとのゲージ表示および集計には **上下・直通方面の最大値** を採用（下り大幅遅延時に上り列車が到着しても下り側の不満が解消されない設計）。
  - 所定時隔 `H` までの経過では 0%→25% まで緩やかに上昇、所定時隔超過後は急激に上昇し、通常の **2倍** の時隔で **不満MAX（100%）** へ到達。乗車可能な列車の発着ごとに当該方向の不満度が 0% へリセットされ、深夜帯の当該チャネル最終列車終了後は上昇を停止（`js/sim.js`, `js/ui.js`, `js/renderer.js`）。
  - 称号条件説明文・お客様の声・駅コメントの文言を「不満度」表現へ刷新（`js/data.js`, `js/ui.js`）。
## Ver.0.71 (2026-12-16)
- **女土駅の国鉄型配線（2面3線・中線折返し／上り待避共用）への改修 ＆ 汎用中線対応**:
  - 複線段の軌道座標へ中線 `mid`（`row_main_2.tracksY.mid = 464` 等）を追加し、`layout.centerSiding` による上下両渡り中線・ホーム配置（`jnr_2p3t_up_island`）・軌道ハイライト・列車Y追従描画をデータ駆動で実装（`js/network.js`, `js/renderer.js`）。
  - 女土駅の配線を従来の下り外側待避＋単渡りから国鉄型配線へ変更し、上りは中線待避可・下りは待避不可（`sidingDirs: ['up']`）として設定。
  - 女土中線を用いた上下線打切り折返し（`turnback.type = 'center_siding'`, `minDelayMin: 25`, `allowedTypes: ['local', 'rapid']`, `allowNonStopTrains: true`, `sharesTrackWithSiding: true`）を実装。各停・快速の遅延 25 分以上のみ対象とし、通過列車（快速）は臨時停車扱い（見送り時は停車扱い・混雑緩和なし）で折り返し可能、上り待避と中線待機が競合する場合は排他制御するよう調整（`js/sim.js`, `js/ui.js`）。
## Ver.0.70 (2026-12-16)
- **経路変更対象への特急追加・別窓表示中の速度レバー操作・トップ画面UI調整**:
  - 複々線区間（洛条〜栗江）における経路変更対象（支障列車側・後続迂回列車側の双方）へ **特急（`express`）** を追加（`js/sim.js`: `isQuadRerouteEligibleType`）。
  - `.console-area`（`z-index: 58`）を `#modal-decision`（`.overlay.decision-overlay`, `z-index: 55`）より前面へ配置し、運行指示別窓の表示中でも画面右下の速度レバー（一時停止〜8x）をそのまま操作可能に調整（`styles.css`）。
  - トップ画面の開始ボタン表記を「**業務開始！**」へ変更し、`#btn-start-game` 以外の各ボタン（運行モード・ダイヤ状況・下段3ボタン・ミュート・テーマ切替）の角Rを弱く調整（`4px` / `3px`）。また下段3ボタンのグリッドを `repeat(3, minmax(0, 1fr))` による完全均等割へ変更（`index.html`, `styles.css`, `js/data.js`）。
## Ver.0.69 (2026-12-16)
- **路線図・ゲーム盤面の表記変更**:
  - 路線図モーダルおよび SVG の表記を「江西電鉄 路線図」→「**江西エリア 路線図**」、「江西本線」→「**本線**」、「夕方 洛条方面直通（夕方本線直通）」→「**一部列車は本線直通**」へ変更（`index.html`, `js/ui.js`）。
  - ゲーム盤面左側の支線ゾーン表記を「支線」→「**津家線**」へ変更（`js/network.js`）。
- **最下段事象時の別窓干渉回避**:
  - 別窓（`#modal-decision`）の表示位置を下端固定のまま維持し、`clampSvgViewBox()` にズーム時の下部余白許容を追加して `zoomToStation()` で駅位置を拡大域の上寄りへ寄せることで、最下段（稲肥〜舞原）の盤面が別窓より上側に収まるよう改善（`js/renderer.js`）。
- **支線接続ルール・上り終電接続・時刻表・お客様の声の調整**:
  - 本線から津家線への直通列車（`isThroughService`）では遅延時（+4.5分以上）の接続判断モーダルを出さず、自動接続待ち範囲内（+4分まで）のみで接続待機するよう調整（`js/sim.js`）。
  - 栗江での遅延時上り支線接続待ちを、**上り終電（上り各停 `2302L`）** に限り復活（`CONNECTION_RULES`: `kurie_up_last_tsuka_to_local`、`js/data.js`）。
  - ポケット時刻表の上り快速の停車駅欄末尾に「**（以降の停車駅は省略）**」を追加（`js/data.js`）。
  - リザルト「お客様の声」で対になる項目（接続した／しない等）に `exclusiveGroup` を設け、同一回で同時に表示されないよう抑止（`js/data.js`, `js/ui.js`）。
## Ver.0.68 (2026-12-16)
- **複々線区間（洛条〜栗江）の渡り線追加 ＆ 運行判断「経路変更」の実装**:
  - `QUAD_CROSSOVERS`（`js/network.js`）として、洛条〜川科（上り緩→急）、川科東（下り急→緩）、是非東（下り緩→急・上り急→緩）、南栗江東（上り緩→急・既設下り緩→急）の渡り線を追加し、`BOARD_GEOM`・盤面描画・通過経路ハイライト（`activeQuadCrossovers`）および列車移動軌跡（`computeTrackYOnRow`）を統一データ駆動で実装（`js/network.js`, `js/renderer.js`）。
  - 複々線区間（洛条〜栗江）内で快速列車が単独支障（`state === 'incident'`）し、後続快速が渡り線経由で支障箇所を迂回できる経路が確保可能な場合に限定して運行判断「**経路変更**」を提示し、承認時は各駅停車と同じ緩行線を経由して走行・追抜き可能とする機構を実装（`js/sim.js`, `js/ui.js`）。
## Ver.0.67 (2026-12-16)
- **路線図の簡素化・トップ画面ボタン変更・ヘッダー窓枠の横幅 1.5 倍拡大**:
  - 路線図（`#modal-routemap`）から特急線の描画・凡例表示・`△` 記号を外して快速・各停・津家線のシンプル表示とし、欄外脚注を「※この他にも特急列車の運行があります」へ変更（`index.html`, `js/ui.js`）。
  - トップ画面の「時刻表」ボタン表記を「**時刻表・路線図**」へ変更（ゲーム内ヘッダーは「時刻表」維持、`index.html`, `styles.css`）。
  - ヘッダーの天気・時間帯窓枠（`.sky-window`）を横幅 1.5 倍（通常 `132px` / モバイル `96px`、`viewBox="0 0 144 32"`）へ拡大（`styles.css`, `js/ui.js`）。
- **支線接続待ちの下り限定化 ＆ 臨時停車判定の改善**:
  - `CONNECTION_RULES` から上り支線接続（`kurie_up_tsuka_to_rapid`）を削除し、支線との接続待ちを下りのみ発生させるよう変更（`js/data.js`）。
  - `checkPassGapAhead()` を改修し、抑止されていない先行各停が 2 本以上存在する場合や先発の非抑止各停が通過空白駅の手前を走行中の場合、ならびに次境界駅（馬州等）以遠を栗江時点で誤先読みするケースでは臨時停車の選択肢を出さないよう抑制（`js/sim.js`, `js/ui.js`）。
## Ver.0.66 (2026-12-16)
- **川科駅・彦江駅での間隔調整発生を抑止**:
  - `STATIONS_LIST` 定義の `kawakami`（川科）および `hikoe`（彦江）へ `allowHeadway: false` を設定し、`updateSim` の間隔調整判定から除外（`js/network.js`, `js/sim.js`）。
- **乗務員コメント「貴重な睡眠時間が……」の時間帯条件見直し**:
  - 累積遅延のうち 20:00 以降の発生分を `game.stats.cumDelayAfter20`（20:00 以前は `cumDelayBefore20`）として記録し、「貴重な睡眠時間が……」は **夜 20:00 以降の遅延（51分以上）のみ** で選出されるよう変更。20:00 より前に大きな遅延が発生した場合は「食事を取るタイミングがない……」等の別コメントが適用されるよう調整（`js/sim.js`, `js/ui.js`）。
## Ver.0.65 (2026-12-16)
- **トップ画面改修（D&D 対応・中央揃え・Tip 化・ゲーム紹介別窓・注記追加）**:
  - トップ画面の「リプレイ再生(.gz)」ボタンおよびスタートカード上への `.gz`／`.json` ドラッグ＆ドロップ読み込みに対応（`index.html`, `styles.css`, `js/ui.js`, `js/app.js`）。
  - 「運行モード」「本日のダイヤ状況」見出しおよび選択カード・ボタン内のテキストを中央揃えへ統一し、ダイヤ状況の説明文をホバー Tip（`title` 属性）へ移行して表示内容を刷新（`index.html`, `styles.css`, `js/data.js`）。
  - トップ最下段に「このゲームについて」別窓（`#modal-about`：作品情報、データ・AI・Web Audio API 注記、オリジナルキャラクター「憂谷（うや）さん」紹介、架空鉄道注記）および目立つ架空路線・架空駅名の免責表示を追加（`index.html`, `styles.css`, `js/ui.js`, `js/app.js`）。
## Ver.0.64 (2026-12-16)
- **PC リプレイ画面の横幅フル拡大 ＆「結果へ戻る」ボタンの大型化**:
  - PC ワイド画面（`min-width: 960px`）のリプレイ表示時（`#app.is-replay`）に `max-width: 960px` 制限を解除して画面横幅目一杯へ表示を拡げられるよう改善（`styles.css`）。
  - PC リプレイ時の「結果へ戻る」ボタン（`.replay-exit-btn`）を独立した 1 行・全幅（高さ `36px`）で大きく見やすく配置し、その直下に操作ボタン・シークバー・倍率・時刻を 1 行に収容（`styles.css`）。
- **終電データ管理・紫色「終電」吹き出し・途中駅打ち切り除外**:
  - 下り `24:13` 発・馬洲行を **`24:17` 発・各停馬洲行** へ時刻変更し、**洛条下り `23:33` 各停舞原 / `24:17` 各停馬洲** および **舞原上り `22:12` 快速西朱石 / `23:00` 各停洛条** の 4 本をデータ上で `isLastTrain: true` として管理（`js/data.js`, `js/sim.js`）。
  - `isLastTrain` の列車には盤面およびリプレイ上で紫色の「**終電**」吹き出し（`#7c3aed`）を表示し、大幅遅延時でも途中駅の打ち切り折返し選択肢を出さないよう制御（`js/renderer.js`, `js/sim.js`, `js/ui.js`）。
## Ver.0.63 (2026-12-16)
- **時刻表ページに一般旅客案内様式の「路線図」別窓を追加**:
  - 主要駅ポケット時刻表（`#modal-timetable`）右上に「**路線図**」ボタンを追加し、江西本線（洛条〜舞原：特急・快速・各停）および津家線（栗江〜津家）の停車駅・乗換・夕方直通・他エリア直通方面を一般旅客案内向けの図式で表示する別窓モーダル（`#modal-routemap`）を実装（`index.html`, `styles.css`, `js/ui.js`, `js/app.js`）。
- **指令ガイドと路線・設備タブを統合・刷新**:
  - ヘルプモーダル内の「指令方針」と「路線・設備」タブを「**指令ガイド**」タブへ統合し、基本ルール・運行判断・路線種別・主な駅設備をシンプルに整理（`index.html`, `styles.css`, `js/ui.js`）。
- **称号文言の整理**:
  - `魔の一日を生き延びた者` の説明文から `（※唯一難易度指定の例外称号）` の注記を削除（`js/data.js`）。
## Ver.0.62 (2026-12-16)
- **リプレイ盤面の任意箇所拡大（虫眼鏡アイコン）＆ ドラッグパン機能を追加**:
  - リプレイ中（`#app.is-replay`）の盤面右上へ虫眼鏡アイコンボタン（`#replay-zoom-btn`）を追加し、PC ワイド画面（`min-width: 960px`）では一回り大きく視認しやすいボタンで表示（`index.html`, `styles.css`）。
  - 虫眼鏡アイコンで選択モードに入って盤面上の任意の箇所をクリックするとその座標を中心に滑らか拡大し、拡大中は盤面のドラッグパン移動・別箇所クリック再移動・ホイール拡大縮小・虫眼鏡ボタンでの全体復帰に対応（`js/renderer.js`, `js/ui.js`）。
- **馬洲打ち切り折返し出庫時の「洛条行」誤表示バグを修正**:
  - 折返し出庫開始（`pocketPhase = 'exiting'`）時に `t.dir` のみ反転し `t.end` が完了時まで更新されていなかったため、出庫中の `1.5分` 間だけ旧終点の「洛条行」と表示されていた問題を解消し、出庫開始と同時に `t.end = t.pocketReleaseEnd` を反映するよう修正（`js/sim.js`）。
## Ver.0.61 (2026-12-16)
- **圧縮 JSON リプレイ入出力機能 ＆ ボタン配置変更・指示別窓の位置調整**:
  - リザルト画面の「称号図鑑」ボタンを削除し、同位置に「**リプレイ出力(.gz)**」ボタンを配置（`CompressionStream('gzip')` による圧縮 JSON 形式でエクスポート、`index.html`, `js/ui.js`）。
  - トップ画面の「時刻表」右隣に「**リプレイ再生(.gz)**」ボタンを追加し、保存した圧縮 JSON／JSON リプレイを読み込んで即座にリプレイ再生できるよう実装（終了後はリザルト再現表示も可能、`index.html`, `styles.css`, `js/ui.js`）。
  - 運行判断別窓（`#modal-decision`）の下側余白を引き上げ（`padding-bottom: 88px`）、画面下部の進行速度バー（`.speed-console`／`.console-area`）と重ならず干渉しない配置へ調整（`styles.css`）。
## Ver.0.60 (2026-12-16)
- **馬洲駅始発の全便車庫出庫化 ＆ 遅延集中時の割り込み防止ゲート実装**:
  - 馬洲駅を始発とする全定期列車について、ホーム上への直接生成を廃止し、発車約2分前（`DEPOT_EXIT_LEAD_MIN = 2.0`）から馬洲車庫の出庫経路（`pocketPhase = 'exiting'`, `getTurnbackPolyline('mashu', ..., 'exit', ...)`）を通ってホームへ据え付けるよう統一（`js/sim.js`）。
  - 馬洲車庫からの出庫審査 `evaluateMashuDepotExit` を実装し、①車庫引込線での他列車入出庫中およびホーム上の入庫直前列車（入庫優先）、②上り進入直前／下り発車直後の東側シーサース分岐占有、③種別群を問わない物理2線（`main` / `siding`）双方の占有・進入予約済み状態を検知して、混雑・遅延集中時は空きが生じるまで車庫内で出庫待機するよう修正（`js/sim.js`）。
  - 空いている側の番線を出庫時に事前確定（`stationTracks.mashu`・`decidedTrack.mashu`）し、後から進入する列車側の動的番線選択（`chooseDynamicTrackAtStation`）も出庫中列車の予約を尊重するよう連動（`js/sim.js`）。
## Ver.0.59 (2026-12-16)
- **リプレイ画面の PC ワイドレイアウト対応 ＆ 属性フィルタ追加**:
  - 横幅の広い画面（`min-width: 960px`）でリプレイ画面を開いた際、運行盤面（左）と並べてリプレイ操作・ログパネルを右側へ大きく配置するよう変更（`styles.css`）。
  - 右側配置時は右下のタイムライン枠（`#replay-events-pane`）が右パネル全体の `3/4`（75%以上）を占める縦サイズへ拡大し、多数のイベントを俯瞰しやすく改善（`styles.css`）。
  - リプレイ出来事タイムラインへ属性別フィルタバー（`すべて`／`判断`／`支障`／`車障`／`流入`／`接続`／`運休`／`時刻`）を追加し、一覧表示・タイムラインピン・`⏮`／`⏭` イベント移動を属性単位で絞り込めるよう実装（`index.html`, `styles.css`, `js/ui.js`）。
## Ver.0.58 (2026-12-16)
- **リザルト画面上右へ「終電終着時刻（ゲーム終了時刻）・到着遅れ分数」を追加**:
  - リザルト上部を2カラム構成（`.res-top-grid`）へ変更し、右上ボックス（`#res-finish-box`）に終電の終着時刻（`#res-finish-time`）および所定終着時刻との差による遅れ分数（`#res-finish-delay`：`+0分（定時到着）`／`+X分遅れ`）を表示（`index.html`, `styles.css`, `js/ui.js`）。
  - 左上側の称号エリア（`.res-trophy`）は右側の終了時刻カードに合わせて縦幅を拡げ、説明文を含めて視認しやすくレイアウト調整（`styles.css`）。
## Ver.0.57 (2026-12-16)
- **「架線に飛来物」の発生難易度を調整**:
  - 雨天設定の「魔の一日」では飛来物が飛びにくい状況を反映し、`overhead_object`（架線に飛来物）の発生対象を `difficulties: ['busy']` として「忙しい一日」のみで発生するよう変更（`js/data.js`）。
- **リザルト・リプレイ画面の BGM 仕様を追加**:
  - リザルト画面（`result`）ではトップ画面と同じ 96 BPM 曲（`imp_neon_grid_protocol_96`）を再生するよう変更（`js/sound.js`, `js/ui.js`）。
  - リプレイ画面（`replay`）では「魔の一日」と同じ 134 BPM 曲（`three_b_six`）を音量半分（`bgmDuckFactor = 0.5`）で再生し、リザルト復帰時は通常のトップ／リザルト BGM へ戻るよう実装（`js/sound.js`, `js/ui.js`）。
## Ver.0.56 (2026-12-16)
- **「時刻表」表示時の BGM 音量自動半減**:
  - ポケット時刻表モーダル（`#modal-timetable`）を開いている間も、「全体を見る」と同様に BGM 実再生音量を自動的に半分（50%）へ下げるよう共通制御（`syncBgmDuckState`）を追加（`js/ui.js`）。
  - 「時刻表」と「全体を見る」のどちらかが開いている間は減衰を維持し、閉じた時点で設定音量へ復帰する。
## Ver.0.55 (2026-12-16)
- **運行判断・BGMまわりの操作性調整と密集整理判定の修正**:
  - **運行間隔調整の種別限定**：`headway`（運行間隔調整）の選択肢を各駅停車（`local`）のみに限定し、快速・特急など各駅停車以外の列車では発生しないよう修正（`js/sim.js`）。
  - **臨時待避の軽微遅延除外**：対象列車・後続優等列車ともに遅延3分以下の場合は「臨時待避」の選択肢を出さず、ダイヤ通り自動で進行するよう変更（`js/sim.js`）。
  - **密集整理の定時誤発火を修正**：川科駅などで上下の定時列車4本が重なった際に「遅延 0本」でも密集整理ダイアログが表示される不具合を修正し、周辺3本以上かつうち遅延・抑止が2本以上ある場合のみ発火するよう変更（`js/ui.js`）。
  - **「全体を見る」時の BGM 自動半減**：運行判断モーダルから「全体を見る」を選択している間は BGM 再生音量を自動的に半分（50%）へ下げ、「拡大へ戻る」や判断確定・終了時に元の設定音量へ復帰するよう実装（`js/sound.js`, `js/ui.js`）。
## Ver.0.54 (2026-12-16)
- **密集時の「おまかせ／個別に指示」自動整理選択 ＆ 対象列車ハイライト（案2-A）**:
  - 運行判断（待避・接続・打切り・間隔調整等）の発生時、判断対象駅周辺（前後6分圏内）に列車が密集している場合、通常の個別判断ダイアログを開く前に「**列車が密集しています**」モーダルを表示し、左「**個別に指示**」／右「**おまかせ**」を選べるように実装（`js/ui.js`, `js/sim.js`）。
  - 「おまかせ」を選択すると、遅延状況・接続状態・待避可否に応じた最適手配を自動実行すると同時に、該当駅周辺で約8分間の「おまかせ整理モード」を有効化し、後続の密集整理判断も無線ログ付きで自動処理（`js/ui.js`）。
  - 運行判断の表示中、対象となる列車のみを最前面・不透明度100%＋強調枠付きで表示し、それ以外の列車・吹き出し・在線赤点灯を半透過（`opacity: 0.24`）で背面へ下げることで視認性を向上（案2-A、`js/renderer.js`）。
## Ver.0.53 (2026-12-16)
- **車両トラブル等による前方滞留時の「駅ホーム自動抑止」を実装（案3）**:
  - 車両点検・ドア点検・車内清掃・急病人救護などの長期停車（`incident`）や前方閉塞（`blocked` / `connWait` / 抑止連鎖）が先方駅・駅間に発生している場合、後続列車が駅間途中まで進んで数珠つなぎ停車しないよう、手前の停車駅ホーム上で自動的に発車抑止して吹き出し「**抑止！**」を表示する仕組みを追加（`js/sim.js`）。
  - 複々線区間での種別線群分離（緩行線支障時に優等線を止めない）、優等列車での通過駅回避（次の停車駅基準で先読み）、および馬州・待避駅での空き番線収容をすべて考慮し、トラブル解消後は先頭から順に自動解放・発車するよう実装。
## Ver.0.52 (2026-12-16)
- **ヘッダー 2 段構成化 ＆ 空窓センター配置**:
  - ヘッダー 1 段目の中央へ空窓（`#hud-sky-window`）を配置し、左にタイトル・モード／難易度バッジ、右に時刻表・ヘルプ・時計を配置（`index.html`, `styles.css`）。
  - ヘッダー 2 段目を新設し、`積算遅延` と、1 つの枠内へ統合した `ウヤ / 車両支障など / 路線支障など / 他エリアからの遅れ波及`（`.sys-count-box`）を配置（`index.html`, `styles.css`）。
- **運行判断「全体を見る」時の透過率バランス調整**:
  - `拡大へ戻る` ボタン（`#dec-zoom-btn`）の透過率は従来の `0.45` を維持しつつ、モーダル背景・枠・本文・選択肢の透過率をさらに引き上げて（`opacity: 0.16`／半透明枠）全体盤面を視認しやすく調整（`styles.css`）。
- **後続車両系トラブル停止中の臨時待避抑止**:
  - 後続の上位列車が車内清掃・急病人救護・ドア点検・車両点検（`state === 'incident'`）で停止している場合、先行列車へ臨時待避判断を出さず自列車判断で先行発車させ、既に待避待機中でも自動解除して発車するよう修正（`js/sim.js`）。
## Ver.0.51 (2026-12-16)
- **称号システムを 30 個へゼロベース刷新（共通 15 ＋ ガッツリ限定 15）**:
  - 従来の称号互換を廃止（`kosei_trophies_v4`）し、現行の複々線・津家線・車庫／引上げ線・全運転整理手段・車両運用・ガッツリ通し運行に対応した全 30 個へ再設計（`js/data.js`, `js/sim.js`, `js/ui.js`, `js/app.js`）。
  - リザルト画面上部に代表 1 個を表示しつつ、条件を満たした称号はすべて図鑑へ同時解除されるよう変更（魔モード完走の例外 1 個を除き、特定難易度で取得不可となる制限を排除）。
- **リザルト画面の現場・お客様の声を全刷新（1 行短文・称号連動）**:
  - 現場 4 部門（駅 5 種・乗務員 5 種・車両運用 6 種・保線 6 種）の台詞と終電・累計遅延・車両ズレ閾値を全面改定し、お客様の声は SNS 風表現 15 種を含む計 54 種のカタログ（すべて「津家線」表記統一・1 行収容）から獲得称号と運行結果に応じて 3 件を選出するよう刷新（`js/data.js`, `js/ui.js`）。
## Ver.0.50 (2026-12-16)
- **トップ画面（`#modal-start`）の右上アイコン拡大 ＆ BGM音量・テーマ切替の横並び整理**:
  - トップ画面右上のキャラアイコン枠（`.start-chara-frame`）を `84×84px`（狭幅 `68×68px`）へ拡大（`styles.css`, `index.html`）。
  - BGM音量コントロール枠（`.start-vol-row`）を左半分とし、右側にダーク／ライト切替スイッチ（`.theme-seg`）を並べる `.start-settings-row` へ移動・配置（`index.html`, `styles.css`）。
- **リザルト画面（`#modal-result`）の文字サイズ拡大 ＆ 最下部「（参考情報）積算遅延XXXX分」追加**:
  - 称号・事象サマリー・現場／お客様の声チャット・操作ボタンの文字サイズを一回り拡大して視認性を向上（`styles.css`）。
  - 最下部に遅延分数に応じて色変化しない固定色の小文字表記 `（参考情報）積算遅延XXXX分`（`#res-cum-ref`）を追加（`index.html`, `styles.css`, `js/ui.js`）。
## Ver.0.49 (2026-12-15)
- **馬州駅などの同一駅・同方向接続待ちで各停が先行発車してしまう不具合を修正（案A）**:
  - 上り「各停・洛条行 → 快速・姫市行」などの同駅・同方向接続において、到着側各停の停車時分（`0.5分`）が優等側の乗換待機（`0.8分`）より先に終了し、別番線在線同士が時隔閉塞で別線扱いされることで各停が快速より先に発車してしまう不具合を解消（`js/sim.js`）。
  - 同一駅・同方向で先へ続行する下位列車から優等列車への乗継が成立した場合、追加の確認モーダルなしで自動的に乗継先の優等列車を先行発車させる連動待避（`syncConnectionYieldAtStation` / `connYieldAuto`）を追加し、優等側トラブル（`incident`）時の自動解除ガードも実装。
## Ver.0.48 (2026-12-15)
- **BGM エンジン＆場面／難易度別 BGM 実装 ＆ トップ画面音量調整追加**:
  - `js/bgm/` 配下へ `game-bgm-engine.js` および 3曲（`bgm_96bpm.js`, `bgm_116bpm_a.js`, `bgm_134bpm.js`）を配置し、`index.html` に非 ESM 構成のまま組み込み（`bgm_96bpm.js` のID重複を `imp_neon_grid_protocol_96` へ整理）。
  - トップ画面（`#modal-start`）では `96 BPM`、ゲーム中は `116 BPM`、難易度「魔の一日（`cursed`）」のゲーム中のみ `134 BPM` を自動選択して再生するよう実装（`js/sound.js`, `js/app.js`, `js/ui.js`）。
  - 画面遷移時およびゲーム終了時（`finishGame()`）に音がぶつ切りにならないよう、旧プレーヤーを独立グラフのまま滑らかに減衰停止する `fadeOutAndStop()` と開始フェードインを `GameBgmPlayer` / `sound.js` に実装。
  - トップ画面に `BGM音量` スライダーおよびミュートトグルボタン（`localStorage` 永続化対応）を追加（`index.html`, `styles.css`, `js/data.js`, `js/sound.js`）。
## Ver.0.47 (2026-12-15)
- **指令キャラアイコンの正式画像差し替え・遅延度別ランダム表示 ＆ トップ画面右上表示**:
  - `DECISION_PORTRAITS` の参照先を `assets/chara_a.webp`〜`assets/chara_d.webp` へ変更し、軽度遅延時（`+15分` 未満の通常／警戒時）は `chara_a` / `chara_b` からランダム表示、重度遅延時（`+15分` 以上・打ち切り・待避不能時）は `chara_c` / `chara_d` からランダム表示するよう更新（`js/data.js`, `js/ui.js`）。
  - トップ画面（`#modal-start`）の上右に `assets/chara_a.webp` の指令キャラアイコン枠を追加し、ダーク／ライトモード双方で違和感なく視認できるようスタイルを調整（`index.html`, `styles.css`）。
## Ver.0.46 (2026-12-15)
- **リザルト画面（`#modal-result`）の1画面収容・LINE風トーク刷新**:
  - リザルト画面上の `積算遅延 ○分` 強調を撤廃し、4項目（`車両` / `路線` / `他線` / `ウヤ`）の1行サマリーと発生事象・運転整理チップのみを淡々と表示する業務日報ブロックへ刷新（`index.html`, `styles.css`, `js/sim.js`, `js/ui.js`）。
  - 現場4部門（駅・乗務員・車両運用・保線）とお客様の声（最大3件）を1つの LINE風トーク枠内へ統合表示し、コード描画SVGアバター＋左しっぽ吹き出し＋操作ボタン2×2グリッドによりスマホ縦画面でも1画面で収まるよう再設計（`index.html`, `styles.css`, `js/ui.js`）。
  - 「現場からの報告」「お客様の声」見出しの囲い（ピル枠）を排し、お客様の声は属性表記なしで間隔を詰めて表示するよう調整。
## Ver.0.45 (2026-12-15)
- **運行判断モーダルのアイコン位置を右側へ変更**:
  - `#modal-decision` 上段の情報カラム（左）と指令キャラアイコン枠（右）を左右入れ替え、関連コメントおよび `AGENTS.md` の記述を更新（`index.html`, `styles.css`, `AGENTS.md`）。
## Ver.0.44 (2026-12-15)
- **運行判断モーダル（`#modal-decision`）レイアウト刷新 ＆ 指令キャラアイコン対応**:
  - 左カラムに指令キャラアイコン枠（`104×104px`・スマホ `82×82px`、`DECISION_PORTRAITS` による `320×320px` `.webp` 差分＋自動フォールバック）、右カラム上段に「駅名＋赤地白字バッジ（案A仕様）＋全体を見るボタン」、下部に列車チップ図解＋最小限の対比凡例を配置する案B構成へ刷新し、冗長なコメント／セリフ文を全廃（`index.html`, `styles.css`, `js/data.js`, `js/ui.js`）。
  - `#modal-decision .tb-card` および配下全要素の角Rを意図的仕様として撤廃（`border-radius: 0 !important`）し、`index.html`・`styles.css`・`AGENTS.md` に保守仕様として明記。
  - 仮アイコン画像 `assets/portraits/commander_normal.webp`（`320×320px`）を追加。
## Ver.0.43 (2026-12-15)
- **回送列車（栗江 21:40発・洛条行）の追加**:
  - 列車種別 `deadhead`（回送・表示色グレー `#6b7280`・快速基準運行・途中駅原則通過・乗客扱いなし）を追加し、洛条 `21:06` 発特急・栗江行からの折り返し充当（`fleetGroup: 'express'`）として栗江 `21:40` 発 洛条行を設定（`js/data.js`, `js/sim.js`）。
  - お客さんが乗れない回送列車をポケット時刻表の掲載対象外とし、その旨の仕様コメントを付与（`js/data.js`）。
## Ver.0.42 (2026-12-15)
- **折り返し車両充当（編成プール） ＆ 長時間不通時の自動運休（ウヤ）整理を実装**:
  - 各始発・終着駅へデータ駆動の車両運用ポリシー（`fleetPolicy`）を導入し、**厳密折返し駅**（津家・南瑞口・栗江(支)・舞原・栗江）・**車庫／留置在庫プール駅**（馬州・洛条各停）・**別エリア直通進入**（洛条下り快速/特急・舞原上り特急）の3類型で始発列車の供給を管理するよう刷新（`js/network.js`, `js/data.js`, `js/sim.js`）。
  - 終着列車（および馬州車庫入庫完了列車）を運用群（`branch_local` / `local` / `rapid`）ごとの折返しプールへ自動投入し、抜粋モード途中開始時の初期待機編成および夕ラッシュ増発枠（`scheduledInjections`）をマスターダイヤから自動算出。長時間不通時に始発列車が無限に湧いて線内を埋め尽くす現象を構造的に解消（`js/sim.js`）。
  - 車両未着または始発駅・第1区間抑止で発車できない未発車スジ（`pendingDepartures`）が同駅・同方向・同運用群の次便時刻を跨いだ場合、自動的に **運休（ウヤ）** 整理して無線ログ・リプレイへ記録する仕様を追加。打ち切り折返しや運休連鎖による終電ソフトロックを防ぐ到着見込みなし自動運休セーフティネットも実装（`js/sim.js`, `js/ui.js`, `js/app.js`）。
  - 盤面上の余計な折返し待ちラベルは表示せず、スッキリした盤面視認性を維持。
- **運休本数（ウヤ）カウント ＆ ヘッダー／リザルト／リプレイ表示を追加**:
  - ヘッダーに **「ウヤ」（ツールチップ：`運休した列車`）** 表示（`#hud-cancelled`）を追加し、リザルトおよびリプレイのフレーム・統計バー・タイムライン（`運休` タグ）とも連動（`index.html`, `styles.css`, `js/ui.js`, `js/sim.js`）。
## Ver.0.41 (2026-12-15)
- **運行シミュレーション・閉塞・ダイヤ制御の不具合を全面修正**:
  - **遅延回復時の早発バグを修正**: +1分以上遅延して停車時分を短縮する際や単独列車トラブル（`incident`）完了時に、所定発車時刻（`schedDep`）より早く発車してしまう不具合を解消（`js/sim.js`）。
  - **馬州駅発車時の閉塞・時隔違反 ＆ 栗江複々線進入の干渉を修正**: 動的番線駅での別番線分離を「停車中・進入中」に限定して出口合流部での `MIN_HEADWAY` 違反を解消し、複々線走行中の優等列車が栗江以遠の先行各停で不要に停止しないよう整理（`js/sim.js`）。
  - **所定ダイヤの定期待避（`scheduledSidings`）導入 ＆ 無事故遅延ゼロ化**: 夕方延長下り各停の馬州待避、夕方延長上り各停の女土定期待避、`18:23` 上り特急に対する `18:16` 各停の河師定期待避および `18:48` 馬州始発各停の発車調整、`19:51` 下り特急の馬州待避、`23:10` 下り快速の栗江待避を整備し、トラブルゼロ時の全時間帯遅延・不要待避判断を完全に解消（`js/data.js`, `js/sim.js`）。
  - **快速臨時停車判断の修復**: `lastPassMin` を上下方向別に分離し、旅客列車が実際に停車した駅のみ更新するよう修正（`js/sim.js`）。
  - **通過駅での間隔調整・旅客起因トラブル抑止**: 間隔調整（`headway`）および車内清掃・急病人救護・ドア点検は当該列車の停車駅でのみ発生させ、複々線の外側ホームのみ駅（是非・瀬萱島）での優等線停車トラブルも除外（`js/sim.js`）。
  - **打ち切り折返し・遅延計上・遅延流入接続・大雨予告の整合性修正**: 折返し時の割当済みスジ重複排除・非始発折返し時の独立 `slotId` 採番・旧片道状態の完全リセット・到着モーダル発火前の混雑軽減＆停車時分計算を修正。`flushTrainDelay()` によりフェーズ切替／打ち切り／待機終了時の積算遅延取りこぼしを解消。遅延流入（`external_delay`）のカウント・リプレイ記録を実進入時へ統一し、`delayedEntries` 待機中のフィーダー列車も接続判断対象に含めた。また大雨予告フェーズ（`warning`）中の混雑倍率上昇および `24:30` 以降の本規制突入を抑止（`js/sim.js`, `js/ui.js`, `js/app.js`）。
- **盤面描画・リプレイ・UI／モバイルレイアウトの不具合を修正**:
  - **馬州車庫の上下別ポリライン ＆ 引き上げ／入庫中列車向きの修正**: 上り列車の馬州車庫入出庫が下り線へワープしていた不具合と、`pocket`/`toDepot` 移動中の列車アイコンが常に左向きになる不具合を修正。待避線発車中の進路開通点灯維持および3桁遅延バッジ幅調整を追加（`js/renderer.js`）。
  - **リプレイの無線時刻ズレ・支障件数不一致・モーダル連動を修正**: `pushRadio` のリプレイ時刻算出を `getNextReplayOrderMin` へ統一し抜粋モードのフェーズ切替ズレを解消。統計バーの支障件数を `getEventSystemCounts().total` と統一し、ヘルプ／時刻表モーダル開閉時の再生一時停止・復帰および終了時の最終HUD復元を追加（`js/ui.js`, `js/app.js`）。
  - **リザルト利用者の声・ヘルプ文言・ポケット時刻表境界・狭幅ヘッダー改善**: 栗江接続待ち時に馬州と誤表示されていた利用者の声を駅別に分岐し、ヘルプへ特急（橙）を追記。ポケット時刻表の25時丸め境界ガード、`gameLoop` 多重起動防止、および幅 `560px` 以下でのヘッダー2段折り返し対応を実装（`js/ui.js`, `js/data.js`, `js/app.js`, `styles.css`）。
## Ver.0.40 (2026-12-15)
- **ポケット時刻表のツールチップ詳細を削除**:
  - 各発車時刻ボタン（`.tt-chip`）の冗長な `title` ツールチップを削除し、時刻タップ時の欄外詳細表示（`#tt-detail`）のみに統一（`js/ui.js`）。
## Ver.0.39 (2026-12-15)
- **ヘッダーのテーマ切替廃止 ＆ 時刻右上拡大配置**:
  - ダーク／ライト切替をスタート画面のみとし、プレイ画面ヘッダーの `#btn-theme` ボタンを削除（`index.html`, `js/ui.js`）。
  - 時刻表示（`#hud-time`）をヘッダー右上に移動し、フォントを一回り大きく（`21px`）表示するよう変更（`index.html`, `styles.css`）。
- **空窓バナー（8パターン静止画）の追加**:
  - 文字による「昼」等の時間帯表示（`#hud-phase`）を廃止し、コード描画の小型長方形空窓（`#hud-sky-window`）を追加（`js/data.js`, `js/ui.js`, `index.html`, `styles.css`）。
  - 時間帯（`昼→夕方→夜→深夜`）と天気（通常 `晴れ` ／ `魔の一日` 時 `雨`）の計8パターンの静止画背景を切り替え表示するよう実装。
## Ver.0.38 (2026-12-15)
- **ヘッダーの積算遅延色固定 ＆ 系統別支障発生回数表示（ヘッダー／リザルト）**:
  - ヘッダーの「積算遅延」が遅延分数に応じて色変化しないよう固定表示に変更（`styles.css`, `js/ui.js`）。
  - 支障事象を3系統（`車両・車内系` / `路線・設備系` / `他線・接続系`）で集計する `EVENT_SYSTEMS` / `getEventSystemCounts` を追加し、ヘッダー（`#hud-sys-counts`）とリザルト画面（`#res-sys-counts`）に表示（`js/data.js`, `js/ui.js`, `js/sim.js`, `index.html`, `styles.css`）。
- **列車起因・接触型支障の発生条件改善**:
  - `動物との接触`（走行中列車がいる区間のみ）、`線路内に人転落`（停車・発着・接近列車がある駅のみ）、`踏切安全確認`（走行中・接近中列車がある区間のみ）に列車存在条件（`requireTrainPresence`）を適用し、無人の空駅・空区間では発生しないよう調整（`js/data.js`, `js/sim.js`）。
## Ver.0.37 (2026-12-15)
- **ヘッダーのモード・難易度表示 ＆ トップ画面バージョン表示**:
  - ヘッダー上部（`#hud-mode-diff`）に現在選択中／プレイ中のモード・難易度名（例: `手軽に・普通の一日`）を表示し、魔の一日はアクセント配色となるよう追加（`index.html`, `styles.css`, `js/ui.js`, `js/app.js`）。
  - トップ画面左上（`#start-version`）にゲームのバージョン表記（`APP_VERSION` 連動）を小さく表示（`index.html`, `styles.css`, `js/app.js`）。
- **難易度期待値のスケーリング調整**:
  - `魔の一日` の発生率を従来の `0.8倍`（`rate: 0.8, incidentRate: 0.8`）へ引き下げ、それを基準に `忙しい一日`（`0.4`）・`普通の一日`（`0.2`）・`平和な一日`（`rate: 0.1, incidentRate: 0.05`）を段階調整（`js/data.js`, `index.html`）。
- **勤務終了後リプレイ機能の追加**:
  - 運行中の盤面スナップショット・無線履歴・イベント／運行判断履歴を記録し、結果画面の「リプレイでこの周回を振り返る」からシークバー・イベントジャンプ・再生速度切替（`1x〜16x`）付きで盤面アニメーションを再確認できるリプレイビューを追加（`js/sim.js`, `js/renderer.js`, `js/ui.js`, `js/app.js`, `index.html`, `styles.css`）。
## Ver.0.36 (2026-12-15)
- **ポケット時刻表 全駅停車時の停車駅表示改善**:
  - 当該駅から終点までの全駅に停車する場合、欄外選択表示およびツールチップで駅名列挙の代わりに `（終点駅名）までの各駅に停車` と表示するよう変更（`js/data.js`, `js/ui.js`）。
## Ver.0.35 (2026-12-15)
- **運行判断モーダル「全体を見る」時の半透過表示に対応**:
  - 運行判断モーダルで「全体を見る」を選択した際、対象モーダル（`#modal-decision.is-overview`）背景の暗転を解除しつつウィンドウカード（`.tb-card`）を半透過（`opacity: 0.45`）とし、「拡大へ戻る」で元に戻るよう調整（`styles.css`, `js/ui.js`）。
## Ver.0.34 (2026-12-15)
- **深夜帯の下り快速発車時刻を変更**:
  - 洛条 `22:45` 発快速（馬州行）→ `22:51` 発へ変更（`js/data.js`）。
  - 洛条 `23:15` 発快速（馬州行）→ `23:10` 発へ変更（`js/data.js`）。
  - 洛条 `23:45` 発快速（馬州行）→ `23:51` 発へ変更（`js/data.js`）。
## Ver.0.33 (2026-12-15)
- **特急列車（5本）の新設＆オレンジ色表示対応**:
  - 下り洛条発 `19:51` 特急・舞原行（別エリア発／快速停車駅から斗々川通過）、`20:34` 特急・馬州行（別エリア発／快速と同停車駅）、`21:06` 特急・栗江行（別エリア発／快速と同停車駅）、`21:34` 特急・馬州行（別エリア発／快速と同停車駅）、および上り舞原発 `18:23` 特急・輝田行（別エリア発／停車駅：栗江・洛条）を追加（`js/network.js`, `js/data.js`, `js/sim.js`）。
  - 特急のテーマカラーをオレンジ色（`#f97316`）へ変更し、区間走行時分プロファイルを快速準拠（`speedProfile: 'rapid'`）へ設定。`stopStations` による個別停車駅リスト指定にも対応（`js/data.js`, `js/sim.js`）。
- **ポケット時刻表の特急表示＆欄外への停車駅表示を追加**:
  - 特急の時刻表示を「橙地・白字・黒縁」へ変更し、凡例に `橙地白字：特急` を追加（`index.html`, `styles.css`）。
  - 各列車タップ時に、時刻表欄外の詳細欄へ当該駅以降の停車駅一覧（`停車駅：...`）を表示するよう拡張（`js/data.js`, `js/ui.js`）。
## Ver.0.32 (2026-12-15)
- **ポケット時刻表UIの視認性・始発／直通表記を改善**:
  - 快速の発車時刻を「赤地・白字」表示（凡例も「赤地白字：快速」）へ変更（`index.html`, `styles.css`）。
  - 詳細欄およびツールチップにおいて、下り快速は「（別エリアから直通）」、その他の途中駅停車列車は「（○○始発）」と始発駅を表示するよう統一（`js/data.js`, `js/ui.js`）。
- **ダイヤ改正・行先変更・終電整理**:
  - **深夜下り（洛条発）の整理**: 洛条 `23:30` 快速（および `22:32` 以降の全下り快速）の馬州止まり短縮ルールが `s.dir` 未設定で無効化されていた不具合を修正して馬州止まり化。さらに洛条 `23:43` 馬州行を削除、`23:28` 舞原行を `23:33` 発へ変更、`23:58` 舞原行を `23:53` 発・馬州止まりへ変更（`js/data.js`）。
  - **22時台以降上り快速の整理**: 馬州 `22:00`・`22:30` 発快速を削除し、馬州 `22:43` 始発・西朱石行を馬州以降のダイヤそのままに舞原始発（`22:13` 頃発）へ延長（`js/data.js`）。
  - **19:15下り快速の区間縮小＆折り返し連動**: 洛条 `19:15` 快速・馬州行を栗江止まりへ短縮し、折り返し便となる馬州 `20:00` 発上り快速（`2002R`）も栗江 `20:07` 始発へ区間縮小（`js/data.js`）。
  - **快速行先の変更（馬州基準時刻）**: `12:00 / 12:30 / 13:00 / 13:30` を「未来川」行、`19:30 / 19:44 / 21:00` を「忠州赤河」行へ変更。4文字行先「忠州赤河」に合わせて盤面列車バッジのフォントサイズを調整（`js/data.js`, `js/renderer.js`）。
## Ver.0.31 (2026-12-15)
- **主要駅ポケット時刻表モーダルのUI・記載仕様を刷新**:
  - **角R廃止＆常時ライトモードUI**: ダークモード選択中でも時刻表モーダル内は白／薄青基調のライトモードUIで表示し、別窓内のすべての角Rを `border-radius: 0` に統一（`styles.css`）。
  - **紙面時刻表風の地色・枠なし発車時刻**: 各発車時刻の囲み枠を撤廃して行の地色と統一し、偶数時（白 `#ffffff`）／奇数時（薄青 `#eaf3ff`）の交互背景に変更（`styles.css`, `js/ui.js`）。
  - **列車番号の非表示化**: 時刻表およびタップ詳細欄から列車番号表示を削除（`js/data.js`, `js/ui.js`）。
  - **種別・行先・始発凡例の整理**: 種別凡例を `●` から「赤字：快速／青字：各停／緑字：支線・直通」の色文字表現へ変更し、本線下り（舞原行）・本線上り（洛条行）を行先無印化。始発脚注の「無印は途中発」を削除（`index.html`, `js/data.js`, `js/ui.js`）。
  - **馬州下りの「当駅止まり」表示追加 ＆ 下り洛条快速の「始」除外**: 馬州終着便の着時刻を `当駅止` として表示するよう拡張し、洛条以西から直通する下り洛条発の快速には `始` マークを付与しないよう修正（`js/data.js`, `js/ui.js`）。
## Ver.0.30 (2026-12-15)
- **運行モード選択（「手軽に」「ガッツリ」）を実装**:
  - スタート画面に運行モード選択を追加。従来の3部構成（昼・夕・終電）を **「手軽に」**（`split`）、12:00〜終電まで途切れなく完走する通し運行を **「ガッツリ」**（`continuous`）としてプレイ可能にした（全難易度で両モード選択可能）。
  - **「ガッツリ」** モードでは時間帯切替カットインを出さず、シームレスに昼→夕→夜→終電へ進行し、HUDの時間帯バッジや混雑率・ラッシュ条件・イベント判定が時刻に応じて自動遷移する（`js/data.js`, `js/sim.js`, `js/ui.js`, `js/app.js`）。
  - 将来の時間経過演出（窓の外の空色・夜景変化など）を追加しやすいよう、`TIME_BANDS` / `getEnvironmentTimeState()` / `registerTimeVisualHook()` / `syncEnvironmentTimeState()` による時間連動フックと `document.documentElement.dataset.timePhase` / `dataset.timeBand` 同期を整備（`js/data.js`, `js/app.js`）。
- **1日通しマスターダイヤの宣言的再設計（`buildMasterTimetable`）**:
  - 列車時刻表を3層宣言テーブル（`TIMETABLE_HOURLY_RULES`・`TIMETABLE_MODIFIERS`・`TIMETABLE_EXPLICIT_SLOTS`）へ再構築し、増減便・種別追加・区間運転・運転延長をデータ編集だけで完結できる汎用構造へ刷新。
  - 14:00〜17:30 および 19:30〜22:30 の空白時間帯を昼ダイヤベースで補完。津家支線は19:30〜22:00を栗江〜津家の通し運行（`K`）基本とし、22時以降は津家行と南瑞口行を交互に設定する終電移行パターンへ移行（全時間帯で支線交換遅延ゼロを確認済み）。
- **主要駅ポケット時刻表モーダル（「時刻表」）を追加**:
  - スタート画面下部およびプレイ中ヘッダ右上の **「時刻表」** ボタンから、所定ダイヤ（定時運行時）のポケット時刻表を別窓で確認できるように実装（`index.html`, `styles.css`, `js/data.js`, `js/ui.js`）。
  - 対象駅は **洛条・栗江（本線 下り／本線 上り／支線）・馬州（下り／上り）・舞原・南瑞口（下り／上り）・津家**。各列車について **種別・行き先・当駅始発か否か（`始` マーク）** を一覧表示し、タップで詳細と列車番号を確認可能。
## Ver.0.29 (2026-12-15)
- **難易度別イベント制御 ＆ 通しモード（内部値）の支障時間スケーリング基盤を追加**:
  - `DIFFICULTIES` へ難易度レベル（`level: 0..3`）を追加し、イベント単位で `minDifficulty` / `difficulties` / `difficultyRateMult` による発生可否制御を実装（`js/data.js`, `js/sim.js`）。
  - 将来用の「通し（昼〜終電）」モード（`GAME_MODES.continuous`, `playable: false`）を内部定義として追加し、イベント別の通しモード支障時間倍率（`modeDurationScale`）を適用する仕組みを実装（`js/data.js`, `js/sim.js`）。
- **新規運行支障イベント7種を追加＆既存イベントの対象を拡大**:
  - **ドア点検**（本線快速停車駅・4〜7分・普通以上・通し x1.1〜2.0）、**車両点検**（全列車・16〜23分・普通以上・通し x1.2〜3.0）、**線路内に人転落**（本線快速停車駅・13〜23分・忙しい以上・通し x1.1〜1.5）、**動物との接触**（支線の津家〜忍賀／三隈〜足山・16〜23分・忙しい以上・通し x1.2〜3.0）、**信号トラブル**（川科・栗江・馬州・斗々川・南瑞口・16〜23分・忙しい以上・通し x2.0〜5.0）、**架線に飛来物**（全区間・16〜23分・忙しい以上・通し x1.2〜3.0）。
  - **大雨徐行**（魔の一日限定・馬東〜彦江および支線全区間の連続3〜6駅間・20〜30分・所要時間 x2/x3・通し x2.5〜6.0）を実装。発生30分前から「雨規制の可能性」を盤面・無線へ予告し、50%の確率で規制見送り（規制なし）となる2段階制御と複数区間・段またぎハイライト描画に対応（`js/network.js`, `js/data.js`, `js/sim.js`, `js/renderer.js`）。
  - **踏切安全確認**の対象を支線の栗江〜南瑞口へ拡大、**他路線接続待ち**の舞原発を終日発生可能・継続時間3〜8分へ変更、**急病人救護**を起終点駅および無人駅で非発生へ変更し、非常停止・踏切・急病人にも通しモード倍率を設定。
- **全駅の等級定義（主要駅／通常駅／無人駅）を再整理**:
  - 主要駅（洛条・川科・栗江・鶴翼市・彦江・舞原）、無人駅（支線は南瑞口以外すべて・本線は快速通過駅）、通常駅（その他すべて）へ更新（`js/network.js`）。
## Ver.0.28 (2026-12-15)
- **フェーズ移行時に運行判断モーダルが残留する不具合を修正**:
  - 非最終フェーズ終了時刻（`phase.endMin`）到達ステップでの新規判断モーダル抑止（`canOpenDecisionNow`）、`gameLoop()` の `!pendingDecision` ガード、および `advancePhase()` / `finishGame()` / `startGame()` での強制モーダル解除（`dismissDecisionModal`）＋フェーズ遷移トークン保護を実装（`js/sim.js`, `js/ui.js`, `js/app.js`）。
- **アクシデント・トラブル設定の全面データ駆動化（`ACCIDENT_EVENTS` / `DISRUPTION_GROUPS`）**:
  - 車内清掃・急病人救護・他路線遅延流入・非常停止ボタン鳴動・踏切安全確認・終電他路線接続待ちを `js/data.js` の `ACCIDENT_EVENTS` カタログへ一元化。イベント個別の ON/OFF（`enabled` / `setAccidentEventEnabled`）・重み・対象路線・対象方向・対象フェーズ・継続時間・延長確率（`dt` 非依存の1回判定）を宣言的に管理可能とした。
  - `js/network.js` に汎用対象フィルタ（`isTargetEligibleForEvent`, `getCandidateStationsForEvent`, `getCandidateSegmentsForEvent`）を追加し、既存の `hasCrossing` / `emergencyButton` に加え、駅・区間ごとの `tags` / `excludeEvents` / `allowEvents` による柔軟な除外・対象指定に対応。
  - 単独列車トラブルの列車状態を汎用 `'incident'` へ統一し、駅・区間トラブル側も `effect.mode: 'slow'`（徐行運転・琥珀色強調）および `effect.trackGroups`（特定線群のみ抑止）に対応（`js/sim.js`, `js/renderer.js`）。
## Ver.0.27 (2026-12-15)
- **支線枠廃止・左端縦括弧ブラケット＆地色分けレイアウトへ刷新**:
  - 津家支線の囲み枠および上部バッジを廃止し、盤面全体を控えめな地色差（支線エリア／本線エリア）＋左端の縦括弧ブラケット（「支線」「本　線」縦書き題字）で括る構成へ変更。盤面幅を `812×800` へ拡張して左端駅との余白を確保（`js/network.js`, `js/renderer.js`, `index.html`）。
- **駅名文字サイズを一回り拡大**:
  - 全駅等級（主要駅 `19px`／通常駅 `16.5px`／無人駅 `15.5px`、支線 `16.5px`/`15px`/`14.5px`）の駅名フォントサイズを拡大し、盤面の視認性を向上（`js/network.js`）。
- **運行判断モーダル右上に「全体を見る／拡大へ戻る」ボタンを追加**:
  - 対象駅へズームアップした判断待ち中でも、ワンクリックで盤面全体の俯瞰表示と対象駅ズームを往復できるように改善（`index.html`, `styles.css`, `js/ui.js`）。
- **運転速度操作を右下の水平レバー方式へ変更＆一時停止に対応**:
  - ヘッダの倍速ボタンを廃止し、画面右下コンソールに左右へスライド操作できる6ノッチ速度レバー（`一時停止` / `1x 標準` / `2x` / `4x` / `6x` / `8x`）と、現在の選択状態を常時表示するインジケータ窓・クリック可能なノッチ目盛りを実装（`index.html`, `styles.css`, `js/sim.js`, `js/app.js`）。
## Ver.0.26 (2026-12-15)
- **ダークモード（デフォルト）＆ライトモードの2テーマUIを実装**:
  - **ダークモード（標準）**: 深緑スレート基調の高コントラスト盤面（区画ベゼル表現・空線ダークグレー・在線赤点灯・待避／連絡／折返し進路の黄点灯・単線閉塞シアン点灯）と矢尻型列車バッジを採用。
  - **ライトモード**: オフホワイト基調の明るい路線図スタイル（淡いミント色の支線パネル・白カード型列車バッジ・高可読性タイポグラフィ）を採用。
  - ヘッダおよびスタート画面から「ダーク／ライト」をワンクリック切替可能とし、選択状態を `localStorage` へ永続化。プレイ中のテーマ切替でもシミュレーション状態を保持したままSVG盤面を即時再描画（`index.html`, `styles.css`, `js/data.js`, `js/renderer.js`, `js/ui.js`, `js/app.js`）。
  - **動的軌道レイヤー（`layer-active-tracks`）を追加**: 運行状況とリアルタイム連動し、在線トラックサーキット・待避線／引き上げ線／車庫線／支線連絡線の開通進路・単線閉塞ロック区間・運行判断時の対象駅フォーカス枠を描画。
## Ver.0.25 (2026-12-15)
- **路線・駅配線・列車設定の全面データ駆動リファクタリング（拡張基盤刷新）**:
  - **路線ネットワーク層を新規分離（`js/network.js`）**: 連番インデックス `0..30` 依存を廃止し、文字列IDベースの駅マスター（`STATIONS_LIST` / `STATIONS_BY_ID`）・路線定義（`LINES`）・連絡線定義（`JUNCTIONS`）・盤面段構成（`BOARD_CONFIG`）へ再構成。単線閉塞区間（`NETWORK.singleBlocks`）を交換可能駅から自動生成する仕組みを導入し、本線延長・第2支線以降の追加・駅配線変更に柔軟対応できる構造へ刷新。
  - **全駅混雑度管理と駅規模等級（`STATION_TIERS`）を導入**: 全駅を混雑度集計・ゲージ表示の対象とし（栗江の本線・支線は統合管理）、各駅に後から変更可能な等級（`major`: 主要駅 / `standard`: 通常駅 / `unmanned`: 無人駅）を定義して混雑上昇率・軽減係数・評価重みを階層管理。
  - **種別マスター（`TRAIN_TYPES`）と多彩な所要時間プロファイル対応（`js/data.js`）**: 2値（快速/各停）固定を廃止し、将来の **特急（`express`）**・**貨物（`freight`）** 導入を見据えた優先度（`priority`）・線群（`trackGroup`）・乗客扱い可否（`canCarryPassengers`）・区間別純走行時分（`runTimes`＋フォールバック倍率）モデルへ刷新。旧 `runRatio` による発着駅依存の速度ブレを解消し、運転系統（`SERVICES`）および時刻窓による自動接続ペアリング（`CONNECTION_RULES`）を導入。
  - **汎用ルートレグ進行・設備ベースシミュレーション（`js/sim.js`）**: 列車の位置管理を `pos` スカラーから `legs / legIdx / legProg` へ移行。駅番号ハードコードのフラグ（`useSiding13/14/16` 等）を廃止し、複々線の `trackGroup` 分離・優先度ベース待避・任意駅の動的番線割当・任意駅の引き上げ線/車庫折返し・データ駆動の障害発生へ統一。
  - **盤面ジオメトリの単一情報源化（`js/renderer.js`）**: `BOARD_GEOM` で静的線路・ホーム・分岐器・引き上げ線・車庫線・連絡ワープ線のポリラインを1回生成し、`drawStaticBoard()` と `getTrainCoords()` の二重管理を解消。
  - **不具合修正・クリーンアップ**: `js/app.js` に残っていた未定義関数 `syncPolicyButtons()` 呼び出しを削除、`js/sim.js` の `getScheduledDwell()` 第3引数漏れを修正、`styles.css` の未使用ポリシーボタンスタイルを整理。
## Ver.0.24 (2026-12-15)
- **夕方ラッシュ時の上り支線→本線直通列車（`T`）の折返し運用整合性を修正**:
  - 洛条 `17:33`〜`19:03` 発の下り直通列車（`T`）4本に対する送り込み運用（津家 `16:01` / `16:31` / `17:01` / `17:31` 発）の行き先を栗江止まり(`K`)から洛条行(`T`)へ変更し、洛条 `17:12` / `17:42` / `18:12` / `18:42` 着 → 下り `17:33` / `18:03` / `18:33` / `19:03` 発へ折り返しが繋がるよう整理（`js/data.js`）。
  - 栗江始発 `17:04K` / `17:34K` の折返し便となる津家 `18:01` / `18:31` 発は栗江止まり(`K`)、洛条始発 `17:33T` の折返し便となる津家 `19:01` 発は洛条行(`T`)として往復運用を統一。
## Ver.0.23 (2026-12-15)
- **本線〜津家支線連絡線の接続位置を変更（栗江〜足山間へ直結）**:
  - 支線ボード上の栗江駅(`20`)を東側終端の頭端式2線ホーム（支線内列車 `K` 専用）へ変更し、本線栗江駅(`7`)東側副本線からの連絡ワープ線を栗江(`20`)〜足山(`21`)間の単線区間に設けた分岐点へ直接接続するよう変更（`js/renderer.js`）。
  - 本線〜支線直通列車（末尾 `T`）は上下とも本線の栗江駅(`7`)にのみ着発し、支線上の栗江駅(`20`)を経由せず栗江〜足山間の連絡線経由で直通運行するよう列車座標補間・単線閉塞優先判定を整理（`js/renderer.js`, `js/sim.js`）。
## Ver.0.22 (2026-12-15)
- **津家支線の運行系統板レイアウトを最上段へ移動＆背景色差別化**:
  - 津家支線（4段目・`津家`〜`栗江`）を盤面の最上段へ配置し、地色を変えた専用パネル（`#102026`）で本線との視認性を明確化。栗江ワープ線も上方向から1段目栗江へ直結するよう更新（`js/data.js`, `js/renderer.js`, `index.html`）。
- **夕方ラッシュ時の本線〜支線直通列車(`T`)が栗江から支線へ進入せず馬州方面へ直進していた不具合を修正**:
  - 栗江(`7`)停車後の発車判定で本線先行列車との時隔計算を参照していたバグを解消し、支線側閉塞・時隔のみを参照して `7 -> 20 -> 21..30` へ正しく直通するよう修正（`js/sim.js`）。
- **間隔調整(`headway`)の判断提示条件を11分以上の遅延発生時へ限定**:
  - 後続列車の遅延基準を従来の `+5分` から `+11分` (`o.delay >= 11`) に引き上げ、判断頻度を適正化（`js/sim.js`）。
- **栗江駅での支線接続判断を上下両方向に対応**:
  - 従来の下り（本線快速 → 支線各停）に加え、上り（支線各停 → 本線快速）でも遅延時に自動接続待ち（+4分まで）および接続判断モーダル（+5分以上）を実施（`js/data.js`, `js/sim.js`, `js/ui.js`）。
## Ver.0.21 (2026-12-15)
- **津家支線の通常運行時における行き違い遅延ゼロ化**:
  - 昼（栗江〜津家 `extraDwell: {22: 1.8}`, 栗江〜南瑞口 `{22: 2.6}`, 上り津家 `:17` / 南瑞口 `:05` 発）・夕方（下り `{24: 1.5, 28: 0.8}` / 上り `{26: 1.5, 24: 0.5}`）・終電（各便の行き違い駅待機分を所定停車へ織込）のダイヤを調整し、通常運行の行き違いで遅延が発生しないよう改善（`js/data.js`）。
  - 駅到着判定における浮動小数点誤差 (`1e-9`) スナップと `Section 8.8` の厳密駅判定 (`t.pos === nearSt`) により、不要な駅手前待ちを解消（`js/sim.js`）。
- **津家支線の表示位置上詰め＆左右反転配置**:
  - 支線（4段目）の表示位置を上方向へ詰めて `viewBox` を `780×790` へ最適化し、駅配置を左右反転（左＝`津家` .. 右＝`栗江`）として1段目栗江と右端ワープ線で直結するよう変更（`js/data.js`, `js/renderer.js`, `index.html`）。
## Ver.0.20b (2026-12-15)
- **津家支線（単線区間）の駅進入手前での抱きつきデッドロックを修正**:
  - `Section 8.8`（単線閉塞判定）の駅位置判定を駅中心（`1e-5` 以内）に厳格化し、駅進入直前（`±0.008` 以内）の対向列車同士が互いを区間内と誤認して駅手前で停止し合うデッドロックを解消。
  - 中間交換駅（`21..29`）の進入先同方向線が既に塞がっている場合の出発抑止および対向優先判定（`isBranchDestOccupied`）を追加（`js/sim.js`）。
## Ver.0.20 (2026-12-15)
- **津家支線（栗江〜津家・全区間単線）を追加し最下段へ表示（案A）**:
  - 栗江--足山--石宿-栗西--三隈-南瑞口-草南-戯画庄-忍賀-新忍賀--津家（`20..30`・所要42分・2線＝栗江/津家、交換設備＝足山/石宿/三隈/南瑞口/草南/忍賀）を追加。
  - 運行系統板を `780×860`（4段構成）へ拡張し、栗江駅の複々線副本線からワープ連絡する単線支線を描画。線色は本線と同じオレンジ、支線列車（ID末尾 `K`）および直通列車（末尾 `T`）は緑系カラーで表示（`js/data.js`, `js/renderer.js`）。
  - 単線閉塞制御（行き違い待ち）と、昼（南瑞口・津家 各毎時1本＝30分毎）・夕方（津家 毎時2本＋旧馬州行 `T` 各停を栗江経由津家直通へ振替・折返し充当便のみ上り直通 `T`）・終電（下り `23:04` 津家行→`23:34` 南瑞口行終電／上り津家 `23:05` 終電）ダイヤを実装。本線快速と最低3分乗継を確保。
- **栗江駅での支線接続判断を追加**:
  - 下り支線列車の発車時、所定接続相手の快速が +4分以内の遅れなら自動で接続待ち＋吹き出し表示、+5分以上遅延時は栗江駅ズームで接続判断モーダルを提示（`js/sim.js`, `js/ui.js`）。
- **「間隔調整」ボタンを削除し運行判断へ統合**:
  - 下部コンソールのトグルボタンを廃止して盤面縦スペースを拡大し、間隔調整が必要な場面で運行判断モーダルを提示する形へ統合（`index.html`, `styles.css`, `js/ui.js`, `js/sim.js`, `js/app.js`）。
## Ver.0.19 (2026-12-15)
- **馬州駅での微小遅延に対する自動接続待ち対応**:
  - 接続予定列車（下り快速・馬州止まり／上り各停・舞原発）の遅延が **+4分まで（`delay < 4.5`）** の場合は運行判断モーダルを出さず自動で「接続を待つ」を実行し、対象列車へ「`接続待ち (+N分)`」の吹き出しおよび無線ログを表示するよう変更（`js/sim.js`, `js/ui.js`）。
  - 遅延が **+5分以上（`delay >= 4.5`）** の場合、または自動接続待ち中に遅延が +5分以上へ拡大した場合は従来通り運行判断モーダルを提示。
## Ver.0.18 (2026-12-15)
- **夕方ラッシュ時間帯のダイヤを改正**:
  - **下り各停の舞原延長**: 洛条 `16:43` 発（`17:30` 時点で馬州以遠走行中）以降の馬州止まり各停（`:13` / `:43` 発）をすべて舞原まで延長運転。
  - **上り馬州始発各停の舞原発延長**: 延長された下り舞原行が折り返し運用できるタイミング（舞原着 `18:05.5` の折り返しとなる `18:31.5` 舞原発・馬州 `19:18` 発、および `19:01.5` 舞原発・馬州 `19:48` 発）から舞原始発へ自動延長。
  - **下り馬州行各停の増発（`T` スジ）**: 洛条 `17:33` 発から30分毎（`17:33` / `18:03` / `18:33` / `19:03`）に馬州止まり・車庫入庫の各停を増発し、列車ID末尾を `T`（`1711T` / `1803T` / `1813T` / `1903T`）として区別（`js/data.js`）。
## Ver.0.17 (2026-12-15)
- **馬州接続待ち後の臨時待避判定漏れを修正**:
  - `5.8`（馬州ペア接続判断）で `askedPassing10` を同時に立てていた処理を撤廃し、接続待ち中・完了後に別の快速・舞原行が後方へ迫った場合も馬州臨時待避判断 (`7.8`) が出るよう修正。
  - `findApproachingRapidForPassing()` にて、全列車抑止トラブル（踏切／非常停止）で停まっている快速のみを除外し、先行列車に支えて閉塞中（`blocked`）の快速は正しく待避対象に含めるよう修正（`js/sim.js`）。
- **倍速に `6x` と `8x` を追加**:
  - 速度切替を `1x → 2x → 4x → 6x → 8x` に拡張し、高倍速時でも待避判定区間等を飛び越えないよう `0.08分` 上限のサブステップ更新を導入（`js/app.js`）。
## Ver.0.16 (2026-12-15)
- **開始画面での遅延期待値（難易度）選択を追加**:
  - 「**魔の一日**」（最高難易度・従来通り `1倍`）、「**忙しい一日**」（期待値 `1/2`）、「**普通の一日**」（期待値 `1/4`・初期選択）、「**平和な一日**」（期待値 `1/8`・全列車抑止 `1/16`）の4段階をスタートモーダルから選択可能に実装。
  - リザルト画面へ「難易度を選び直す」導線と選択難易度の表示を追加（`index.html`, `styles.css`, `js/data.js`, `js/ui.js`, `js/sim.js`, `js/app.js`）。
## Ver.0.15b (2026-12-15)
- **馬州手前の番線決定タイミングによる閉塞デッドロックを修正**:
  - 下り列車の馬州番線決定 (`chooseMashuTrack`) 開始位置を `pos >= 9.45` から `pos >= 9.0` へ前倒しし、`MIN_HEADWAY`（2.0分＝`pos = 9.333`）停止位置より手前で空いている番線へ振り分けられるよう修正（`js/sim.js`）。
## Ver.0.15 (2026-12-15)
- **馬州接続判断の仕様を正規ペア接続のみへ整理**:
  - ダイヤ上の接続関係にない後続列車まで接続判断対象になっていた汎用接続判断（`5.9` / `openMashuConnDecision`）を廃止し、不自然な「快速→快速」等の接続確認が出ないよう整理（`js/sim.js`, `js/ui.js`）。
  - **上り「舞原発各停 → 馬州始発快速」のペア接続を追加**: 舞原発各停（`:16` / `:46` 発）が遅延している場合、馬州始発快速（`:00` / `:30` 発）が馬州で接続待ち判断を行えるよう対応（`js/data.js`, `js/sim.js`, `js/ui.js`）。
## Ver.0.14b (2026-12-15)
- **前方の快速を後続と誤認して臨時待避判断が出る不具合を修正**:
  - `findApproachingRapidForPassing()` の分岐進入前・馬州駅での判断時において `coLocated` 判定を無効化し、確実に各停より後方にいる快速のみを対象とするよう修正。
  - 待避駅が全列車抑止トラブル（踏切安全確認・非常停止ボタン）の対象区間内にある場合、または後続快速が抑止中の場合は臨時待避判断を出さないよう修正（`js/sim.js`）。
## Ver.0.14 (2026-12-15)
- **列車アイコン形状を刷新**:
  - 五角形の進行方向矢尻ボディ＋外端丸型種別ピル（案Dベース）に、行き先下の種別カラー帯（案Cのアクセント）を組み合わせた新デザインへ変更（`js/renderer.js`）。
- **馬州「車庫へ」表示の位置重なりを修正**:
  - 車庫線終端および「車庫へ」「待機本数」ラベルを馬州〜龍皇口間の空きスペースへ調整し、駅名（龍皇口）や混雑ゲージと重ならないよう修正（`js/data.js`, `js/renderer.js`）。
## Ver.0.13c (2026-12-15)
- **馬州接続待ちが途中で解除されて発車してしまう不具合を修正**:
  - 接続待ち上限時間を `8.0分` から `25.0分` に拡大し、接続相手の快速の前に別の各停がいて到着が遅れた場合でも確実に接続を待つよう修正。
  - 接続相手が馬州到着後 `0.7分` で車庫入庫（`toDepot`）へ遷移しても、`0.8分` の乗換完了猶予・通知を最後まで完了するよう修正。
  - 接続相手が馬州進入時に待機列車の反対番線を優先選択するようにし、同一番線進入による競合時は接続判断を出さないよう調整（`js/sim.js`）。
## Ver.0.13b (2026-12-15)
- **列車単独トラブル（車内清掃・急病人救護）および待避なし先発後のデッドロックを修正**:
  - `holdRapidForLocal` が対象の各停ID・駅・進行方向を区別せず後続の各停まで「先行中」と誤認して快速が永久停止する不具合を修正（対象列車IDと進行方向前方チェックおよび `4分` 上限を追加）。
  - 車内清掃・急病人救護の発生時に駅間走行中の列車を最寄り駅へ強制ワープ（前後ジャンプによる追い越し・同一座標重なり）させていた処理を廃止し、次駅到着時に停止する `pendingSpecial` 方式へ変更（`js/sim.js`, `js/ui.js`）。
## Ver.0.13 (2026-12-15)
- **臨時待避で各停が待避せず発車してしまう不具合を修正**:
  - 待避判断時（`8.5分`／馬州 `7.5分`）と待避実行時（`6.5分`）の探索範囲ズレ、および待機上限（`6分`）によって待避前に各停が発車してしまっていた不具合を修正。
  - 待避選択時に先行させる快速ID（`passingTargetId`）を保持し、対象快速が待避駅の分岐器を抜けるまで（最大 `12分`）確実に待避待機するよう変更（`js/sim.js`, `js/ui.js`）。
- **終電フェーズを全列車運行終了まで継続するよう変更**:
  - 終電時間帯で `24:30` を過ぎても、ダイヤ上の全列車が出発して終着・入庫を完了するまで（`trains.length === 0` かつ `delayedEntries.length === 0`）ゲームを継続するよう変更（`js/app.js`, `js/data.js`, `js/sim.js`）。
  - `24:30` 以降の終電延長時間帯では新規トラブル（清掃・救護・全列車抑止）を発生させず、馬州止まり最終列車の遅延も「保線」評価へ反映するよう調整。
## Ver.0.12 (2026-12-15)
- **全列車抑止トラブル（`Event 4`）の発生対象を更新**:
  - **非常停止ボタン鳴動**: 発生駅を **川科・本岸寺・南栗江・彦江** の4駅に変更。
  - **踏切安全確認**: **洛条〜是非**、**本岸寺〜瀬萱島**、**栗江〜馬東** を除外した全隣接駅間（是非〜本岸寺、瀬萱島〜南栗江、南栗江〜栗江、馬東〜舞原の各駅間）で発生可能に変更。
  - 段またぎ区間（斗々川〜稲肥）のトラブル強調表示に対応（`js/renderer.js`）。
- **他路線接続待ち（`Event 5`）から江都を削除**: 終電帯の江都駅到着時の強制他路線接続待ちを撤廃（洛条・舞原始発のみ維持）。
## Ver.0.11b (2026-12-14)
- **馬州駅での判断モーダル重複表示を修正**:
  - 馬州での接続待ち判断（`5.8` / `5.9`）と臨時待避判断（`7.8`）の既判定フラグを相互同期させ、同一列車に対して接続判断直後に臨時待避判断が連続表示される不具合を解消。
  - 後続列車接続判断（`5.9`）から「先行が各停・後続が快速」の組合せを除外し、臨時待避判断（`7.8`）へ役割を一本化。
## Ver.0.11 (2026-12-14)
- **終電ダイヤの整理**:
  - **下り**: 洛条 `22:32` 以降の快速および `23:38` 以降の各停をすべて馬州止まりに変更し、洛条 `24:28` 発の各停を削除（現行15分間隔は維持）。
  - **上り**: 舞原発の快速は `21:43` を最終とし、以降で条件に該当する `22:43` 枠は馬州 `22:43` 始発の「西朱石」行きとして設定。馬州 `23:00` 発以降の始発快速をすべて削除。
  - **上り各停の削減**: 終電帯の上り各停を20分毎（`22:18` 馬州発 / `22:20` 舞原発 / `22:50` 馬州発 / `23:26` 馬州発 / `23:00` 舞原発）へ間引き、舞原 `23:00` 発（馬州 `23:46.5` 発・洛条 `24:23` 着）を上り最終として以降の列車をすべて削除。
- **列車ID体系の刷新（全時間通しダイヤ対応）**:
  - 列車IDを「発駅時2桁＋発駅時別通し番号2桁（下り奇数 `01,03...`／上り偶数 `02,04...`）＋種別1文字（`R`:快速 / `L`:各停）」形式（例: `2207R`, `2302L`）に統一し、`buildPhaseTimetable()` によりフェーズ別時刻表と馬州接続ペアを自動生成するよう刷新。
- **表示調整**: 3文字行先（「西朱石」）が列車バッジ内に収まるようフォントサイズを自動調整。
## Ver.0.10 (2026-12-14)
- **ファイル構成のモジュール分離＆開発管理体制の整備**:
  - 単一 `index.html` から `styles.css` および `js/` 配下の6ファイル（`data.js` / `sound.js` / `ui.js` / `sim.js` / `renderer.js` / `app.js`）へ責務ごとに分離（`file://` 直開き・非ESM構成を維持）。
  - `AGENTS.md` および `CHANGELOG.md` を新規作成し、`js/data.js` にバージョン管理定数 `APP_VERSION` を追加（`Ver.0.10` から開始し、`Ver.0.11`、`Ver.0.12` … と更新）。
- **初期プロトタイプ構成**:
  - 洛条〜舞原（全20駅、複々線区間・栗江引き上げ線・馬州2面4線＋車庫線・女土/斗々川/河師2面3線待避駅・舞原2面4線）の3段SVG盤面を実装。
  - 昼・夕ラッシュ・終電の3フェーズ構成、倍速切替（`1x` / `2x` / `4x`）、間隔調整ポリシーボタン、無線ログ表示を実装。
  - 運行判断モーダル（打ち切り折返し・馬州接続・臨時待避・快速臨時停車）および対象駅へのカメラズーム演出を実装。
  - 車内清掃・急病人救護・洛条以西からの遅延進入・非常停止ボタン／踏切安全確認・終電帯他路線接続待ちイベントを実装。
  - 4部門（駅・乗務員・車両運用・保線）の現場報告、利用者の声、12種の称号図鑑（`localStorage` 保存）およびリザルト画面を実装。
