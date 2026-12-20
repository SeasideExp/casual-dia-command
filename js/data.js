'use strict';

const APP_VERSION = 'Ver.1.13';
const THEME_STORAGE_KEY = 'kosei_theme_v1';
const BGM_VOLUME_STORAGE_KEY = 'kosei_bgm_vol_v1';
const AUDIO_SETTINGS_STORAGE_KEY = 'kosei_audio_v1';
const FREIGHT_ENABLED_STORAGE_KEY = 'kosei_freight_v1';

function isFreightFeatureEnabled() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(FREIGHT_ENABLED_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    }
  } catch (e) {}
  return false; // デフォルトは貨物なし
}

function setFreightFeatureEnabled(enabled) {
  const val = !!enabled;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FREIGHT_ENABLED_STORAGE_KEY, val ? '1' : '0');
    }
  } catch (e) {}
  return val;
}

// ---------------------------------------------------------------------------
// 1. TRAIN TYPES (種別マスター：特急・快速・各停・貨物など柔軟な拡張に対応)
// ---------------------------------------------------------------------------
const TRAIN_TYPES = {
  express: {
    id: 'express',
    name: '特急',
    shortName: '特',
    suffix: 'E',
    color: '#f97316',
    priority: 30,              // 待避優先度（大きいほど上位）
    trackGroup: 'express',     // 複々線・終端4線での使用線群
    speedProfile: 'rapid',     // 運行時分は快速に準拠
    fallbackProfile: 'rapid',
    speedFactor: 1.0,
    stopMode: 'class',         // 'class' | 'all' | 'none'
    dwellMin: 0.5,
    canCarryPassengers: true,
    canExtraStop: false,
    canBeDelayedExternal: true,
    crowdRelief: 28,
  },
  rapid: {
    id: 'rapid',
    name: '快速',
    shortName: '快',
    suffix: 'R',
    color: '#e11d48',
    priority: 20,
    trackGroup: 'express',
    speedProfile: 'rapid',
    fallbackProfile: 'local',
    speedFactor: 0.72,
    stopMode: 'class',
    dwellMin: 0.5,
    canCarryPassengers: true,
    canExtraStop: true,
    canBeDelayedExternal: true,
    crowdRelief: 26,
    extraStopRelief: 18,
  },
  local: {
    id: 'local',
    name: '各停',
    shortName: '各',
    suffix: 'L',
    color: '#0284c7',
    priority: 10,
    trackGroup: 'local',
    speedProfile: 'local',
    fallbackProfile: 'local',
    speedFactor: 1.0,
    stopMode: 'all',
    dwellMin: 0.5,
    canCarryPassengers: true,
    canExtraStop: false,
    canBeDelayedExternal: false,
    crowdRelief: 16,
  },
  freight: {
    id: 'freight',
    name: '貨物',
    shortName: '貨',
    suffix: 'C',               // 列車番号末尾は C で管理
    color: '#64748b',
    priority: 5,               // 通常貨物(M/L)はあらゆる旅客列車より下位（Sは20）
    trackGroup: 'express',     // 複々線区間では列車線側を使用
    speedProfile: 'local',     // 貨物M基準は各停同等
    fallbackProfile: 'local',
    speedFactor: 1.0,
    stopMode: 'none',          // 原則通過（指定待避駅・臨時待避・抑止時のみ停車）
    dwellMin: 0,
    canCarryPassengers: false, // 乗客扱いなし（混雑軽減・接続待ち・臨時停車対象外）
    canExtraStop: false,
    canBeDelayedExternal: true,
    crowdRelief: 0,
  },
  deadhead: {
    id: 'deadhead',
    name: '回送',
    shortName: '回',
    suffix: 'D',
    color: '#6b7280',          // 運行図上の表示はグレー
    priority: 20,              // 快速基準の運行
    trackGroup: 'express',     // 複々線・終端4線では列車線側を使用
    speedProfile: 'rapid',     // 快速基準の運行時分
    fallbackProfile: 'rapid',
    speedFactor: 1.0,
    stopMode: 'none',          // 途中駅は指示がない限り通過
    dwellMin: 0,
    canCarryPassengers: false, // 乗客扱いなし（ポケット時刻表非掲載・混雑軽減・接続/打ち切り/臨時停車対象外）
    canExtraStop: false,
    canBeDelayedExternal: false,
    crowdRelief: 0,
  },
  detour_express: {
    id: 'detour_express',
    name: '迂回特急',
    shortName: '迂',
    suffix: 'E',
    color: '#f97316',
    priority: 18,              // 快速(20)の続行に入る影スジ（前に詰まってもよい）
    trackGroup: 'express',     // 複々線・終端4線では列車線側を使用
    speedProfile: 'rapid',     // 快速基準の運行時分（影スジ）
    fallbackProfile: 'rapid',
    speedFactor: 1.0,
    stopMode: 'none',          // 洛条〜舞原ノンストップ通過
    dwellMin: 0,
    canCarryPassengers: false, // 普段通らない列車なので需要・乗降なし
    canExtraStop: false,
    canBeDelayedExternal: false,
    crowdRelief: 0,
  },
};

const FREIGHT_GRADES = {
  S: { id: 'S', label: '貨物S', speedProfile: 'rapid', speedScale: 1.0, priority: 20 },
  M: { id: 'M', label: '貨物M', speedProfile: 'local', speedScale: 1.0, priority: 5 },
  L: { id: 'L', label: '貨物L', speedProfile: 'local', speedScale: 1.3, priority: 5 },
};

function getTrainType(typeId) {
  return TRAIN_TYPES[typeId] || TRAIN_TYPES.local;
}

function getTrainPriority(tplOrTrain) {
  if (!tplOrTrain) return 10;
  if (typeof tplOrTrain.priority === 'number') return tplOrTrain.priority;
  const g = tplOrTrain.freightGrade;
  if (g && FREIGHT_GRADES[g]) return FREIGHT_GRADES[g].priority;
  const typeId = tplOrTrain.typeId || tplOrTrain.type || 'local';
  return getTrainType(typeId).priority || 10;
}

/**
 * 車両運用プール（折返し充当）の互換グループIDを返す
 * 津家支線内（K）と本線直通（T）は同一の支線対応車両群（branch_local）として運用する
 */
function getFleetGroup(tplOrTrain) {
  if (!tplOrTrain) return 'local';
  if (tplOrTrain.fleetGroup) return tplOrTrain.fleetGroup;
  if (tplOrTrain.isBranchService) return 'branch_local';
  return tplOrTrain.typeId || tplOrTrain.type || 'local';
}

/**
 * 始発スジが管轄外エリアからの直通進入（外部供給）かどうかを返す
 */
function isExternalOriginSlot(tpl) {
  if (!tpl) return false;
  if (tpl.isExternalOrigin) return true;
  // 洛条発の下り快速・特急は別エリアからの直通進入
  if (tpl.start === 'rakujo' && tpl.dir === 'down' && (tpl.typeId === 'rapid' || tpl.typeId === 'express')) {
    return true;
  }
  return false;
}

function getSegmentRunTime(seg, typeId, serviceOrTpl = null) {
  const tt = getTrainType(typeId);
  const fGrade = (typeId === 'freight' && serviceOrTpl && serviceOrTpl.freightGrade)
    ? FREIGHT_GRADES[serviceOrTpl.freightGrade]
    : null;
  const profile = (fGrade && fGrade.speedProfile) || tt.speedProfile;
  let base = null;
  if (serviceOrTpl && serviceOrTpl.segmentRunTimes && serviceOrTpl.segmentRunTimes[seg.key] !== undefined) {
    base = serviceOrTpl.segmentRunTimes[seg.key];
  } else if (seg.runTimes && seg.runTimes[profile] !== undefined) {
    base = seg.runTimes[profile];
  } else if (seg.runTimes) {
    const fb = seg.runTimes[tt.fallbackProfile] !== undefined
      ? seg.runTimes[tt.fallbackProfile]
      : (seg.runTimes.local !== undefined ? seg.runTimes.local : 3.0);
    base = fb * (tt.speedFactor || 1.0);
  } else {
    base = 3.0;
  }
  const gradeScale = (fGrade && fGrade.speedScale) ? fGrade.speedScale : 1.0;
  const scale = ((serviceOrTpl && serviceOrTpl.speedScale) ? serviceOrTpl.speedScale : 1.0) * gradeScale;
  return Math.max(0.5, base * scale);
}

function doesTrainStopAt(typeId, stId, tpl = null) {
  const st = getStation(stId);
  if (!st) return false;
  if (tpl && tpl.stopStations) {
    return tpl.stopStations.includes(stId);
  }
  if (tpl && tpl.skipStops && tpl.skipStops.includes(stId)) return false;
  if (tpl && tpl.mandatoryStops && tpl.mandatoryStops.includes(stId)) return true;
  if (tpl && tpl.extraDwell && tpl.extraDwell[stId]) return true;
  if (tpl && tpl.stationDwellOverrides && tpl.stationDwellOverrides[stId] !== undefined) {
    return tpl.stationDwellOverrides[stId] > 0;
  }
  const tt = getTrainType(typeId);
  if (tt.stopMode === 'all') return true;
  if (tt.stopMode === 'none') return false;
  return Array.isArray(st.stopClasses) && st.stopClasses.includes(typeId);
}

function getScheduledDwell(typeId, stId, tpl = null) {
  if (tpl && (stId === tpl.start || stId === tpl.end)) return 0;
  const st = getStation(stId);
  if (!st) return 0;

  if (tpl && tpl.stationDwellOverrides && tpl.stationDwellOverrides[stId] !== undefined) {
    return tpl.stationDwellOverrides[stId];
  }
  if (!doesTrainStopAt(typeId, stId, tpl)) return 0;

  const tt = getTrainType(typeId);
  let baseDwell = tt.dwellMin;
  if (st.defaultDwell && st.defaultDwell[typeId] !== undefined) {
    baseDwell = st.defaultDwell[typeId];
  }
  const extra = (tpl && tpl.extraDwell && tpl.extraDwell[stId]) ? tpl.extraDwell[stId] : 0;
  return baseDwell + extra;
}

