'use strict';

const _SC_META = (typeof ACTIVE_SCENARIO !== 'undefined' && ACTIVE_SCENARIO && ACTIVE_SCENARIO.meta) || {};
const _SC_STORAGE_KEYS = _SC_META.storageKeys || {};
const APP_VERSION = 'Ver.1.33';
const THEME_STORAGE_KEY = _SC_STORAGE_KEYS.theme || 'theme_v1';
const BGM_VOLUME_STORAGE_KEY = _SC_STORAGE_KEYS.bgmVolume || 'bgm_vol_v1';
const AUDIO_SETTINGS_STORAGE_KEY = _SC_STORAGE_KEYS.audio || 'audio_v1';
const FREIGHT_ENABLED_STORAGE_KEY = _SC_STORAGE_KEYS.freight || 'freight_v1';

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

const _SC_TIMETABLE = (ACTIVE_SCENARIO && ACTIVE_SCENARIO.timetable) || {};
const _SC_EVENTS = (ACTIVE_SCENARIO && ACTIVE_SCENARIO.events) || {};
const _SC_TEXTS = (ACTIVE_SCENARIO && ACTIVE_SCENARIO.texts) || {};
const _SC_ASSETS = (ACTIVE_SCENARIO && ACTIVE_SCENARIO.assets) || {};

const TRAIN_TYPES = _SC_TIMETABLE.TRAIN_TYPES;
const FREIGHT_GRADES = _SC_TIMETABLE.FREIGHT_GRADES;
const SPEED_PROFILES = (_SC_TIMETABLE.SPEED_PROFILES && typeof _SC_TIMETABLE.SPEED_PROFILES === 'object')
  ? _SC_TIMETABLE.SPEED_PROFILES
  : {};
const DISPLAY_TRAIN_NO_CONFIG = (_SC_TIMETABLE.DISPLAY_TRAIN_NO_CONFIG && typeof _SC_TIMETABLE.DISPLAY_TRAIN_NO_CONFIG === 'object')
  ? _SC_TIMETABLE.DISPLAY_TRAIN_NO_CONFIG
  : { enabled: false };
const SERVICES = _SC_TIMETABLE.SERVICES;
const MIN_HEADWAY = _SC_TIMETABLE.MIN_HEADWAY;
const CONNECTION_RULES = _SC_TIMETABLE.CONNECTION_RULES;
const TIMETABLE_HOURLY_RULES = _SC_TIMETABLE.TIMETABLE_HOURLY_RULES;
const TIMETABLE_MODIFIERS = _SC_TIMETABLE.TIMETABLE_MODIFIERS;
const RAPID_MASHU_DEST_RULES = _SC_TIMETABLE.RAPID_MASHU_DEST_RULES;
const TIMETABLE_EXPLICIT_SLOTS = _SC_TIMETABLE.TIMETABLE_EXPLICIT_SLOTS;
const FREIGHT_SLOTS = _SC_TIMETABLE.FREIGHT_SLOTS;
const DETOUR_EXPRESS_CONFIG = _SC_TIMETABLE.DETOUR_EXPRESS_CONFIG;
const FREIGHT_DELAY_CONFIG = _SC_TIMETABLE.FREIGHT_DELAY_CONFIG || null;
const TIMETABLE_HOOKS = _SC_TIMETABLE.TIMETABLE_HOOKS || {};
const PHASE_TIMETABLE_CONFIG = _SC_TIMETABLE.PHASE_TIMETABLE_CONFIG || {};
const POCKET_TIMETABLE_CONFIG = _SC_TIMETABLE.POCKET_TIMETABLE_CONFIG || {};
const POCKET_TIMETABLE_STATIONS = _SC_TIMETABLE.POCKET_TIMETABLE_STATIONS;

const DIFFICULTIES = _SC_EVENTS.DIFFICULTIES;
const GAME_MODES = _SC_EVENTS.GAME_MODES;
const TIME_BANDS = _SC_EVENTS.TIME_BANDS;
const PHASES = _SC_EVENTS.PHASES;
const CONTINUOUS_PHASE = _SC_EVENTS.CONTINUOUS_PHASE;
const TIMED_PHASE_LOGS = _SC_EVENTS.TIMED_PHASE_LOGS;
const DISRUPTION_GROUPS = _SC_EVENTS.DISRUPTION_GROUPS;
const ACCIDENT_EVENTS = _SC_EVENTS.ACCIDENT_EVENTS;
const SKY_WINDOW_SCENES = _SC_EVENTS.SKY_WINDOW_SCENES;
const SHIFT_ROSTER = Array.isArray(_SC_EVENTS.SHIFT_ROSTER) ? _SC_EVENTS.SHIFT_ROSTER : [];
const CAMPAIGN_POLICY = _SC_EVENTS.CAMPAIGN_POLICY || null;
const CALENDAR_POLICY = (_SC_EVENTS.CALENDAR_POLICY && typeof _SC_EVENTS.CALENDAR_POLICY === 'object')
  ? _SC_EVENTS.CALENDAR_POLICY
  : { enabled: false, defaultStartWeekday: null, defaultDayKind: 'normal', serviceDayBoundaryClockMin: 180, shiftDaySwitchClockMin: 720, weekdays: [], weekdayToDayKind: {}, specialDayOverrides: {} };
const EVENT_REGISTRY_META = _SC_EVENTS.EVENT_REGISTRY_META || null;
const DECISION_POLICIES = (_SC_EVENTS.DECISION_POLICIES && typeof _SC_EVENTS.DECISION_POLICIES === 'object')
  ? _SC_EVENTS.DECISION_POLICIES
  : {};
const DEMAND_PROFILE = (_SC_EVENTS.DEMAND_PROFILE && typeof _SC_EVENTS.DEMAND_PROFILE === 'object')
  ? _SC_EVENTS.DEMAND_PROFILE
  : { enabled: false };
const EXTERNAL_BOUNDARIES = Array.isArray(_SC_META.externalBoundaries) ? _SC_META.externalBoundaries : [];
const EXTERNAL_PLACE_NAMES = Array.isArray(_SC_META.externalPlaceNames) ? _SC_META.externalPlaceNames : [];
const STORAGE_SCHEMA_VERSIONS = (_SC_META.storageSchemaVersions && typeof _SC_META.storageSchemaVersions === 'object')
  ? _SC_META.storageSchemaVersions
  : {};
const END_CONDITION_POLICY = (_SC_META.endConditionPolicy && typeof _SC_META.endConditionPolicy === 'object')
  ? _SC_META.endConditionPolicy
  : null;

// 追加準備工事（編成と分割併合の入口）:
// 関連機能を依頼された場合は、実装前に「追加準備工事がありますが、使いますか？」と確認すること。
// 現行では無効（consistId / formation は null で通常運用）。
const CONSIST_SCHEMA = Object.freeze({
  enabled: false,
  fields: Object.freeze(['consistId', 'cars', 'carClass', 'orientation', 'unitIds', 'parentSlotIds', 'childSlotIds', 'splitGroupId', 'mergeGroupId']),
});
const CONSIST_OPERATION_HOOKS = {
  enabled: false,
  onSplit: null,
  onMerge: null,
  onAssignFromPool: null,
  onOvernightStable: null,
};

function createConsistLinkMeta(source = null) {
  if (!source || typeof source !== 'object') return null;
  if (!source.consistId && !source.formation) return null;
  return {
    consistId: source.consistId || null,
    formation: source.formation ? { ...source.formation } : null,
  };
}

// 追加準備工事（外部との境界）:
// 盤面外境界・他路線非待機列車・盤面外地名の参照入口。現行の外部流入・接続待ち挙動は不変。
function getExternalBoundary(stId, dir = null) {
  if (!stId) return null;
  return EXTERNAL_BOUNDARIES.find(b =>
    b && b.stationId === stId && (!dir || !Array.isArray(b.dirs) || b.dirs.includes(dir))
  ) || null;
}

function getExternalPlaceNames() {
  return EXTERNAL_PLACE_NAMES.slice();
}

function isExternalDestinationName(name) {
  return typeof name === 'string' && name.length > 0 && EXTERNAL_PLACE_NAMES.includes(name);
}

// 追加準備工事（事象と判断の追加口）:
// シナリオ側から事象定義・判断方針を追加登録する入口。既存確率・安全ガードは不変。
function getDecisionPolicyMeta(kind) {
  if (!kind || !Object.prototype.hasOwnProperty.call(DECISION_POLICIES, kind)) return null;
  return DECISION_POLICIES[kind];
}

function registerScenarioEvent(eventDef) {
  if (!eventDef || !eventDef.id || !Array.isArray(ACCIDENT_EVENTS)) return false;
  if (ACCIDENT_EVENTS_BY_ID[eventDef.id]) return false;
  ACCIDENT_EVENTS.push(eventDef);
  ACCIDENT_EVENTS_BY_ID[eventDef.id] = eventDef;
  const sys = EVENT_SYSTEMS.find(s => Array.isArray(s.categories) && s.categories.includes(eventDef.category));
  if (sys) EVENT_ID_TO_SYSTEM_ID[eventDef.id] = sys.id;
  if (typeof NETWORK !== 'undefined' && NETWORK && typeof NETWORK.clearEventCaches === 'function') {
    NETWORK.clearEventCaches();
  }
  return true;
}

function toFiniteNumberOrNull(v) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function registerScenarioDecisionPolicy(kind, spec) {
  if (!kind || !spec || typeof spec !== 'object') return false;
  DECISION_POLICIES[kind] = { ...spec };
  return true;
}

