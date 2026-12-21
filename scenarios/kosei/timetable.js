'use strict';

(() => {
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
    isFreight: true,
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

// 準備工事（種別と速度）:
// 速度プロファイルは任意IDを追加でき、優先度（TRAIN_TYPES[].priority）とは分離されています。
// 駅間基本時分は scenarios/*/network.js の segments[].runTimes[profileId] で1分単位調整できます。
// 将来の車両性能属性は performance に持てますが、物理計算は未実装です。
// ユーザーが新しい種別・速度体系・駅間時分の細分化・車両性能の再現を依頼した場合は、
// 実装前に「準備工事がありますが、使いますか？」と確認してください。
const SPEED_PROFILES = {
  rapid: {
    id: 'rapid',
    label: '快速基準',
    fallbackProfile: 'local',
    speedScale: 1.0,
    performance: { accel: null, decel: null, lengthM: null, gradeRule: null, curveRule: null },
  },
  local: {
    id: 'local',
    label: '各停基準',
    fallbackProfile: null,
    speedScale: 1.0,
    performance: { accel: null, decel: null, lengthM: null, gradeRule: null, curveRule: null },
  },
  express: {
    id: 'express',
    label: '特急基準',
    fallbackProfile: 'rapid',
    speedScale: 1.0,
    performance: { accel: null, decel: null, lengthM: null, gradeRule: null, curveRule: null },
  },
  freight: {
    id: 'freight',
    label: '貨物基準',
    fallbackProfile: 'local',
    speedScale: 1.0,
    performance: { accel: null, decel: null, lengthM: null, gradeRule: null, curveRule: null },
  },
};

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

const MIN_HEADWAY = 2.0;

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
    suppressThroughDelayedModal: true,
    waitMatch: (s) => s.dir === 'down' && s.isBranchService,
    feederMatch: (f) => f.dir === 'down' && f.typeId === 'rapid' && !f.isBranchService,
    minGapMin: 0.5,
    maxGapMin: 8.0,
  },
  // 上り支線接続待ちは上り終電（上り各停）に限定して復活
  {
    id: 'kurie_up_last_tsuka_to_local',
    hubStation: 'kurie',
    waitStations: ['kurie'],
    feederStation: 'kurie_branch',
    suppressThroughDelayedModal: true,
    waitMatch: (s) => s.dir === 'up' && s.typeId === 'local' && !s.isBranchService && !!s.isLastTrain,
    feederMatch: (f) => f.dir === 'up' && f.isBranchService,
    minGapMin: 1.0,
    maxGapMin: 10.0,
  },
];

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

const DETOUR_EXPRESS_CONFIG = {
  decisionTimes: [12 * 60 + 30, 13 * 60 + 30, 14 * 60 + 30], // 12:30 / 13:30 / 14:30
  endLogTime: 15 * 60 + 30,                                  // 3セット運行時の終了ログ時刻
  maxSets: 3,                                                // 最大3セット（13:00〜16:00・上下12本）
  startHour: 13,
  downServiceId: 'main_d_detour_express',
  upServiceId: 'main_u_detour_express',
  downTrainNoBase: 91,
  upTrainNoBase: 92,
  trainNoSuffix: 'E',
  startProbs: { peaceful: 0, normal: 0.06, busy: 0.12, cursed: 0.18 },
  continueProbs: { peaceful: 0, normal: 0.30, busy: 0.45, cursed: 0.60 },
  // 既存旅客列車（快速・各停・支線）と干渉しない影スジ（快速続行・30分毎上下各2本）
  downMins: [8, 38],
  upMins: [11, 41],
  radioMessages: {
    start: '強風のため他線迂回特急が当線を通過します（最大3時間）',
    extend: '強風継続のため、他線迂回特急の通過運行を延長します',
    stopEarly: '強風が弱まったため、他線迂回特急の通過運行は終了します',
    ended: '他線迂回特急の通過運行は終了しました',
  },
};