// ---------------------------------------------------------------------------
// 2. SERVICE PATTERNS (運転系統マスター：増減便・他方面直通・種別変更に対応)
// ---------------------------------------------------------------------------
const SERVICES = {
  // --- 本線 下り ---
  main_d_rap_maibara: {
    id: 'main_d_rap_maibara', lineId: 'main', dir: 'down', typeId: 'rapid',
    start: 'rakujo', end: 'maibara',
  },
  main_d_rap_mashu: {
    id: 'main_d_rap_mashu', lineId: 'main', dir: 'down', typeId: 'rapid',
    start: 'rakujo', end: 'mashu',
  },
  main_d_rap_kurie: {
    id: 'main_d_rap_kurie', lineId: 'main', dir: 'down', typeId: 'rapid',
    start: 'rakujo', end: 'kurie',
  },
  main_d_loc_maibara: {
    id: 'main_d_loc_maibara', lineId: 'main', dir: 'down', typeId: 'local',
    start: 'rakujo', end: 'maibara',
  },
  main_d_loc_mashu: {
    id: 'main_d_loc_mashu', lineId: 'main', dir: 'down', typeId: 'local',
    start: 'rakujo', end: 'mashu',
  },

  // --- 本線 下り 特急（別エリア発）---
  main_d_exp_maibara_notot: {
    id: 'main_d_exp_maibara_notot', lineId: 'main', dir: 'down', typeId: 'express',
    start: 'rakujo', end: 'maibara', skipStops: ['tottogawa'], isExternalOrigin: true,
  },
  main_d_exp_mashu: {
    id: 'main_d_exp_mashu', lineId: 'main', dir: 'down', typeId: 'express',
    start: 'rakujo', end: 'mashu', isExternalOrigin: true,
  },
  main_d_exp_kurie: {
    id: 'main_d_exp_kurie', lineId: 'main', dir: 'down', typeId: 'express',
    start: 'rakujo', end: 'kurie', isExternalOrigin: true,
  },

  // --- 本線 上り ---
  main_u_rap_maibara: {
    id: 'main_u_rap_maibara', lineId: 'main', dir: 'up', typeId: 'rapid',
    start: 'maibara', end: 'rakujo', destName: '姫市',
  },
  main_u_rap_maibara_nishishuishi: {
    id: 'main_u_rap_maibara_nishishuishi', lineId: 'main', dir: 'up', typeId: 'rapid',
    start: 'maibara', end: 'rakujo', destName: '西朱石',
  },
  main_u_rap_mashu: {
    id: 'main_u_rap_mashu', lineId: 'main', dir: 'up', typeId: 'rapid',
    start: 'mashu', end: 'rakujo', destName: '姫市',
  },
  main_u_rap_kurie: {
    id: 'main_u_rap_kurie', lineId: 'main', dir: 'up', typeId: 'rapid',
    start: 'kurie', end: 'rakujo', destName: '姫市',
  },
  main_u_rap_nishishuishi: {
    id: 'main_u_rap_nishishuishi', lineId: 'main', dir: 'up', typeId: 'rapid',
    start: 'mashu', end: 'rakujo', destName: '西朱石',
  },
  main_u_exp_teruta: {
    id: 'main_u_exp_teruta', lineId: 'main', dir: 'up', typeId: 'express',
    start: 'maibara', end: 'rakujo', destName: '輝田',
    stopStations: ['maibara', 'kurie', 'rakujo'], isExternalOrigin: true,
  },
  main_u_loc_maibara: {
    id: 'main_u_loc_maibara', lineId: 'main', dir: 'up', typeId: 'local',
    start: 'maibara', end: 'rakujo', destName: '洛条',
  },
  main_u_loc_mashu: {
    id: 'main_u_loc_mashu', lineId: 'main', dir: 'up', typeId: 'local',
    start: 'mashu', end: 'rakujo', destName: '洛条',
  },
  main_u_deadhead_kurie: {
    id: 'main_u_deadhead_kurie', lineId: 'main', dir: 'up', typeId: 'deadhead',
    start: 'kurie', end: 'rakujo', destName: '洛条',
    fleetGroup: 'express', // 洛条21:06発特急・栗江行からの折り返し充当
  },
  main_u_deadhead_mashu_local: {
    id: 'main_u_deadhead_mashu_local', lineId: 'main', dir: 'up', typeId: 'deadhead',
    start: 'mashu', end: 'rakujo', destName: '洛条',
    quadTrackGroupOverride: 'local', // 複々線区間は内側線（電車線）を走行
  },

  // --- 本線 貨物列車（下り・上り）---
  main_d_freight_maibara: {
    id: 'main_d_freight_maibara', lineId: 'main', dir: 'down', typeId: 'freight',
    start: 'rakujo', end: 'maibara', destName: '舞原',
    fleetGroup: 'freight', isExternalOrigin: true,
  },
  main_u_freight_rakujo: {
    id: 'main_u_freight_rakujo', lineId: 'main', dir: 'up', typeId: 'freight',
    start: 'maibara', end: 'rakujo', destName: '洛条',
    fleetGroup: 'freight', isExternalOrigin: true,
  },

  // --- 本線 迂回特急（強風時の臨時迂回通過運転）---
  main_d_detour_express: {
    id: 'main_d_detour_express', lineId: 'main', dir: 'down', typeId: 'detour_express',
    start: 'rakujo', end: 'maibara', destName: '郭賀',
    isExternalOrigin: true, isDetourExpress: true,
  },
  main_u_detour_express: {
    id: 'main_u_detour_express', lineId: 'main', dir: 'up', typeId: 'detour_express',
    start: 'maibara', end: 'rakujo', destName: '輝田',
    isExternalOrigin: true, isDetourExpress: true,
  },

  // --- 津家支線 線内（K）---
  tsuka_d_tsuka: {
    id: 'tsuka_d_tsuka', lineId: 'tsuka', dir: 'down', typeId: 'local',
    start: 'kurie_branch', end: 'tsuka',
    idSuffix: 'K', colorOverride: '#059669', isBranchService: true,
  },
  tsuka_d_nanzui: {
    id: 'tsuka_d_nanzui', lineId: 'tsuka', dir: 'down', typeId: 'local',
    start: 'kurie_branch', end: 'nanzuiguchi',
    idSuffix: 'K', colorOverride: '#059669', isBranchService: true,
  },
  tsuka_u_tsuka: {
    id: 'tsuka_u_tsuka', lineId: 'tsuka', dir: 'up', typeId: 'local',
    start: 'tsuka', end: 'kurie_branch', destName: '栗江',
    idSuffix: 'K', colorOverride: '#059669', isBranchService: true,
  },
  tsuka_u_nanzui: {
    id: 'tsuka_u_nanzui', lineId: 'tsuka', dir: 'up', typeId: 'local',
    start: 'nanzuiguchi', end: 'kurie_branch', destName: '栗江',
    idSuffix: 'K', colorOverride: '#059669', isBranchService: true,
  },

  // --- 本線⇔津家支線 直通（T）---
  through_d_tsuka: {
    id: 'through_d_tsuka', lineId: 'tsuka', dir: 'down', typeId: 'local',
    start: 'rakujo', end: 'tsuka',
    idSuffix: 'T', colorOverride: '#059669', isBranchService: true, isThroughService: true,
    stationDwellOverrides: { kurie: 4.0 },
  },
  through_d_deadhead_tsuka: {
    id: 'through_d_deadhead_tsuka', lineId: 'tsuka', dir: 'down', typeId: 'local',
    start: 'rakujo', end: 'tsuka',
    idSuffix: 'T', colorOverride: '#059669', isBranchService: true, isThroughService: true,
    legTypeOverrides: { main: 'deadhead' },
    stationDwellOverrides: { kurie: 2.0 },
  },
  through_u_rakujo: {
    id: 'through_u_rakujo', lineId: 'tsuka', dir: 'up', typeId: 'local',
    start: 'tsuka', end: 'rakujo', destName: '洛条',
    idSuffix: 'T', colorOverride: '#059669', isBranchService: true, isThroughService: true,
    stationDwellOverrides: { kurie: 0.5 },
  },
  through_u_kurie_deadhead: {
    id: 'through_u_kurie_deadhead', lineId: 'tsuka', dir: 'up', typeId: 'local',
    start: 'tsuka', end: 'rakujo', destName: '栗江',
    idSuffix: 'T', colorOverride: '#059669', isBranchService: true, isThroughService: true,
    legTypeOverrides: { main: 'deadhead' },
    stationDwellOverrides: { kurie: 0.5 },
  },
};

// ---------------------------------------------------------------------------
// 3. DIFFICULTIES, PHASES & CONNECTION RULES
// ---------------------------------------------------------------------------
const MIN_HEADWAY = 2.0;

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
  },
};

function getEffectiveDifficultyConfig(diffId, isCursedEx = false) {
  const base = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  if (isCursedEx && base.id === 'cursed') {
    return { ...base, rate: 0.85, incidentRate: 0.85 };
  }
  return base;
}

/**
 * プレイモード定義
 * - split（「手軽に」）: 昼・夕・終電の3時間帯を抜粋プレイ（約5分）
 * - continuous（「ガッツリ」）: 12:00〜終電完走までの通しプレイ（約10分・支障時間スケール適用）
 */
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

function getGameMode(modeId = 'split') {
  return GAME_MODES[modeId] || GAME_MODES.split;
}

/**
 * 時間帯バンド定義（時刻に応じた混雑率・ラッシュ・進行速度・HUD表示の単一情報源）
 * 「手軽に」「ガッツリ」両モードで共用する。
 */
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

function getTimeBandAt(simMin) {
  for (let i = TIME_BANDS.length - 1; i >= 0; i--) {
    if (simMin >= TIME_BANDS[i].startMin) return TIME_BANDS[i];
  }
  return TIME_BANDS[0];
}

/**
 * 将来の時間経過演出（窓の外の空色・太陽高度・夜景変化など）向けフック基盤
 */
const TIME_VISUAL_HOOKS = [];

function getEnvironmentTimeState(simMin) {
  const band = getTimeBandAt(simMin);
  const dayProgress = Math.max(0, Math.min(1, (simMin - 12 * 60) / (12.5 * 60)));
  let skyPhase = 'noon';
  if (simMin >= 22 * 60 + 30) skyPhase = 'midnight';
  else if (simMin >= 19 * 60) skyPhase = 'night';
  else if (simMin >= 18 * 60) skyPhase = 'dusk';
  else if (simMin >= 17 * 60) skyPhase = 'sunset';
  else if (simMin >= 15 * 60 + 30) skyPhase = 'afternoon';

  // 正午=1.0 -> 日没(18:00)=0.0 -> 深夜=-1.0 の太陽高度近似値
  const sunElevation = Math.max(-1, Math.min(1, Math.cos(((simMin - 12 * 60) / (12 * 60)) * Math.PI)));
  return { simMin, band, bandKey: band.key, bandName: band.name, dayProgress, skyPhase, sunElevation };
}

function registerTimeVisualHook(fn) {
  if (typeof fn === 'function' && !TIME_VISUAL_HOOKS.includes(fn)) {
    TIME_VISUAL_HOOKS.push(fn);
  }
}

let lastNotifiedSkyPhase = null;
let lastNotifiedTimeBand = null;
function syncEnvironmentTimeState(simMin) {
  const env = getEnvironmentTimeState(simMin);
  const phaseChanged = env.skyPhase !== lastNotifiedSkyPhase;
  const bandChanged = env.bandKey !== lastNotifiedTimeBand;
  if ((phaseChanged || bandChanged) && typeof document !== 'undefined' && document.documentElement) {
    if (phaseChanged) document.documentElement.dataset.timePhase = env.skyPhase;
    if (bandChanged) document.documentElement.dataset.timeBand = env.bandKey;
  }
  lastNotifiedSkyPhase = env.skyPhase;
  lastNotifiedTimeBand = env.bandKey;
  if (TIME_VISUAL_HOOKS.length > 0) {
    for (const fn of TIME_VISUAL_HOOKS) {
      try { fn(env, phaseChanged); } catch (e) {}
    }
  }
  return env;
}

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

/**
 * 定時「時刻」ログ定義（14:00 / 16:00 / 18:00 / 21:00 / 23:00）
 * 判定窓 [targetMin - lookbackMin, targetMin] に支障発生・継続があり、かつ到達時に盤面内に遅延 minDelayMin 分以上の列車がいる場合は多忙ログへ切替。
 */
const TIMED_PHASE_LOGS = [
  { id: 'omen_13',   targetMin: 13 * 60, onlyCursedEx: true, countAsBreak: false, lookbackMin: 0,  minDelayMin: 9999, normalMsg: '何か嫌な予感がする……杞憂に終わればいいけど', busyMsg: '何か嫌な予感がする……杞憂に終わればいいけど' },
  { id: 'smoke_14',  targetMin: 14 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '一服しました',                 busyMsg: '一服する暇もありませんでした' },
  { id: 'break_16',  targetMin: 16 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '小休憩しました',               busyMsg: '少し休む暇もありません' },
  { id: 'dinner_18', targetMin: 18 * 60, lookbackMin: 60, minDelayMin: 20, normalMsg: '夕食を食べながら監視します',   busyMsg: '夕食の時間ですが、取る暇がありません' },
  { id: 'smoke_21',  targetMin: 21 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '一服しました',                 busyMsg: '一服する暇もありませんでした' },
  { id: 'break_23',  targetMin: 23 * 60, lookbackMin: 30, minDelayMin: 20, normalMsg: '小休憩しました',               busyMsg: '少し休む暇もありません' },
];

/**
 * 駅接続ルール（時刻窓による自動ペアリング）
 * フェーズID依存を廃止し、時刻条件（waitBeforeMin 等）で抜粋・通し両モードに対応。
 */
const CONNECTION_RULES = [
  {
    id: 'mashu_down_rapid_to_local',
    hubStation: 'mashu',
    feederStation: 'mashu',
    waitBeforeMin: 22 * 60 + 30, // 終電帯以前は馬洲で下り快速→各停接続
    waitMatch: (s) => s.dir === 'down' && s.typeId === 'local' && s.end === 'maibara',
    feederMatch: (f) => f.dir === 'down' && f.typeId === 'rapid' && f.end === 'mashu',
    minGapMin: 0.0,
    maxGapMin: 6.0,
  },
  {
    id: 'mashu_down_last_rapid_to_local',
    hubStation: 'mashu',
    feederStation: 'mashu',
    waitMatch: (s) => s.dir === 'down' && s.typeId === 'local' && s.end === 'maibara' && !!s.isLastTrain,
    feederMatch: (f) => f.dir === 'down' && f.typeId === 'rapid' && f.end === 'mashu',
    minGapMin: 0.0,
    maxGapMin: 10.0,
  },
  {
    id: 'mashu_up_local_to_rapid',
    hubStation: 'mashu',
    feederStation: 'mashu',
    waitMatch: (s) => s.dir === 'up' && s.typeId === 'rapid' && s.start === 'mashu',
    feederMatch: (f) => f.dir === 'up' && f.typeId === 'local' && f.start === 'maibara',
    minGapMin: 0.0,
    maxGapMin: 6.0,
  },
  {
    id: 'kurie_down_rapid_to_tsuka',
    hubStation: 'kurie',
    waitStations: ['kurie_branch', 'kurie'],
    feederStation: 'kurie',
    waitMatch: (s) => s.dir === 'down' && s.isBranchService,
    feederMatch: (f) => f.dir === 'down' && f.typeId === 'rapid' && !f.isBranchService,
    minGapMin: 0.5,
    maxGapMin: 7.0,
  },
  // 上り支線接続待ちは上り終電（上り各停）に限定して復活
  {
    id: 'kurie_up_last_tsuka_to_local',
    hubStation: 'kurie',
    waitStations: ['kurie'],
    feederStation: 'kurie_branch',
    waitMatch: (s) => s.dir === 'up' && s.typeId === 'local' && !s.isBranchService && !!s.isLastTrain,
    feederMatch: (f) => f.dir === 'up' && f.isBranchService,
    minGapMin: 1.0,
    maxGapMin: 10.0,
  },
];

// ---------------------------------------------------------------------------
// 3.5. DATA-DRIVEN ACCIDENT / INCIDENT CATALOG (個別ON/OFF・新規追加・区間条件対応)
// ---------------------------------------------------------------------------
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

/**
 * アクシデント定義マスター
 * - enabled: イベント個別の発生 ON / OFF
 * - minDifficulty / difficulties / difficultyRateMult: 難易度別発生制御
 * - modeDurationScale: モード別の支障時間倍率（例: continuous: [1.2, 3.0]）
 * - category: 'train_stop' | 'disruption' | 'external_delay' | 'origin_wait'
 */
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

