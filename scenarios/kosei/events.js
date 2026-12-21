'use strict';

(() => {
const DIFFICULTIES = {
  peaceful: {
    id: 'peaceful',
    level: 0,
    label: '平和な一日',
    sub: 'あまりトラブルは起きません',
    rate: 0.20,
    incidentRate: 0.15,
  },
  normal: {
    id: 'normal',
    level: 1,
    label: '普通の一日',
    sub: '多少のダイヤ乱れが起こります',
    rate: 0.30,
    incidentRate: 0.28,
  },
  busy: {
    id: 'busy',
    level: 2,
    label: '忙しい一日',
    sub: 'ダイヤ乱れが起こります',
    rate: 0.4,
    incidentRate: 0.4,
  },
  cursed: {
    id: 'cursed',
    level: 3,
    label: '魔の一日',
    sub: 'あらゆるトラブルが多発します',
    rate: 0.8,
    incidentRate: 0.8,
    exMode: {
      mode: 'continuous',
      chance: 0.18,
      targetGroupId: 'major',
      maxActiveGroup: 2,
      groupCooldownNormal: [55, 95],
      rainEventId: 'heavy_rain_slow',
      rainDurScale: 1.3,
      rainTriggerChance: 0.65,
    },
  },
};

const GAME_MODES = {
  split: {
    id: 'split',
    label: '手軽に',
    sub: '昼・夕・終電を抜粋（約5分）',
    startBtnText: '業務開始！',
    playable: true,
    durationScale: 1.0,
    extendScale: 1.0,
    externalDelayScale: 1.0,
    cooldownScale: 0.65,
    initDelayScale: 0.65,
  },
  continuous: {
    id: 'continuous',
    label: 'ガッツリ',
    sub: '昼〜終電を通し運行（約10分）',
    startBtnText: '業務開始！',
    playable: true,
    startMin: 12 * 60,
    endMin: 24 * 60 + 30,
    durationScale: [1.2, 2.0],
    extendScale: 1.5,
    externalDelayScale: 1.3,
    cooldownScale: 1.15,
  },
};

const TIME_BANDS = [
  {
    id: 0, key: 'day', name: '昼',
    startMin: 12 * 60, endMin: 17 * 60 + 30,
    minPerRealSec: 120 / 90,
    rush: false, isFinalBand: false,
    crowdRate: 0.90,
    nominalHeadwayMin: 15,
  },
  {
    id: 1, key: 'evening', name: '夕',
    startMin: 17 * 60 + 30, endMin: 19 * 60 + 30,
    minPerRealSec: 120 / 120,
    rush: true, isFinalBand: false,
    crowdRate: 1.45,
    nominalHeadwayMin: 15,
  },
  {
    id: 2, key: 'night', name: '夜',
    startMin: 19 * 60 + 30, endMin: 22 * 60 + 30,
    minPerRealSec: 120 / 90,
    rush: false, isFinalBand: false,
    crowdRate: 0.95,
    nominalHeadwayMin: 15,
  },
  {
    id: 3, key: 'late', name: '終電',
    startMin: 22 * 60 + 30, endMin: 24 * 60 + 30,
    minPerRealSec: 120 / 90,
    rush: false, isFinalBand: true,
    crowdRate: 0.85,
    nominalHeadwayMin: 20,
  },
];

const PHASES = [
  {
    id: 0, key: 'day', name: '昼',
    startMin: 12 * 60, endMin: 14 * 60, realSec: 90,
    rush: false, isFinalPhase: false,
    crowdRate: 0.90,
    cutinLabel: '昼の部へ移行',
    radioStart: '昼の部 監視開始',
    nominalHeadwayMin: 15,
  },
  {
    id: 1, key: 'evening', name: '夕',
    startMin: 17 * 60 + 30, endMin: 19 * 60 + 30, realSec: 120,
    rush: true, isFinalPhase: false,
    crowdRate: 1.45,
    cutinLabel: '夕方ラッシュへ移行',
    radioStart: '夕方ラッシュ開始',
    nominalHeadwayMin: 15,
  },
  {
    id: 2, key: 'late', name: '終電',
    startMin: 22 * 60 + 30, endMin: 24 * 60 + 30, realSec: 90,
    rush: false, isFinalPhase: true,
    crowdRate: 0.85,
    cutinLabel: '終電時間帯へ移行',
    radioStart: '終電帯 監視開始',
    nominalHeadwayMin: 20,
  },
];

const CONTINUOUS_PHASE = {
  id: 0,
  key: 'continuous',
  name: '昼',
  startMin: 12 * 60,
  endMin: 24 * 60 + 30,
  realSec: 600,
  rush: false,
  isFinalPhase: true,
  isContinuous: true,
  crowdRate: 0.90,
  radioStart: '通し勤務 開始（12:00〜終電）',
  nominalHeadwayMin: 15,
};


const TIMED_PHASE_LOGS = [
  { id: 'omen_13',   targetMin: 13 * 60, onlyCursedEx: true, countAsBreak: false, lookbackMin: 0,  minDelayMin: 9999, normalMsg: '何か嫌な予感がする……杞憂に終わればいいけど', busyMsg: '何か嫌な予感がする……杞憂に終わればいいけど' },
  { id: 'smoke_14',  targetMin: 14 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '一服しました',                 busyMsg: '一服する暇もありませんでした' },
  { id: 'break_16',  targetMin: 16 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '小休憩しました',               busyMsg: '少し休む暇もありません' },
  { id: 'dinner_18', targetMin: 18 * 60, lookbackMin: 60, minDelayMin: 20, statsFlag: 'dinnerBusy', normalMsg: '夕食を食べながら監視します',   busyMsg: '夕食の時間ですが、取る暇がありません' },
  { id: 'smoke_21',  targetMin: 21 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '一服しました',                 busyMsg: '一服する暇もありませんでした' },
  { id: 'break_23',  targetMin: 23 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '小休憩しました',               busyMsg: '少し休む暇もありません' },
];

const DISRUPTION_GROUPS = {
  major: {
    id: 'major',
    maxActive: 1,
    rateKey: 'incidentRate',
    dayStartOffsetMin: 55,
    phaseInitDelayMin: { normal: [30, 46], rush: [22, 38] },
    cooldownMin: { normal: [75, 105], rush: [55, 85] },
  },
};

const ACCIDENT_EVENTS = [
  // --- 当該列車のみ（train_stop） ---
  {
    id: 'cleaning',
    label: '車内清掃',
    category: 'train_stop',
    enabled: true,
    rateKey: 'rate',
    allowDwelling: false,
    requirePassenger: true,
    // 有人駅限定・時間帯重み（昼 x0.3 / 夕 x0.8 / 夜・深夜 x1.5）
    targetFilter: (st) => st.tier !== 'unmanned',
    bandRateMult: { day: 0.3, evening: 0.8, night: 1.5, late: 1.5 },
    dayStartOffsetMin: 26,
    phaseInitDelayMin: { normal: [18, 36], rush: [18, 36] },
    cooldownMin: { normal: [125, 185], rush: [125, 185] },
    retryMin: 10,
    durationMin: { normal: [4, 7], rush: [4, 7] },
    scaleDurationByMode: false,
    bubbleText: '車内清掃',
    doneText: '清掃完了',
    bubbleColor: '#d97706',
  },
  {
    id: 'patient',
    label: '急病人救護',
    category: 'train_stop',
    enabled: true,
    rateKey: 'rate',
    allowDwelling: true,
    requirePassenger: true,
    // 起終点駅（エンジン側除外）と無人駅では発生しない
    targetFilter: (st) => st.tier !== 'unmanned',
    dayStartOffsetMin: 40,
    phaseInitDelayMin: { normal: [22, 42], rush: [20, 38] },
    cooldownMin: { normal: [150, 220], rush: [105, 155] },
    retryMin: 10,
    durationMin: { normal: [5, 10], rush: [5, 10] },
    modeDurationScale: { continuous: [1.0, 1.4] },
    bubbleText: '急病人救護',
    doneText: '救護完了',
    bubbleColor: '#e11d48',
  },
  {
    id: 'door_check',
    label: 'ドア点検',
    category: 'train_stop',
    enabled: true,
    minDifficulty: 'normal', // 平和では発生しない
    rateKey: 'rate',
    allowDwelling: true,
    requirePassenger: true,
    lineIds: ['main'],
    targetFilter: (st) => Array.isArray(st.stopClasses) && st.stopClasses.includes('rapid'),
    dayStartOffsetMin: 32,
    phaseInitDelayMin: { normal: [20, 38], rush: [16, 30] },
    cooldownMin: { normal: [130, 190], rush: [90, 140] },
    retryMin: 10,
    durationMin: { normal: [3, 6], rush: [3, 6] },
    modeDurationScale: { continuous: [1.0, 1.6] },
    bubbleText: 'ドア点検',
    doneText: 'ドア点検完了',
    bubbleColor: '#d97706',
  },
  {
    id: 'vehicle_check',
    label: '車両点検',
    category: 'train_stop',
    enabled: true,
    minDifficulty: 'normal', // 平和では発生しない
    rateKey: 'incidentRate',
    allowDwelling: true,
    requirePassenger: false, // 回送・特急含む全列車対象
    dayStartOffsetMin: 55,
    phaseInitDelayMin: { normal: [32, 54], rush: [28, 48] },
    cooldownMin: { normal: [210, 300], rush: [175, 255] },
    retryMin: 12,
    durationMin: { normal: [12, 18], rush: [12, 18] },
    modeDurationScale: { continuous: [1.1, 2.0] },
    bubbleText: '車両点検',
    doneText: '車両点検完了',
    bubbleColor: '#dc2626',
  },
  {
    id: 'cabin_trouble',
    label: '車内トラブル',
    category: 'train_stop',
    enabled: true,
    rateKey: 'rate',
    allowDwelling: true,
    requirePassenger: true,
    dayStartOffsetMin: 40,
    phaseInitDelayMin: { normal: [28, 52], rush: [20, 40] },
    cooldownMin: { normal: [175, 255], rush: [125, 185] },
    retryMin: 10,
    durationMin: { normal: [3, 6], rush: [4, 7] },
    modeDurationScale: { continuous: [1.0, 1.5] },
    bubbleText: '車内トラブル',
    doneText: '安全確認完了',
    bubbleColor: '#d97706',
  },
  {
    id: 'unusual_sound',
    label: '異音感知',
    category: 'train_stop',
    enabled: true,
    minDifficulty: 'normal', // 平和では発生しない
    rateKey: 'incidentRate',
    allowDwelling: false,
    requirePassenger: false, // 回送・特急含む全列車対象
    dayStartOffsetMin: 55,
    phaseInitDelayMin: { normal: [42, 72], rush: [34, 62] },
    cooldownMin: { normal: [220, 320], rush: [190, 280] },
    retryMin: 12,
    durationMin: { normal: [4, 7], rush: [4, 7] },
    modeDurationScale: { continuous: [1.0, 1.6] },
    bubbleText: '異音感知',
    doneText: '安全確認完了',
    bubbleColor: '#d97706',
  },
  {
    id: 'rain_boarding_delay',
    label: '雨による乗降遅延',
    category: 'train_stop',
    enabled: true,
    difficulties: ['cursed'], // 魔の一日（雨天）のみ
    rateKey: 'rate',
    allowDwelling: true,
    requirePassenger: true,
    activeMinRange: [15 * 60, 19 * 60], // 下校〜ラッシュ時間帯（15:00〜19:00）
    // 無人駅は 15:00〜16:00 の下校時間帯のみ発生対象
    targetFilter: (st, simMin = 0) => (st.tier !== 'unmanned') || (simMin >= 15 * 60 && simMin < 16 * 60),
    perRunRateRange: [0.38, 1.25], // 雨足の強弱により通し最低6回〜最大20回程度へ調整
    minSessionRate: 0.30,
    maxSessionRate: 0.95,
    phaseInitDelayMin: { normal: [2, 8], rush: [2, 8] },
    cooldownMin: { normal: [8, 13], rush: [7, 11] },
    retryMin: 3,
    durationMin: { normal: [1, 2], rush: [1, 2] },
    scaleDurationByMode: false,
    bubbleText: 'お客様混雑',
    doneText: '乗降完了',
    bubbleColor: '#0284c7',
    seHighFreq: true,
  },

  // --- 他路線遅延流入（external_delay） ---
  {
    id: 'external_delay',
    label: '他路線遅延流入',
    category: 'external_delay',
    enabled: true,
    rateKey: 'rate',
    lineIds: ['main'],
    dirs: ['down'],
    dayStartOffsetMin: 15,
    phaseInitDelayMin: { normal: [10, 22], rush: [10, 22] },
    cooldownMin: { normal: [40, 56], rush: [24, 40] },
    normalDelayMin: [6, 13],
    bigDelayRushChance: 0.35,
    bigDelayMin: [20, 25],
    targetFilter: (st) => !!st.externalConn,
  },

  // --- 駅・区間抑止トラブル（disruption / major グループ） ---
  {
    id: 'emergency_button',
    label: '非常停止ボタン鳴動',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    weight: 1.0,
    targetScope: 'station',
    lineIds: ['main'],
    targetFilter: (st) => !!st.emergencyButton,
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [11, 19], rush: [16, 23] },
    modeDurationScale: { continuous: [1.1, 1.5] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'crossing_check',
    label: '踏切安全確認',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    weight: 1.0,
    targetScope: 'segment',
    requireTrainPresence: 'present_or_approaching',
    // 本線踏切あり14区間 + 支線（栗江〜南瑞口）5区間
    lineIds: ['main', 'tsuka'],
    targetFilter: (seg) => !!seg.hasCrossing,
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [11, 19], rush: [16, 23] },
    modeDurationScale: { continuous: [1.1, 1.5] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'person_fall',
    label: '線路内に人転落',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    minDifficulty: 'busy', // 平和・普通では発生しない
    weight: 0.85,
    targetScope: 'station',
    requireTrainPresence: 'present_or_approaching',
    lineIds: ['main'],
    targetFilter: (st) => Array.isArray(st.stopClasses) && st.stopClasses.includes('rapid'),
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [13, 23], rush: [13, 23] },
    modeDurationScale: { continuous: [1.1, 1.5] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'person_entry',
    label: '線路内人立入',
    bubbleText: '線路内人立入',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    weight: 1.0,
    targetScope: 'segment',
    requireTrainPresence: 'present_or_approaching',
    lineIds: ['main', 'tsuka'], // 洛条〜江都の駅間は network.js の excludeEvents で除外
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [9, 15], rush: [13, 18] },
    modeDurationScale: { continuous: [1.1, 1.5] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'animal_strike',
    label: '動物との接触',
    bubbleText: '動物と接触',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    minDifficulty: 'busy', // 平和・普通では発生しない
    weight: 0.8,
    targetScope: 'segment',
    requireTrainPresence: 'running',
    lineIds: ['tsuka'],
    requiredTags: ['animal_zone'], // 支線の津家〜忍賀、三隈〜足山のみ
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [16, 23], rush: [16, 23] },
    modeDurationScale: { continuous: [1.2, 3.0] },
    extendChance: 0.25,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'signal_trouble',
    label: '信号トラブル',
    bubbleText: '信号故障',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    minDifficulty: 'busy', // 平和・普通では発生しない
    weight: 0.85,
    targetScope: 'station',
    lineIds: ['main', 'tsuka'],
    requiredTags: ['signal_hub'], // 川科・栗江・馬洲・斗々川・南瑞口のみ
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [16, 23], rush: [16, 23] },
    modeDurationScale: { continuous: [2.0, 5.0] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'point_failure',
    label: 'ポイント故障',
    bubbleText: 'ポイント故障',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    minDifficulty: 'busy', // 平和・普通では発生しない
    weight: 0.85,
    targetScope: 'station',
    lineIds: ['main', 'tsuka'],
    requiredTags: ['point_hub'], // 栗江・馬洲・舞原・女土・南瑞口のみ
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [16, 23], rush: [16, 23] },
    modeDurationScale: { continuous: [2.0, 5.0] },
    extendChance: 0.32,
    extendLeadMin: 4,
    extendMin: 6,
  },
  {
    id: 'overhead_object',
    label: '架線に飛来物',
    category: 'disruption',
    disruptionGroup: 'major',
    enabled: true,
    difficulties: ['busy'], // 通常は忙しい一日のみ。雷雨時は内部フラグ経由で発生
    allowInCursedEx: true,
    weight: 0.85,
    targetScope: 'segment',
    lineIds: ['main', 'tsuka'], // すべての区間が対象
    effect: { mode: 'halt', trackGroups: 'all' },
    durationMin: { normal: [16, 23], rush: [16, 23] },
    modeDurationScale: { continuous: [1.2, 3.0] },
    extendChance: 0.3,
    extendLeadMin: 4,
    extendMin: 6,
  },

  // --- 独立枠の複数区間徐行トラブル（30分前予告＋50%空振り対応） ---
  {
    id: 'heavy_rain_slow',
    label: '大雨徐行',
    warningLabel: '雨規制の可能性',
    category: 'disruption',
    disruptionGroup: null,
    maxActive: 1,
    enabled: true,
    minDifficulty: 'cursed', // 平和・普通・忙しいでは発生しない（魔の一日のみ）
    rateKey: 'incidentRate',
    targetScope: 'multi_segment',
    multiRanges: [
      { lineId: 'main',  startSt: 'bato',         endSt: 'hikoe' }, // 馬東〜彦江
      { lineId: 'tsuka', startSt: 'kurie_branch', endSt: 'tsuka' }, // 支線全区間
    ],
    minSpanSegs: 3,
    maxSpanSegs: 6,
    dayStartOffsetMin: 10,
    phaseInitDelayMin: { normal: [8, 18], rush: [8, 18] },
    cooldownMin: { normal: [70, 100], rush: [65, 95] },
    warningLeadMin: 30,          // 30分前から予告表示
    warningTriggerChance: 0.5,   // 50%で規制なし終了、50%で本規制突入
    warningMissMsg: '雨量低下・規制見送り',
    warningMissStatKey: 'rainWarningMissCount',
    effect: { mode: 'slow', trackGroups: 'all' },
    slowTimeMultipliers: [2, 3], // 所要時間 x2 もしくは x3
    slowLabels: { 2: '大雨徐行', 3: '豪雨徐行' },
    durationMin: { normal: [20, 30], rush: [20, 30] },
    modeDurationScale: { continuous: [2.5, 6.0] },
    extendChance: 0,
  },

  // --- 他路線接続待ち（origin_wait：全難易度共通・3〜8分） ---
  {
    id: 'final_conn_wait',
    label: '他路線接続待ち',
    category: 'origin_wait',
    enabled: true,
    rateKey: 'rate',
    onlyFinalPhase: true, // 洛条は従来通り終電帯のみ
    countsAsFinalConnWait: true,
    requirePassenger: true,
    fixedStartMin: 23 * 60 + 35, // 23:35〜24:20（抜粋・通し共通）
    cutoffBeforeEndMin: 10,
    cooldownMin: { normal: [24, 38], rush: [24, 38] },
    durationMin: { normal: [3, 8], rush: [3, 8] },
    scaleDurationByMode: false,
    bubbleText: '接続待ち',
    doneText: '接続完了・発車',
    bubbleColor: '#d97706',
    targetFilter: (st) => st.id === 'rakujo',
  },
  {
    id: 'maibara_conn_wait',
    label: '他路線接続待ち',
    category: 'origin_wait',
    enabled: true,
    rateKey: 'rate',
    onlyFinalPhase: false, // 舞原は終日発生する可能性あり
    countsAsFinalConnWaitOnlyInFinalBand: true,
    requirePassenger: true,
    dayStartOffsetMin: 18,
    phaseInitDelayMin: { normal: [12, 26], rush: [12, 26] },
    cutoffBeforeEndMin: 10,
    cooldownMin: { normal: [28, 44], rush: [24, 38] },
    durationMin: { normal: [3, 8], rush: [3, 8] },
    scaleDurationByMode: false,
    bubbleText: '接続待ち',
    doneText: '接続完了・発車',
    bubbleColor: '#d97706',
    targetFilter: (st) => st.id === 'maibara',
  },
];