// 追加準備工事（需要の持ち方）:
// DEMAND_PROFILE.enabled === false の間は常に neutral (1.0) を返し、現行混雑・不満度計算を変えない。
function getDemandMultiplier(ctx = {}) {
  if (!DEMAND_PROFILE || !DEMAND_PROFILE.enabled) return 1.0;
  let mult = 1.0;
  if (ctx.stationId && DEMAND_PROFILE.byStation && DEMAND_PROFILE.byStation[ctx.stationId] !== undefined) {
    const v = toFiniteNumberOrNull(DEMAND_PROFILE.byStation[ctx.stationId]);
    if (v !== null) mult *= v;
  }
  if (ctx.bandKey && DEMAND_PROFILE.byTimeBand && DEMAND_PROFILE.byTimeBand[ctx.bandKey] !== undefined) {
    const v = toFiniteNumberOrNull(DEMAND_PROFILE.byTimeBand[ctx.bandKey]);
    if (v !== null) mult *= v;
  }
  if (ctx.dayKind && DEMAND_PROFILE.byDayKind && DEMAND_PROFILE.byDayKind[ctx.dayKind] !== undefined) {
    const v = toFiniteNumberOrNull(DEMAND_PROFILE.byDayKind[ctx.dayKind]);
    if (v !== null) mult *= v;
  }
  if (ctx.connectionKind && DEMAND_PROFILE.connectionWeights && DEMAND_PROFILE.connectionWeights[ctx.connectionKind] !== undefined) {
    const v = toFiniteNumberOrNull(DEMAND_PROFILE.connectionWeights[ctx.connectionKind]);
    if (v !== null) mult *= v;
  }
  return mult;
}

function getFreightDemandConfig(stId = null) {
  const fd = (DEMAND_PROFILE && DEMAND_PROFILE.freightDemand) || null;
  if (!fd || !fd.enabled) return { enabled: false, hub: null, priorityScale: 1.0, maintenanceImpact: 1.0 };
  const pScale = toFiniteNumberOrNull(fd.priorityScale);
  const mImpact = toFiniteNumberOrNull(fd.maintenanceImpact);
  return {
    enabled: true,
    hub: (stId && fd.hubs && fd.hubs[stId]) ? fd.hubs[stId] : null,
    priorityScale: pScale !== null ? pScale : 1.0,
    maintenanceImpact: mImpact !== null ? mImpact : 1.0,
  };
}

// 追加準備工事（ゲーム終了判定）:
// シナリオ定義の終了条件を評価する入口。現行は「最終フェーズ終了時刻到達＋貨物以外完了」。
const DEFAULT_END_CONDITION_POLICY = Object.freeze({
  mode: 'after_end_and_trains_clear',
  reasonCode: 'passenger_last_completed',
  trainScope: Object.freeze({
    passenger: true,
    freight: false,
    deadhead: true,
    detour: true,
    external: true,
  }),
});

function getEndConditionPolicy() {
  const raw = END_CONDITION_POLICY || {};
  const scope = (raw.trainScope && typeof raw.trainScope === 'object')
    ? { ...DEFAULT_END_CONDITION_POLICY.trainScope, ...raw.trainScope }
    : { ...DEFAULT_END_CONDITION_POLICY.trainScope };
  return {
    mode: typeof raw.mode === 'string' ? raw.mode : DEFAULT_END_CONDITION_POLICY.mode,
    reasonCode: typeof raw.reasonCode === 'string' ? raw.reasonCode : DEFAULT_END_CONDITION_POLICY.reasonCode,
    trainScope: scope,
    multiDay: (raw.multiDay && typeof raw.multiDay === 'object') ? { ...raw.multiDay } : null,
  };
}

function isTrainInEndScope(tOrTpl, policy = null) {
  if (!tOrTpl) return false;
  const pol = policy || getEndConditionPolicy();
  const scope = pol.trainScope || DEFAULT_END_CONDITION_POLICY.trainScope;
  const tid = tOrTpl.typeId || tOrTpl.type || 'local';
  const tt = typeof getTrainType === 'function' ? getTrainType(tid) : null;
  if (tid === 'freight' || (tt && tt.isFreight)) return !!scope.freight;
  if (tid === 'detour_express' || tOrTpl.isDetourExpress) return scope.detour !== false;
  if (tid === 'deadhead') return scope.deadhead !== false;
  if (tOrTpl.isExternalOrigin && scope.external === false) return false;
  return scope.passenger !== false;
}

function evaluateGameEndCondition(phase, runState) {
  if (!phase || !runState) return { shouldEnd: false, reason: null };
  if (!phase.isFinalPhase) {
    return runState.simMin >= phase.endMin
      ? { shouldEnd: true, reason: 'phase_end' }
      : { shouldEnd: false, reason: null };
  }
  const pol = getEndConditionPolicy();
  if (runState.simMin < phase.endMin) {
    return { shouldEnd: false, reason: null };
  }
  if (pol.mode === 'time_only') {
    return { shouldEnd: true, reason: pol.reasonCode || 'time_reached' };
  }
  const inScope = (item) => pol.mode === 'all_trains_clear' ? true : isTrainInEndScope(item, pol);
  const hasActive = (runState.trains || []).some(t => !t.finished && inScope(t));
  if (hasActive) return { shouldEnd: false, reason: null };
  const hasDelayed = (runState.delayedEntries || []).some(e => e.tpl && inScope(e.tpl));
  if (hasDelayed) return { shouldEnd: false, reason: null };
  const hasPendingDep = Array.isArray(runState.pendingDepartures) && runState.pendingDepartures.some(w => w.tpl && inScope(w.tpl));
  if (hasPendingDep) return { shouldEnd: false, reason: null };
  const trig = runState.timetableTriggerList || [];
  for (let i = runState.timetableCursor || 0; i < trig.length; i++) {
    const slot = trig[i].tpl;
    if (inScope(slot) && !runState.spawnedKeys.has(slot.slotId)) {
      return { shouldEnd: false, reason: null };
    }
  }
  return { shouldEnd: true, reason: pol.reasonCode || 'passenger_last_completed' };
}

// 追加準備工事（保存データの版管理）:
// 旧データに schemaVersion が無い場合も版1として安全に読み、移行必須にしない。
function getStorageSchemaVersion(kind) {
  const v = STORAGE_SCHEMA_VERSIONS && STORAGE_SCHEMA_VERSIONS[kind];
  const n = Math.floor(Number(v));
  return (Number.isFinite(n) && n >= 1) ? n : 1;
}

function parseVersionedStoragePayload(rawValue, fallback = null) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { version: 1, data: fallback, isLegacy: true };
  }
  try {
    const parsed = typeof rawValue === 'string' ? JSON.parse(rawValue) : rawValue;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const sv = toFiniteNumberOrNull(parsed.schemaVersion);
      if (sv !== null) {
        return { version: Math.max(1, Math.floor(sv)), data: parsed, isLegacy: false };
      }
    }
    return { version: 1, data: parsed, isLegacy: true };
  } catch (e) {
    return { version: 1, data: fallback, isLegacy: true };
  }
}

const DECISION_PORTRAITS = _SC_ASSETS.DECISION_PORTRAITS;
const CHARACTER_PROFILE = _SC_ASSETS.CHARACTER_PROFILE || null;
const DISPATCHERS = (_SC_ASSETS.DISPATCHERS && typeof _SC_ASSETS.DISPATCHERS === 'object')
  ? _SC_ASSETS.DISPATCHERS
  : null;
const DEFAULT_DISPATCHER_ID = typeof _SC_ASSETS.DEFAULT_DISPATCHER_ID === 'string'
  ? _SC_ASSETS.DEFAULT_DISPATCHER_ID
  : '';

const DEFAULT_DISPATCHER_POLICY = Object.freeze({
  autoDecision: Object.freeze({
    turnbackMinDelay: 12,
    pairConnMaxFeederDelay: 8,
    headwayMaxHoldMin: 6,
    passing: 'execute',
    reroute: 'execute',
    sectionOp: 'execute',
    freightReleaseMode: 'execute',
    freightReleaseTrain: 'execute',
    extraStop: Object.freeze({
      minGap: 35,
      minCrowd: 45,
      minDelay: 8,
    }),
  }),
  decisionThresholds: Object.freeze({
    pairConnModalMinDelay: 4.5,
    autoConnMaxWaitMin: 8.0,
  }),
});

function getDefaultDispatcherId() {
  if (DISPATCHERS) {
    if (DEFAULT_DISPATCHER_ID && Object.prototype.hasOwnProperty.call(DISPATCHERS, DEFAULT_DISPATCHER_ID)) {
      return DEFAULT_DISPATCHER_ID;
    }
    const keys = Object.keys(DISPATCHERS);
    if (keys.length > 0) return keys[0];
  }
  return 'default';
}

function getDispatcherConfig(dispatcherId = null) {
  if (DISPATCHERS) {
    if (typeof dispatcherId === 'string' && Object.prototype.hasOwnProperty.call(DISPATCHERS, dispatcherId)) {
      return DISPATCHERS[dispatcherId];
    }
    const defId = getDefaultDispatcherId();
    if (Object.prototype.hasOwnProperty.call(DISPATCHERS, defId)) {
      return DISPATCHERS[defId];
    }
  }
  const prof = CHARACTER_PROFILE || {};
  return {
    id: getDefaultDispatcherId(),
    name: prof.name || '指令',
    shortName: prof.portraitAlt || prof.name || '指令',
    role: prof.role || '指令',
    portraitSrc: prof.portraitSrc || '',
    portraitAlt: prof.portraitAlt || prof.name || '指令',
    description: prof.description || '',
    tendencySummary: '',
    portraits: DECISION_PORTRAITS || null,
    policy: DEFAULT_DISPATCHER_POLICY,
    texts: {},
  };
}

function getActiveDispatcher(runState = null) {
  const src = runState || (typeof game !== 'undefined' ? game : null);
  const id = (src && typeof src.dispatcherId === 'string') ? src.dispatcherId : null;
  return getDispatcherConfig(id);
}