const ACCIDENT_EVENTS_BY_ID = {};
ACCIDENT_EVENTS.forEach(ev => {
  ACCIDENT_EVENTS_BY_ID[ev.id] = ev;
});

/**
 * 支障事象の系統別集計マスター（ヘッダー・リザルト共通の単一情報源）
 */
const EVENT_SYSTEMS = [
  { id: 'vehicle',  shortLabel: '車両', label: '車両・車内系', categories: ['train_stop'] },
  { id: 'line',     shortLabel: '路線', label: '路線・設備系', categories: ['disruption'] },
  { id: 'external', shortLabel: '他線', label: '他線・接続系', categories: ['external_delay', 'origin_wait'] },
];

const EVENT_ID_TO_SYSTEM_ID = {};
ACCIDENT_EVENTS.forEach(ev => {
  const sys = EVENT_SYSTEMS.find(s => s.categories.includes(ev.category));
  if (sys) EVENT_ID_TO_SYSTEM_ID[ev.id] = sys.id;
});

function getEventSystemCounts(eventCounts = {}) {
  const counts = { vehicle: 0, line: 0, external: 0, total: 0 };
  if (!eventCounts) return counts;
  for (const eid in eventCounts) {
    const n = Number(eventCounts[eid]) || 0;
    if (n <= 0) continue;
    const sysId = EVENT_ID_TO_SYSTEM_ID[eid];
    if (sysId) {
      counts[sysId] += n;
      counts.total += n;
    }
  }
  return counts;
}

/**
 * ヘッダー空窓の8シーン定義（時間帯4種 × 天気2種）
 * 昼→夕方→夜→深夜 / 晴れ（通常）・雨（魔の一日）
 */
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

function getSkyWindowSceneKey(bandKey = 'day', diffId = 'normal', isThunder = false) {
  const validBand = ['day', 'evening', 'night', 'late'].includes(bandKey) ? bandKey : 'day';
  const weather = diffId === 'cursed' ? (isThunder ? 'thunder' : 'rain') : 'sunny';
  return `${validBand}_${weather}`;
}

/**
 * 運行判断モーダル用・指令キャラアイコン差分マスター（assets/*.webp）
 * - 軽度の遅延時（light / default）は a / b をランダム表示
 * - 重度の遅延時（heavy）は c / d をランダム表示
 * - ファイル未配置時は ui.js 側の onerror でプレースホルダー表示へ安全フォールバックする
 */
const DECISION_PORTRAITS = {
  default: {
    candidates: [
      { src: 'assets/chara_a.webp', alt: '指令' },
      { src: 'assets/chara_b.webp', alt: '指令' },
    ],
  },
  light: {
    candidates: [
      { src: 'assets/chara_a.webp', alt: '指令' },
      { src: 'assets/chara_b.webp', alt: '指令' },
    ],
  },
  heavy: {
    candidates: [
      { src: 'assets/chara_c.webp', alt: '指令（重度遅延）' },
      { src: 'assets/chara_d.webp', alt: '指令（重度遅延）' },
    ],
  },
};

function pickDecisionPortraitCandidate(entry) {
  if (!entry) return null;
  if (Array.isArray(entry.candidates) && entry.candidates.length > 0) {
    const idx = Math.floor(Math.random() * entry.candidates.length);
    return entry.candidates[idx] || entry.candidates[0];
  }
  return entry.src ? entry : null;
}

function getDecisionPortraitSpec(portraitKey = 'light') {
  const entry = DECISION_PORTRAITS[portraitKey] || DECISION_PORTRAITS.light || DECISION_PORTRAITS.default;
  return pickDecisionPortraitCandidate(entry) || { src: '', alt: '指令' };
}

function getAccidentEvent(eventId) {
  return ACCIDENT_EVENTS_BY_ID[eventId] || null;
}

function isAccidentEventEnabled(eventId) {
  const ev = ACCIDENT_EVENTS_BY_ID[eventId];
  return !!(ev && ev.enabled !== false);
}

function setAccidentEventEnabled(eventId, enabled) {
  const ev = ACCIDENT_EVENTS_BY_ID[eventId];
  if (ev) ev.enabled = !!enabled;
}

function isEventAllowed(ev, phaseOrBand, diff = null, isCursedEx = false) {
  if (!ev || ev.enabled === false) return false;
  if (phaseOrBand) {
    const isFinal = !!(phaseOrBand.isFinalBand !== undefined ? phaseOrBand.isFinalBand : phaseOrBand.isFinalPhase);
    if (ev.onlyFinalPhase && !isFinal) return false;
    if (Array.isArray(ev.phases) && !ev.phases.includes(phaseOrBand.key)) return false;
  }
  if (diff) {
    if (ev.minDifficulty && DIFFICULTIES[ev.minDifficulty]) {
      if ((diff.level || 0) < (DIFFICULTIES[ev.minDifficulty].level || 0)) return false;
    }
    if (Array.isArray(ev.difficulties) && !ev.difficulties.includes(diff.id)) {
      if (!(isCursedEx && ev.allowInCursedEx)) return false;
    }
    if (ev.difficultyRateMult && ev.difficultyRateMult[diff.id] === 0) return false;
  }
  return true;
}

// 後方互換エイリアス
function isEventAllowedInPhase(ev, phase) {
  return isEventAllowed(ev, phase, null);
}

function getEffectiveEventRate(ev, diff, band = null, sessionMult = 1.0) {
  if (!diff) return 1.0;
  const base = diff[ev.rateKey || 'rate'] !== undefined ? diff[ev.rateKey || 'rate'] : diff.rate;
  const diffMult = (ev.difficultyRateMult && ev.difficultyRateMult[diff.id] !== undefined)
    ? ev.difficultyRateMult[diff.id]
    : 1.0;
  const bandMult = (band && ev.bandRateMult && ev.bandRateMult[band.key] !== undefined)
    ? ev.bandRateMult[band.key]
    : 1.0;
  const sMult = Number.isFinite(Number(sessionMult)) ? Number(sessionMult) : 1.0;
  let raw = base * diffMult * bandMult * sMult;
  if (ev.minSessionRate !== undefined) raw = Math.max(ev.minSessionRate, raw);
  if (ev.maxSessionRate !== undefined) raw = Math.min(ev.maxSessionRate, raw);
  return Math.max(0, Math.min(1, raw));
}

function resolveScaleSpec(spec) {
  if (spec === undefined || spec === null) return 1.0;
  if (Array.isArray(spec) && spec.length >= 2) {
    return spec[0] + Math.random() * (spec[1] - spec[0]);
  }
  return Number(spec) || 1.0;
}

function getEventModeDurationScale(ev, mode) {
  if (!mode) return 1.0;
  if (ev && ev.modeDurationScale && ev.modeDurationScale[mode.id] !== undefined) {
    return resolveScaleSpec(ev.modeDurationScale[mode.id]);
  }
  if (ev && ev.scaleDurationByMode === false) return 1.0;
  return resolveScaleSpec(mode.durationScale);
}

// ---------------------------------------------------------------------------
// 4. SCHEDULE COMPUTATION (PURE SEGMENT RUNTIMES — ZERO runRatio SKEW)
// ---------------------------------------------------------------------------
function getLegTypeId(tpl, leg) {
  if (tpl && tpl.legTypeOverrides && tpl.legTypeOverrides[leg.lineId]) {
    return tpl.legTypeOverrides[leg.lineId];
  }
  return tpl.typeId || tpl.type || 'local';
}

function buildTrainSchedule(tpl, depMin) {
  const legs = tpl.legs || NETWORK.findRouteLegs(tpl.start, tpl.end, tpl.via || null);
  const schedArr = {};
  const schedDep = {};
  const legRunTimes = [];

  let t = depMin;
  schedDep[tpl.start] = t;

  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    const legTypeId = getLegTypeId(tpl, leg);
    const runMin = getSegmentRunTime(leg, legTypeId, tpl);
    legRunTimes.push(runMin);
    t += runMin;
    schedArr[leg.toSt] = t;
    if (leg.toSt !== tpl.end) {
      const nextLeg = legs[i + 1];
      const dwellTypeId = nextLeg ? getLegTypeId(tpl, nextLeg) : legTypeId;
      const dw = getScheduledDwell(dwellTypeId, leg.toSt, tpl);
      t += dw;
      schedDep[leg.toSt] = t;
    }
  }

  return { legs, legRunTimes, schedArr, schedDep };
}

// ---------------------------------------------------------------------------
// 5. UNIFIED DECLARATIVE TIMETABLE RULES & MASTER TIMETABLE BUILDER
// ---------------------------------------------------------------------------
/**
 * 1日通しマスターダイヤ（3層宣言テーブル）
 * - HOURLY_RULES: 時間帯（fromMin..untilMin）付きの毎時パターン。列車・種別の追加／削除はここへ1行足し引きするだけ。
 * - MODIFIER_RULES: 時間帯に応じた運転延長・区間短縮ルール。
 * - EXPLICIT_SLOTS: 終電帯の20分間隔や不規則スジの明示定義。
 * 「手軽に」モードも「ガッツリ」モードも、ポケット時刻表も、すべてこの単一マスターから生成する。
 */