const SKY_WINDOW_SCENES = {
  day_sunny: {
    label: '昼・晴れ', skyTop: '#1d4ed8', skyMid: '#3b82f6', skyBot: '#bae6fd',
    celestial: 'sun', stars: 0, cloudStyle: 'white', rain: false,
    hillFar: '#15803d', hillNear: '#064e3b', cityLights: 'none',
  },
  evening_sunny: {
    label: '夕方・晴れ', skyTop: '#312e81', skyMid: '#ea580c', skyBot: '#fde047',
    celestial: 'sunset', stars: 0, cloudStyle: 'sunset', rain: false,
    hillFar: '#4c1d95', hillNear: '#1e1b4b', cityLights: 'warm',
  },
  night_sunny: {
    label: '夜・晴れ', skyTop: '#020617', skyMid: '#0f172a', skyBot: '#1e3a8a',
    celestial: 'moon', stars: 1, cloudStyle: 'none', rain: false,
    hillFar: '#0f172a', hillNear: '#090d16', cityLights: 'warm',
  },
  late_sunny: {
    label: '深夜・晴れ', skyTop: '#01030a', skyMid: '#050814', skyBot: '#0f172a',
    celestial: 'dim_moon', stars: 2, cloudStyle: 'none', rain: false,
    hillFar: '#070a12', hillNear: '#020408', cityLights: 'sparse',
  },
  day_rain: {
    label: '昼・雨', skyTop: '#334155', skyMid: '#475569', skyBot: '#94a3b8',
    celestial: 'none', stars: 0, cloudStyle: 'storm', rain: 'day',
    hillFar: '#1e293b', hillNear: '#0f172a', cityLights: 'none',
  },
  evening_rain: {
    label: '夕方・雨', skyTop: '#1e1b2e', skyMid: '#4c2c3b', skyBot: '#7c4d3e',
    celestial: 'none', stars: 0, cloudStyle: 'storm', rain: 'evening',
    hillFar: '#1f1624', hillNear: '#0f0b14', cityLights: 'blur',
  },
  night_rain: {
    label: '夜・雨', skyTop: '#030712', skyMid: '#0f172a', skyBot: '#1e293b',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'night',
    hillFar: '#090e17', hillNear: '#03060c', cityLights: 'blur',
  },
  late_rain: {
    label: '深夜・雨', skyTop: '#010208', skyMid: '#060913', skyBot: '#0c1220',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'late',
    hillFar: '#04060c', hillNear: '#010205', cityLights: 'sparse',
  },
  day_thunder: {
    label: '昼・雷雨', skyTop: '#1e293b', skyMid: '#334155', skyBot: '#64748b',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'day', thunder: true,
    hillFar: '#0f172a', hillNear: '#020617', cityLights: 'none',
  },
  evening_thunder: {
    label: '夕方・雷雨', skyTop: '#131020', skyMid: '#3b1d2e', skyBot: '#5c3329',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'evening', thunder: true,
    hillFar: '#120d17', hillNear: '#08050b', cityLights: 'blur',
  },
  night_thunder: {
    label: '夜・雷雨', skyTop: '#01040c', skyMid: '#090f20', skyBot: '#152036',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'night', thunder: true,
    hillFar: '#050810', hillNear: '#020308', cityLights: 'blur',
  },
  late_thunder: {
    label: '深夜・雷雨', skyTop: '#000105', skyMid: '#030610', skyBot: '#090e1c',
    celestial: 'none', stars: 0, cloudStyle: 'dark_storm', rain: 'late', thunder: true,
    hillFar: '#020408', hillNear: '#000103', cityLights: 'sparse',
  },
};