function getDispatcherPolicy(dispatcherIdOrRunState = null) {
  let disp = null;
  if (typeof dispatcherIdOrRunState === 'string') {
    disp = getDispatcherConfig(dispatcherIdOrRunState);
  } else if (dispatcherIdOrRunState && typeof dispatcherIdOrRunState === 'object') {
    disp = getActiveDispatcher(dispatcherIdOrRunState);
  } else {
    disp = getActiveDispatcher(null);
  }
  const rawPol = (disp && disp.policy && typeof disp.policy === 'object') ? disp.policy : {};
  const rawAuto = (rawPol.autoDecision && typeof rawPol.autoDecision === 'object') ? rawPol.autoDecision : {};
  const rawExtra = (rawAuto.extraStop && typeof rawAuto.extraStop === 'object') ? rawAuto.extraStop : {};
  const rawThresh = (rawPol.decisionThresholds && typeof rawPol.decisionThresholds === 'object') ? rawPol.decisionThresholds : {};
  const defAuto = DEFAULT_DISPATCHER_POLICY.autoDecision;
  const defExtra = defAuto.extraStop;
  const defThresh = DEFAULT_DISPATCHER_POLICY.decisionThresholds;
  const numOr = (v, fb) => (typeof v === 'number' && Number.isFinite(v)) ? v : fb;
  return {
    autoDecision: {
      turnbackMinDelay: numOr(rawAuto.turnbackMinDelay, defAuto.turnbackMinDelay),
      pairConnMaxFeederDelay: numOr(rawAuto.pairConnMaxFeederDelay, defAuto.pairConnMaxFeederDelay),
      headwayMaxHoldMin: numOr(rawAuto.headwayMaxHoldMin, defAuto.headwayMaxHoldMin),
      passing: rawAuto.passing !== undefined ? rawAuto.passing : defAuto.passing,
      reroute: rawAuto.reroute !== undefined ? rawAuto.reroute : defAuto.reroute,
      sectionOp: rawAuto.sectionOp !== undefined ? rawAuto.sectionOp : defAuto.sectionOp,
      freightReleaseMode: rawAuto.freightReleaseMode !== undefined ? rawAuto.freightReleaseMode : defAuto.freightReleaseMode,
      freightReleaseTrain: rawAuto.freightReleaseTrain !== undefined ? rawAuto.freightReleaseTrain : defAuto.freightReleaseTrain,
      extraStop: {
        minGap: numOr(rawExtra.minGap, defExtra.minGap),
        minCrowd: numOr(rawExtra.minCrowd, defExtra.minCrowd),
        minDelay: numOr(rawExtra.minDelay, defExtra.minDelay),
      },
    },
    decisionThresholds: {
      pairConnModalMinDelay: numOr(rawThresh.pairConnModalMinDelay, defThresh.pairConnModalMinDelay),
      autoConnMaxWaitMin: numOr(rawThresh.autoConnMaxWaitMin, defThresh.autoConnMaxWaitMin),
    },
  };
}

function getConnModalThresholdMin(runState = null) {
  return getDispatcherPolicy(runState).decisionThresholds.pairConnModalMinDelay;
}

function getAutoConnMaxWaitMin(runState = null) {
  return getDispatcherPolicy(runState).decisionThresholds.autoConnMaxWaitMin;
}

function getDispatcherText(key, fallback = '', dispatcherId = null) {
  const disp = dispatcherId ? getDispatcherConfig(dispatcherId) : getActiveDispatcher();
  const texts = disp && disp.texts;
  if (texts && typeof texts[key] === 'string' && texts[key].length > 0) {
    return texts[key];
  }
  return fallback;
}

function getShiftClockAndElapsed(absMin, shiftStartMin = null) {
  const tw = _SC_META.timeWindow || {};
  const defaultStart = tw.dayStartMin !== undefined ? tw.dayStartMin : 12 * 60;
  const start = (typeof shiftStartMin === 'number' && Number.isFinite(shiftStartMin))
    ? shiftStartMin
    : ((typeof game !== 'undefined' && game && typeof game.shiftStartMin === 'number') ? game.shiftStartMin : defaultStart);
  const absNum = toFiniteNumberOrNull(absMin);
  const val = absNum !== null ? absNum : start;
  const dayOffset = Math.floor(val / 1440);
  const clockMin = ((val % 1440) + 1440) % 1440;
  const elapsedMin = val - start;
  return { absMin: val, clockMin, elapsedMin, dayOffset };
}

function getDayStats(runState = null) {
  const src = runState || (typeof game !== 'undefined' ? game : null);
  return (src && src.stats) ? src.stats : null;
}

function getCampaignTotals(runState = null) {
  const src = runState || (typeof game !== 'undefined' ? game : null);
  if (!src) return null;
  const cs = src.campaignStats;
  if (!cs || !Array.isArray(cs.days) || cs.days.length === 0) {
    return src.stats || null;
  }
  if (cs.totals && typeof cs.totals === 'object') {
    return cs.totals;
  }
  return src.stats || null;
}

const MAX_NEW_TROPHIES_PER_RUN = _SC_TEXTS.MAX_NEW_TROPHIES_PER_RUN;
const TROPHY_CATEGORIES = _SC_TEXTS.TROPHY_CATEGORIES;
const TROPHIES = _SC_TEXTS.TROPHIES;
const PASSENGER_VOICE_CATALOG = _SC_TEXTS.PASSENGER_VOICE_CATALOG;


// 準備工事（種別と速度）:
// 種別と速度プロファイルはシナリオ定義から参照し、速度と優先度（priority）を分離します。
// ユーザーが新しい種別・速度体系・駅間時分の細分化・車両性能の再現を依頼した場合は、
// 実装前に「準備工事がありますが、使いますか？」と確認してください。
const DEFAULT_FALLBACK_TRAIN_TYPE = Object.freeze({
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
});

function getTrainType(typeId) {
  if (typeId && TRAIN_TYPES && Object.prototype.hasOwnProperty.call(TRAIN_TYPES, typeId)) {
    return TRAIN_TYPES[typeId];
  }
  if (TRAIN_TYPES) {
    if (Object.prototype.hasOwnProperty.call(TRAIN_TYPES, 'local')) return TRAIN_TYPES.local;
    const keys = Object.keys(TRAIN_TYPES);
    if (keys.length > 0) return TRAIN_TYPES[keys[0]];
  }
  return DEFAULT_FALLBACK_TRAIN_TYPE;
}

function getSpeedProfile(profileId) {
  if (!profileId || !SPEED_PROFILES || !Object.prototype.hasOwnProperty.call(SPEED_PROFILES, profileId)) {
    return null;
  }
  return SPEED_PROFILES[profileId];
}

function registerTrainType(typeDef) {
  if (!typeDef || typeof typeDef !== 'object' || !typeDef.id || !TRAIN_TYPES) return false;
  if (Object.prototype.hasOwnProperty.call(TRAIN_TYPES, typeDef.id)) return false;
  TRAIN_TYPES[typeDef.id] = { ...DEFAULT_FALLBACK_TRAIN_TYPE, ...typeDef };
  return true;
}

function unregisterTrainType(typeId) {
  if (!typeId || !TRAIN_TYPES || !Object.prototype.hasOwnProperty.call(TRAIN_TYPES, typeId)) return false;
  delete TRAIN_TYPES[typeId];
  return true;
}

function registerSpeedProfile(profileDef) {
  if (!profileDef || typeof profileDef !== 'object' || !profileDef.id || !SPEED_PROFILES) return false;
  if (Object.prototype.hasOwnProperty.call(SPEED_PROFILES, profileDef.id)) return false;
  SPEED_PROFILES[profileDef.id] = { ...profileDef };
  return true;
}

function unregisterSpeedProfile(profileId) {
  if (!profileId || !SPEED_PROFILES || !Object.prototype.hasOwnProperty.call(SPEED_PROFILES, profileId)) return false;
  delete SPEED_PROFILES[profileId];
  return true;
}

function getTrainSubGrade(typeId, gradeId) {
  if (!gradeId) return null;
  const tt = getTrainType(typeId);
  if (tt && tt.subGrades && Object.prototype.hasOwnProperty.call(tt.subGrades, gradeId)) {
    return tt.subGrades[gradeId];
  }
  if ((tt && tt.isFreight) || typeId === 'freight') {
    if (FREIGHT_GRADES && Object.prototype.hasOwnProperty.call(FREIGHT_GRADES, gradeId)) {
      return FREIGHT_GRADES[gradeId];
    }
  }
  return null;
}

function getTrainPriority(tplOrTrain) {
  if (!tplOrTrain) return 10;
  if (typeof tplOrTrain.priority === 'number') return tplOrTrain.priority;
  const typeId = tplOrTrain.typeId || tplOrTrain.type || 'local';
  const g = tplOrTrain.subGrade || tplOrTrain.freightGrade;
  const sub = getTrainSubGrade(typeId, g);
  if (sub && typeof sub.priority === 'number') return sub.priority;
  return getTrainType(typeId).priority || 10;
}

/**
 * 車両運用プール（折返し充当）の互換グループIDを返す
 * 津家支線内（K）と本線直通（T）は同一の支線対応車両群（branch_local）として運用する
 */
function getFleetGroup(tplOrTrain) {
  if (!tplOrTrain) return 'local';
  if (tplOrTrain.fleetGroup) return tplOrTrain.fleetGroup;
  const line = (tplOrTrain.lineId && LINES && LINES[tplOrTrain.lineId]) ? LINES[tplOrTrain.lineId] : null;
  if (line && line.defaultFleetGroup) return line.defaultFleetGroup;
  if (tplOrTrain.isBranchService) {
    const branchLine = LINES ? Object.values(LINES).find(l => l.isBranchLine && l.defaultFleetGroup) : null;
    if (branchLine) return branchLine.defaultFleetGroup;
  }
  return tplOrTrain.typeId || tplOrTrain.type || 'local';
}

/**
 * 始発スジが管轄外エリアからの直通進入（外部供給）かどうかを返す
 */
function isExternalOriginSlot(tpl) {
  if (!tpl) return false;
  if (tpl.isExternalOrigin) return true;
  const st = typeof getStation === 'function' ? getStation(tpl.start) : null;
  const rules = Array.isArray(_SC_META.externalOriginRules) ? _SC_META.externalOriginRules : [];
  if (rules.length > 0) {
    return rules.some(r => {
      if (r.stationId && r.stationId !== tpl.start) return false;
      if (r.requireExternalConn && !(st && st.externalConn)) return false;
      if (r.dir && r.dir !== tpl.dir) return false;
      if (Array.isArray(r.typeIds) && !r.typeIds.includes(tpl.typeId)) return false;
      return true;
    });
  }
  return !!(st && st.externalConn && tpl.isExternalOrigin);
}