const TIMETABLE_HOURLY_RULES = [
  // === 本線 下り（10:00〜24:27）===
  { id: 'main_d_rap_maibara_base', serviceId: 'main_d_rap_maibara', mins: [30],     fromMin: 10 * 60,      untilMin: 24 * 60 + 28, enabled: true },
  { id: 'main_d_rap_maibara_rush', serviceId: 'main_d_rap_maibara', mins: [0],      fromMin: 17 * 60,      untilMin: 19 * 60 + 1,  enabled: true },
  // 22:45→22:51、23:15→23:10、23:45→23:51 変更のため 22:30未満は通常規則、以降は明示スロット化
  { id: 'main_d_rap_mashu_15',     serviceId: 'main_d_rap_mashu',   mins: [15],     fromMin: 10 * 60,      untilMin: 22 * 60 + 30, enabled: true },
  { id: 'main_d_rap_mashu_45',     serviceId: 'main_d_rap_mashu',   mins: [45],     fromMin: 10 * 60,      untilMin: 22 * 60 + 30, enabled: true },
  // 23:43 馬洲行を削除し、24:17馬洲行を終電として明示スロット化するため :13（23:13まで）と :43（22:43まで）へ分割
  { id: 'main_d_loc_mashu_13',     serviceId: 'main_d_loc_mashu',   mins: [13],     fromMin: 10 * 60,      untilMin: 24 * 60,      enabled: true },
  { id: 'main_d_loc_mashu_43',     serviceId: 'main_d_loc_mashu',   mins: [43],     fromMin: 10 * 60,      untilMin: 23 * 60 + 40, enabled: true },
  // 23:28→23:33舞原行・23:58→23:53馬洲止まり変更のため、通常規則は23:20までとし23:33/23:53を明示スロット化
  { id: 'main_d_loc_maibara',      serviceId: 'main_d_loc_maibara', mins: [28, 58], fromMin: 10 * 60,      untilMin: 23 * 60 + 20, enabled: true },
  // 夕ラッシュ 下り支線直通（T: 17:33, 18:03, 18:33, 19:03 洛条発）
  {
    id: 'through_d_tsuka_rush', serviceId: 'through_d_tsuka', mins: [3, 33],
    fromMin: 17 * 60 + 33, untilMin: 19 * 60 + 30,
    extraDwell: { mikuma: 1.5, ninga: 0.8 }, enabled: true,
  },

  // === 本線 上り（10:00〜21:59、22時以降は EXPLICIT_SLOTS へ切替）===
  { id: 'main_u_rap_mashu',        serviceId: 'main_u_rap_mashu',   mins: [0, 30],  fromMin: 10 * 60,      untilMin: 22 * 60,      enabled: true },
  { id: 'main_u_rap_maibara_base', serviceId: 'main_u_rap_maibara', mins: [43],     fromMin: 10 * 60,      untilMin: 22 * 60,      enabled: true },
  { id: 'main_u_rap_maibara_rush', serviceId: 'main_u_rap_maibara', mins: [13],     fromMin: 17 * 60 + 13, untilMin: 19 * 60 + 30, enabled: true },
  { id: 'main_u_loc_maibara',      serviceId: 'main_u_loc_maibara', mins: [16, 46], fromMin: 10 * 60,      untilMin: 22 * 60,      enabled: true },
  { id: 'main_u_loc_mashu',        serviceId: 'main_u_loc_mashu',   mins: [18, 48], fromMin: 10 * 60,      untilMin: 22 * 60,      enabled: true },

  // === 津家支線 昼ダイヤ（10:00〜16:00 未満：津家行・南瑞口行 交互）===
  { id: 'tsuka_d_day_tsuka',  serviceId: 'tsuka_d_tsuka',  mins: [4],  fromMin: 10 * 60, untilMin: 16 * 60, extraDwell: { ishiyado: 1.8 }, enabled: true },
  { id: 'tsuka_d_day_nanzui', serviceId: 'tsuka_d_nanzui', mins: [34], fromMin: 10 * 60, untilMin: 16 * 60, extraDwell: { ishiyado: 2.6 }, enabled: true },
  { id: 'tsuka_u_day_tsuka',  serviceId: 'tsuka_u_tsuka',  mins: [17], fromMin: 10 * 60, untilMin: 16 * 60, enabled: true },
  { id: 'tsuka_u_day_nanzui', serviceId: 'tsuka_u_nanzui', mins: [5],  fromMin: 10 * 60, untilMin: 16 * 60, enabled: true },

  // === 津家支線 夕〜夜ダイヤ（16:00〜22:00 未満：栗江〜津家通し基本・毎時2本）===
  // 下り線内K: 16:04〜17:34（18:04〜19:34 は直通Tが代替）および夜 20:04〜21:04（21:34は洛条始発回送延長Tへ置換）
  { id: 'tsuka_d_eve_k',      serviceId: 'tsuka_d_tsuka',  mins: [4, 34], fromMin: 16 * 60, untilMin: 18 * 60, extraDwell: { mikuma: 1.5, ninga: 0.8 }, enabled: true },
  { id: 'tsuka_d_night_k',    serviceId: 'tsuka_d_tsuka',  mins: [4, 34], fromMin: 20 * 60, untilMin: 21 * 60 + 20, extraDwell: { mikuma: 1.5, ninga: 0.8 }, enabled: true },
  // 上り: 16:01〜17:31 & 19:01 は洛条直通T、18:01/18:31 及び夜 19:31〜21:31 は線内K
  { id: 'tsuka_u_eve_t_in',   serviceId: 'through_u_rakujo', mins: [1, 31], fromMin: 16 * 60,      untilMin: 17 * 60 + 35, extraDwell: { konan: 1.5, mikuma: 0.5 }, enabled: true },
  { id: 'tsuka_u_eve_k_mid',  serviceId: 'tsuka_u_tsuka',    mins: [1, 31], fromMin: 18 * 60,      untilMin: 18 * 60 + 35, extraDwell: { konan: 1.5, mikuma: 0.5 }, enabled: true },
  { id: 'tsuka_u_eve_t_ret',  serviceId: 'through_u_rakujo', mins: [1],     fromMin: 19 * 60,      untilMin: 19 * 60 + 5,  extraDwell: { konan: 1.5, mikuma: 0.5 }, enabled: true },
  { id: 'tsuka_u_night_k',    serviceId: 'tsuka_u_tsuka',    mins: [1, 31], fromMin: 19 * 60 + 30, untilMin: 22 * 60,      extraDwell: { konan: 1.5, mikuma: 0.5 }, enabled: true },

  // === 津家支線 22時以降ダイヤ（案A：南瑞口止まりを含む交互パターン）===
  // 22:04津家行（21:31上りと足山、22:05上りと石宿、22:20上りと草南で交換）
  { id: 'tsuka_d_late_tsuka_22',  serviceId: 'tsuka_d_tsuka',  mins: [4],  fromMin: 22 * 60, untilMin: 22 * 60 + 30, extraDwell: { ishiyado: 1.8, konan: 2.4 }, enabled: true },
  // 22:34南瑞口行（22:20上りと石宿で交換）
  { id: 'tsuka_d_late_nanzui_22', serviceId: 'tsuka_d_nanzui', mins: [34], fromMin: 22 * 60, untilMin: 23 * 60,      extraDwell: { ishiyado: 5.3 }, enabled: true },
  // 23:04津家行（23:05南瑞口発と石宿、23:05津家発最終と三隈で交換）
  { id: 'tsuka_d_late_tsuka_23',  serviceId: 'tsuka_d_tsuka',  mins: [4],  fromMin: 23 * 60, untilMin: 23 * 60 + 10, extraDwell: { ishiyado: 1.8 }, enabled: true },
  // 23:34南瑞口行最終（23:05津家発最終と足山で交換）
  { id: 'tsuka_d_late_nanzui_23', serviceId: 'tsuka_d_nanzui', mins: [34], fromMin: 23 * 60, untilMin: 23 * 60 + 40, extraDwell: { ashiyama: 3.3 }, enabled: true },
  // 上り：22:05/23:05 南瑞口始発、22:20 津家始発（21:34下り到着後の折返し）
  { id: 'tsuka_u_late_nanzui',    serviceId: 'tsuka_u_nanzui', mins: [5],  fromMin: 22 * 60, untilMin: 23 * 60 + 10, enabled: true },
  { id: 'tsuka_u_late_tsuka',     serviceId: 'tsuka_u_tsuka',  mins: [20], fromMin: 22 * 60, untilMin: 22 * 60 + 30, enabled: true },
];

// 運転延長・区間短縮ルール（時間帯条件による宣言的書き換え）
const TIMETABLE_MODIFIERS = [
  {
    id: 'evening_extend_down_local_to_maibara',
    enabled: true,
    match: (s) => s.serviceId === 'main_d_loc_mashu' && s.depMin >= 16 * 60 + 43 && s.depMin < 19 * 60 + 30,
    apply: (s) => ({
      ...s,
      serviceId: 'main_d_loc_maibara',
      // 馬洲で直後の舞原行快速（:25/:55発）を待避して定時運行を保つ
      extraDwell: { ...(s.extraDwell || {}), mashu: 3.5 },
    }),
  },
  {
    id: 'evening_1816_up_local_pass_kashi_for_express',
    enabled: true,
    match: (s) => s.serviceId === 'main_u_loc_maibara' && s.depMin === 18 * 60 + 16,
    apply: (s) => ({
      ...s,
      // 舞原18:23発特急（輝田行）を河師で定期待避し、馬洲停車時分を振替えて馬洲以降の発車時刻を維持
      extraDwell: { ...(s.extraDwell || {}), kashi: 4.5 },
      stationDwellOverrides: { ...(s.stationDwellOverrides || {}), mashu: 0.5 },
      scheduledSidings: { ...(s.scheduledSidings || {}), kashi: true },
    }),
  },
  {
    id: 'evening_1848_up_local_yield_mashu_for_express',
    enabled: true,
    match: (s) => s.serviceId === 'main_u_loc_mashu' && s.depMin === 18 * 60 + 48,
    apply: (s) => ({
      ...s,
      // 馬洲18:50通過の特急（輝田行）に先行させるため馬洲発を18:53へ調整
      depMin: 18 * 60 + 53,
    }),
  },
  {
    id: 'evening_1928_down_local_wait_mashu_for_express',
    enabled: true,
    match: (s) => s.serviceId === 'main_d_loc_maibara' && s.depMin === 19 * 60 + 28,
    apply: (s) => ({
      ...s,
      // 洛条19:51発特急（舞原行）を馬洲で先行させる定期待避
      extraDwell: { ...(s.extraDwell || {}), mashu: 8.1 },
    }),
  },
  {
    id: 'late_2258_down_local_wait_kurie_for_2310_rapid',
    enabled: true,
    match: (s) => s.serviceId === 'main_d_loc_maibara' && s.depMin === 22 * 60 + 58,
    apply: (s) => ({
      ...s,
      // 洛条23:10発快速を栗江で先行させ、馬洲停車時分を振替えて馬洲発車時刻を維持
      extraDwell: { ...(s.extraDwell || {}), kurie: 4.1 },
      stationDwellOverrides: { ...(s.stationDwellOverrides || {}), mashu: 0.9 },
    }),
  },
  {
    id: 'evening_shorten_1915_rapid_to_kurie',
    enabled: true,
    match: (s) => s.serviceId === 'main_d_rap_mashu' && s.depMin === 19 * 60 + 15,
    apply: (s) => ({ ...s, serviceId: 'main_d_rap_kurie' }),
  },
  {
    id: 'evening_shorten_2000_up_rapid_to_kurie',
    enabled: true,
    match: (s) => s.serviceId === 'main_u_rap_mashu' && s.depMin === 20 * 60,
    apply: (s, ctx) => ({
      ...s,
      serviceId: 'main_u_rap_kurie',
      depMin: s.depMin + (ctx ? ctx.upRapidMashuToKurieMin : 6.5),
    }),
  },
  {
    id: 'late_shorten_down_rapid_to_mashu',
    enabled: true,
    match: (s) => SERVICES[s.serviceId].dir === 'down' && SERVICES[s.serviceId].typeId === 'rapid' && s.depMin >= 22 * 60 + 32,
    apply: (s) => ({ ...s, serviceId: 'main_d_rap_mashu' }),
  },
  {
    id: 'late_shorten_down_local_to_mashu',
    enabled: true,
    match: (s) => SERVICES[s.serviceId].dir === 'down' && SERVICES[s.serviceId].typeId === 'local' && !SERVICES[s.serviceId].isBranchService && s.depMin >= 23 * 60 + 38,
    apply: (s) => ({ ...s, serviceId: 'main_d_loc_mashu' }),
  },
  {
    id: 'night_2101_tsuka_extend_deadhead_to_rakujo',
    enabled: true,
    match: (s) => s.serviceId === 'tsuka_u_tsuka' && s.depMin === 21 * 60 + 1,
    apply: (s) => ({
      ...s,
      serviceId: 'through_u_kurie_deadhead',
    }),
  },
];

// 馬洲基準の快速行先変更テーブル
const RAPID_MASHU_DEST_RULES = [
  { mashuMins: [12 * 60, 12 * 60 + 30, 13 * 60, 13 * 60 + 30], destName: '未来川' },
  { mashuMins: [19 * 60 + 30, 19 * 60 + 44, 21 * 60],           destName: '忠州赤河' },
];

// 個別明示スロット（特急・回送・深夜帯の下り変動枠・22時以降の上り20分間隔＋支線23:05最終等）
const TIMETABLE_EXPLICIT_SLOTS = [
  // 馬洲15:44発 回送・洛条行（複々線区間は内側線・電車線を走行）
  { serviceId: 'main_u_deadhead_mashu_local',      hour: 15, min: 44 },
  // 特急（別エリア発・運行時分は快速準拠）
  { serviceId: 'main_u_exp_teruta',               hour: 18, min: 23 },
  { serviceId: 'main_d_exp_maibara_notot',        hour: 19, min: 51 },
  { serviceId: 'main_d_exp_mashu',                hour: 20, min: 34 },
  { serviceId: 'main_d_exp_kurie',                hour: 21, min: 6  },
  // 栗江21:34発 津家行（洛条→栗江間は回送として運転し、栗江本線ホームで客扱いして支線直通）
  { id: 'night_2134_kurie_tsuka_from_rakujo_deadhead', serviceId: 'through_d_deadhead_tsuka', kurieTargetMin: 21 * 60 + 34, hour: 21, min: 14, extraDwell: { mikuma: 1.5, ninga: 0.8 } },
  { serviceId: 'main_d_exp_mashu',                hour: 21, min: 34 },
  // 洛条21:06発特急・栗江行の折り返し回送（栗江21:40発・洛条行）
  { serviceId: 'main_u_deadhead_kurie',           hour: 21, min: 40 },
  { serviceId: 'main_d_rap_mashu',                hour: 22, min: 51 },
  { serviceId: 'main_d_rap_mashu',                hour: 23, min: 10 },
  { serviceId: 'main_d_loc_maibara',              hour: 23, min: 33, isLastTrain: true, extraDwell: { mashu: 2 } },
  { serviceId: 'main_d_rap_mashu',                hour: 23, min: 51 },
  { serviceId: 'main_d_loc_mashu',                hour: 23, min: 53 },
  { serviceId: 'main_d_rap_mashu',                hour: 24, min: 15 },
  { serviceId: 'main_d_loc_mashu',                hour: 24, min: 17, isLastTrain: true },
  { serviceId: 'main_u_loc_mashu',                hour: 22, min: 18 },
  { serviceId: 'main_u_loc_maibara',              hour: 22, min: 20 },
  // 馬洲22:43発西朱石行を馬洲以降の時刻そのままで舞原始発化（buildMasterTimetable内で所要時分を逆算）
  { id: 'late_2243_mashu_nishishuishi', serviceId: 'main_u_rap_maibara_nishishuishi', mashuTargetMin: 22 * 60 + 43, hour: 22, min: 13, isLastTrain: true },
  { serviceId: 'main_u_loc_mashu',                hour: 22, min: 50 },
  { serviceId: 'main_u_loc_maibara',              hour: 23, min: 0,  isLastTrain: true },
  { serviceId: 'main_u_loc_mashu',                hour: 23, min: 26 },
  // 支線上り最終（津家 23:05発 → 栗江行）
  { serviceId: 'tsuka_u_tsuka',                   hour: 23, min: 5, extraDwell: { mikuma: 1.5 } },
];

