# CHANGELOG

**江西指令 — 運行管理シミュレーター** の変更履歴。

## 運用ルール（エージェント向け）

- 新しいバージョンは、このルールの直下（先頭）に追記する。
- このファイルには**直近10バージョンだけ**を置く。11個目になったら、一番古いバージョンを `docs/CHANGELOG-archive.md` の先頭へ移す。
- 通常の作業ではこのファイルの先頭だけ読めばよい。過去の経緯が必要な時だけアーカイブを読む。

## Ver.1.31 (2026-12-21)
- **指令ガイドにカメラ移動（画面酔い対策）の説明を追加**:
  - 指令ガイドの「あそびかた」と「運行判断」の間に、カメラ移動設定（通常／控えめ／オフ）および手動操作維持の簡略説明を追加（`scenarios/kosei/texts.js`）。

## Ver.1.30 (2026-12-21)
- **カメラ移動「オフ」時の別窓退避位置を最下段の1列上へ微調整**:
  - 退避対象を最下段（`panelDividers` 最終境界より下の稲肥〜舞原）の事象のみに絞り、退避先を画面上端ではなく1列上（馬洲駅がある列付近）へ配置するよう調整（`styles.css`, `js/ui.js`）。
  - 盤面描画矩形と1列上の `yCenter` から `--dec-card-bottom` を動的に算出し、スマホ・PCどちらでも上に行き過ぎず最下段が見える位置へ収まるように対応。

## Ver.1.29 (2026-12-21)
- **自動復帰カウントダウンバー、控えめ8倍速の軽ズーム、カメラオフ時の別窓上下配置**:
  - 「通常」「控えめ」で判断後に全体表示へ戻るまでの待ち時間を、右上の「全体表示」ボタン横の単色バー（「全体表示に自動復帰まで」）でカウントダウン表示。点滅・グラデーションを使わない単色バーとし、次判断・手動操作・復帰完了で即座に解除（`index.html`, `styles.css`, `js/ui.js`）。
  - 「控えめ」設定の8倍速時でも完全に固定せず、約 **1.25倍** で短時間軽く寄るよう調整し、「オフ」（一切自動移動なし）との差を明確化（`js/renderer.js`, `js/ui.js`）。
  - カメラ移動「オフ」時は、対象駅が画面下半分〜下部にある場合に別窓（`#modal-decision`）を上側へ配置（`.is-card-top`）し、下側の駅・列車が見えにくくなるのを解消。手動操作や設定変更時にも追従し、角Rなし仕様を維持（`styles.css`, `js/ui.js`）。

## Ver.1.28 (2026-12-21)
- **判断モーダル時のカメラ移動設定追加と連続判断・8倍速時の往復抑制**:
  - スタート画面およびプレイ中の音量・設定パネルに「カメラ移動：通常／控えめ／オフ」を追加し、`localStorage`（`kosei_camera_motion_v1`）へ保存。初回未保存時のみOSの `prefers-reduced-motion: reduce` が有効なら「控えめ」を既定とし、ユーザー選択を上書きしないよう対応（`scenarios/kosei/meta.js`, `index.html`, `styles.css`, `js/ui.js`, `js/app.js`）。
  - 「控えめ」では判断時のズーム倍率を約1.4倍・移動時間を180〜300msに抑え、さらに8倍速プレイ中の判断では自動ズームせず対象強調・背景減光のみで示すよう調整。「オフ」では自動ズーム・自動パンを行わず、ボタン操作・リプレイ含め即時切替（`0ms`）へ統一（`js/renderer.js`, `js/ui.js`）。
  - 判断終了後の全体表示への復帰を遅延タイマー化（通常: 1x〜4x `800ms` / 8x `1400ms`、控えめ: 1x〜4x `1200ms`、進行・次判断は停止しない）し、短時間で次の判断が来た場合は全体へ戻さず拡大状態のまま次の注目駅へ直接移るよう改善。元の `preDecisionViewBox` を保持したまま落ち着いたら復帰し、手動操作時は即座に保留を解除して優先するよう対応（`js/ui.js`）。
  - 背景減光フェード（`--overview-fade-ms`）をカメラ設定へ連動（オフ `0ms`、控えめ最大 `120ms`）。判断モーダルの表示直後からの操作性、連鎖判断・手動拡大保持・手動操作時の即中断・リプレイの既存操作は維持（`js/renderer.js`, `js/ui.js`）。

## Ver.1.27 (2026-12-21)
- **臨時待避ターゲットの通常時隔閉塞による誤解除を修正**:
  - 臨時待避の実行判定（`updateSim` ステップ8）で、対象列車が支障や `incident` / `connWait` / `junctionWait` / `stationHoldForBlock` / `freightHaltHeld` / `headwayHoldUntil` / 区間運転予約・抑止などの実滞留要因、または対象列車自身が受ける有効な支障により `blocked` の場合は即座に解除する一方、それ以外の通常時隔閉塞による一時的な `blocked` では即解除せず、連続 `2.5` 分以上継続した場合のみ解除するよう改善（`js/sim.js`）。
  - 馬洲等で当駅止の先行列車が停車・入庫中の一時的な時隔閉塞により、臨時待避を選択した普通列車が遅れ快速を待たずに発車し、斗々川で再選択になる不具合を解消。徐行のみの支障では解除しない現行挙動を維持。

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