function getSegmentBaseRunTime(segOrKey, profileId) {
  const seg = (typeof segOrKey === 'string' && typeof NETWORK !== 'undefined' && NETWORK && NETWORK.segmentsByKey)
    ? NETWORK.segmentsByKey[segOrKey]
    : segOrKey;
  if (!seg || !seg.runTimes || !profileId) return null;
  return seg.runTimes[profileId] !== undefined ? seg.runTimes[profileId] : null;
}

function getSegmentRunTime(seg, typeId, serviceOrTpl = null) {
  const tt = getTrainType(typeId);
  const subGradeId = serviceOrTpl ? (serviceOrTpl.subGrade || serviceOrTpl.freightGrade) : null;
  const fGrade = subGradeId ? getTrainSubGrade(typeId, subGradeId) : null;
  const profile = (serviceOrTpl && serviceOrTpl.speedProfile) || (fGrade && fGrade.speedProfile) || tt.speedProfile;
  const profileCfg = getSpeedProfile(profile);
  let base = null;
  if (serviceOrTpl && serviceOrTpl.segmentRunTimes && serviceOrTpl.segmentRunTimes[seg.key] !== undefined) {
    base = serviceOrTpl.segmentRunTimes[seg.key];
  } else if (seg.runTimes && seg.runTimes[profile] !== undefined) {
    base = seg.runTimes[profile];
  } else if (seg.runTimes) {
    const profileFb = profileCfg && profileCfg.fallbackProfile;
    let fb = null;
    if (profileFb && seg.runTimes[profileFb] !== undefined) {
      fb = seg.runTimes[profileFb];
    } else if (tt.fallbackProfile && seg.runTimes[tt.fallbackProfile] !== undefined) {
      fb = seg.runTimes[tt.fallbackProfile];
    } else if (seg.runTimes.local !== undefined) {
      fb = seg.runTimes.local;
    } else {
      fb = 3.0;
    }
    base = fb * (tt.speedFactor || 1.0);
  } else {
    base = 3.0;
  }
  const profileScale = (profileCfg && typeof profileCfg.speedScale === 'number') ? profileCfg.speedScale : 1.0;
  const gradeScale = (fGrade && typeof fGrade.speedScale === 'number') ? fGrade.speedScale : 1.0;
  const scale = ((serviceOrTpl && serviceOrTpl.speedScale) ? serviceOrTpl.speedScale : 1.0) * profileScale * gradeScale;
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
  let baseDwell = Number.isFinite(tt.dwellMin) ? tt.dwellMin : 0.5;
  if (st.defaultDwell && st.defaultDwell[typeId] !== undefined) {
    baseDwell = st.defaultDwell[typeId];
  }
  const extra = (tpl && tpl.extraDwell && tpl.extraDwell[stId]) ? tpl.extraDwell[stId] : 0;
  return baseDwell + extra;
}

// ---------------------------------------------------------------------------
// 2. SERVICE PATTERNS (運転系統マスター：増減便・他方面直通・種別変更に対応)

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

function getGameMode(modeId = 'split') {
  return GAME_MODES[modeId] || GAME_MODES.split;
}

/**
 * 時間帯バンド定義（時刻に応じた混雑率・ラッシュ・進行速度・HUD表示の単一情報源）
 * 「手軽に」「ガッツリ」両モードで共用する。
 */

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
  const tw = _SC_META.timeWindow || {};
  const dayStart = tw.dayStartMin !== undefined ? tw.dayStartMin : 12 * 60;
  const daySpan = tw.daySpanMin !== undefined ? tw.daySpanMin : 12.5 * 60;
  const band = getTimeBandAt(simMin);
  const dayProgress = Math.max(0, Math.min(1, (simMin - dayStart) / daySpan));
  let skyPhase = tw.defaultSkyPhase || 'noon';
  const skyPhases = Array.isArray(tw.skyPhases) ? tw.skyPhases : [];
  for (const sp of skyPhases) {
    if (simMin >= sp.minMin) {
      skyPhase = sp.phase;
      break;
    }
  }
  const sunNoon = tw.sunNoonMin !== undefined ? tw.sunNoonMin : dayStart;
  const sunHalf = tw.sunHalfSpanMin !== undefined ? tw.sunHalfSpanMin : 12 * 60;
  // 正午=1.0 -> 日没(18:00)=0.0 -> 深夜=-1.0 の太陽高度近似値
  const sunElevation = Math.max(-1, Math.min(1, Math.cos(((simMin - sunNoon) / sunHalf) * Math.PI)));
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

function pickDecisionPortraitCandidate(entry) {
  if (!entry) return null;
  if (Array.isArray(entry.candidates) && entry.candidates.length > 0) {
    const idx = Math.floor(Math.random() * entry.candidates.length);
    return entry.candidates[idx] || entry.candidates[0];
  }
  return entry.src ? entry : null;
}

function getDecisionPortraitSpec(portraitKey = 'light', dispatcherId = null) {
  const disp = dispatcherId ? getDispatcherConfig(dispatcherId) : getActiveDispatcher();
  const portraits = (disp && disp.portraits && typeof disp.portraits === 'object')
    ? disp.portraits
    : DECISION_PORTRAITS;
  if (!portraits) return { src: '', alt: (disp && disp.role) || '指令' };
  const entry = portraits[portraitKey] || portraits.light || portraits.default;
  return pickDecisionPortraitCandidate(entry) || { src: '', alt: (disp && disp.role) || '指令' };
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

// 準備工事（曜日とダイヤ日）:
// 勤務日（12:00〜翌12:00）とダイヤ日（終電〜始発の間で切替）を分離する共通ヘルパー。
// CALENDAR_POLICY.enabled === false の間は通常日扱いとなり、現行のダイヤ・需要・事象を変えない。
// ユーザーが平日・土休日ダイヤや曜日表示を依頼した場合は、実装前に「準備工事がありますが、使いますか？」と確認してください。
function getCalendarPolicy() {
  return CALENDAR_POLICY || { enabled: false, defaultStartWeekday: null, defaultDayKind: 'normal', serviceDayBoundaryClockMin: 180, shiftDaySwitchClockMin: 720, weekdays: [], weekdayToDayKind: {}, specialDayOverrides: {} };
}

function advanceWeekday(startWeekday, deltaDays = 0, policyOverride = null) {
  const pol = policyOverride || getCalendarPolicy();
  const list = Array.isArray(pol.weekdays) && pol.weekdays.length > 0
    ? pol.weekdays
    : [{ id: 'mon', label: '月' }, { id: 'tue', label: '火' }, { id: 'wed', label: '水' }, { id: 'thu', label: '木' }, { id: 'fri', label: '金' }, { id: 'sat', label: '土' }, { id: 'sun', label: '日' }];
  if (startWeekday === null || startWeekday === undefined || startWeekday === '') return null;
  let startIdx = -1;
  if (typeof startWeekday === 'number' && Number.isFinite(startWeekday)) {
    startIdx = ((Math.floor(startWeekday) % list.length) + list.length) % list.length;
  } else {
    startIdx = list.findIndex(w => w && w.id === startWeekday);
  }
  if (startIdx < 0) return null;
  const shift = Number.isFinite(Number(deltaDays)) ? Math.floor(Number(deltaDays)) : 0;
  const nextIdx = ((startIdx + shift) % list.length + list.length) % list.length;
  return list[nextIdx] ? list[nextIdx].id : null;
}

function getWeekdayLabel(weekdayId, policyOverride = null) {
  if (!weekdayId) return '';
  const pol = policyOverride || getCalendarPolicy();
  const list = Array.isArray(pol.weekdays) ? pol.weekdays : [];
  const found = list.find(w => w && w.id === weekdayId);
  return found && typeof found.label === 'string' ? found.label : '';
}

function resolveDayKind(serviceDay = 1, options = {}) {
  const pol = options.policy || getCalendarPolicy();
  const enabled = options.force ? true : !!pol.enabled;
  if (!enabled) return pol.defaultDayKind || 'normal';
  const sd = normalizeDayIndex(serviceDay);
  const overrides = (options.specialDayOverrides && typeof options.specialDayOverrides === 'object')
    ? options.specialDayOverrides
    : (pol.specialDayOverrides || {});
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, sd) && overrides[sd]) {
    return overrides[sd];
  }
  const baseStart = options.startWeekday !== undefined ? options.startWeekday : pol.defaultStartWeekday;
  const wd = options.weekday !== undefined
    ? options.weekday
    : (baseStart !== null && baseStart !== undefined ? advanceWeekday(baseStart, sd - 1, pol) : null);
  const map = pol.weekdayToDayKind || {};
  if (wd && Object.prototype.hasOwnProperty.call(map, wd)) {
    return map[wd];
  }
  return pol.defaultDayKind || 'normal';
}

function getActiveDayKind(runState = null) {
  const src = runState || (typeof game !== 'undefined' ? game : null);
  if (src && typeof src.dayKind === 'string' && src.dayKind.length > 0) return src.dayKind;
  return getCalendarPolicy().defaultDayKind || 'normal';
}

function resolveServiceDayForTrain(trainOrTime, options = {}) {
  const pol = options.policy || getCalendarPolicy();
  const optBoundary = toFiniteNumberOrNull(options.serviceDayBoundaryClockMin);
  const polBoundary = toFiniteNumberOrNull(pol.serviceDayBoundaryClockMin);
  const boundaryClock = optBoundary !== null ? optBoundary : (polBoundary !== null ? polBoundary : 180);
  const baseDay = normalizeDayIndex(options.baseServiceDay !== undefined
    ? options.baseServiceDay
    : (trainOrTime && typeof trainOrTime === 'object' ? (trainOrTime.serviceDay || trainOrTime.dayIndex) : 1));
  let localMin = null;
  if (typeof trainOrTime === 'number') {
    localMin = toFiniteNumberOrNull(trainOrTime);
  } else if (trainOrTime && typeof trainOrTime === 'object') {
    const rawLocal = toFiniteNumberOrNull(trainOrTime.localDepMin);
    if (rawLocal !== null) {
      localMin = rawLocal;
    } else {
      const rawDep = toFiniteNumberOrNull(trainOrTime.depMin);
      if (rawDep !== null) {
        // localDepMin 欠損でシフト済み depMin を使う場合は (baseDay - 1) * 1440 を二重加算しない
        localMin = rawDep - (baseDay - 1) * 1440;
      }
    }
  }
  if (localMin === null) return baseDay;
  // ダイヤ日内の終電側（例：24:30〜26:59）は前ダイヤ日、境界（例：03:00=180分 / 27:00=1620分）以降は次ダイヤ日
  const offsetDays = Math.floor((localMin - boundaryClock) / 1440);
  return Math.max(1, baseDay + offsetDays);
}