// ---------------------------------------------------------------------------
// 5.2. FREIGHT TIMETABLE SLOTS (全54本：下り32本 / 上り22本、旅客と完全無干渉)
// sundayCancel: true は「平和」「普通」で運休（23:23の下りMはカラ待避実施）
// lowExternalDelay: false（busy/cursed限定）は大幅他エリア遅延の対象
// ---------------------------------------------------------------------------
const FREIGHT_SLOTS = [
  // === 下り 貨物S（1本：洛条発） ===
  { dir: 'down', grade: 'S', hour: 23, min: 43, sundayCancel: false, lowExternalDelay: true,  sidings: [] },

  // === 下り 貨物M（31本：洛条発） ===
  { dir: 'down', grade: 'M', hour: 11, min: 52, sundayCancel: false, lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 11, min: 59, sundayCancel: false, lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 12, min: 23, sundayCancel: false, lowExternalDelay: true,  sidings: [['honganji', 4]] },
  { dir: 'down', grade: 'M', hour: 12, min: 52, sundayCancel: false, lowExternalDelay: false, sidings: [] }, // 元12:35
  { dir: 'down', grade: 'M', hour: 13, min: 7,  sundayCancel: true,  lowExternalDelay: false, sidings: [['zehi', 6], ['hikoe', 6]] }, // 元13:07★
  { dir: 'down', grade: 'M', hour: 13, min: 23, sundayCancel: false, lowExternalDelay: true,  sidings: [['honganji', 4], ['hikoe', 4]] },
  { dir: 'down', grade: 'M', hour: 13, min: 50, sundayCancel: false, lowExternalDelay: true,  sidings: [['zehi', 4]] },
  { dir: 'down', grade: 'M', hour: 13, min: 52, sundayCancel: false, lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 13, min: 57, sundayCancel: false, lowExternalDelay: false, sidings: [] }, // 元13:55
  { dir: 'down', grade: 'M', hour: 14, min: 53, sundayCancel: false, lowExternalDelay: false, sidings: [] }, // 元14:37
  { dir: 'down', grade: 'M', hour: 15, min: 50, sundayCancel: false, lowExternalDelay: true,  sidings: [['honganji', 6]] },
  { dir: 'down', grade: 'M', hour: 15, min: 53, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 15, min: 59, sundayCancel: false, lowExternalDelay: true,  sidings: [['kurie', 30]] },
  { dir: 'down', grade: 'M', hour: 19, min: 53, sundayCancel: false, lowExternalDelay: true,  sidings: [['honganji', 4], ['tottogawa', 4]] },
  { dir: 'down', grade: 'M', hour: 19, min: 59, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 20, min: 17, sundayCancel: false, lowExternalDelay: true,  sidings: [['kurie', 12]] },
  { dir: 'down', grade: 'M', hour: 20, min: 36, sundayCancel: false, lowExternalDelay: true,  sidings: [['zehi', 8]] },
  { dir: 'down', grade: 'M', hour: 20, min: 50, sundayCancel: true,  lowExternalDelay: true,  sidings: [['mashu', 4]] },
  { dir: 'down', grade: 'M', hour: 20, min: 56, sundayCancel: false, lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 21, min: 17, sundayCancel: false, lowExternalDelay: true,  sidings: [['kurie', 12]] },
  { dir: 'down', grade: 'M', hour: 21, min: 58, sundayCancel: false, lowExternalDelay: false, sidings: [['tottogawa', 24]] }, // 元22:00
  { dir: 'down', grade: 'M', hour: 22, min: 35, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 22, min: 53, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 22, min: 58, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 23, min: 14, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 23, min: 23, sundayCancel: false, lowExternalDelay: true,  sidings: [['zehi', 6], ['mashu', 6], ['kashi', 20]] }, // 運休時はカラ待避
  { dir: 'down', grade: 'M', hour: 23, min: 53, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 24, min: 3,  sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 24, min: 18, sundayCancel: true,  lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 24, min: 25, sundayCancel: false, lowExternalDelay: true,  sidings: [] },
  { dir: 'down', grade: 'M', hour: 24, min: 52, sundayCancel: false, lowExternalDelay: true,  sidings: [] },

  // === 上り 貨物M（20本：舞原発） ＆ 貨物L（2本：舞原発） ===
  { dir: 'up',   grade: 'M', hour: 11, min: 5,  sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 11, min: 58, sundayCancel: true,  lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 12, min: 3,  sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 12, min: 8,  sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 13, min: 5,  sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 14, min: 5,  sundayCancel: true,  lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'L', hour: 14, min: 49, sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 15, min: 13, sundayCancel: false, lowExternalDelay: false, sidings: [['zehi', 8]] },
  { dir: 'up',   grade: 'M', hour: 16, min: 5,  sundayCancel: true,  lowExternalDelay: true,  sidings: [] }, // 元16:22★ 例外低遅延
  { dir: 'up',   grade: 'M', hour: 17, min: 1,  sundayCancel: false, lowExternalDelay: false, sidings: [['zehi', 4]] },
  { dir: 'up',   grade: 'M', hour: 18, min: 19, sundayCancel: false, lowExternalDelay: true,  sidings: [['hikoe', 10], ['zehi', 10]] }, // 元18:08 例外低遅延
  { dir: 'up',   grade: 'M', hour: 18, min: 59, sundayCancel: false, lowExternalDelay: false, sidings: [['zehi', 25]] },
  { dir: 'up',   grade: 'M', hour: 20, min: 6,  sundayCancel: false, lowExternalDelay: false, sidings: [['zehi', 4]] },
  { dir: 'up',   grade: 'M', hour: 21, min: 53, sundayCancel: false, lowExternalDelay: true,  sidings: [] }, // 元21:55 例外低遅延
  { dir: 'up',   grade: 'M', hour: 22, min: 18, sundayCancel: false, lowExternalDelay: true,  sidings: [] }, // 元22:20 例外低遅延
  { dir: 'up',   grade: 'M', hour: 22, min: 26, sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'L', hour: 22, min: 30, sundayCancel: false, lowExternalDelay: true,  sidings: [['zehi', 4]] }, // 例外低遅延
  { dir: 'up',   grade: 'M', hour: 23, min: 7,  sundayCancel: false, lowExternalDelay: true,  sidings: [] }, // 例外低遅延
  { dir: 'up',   grade: 'M', hour: 24, min: 20, sundayCancel: true,  lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 24, min: 30, sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 24, min: 37, sundayCancel: false, lowExternalDelay: false, sidings: [] },
  { dir: 'up',   grade: 'M', hour: 24, min: 42, sundayCancel: true,  lowExternalDelay: false, sidings: [] },
];

/**
 * 貨物列車の他エリア遅延を算出する（難易度・モード・低遅延フラグ・終電時刻を考慮）
 */
function sampleFreightExternalDelayMin(tpl, modeId, diffId, busyMajorCount = 0, ignoreLowDelay = false, uncapped = false) {
  if (!tpl || tpl.typeId !== 'freight') return 0;
  const isPeaceful = diffId === 'peaceful';
  const isNormal = diffId === 'normal';
  const isBusy = diffId === 'busy';
  const isSplit = modeId === 'split';

  // 平和・普通は全列車「低遅延」適用（ignoreLowDelay 時は全貨物で大幅遅延対象）
  const isLow = isPeaceful || isNormal || (!ignoreLowDelay && !!tpl.lowExternalDelay);

  let chance = 0;
  if (isPeaceful) chance = 0.12;
  else if (isNormal) chance = 0.22;
  else if (isBusy) chance = isLow ? 0.20 : 0.30;
  else chance = isLow ? 0.28 : 0.44; // cursed

  if (Math.random() >= chance) return 0;

  let delay = 0;
  if (isSplit) {
    // 手軽モード：最大15分・期待値8分
    if (isLow) {
      delay = 1 + Math.round(Math.random() * 7);
    } else {
      delay = Math.min(15, Math.max(1, Math.round(1 + 14 * Math.random())));
    }
  } else if (isLow) {
    // 低遅延フラグON：大幅遅延なし（2〜10分）
    delay = Math.round(2 + Math.random() * (isPeaceful ? 4 : 8));
  } else if (isBusy) {
    // 忙しい：大幅遅延だらけを防ぐため発生回数・遅延幅を抑制
    const allowBig = busyMajorCount < 3 && Math.random() < 0.35;
    if (allowBig) {
      delay = Math.round(15 + Math.pow(Math.random(), 1.6) * 45);
    } else {
      delay = Math.round(3 + Math.random() * 10);
    }
  } else if (uncapped) {
    // 魔の一日（内部フラグ時）：遅延上限120分を解除（青天井・終電前キャップは後段で維持）
    const baseDelay = Math.round(5 + 115 * Math.pow(Math.random(), 2.28));
    const tail = Math.random() < 0.22 ? Math.round(-Math.log(Math.max(1e-6, 1 - Math.random())) * 50) : 0;
    delay = baseDelay + tail;
  } else {
    // 魔の一日（低遅延OFF）：最大120分・期待値約40分 (5 + 115/(1+2.28) ≈ 40.1分)
    delay = Math.min(120, Math.round(5 + 115 * Math.pow(Math.random(), 2.28)));
  }

  // ゲーム終了（旅客終電 ~24:56）を大きく超えない範囲へ遅延幅を制限
  const lastPaxLimit = 24 * 60 + 50;
  const maxEntryCap = Math.max(0, Math.floor(lastPaxLimit - tpl.depMin));
  if (tpl.depMin >= 21 * 60 + 30) {
    delay = Math.min(delay, Math.max(0, Math.floor(maxEntryCap * 0.65)));
  }
  return Math.max(0, delay);
}

function formatTrainNo(hour, seq, typeId, suffixOverride = null) {
  const hh = String(hour).padStart(2, '0');
  const nn = String(seq).padStart(2, '0');
  const suffix = suffixOverride || getTrainType(typeId).suffix;
  return `${hh}${nn}${suffix}`;
}

function makeSlotFromService(serviceId, depMin, overrides = {}) {
  const svc = SERVICES[serviceId];
  if (!svc) throw new Error(`未知の運転系統ID: ${serviceId}`);
  const mergedDwellOverrides = (svc.stationDwellOverrides || overrides.stationDwellOverrides)
    ? { ...(svc.stationDwellOverrides || {}), ...(overrides.stationDwellOverrides || {}) }
    : null;
  const mergedExtraDwell = { ...(svc.extraDwell || {}), ...(overrides.extraDwell || {}) };
  const mergedScheduledSidings = { ...(svc.scheduledSidings || {}), ...(overrides.scheduledSidings || {}) };
  const merged = {
    serviceId: svc.id,
    lineId: svc.lineId,
    dir: svc.dir,
    typeId: svc.typeId,
    type: svc.typeId,
    start: svc.start,
    end: svc.end,
    via: svc.via || null,
    destName: svc.destName || null,
    idSuffix: svc.idSuffix || null,
    colorOverride: svc.colorOverride || null,
    fleetGroup: svc.fleetGroup || null,
    isBranchService: !!svc.isBranchService,
    isThroughService: !!svc.isThroughService,
    legTypeOverrides: svc.legTypeOverrides || null,
    quadTrackGroupOverride: svc.quadTrackGroupOverride || null,
    skipStops: svc.skipStops ? [...svc.skipStops] : null,
    mandatoryStops: svc.mandatoryStops ? [...svc.mandatoryStops] : null,
    stopStations: svc.stopStations ? [...svc.stopStations] : null,
    isExternalOrigin: !!svc.isExternalOrigin,
    ...overrides,
    stationDwellOverrides: mergedDwellOverrides,
    extraDwell: mergedExtraDwell,
    scheduledSidings: mergedScheduledSidings,
    depMin,
    hour: Math.floor(depMin / 60),
    min: depMin % 60,
  };
  const sched = buildTrainSchedule(merged, depMin);
  merged.legs = sched.legs;
  merged.legRunTimes = sched.legRunTimes;
  merged.schedArr = sched.schedArr;
  merged.schedDep = sched.schedDep;
  return merged;
}

let cachedMasterTimetable = null;
let cachedMasterIncludeFreight = null;
const pocketTimetableCache = new Map();

// ---------------------------------------------------------------------------
// 5.2. DETOUR EXPRESS SHADOW PATHS (迂回特急の臨時運行定義)
// ---------------------------------------------------------------------------
const DETOUR_EXPRESS_CONFIG = {
  decisionTimes: [12 * 60 + 30, 13 * 60 + 30, 14 * 60 + 30], // 12:30 / 13:30 / 14:30
  endLogTime: 15 * 60 + 30,                                  // 3セット運行時の終了ログ時刻
  maxSets: 3,                                                // 最大3セット（13:00〜16:00・上下12本）
  startProbs: { peaceful: 0, normal: 0.06, busy: 0.12, cursed: 0.18 },
  continueProbs: { peaceful: 0, normal: 0.30, busy: 0.45, cursed: 0.60 },
  // 既存旅客列車（快速・各停・支線）と干渉しない影スジ（快速続行・30分毎上下各2本）
  downMins: [8, 38],
  upMins: [11, 41],
};

function buildDetourExpressSlotsForSet(setIdx) {
  const idx = Math.max(0, Math.min(DETOUR_EXPRESS_CONFIG.maxSets - 1, Number(setIdx) || 0));
  const hour = 13 + idx;
  const slots = [];
  DETOUR_EXPRESS_CONFIG.downMins.forEach((m, i) => {
    const depMin = hour * 60 + m;
    const slot = makeSlotFromService('main_d_detour_express', depMin, {
      ruleId: `detour_d_s${idx + 1}_${i + 1}`,
      isDetourExpress: true,
    });
    slot.trainNo = formatTrainNo(hour, 91 + i * 2, 'detour_express', 'E');
    slot.slotId = `detour:s${idx + 1}:d:${i + 1}`;
    slot.connections = [];
    slots.push(slot);
  });
  DETOUR_EXPRESS_CONFIG.upMins.forEach((m, i) => {
    const depMin = hour * 60 + m;
    const slot = makeSlotFromService('main_u_detour_express', depMin, {
      ruleId: `detour_u_s${idx + 1}_${i + 1}`,
      isDetourExpress: true,
    });
    slot.trainNo = formatTrainNo(hour, 92 + i * 2, 'detour_express', 'E');
    slot.slotId = `detour:s${idx + 1}:u:${i + 1}`;
    slot.connections = [];
    slots.push(slot);
  });
  return slots;
}