// 将来の24時間勤務・勤務交代（例：12:00〜翌9:00 / 9:00〜翌12:00）向け担当定義
// startOffsetMin / endOffsetMin は勤務開始からの経過分（絶対時刻 startAbsMin / endAbsMin も併用可）
const SHIFT_ROSTER = [
  {
    id: 'full_shift',
    dispatcherId: 'uya',
    useSelectedDispatcher: true,
    startOffsetMin: 0,
    endOffsetMin: null,
  },
];

// 将来の5日キャンペーン・連続イベント・魔ex確定日向け方針定義（現在の1日勤務には未適用）
const CAMPAIGN_POLICY = {
  enabled: false,
  defaultTotalDays: 5,
  daySwitchClockMin: 12 * 60,
  shiftDurationMin: 24 * 60,
  difficultyPlan: {
    centerOnSelected: true,
    cursedRules: {
      allowedDifficulties: ['busy', 'cursed'],
      forbidPeaceful: true,
      guaranteedCursedExDayRange: [2, 4],
      afterCursedExDifficulty: 'busy',
    },
  },
  continuousEventSchema: {
    stages: ['omen', 'active', 'aftermath', 'recovery'],
    carryoverFields: ['activeEventId', 'stage', 'affectedLines', 'residualDelayFactor', 'weatherScene'],
  },
  continuousEventTypes: [],
};