function isSlotActiveOnDayKind(slotOrRule, dayKind = 'normal', options = {}) {
  if (!slotOrRule || typeof slotOrRule !== 'object') return true;
  if (!dayKind || dayKind === 'normal') return true;
  const pol = options.policy || getCalendarPolicy();
  if (!options.force && !pol.enabled) return true;
  if (Array.isArray(slotOrRule.operatingDays) && slotOrRule.operatingDays.length > 0) {
    if (!slotOrRule.operatingDays.includes('all') && !slotOrRule.operatingDays.includes(dayKind)) {
      return false;
    }
  }
  if (Array.isArray(slotOrRule.cancelOnDayKinds) && slotOrRule.cancelOnDayKinds.includes(dayKind)) {
    return false;
  }
  if (slotOrRule.sundayCancel && dayKind === 'holiday') {
    return false;
  }
  return true;
}

function getEffectiveEventRate(ev, diff, band = null, sessionMult = 1.0, ctx = null) {
  if (!diff) return 1.0;
  const base = diff[ev.rateKey || 'rate'] !== undefined ? diff[ev.rateKey || 'rate'] : diff.rate;
  const diffMult = (ev.difficultyRateMult && ev.difficultyRateMult[diff.id] !== undefined)
    ? ev.difficultyRateMult[diff.id]
    : 1.0;
  const bandMult = (band && ev.bandRateMult && ev.bandRateMult[band.key] !== undefined)
    ? ev.bandRateMult[band.key]
    : 1.0;
  const dayKind = (ctx && ctx.dayKind) ? ctx.dayKind : (getCalendarPolicy().enabled ? getActiveDayKind() : null);
  const dayKindMultRaw = (dayKind && ev.dayKindRates && ev.dayKindRates[dayKind] !== undefined)
    ? toFiniteNumberOrNull(ev.dayKindRates[dayKind])
    : null;
  const dayKindMult = dayKindMultRaw !== null ? dayKindMultRaw : 1.0;
  const sMultRaw = toFiniteNumberOrNull(sessionMult);
  const sMult = sMultRaw !== null ? sMultRaw : 1.0;
  let raw = base * diffMult * bandMult * dayKindMult * sMult;
  if (ev.minSessionRate !== undefined) raw = Math.max(ev.minSessionRate, raw);
  if (ev.maxSessionRate !== undefined) raw = Math.min(ev.maxSessionRate, raw);
  return Math.max(0, Math.min(1, raw));
}