/**
 * 1日通しマスターダイヤ（10:00〜24:52）を宣言テーブルから生成してキャッシュする。
 * 「手軽に」「ガッツリ」およびポケット時刻表がすべて同一の時刻表を参照する。
 */
function buildMasterTimetable(forceRebuild = false, options = {}) {
  const wantFreight = options.includeFreight !== undefined
    ? !!options.includeFreight
    : (typeof isFreightFeatureEnabled === 'function' ? isFreightFeatureEnabled() : true);
  if (cachedMasterTimetable && !forceRebuild && cachedMasterIncludeFreight === wantFreight) {
    return cachedMasterTimetable;
  }
  if (forceRebuild || cachedMasterIncludeFreight !== wantFreight) {
    pocketTimetableCache.clear();
  }
  cachedMasterIncludeFreight = wantFreight;

  const startH = 10;
  const endH = 25;
  const rawSpecs = [];

  // 1. 毎時ルール展開
  for (const rule of TIMETABLE_HOURLY_RULES) {
    if (rule.enabled === false) continue;
    for (let h = startH; h <= endH; h++) {
      for (const m of rule.mins) {
        const depMin = h * 60 + m;
        if (depMin < rule.fromMin || depMin >= rule.untilMin) continue;
        rawSpecs.push({
          ruleId: rule.id,
          serviceId: rule.serviceId,
          depMin,
          extraDwell: rule.extraDwell ? { ...rule.extraDwell } : {},
        });
      }
    }
  }

  // 2. 個別明示スロット追加
  const upMashuRapProbe = buildTrainSchedule({ start: 'mashu', end: 'rakujo', dir: 'up', typeId: 'rapid' }, 0);
  const upMaibaraRapProbe = buildTrainSchedule({ start: 'maibara', end: 'rakujo', dir: 'up', typeId: 'rapid' }, 0);
  const throughDeadheadKurieProbe = buildTrainSchedule(SERVICES.through_d_deadhead_tsuka, 0);
  const modCtx = {
    upRapidMashuToKurieMin: upMashuRapProbe.schedDep.kurie || 6.5,
    upRapidMaibaraToMashuMin: upMaibaraRapProbe.schedDep.mashu || 30.1,
    throughDeadheadRakujoToKurieDepMin: throughDeadheadKurieProbe.schedDep.kurie || 18.0,
  };

  for (const ex of TIMETABLE_EXPLICIT_SLOTS) {
    if (ex.enabled === false) continue;
    let depMin = ex.hour * 60 + ex.min;
    if (ex.mashuTargetMin !== undefined) {
      depMin = ex.mashuTargetMin - modCtx.upRapidMaibaraToMashuMin + 1e-4;
    } else if (ex.kurieTargetMin !== undefined) {
      depMin = ex.kurieTargetMin - modCtx.throughDeadheadRakujoToKurieDepMin + 1e-4;
    }
    rawSpecs.push({
      ruleId: ex.id || 'explicit',
      serviceId: ex.serviceId,
      depMin,
      isLastTrain: !!ex.isLastTrain,
      extraDwell: ex.extraDwell ? { ...ex.extraDwell } : {},
    });
  }

  // 3. 延長・短縮修飾ルールの適用
  let earliestRushMaibaraReadyMin = Infinity;
  let latestRushMaibaraReadyMin = -Infinity;
  const modifiedSpecs = rawSpecs.map(spec => {
    let cur = spec;
    for (const mod of TIMETABLE_MODIFIERS) {
      if (mod.enabled === false) continue;
      if (mod.match(cur)) {
        cur = mod.apply(cur, modCtx);
        if (mod.id === 'evening_extend_down_local_to_maibara') {
          const probe = buildTrainSchedule({
            start: 'rakujo',
            end: 'maibara',
            dir: 'down',
            typeId: 'local',
            extraDwell: cur.extraDwell || {},
          }, cur.depMin);
          if (probe.schedArr.maibara !== undefined) {
            earliestRushMaibaraReadyMin = Math.min(earliestRushMaibaraReadyMin, probe.schedArr.maibara + 5.0);
            latestRushMaibaraReadyMin = Math.max(latestRushMaibaraReadyMin, probe.schedArr.maibara + 35.0);
          }
        }
      }
    }
    return cur;
  });

  // 4. 夕方ラッシュ延長便の折り返し充当（馬洲始発上り各停 → 舞原始発へ自動延長）
  const upMaibaraToMashuProbe = buildTrainSchedule({ start: 'maibara', end: 'mashu', dir: 'up', typeId: 'local' }, 0);
  const mashuLocalDwell = getScheduledDwell('local', 'mashu', { start: 'maibara', end: 'rakujo' });
  const upExtendLeadMin = (upMaibaraToMashuProbe.schedArr.mashu || 42.0) + mashuLocalDwell;

  const finalSlots = modifiedSpecs.map(spec => {
    let serviceId = spec.serviceId;
    let depMin = spec.depMin;
    let extraDwell = spec.extraDwell ? { ...spec.extraDwell } : {};
    let stationDwellOverrides = spec.stationDwellOverrides ? { ...spec.stationDwellOverrides } : null;
    let scheduledSidings = spec.scheduledSidings ? { ...spec.scheduledSidings } : {};
    if (serviceId === 'main_u_loc_mashu') {
      const candMaibaraDep = depMin - upExtendLeadMin;
      if (candMaibaraDep >= earliestRushMaibaraReadyMin && candMaibaraDep <= latestRushMaibaraReadyMin) {
        serviceId = 'main_u_loc_maibara';
        depMin = candMaibaraDep;
        // 舞原延長便は女土で後続の上り快速を定期待避し、馬洲停車時分を振替えて馬洲以降の発車時刻を維持
        extraDwell = { ...extraDwell, medo: 4.5 };
        stationDwellOverrides = { ...(stationDwellOverrides || {}), mashu: 0.5 };
        scheduledSidings = { ...scheduledSidings, medo: true };
      }
    }
    const slotOverrides = {
      extraDwell,
      scheduledSidings,
      ruleId: spec.ruleId,
      isLastTrain: !!spec.isLastTrain,
    };
    if (stationDwellOverrides) {
      slotOverrides.stationDwellOverrides = stationDwellOverrides;
    }
    const slot = makeSlotFromService(serviceId, depMin, slotOverrides);
    if (slot.dir === 'up' && slot.typeId === 'rapid' && slot.schedDep.mashu !== undefined) {
      for (const r of RAPID_MASHU_DEST_RULES) {
        if (r.mashuMins.some(m => Math.abs(slot.schedDep.mashu - m) <= 2.0)) {
          slot.destName = r.destName;
          break;
        }
      }
    }
    return slot;
  });

  // 4.5. 貨物列車スロット追加（貨物あり設定時）
  if (wantFreight) {
    for (const fs of FREIGHT_SLOTS) {
      const depMin = fs.hour * 60 + fs.min;
      const serviceId = fs.dir === 'down' ? 'main_d_freight_maibara' : 'main_u_freight_rakujo';
      const dwellMap = {};
      const sidingMap = {};
      for (const [stId, dw] of (fs.sidings || [])) {
        dwellMap[stId] = dw;
        sidingMap[stId] = true;
      }
      const slot = makeSlotFromService(serviceId, depMin, {
        ruleId: `freight_${fs.dir}_${fs.grade}_${fs.hour}${String(fs.min).padStart(2, '0')}`,
        freightGrade: fs.grade,
        priority: (FREIGHT_GRADES[fs.grade] && FREIGHT_GRADES[fs.grade].priority) || 5,
        sundayCancel: !!fs.sundayCancel,
        lowExternalDelay: !!fs.lowExternalDelay,
        stationDwellOverrides: dwellMap,
        scheduledSidings: sidingMap,
      });
      finalSlots.push(slot);
    }
  }

  // 5. 表示用列車番号(HHNNX)と内部一意キー(slotId)を採番
  const byHour = new Map();
  for (const s of finalSlots) {
    if (!byHour.has(s.hour)) byHour.set(s.hour, []);
    byHour.get(s.hour).push(s);
  }
  let slotSeq = 1;
  for (const [h, list] of byHour.entries()) {
    const downList = list
      .filter(s => s.dir === 'down')
      .sort((a, b) => a.depMin - b.depMin || a.serviceId.localeCompare(b.serviceId));
    downList.forEach((s, idx) => {
      s.trainNo = formatTrainNo(h, idx * 2 + 1, s.typeId, s.idSuffix);
      s.slotId = `day:${s.trainNo}:${slotSeq++}`;
    });

    const upList = list
      .filter(s => s.dir === 'up')
      .sort((a, b) => a.depMin - b.depMin || a.serviceId.localeCompare(b.serviceId));
    upList.forEach((s, idx) => {
      s.trainNo = formatTrainNo(h, idx * 2 + 2, s.typeId, s.idSuffix);
      s.slotId = `day:${s.trainNo}:${slotSeq++}`;
    });
  }

  // 6. 時刻窓ベースの自動接続ペアリング
  for (const s of finalSlots) s.connections = [];
  for (const rule of CONNECTION_RULES) {
    const waiters = finalSlots.filter(rule.waitMatch);
    const feeders = finalSlots.filter(rule.feederMatch);

    for (const w of waiters) {
      const waitStCandidates = rule.waitStations || [rule.hubStation];
      const waitSt = waitStCandidates.find(stId => w.schedDep[stId] !== undefined);
      if (!waitSt) continue;
      const waitDep = w.schedDep[waitSt];
      if (rule.waitBeforeMin !== undefined && waitDep >= rule.waitBeforeMin) continue;
      if (rule.waitAfterMin !== undefined && waitDep < rule.waitAfterMin) continue;

      let bestFeeder = null;
      let bestGap = Infinity;
      for (const f of feeders) {
        if (f.slotId === w.slotId) continue;
        const feederArr = f.schedArr[rule.feederStation];
        if (feederArr === undefined) continue;
        const gap = waitDep - feederArr;
        if (gap >= rule.minGapMin && gap <= rule.maxGapMin && gap < bestGap) {
          bestGap = gap;
          bestFeeder = f;
        }
      }
      if (bestFeeder) {
        w.connections.push({
          ruleId: rule.id,
          hubStation: rule.hubStation,
          waitStation: waitSt,
          feederStation: rule.feederStation,
          feederSlotId: bestFeeder.slotId,
          feederTrainNo: bestFeeder.trainNo,
        });
      }
    }
  }

  finalSlots.sort((a, b) => a.depMin - b.depMin || (a.dir === b.dir ? 0 : (a.dir === 'down' ? -1 : 1)));
  cachedMasterTimetable = finalSlots;
  return finalSlots;
}

/**
 * 指定フェーズ（抜粋または通し）で運行されるスロット一覧をマスターダイヤから切り出す
 */
