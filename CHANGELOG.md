# CHANGELOG

**江西指令 — 運行管理シミュレーター** の変更履歴。

## 運用ルール（エージェント向け）

- 新しいバージョンは、このルールの直下（先頭）に追記する。
- このファイルには**直近10バージョンだけ**を置く。11個目になったら、一番古いバージョンを `docs/CHANGELOG-archive.md` の先頭へ移す。
- 通常の作業ではこのファイルの先頭だけ読めばよい。過去の経緯が必要な時だけアーカイブを読む。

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