function resolveScaleSpec(spec) {
  if (spec === undefined || spec === null) return 1.0;
  if (Array.isArray(spec) && spec.length >= 2) {
    return spec[0] + Math.random() * (spec[1] - spec[0]);
  }
  const n = toFiniteNumberOrNull(spec);
  return n !== null ? n : 1.0;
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

 * 貨物列車の他エリア遅延を算出する（難易度・モード・低遅延フラグ・終電時刻を考慮）
 */
function sampleFreightExternalDelayMin(tpl, modeId, diffId, busyMajorCount = 0, ignoreLowDelay = false, uncapped = false) {
  if (!tpl || tpl.typeId !== 'freight' || !FREIGHT_DELAY_CONFIG) return 0;
  const cfg = FREIGHT_DELAY_CONFIG;
  const isPeaceful = diffId === 'peaceful';
  const isNormal = diffId === 'normal';
  const isBusy = diffId === 'busy';
  const isSplit = modeId === 'split';

  const lowDiffs = Array.isArray(cfg.lowDelayDiffs) ? cfg.lowDelayDiffs : ['peaceful', 'normal'];
  // 平和・普通は全列車「低遅延」適用（ignoreLowDelay 時は全貨物で大幅遅延対象）
  const isLow = lowDiffs.includes(diffId) || (!ignoreLowDelay && !!tpl.lowExternalDelay);

  let chance = 0;
  const ch = cfg.chances || {};
  if (isPeaceful) chance = ch.peaceful || 0;
  else if (isNormal) chance = ch.normal || 0;
  else if (isBusy) chance = ch.busy ? (isLow ? ch.busy.low : ch.busy.normal) : 0;
  else chance = ch.cursed ? (isLow ? ch.cursed.low : ch.cursed.normal) : 0;

  if (Math.random() >= chance) return 0;

  let delay = 0;
  if (isSplit) {
    const sp = cfg.split;
    if (isLow) {
      delay = sp.lowBase + Math.round(Math.random() * sp.lowSpan);
    } else {
      delay = Math.min(sp.maxDelay, Math.max(sp.base, Math.round(sp.base + sp.span * Math.random())));
    }
  } else if (isLow) {
    const lw = cfg.low;
    delay = Math.round(lw.base + Math.random() * (isPeaceful ? lw.peacefulSpan : lw.normalSpan));
  } else if (isBusy) {
    const bs = cfg.busy;
    const allowBig = busyMajorCount < bs.maxBigCount && Math.random() < bs.bigChance;
    if (allowBig) {
      delay = Math.round(bs.bigBase + Math.pow(Math.random(), bs.bigPow) * bs.bigSpan);
    } else {
      delay = Math.round(bs.smallBase + Math.random() * bs.smallSpan);
    }
  } else if (uncapped) {
    const cu = cfg.cursed;
    const baseDelay = Math.round(cu.base + cu.span * Math.pow(Math.random(), cu.pow));
    const tail = Math.random() < cu.uncappedTailChance ? Math.round(-Math.log(Math.max(1e-6, 1 - Math.random())) * cu.uncappedTailScale) : 0;
    delay = baseDelay + tail;
  } else {
    const cu = cfg.cursed;
    delay = Math.min(cu.maxDelay, Math.round(cu.base + cu.span * Math.pow(Math.random(), cu.pow)));
  }

  // ゲーム終了（旅客終電）を大きく超えない範囲へ遅延幅を制限
  const lastPaxLimit = cfg.lastPaxLimitMin;
  const localDepRef = toFiniteNumberOrNull(tpl.localDepMin);
  const depRef = localDepRef !== null ? localDepRef : (toFiniteNumberOrNull(tpl.depMin) ?? 0);
  const maxEntryCap = Math.max(0, Math.floor(lastPaxLimit - depRef));
  if (depRef >= cfg.lateNightCutoffMin) {
    delay = Math.min(delay, Math.max(0, Math.floor(maxEntryCap * cfg.lateNightCapRatio)));
  }
  return Math.max(0, delay);
}

function formatTrainNo(hour, seq, typeId, suffixOverride = null) {
  const hh = String(hour).padStart(2, '0');
  const nn = String(seq).padStart(2, '0');
  const suffix = suffixOverride || getTrainType(typeId).suffix;
  return `${hh}${nn}${suffix}`;
}

// 準備工事（列番表示）:
// 内部ID（trainNo / slotId）と表示用列番（displayTrainNo）は分離されています。
// 現在は DISPLAY_TRAIN_NO_CONFIG.enabled === false のため、盤面・ログ・ポケット時刻表・詳細へ列番は出ません。
// ユーザーが列車番号の表示・採番を依頼した場合は、実装前に「準備工事がありますが、使いますか？」と確認してください。
function isDisplayTrainNoEnabled(surface = null) {
  const cfg = DISPLAY_TRAIN_NO_CONFIG;
  if (!cfg || !cfg.enabled) return false;
  if (!surface) return true;
  if (surface === 'board') return !!cfg.showInBoard;
  if (surface === 'log') return !!cfg.showInLog;
  if (surface === 'pocket') return !!cfg.showInPocketTimetable;
  if (surface === 'detail') return !!cfg.showInDetail;
  return true;
}

function getDisplayTrainNoMeta(source) {
  if (!source || typeof source !== 'object') {
    return { displayTrainNo: null, branchNo: null, altDisplayTrainNos: null };
  }
  const rawNo = typeof source.displayTrainNo === 'string' && source.displayTrainNo.trim().length > 0
    ? source.displayTrainNo.trim()
    : null;
  const branchNo = (typeof source.displayTrainNoBranch === 'string' && source.displayTrainNoBranch.trim().length > 0)
    ? source.displayTrainNoBranch.trim()
    : (typeof source.branchNo === 'string' && source.branchNo.trim().length > 0 ? source.branchNo.trim() : null);
  const alt = Array.isArray(source.altDisplayTrainNos) && source.altDisplayTrainNos.length > 0
    ? source.altDisplayTrainNos.filter(v => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
    : null;
  return {
    displayTrainNo: rawNo,
    branchNo,
    altDisplayTrainNos: (alt && alt.length > 0) ? alt : null,
  };
}

function getDisplayTrainNo(source, options = {}) {
  const meta = getDisplayTrainNoMeta(source);
  if (!meta.displayTrainNo) return '';
  if (!options.force && !isDisplayTrainNoEnabled(options.surface || null)) return '';
  return meta.branchNo && options.includeBranch ? `${meta.displayTrainNo}-${meta.branchNo}` : meta.displayTrainNo;
}

function assignDisplayTrainNoFromConfig(slot, ctx = {}) {
  const cfg = DISPLAY_TRAIN_NO_CONFIG;
  if (!slot || !cfg || !cfg.enabled) return null;
  if (typeof slot.displayTrainNo === 'string' && slot.displayTrainNo.trim().length > 0) {
    return slot.displayTrainNo.trim();
  }
  if (slot.ruleId && cfg.explicitByRuleId && typeof cfg.explicitByRuleId[slot.ruleId] === 'string') {
    return cfg.explicitByRuleId[slot.ruleId].trim() || null;
  }
  if (!cfg.allowAutoAssign || !cfg.numberBands || typeof cfg.numberBands !== 'object') return null;
  const bandKey = [slot.serviceId, slot.lineId, slot.typeId].find(k => k && cfg.numberBands[k]);
  if (!bandKey) return null;
  const dirBand = cfg.numberBands[bandKey] && cfg.numberBands[bandKey][slot.dir];
  const startNum = toFiniteNumberOrNull(dirBand.start);
  if (!dirBand || startNum === null) return null;
  const stepNum = toFiniteNumberOrNull(dirBand.step);
  const step = stepNum !== null ? stepNum : 2;
  const seqNum = toFiniteNumberOrNull(ctx.seqIndex);
  const seq = seqNum !== null ? seqNum : 0;
  const num = startNum + seq * step;
  const suffix = typeof dirBand.suffix === 'string' ? dirBand.suffix : '';
  return `${num}${suffix}`;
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
    displayTrainNo: svc.displayTrainNo || null,
    displayTrainNoBranch: svc.displayTrainNoBranch || null,
    altDisplayTrainNos: Array.isArray(svc.altDisplayTrainNos) ? [...svc.altDisplayTrainNos] : null,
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

const cachedMasterTimetableByFreight = { true: null, false: null };
const pocketTimetableCache = new Map();

// ---------------------------------------------------------------------------
// 5.2. DETOUR EXPRESS SHADOW PATHS (迂回特急の臨時運行定義)
// ---------------------------------------------------------------------------

function normalizeDayIndex(dayIndex) {
  const n = Math.floor(Number(dayIndex));
  return (Number.isFinite(n) && n >= 1) ? n : 1;
}

function formatSlotIdForDay(dayIndex, rawSlotId) {
  const d = normalizeDayIndex(dayIndex);
  if (d <= 1) return rawSlotId;
  if (typeof rawSlotId === 'string' && rawSlotId.startsWith('day:')) {
    return `day${d}:${rawSlotId.slice(4)}`;
  }
  return `day${d}:${rawSlotId}`;
}

function formatSlotIdForServiceContext(rawSlotId, ctx = {}) {
  const serviceDay = normalizeDayIndex(ctx.serviceDay !== undefined ? ctx.serviceDay : ctx.dayIndex);
  const hasExplicitShift = ctx.shiftDay !== undefined && ctx.shiftDay !== null;
  const shiftDay = hasExplicitShift ? normalizeDayIndex(ctx.shiftDay) : serviceDay;
  if (serviceDay === 1 && shiftDay === 1) return rawSlotId;
  const stripped = (typeof rawSlotId === 'string' && rawSlotId.startsWith('day:')) ? rawSlotId.slice(4) : rawSlotId;
  if (hasExplicitShift && shiftDay !== serviceDay) {
    return `sd${serviceDay}_sh${shiftDay}:${stripped}`;
  }
  return formatSlotIdForDay(serviceDay, rawSlotId);
}

function shiftSlotTimesByOffset(slot, dayOffsetMin) {
  if (!slot || !dayOffsetMin) return slot;
  slot.depMin += dayOffsetMin;
  slot.hour = Math.floor(slot.depMin / 60);
  if (slot.schedArr && typeof slot.schedArr === 'object') {
    for (const k of Object.keys(slot.schedArr)) {
      slot.schedArr[k] += dayOffsetMin;
    }
  }
  if (slot.schedDep && typeof slot.schedDep === 'object') {
    for (const k of Object.keys(slot.schedDep)) {
      slot.schedDep[k] += dayOffsetMin;
    }
  }
  return slot;
}

function buildDetourExpressSlotsForSet(setIdx, options = {}) {
  if (!DETOUR_EXPRESS_CONFIG) return [];
  const cfg = DETOUR_EXPRESS_CONFIG;
  const dayIndex = normalizeDayIndex(options.serviceDay !== undefined ? options.serviceDay : options.dayIndex);
  const shiftDay = options.shiftDay !== undefined && options.shiftDay !== null ? normalizeDayIndex(options.shiftDay) : dayIndex;
  const dayKind = typeof options.dayKind === 'string' && options.dayKind.length > 0 ? options.dayKind : 'normal';
  const weekday = options.weekday !== undefined ? options.weekday : null;
  const dayOffsetMin = (typeof options.dayOffsetMin === 'number' && Number.isFinite(options.dayOffsetMin))
    ? options.dayOffsetMin
    : (dayIndex > 1 ? (dayIndex - 1) * 1440 : 0);
  const idx = Math.max(0, Math.min(cfg.maxSets - 1, Number(setIdx) || 0));
  const hour = (cfg.startHour !== undefined ? cfg.startHour : 13) + idx;
  const downNoBase = cfg.downTrainNoBase !== undefined ? cfg.downTrainNoBase : 91;
  const upNoBase = cfg.upTrainNoBase !== undefined ? cfg.upTrainNoBase : 92;
  const suffix = cfg.trainNoSuffix || 'E';
  const slots = [];
  (cfg.downMins || []).forEach((m, i) => {
    const depMin = hour * 60 + m;
    const slot = makeSlotFromService(cfg.downServiceId, depMin, {
      ruleId: `detour_d_s${idx + 1}_${i + 1}`,
      isDetourExpress: true,
    });
    slot.dayIndex = dayIndex;
    slot.serviceDay = dayIndex;
    slot.shiftDay = shiftDay;
    slot.weekday = weekday;
    slot.dayKind = dayKind;
    slot.localDepMin = depMin;
    slot.trainNo = formatTrainNo(hour, downNoBase + i * 2, 'detour_express', suffix);
    slot.slotId = formatSlotIdForServiceContext(`detour:s${idx + 1}:d:${i + 1}`, { serviceDay: dayIndex, shiftDay });
    slot.connections = [];
    shiftSlotTimesByOffset(slot, dayOffsetMin);
    if (isSlotActiveOnDayKind(slot, dayKind)) slots.push(slot);
  });
  (cfg.upMins || []).forEach((m, i) => {
    const depMin = hour * 60 + m;
    const slot = makeSlotFromService(cfg.upServiceId, depMin, {
      ruleId: `detour_u_s${idx + 1}_${i + 1}`,
      isDetourExpress: true,
    });
    slot.dayIndex = dayIndex;
    slot.serviceDay = dayIndex;
    slot.shiftDay = shiftDay;
    slot.weekday = weekday;
    slot.dayKind = dayKind;
    slot.localDepMin = depMin;
    slot.trainNo = formatTrainNo(hour, upNoBase + i * 2, 'detour_express', suffix);
    slot.slotId = formatSlotIdForServiceContext(`detour:s${idx + 1}:u:${i + 1}`, { serviceDay: dayIndex, shiftDay });
    slot.connections = [];
    shiftSlotTimesByOffset(slot, dayOffsetMin);
    if (isSlotActiveOnDayKind(slot, dayKind)) slots.push(slot);
  });
  return slots;
}

/**
 * 1日通しマスターダイヤ（10:00〜24:52）を宣言テーブルから生成してキャッシュする。
 * 「手軽に」「ガッツリ」およびポケット時刻表がすべて同一の時刻表を参照する。
 * 将来の翌日分生成のため options.dayIndex / options.dayOffsetMin を受け取れる（既定値は1日目・0分ずれ）。
 */
function buildMasterTimetable(forceRebuild = false, options = {}) {
  const serviceDay = normalizeDayIndex(options.serviceDay !== undefined ? options.serviceDay : options.dayIndex);
  const shiftDay = options.shiftDay !== undefined && options.shiftDay !== null ? normalizeDayIndex(options.shiftDay) : serviceDay;
  const dayKind = typeof options.dayKind === 'string' && options.dayKind.length > 0 ? options.dayKind : 'normal';
  const weekday = options.weekday !== undefined ? options.weekday : null;
  const dayOffsetMin = (typeof options.dayOffsetMin === 'number' && Number.isFinite(options.dayOffsetMin))
    ? options.dayOffsetMin
    : (serviceDay > 1 ? (serviceDay - 1) * 1440 : 0);
  const isDefaultDay = (serviceDay === 1 && shiftDay === 1 && dayOffsetMin === 0 && dayKind === 'normal' && weekday === null);
  const wantFreight = options.includeFreight !== undefined
    ? !!options.includeFreight
    : (typeof isFreightFeatureEnabled === 'function' ? isFreightFeatureEnabled() : true);
  if (isDefaultDay && cachedMasterTimetableByFreight[wantFreight] && !forceRebuild) {
    return cachedMasterTimetableByFreight[wantFreight];
  }
  if (isDefaultDay && forceRebuild) {
    cachedMasterTimetableByFreight.true = null;
    cachedMasterTimetableByFreight.false = null;
    pocketTimetableCache.clear();
  }

  const hooks = TIMETABLE_HOOKS || {};
  const startH = hooks.startHour !== undefined ? hooks.startHour : 10;
  const endH = hooks.endHour !== undefined ? hooks.endHour : 25;
  const rawSpecs = [];

  // 1. 毎時ルール展開
  for (const rule of (TIMETABLE_HOURLY_RULES || [])) {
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
  const modCtx = typeof hooks.buildModifierContext === 'function'
    ? hooks.buildModifierContext({ buildTrainSchedule, services: SERVICES, getScheduledDwell })
    : {};

  for (const ex of (TIMETABLE_EXPLICIT_SLOTS || [])) {
    if (ex.enabled === false) continue;
    const depMin = typeof hooks.resolveExplicitDepMin === 'function'
      ? hooks.resolveExplicitDepMin(ex, modCtx)
      : (ex.hour * 60 + ex.min);
    rawSpecs.push({
      ruleId: ex.id || 'explicit',
      serviceId: ex.serviceId,
      depMin,
      isLastTrain: !!ex.isLastTrain,
      extraDwell: ex.extraDwell ? { ...ex.extraDwell } : {},
    });
  }

  // 3. 延長・短縮修飾ルールの適用
  const postModState = typeof hooks.createPostModifierState === 'function'
    ? hooks.createPostModifierState()
    : {};
  const modifiedSpecs = rawSpecs.map(spec => {
    let cur = spec;
    for (const mod of (TIMETABLE_MODIFIERS || [])) {
      if (mod.enabled === false) continue;
      if (mod.match(cur)) {
        cur = mod.apply(cur, modCtx);
        if (typeof hooks.onModifierApplied === 'function') {
          hooks.onModifierApplied(mod, cur, postModState, { buildTrainSchedule, services: SERVICES, getScheduledDwell });
        }
      }
    }
    return cur;
  });

  // 4. シナリオ固有の後処理（延長便の折り返し充当・行先上書き等）
  const finalSpecCtx = typeof hooks.prepareFinalSpecContext === 'function'
    ? hooks.prepareFinalSpecContext({ buildTrainSchedule, services: SERVICES, getScheduledDwell })
    : {};
  const destOverrideRule = hooks.destOverrideRule || null;

  const finalSlots = modifiedSpecs.map(rawSpec => {
    const spec = typeof hooks.transformFinalSpec === 'function'
      ? hooks.transformFinalSpec(rawSpec, postModState, finalSpecCtx)
      : rawSpec;
    const extraDwell = spec.extraDwell ? { ...spec.extraDwell } : {};
    const stationDwellOverrides = spec.stationDwellOverrides ? { ...spec.stationDwellOverrides } : null;
    const scheduledSidings = spec.scheduledSidings ? { ...spec.scheduledSidings } : {};
    const slotOverrides = {
      extraDwell,
      scheduledSidings,
      ruleId: spec.ruleId,
      isLastTrain: !!spec.isLastTrain,
    };
    if (stationDwellOverrides) {
      slotOverrides.stationDwellOverrides = stationDwellOverrides;
    }
    const slot = makeSlotFromService(spec.serviceId, spec.depMin, slotOverrides);
    if (destOverrideRule &&
        slot.dir === destOverrideRule.dir &&
        slot.typeId === destOverrideRule.typeId &&
        slot.schedDep[destOverrideRule.stationId] !== undefined) {
      const tol = destOverrideRule.toleranceMin !== undefined ? destOverrideRule.toleranceMin : 2.0;
      for (const r of (destOverrideRule.rules || [])) {
        const minsList = Array.isArray(r.atMins) ? r.atMins : (Array.isArray(r.mashuMins) ? r.mashuMins : []);
        if (minsList.some(m => Math.abs(slot.schedDep[destOverrideRule.stationId] - m) <= tol)) {
          slot.destName = r.destName;
          break;
        }
      }
    }
    return slot;
  });

  // 4.5. 貨物列車スロット追加（貨物あり設定時）
  const freightSvcIds = hooks.freightServiceIds || {};
  if (wantFreight && Array.isArray(FREIGHT_SLOTS)) {
    for (const fs of FREIGHT_SLOTS) {
      if (!isSlotActiveOnDayKind(fs, dayKind)) continue;
      const depMin = fs.hour * 60 + fs.min;
      const serviceId = fs.serviceId || freightSvcIds[fs.dir];
      if (!serviceId) continue;
      const dwellMap = {};
      const sidingMap = {};
      for (const [stId, dw] of (fs.sidings || [])) {
        dwellMap[stId] = dw;
        sidingMap[stId] = true;
      }
      const slot = makeSlotFromService(serviceId, depMin, {
        ruleId: `freight_${fs.dir}_${fs.grade}_${fs.hour}${String(fs.min).padStart(2, '0')}`,
        freightGrade: fs.grade,
        priority: (FREIGHT_GRADES && FREIGHT_GRADES[fs.grade] && FREIGHT_GRADES[fs.grade].priority) || 5,
        sundayCancel: !!fs.sundayCancel,
        lowExternalDelay: !!fs.lowExternalDelay,
        stationDwellOverrides: dwellMap,
        scheduledSidings: sidingMap,
      });
      finalSlots.push(slot);
    }
  }
  const activeSlots = (dayKind !== 'normal' && getCalendarPolicy().enabled)
    ? finalSlots.filter(s => isSlotActiveOnDayKind(s, dayKind))
    : finalSlots;
  if (activeSlots !== finalSlots) {
    finalSlots.length = 0;
    finalSlots.push(...activeSlots);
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
      s.dayIndex = serviceDay;
      s.serviceDay = serviceDay;
      s.shiftDay = shiftDay;
      s.weekday = weekday;
      s.dayKind = dayKind;
      s.localDepMin = s.depMin;
      s.trainNo = formatTrainNo(h, idx * 2 + 1, s.typeId, s.idSuffix);
      s.slotId = formatSlotIdForServiceContext(`day:${s.trainNo}:${slotSeq++}`, { serviceDay, shiftDay });
    });

    const upList = list
      .filter(s => s.dir === 'up')
      .sort((a, b) => a.depMin - b.depMin || a.serviceId.localeCompare(b.serviceId));
    upList.forEach((s, idx) => {
      s.dayIndex = serviceDay;
      s.serviceDay = serviceDay;
      s.shiftDay = shiftDay;
      s.weekday = weekday;
      s.dayKind = dayKind;
      s.localDepMin = s.depMin;
      s.trainNo = formatTrainNo(h, idx * 2 + 2, s.typeId, s.idSuffix);
      s.slotId = formatSlotIdForServiceContext(`day:${s.trainNo}:${slotSeq++}`, { serviceDay, shiftDay });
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

  if (dayOffsetMin !== 0) {
    for (const s of finalSlots) shiftSlotTimesByOffset(s, dayOffsetMin);
  }
  finalSlots.sort((a, b) => a.depMin - b.depMin || (a.dir === b.dir ? 0 : (a.dir === 'down' ? -1 : 1)));
  if (isDefaultDay) {
    cachedMasterTimetableByFreight[wantFreight] = finalSlots;
  }
  return finalSlots;
}

/**
 * 指定フェーズ（抜粋または通し）で運行されるスロット一覧をマスターダイヤから切り出す
 */
function buildPhaseTimetable(phase, opts = {}) {
  const cfg = PHASE_TIMETABLE_CONFIG || {};
  const sundayDiffs = Array.isArray(cfg.sundayScheduleDiffs) ? cfg.sundayScheduleDiffs : [];
  const lookback = cfg.lookbackMin !== undefined ? cfg.lookbackMin : 120;
  const endMargin = cfg.endMarginMin !== undefined ? cfg.endMarginMin : 2.5;
  const includeFreight = opts.includeFreight !== undefined ? !!opts.includeFreight : undefined;
  const difficultyId = opts.difficultyId || 'normal';
  const isSundaySchedule = sundayDiffs.includes(difficultyId);
  const masterOpts = {};
  if (includeFreight !== undefined) masterOpts.includeFreight = includeFreight;
  if (opts.dayIndex !== undefined) masterOpts.dayIndex = opts.dayIndex;
  if (opts.serviceDay !== undefined) masterOpts.serviceDay = opts.serviceDay;
  if (opts.shiftDay !== undefined) masterOpts.shiftDay = opts.shiftDay;
  if (opts.weekday !== undefined) masterOpts.weekday = opts.weekday;
  if (opts.dayKind !== undefined) masterOpts.dayKind = opts.dayKind;
  if (opts.dayOffsetMin !== undefined) masterOpts.dayOffsetMin = opts.dayOffsetMin;
  const master = buildMasterTimetable(false, masterOpts);
  const minLookback = phase.startMin - lookback;
  const maxDep = phase.isFinalPhase ? Infinity : phase.endMin;
  return master.filter(s => {
    if (s.typeId === 'freight' && s.sundayCancel && isSundaySchedule) return false;
    const endArr = s.schedArr[s.end] !== undefined ? s.schedArr[s.end] : s.depMin;
    if (endArr + endMargin < phase.startMin) return false;
    if (s.depMin < minLookback) return false;
    if (s.depMin >= maxDep) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// 5.5. POCKET TIMETABLE DEFINITIONS & QUERY HELPER
// ---------------------------------------------------------------------------

/**
 * 指定駅（または駅群）のポケット時刻表データを生成する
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

  const ttCfg = POCKET_TIMETABLE_CONFIG || {};
  const minHour = ttCfg.minHour !== undefined ? ttCfg.minHour : 12;
  const maxHour = ttCfg.maxHour !== undefined ? ttCfg.maxHour : 24;
  const effectiveMaxHour = includeExtra ? Math.max(maxHour, 25) : maxHour;
  const emptyRowMaxHour = ttCfg.emptyRowMaxHour !== undefined ? ttCfg.emptyRowMaxHour : 23;
  const stationDisplayNames = ttCfg.stationDisplayNames || {};
  const extOriginMap = ttCfg.externalOriginTextByType || {};
  const suffixRules = Array.isArray(ttCfg.stopSummarySuffixRules) ? ttCfg.stopSummarySuffixRules : [];

  for (const s of master) {
    // 支線タブでは直通Tは本線側、線内Kは支線側の発車時刻を参照
    const refStId = (dirCfg.throughStationId && s.isThroughService) ? dirCfg.throughStationId : dirCfg.stationId;
    const matchesBase = dirCfg.match(s);
    const matchesExtraTerminus = includeExtra &&
      ((dirCfg.id === 'down' && s.dir === 'down') || (dirCfg.id === 'up' && s.dir === 'up')) &&
      !(dirCfg.excludeBranchInExtraTerminus && s.isBranchService) &&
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

    let depTime;
    let passDepTime = null;
    let isTerminus = false;
    let isPass = false;
    const isStartHere = (s.start === refStId);
    const isEndHere = (s.end === refStId);
    const refStObj = getStation(refStId);

    const isPassThroughEndStation = (isFreight || isDetourExpress) && !!(refStObj && refStObj.externalConn);
    if (isPassThroughEndStation && (isStartHere || isEndHere)) {
      // 外部接続駅でも貨物・迂回特急はその先へ抜ける通過列車として表示する（表示のみ）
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
    if (depTime < minHour * 60 || depTime >= (effectiveMaxHour + 1) * 60) continue;

    // 通過列車（快速の通過駅など）は時刻表へ載せない（チェックON時の回送・貨物は通過時刻として掲載）
    if (!isTerminus && !isPass && !isStartHere && !doesTrainStopAt(s.typeId, refStId, s)) {
      if (!isNonPassenger) continue;
    }

    const totalMin = Math.round(depTime);
    if (totalMin < minHour * 60 || totalMin >= (effectiveMaxHour + 1) * 60) continue;
    const hour = Math.floor(totalMin / 60);
    const minute = totalMin % 60;
    const isExternalOrigin = isExternalOriginSlot(s);
    const arrLeg = Array.isArray(s.legs) ? s.legs.find(l => l.toSt === refStId) : null;
    const arrLegTypeId = arrLeg ? getLegTypeId(s, arrLeg) : null;
    const isDeadheadToServiceStart = !isNonPassenger && arrLegTypeId === 'deadhead' && !!depLeg && depLegTypeId !== 'deadhead';
    const isOrigin = (isStartHere && !isExternalOrigin && !isPassThroughEndStation) || isDeadheadToServiceStart;
    const displayTypeId = isDetourExpress ? 'detour_express' : (isDeadhead ? 'deadhead' : (isFreight ? 'freight' : s.typeId));
    const tt = getTrainType(displayTypeId);
    const dest = (isDeadhead && s.legTypeOverrides)
      ? ((getStation(s.end) && getStation(s.end).name) || getDestName(s, depLeg))
      : getDestName(s, depLeg);
    const grpSt = getStation(group.id);
    const grpLine = (grpSt && LINES && LINES[grpSt.lineId]) ? LINES[grpSt.lineId] : null;
    const defaultUnmarkedDest = (grpLine && grpLine.defaultDestNames && (dirCfg.id === 'down' || dirCfg.id === 'up'))
      ? (grpLine.defaultDestNames[dirCfg.id] || null)
      : null;
    const destLabel = isTerminus ? '当駅止' : (defaultUnmarkedDest && dest === defaultUnmarkedDest ? '' : dest);
    const startStObj = getStation(s.start);
    const startName = stationDisplayNames[s.start] || (startStObj ? startStObj.name : s.start);
    const extKey = isDetourExpress ? 'detour_express' : (isFreight ? 'freight' : s.typeId);
    const externalOriginText = extOriginMap[extKey] || extOriginMap.default || '別エリアから直通';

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
      : (stationDisplayNames[s.end] || (endStObj ? endStObj.name : dest));
    const stopsAtAll = !isTerminus && !isNonPassenger && legsAfterCount > 0 && afterStops.length === legsAfterCount;
    let stopSummary = '';
    if (isTerminus) {
      stopSummary = '当駅止まり';
    } else if (isNonPassenger) {
      stopSummary = '';
    } else {
      stopSummary = stopsAtAll ? `${endStationName}までの各駅に停車` : afterStops.join('・');
      for (const sr of suffixRules) {
        if ((!sr.dir || sr.dir === s.dir) &&
            (!sr.typeId || sr.typeId === s.typeId) &&
            (!sr.endStationName || sr.endStationName === endStationName)) {
          stopSummary += sr.suffix;
        }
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
      displayTrainNo: getDisplayTrainNo(s, { surface: 'pocket' }),
    });
  }

  entries.sort((a, b) => a.depTime - b.depTime || a.dest.localeCompare(b.dest));

  const byHour = [];
  for (let h = minHour; h <= effectiveMaxHour; h++) {
    const list = entries.filter(e => e.hour === h);
    if (h > emptyRowMaxHour && list.length === 0) continue;
    if (list.length > 0 || (h >= minHour && h <= emptyRowMaxHour)) {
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

function getDestName(t, leg = null) {
  if (!t) return '';
  if (t.typeId === 'freight' || t.type === 'freight') return '貨物';
  if (t.state === 'toDepot') return '回送';
  const resolvedTypeId = (leg && typeof getLegTypeId === 'function')
    ? getLegTypeId(t, leg)
    : (typeof getActiveTypeId === 'function' ? getActiveTypeId(t) : t.typeId);
  if (t.legTypeOverrides && resolvedTypeId === 'deadhead') {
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

const TROPHY_STORAGE_KEY = _SC_STORAGE_KEYS.trophies || 'trophies_v4';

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
  let maxGap = 0;
  for (const entry of Object.values(w)) {
    const g = (entry && Number(entry.gapMin)) || 0;
    if (g > maxGap) maxGap = g;
  }
  return maxGap;
}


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

const VALID_TROPHY_IDS = new Set(TROPHIES.map(t => t.id));

function getUnlockedTrophies() {
  try {
    const env = parseVersionedStoragePayload(localStorage.getItem(TROPHY_STORAGE_KEY), []);
    const rawList = Array.isArray(env.data)
      ? env.data
      : ((env.data && Array.isArray(env.data.unlocked)) ? env.data.unlocked : []);
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const id of rawList) {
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

const DAILY_REPORT_STORAGE_KEY = _SC_STORAGE_KEYS.dailyReport || 'daily_report_v1';

function getReportLineIds() {
  if (Array.isArray(_SC_META.reportLines) && _SC_META.reportLines.length > 0) {
    return _SC_META.reportLines;
  }
  return typeof LINES !== 'undefined' && LINES ? Object.keys(LINES) : [];
}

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
    const n = toFiniteNumberOrNull(v);
    return n !== null && n > 0 ? Math.floor(n) : 0;
  };
  try {
    const env = parseVersionedStoragePayload(localStorage.getItem(DAILY_REPORT_STORAGE_KEY), {});
    const parsed = env.data;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !parsed.byCombo || typeof parsed.byCombo !== 'object' || Array.isArray(parsed.byCombo)) {
      return { schemaVersion: getStorageSchemaVersion('dailyReport'), byCombo: {}, waitRankings: [] };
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
    const validReportLines = new Set(getReportLineIds());
    if (Array.isArray(parsed.waitRankings)) {
      for (const item of parsed.waitRankings) {
        if (!item || typeof item !== 'object') continue;
        const gap = safeNonNegInt(item.gapMin);
        if (gap <= 0) continue;
        const lineId = validReportLines.has(item.lineId) ? item.lineId : null;
        if (!lineId) continue;
        cleanWaits.push({
          date: typeof item.date === 'string' ? item.date : '--------',
          mode: Object.prototype.hasOwnProperty.call(GAME_MODES, item.mode) ? item.mode : 'split',
          diff: Object.prototype.hasOwnProperty.call(DIFFICULTIES, item.diff) ? item.diff : 'normal',
          freight: item.freight === 'freight' ? 'freight' : 'nofreight',
          dispatcherId: getDispatcherConfig(item.dispatcherId).id,
          dayIndex: normalizeDayIndex(item.dayIndex),
          shiftDay: normalizeDayIndex(item.shiftDay !== undefined ? item.shiftDay : item.dayIndex),
          serviceDay: normalizeDayIndex(item.serviceDay !== undefined ? item.serviceDay : item.dayIndex),
          startWeekday: typeof item.startWeekday === 'string' && item.startWeekday.length > 0 ? item.startWeekday : null,
          dayKind: typeof item.dayKind === 'string' && item.dayKind.length > 0 ? item.dayKind : 'normal',
          displayTrainNo: typeof item.displayTrainNo === 'string' && item.displayTrainNo.length > 0 ? item.displayTrainNo : null,
          lineId,
          stId: typeof item.stId === 'string' ? item.stId : '',
          stName: typeof item.stName === 'string' ? item.stName : '',
          dir: item.dir === 'up' ? 'up' : 'down',
          gapMin: gap,
        });
      }
    }
    return { schemaVersion: getStorageSchemaVersion('dailyReport'), byCombo: cleanByCombo, waitRankings: cleanWaits };
  } catch (e) {
    return { schemaVersion: getStorageSchemaVersion('dailyReport'), byCombo: {}, waitRankings: [] };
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
    const n = toFiniteNumberOrNull(cnt);
    if (n !== null && n > 0) rec.events[eid] = (rec.events[eid] || 0) + n;
  }

  // 「最も電車が来なかった時間」ランキング用レコードを追加（mode × diff × lineId 毎に上位10件保持）
  const waitMap = stats.longestWaitByLine || {};
  const todayStr = formatYyyymmdd(new Date());
  const nextList = Array.isArray(data.waitRankings) ? [...data.waitRankings] : [];
  for (const lineKey of getReportLineIds()) {
    const w = waitMap[lineKey];
    if (!w) continue;
    const gapRaw = toFiniteNumberOrNull(w.gapMin);
    if (gapRaw === null || !(gapRaw > 0)) continue;
    nextList.push({
      date: todayStr,
      mode: modeId,
      diff: diffId,
      freight: freightKey,
      dispatcherId: getDispatcherConfig(runData.dispatcherId).id,
      dayIndex: normalizeDayIndex(runData.dayIndex),
      shiftDay: normalizeDayIndex(runData.shiftDay !== undefined ? runData.shiftDay : runData.dayIndex),
      serviceDay: normalizeDayIndex(runData.serviceDay !== undefined ? runData.serviceDay : runData.dayIndex),
      startWeekday: typeof runData.startWeekday === 'string' && runData.startWeekday.length > 0 ? runData.startWeekday : null,
      dayKind: typeof runData.dayKind === 'string' && runData.dayKind.length > 0 ? runData.dayKind : 'normal',
      displayTrainNo: typeof runData.displayTrainNo === 'string' && runData.displayTrainNo.length > 0 ? runData.displayTrainNo : null,
      lineId: lineKey,
      stId: w.stId || '',
      stName: w.stName || '',
      dir: w.dir === 'up' ? 'up' : 'down',
      gapMin: Math.round(gapRaw),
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
  data.schemaVersion = getStorageSchemaVersion('dailyReport');
  data.waitRankings = trimmed;

  try { localStorage.setItem(DAILY_REPORT_STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
}