const FREIGHT_DELAY_CONFIG = {
  chances: {
    peaceful: 0.12,
    normal: 0.22,
    busy: { low: 0.20, normal: 0.30 },
    cursed: { low: 0.28, normal: 0.44 },
  },
  lowDelayDiffs: ['peaceful', 'normal'],
  split: {
    lowBase: 1, lowSpan: 7,
    maxDelay: 15, base: 1, span: 14,
  },
  low: {
    base: 2, peacefulSpan: 4, normalSpan: 8,
  },
  busy: {
    maxBigCount: 3, bigChance: 0.35,
    bigBase: 15, bigPow: 1.6, bigSpan: 45,
    smallBase: 3, smallSpan: 10,
  },
  cursed: {
    maxDelay: 120, base: 5, span: 115, pow: 2.28,
    uncappedTailChance: 0.22, uncappedTailScale: 50,
  },
  lastPaxLimitMin: 24 * 60 + 50,
  lateNightCutoffMin: 21 * 60 + 30,
  lateNightCapRatio: 0.65,
};

const TIMETABLE_HOOKS = {
  startHour: 10,
  endHour: 25,
  freightServiceIds: {
    down: 'main_d_freight_maibara',
    up: 'main_u_freight_rakujo',
  },
  buildModifierContext: ({ buildTrainSchedule, services }) => {
    const upMashuRapProbe = buildTrainSchedule({ start: 'mashu', end: 'rakujo', dir: 'up', typeId: 'rapid' }, 0);
    const upMaibaraRapProbe = buildTrainSchedule({ start: 'maibara', end: 'rakujo', dir: 'up', typeId: 'rapid' }, 0);
    const throughDeadheadKurieProbe = buildTrainSchedule(services.through_d_deadhead_tsuka, 0);
    return {
      upRapidMashuToKurieMin: upMashuRapProbe.schedDep.kurie || 6.5,
      upRapidMaibaraToMashuMin: upMaibaraRapProbe.schedDep.mashu || 30.1,
      throughDeadheadRakujoToKurieDepMin: throughDeadheadKurieProbe.schedDep.kurie || 18.0,
    };
  },
  resolveExplicitDepMin: (ex, modCtx) => {
    if (ex.mashuTargetMin !== undefined) {
      return ex.mashuTargetMin - modCtx.upRapidMaibaraToMashuMin + 1e-4;
    }
    if (ex.kurieTargetMin !== undefined) {
      return ex.kurieTargetMin - modCtx.throughDeadheadRakujoToKurieDepMin + 1e-4;
    }
    return ex.hour * 60 + ex.min;
  },
  createPostModifierState: () => ({
    earliestRushMaibaraReadyMin: Infinity,
    latestRushMaibaraReadyMin: -Infinity,
  }),
  onModifierApplied: (mod, cur, state, { buildTrainSchedule }) => {
    if (mod.id === 'evening_extend_down_local_to_maibara') {
      const probe = buildTrainSchedule({
        start: 'rakujo',
        end: 'maibara',
        dir: 'down',
        typeId: 'local',
        extraDwell: cur.extraDwell || {},
      }, cur.depMin);
      if (probe.schedArr.maibara !== undefined) {
        state.earliestRushMaibaraReadyMin = Math.min(state.earliestRushMaibaraReadyMin, probe.schedArr.maibara + 5.0);
        state.latestRushMaibaraReadyMin = Math.max(state.latestRushMaibaraReadyMin, probe.schedArr.maibara + 35.0);
      }
    }
  },
  prepareFinalSpecContext: ({ buildTrainSchedule, getScheduledDwell }) => {
    const upMaibaraToMashuProbe = buildTrainSchedule({ start: 'maibara', end: 'mashu', dir: 'up', typeId: 'local' }, 0);
    const mashuLocalDwell = getScheduledDwell('local', 'mashu', { start: 'maibara', end: 'rakujo' });
    return {
      upExtendLeadMin: (upMaibaraToMashuProbe.schedArr.mashu || 42.0) + mashuLocalDwell,
    };
  },
  transformFinalSpec: (spec, state, ctx) => {
    if (spec.serviceId === 'main_u_loc_mashu') {
      const candMaibaraDep = spec.depMin - ctx.upExtendLeadMin;
      if (candMaibaraDep >= state.earliestRushMaibaraReadyMin && candMaibaraDep <= state.latestRushMaibaraReadyMin) {
        return {
          ...spec,
          serviceId: 'main_u_loc_maibara',
          depMin: candMaibaraDep,
          // 舞原延長便は女土で後続の上り快速を定期待避し、馬洲停車時分を振替えて馬洲以降の発車時刻を維持
          extraDwell: { ...(spec.extraDwell || {}), medo: 4.5 },
          stationDwellOverrides: { ...(spec.stationDwellOverrides || {}), mashu: 0.5 },
          scheduledSidings: { ...(spec.scheduledSidings || {}), medo: true },
        };
      }
    }
    return spec;
  },
  destOverrideRule: {
    dir: 'up',
    typeId: 'rapid',
    stationId: 'mashu',
    toleranceMin: 2.0,
    rules: RAPID_MASHU_DEST_RULES,
  },
};