function buildPhaseTimetable(phase, opts = {}) {
  const includeFreight = opts.includeFreight !== undefined ? !!opts.includeFreight : undefined;
  const difficultyId = opts.difficultyId || 'normal';
  const isSundaySchedule = difficultyId === 'peaceful' || difficultyId === 'normal';
  const master = buildMasterTimetable(false, includeFreight !== undefined ? { includeFreight } : {});
  const minLookback = phase.startMin - 120;
  const maxDep = phase.isFinalPhase ? Infinity : phase.endMin;
  return master.filter(s => {
    if (s.typeId === 'freight' && s.sundayCancel && isSundaySchedule) return false;
    const endArr = s.schedArr[s.end] !== undefined ? s.schedArr[s.end] : s.depMin;
    if (endArr + 2.5 < phase.startMin) return false;
    if (s.depMin < minLookback) return false;
    if (s.depMin >= maxDep) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// 5.5. POCKET TIMETABLE DEFINITIONS & QUERY HELPER
// ---------------------------------------------------------------------------
const POCKET_TIMETABLE_STATIONS = [
  {
    id: 'rakujo',
    name: '洛条',
    dirs: [
      { id: 'down', label: '下り（栗江・馬洲・舞原方面）', stationId: 'rakujo', match: (s) => s.dir === 'down' && s.schedDep.rakujo !== undefined },
    ],
  },
  {
    id: 'kurie',
    name: '栗江',
    dirs: [
      { id: 'down',   label: '本線 下り（馬洲・舞原方面）', stationId: 'kurie',        match: (s) => s.dir === 'down' && !s.isBranchService && s.schedDep.kurie !== undefined },
      { id: 'up',     label: '本線 上り（洛条・姫市方面）', stationId: 'kurie',        match: (s) => s.dir === 'up' && s.schedDep.kurie !== undefined },
      { id: 'branch', label: '支線（南瑞口・津家方面）',     stationId: 'kurie_branch', match: (s) => s.dir === 'down' && s.isBranchService && (s.schedDep.kurie_branch !== undefined || s.schedDep.kurie !== undefined) },
    ],
  },
  {
    id: 'mashu',
    name: '馬洲',
    dirs: [
      { id: 'down', label: '下り（鶴翼市・舞原方面／当駅止まり含む）', stationId: 'mashu', match: (s) => s.dir === 'down' && (s.schedDep.mashu !== undefined || s.schedArr.mashu !== undefined) },
      { id: 'up',   label: '上り（栗江・洛条方面）',   stationId: 'mashu', match: (s) => s.dir === 'up' && s.schedDep.mashu !== undefined },
    ],
  },
  {
    id: 'maibara',
    name: '舞原',
    dirs: [
      { id: 'up', label: '上り（馬洲・洛条方面）', stationId: 'maibara', match: (s) => s.dir === 'up' && s.schedDep.maibara !== undefined },
    ],
  },
  {
    id: 'nanzuiguchi',
    name: '南瑞口',
    dirs: [
      { id: 'down', label: '下り（忍賀・津家方面）', stationId: 'nanzuiguchi', match: (s) => s.dir === 'down' && s.schedDep.nanzuiguchi !== undefined },
      { id: 'up',   label: '上り（栗江・洛条方面）', stationId: 'nanzuiguchi', match: (s) => s.dir === 'up' && s.schedDep.nanzuiguchi !== undefined },
    ],
  },
  {
    id: 'tsuka',
    name: '津家',
    dirs: [
      { id: 'up', label: '上り（南瑞口・栗江方面）', stationId: 'tsuka', match: (s) => s.dir === 'up' && s.schedDep.tsuka !== undefined },
    ],
  },
];

/**
 * 主要駅ポケット時刻表データ生成（※仕様メモ）
 * - 列車番号（trainNo）は UI 上非表示とする仕様のため出力しない
 * - 行先無印ルール：本線下り（洛条・栗江・馬洲）の舞原行、本線上り（栗江・馬洲・舞原）の洛条行は destLabel = ''
 * - 馬洲下りは当駅終着便も着時刻（destLabel = '当駅止', isTerminus = true）として含める
 * - 下り洛条の快速（別エリアから直通）および別エリア発の特急は「始」を表示しない
 * - 欄外詳細表示用に当該駅発車後の停車駅リスト（stopNames）を保持する
 * - options.includeExtra が true の場合、回送・貨物および他駅の当駅止まりも全て含める（回送・貨物の途中駅は通過時刻 schedArr を使用）
 */
function getPocketTimetableRows(stGroupId, dirId, options = {}) {
  const includeExtra = !!options.includeExtra;
  const detourSlots = Array.isArray(options.detourSlots)
    ? options.detourSlots
    : (typeof game !== 'undefined' && game && game.running && game.detourExpress && Array.isArray(game.detourExpress.slots)
        ? game.detourExpress.slots
        : []);
  const group = POCKET_TIMETABLE_STATIONS.find(g => g.id === stGroupId) || POCKET_TIMETABLE_STATIONS[0];
  const dirCfg = group.dirs.find(d => d.id === dirId) || group.dirs[0];
  const cacheKey = `${group.id}:${dirCfg.id}:${includeExtra ? '1' : '0'}:d${detourSlots.length}`;
  if (pocketTimetableCache.has(cacheKey)) {
    return pocketTimetableCache.get(cacheKey);
  }
  const baseMaster = includeExtra
    ? buildMasterTimetable(false, { includeFreight: true })
    : buildMasterTimetable();
  const master = detourSlots.length > 0 ? baseMaster.concat(detourSlots) : baseMaster;
  const entries = [];

  for (const s of master) {
    // 支線タブでは直通Tは栗江(本線)、線内Kは栗江(支)の発車時刻を参照
    const refStId = (dirCfg.id === 'branch' && s.isThroughService) ? 'kurie' : dirCfg.stationId;
    const matchesBase = dirCfg.match(s);
    const matchesExtraTerminus = includeExtra &&
      ((dirCfg.id === 'down' && s.dir === 'down') || (dirCfg.id === 'up' && s.dir === 'up')) &&
      !(group.id === 'kurie' && dirCfg.id === 'down' && s.isBranchService) &&
      (s.schedDep[refStId] !== undefined || s.schedArr[refStId] !== undefined);
    if (!matchesBase && !matchesExtraTerminus) continue;

    const depLeg = Array.isArray(s.legs) ? s.legs.find(l => l.fromSt === refStId) : null;
    const depLegTypeId = depLeg ? getLegTypeId(s, depLeg) : null;
    const isDetourExpress = !!(s.isDetourExpress || s.typeId === 'detour_express');
    const isDeadhead = s.typeId === 'deadhead' || depLegTypeId === 'deadhead';
    const isFreight = s.typeId === 'freight' || depLegTypeId === 'freight';
    const isNonPassenger = isDetourExpress || isDeadhead || isFreight || !getTrainType(s.typeId).canCarryPassengers;

    // 仕様：チェックOFF時は回送・貨物列車（お客さんが乗れない列車）をポケット時刻表に表示しない
    // ただし確定済みの迂回特急はチェックOFFでも時刻表に「迂」印＋通過時刻で表示する
    if (!includeExtra && isNonPassenger && !isDetourExpress) continue;

    // 馬洲下り（およびチェックON時の全駅）は当駅終着便を到着時刻「当駅止まり」として表示
    let depTime;
    let passDepTime = null;
    let isTerminus = false;
    let isPass = false;
    const isStartHere = (s.start === refStId);
    const isEndHere = (s.end === refStId);

    const isFreightEndStation = isFreight && (refStId === 'rakujo' || refStId === 'maibara');
    if (isFreightEndStation && (isStartHere || isEndHere)) {
      // 洛条・舞原でも貨物はその先へ抜ける通過列車として表示する（表示のみ）
      depTime = isStartHere ? s.schedDep[refStId] : s.schedArr[refStId];
      isPass = true;
    } else if (isNonPassenger && !isStartHere && !isEndHere && s.schedArr[refStId] !== undefined) {
      // 回送・貨物の途中駅は発車時刻ではなく通過（到着）時刻で載せる
      depTime = s.schedArr[refStId];
      isPass = true;
      if (s.schedDep[refStId] !== undefined && s.schedDep[refStId] > s.schedArr[refStId] + 0.01) {
        passDepTime = s.schedDep[refStId];
      }
    } else if (s.schedDep[refStId] !== undefined) {
      depTime = s.schedDep[refStId];
    } else if (s.schedArr[refStId] !== undefined && isEndHere) {
      depTime = s.schedArr[refStId];
      isTerminus = true;
    }
    if (depTime === undefined) continue;
    if (depTime < 12 * 60 || depTime >= 25 * 60) continue;

    // 通過列車（快速の通過駅など）は時刻表へ載せない（チェックON時の回送・貨物は通過時刻として掲載）
    if (!isTerminus && !isPass && !isStartHere && !doesTrainStopAt(s.typeId, refStId, s)) {
      if (!isNonPassenger) continue;
    }

    const totalMin = Math.round(depTime);
    if (totalMin < 12 * 60 || totalMin >= 25 * 60) continue;
    const hour = Math.floor(totalMin / 60);
    const minute = totalMin % 60;
    // 下り洛条の快速・および別エリア発の特急は当駅始発「始」を表示しない
    const isExternalOrigin = isExternalOriginSlot(s);
    const isOrigin = isStartHere && !isExternalOrigin && !isFreightEndStation;
    const displayTypeId = isDetourExpress ? 'detour_express' : (isDeadhead ? 'deadhead' : (isFreight ? 'freight' : s.typeId));
    const tt = getTrainType(displayTypeId);
    const dest = getDestName(s);
    const grpSt = getStation(group.id);
    const isMainDir = !!(grpSt && grpSt.lineId === 'main') && (dirCfg.id === 'down' || dirCfg.id === 'up');
    const defaultUnmarkedDest = isMainDir ? (dirCfg.id === 'down' ? '舞原' : '洛条') : null;
    const destLabel = isTerminus ? '当駅止' : (defaultUnmarkedDest && dest === defaultUnmarkedDest ? '' : dest);
    const startStObj = getStation(s.start);
    const startName = s.start === 'kurie_branch' ? '栗江' : (startStObj ? startStObj.name : s.start);
    const externalOriginText = (s.typeId === 'express' || isDetourExpress || isFreight) ? '別エリア発' : '別エリアから直通';

    const afterStops = [];
    let legsAfterCount = 0;
    if (!isTerminus && !isNonPassenger && Array.isArray(s.legs)) {
      let passedRef = isStartHere;
      for (const leg of s.legs) {
        if (passedRef) {
          if (getLegTypeId(s, leg) === 'deadhead') break;
          legsAfterCount++;
          if (leg.toSt === s.end || doesTrainStopAt(s.typeId, leg.toSt, s)) {
            const stStop = getStation(leg.toSt);
            if (stStop) afterStops.push(stStop.name);
          }
        }
        if (leg.toSt === refStId) passedRef = true;
      }
    }
    const endStObj = getStation(s.end);
    const endStationName = (s.legTypeOverrides && s.legTypeOverrides.main === 'deadhead' && s.destName)
      ? s.destName
      : (s.end === 'kurie_branch' ? '栗江' : (endStObj ? endStObj.name : dest));
    const stopsAtAll = !isTerminus && !isNonPassenger && legsAfterCount > 0 && afterStops.length === legsAfterCount;
    let stopSummary = '';
    if (isTerminus) {
      stopSummary = '当駅止まり';
    } else if (isNonPassenger) {
      stopSummary = '';
    } else {
      stopSummary = stopsAtAll ? `${endStationName}までの各駅に停車` : afterStops.join('・');
      if (s.dir === 'up' && s.typeId === 'rapid' && endStationName === '洛条') {
        stopSummary += '（以降の停車駅は省略）';
      }
    }

    entries.push({
      hour,
      minute,
      depTime,
      passDepTime,
      typeId: displayTypeId,
      typeName: tt.name,
      shortName: tt.shortName,
      color: isNonPassenger ? tt.color : (s.colorOverride || tt.color),
      dest,
      destLabel,
      startName,
      isExternalOrigin,
      externalOriginText,
      stopNames: afterStops,
      stopsAtAll,
      endStationName,
      stopSummary,
      isOrigin,
      isTerminus,
      isPass,
      isDeadhead,
      isFreight,
      isDetourExpress,
      isThrough: !!s.isThroughService,
      isBranch: !!s.isBranchService,
    });
  }

  entries.sort((a, b) => a.depTime - b.depTime || a.dest.localeCompare(b.dest));

  const byHour = [];
  for (let h = 12; h <= 24; h++) {
    const list = entries.filter(e => e.hour === h);
    if (list.length > 0 || (h >= 12 && h <= 23)) {
      byHour.push({ hour: h, trains: list });
    }
  }
  const result = { group, dirCfg, byHour, totalCount: entries.length };
  pocketTimetableCache.set(cacheKey, result);
  return result;
}

// ---------------------------------------------------------------------------
// 6. PURE MATH, FORMAT & DESTINATION HELPERS
// ---------------------------------------------------------------------------
function lerp(a, b, f) {
  const c = Math.max(0, Math.min(1, f));
  return a + (b - a) * c;
}

function formatTime(m) {
  const tot = Math.floor(m);
  const hh = Math.floor(tot / 60);
  const mm = tot % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function getDestName(t) {
  if (!t) return '';
  if (t.typeId === 'freight' || t.type === 'freight') return '貨物';
  if (t.state === 'toDepot') return '回送';
  if (t.legTypeOverrides && typeof getActiveTypeId === 'function' && getActiveTypeId(t) === 'deadhead') {
    const endSt = getStation(t.end);
    return endSt ? endSt.name : (t.destName || '');
  }
  if (t.destName) return t.destName;
  const endSt = getStation(t.end);
  return endSt ? endSt.name : '';
}

const POLYLINE_META_CACHE = new WeakMap();

function getPolylineMeta(pts) {
  let meta = POLYLINE_META_CACHE.get(pts);
  if (meta) return meta;
  let total = 0;
  const lens = new Array(Math.max(0, pts.length - 1));
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    lens[i] = l;
    total += l;
  }
  meta = { lens, total };
  POLYLINE_META_CACHE.set(pts, meta);
  return meta;
}

function samplePolylineWithDir(pts, ratio) {
  const r = Math.max(0, Math.min(1, ratio));
  if (!pts || pts.length === 0) return { x: 0, y: 0, dx: 0, dy: 0 };
  if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], dx: 0, dy: 0 };
  const { lens, total } = getPolylineMeta(pts);
  if (total <= 0) return { x: pts[0][0], y: pts[0][1], dx: 0, dy: 0 };
  let target = r * total;
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const segLen = lens[i];
      const f = segLen > 0 ? target / segLen : 0;
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      return {
        x: pts[i][0] + dx * f,
        y: pts[i][1] + dy * f,
        dx,
        dy,
      };
    }
    target -= lens[i];
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  return { x: last[0], y: last[1], dx: last[0] - prev[0], dy: last[1] - prev[1] };
}

function samplePolyline(pts, ratio) {
  return samplePolylineWithDir(pts, ratio);
}

// ---------------------------------------------------------------------------
// 7. TROPHY MASTER DATA (全59個: 完走15 / 整理24 / その日の姿14 / 貨物6) & LINKED VOICES
// ---------------------------------------------------------------------------
const TROPHY_STORAGE_KEY = 'kosei_trophies_v4';
const MAX_NEW_TROPHIES_PER_RUN = 3;

const TROPHY_CATEGORIES = [
  { id: 'clear',   code: 'C', label: '完走系',         rank: 0 },
  { id: 'action',  code: 'A', label: '整理の手つき系', rank: 1 },
  { id: 'day',     code: 'D', label: 'その日の姿系',   rank: 2 },
  { id: 'freight', code: 'F', label: '貨物系',         rank: 3 },
];
const TROPHY_CATEGORY_MAP = Object.fromEntries(TROPHY_CATEGORIES.map(c => [c.id, c]));