// 追加準備工事（事象と判断の追加口）:
// 既存事象の確率・判断条件は変えず、判断閾値・おまかせ方針・安全ガードの責務を分離記録する入口。
const EVENT_REGISTRY_META = {
  schemaVersion: 1,
  extensionPoints: {
    disruptions: 'ACCIDENT_EVENTS',
    continuousEvents: 'CAMPAIGN_POLICY.continuousEventTypes',
    decisions: 'DECISION_POLICIES',
  },
  supportedLocationAttrs: ['lineIds', 'requiredTags', 'excludedTags', 'targetFilter', 'multiRanges'],
  supportedRateAxes: ['rateKey', 'minDifficulty', 'difficulties', 'difficultyRateMult', 'bandRateMult', 'dayKindRates'],
};

const DECISION_POLICIES = {
  turnback: {
    modalThresholdPolicy: 'station_layout_turnback_minDelayMin',
    autoPolicyKey: 'turnbackMinDelay',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['not_last_train', 'turnback_capacity_available', 'manual_override_preserved'],
  },
  pairConn: {
    modalThresholdPolicy: 'dispatcher.decisionThresholds.pairConnModalMinDelay',
    autoPolicyKey: 'pairConnMaxFeederDelay',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['same_track_rear_feeder_deadlock_guard', 'manual_conn_max_wait_fixed', 'manual_override_preserved'],
  },
  headway: {
    modalThresholdPolicy: 'timetable_headway_gap',
    autoPolicyKey: 'headwayMaxHoldMin',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['single_track_clearance', 'manual_override_preserved'],
  },
  passing: {
    modalThresholdPolicy: 'approaching_higher_priority_with_siding',
    autoPolicyKey: 'passing',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['siding_capacity_and_usage_guard', 'stalled_target_release_guard', 'manual_override_preserved'],
  },
  reroute: {
    modalThresholdPolicy: 'quad_track_blocked_with_crossover',
    autoPolicyKey: 'reroute',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['detour_track_clear_guard', 'manual_override_preserved'],
  },
  sectionOp: {
    modalThresholdPolicy: 'line_halt_with_turnback_facility',
    autoPolicyKey: 'sectionOp',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['turnback_facility_capacity_guard', 'manual_override_preserved'],
  },
  extraStop: {
    modalThresholdPolicy: 'pass_gap_and_crowd_threshold',
    autoPolicyKey: 'extraStop',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['station_stop_capability_guard', 'manual_override_preserved'],
  },
  freightReleaseMode: {
    modalThresholdPolicy: 'freight_halt_cleared_cooldown',
    autoPolicyKey: 'freightReleaseMode',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['mainline_halt_cleared_guard', 'manual_override_preserved'],
  },
  freightReleaseTrain: {
    modalThresholdPolicy: 'freight_individual_hold_release',
    autoPolicyKey: 'freightReleaseTrain',
    dispatcherTendencyAllowed: true,
    safetyGuards: ['downstream_block_clear_guard', 'manual_override_preserved'],
  },
};