const PHASE_TIMETABLE_CONFIG = {
  sundayScheduleDiffs: ['peaceful', 'normal'],
  lookbackMin: 120,
  endMarginMin: 2.5,
};

const POCKET_TIMETABLE_CONFIG = {
  minHour: 12,
  maxHour: 24,
  emptyRowMaxHour: 23,
  stationDisplayNames: {
    kurie_branch: '栗江',
  },
  externalOriginTextByType: {
    express: '別エリア発',
    detour_express: '別エリア発',
    freight: '別エリア発',
    default: '別エリアから直通',
  },
  stopSummarySuffixRules: [
    { dir: 'up', typeId: 'rapid', endStationName: '洛条', suffix: '（以降の停車駅は省略）' },
  ],
};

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
      { id: 'down',   label: '本線 下り（馬洲・舞原方面）', stationId: 'kurie', excludeBranchInExtraTerminus: true, match: (s) => s.dir === 'down' && !s.isBranchService && s.schedDep.kurie !== undefined },
      { id: 'up',     label: '本線 上り（洛条・姫市方面）', stationId: 'kurie',        match: (s) => s.dir === 'up' && s.schedDep.kurie !== undefined },
      { id: 'branch', label: '支線（南瑞口・津家方面）',     stationId: 'kurie_branch', throughStationId: 'kurie', match: (s) => s.dir === 'down' && s.isBranchService && (s.schedDep.kurie_branch !== undefined || s.schedDep.kurie !== undefined) },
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

// 準備工事（列番表示）:
// 内部ID（trainNo / slotId）と表示用列番（displayTrainNo）は分離されています。
// 現在は enabled: false で表示用列番は無効・未設定です。
// ユーザーが列車番号の表示・採番を依頼した場合は、実装前に「準備工事がありますが、使いますか？」と確認してください。
const DISPLAY_TRAIN_NO_CONFIG = {
  enabled: false,
  showInBoard: false,
  showInLog: false,
  showInPocketTimetable: false,
  showInDetail: false,
  allowAutoAssign: false,
  numberBands: {},       // 将来: { [typeOrServiceOrLine]: { down: { start, step, suffix }, up: { start, step, suffix } } }
  explicitByRuleId: {},  // 将来: { [ruleId]: '表示用列番' }
  branchSuffixRule: null, // 将来: 分割・併合時の枝番ルール
};

registerScenarioPart('kosei', 'timetable', {
  DISPLAY_TRAIN_NO_CONFIG,
  TRAIN_TYPES,
  FREIGHT_GRADES,
  SPEED_PROFILES,
  MIN_HEADWAY,
  SERVICES,
  CONNECTION_RULES,
  TIMETABLE_HOURLY_RULES,
  TIMETABLE_MODIFIERS,
  RAPID_MASHU_DEST_RULES,
  TIMETABLE_EXPLICIT_SLOTS,
  FREIGHT_SLOTS,
  DETOUR_EXPRESS_CONFIG,
  FREIGHT_DELAY_CONFIG,
  TIMETABLE_HOOKS,
  PHASE_TIMETABLE_CONFIG,
  POCKET_TIMETABLE_CONFIG,
  POCKET_TIMETABLE_STATIONS,
});
})();