function getTrophyCatRank(catId) {
  return (TROPHY_CATEGORY_MAP[catId] && TROPHY_CATEGORY_MAP[catId].rank !== undefined)
    ? TROPHY_CATEGORY_MAP[catId].rank
    : 99;
}

function compareTrophiesForDisplay(a, b) {
  const rankDiff = getTrophyCatRank(a.cat) - getTrophyCatRank(b.cat);
  if (rankDiff !== 0) return rankDiff;
  return (a.order || 0) - (b.order || 0);
}

function compareTrophiesByPriority(a, b) {
  const pDiff = (b.priority || 0) - (a.priority || 0);
  if (pDiff !== 0) return pDiff;
  return compareTrophiesForDisplay(a, b);
}

function countUsedOperationTypes(stats) {
  if (!stats) return 0;
  let kinds = 0;
  if ((stats.turnbackCount || 0) > 0) kinds++;
  if ((stats.passingCount || 0) > 0) kinds++;
  if ((stats.connWaitCount || 0) > 0) kinds++;
  if ((stats.headwayCount || 0) > 0) kinds++;
  if ((stats.extraStopCount || 0) > 0) kinds++;
  return kinds;
}

function getMaxLineWaitGap(stats) {
  const w = (stats && stats.longestWaitByLine) || {};
  const mainGap = (w.main && Number(w.main.gapMin)) || 0;
  const tsukaGap = (w.tsuka && Number(w.tsuka.gapMin)) || 0;
  return Math.max(mainGap, tsukaGap);
}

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
  { id: 't_headway',        cat: 'action', order: 230, priority: 49,  continuousOnly: false, name: '時間の調律師',                 desc: '間隔調整を累計15分以上実施しつつ積算遅延150分未満に抑えた', check: (g) => (g.stats.usedHeadwayMin || 0) >= 15 && Math.round(g.cumDelay || 0) < 150 },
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
  { id: 't_late_night_snack', cat: 'day',    order: 110, priority: 96,  continuousOnly: false, name: '深夜3時に『おやつ』は出ない',  desc: '終電の終着時刻が26:30を超えて業務を終えた', check: (g) => Math.floor(g.simMin || 0) > 26 * 60 + 30 },

  // 災害系の上位
  { id: 't_cancel_ocean',     cat: 'day',    order: 80,  priority: 84,  continuousOnly: false, name: '運休の大海原',                 desc: 'ウヤ14本以上が発生した状態から最後まで完走した', check: (g) => (g.stats.cancelledCount || 0) >= 14 },
  { id: 't_complaint_full',   cat: 'day',    order: 60,  priority: 75,  continuousOnly: false, name: 'お客様の声でいっぱい',         desc: '不満度100%の駅が15駅以上同時に存在した状態を経て完走した', check: (g) => (g.stats.maxFullCrowdStations || 0) >= 15 },
  { id: 't_wait_sit_in',      cat: 'day',    order: 40,  priority: 72,  continuousOnly: false, name: '改札前で座り込む人々',         desc: '120分以上電車が来ない駅が発生した状態から最後まで完走した', check: (g) => getMaxLineWaitGap(g.stats) >= 120 },

  // 低難易度・モード限定
  { id: 't_peaceful_clear', cat: 'clear',  order: 20,  priority: 12,  continuousOnly: false, name: '平和な一日の守り手',           desc: '難易度「平和な一日」を最後まで完走した', check: (g) => g.difficulty === 'peaceful' },
  { id: 't_normal_clear',   cat: 'clear',  order: 30,  priority: 14,  continuousOnly: false, name: '普通の一日の仕事人',           desc: '難易度「普通の一日」を最後まで完走した', check: (g) => g.difficulty === 'normal' },
  { id: 't_mild_day',       cat: 'clear',  order: 50,  priority: 20,  continuousOnly: false, name: 'まぁ平穏な一日',               desc: '支障3件以下で最後まで完走した', check: (g) => getEventSystemCounts(g.stats.eventCounts).total <= 3 },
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

function evaluateRunTrophies(runState, existingUnlockedSet = new Set()) {
  const matched = TROPHIES.filter(t => t.check(runState));
  const sortedMatched = [...matched].sort(compareTrophiesByPriority);
  const headline = sortedMatched[0] || TROPHIES[TROPHIES.length - 1];
  const matchedFallbacks = sortedMatched.filter(t => !!t.fallback);
  const nonFallbackMatched = sortedMatched.filter(t => !t.fallback);
  const unownedCandidates = nonFallbackMatched.filter(t => !existingUnlockedSet.has(t.id));

  // 新規解放は最大3個まで。未獲得を優先し、同じ分類で枠を埋めない（足りない時だけ残りを埋める）。
  const newlyUnlocked = [];
  const usedCats = new Set();
  const pickedIds = new Set();

  for (const t of unownedCandidates) {
    if (newlyUnlocked.length >= MAX_NEW_TROPHIES_PER_RUN) break;
    if (usedCats.has(t.cat)) continue;
    newlyUnlocked.push(t);
    usedCats.add(t.cat);
    pickedIds.add(t.id);
  }
  if (newlyUnlocked.length < MAX_NEW_TROPHIES_PER_RUN) {
    for (const t of unownedCandidates) {
      if (newlyUnlocked.length >= MAX_NEW_TROPHIES_PER_RUN) break;
      if (pickedIds.has(t.id)) continue;
      newlyUnlocked.push(t);
      pickedIds.add(t.id);
    }
  }

  const shownIds = new Set([headline.id, ...newlyUnlocked.map(t => t.id)]);
  const otherMatchedCount = nonFallbackMatched.filter(t => !shownIds.has(t.id)).length;

  return {
    sortedMatched,
    headline,
    newlyUnlocked,
    matchedFallbacks,
    otherMatchedCount,
  };
}

/**
 * お客様の声カタログ（全54個・すべて1行収容のシンプル文・称号／状況連動）
 * - priority: 数値が高いほどその回の特徴的な出来事・称号を優先して拾いやすい
 * - note: 津家線の名称はすべて「津家線」で統一
 */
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
  { id: 'pv24', tone: 'good', priority: 83, msg: '寝てたら電車が馬洲止まりになって焦ったw', match: (ctx) => (ctx.stats.mashuTurnbackCount || 0) > 0 || (ctx.turnbackCount > 0 && !ctx.stats.usedKurie) },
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

const VALID_TROPHY_IDS = new Set(TROPHIES.map(t => t.id));

function getUnlockedTrophies() {
  try {
    const parsed = JSON.parse(localStorage.getItem(TROPHY_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const out = [];
    for (const id of parsed) {
      if (typeof id === 'string' && VALID_TROPHY_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  } catch (e) {
    return [];
  }
}

function saveUnlockedTrophy(id) {
  const list = getUnlockedTrophies();
  if (!list.includes(id)) {
    list.push(id);
    try { localStorage.setItem(TROPHY_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }
}

function saveUnlockedTrophies(ids) {
  const list = getUnlockedTrophies();
  let changed = false;
  for (const id of ids) {
    if (!list.includes(id)) {
      list.push(id);
      changed = true;
    }
  }
  if (changed) {
    try { localStorage.setItem(TROPHY_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }
}

function resetUnlockedTrophies() {
  try { localStorage.removeItem(TROPHY_STORAGE_KEY); } catch (e) {}
}

const DAILY_REPORT_STORAGE_KEY = 'kosei_daily_report_v1';

function resetDailyReportData() {
  try { localStorage.removeItem(DAILY_REPORT_STORAGE_KEY); } catch (e) {}
}

function formatYyyymmdd(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function loadDailyReportData() {
  const safeNonNegInt = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  try {
    const parsed = JSON.parse(localStorage.getItem(DAILY_REPORT_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !parsed.byCombo || typeof parsed.byCombo !== 'object' || Array.isArray(parsed.byCombo)) {
      return { byCombo: {}, waitRankings: [] };
    }
    const cleanByCombo = {};
    for (const [rawKey, rec] of Object.entries(parsed.byCombo)) {
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
      const parts = String(rawKey).split(':');
      const mId = Object.prototype.hasOwnProperty.call(GAME_MODES, parts[0]) ? parts[0] : null;
      const dId = Object.prototype.hasOwnProperty.call(DIFFICULTIES, parts[1]) ? parts[1] : null;
      if (!mId || !dId) continue;
      const fId = parts[2] === 'freight' ? 'freight' : 'nofreight';
      const normKey = `${mId}:${dId}:${fId}`;
      if (!cleanByCombo[normKey]) {
        cleanByCombo[normKey] = { plays: 0, cancelled: 0, freightHold: 0, detourExpress: 0, events: {} };
      }
      const dst = cleanByCombo[normKey];
      dst.plays += safeNonNegInt(rec.plays);
      dst.cancelled += safeNonNegInt(rec.cancelled);
      dst.freightHold += safeNonNegInt(rec.freightHold);
      dst.detourExpress += safeNonNegInt(rec.detourExpress);
      if (rec.events && typeof rec.events === 'object' && !Array.isArray(rec.events)) {
        for (const [eid, cnt] of Object.entries(rec.events)) {
          const c = safeNonNegInt(cnt);
          if (c > 0) dst.events[eid] = (dst.events[eid] || 0) + c;
        }
      }
    }
    const cleanWaits = [];
    if (Array.isArray(parsed.waitRankings)) {
      for (const item of parsed.waitRankings) {
        if (!item || typeof item !== 'object') continue;
        const gap = safeNonNegInt(item.gapMin);
        if (gap <= 0) continue;
        const lineId = item.lineId === 'tsuka' ? 'tsuka' : (item.lineId === 'main' ? 'main' : null);
        if (!lineId) continue;
        cleanWaits.push({
          date: typeof item.date === 'string' ? item.date : '--------',
          mode: Object.prototype.hasOwnProperty.call(GAME_MODES, item.mode) ? item.mode : 'split',
          diff: Object.prototype.hasOwnProperty.call(DIFFICULTIES, item.diff) ? item.diff : 'normal',
          freight: item.freight === 'freight' ? 'freight' : 'nofreight',
          lineId,
          stId: typeof item.stId === 'string' ? item.stId : '',
          stName: typeof item.stName === 'string' ? item.stName : '',
          dir: item.dir === 'up' ? 'up' : 'down',
          gapMin: gap,
        });
      }
    }
    return { byCombo: cleanByCombo, waitRankings: cleanWaits };
  } catch (e) {
    return { byCombo: {}, waitRankings: [] };
  }
}

function recordDailyReportRun(runData) {
  if (!runData) return;
  const modeId = GAME_MODES[runData.mode] ? runData.mode : 'split';
  const diffId = DIFFICULTIES[runData.difficulty] ? runData.difficulty : 'normal';
  const freightKey = runData.freightEnabled ? 'freight' : 'nofreight';
  const key = `${modeId}:${diffId}:${freightKey}`;
  const data = loadDailyReportData();
  if (!data.byCombo[key]) {
    data.byCombo[key] = { plays: 0, cancelled: 0, freightHold: 0, detourExpress: 0, events: {} };
  }
  const rec = data.byCombo[key];
  rec.plays = (rec.plays || 0) + 1;
  const stats = runData.stats || {};
  rec.cancelled = (rec.cancelled || 0) + (stats.cancelledCount || 0);
  rec.freightHold = (rec.freightHold || 0) + (stats.freightHoldCount || 0);
  rec.detourExpress = (rec.detourExpress || 0) + (stats.detourExpressCount || 0);
  const evCounts = stats.eventCounts || {};
  if (!rec.events || typeof rec.events !== 'object') rec.events = {};
  for (const [eid, cnt] of Object.entries(evCounts)) {
    const n = Number(cnt) || 0;
    if (n > 0) rec.events[eid] = (rec.events[eid] || 0) + n;
  }

  // 「最も電車が来なかった時間」ランキング用レコードを追加（mode × diff × lineId 毎に上位10件保持）
  const waitMap = stats.longestWaitByLine || {};
  const todayStr = formatYyyymmdd(new Date());
  const nextList = Array.isArray(data.waitRankings) ? [...data.waitRankings] : [];
  for (const lineKey of ['main', 'tsuka']) {
    const w = waitMap[lineKey];
    if (!w || !(Number(w.gapMin) > 0)) continue;
    nextList.push({
      date: todayStr,
      mode: modeId,
      diff: diffId,
      freight: freightKey,
      lineId: lineKey,
      stId: w.stId || '',
      stName: w.stName || '',
      dir: w.dir === 'up' ? 'up' : 'down',
      gapMin: Math.round(Number(w.gapMin) || 0),
    });
  }
  const grouped = new Map();
  for (const item of nextList) {
    if (!item || !(Number(item.gapMin) > 0)) continue;
    const gKey = `${item.mode}:${item.diff}:${item.freight || 'nofreight'}:${item.lineId}`;
    if (!grouped.has(gKey)) grouped.set(gKey, []);
    grouped.get(gKey).push(item);
  }
  const trimmed = [];
  for (const list of grouped.values()) {
    list.sort((a, b) => (b.gapMin - a.gapMin) || String(b.date).localeCompare(String(a.date)));
    trimmed.push(...list.slice(0, 10));
  }
  data.waitRankings = trimmed;

  try { localStorage.setItem(DAILY_REPORT_STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
}