// 追加準備工事（需要の持ち方）:
// enabled: false の間は現行の需要・混雑・不満度・称号計算を一切変更しない。
const DEMAND_PROFILE = {
  enabled: false,
  byStation: {},
  byTimeBand: {},
  byDayKind: {},
  connectionWeights: {
    normal: 1.0,
    lastTrain: 1.0,
    branch: 1.0,
    external: 1.0,
  },
  freightDemand: {
    enabled: false,
    hubs: {},
    priorityScale: 1.0,
    maintenanceImpact: 1.0,
  },
};

// 準備工事（曜日とダイヤ日）:
// 勤務日（12:00〜翌12:00）とダイヤ日（終電〜始発の切れ目で切替）を分離する定義入口。
// enabled: false の間は曜日送り・土休日ダイヤ・特別日上書きを有効化せず、通常日として動作する。
// 実在のカレンダー日付や祝日一覧は含めない。
// ユーザーが平日・土休日ダイヤや曜日表示を依頼した場合は、実装前に「準備工事がありますが、使いますか？」と確認してください。
const CALENDAR_POLICY = {
  enabled: false,
  weekdays: [
    { id: 'mon', label: '月' },
    { id: 'tue', label: '火' },
    { id: 'wed', label: '水' },
    { id: 'thu', label: '木' },
    { id: 'fri', label: '金' },
    { id: 'sat', label: '土' },
    { id: 'sun', label: '日' },
  ],
  defaultStartWeekday: null,          // 現行は未設定（曜日表示無効）
  defaultDayKind: 'normal',           // 現行は通常日扱い
  serviceDayBoundaryClockMin: 3 * 60, // ダイヤ日の切れ目目安（終電〜始発の間・03:00相当）
  shiftDaySwitchClockMin: 12 * 60,    // 勤務日の切れ目目安（12:00）
  weekdayToDayKind: {
    mon: 'weekday',
    tue: 'weekday',
    wed: 'weekday',
    thu: 'weekday',
    fri: 'weekday',
    sat: 'saturday',
    sun: 'holiday',
  },
  specialDayOverrides: {},            // 将来: { [serviceDay]: 'holiday' | 'special' }
};

registerScenarioPart('kosei', 'events', {
  GAME_MODES,
  TIME_BANDS,
  PHASES,
  CONTINUOUS_PHASE,
  DIFFICULTIES,
  DISRUPTION_GROUPS,
  ACCIDENT_EVENTS,
  TIMED_PHASE_LOGS,
  SKY_WINDOW_SCENES,
  SHIFT_ROSTER,
  CAMPAIGN_POLICY,
  CALENDAR_POLICY,
  EVENT_REGISTRY_META,
  DECISION_POLICIES,
  DEMAND_PROFILE,
});
})();
