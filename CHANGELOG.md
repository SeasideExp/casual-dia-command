# CHANGELOG

**江西指令 — 運行管理シミュレーター** の変更履歴。

## 運用ルール（エージェント向け）

- 新しいバージョンは、このルールの直下（先頭）に追記する。
- このファイルには**直近10バージョンだけ**を置く。11個目になったら、一番古いバージョンを `docs/CHANGELOG-archive.md` の先頭へ移す。
- 通常の作業ではこのファイルの先頭だけ読めばよい。過去の経緯が必要な時だけアーカイブを読む。

## Ver.1.26 (2026-12-21)
- **カメラ移動時間の微調整**:
  - `getCameraAnimDurationMs()` の時間帯を、極近距離 `0ms`／近距離 `180〜260ms`（維持）／中距離 `300〜450ms`／遠距離・全体表示↔駅ズーム `500〜700ms` へ調整（`js/renderer.js`）。

## Ver.1.25 (2026-12-21)
- **カメラ移動・背景減光のテンポ調整**:
  - 移動距離とズーム倍率の変化量に応じた段階的なアニメーション時間（極近距離は即時または150ms以下／近距離180〜260ms／中距離350〜500ms／遠距離・全体表示↔駅ズーム600〜800ms）を導入し、判断が続く場面でのテンポを改善（`js/renderer.js`）。
  - 連続・連鎖判断で既にほぼ同じ目標座標・倍率へ向かって移動中の場合は、アニメーションを最初からやり直さないよう制御（`js/renderer.js`）。
  - 背景の減光・復帰フェード時間（`--overview-fade-ms`）をカメラ移動時間に連動させ、近距離移動では待ち時間が目立たないよう調整（`js/renderer.js`, `js/ui.js`, `styles.css`）。
  - 既存の `targetViewBox` 基準復帰・全体表示ボタン残留防止・連鎖判断時のカメラ保持・手動操作時の即中断・跳ね返りなしの緩急補間は維持。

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

