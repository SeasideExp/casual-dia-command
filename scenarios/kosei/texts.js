'use strict';

(() => {
const MAX_NEW_TROPHIES_PER_RUN = 3;

const TROPHY_CATEGORIES = [
  { id: 'clear',   code: 'C', label: '完走系',         rank: 0 },
  { id: 'action',  code: 'A', label: '整理の手つき系', rank: 1 },
  { id: 'day',     code: 'D', label: 'その日の姿系',   rank: 2 },
  { id: 'freight', code: 'F', label: '貨物系',         rank: 3 },
];

const TROPHIES = [
  // --- 既存・魔モード完走 ---
  { id: 't_cursed',         cat: 'clear',  order: 40,  priority: 85,  continuousOnly: false, name: '魔の一日を生き延びた者',       desc: '難易度「魔の一日」を最後まで完了した', check: (g) => g.difficulty === 'cursed' },

  // --- 既存・ガッツリモード限定（15個） ---
  { id: 'tc_iron',          cat: 'clear',  order: 70,  priority: 78,  continuousOnly: true,  name: '昼から深夜まで鉄壁',           desc: 'ガッツリモードでウヤ0本、かつ不満度100%の駅を一度も出さずに完走した', check: (g) => g.mode === 'continuous' && (g.stats.cancelledCount || 0) === 0 && (g.stats.maxFullCrowdStations || 0) === 0 },
  { id: 'tc_multi',         cat: 'action', order: 50,  priority: 68,  continuousOnly: true,  name: '運転整理マルチマスター',       desc: 'ガッツリモードで運転整理5種のうち4種以上を活用した', check: (g) => g.mode === 'continuous' && countUsedOperationTypes(g.stats) >= 4 },
  { id: 'tc_calm_night',    cat: 'clear',  order: 100, priority: 74,  continuousOnly: true,  name: '嵐を鎮めた夜',                 desc: 'ガッツリモードで支障5件以上を受けながら終電遅れを10分以下に抑えた', check: (g) => g.mode === 'continuous' && getEventSystemCounts(g.stats.eventCounts).total >= 5 && (g.stats.finalTrainDelay || 0) <= 10 },
  { id: 'tc_two_hubs',      cat: 'action', order: 70,  priority: 64,  continuousOnly: true,  name: '複々線と車庫の両輪',           desc: 'ガッツリモードで栗江打切りと馬洲拠点（打切り／接続）の双方を活用し打切り2回以上実施', check: (g) => g.mode === 'continuous' && !!g.stats.usedKurie && ((g.stats.mashuTurnbackCount || 0) > 0 || !!g.stats.usedMashuConn) && (g.stats.turnbackCount || 0) >= 2 },
  { id: 'tc_cutter',        cat: 'action', order: 80,  priority: 70,  continuousOnly: true,  name: '見切りの達人',                 desc: 'ガッツリモードで打ち切り折返しを3回以上実施し、ウヤを1本以下に抑えた', check: (g) => g.mode === 'continuous' && (g.stats.turnbackCount || 0) >= 3 && (g.stats.cancelledCount || 0) <= 1 },
  { id: 'tc_separation',    cat: 'action', order: 240, priority: 57,  continuousOnly: true,  name: '緩急分離の匠',                 desc: 'ガッツリモードで臨時待避2回以上かつ間隔調整2回以上を実施した', check: (g) => g.mode === 'continuous' && (g.stats.passingCount || 0) >= 2 && (g.stats.headwayCount || 0) >= 2 },
  { id: 'tc_storm_sea',     cat: 'day',    order: 70,  priority: 38,  continuousOnly: true,  name: '運休の海を越えて',             desc: 'ガッツリモードでウヤ2本以上が発生する悪条件から最後まで完走した', check: (g) => g.mode === 'continuous' && (g.stats.cancelledCount || 0) >= 2 },
  { id: 'tc_busy',          cat: 'action', order: 30,  priority: 42,  continuousOnly: true,  name: '千変万化の指令卓',             desc: 'ガッツリモードで整理介入を10回以上行い完走した', check: (g) => g.mode === 'continuous' && (g.stats.policyChanges || 0) >= 10 },
  { id: 'tc_hub_conn',      cat: 'action', order: 190, priority: 53,  continuousOnly: true,  name: '広域接続のハブ司令',           desc: 'ガッツリモードで接続待ちを4回以上実施して乗継を守った', check: (g) => g.mode === 'continuous' && (g.stats.connWaitCount || 0) >= 4 },
  { id: 'tc_flow',          cat: 'action', order: 220, priority: 59,  continuousOnly: true,  name: '無停止のダイヤ優先師',         desc: 'ガッツリモードでダイヤ優先を5回以上選びつつ最大不満度85%未満を維持した', check: (g) => g.mode === 'continuous' && ((g.stats.fifoCount || 0) + (g.stats.cutCount || 0)) >= 5 && (g.stats.maxCrowd || 0) < 85 },
  { id: 'tc_depot',         cat: 'clear',  order: 90,  priority: 62,  continuousOnly: true,  name: '終日パーフェクト収容',         desc: 'ガッツリモードで車両ズレ0本かつ終電遅れ5分以下で着地した', check: (g) => g.mode === 'continuous' && (g.stats.fleetDrift || 0) === 0 && (g.stats.finalTrainDelay || 0) <= 5 },
  { id: 'tc_no_crowd',      cat: 'clear',  order: 80,  priority: 65,  continuousOnly: true,  name: '終日快適ダイヤ宣言',           desc: 'ガッツリモードで全駅の最大不満度を70%未満に保って完走した', check: (g) => g.mode === 'continuous' && (g.stats.maxCrowd || 0) < 70 },
  { id: 'tc_no_cancel',     cat: 'clear',  order: 60,  priority: 48,  continuousOnly: true,  name: '終日ノーウヤ完走',             desc: 'ガッツリモードで1本も運休を出さずに終電まで完走した', check: (g) => g.mode === 'continuous' && (g.stats.cancelledCount || 0) === 0 },
  { id: 'tc_no_pause',      cat: 'action', order: 40,  priority: 50,  continuousOnly: true,  name: 'ノンストップ総合司令',         desc: 'ガッツリモードを手動の一時停止（停）を一度も使わずに完走した', check: (g) => g.mode === 'continuous' && !g.stats.usedManualPause },
  { id: 'tc_no_break',      cat: 'day',    order: 120, priority: 71,  continuousOnly: true,  name: '休む暇なし！',                 desc: 'ガッツリモードで夕食や一服など所定の休憩を一切取る事ができずに完走した', check: (g) => g.mode === 'continuous' && (g.stats.timedPhaseTotal || 0) > 0 && (g.stats.timedPhaseBusy || 0) === (g.stats.timedPhaseTotal || 0) },

  // --- 既存・全モード共通（9個） ---
  { id: 't_perfect',        cat: 'clear',  order: 130, priority: 100, continuousOnly: false, name: '完全定時・無傷の司令',         desc: '難易度「平和な一日」・手軽モードで積算遅延180分以下・ウヤ0本・終電遅れ0分で完走した', check: (g) => g.difficulty === 'peaceful' && g.mode === 'split' && Math.round(g.cumDelay) <= 180 && (g.stats.cancelledCount || 0) === 0 && (g.stats.finalTrainDelay || 0) < 0.5 },
  { id: 't_iron',           cat: 'clear',  order: 120, priority: 76,  continuousOnly: false, name: '鉄壁のダイヤ防衛',             desc: '積算遅延150分未満・ウヤ0本・車両ズレ0本で完走した', check: (g) => Math.round(g.cumDelay || 0) < 150 && (g.stats.cancelledCount || 0) === 0 && (g.stats.fleetDrift || 0) === 0 },
  { id: 't_relief',         cat: 'action', order: 150, priority: 30,  continuousOnly: false, name: '通過駅に止まる勇気',           desc: '快速の臨時停車を1回以上実施して完走した', check: (g) => (g.stats.extraStopCount || 0) >= 1 },
  { id: 't_branch',         cat: 'action', order: 170, priority: 46,  continuousOnly: false, name: '支線の守り手',                 desc: '栗江で津家線との接続待ちを実施し、ウヤ0本で完走した', check: (g) => !!g.stats.usedKurieConn && (g.stats.cancelledCount || 0) === 0 },
  { id: 't_headway',        cat: 'action', order: 230, priority: 49,  continuousOnly: false, name: '時間の調律師',                 desc: '間隔調整を2回以上実施しつつ積算遅延300分未満に抑えた', check: (g) => (g.stats.headwayCount || 0) >= 2 && Math.round(g.cumDelay || 0) < 300 },
  { id: 't_turnback',       cat: 'action', order: 60,  priority: 44,  continuousOnly: false, name: '引き上げ線の一手',             desc: '打ち切り折返しを1回以上実施し、終電遅れを8分以下に抑えた', check: (g) => (g.stats.turnbackCount || 0) >= 1 && (g.stats.finalTrainDelay || 0) <= 8 },
  { id: 't_night',          cat: 'clear',  order: 110, priority: 52,  continuousOnly: false, name: '終電の守護神',                 desc: '終電遅れ3分以下かつ車両ズレ0本で夜間保線へ引き継いだ', check: (g) => (g.stats.finalTrainDelay || 0) <= 3 && (g.stats.fleetDrift || 0) === 0 },
  { id: 't_steady',         cat: 'action', order: 20,  priority: 45,  continuousOnly: false, name: '静観の司令官',                 desc: '整理介入を1回以下に留めてウヤ0本で完走した', check: (g) => (g.stats.policyChanges || 0) <= 1 && (g.stats.cancelledCount || 0) === 0 },
  { id: 't_complaint_storm',cat: 'day',    order: 50,  priority: 40,  continuousOnly: false, name: '苦情の嵐',                     desc: '不満度100%の駅が10駅以上同時に存在した状態を経て完走した', check: (g) => (g.stats.maxFullCrowdStations || 0) >= 10 },

  // --- 新規追加（32個） ---
  // 貨物・遅延総量系
  { id: 't_no_freight',     cat: 'freight', order: 10,  priority: 15, continuousOnly: false, name: '旅客列車だけの世界へようこそ', desc: '貨物列車なしで最後まで完走した', check: (g) => !g.freightEnabled },
  { id: 't_with_freight',   cat: 'freight', order: 20,  priority: 16, continuousOnly: false, name: '東西物流の動脈を見よ',         desc: '貨物列車ありで最後まで完走した', check: (g) => !!g.freightEnabled },
  { id: 'tc_pax_first',     cat: 'freight', order: 50,  priority: 79, continuousOnly: true,  name: '人間のお客様が第一！',           desc: 'ガッツリモードで旅客積算遅延を貨物遅延より小さく抑えて完走した', check: (g) => g.mode === 'continuous' && !!g.freightEnabled && (g.cumDelay || 0) < (g.freightDelay || 0) },
  { id: 'tc_memorable_day', cat: 'freight', order: 60,  priority: 88, continuousOnly: true,  name: '指令人生の記憶に残る一日',     desc: 'ガッツリモードで旅客・貨物の合計遅延7500分以上を経て完走した', check: (g) => g.mode === 'continuous' && ((g.cumDelay || 0) + (g.freightDelay || 0)) >= 7500 },

  // 終電遅延系
  { id: 't_midnight_last',    cat: 'day',    order: 90,  priority: 47,  continuousOnly: false, name: 'ミッドナイト終電車',           desc: '終電遅れ45分以上で完走した', check: (g) => (g.stats.finalTrainDelay || 0) >= 45 },
  { id: 't_midnight_deep',    cat: 'day',    order: 100, priority: 82,  continuousOnly: false, name: '丑三つ時を駆ける',             desc: '終電遅れ90分以上で完走した', check: (g) => (g.stats.finalTrainDelay || 0) >= 90 },
  { id: 't_late_night_snack', cat: 'day',    order: 110, priority: 96,  continuousOnly: false, name: '深夜3時に『おやつ』は出ない',  desc: '終電の終着時刻が26:15を超えて業務を終えた', check: (g) => Math.floor(g.simMin || 0) > 26 * 60 + 15 },

  // 災害系の上位
  { id: 't_cancel_ocean',     cat: 'day',    order: 80,  priority: 84,  continuousOnly: false, name: '運休の大海原',                 desc: 'ウヤ14本以上が発生した状態から最後まで完走した', check: (g) => (g.stats.cancelledCount || 0) >= 14 },
  { id: 't_complaint_full',   cat: 'day',    order: 60,  priority: 75,  continuousOnly: false, name: 'お客様の声でいっぱい',         desc: '不満度100%の駅が15駅以上同時に存在した状態を経て完走した', check: (g) => (g.stats.maxFullCrowdStations || 0) >= 15 },
  { id: 't_wait_sit_in',      cat: 'day',    order: 40,  priority: 72,  continuousOnly: false, name: '改札前で座り込む人々',         desc: '120分以上電車が来ない駅が発生した状態から最後まで完走した', check: (g) => getMaxLineWaitGap(g.stats) >= 120 },

  // 低難易度・モード限定
  { id: 't_peaceful_clear', cat: 'clear',  order: 20,  priority: 12,  continuousOnly: false, name: '平和な一日の守り手',           desc: '難易度「平和な一日」を最後まで完走した', check: (g) => g.difficulty === 'peaceful' },
  { id: 't_normal_clear',   cat: 'clear',  order: 30,  priority: 14,  continuousOnly: false, name: '普通の一日の仕事人',           desc: '難易度「普通の一日」を最後まで完走した', check: (g) => g.difficulty === 'normal' },
  { id: 't_mild_day',       cat: 'clear',  order: 50,  priority: 20,  continuousOnly: false, name: 'まぁ平穏な一日',               desc: '車両・路線支障が計2件以下（他線遅延・接続待ち除く）で完走した', check: (g) => { const c = getEventSystemCounts(g.stats.eventCounts); return ((c.vehicle || 0) + (c.line || 0)) <= 2; } },
  { id: 't_peaceful_zero',  cat: 'action', order: 10,  priority: 55,  continuousOnly: false, name: 'プロは動かず、電車は動く',     desc: '難易度「平和な一日」を整理介入0件で完走した', check: (g) => g.difficulty === 'peaceful' && (g.stats.policyChanges || 0) === 0 },
  { id: 't_split_clear',    cat: 'clear',  order: 10,  priority: 10,  continuousOnly: false, name: '三幕構成',                     desc: '手軽モードを最後まで完走した', check: (g) => g.mode === 'split' },

  // 整理系
  { id: 't_section_op',        cat: 'action', order: 110, priority: 32,  continuousOnly: false, name: '動かせる所は動かせ！',         desc: '区間運転を1回以上実施して完走した', check: (g) => (g.stats.sectionOpCount || 0) >= 1 },
  { id: 't_section_op_keep',   cat: 'action', order: 120, priority: 58,  continuousOnly: false, name: '全線を止めるな',               desc: '区間運転を3回以上実施して完走した', check: (g) => (g.stats.sectionOpCount || 0) >= 3 },
  { id: 't_reroute',           cat: 'action', order: 130, priority: 36,  continuousOnly: false, name: '走れる線路はそこにある',       desc: '複々線区間の経路変更を1回以上実施して完走した', check: (g) => (g.stats.rerouteCount || 0) >= 1 },
  { id: 't_reroute_quad',      cat: 'action', order: 140, priority: 63,  continuousOnly: false, name: '正義の御旗・複々線',           desc: '複々線区間の経路変更を2回以上実施して完走した', check: (g) => (g.stats.rerouteCount || 0) >= 2 },
  { id: 't_balance',           cat: 'action', order: 200, priority: 34,  continuousOnly: false, name: '天秤の指令',                   desc: '接続待ち1回以上かつダイヤ優先1回以上を選択して完走した', check: (g) => (g.stats.connWaitCount || 0) >= 1 && ((g.stats.fifoCount || 0) + (g.stats.cutCount || 0)) >= 1 },
  { id: 't_no_right_answer',   cat: 'action', order: 210, priority: 61,  continuousOnly: false, name: '指令に正解なし',               desc: '接続待ち3回以上かつダイヤ優先3回以上を選択して完走した', check: (g) => (g.stats.connWaitCount || 0) >= 3 && ((g.stats.fifoCount || 0) + (g.stats.cutCount || 0)) >= 3 },
  { id: 't_freight_hold_pax',  cat: 'freight', order: 30, priority: 43,  continuousOnly: false, name: '旅客が先で、貨物は後',         desc: '貨物列車の抑止を3回以上実施して完走した', check: (g) => (g.stats.freightHoldCount || 0) >= 3 },
  { id: 't_freight_hold_heavy',cat: 'freight', order: 40, priority: 73,  continuousOnly: false, name: '誰のために在来線は走るのか',   desc: '貨物列車の抑止を10回以上実施して完走した', check: (g) => (g.stats.freightHoldCount || 0) >= 10 },
  { id: 't_no_cut_day',        cat: 'action', order: 90,  priority: 66,  continuousOnly: false, name: '切らずに繋いだ一日',           desc: '支障5件以上が発生した日に打ち切り折返し0回で完走した', check: (g) => getEventSystemCounts(g.stats.eventCounts).total >= 5 && (g.stats.turnbackCount || 0) === 0 },
  { id: 't_cut_alot_day',      cat: 'action', order: 100, priority: 60,  continuousOnly: false, name: '切ってナンボの一日',           desc: '支障5件以上が発生した日に打ち切り折返しを5回以上実施して完走した', check: (g) => getEventSystemCounts(g.stats.eventCounts).total >= 5 && (g.stats.turnbackCount || 0) >= 5 },

  // 追加7個（2026-12-19）
  { id: 't_relief_savior',     cat: 'action', order: 160, priority: 56,  continuousOnly: false, name: '通過駅の救世主',               desc: '快速の臨時停車を3回以上実施して完走した', check: (g) => (g.stats.extraStopCount || 0) >= 3 },
  { id: 't_final_conn',        cat: 'action', order: 180, priority: 54,  continuousOnly: false, name: '終電の細い糸をつなぐ',         desc: '終電の接続待ちを実施して完走した', check: (g) => (g.stats.finalConnWaitCount || 0) >= 1 },
  { id: 't_rain_command',      cat: 'day',    order: 10,  priority: 28,  continuousOnly: false, name: '雨の中の指令',                 desc: '大雨徐行を1回以上経験して完走した', check: (g) => ((g.stats.eventCounts && g.stats.eventCounts.heavy_rain_slow) || 0) >= 1 },
  { id: 't_rain_heavy',        cat: 'day',    order: 20,  priority: 67,  continuousOnly: false, name: '豪雨を越えて',                 desc: '大雨徐行を3回以上経験して完走した', check: (g) => ((g.stats.eventCounts && g.stats.eventCounts.heavy_rain_slow) || 0) >= 3 },
  { id: 't_rain_false_alarm',  cat: 'day',    order: 30,  priority: 51,  continuousOnly: false, name: '杞憂で済んだ日',               desc: '雨規制の予告空振りを3回以上経験して完走した', check: (g) => (g.stats.rainWarningMissCount || 0) >= 3 },
  { id: 'tc_dinner_busy',   cat: 'day',    order: 130, priority: 69,  continuousOnly: true,  name: 'それでも夕食は予定通り',       desc: 'ガッツリモード・難易度「忙しい」で夕食が取れて完走した', check: (g) => g.mode === 'continuous' && g.difficulty === 'busy' && !g.stats.dinnerBusy },
  { id: 'tc_dinner_cursed', cat: 'day',    order: 140, priority: 92,  continuousOnly: true,  name: '綱渡りのディナータイム',       desc: 'ガッツリモード・難易度「魔」で夕食が取れて完走した', check: (g) => g.mode === 'continuous' && g.difficulty === 'cursed' && !g.stats.dinnerBusy },
  { id: 'tc_detour_express',cat: 'day',    order: 150, priority: 74,  continuousOnly: true,  name: '影スジが役立つ時',             desc: '迂回特急が運行された日を完走した', check: (g) => g.mode === 'continuous' && (g.stats.detourExpressCount || 0) >= 1 },
  { id: 'tc_detour_full',   cat: 'day',    order: 160, priority: 90,  continuousOnly: true,  name: '強風の日の客人',               desc: '迂回特急が上下12本運行された日を完走した', check: (g) => g.mode === 'continuous' && (g.stats.detourExpressCount || 0) >= 12 },

  // --- 各モード・フォールバック（最後尾2個固定） ---
  { id: 'tc_endurance',     cat: 'clear',  order: 140, priority: 2,   continuousOnly: true,  fallback: true, name: '十二時間の鉄道守り', desc: 'ガッツリモード（12:00〜終電通し運行）を最後まで完走した', check: (g) => g.mode === 'continuous' },
  { id: 't_clear',          cat: 'clear',  order: 150, priority: 1,   continuousOnly: false, fallback: true, name: '一日の業務完了',     desc: '最後まで列車を見届け、本日の運行管理を締めくくった', check: () => true },
];

const PASSENGER_VOICE_CATALOG = [
  // ① 称号・プレイスタイル連動（14個）
  { id: 'pv01', tone: 'good', priority: 92, msg: 'は？今日ずっと定刻とか江西線どうした（最高）', match: (ctx) => ctx.cumDelay < 160 },
  { id: 'pv02', tone: 'good', priority: 84, msg: '珍しく1分も遅れずに帰宅できて気分がいい。', match: (ctx) => ctx.cumDelay < 180 },
  { id: 'pv03', tone: 'good', priority: 94, msg: '今日は全然電車遅れへんかったな～', match: (ctx) => ctx.mode === 'continuous' && ctx.hasTrophy('tc_iron') },
  { id: 'pv04', tone: 'good', priority: 90, msg: 'お昼頃にダイヤ乱れてたの？　気づかなかった。', match: (ctx) => ctx.mode === 'continuous' && ctx.cancelled === 0 && ctx.sysCounts.total >= 2 },
  { id: 'pv05', tone: 'good', priority: 96, msg: '今日マジで地獄だったけど家に辿り着けて感謝しかない🙏', match: (ctx) => ctx.difficulty === 'cursed' },
  { id: 'pv06', tone: 'good', priority: 91, msg: '今日みたいな大荒れの日に走ってくれるだけ感謝。', match: (ctx) => ctx.difficulty === 'cursed' },
  { id: 'pv07', tone: '',     priority: 76, msg: '普段と変わらない通勤のひととき。', match: (ctx) => ctx.hasTrophy('t_steady') || ctx.policyChanges <= 1 },
  { id: 'pv08', tone: 'good', priority: 88, msg: '臨機応変に捌かれててプロの仕事って感じ。', match: (ctx) => ctx.hasTrophy('tc_multi') || ctx.policyChanges >= 6 },
  { id: 'pv09', tone: 'good', priority: 86, msg: '判断がめちゃくちゃ早くて待ち時間が少なかった！', match: (ctx) => ctx.hasTrophy('tc_no_pause') && ctx.policyChanges >= 3 },
  { id: 'pv10', tone: 'good', priority: 84, msg: '終電がちゃんと時間通りに来て安心した。', match: (ctx) => ctx.finalDelay <= 3 },
  { id: 'pv11', tone: 'good', priority: 80, msg: 'ほとんど待たされずに乗れてストレスゼロで快適だった！', match: (ctx) => ctx.maxCrowd < 60 },
  { id: 'pv12', tone: 'good', priority: 88, msg: '待避せずそのまま先発してくれたの神！間に合った！！', match: (ctx) => ctx.fifoCount >= 2 || ctx.hasTrophy('tc_flow') },
  { id: 'pv13', tone: 'good', priority: 82, msg: '快速を先に通してくれたおかげで遅れず済んだ！', match: (ctx) => ctx.passingCount >= 2 },
  { id: 'pv14', tone: '',     priority: 20, msg: '今日も無事に家まで帰れた。ありがとう！', match: () => true },

  // ② 接続待ち・打ち切り・間隔調整・臨時停車（16個：対になる接続した／しない等は exclusiveGroup で重複抑止）
  { id: 'pv15', tone: 'good', priority: 94, exclusiveGroup: 'mashu_conn', msg: '馬洲で接続待ってくれたあああ助かった！！', match: (ctx) => !!ctx.stats.usedMashuConn },
  { id: 'pv16', tone: 'good', priority: 84, exclusiveGroup: 'mashu_conn', msg: '遅れてたけど馬洲の接続が繋がってギリ間に合った。', match: (ctx) => !!ctx.stats.usedMashuConn },
  { id: 'pv17', tone: 'warn', priority: 95, exclusiveGroup: 'mashu_conn', msg: 'おい馬洲！！目の前で快速行っちまったんだが！？待ってくれよ😭', match: (ctx) => !!ctx.stats.usedMashuCut },
  { id: 'pv18', tone: 'warn', priority: 85, exclusiveGroup: 'mashu_conn', msg: 'あと30秒待ってくれれば乗れたのに…。', match: (ctx) => !!ctx.stats.usedMashuCut },
  { id: 'pv19', tone: 'good', priority: 94, exclusiveGroup: 'kurie_conn', msg: '遅れてたのに栗江で津家線待ってた！今日イチ嬉しい', match: (ctx) => !!ctx.stats.usedKurieConn },
  { id: 'pv20', tone: 'good', priority: 84, exclusiveGroup: 'kurie_conn', msg: '津家線からの接続、遅れてたのに繋がって助かった。', match: (ctx) => !!ctx.stats.usedKurieConn },
  { id: 'pv21', tone: 'warn', priority: 78, exclusiveGroup: 'kurie_conn', msg: '栗江でなかなか電車発車しなかったな', match: (ctx) => ctx.sysCounts.total >= 2 && !ctx.stats.usedKurieConn },
  { id: 'pv22', tone: 'good', priority: 88, msg: '終電の接続、ちゃんと待っててくれて救われた！', match: (ctx) => (ctx.stats.finalConnWaitCount || 0) > 0 },
  { id: 'pv23', tone: 'good', priority: 86, msg: '途中駅止まりになったけどすぐ次が来たからよかった。', match: (ctx) => ctx.turnbackCount > 0 },
  { id: 'pv24', tone: 'good', priority: 83, msg: '寝てたら電車が馬洲止まりになって焦ったw', match: (ctx) => (ctx.stats.mashuTurnbackCount || 0) > 0 || (ctx.stats.mashuTurnbackCount === undefined && ctx.turnbackCount > 0 && !ctx.stats.usedKurie) },
  { id: 'pv25', tone: 'warn', priority: 85, msg: '電車、本日に限り栗江止まりだって！座れてたのに(怒)', match: (ctx) => !!ctx.stats.usedKurie },
  { id: 'pv25b', tone: 'good', priority: 86, msg: '不通でも区間運転で折り返してくれて助かった！', match: (ctx) => (ctx.stats.sectionOpCount || 0) >= 1 },
  { id: 'pv26', tone: 'warn', priority: 92, msg: '時間調整ってなに？？遅れてないのに止められて謎なんだけど', match: (ctx) => (ctx.stats.usedHeadwayMin || 0) >= 8 || ctx.headwayCount > 0 },
  { id: 'pv27', tone: 'good', priority: 80, msg: '時間調整だって、まぁ急いでないからいいけど', match: (ctx) => ctx.headwayCount >= 2 },
  { id: 'pv28', tone: 'good', priority: 95, msg: '各停死んでたのに快速が臨時停車してくれてガチ神対応', match: (ctx) => !!ctx.stats.usedExtraStop },
  { id: 'pv29', tone: 'warn', priority: 92, msg: 'ちょ待って快速乗ったのに各駅停まり始めて焦るｗｗｗ', match: (ctx) => !!ctx.stats.usedExtraStop },
  { id: 'pv30', tone: '',     priority: 76, msg: 'また駅で通過待ちか…まあ急ぎじゃないからいいか。', match: (ctx) => ctx.passingCount > 0 },

  // ③ 発生アクシデント・路線・種別連動（16個）
  { id: 'pv31', tone: '',     priority: 82, msg: '車内清掃で少し遅れた。飲みすぎには注意だな……', match: (ctx) => ctx.evCount('cleaning') > 0 },
  { id: 'pv32', tone: 'warn', priority: 84, msg: '急病人の方が早く良くなりますように…。', match: (ctx) => ctx.evCount('patient') > 0 },
  { id: 'pv33', tone: '',     priority: 82, msg: 'ドアの点検で少し停車、安全第一だから仕方ないね。', match: (ctx) => ctx.evCount('door_check') > 0 },
  { id: 'pv34', tone: 'warn', priority: 93, msg: '車両点検で全然動かん、これ絶対遅刻じゃん終わった……', match: (ctx) => ctx.evCount('vehicle_check') > 0 },
  { id: 'pv34b', tone: 'warn', priority: 83, msg: '車内トラブルの確認で少し止まったけどすぐ動いてよかった。', match: (ctx) => ctx.evCount('cabin_trouble') > 0 },
  { id: 'pv34c', tone: 'warn', priority: 85, msg: '床下から変な音がしたとかで少し遅延、何事もなくてよかった', match: (ctx) => ctx.evCount('unusual_sound') > 0 },
  { id: 'pv34d', tone: '',     priority: 81, msg: '雨のせいで電車が遅れてるな……', match: (ctx) => ctx.evCount('rain_boarding_delay') > 0 },
  { id: 'pv35', tone: 'warn', priority: 86, msg: '非常ボタン押されたみたい、無事でよかったけど…。', match: (ctx) => ctx.evCount('emergency_button') > 0 },
  { id: 'pv36', tone: 'warn', priority: 94, msg: 'また踏切安全確認とか言ってる、いい加減にしてくれ〜！', match: (ctx) => ctx.evCount('crossing_check') > 0 },
  { id: 'pv37', tone: 'bad',  priority: 96, msg: '線路立ち入りとか誰だよ！！予定全部吹き飛んだんだが💢', match: (ctx) => ctx.evCount('person_fall') > 0 || ctx.evCount('person_entry') > 0 },
  { id: 'pv38', tone: 'warn', priority: 95, msg: '津家線また動物とぶつかったんか、田舎すぎるｗ', match: (ctx) => ctx.evCount('animal_strike') > 0 },
  { id: 'pv39', tone: 'bad',  priority: 90, msg: '信号トラブルで立ち往生…復旧まで長かったなあ。', match: (ctx) => ctx.evCount('signal_trouble') > 0 },
  { id: 'pv39b', tone: 'bad', priority: 90, msg: 'ポイント故障で電車が動かん、配線多い駅は大変だなぁ……', match: (ctx) => ctx.evCount('point_failure') > 0 },
  { id: 'pv40', tone: 'warn', priority: 88, msg: '架線に何か飛んできたらしい、強風の日は怖いな。', match: (ctx) => ctx.evCount('overhead_object') > 0 },
  { id: 'pv40b', tone: '',    priority: 87, msg: '普段見ない特急がノンストップで通過してった！？強風の迂回かな。', match: (ctx) => ((ctx.stats && ctx.stats.detourExpressCount) || 0) >= 1 },
  { id: 'pv41', tone: '',     priority: 89, msg: '雨で徐行してたけど、まぁしゃーないよね', match: (ctx) => ctx.evCount('heavy_rain_slow') > 0 },
  { id: 'pv42', tone: 'warn', priority: 83, msg: '始発から遅れを引きずってるのかな？混んでるな。', match: (ctx) => ctx.evCount('external_delay') > 0 },
  { id: 'pv42b', tone: '',    priority: 77, msg: '貨物列車、待避線でじっと止まってた。お疲れさまです。', match: (ctx) => ((ctx.stats && ctx.stats.freightHoldCount) || 0) > 0 },
  { id: 'pv42c', tone: '',    priority: 76, msg: '津家線直通、支障中は連絡線のとこで待ってて本線開けてたの賢いな。', match: (ctx) => ((ctx.stats && ctx.stats.junctionWaitCount) || 0) > 0 },
  { id: 'pv43', tone: 'bad',  priority: 95, exclusiveGroup: 'cancelled', msg: 'は？？乗る予定の電車来ないんだけど！？泣きたい', match: (ctx) => ctx.cancelled > 0 },
  { id: 'pv44', tone: 'good', priority: 84, exclusiveGroup: 'cancelled', msg: '1本運休だったけど次の便で普通に帰れた。', match: (ctx) => ctx.cancelled === 1 },
  { id: 'pv45', tone: '',     priority: 72, msg: 'たまには特急で贅沢して帰りたいな', match: (ctx) => ctx.mode === 'continuous' || ctx.cumDelay < 80 },
  { id: 'pv46', tone: '',     priority: 65, msg: '複々線で並走してるのを見るとテンション上がる！', match: () => true },

  // ④ 不満度・時間帯・汎用（8個）
  { id: 'pv47', tone: 'warn', priority: 86, msg: 'ホームでずっと待たされてイライラが限界になったよ。', match: (ctx) => ctx.maxCrowd >= 75 },
  { id: 'pv48', tone: 'good', priority: 81, msg: 'だいぶ待たされたけど駅員さんの案内が丁寧で助かった。', match: (ctx) => ctx.maxCrowd >= 70 && ctx.cumDelay < 120 },
  { id: 'pv49', tone: '',     priority: 79, msg: 'こんな遅くまで運転お疲れさまです、気をつけて！', match: (ctx) => ctx.finalDelay >= 6 },
  { id: 'pv50', tone: 'good', priority: 68, msg: 'いつでも時間通りに走ってる日本の鉄道、すご。', match: (ctx) => ctx.finalDelay <= 5 },
  { id: 'pv51', tone: 'good', priority: 50, msg: 'ちょっと早く着きすぎちゃったかな～', match: (ctx) => ctx.cumDelay < 220 },
  { id: 'pv52', tone: 'good', priority: 40, msg: '鉄道会社の皆さん、今日も安全な運行をありがとう。', match: () => true },
  { id: 'pv53', tone: '',     priority: 35, msg: '多少遅れたけど無事に帰れたからまあヨシ！', match: (ctx) => ctx.cumDelay >= 15 },
  { id: 'pv54', tone: '',     priority: 25, msg: 'お気に入りの音楽聴きながら通学、幸せ！', match: () => true },
];

const DEPARTMENT_REPORTS = {
  station: {
    sender: '駅',
    avatar: 'station',
    mode: 'random',
    fallback: { tone: '', msg: 'いつもの一日でした。' },
    rules: [
      { tone: 'warn', msg: 'ホームでお待ちのお客様の不満が高まり誘導で手一杯でした。', when: (ctx) => (ctx.srcStats.maxCrowd || 0) >= 99.9 },
      { tone: 'warn', msg: '接続切った件で、お客様から怒られた……', when: (ctx) => !!ctx.srcStats.usedMashuCut },
      { tone: 'good', msg: '臨停させたり今日は機転が効くなぁ。', when: (ctx) => !!ctx.srcStats.usedExtraStop },
      { tone: 'bad', msg: '「いつまで電車来ないの？」ってコッチが聞きたいよ', when: (ctx) => !!ctx.hasManned100MinWait },
      { tone: 'bad', msg: '運休多発でもう疲れました……', when: (ctx) => ctx.cancelCnt >= (ctx.isCont ? 12 : 3) },
      { tone: '', msg: '遅延案内が続きましたが大きな混乱は回避です。', when: (ctx) => ctx.cumDelayInt >= (ctx.isCont ? 1500 : 400) },
    ],
  },
  crew: {
    sender: '乗務員',
    avatar: 'crew',
    mode: 'first',
    fallback: { tone: '', msg: '今日もいつもの一日だった。' },
    rules: [
      { tone: 'bad', msg: '今日の指令、ハズレだろ……', when: (ctx) => ctx.isCont ? (ctx.cancelCnt >= 10 && ctx.cumDelayInt >= 5000) : (ctx.cancelCnt >= 3 && ctx.cumDelayInt >= 800) },
      { tone: 'bad', msg: '貴重な睡眠時間が……', when: (ctx) => ctx.nightCumDelayInt >= (ctx.isCont ? 1500 : 450) },
      { tone: 'bad', msg: '「もう1本乗ってくれ」で何本乗ったんだよ', when: (ctx) => ctx.isCont ? (ctx.cancelCnt >= 8 || ctx.cumDelayInt >= 4000) : (ctx.cancelCnt >= 2 || ctx.cumDelayInt >= 700) },
      { tone: 'warn', msg: '食事を取るタイミングがない……', when: (ctx) => ctx.cumDelayInt >= (ctx.isCont ? 3000 : 600) },
      { tone: 'warn', msg: 'やっとトイレに行ける……', when: (ctx) => ctx.cumDelayInt >= (ctx.isCont ? 1500 : 300) },
    ],
  },
  fleet: {
    sender: '車両運用',
    avatar: 'fleet',
    mode: 'random',
    fallback: { tone: '', msg: '平常通りの車両運用です。' },
    rules: [
      { tone: 'bad', msg: '車両運用は明朝も乱れそうです……', when: (ctx) => ctx.driftInt >= 8 },
      { tone: 'good', msg: '栗江折返しとは機転が効くな今日の指令は。', when: (ctx) => !!ctx.srcStats.usedKurie },
      { tone: 'warn', msg: '運休分の差し替え運用、車庫側で調整済みです。', when: (ctx) => ctx.cancelCnt >= (ctx.isCont ? 5 : 2) },
      { tone: 'warn', msg: '車両運用が少し混乱しています。', when: (ctx) => ctx.driftInt >= 4 || (ctx.srcStats.turnbackCount || 0) >= 3 },
      { tone: '', msg: 'この程度の運用ズレなら許容範囲', when: (ctx) => ctx.driftInt >= 1 },
    ],
  },
  track: {
    sender: '保線',
    avatar: 'track',
    mode: 'first',
    fallback: { tone: '', msg: '今夜の作業は予定通り実施します' },
    rules: [
      { tone: 'bad', msg: '今日の夜間作業は中止です……', when: (ctx) => ctx.fDelayInt >= 60 },
      { tone: 'warn', msg: '終電遅れのため今夜の点検区間を縮小します。', when: (ctx) => ctx.fDelayInt >= 30 },
      { tone: 'warn', msg: '終電が少し押しましたが点検作業は実施できます。', when: (ctx) => ctx.fDelayInt >= 16 },
      { tone: 'warn', msg: '昼間トラブルが起きた箇所、再点検します', when: (ctx) => (ctx.sysCounts.line || 0) >= 1 },
      { tone: '', msg: '終電の通過を確認、作業を開始します', when: (ctx) => ctx.runState.mode === 'continuous' || ctx.runState.difficulty === 'cursed' },
    ],
  },
};

const HELP_GUIDE_HTML = `
    <div class="help-item"><h4>あそびかた</h4>トラブルで乱れたダイヤを整理して、終電まで安全に運行をつなぎます。画面右下のレバーで、いつでも速度変更や一時停止ができます。タイトル画面で貨物列車の有無を選ぶことでも難易度を調整できます。</div>
    <div class="help-item"><h4>カメラ移動（画面酔い対策）</h4>画面の自動ズームで酔いやすい場合は、タイトル画面または音量設定から切り替えられます。<br>・<b>通常</b>：対象駅を大きく拡大します。<br>・<b>控えめ</b>：拡大と動きを弱めて軽く寄せます。<br>・<b>オフ</b>：自動移動を行わず、最下段の判断時は別窓を1列上へずらします。<br>※手動のピンチ・ホイール・ドラッグ拡大はどの設定でも使えます。</div>
    <div class="help-item"><h4>運行判断（「別窓」と「おまかせ」）</h4>遅れや列車どうしの接近が起きると自動で止まり、次の対応を選べます（別窓が出ている間も速度レバー操作や「全体を見る」が可能です）。<br>
      ・<strong>接続待ち</strong>：遅れている相手列車を待ってから発車します。<br>
      ・<strong>臨時待避</strong>：各停を待避線へ入れ、後ろの快速・特急を先に通します。<br>
      ・<strong>間隔調整</strong>：団子運転を防ぐため、各停を発車まで少し待たせます。<br>
      ・<strong>経路変更</strong>：複々線の列車線で快速・特急が止まった時、後続を渡り線で電車線へ逃がします。<br>
      ・<strong>臨時停車</strong>：前が開きすぎた時、通過駅に快速を止めます。<br>
      ・<strong>打ち切り折返し</strong>：大きく遅れた列車を途中の駅で折り返させます（終電は対象外）。<br>
      ・<strong>区間運転</strong>：全線不通時、折返し設備（女土中線・栗江引き上げ線・草南）で動かせる区間のみ折り返し運転します。女土中線に待避中の上り旅客列車がいれば即時折返しを優先し、塞がり中は斗々川で8分抑止のうえ1件まで予約できます。馬東〜舞原不通時は栗江の下り各停を優先します（特急栗江行の到着見込みは予約扱い）。<br>
      ※ 列車が混み合う場面では「おまかせ」で自動整理もできます。</div>
    <div class="help-item"><h4>不満度バーと自動抑止</h4>駅名の下のバーは、列車を待つお客様の<strong>不満度</strong>です。電車が着くとゼロになりますが、予定より間隔が空くと赤く伸びます。また先でトラブルがあると手前の駅で赤い「<strong>抑止！</strong>」が出て自動で出発を見合わせます。</div>
    <div class="help-item"><h4>路線・列車と「時刻表・路線図」</h4>下3段が<strong>本線</strong>（洛条〜舞原）、最上段が全線単線の<strong>津家線</strong>（栗江〜津家）です。<br>
      ・<strong>橙=特急 / 赤=快速 / 青=各停 / 緑=津家線・直通 / 灰=回送・貨物</strong>（回送・貨物にお客様は乗りません）。<br>
      ・<strong>迂回特急（橙「迂」）</strong>：ガッツリモード（「平和な一日」除く）で他線が強風見合わせになった日に限り、洛条〜舞原間をノンストップ通過運転します（乗降・需要なし／確定後のみ時刻表に「迂」と通過時刻で表示）。<br>
      駅の停車パターンや発車時刻は「時刻表・路線図」から確認できます。</div>
    <div class="help-item"><h4>主な駅の設備</h4>
      ・<strong>洛条〜栗江</strong>：内側線（電車線・各停）と外側線（列車線・快速/特急/回送/貨物）に分かれる複々線です（支線直通の下りは列車線、上りは栗江発車後に列車線→電車線へ転線）。栗江では引き上げ線を使った下り折返しと支線接続を行います。津家線直通の下り列車は、支線側が支障で進めない時は1列車だけ接続線（合流単線手前）へ退避待機して本線の番線を空けます（対向列車は栗江へ進入可）。<br>
      ・<strong>馬洲</strong>：車庫があり、待避や下り／上り各停の打ち切りができます。<br>
      ・<strong>女土</strong>：上りの待避と大幅遅延時の打ち切りができる中線があります。<br>
      ・<strong>舞原・津家線</strong>：終点2面4線の舞原、途中の6駅ですれ違いを行う津家線があります。</div>
    <div class="help-item"><h4>貨物列車について</h4>
      ・<strong>待避設備</strong>：<strong>赤線</strong>（是非・本岸寺・栗江・馬洲・鶴翼市下り・彦江中線）は貨物専用、<strong>青線</strong>（鶴翼市上り・斗々川下り・河師中線）は貨客両用待避線です。他の旅客待避線には原則として入れません。<br>
      ・<strong>運休と遅延</strong>：難易度「平和」「普通」では一部列車が運休します。また貨物列車の遅延は旅客積算遅延とは別枠で表示されます。<br>
      ・<strong>貨物列車の抑止解除</strong>：全線抑止が発生すると貨物列車は至近の待避線等へ収容され（「貨物列車抑止」として記録）、抑止解消の10分後から「個別選択」または「おまかせ」で抑止解除を指示できます（本線上抑止は事象解消とともに自動解除）。</div>
    <div class="help-item"><h4>魔の一日の天候変化</h4>ガッツリモード・難易度「魔の一日」では、18%の確率で窓の背景が雷雨となり、通常より遅延やトラブルが発生しやすくなります。</div>
    <div class="help-item"><h4>おわったあと（業務日報・称号図鑑・リプレイ）</h4>勤務終了後は結果画面とリプレイで運行を振り返れます。プレイ記録や獲得した称号は「業務日報・称号図鑑」に残ります。称号の新規解放は1回の勤務につき最大3個までです（獲得済み称号と完走の基本称号は枠を消費しません）。</div>
    <div class="help-item">このゲームにおいて、人身事故や脱線事故は発生しません。</div>
  `;

registerScenarioPart('kosei', 'texts', {
  MAX_NEW_TROPHIES_PER_RUN,
  TROPHY_CATEGORIES,
  TROPHIES,
  PASSENGER_VOICE_CATALOG,
  departmentReports: DEPARTMENT_REPORTS,
  helpGuideHtml: HELP_GUIDE_HTML,
});
})();
