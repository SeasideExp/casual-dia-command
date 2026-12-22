'use strict';

// ---------------------------------------------------------------------------
// GAME STATE, SCHEDULER, EVENTS & GENERIC ROUTE-LEG SIMULATION ENGINE
// ---------------------------------------------------------------------------
let game = null;
let pendingDecision = null;

function getDifficultyConfig() {
  const key = (game && game.difficulty) ? game.difficulty : selectedDifficulty;
  const isEx = !!(game && game.isCursedEx);
  return typeof getEffectiveDifficultyConfig === 'function'
    ? getEffectiveDifficultyConfig(key, isEx)
    : (DIFFICULTIES[key] || DIFFICULTIES.normal);
}

function getGameModeConfig() {
  const key = (game && game.mode) ? game.mode : (typeof selectedGameMode !== 'undefined' ? selectedGameMode : 'split');
  return getGameMode(key);
}

function getActivePhase() {
  if (game && game.mode === 'continuous') return CONTINUOUS_PHASE;
  return PHASES[game ? game.phaseIdx : 0] || PHASES[0];
}

function getActiveTimeBand() {
  const simMin = game ? game.simMin : PHASES[0].startMin;
  return getTimeBandAt(simMin);
}

function createInitialCrowdMap(val = 12) {
  const map = {};
  for (const stId of getCrowdStationIds()) {
    map[stId] = val;
  }
  return map;
}

function createInitialLastPassMap(startMin) {
  const down = {};
  const up = {};
  for (const st of STATIONS_LIST) {
    down[st.id] = startMin;
    up[st.id] = startMin;
  }
  return { down, up };
}

function recordStationServicePass(dir, stId) {
  if (!game || !game.lastPassMin || !stId) return;
  const dirMap = game.lastPassMin[dir];
  if (dirMap) dirMap[stId] = game.simMin;
}

function isFreightTrain(tOrTpl) {
  if (!tOrTpl) return false;
  const tid = tOrTpl.typeId || tOrTpl.type;
  if (typeof getTrainType === 'function' && tid) {
    const tt = getTrainType(tid);
    if (tt && tt.isFreight !== undefined) return !!tt.isFreight;
  }
  return tid === 'freight';
}

function isTrainPassengerCapable(tOrTpl) {
  if (!tOrTpl) return false;
  const tid = typeof tOrTpl === 'string' ? tOrTpl : (tOrTpl.typeId || tOrTpl.type || 'local');
  const tt = getTrainType(tid);
  return !!(tt && tt.canCarryPassengers);
}

function getEffectiveTrainPriority(tOrTpl, typeId = null) {
  if (typeof getTrainPriority === 'function') {
    if (typeId && tOrTpl && typeof tOrTpl === 'object' && tOrTpl.typeId !== typeId) {
      return getTrainPriority({ ...tOrTpl, typeId });
    }
    return getTrainPriority(typeId && !tOrTpl ? typeId : tOrTpl);
  }
  const tid = typeId || (typeof tOrTpl === 'string' ? tOrTpl : ((tOrTpl && tOrTpl.typeId) || 'local'));
  return getTrainType(tid).priority;
}

function addCumDelay(amount, tOrTpl = null) {
  if (!game || !(amount > 0)) return;
  if (tOrTpl && isFreightTrain(tOrTpl)) {
    game.freightDelay = (game.freightDelay || 0) + amount;
    if (game.stats) {
      if (game.simMin >= 20 * 60) {
        game.stats.freightDelayAfter20 = (game.stats.freightDelayAfter20 || 0) + amount;
      } else {
        game.stats.freightDelayBefore20 = (game.stats.freightDelayBefore20 || 0) + amount;
      }
    }
    return;
  }
  game.cumDelay += amount;
  if (game.stats) {
    if (game.simMin >= 20 * 60) {
      game.stats.cumDelayAfter20 = (game.stats.cumDelayAfter20 || 0) + amount;
    } else {
      game.stats.cumDelayBefore20 = (game.stats.cumDelayBefore20 || 0) + amount;
    }
  }
}

function flushTrainDelay(t) {
  if (!game || !t) return;
  const cleanD = t.delay >= 0.6 ? t.delay : 0;
  if (cleanD > t.reportedDelay + 0.5) {
    addCumDelay(cleanD - t.reportedDelay, t);
    t.reportedDelay = cleanD;
  }
}

function flushAllActiveTrainDelays() {
  if (!game || !Array.isArray(game.trains)) return;
  for (const t of game.trains) {
    if (t.finished || t.state === 'pocket' || t.state === 'toDepot') continue;
    flushTrainDelay(t);
  }
}

function randomRange(minVal, maxVal) {
  return minVal + Math.random() * (maxVal - minVal);
}

function randomIntRange(minVal, maxVal) {
  return minVal + Math.floor(Math.random() * (maxVal - minVal + 1));
}

function pickPhaseRange(rangeSpec, isRush, fallback) {
  if (!rangeSpec) return fallback;
  if (Array.isArray(rangeSpec)) return rangeSpec;
  return (isRush && rangeSpec.rush) ? rangeSpec.rush : (rangeSpec.normal || fallback);
}

function createInitialEventSessionMults() {
  const mults = {};
  for (const ev of ACCIDENT_EVENTS) {
    if (Array.isArray(ev.perRunRateRange) && ev.perRunRateRange.length >= 2) {
      mults[ev.id] = ev.perRunRateRange[0] + Math.random() * (ev.perRunRateRange[1] - ev.perRunRateRange[0]);
    }
  }
  return mults;
}

function createInitialEventTimers(phase, isInitialStart = false, modeId = null) {
  const mode = getGameMode(modeId || (game && game.mode) || (typeof selectedGameMode !== 'undefined' ? selectedGameMode : 'split'));
  const initScale = resolveScaleSpec(mode.initDelayScale);
  const timers = {};
  for (const ev of ACCIDENT_EVENTS) {
    if (ev.disruptionGroup) continue;
    const minStart = Array.isArray(ev.activeMinRange) ? ev.activeMinRange[0] : -Infinity;
    const baseStart = Math.max(minStart, phase.startMin);
    if (ev.fixedStartMin !== undefined) {
      timers[ev.id] = Math.max(minStart, ev.fixedStartMin);
    } else if (ev.phaseStartOffsetMin !== undefined) {
      timers[ev.id] = baseStart + ev.phaseStartOffsetMin * initScale;
    } else if (isInitialStart && ev.dayStartOffsetMin !== undefined && minStart <= phase.startMin) {
      timers[ev.id] = phase.startMin + ev.dayStartOffsetMin * initScale;
    } else {
      const [lo, hi] = pickPhaseRange(ev.phaseInitDelayMin, phase.rush, [15, 30]);
      timers[ev.id] = baseStart + randomRange(lo, hi) * initScale;
    }
  }
  for (const grp of Object.values(DISRUPTION_GROUPS)) {
    const key = `group:${grp.id}`;
    if (isInitialStart && grp.dayStartOffsetMin !== undefined) {
      timers[key] = phase.startMin + grp.dayStartOffsetMin * initScale;
    } else {
      const [lo, hi] = pickPhaseRange(grp.phaseInitDelayMin, phase.rush, [25, 40]);
      timers[key] = phase.startMin + randomRange(lo, hi) * initScale;
    }
  }
  return timers;
}

function resetEventTimersForPhase(phase, isInitialStart = false) {
  if (!game) return;
  game.eventTimers = createInitialEventTimers(phase, isInitialStart, game.mode);
}

function recordEventCount(eventId) {
  if (!game || !game.stats) return;
  game.stats.eventCounts[eventId] = (game.stats.eventCounts[eventId] || 0) + 1;
  if (game.stats.sysCounts) {
    const sysId = (typeof EVENT_ID_TO_SYSTEM_ID !== 'undefined') ? EVENT_ID_TO_SYSTEM_ID[eventId] : null;
    if (sysId && game.stats.sysCounts[sysId] !== undefined) {
      game.stats.sysCounts[sysId]++;
      game.stats.sysCounts.total++;
    }
  }
  const band = getActiveTimeBand();
  const ev = (typeof getAccidentEvent === 'function') ? getAccidentEvent(eventId) : null;
  if (ev && (ev.countsAsFinalConnWait || (ev.countsAsFinalConnWaitOnlyInFinalBand && band && band.isFinalBand))) {
    game.stats.finalConnWaitCount++;
  }
}

function getGameSysCountsSnapshot() {
  if (game && game.stats && game.stats.sysCounts) {
    const s = game.stats.sysCounts;
    return { vehicle: s.vehicle, line: s.line, external: s.external, total: s.total };
  }
  return getEventSystemCounts(game && game.stats && game.stats.eventCounts);
}

function attachReplayFrameMeta(snap, orderMin) {
  snap.orderMin = Math.round(orderMin * 100) / 100;
  snap.simMin = Math.round(game.simMin * 100) / 100;
  snap.phaseIdx = game.phaseIdx;
  snap.cumDelay = Math.round(game.cumDelay * 100) / 100;
  snap.freightDelay = Math.round((game.freightDelay || 0) * 100) / 100;
  snap.sysCounts = getGameSysCountsSnapshot();
  snap.cancelledCount = (game.stats && game.stats.cancelledCount) || 0;
  return snap;
}

function createReplayState() {
  return {
    frames: [],
    events: [],
    radioHistory: [],
    lastCaptureSimMin: -Infinity,
    lastCapturePhaseIdx: -1,
    replayOrderMin: 0,
  };
}

function getNextReplayOrderMin(simMin, phaseIdx) {
  if (!game || !game.replay) return 0;
  const rep = game.replay;
  if (rep.lastCapturePhaseIdx < 0) return 0;
  if (phaseIdx !== rep.lastCapturePhaseIdx) {
    return rep.replayOrderMin + 1.0;
  }
  return rep.replayOrderMin + Math.max(0, simMin - rep.lastCaptureSimMin);
}

function captureReplayFrame(force = false, focusSt = null) {
  if (!game || !game.replay) return null;
  const rep = game.replay;
  const sameInstant = (
    rep.frames.length > 0 &&
    rep.lastCapturePhaseIdx === game.phaseIdx &&
    Math.abs(game.simMin - rep.lastCaptureSimMin) < 1e-5
  );
  if (!force && !sameInstant && rep.lastCapturePhaseIdx === game.phaseIdx &&
      (game.simMin - rep.lastCaptureSimMin) < 0.35) {
    return null;
  }
  if (sameInstant) {
    const prev = rep.frames[rep.frames.length - 1];
    if (!force) return prev;
    if (typeof buildLiveBoardView === 'function') {
      const snap = attachReplayFrameMeta(buildLiveBoardView(focusSt !== null ? focusSt : prev.focusSt), prev.orderMin);
      rep.frames[rep.frames.length - 1] = snap;
      if (focusSt === null && !pendingDecision && !game._inUpdateSimStep) {
        game._lastStepView = snap;
        game._lastStepViewSimMin = game.simMin;
      }
      return snap;
    }
    return prev;
  }
  const orderMin = getNextReplayOrderMin(game.simMin, game.phaseIdx);
  rep.replayOrderMin = orderMin;
  rep.lastCaptureSimMin = game.simMin;
  rep.lastCapturePhaseIdx = game.phaseIdx;
  const snap = attachReplayFrameMeta(
    typeof buildLiveBoardView === 'function'
      ? buildLiveBoardView(focusSt)
      : {
          activeSingleBlocks: [], activePockets: [], activeJunctions: [], activeSidings: [],
          disruptions: [], crowds: {}, depotWaitCounts: {}, trains: [], focusSt,
        },
    orderMin
  );
  rep.frames.push(snap);
  if (focusSt === null && !pendingDecision && !game._inUpdateSimStep) {
    game._lastStepView = snap;
    game._lastStepViewSimMin = game.simMin;
  }
  return snap;
}

function recordReplayEvent(kind, title, level = 'normal', focusSt = null) {
  if (!game || !game.replay) return;
  const frame = captureReplayFrame(true, focusSt);
  const orderMin = frame ? frame.orderMin : game.replay.replayOrderMin;
  if (game.stats) {
    const isDisruptionKind = (kind === 'disruption' || kind === 'incident' ||
      kind === 'external_delay' || kind === 'origin_wait' || kind === 'cancellation');
    const isWarningOnly = (kind === 'disruption' && typeof title === 'string' &&
      (title.includes('可能性') || title.includes('見送り')));
    const isEndInfoOnly = (kind === 'external_delay' && level === 'normal');
    if (isDisruptionKind && !isWarningOnly && !isEndInfoOnly && game.simMin > (game.stats.lastDisruptionActiveMin || -Infinity)) {
      game.stats.lastDisruptionActiveMin = game.simMin;
    }
  }
  game.replay.events.push({
    id: game.replay.events.length,
    kind,
    title,
    level,
    focusSt: focusSt || null,
    simMin: game.simMin,
    time: formatTime(game.simMin),
    phaseIdx: game.phaseIdx,
    orderMin,
  });
}

function canOpenDecisionNow(phase) {
  if (pendingDecision) return false;
  if (phase && !phase.isFinalPhase && game && game.simMin >= phase.endMin - 1e-6) return false;
  return true;
}

function createCampaignStatsContainer(totalDays = 1) {
  return {
    totalDays: Math.max(1, Math.floor(Number(totalDays) || 1)),
    days: [],
    totals: null,
  };
}

function getActiveShiftAssignment(absMin = null, runState = null) {
  const src = runState || game;
  if (!src) return null;
  const roster = Array.isArray(src.shiftRoster) && src.shiftRoster.length > 0
    ? src.shiftRoster
    : (typeof SHIFT_ROSTER !== 'undefined' && Array.isArray(SHIFT_ROSTER) ? SHIFT_ROSTER : []);
  if (roster.length === 0) return null;
  const curMin = (typeof absMin === 'number' && Number.isFinite(absMin)) ? absMin : src.simMin;
  const startMin = typeof src.shiftStartMin === 'number' ? src.shiftStartMin : curMin;
  const elapsed = curMin - startMin;
  for (const slot of roster) {
    if (!slot || typeof slot !== 'object') continue;
    const sMin = typeof slot.startAbsMin === 'number'
      ? slot.startAbsMin
      : startMin + (typeof slot.startOffsetMin === 'number' ? slot.startOffsetMin : 0);
    const eMin = typeof slot.endAbsMin === 'number'
      ? slot.endAbsMin
      : (typeof slot.endOffsetMin === 'number' ? startMin + slot.endOffsetMin : Infinity);
    if (curMin >= sMin && curMin < eMin) return slot;
  }
  return roster[0] || null;
}

function createState(modeId = null) {
  const resolvedMode = GAME_MODES[modeId] ? modeId : (typeof selectedGameMode !== 'undefined' && GAME_MODES[selectedGameMode] ? selectedGameMode : 'split');
  const firstPhase = resolvedMode === 'continuous' ? CONTINUOUS_PHASE : PHASES[0];
  const lastPhase = resolvedMode === 'continuous' ? CONTINUOUS_PHASE : (PHASES[PHASES.length - 1] || firstPhase);
  const startMin = firstPhase.startMin;
  const shiftEndMin = lastPhase.endMin;
  const resolvedDiff = DIFFICULTIES[selectedDifficulty] ? selectedDifficulty : 'normal';
  const diffCfgForEx = DIFFICULTIES[resolvedDiff];
  const exCfg = (diffCfgForEx && diffCfgForEx.exMode) ? diffCfgForEx.exMode : null;
  const isCursedEx = !!(exCfg && (!exCfg.mode || exCfg.mode === resolvedMode) && Math.random() < (exCfg.chance || 0));
  const defaultDispatcherId = typeof getDefaultDispatcherId === 'function' ? getDefaultDispatcherId() : 'default';
  const shiftRoster = (typeof SHIFT_ROSTER !== 'undefined' && Array.isArray(SHIFT_ROSTER))
    ? SHIFT_ROSTER.map(r => ({ ...r }))
    : [];
  return {
    running: false,
    paused: false,
    userPaused: false,
    mode: resolvedMode,
    difficulty: resolvedDiff,
    baseDifficulty: resolvedDiff,
    isCursedEx,
    dispatcherId: defaultDispatcherId,
    shiftRoster,
    dayIndex: 1,
    // 準備工事（曜日とダイヤ日）: 勤務日・ダイヤ日・曜日・日種別を分離保持（現行は1日目・通常日・曜日未設定）
    shiftDay: 1,
    serviceDay: 1,
    startWeekday: null,
    weekday: null,
    dayKind: 'normal',
    totalDays: 1,
    shiftStartMin: startMin,
    shiftEndMin,
    dayPlan: [{ dayIndex: 1, shiftDay: 1, serviceDay: 1, startWeekday: null, weekday: null, dayKind: 'normal', difficulty: resolvedDiff, isCursedEx, continuousEvent: null }],
    continuousEvent: null,
    endReason: null,
    campaignStats: createCampaignStatsContainer(1),
    freightEnabled: typeof isFreightFeatureEnabled === 'function' ? isFreightFeatureEnabled() : true,
    speed: 1,
    phaseIdx: 0,
    simMin: startMin,
    nextTrainId: 1,
    timetable: [],
    trains: [],
    delayedEntries: [],
    pendingDepartures: [],
    fleetPools: {},
    scheduledInjections: new Set(),
    spawnedKeys: new Set(),
    judgedKeys: new Set(),
    completedLastTrains: new Set(),
    completedSlotIds: new Set(),
    disruptions: [],
    crowds: createInitialCrowdMap(0),
    stationWaitChannels: {},
    lastPassMin: createInitialLastPassMap(startMin),
    cumDelay: 0,
    freightDelay: 0,
    freightHaltActive: false,
    freightHaltClearedAtMin: -Infinity,
    freightHaltReleasePrompted: false,
    freightReleaseMode: null,
    detourExpress: {
      decided: [false, false, false],
      active: false,
      setsConfirmed: 0,
      endedLogged: false,
      slots: [],
    },
    lastHeadwayAskMin: -999,
    autoClusterUntil: {},
    manualClusterCooldown: {},
    radioLog: [],
    stats: {
      maxCrowd: 0,
      turnbackCount: 0,
      sectionOpCount: 0,
      fleetDrift: 0,
      finalTrainDelay: 0,
      finalConnWaitCount: 0,
      cancelledCount: 0,
      freightHoldCount: 0,
      detourExpressCount: 0,
      junctionWaitCount: 0,
      usedHeadwayMin: 0,
      usedMashuCut: false,
      usedManualConn: false,
      usedMashuConn: false,
      usedKurieConn: false,
      usedFifo: false,
      usedTempPassing: false,
      usedExtraStop: false,
      usedReroute: false,
      usedKurie: false,
      policyChanges: 0,
      passingCount: 0,
      connWaitCount: 0,
      headwayCount: 0,
      extraStopCount: 0,
      rerouteCount: 0,
      cutCount: 0,
      fifoCount: 0,
      mashuTurnbackCount: 0,
      usedManualPause: false,
      cumDelayBefore20: 0,
      cumDelayAfter20: 0,
      freightDelayBefore20: 0,
      freightDelayAfter20: 0,
      freightBusyMajorCount: 0,
      lastTurnbackMin: -999,
      lastTurnbackDir: null,
      lastCancelMin: -999,
      lastCancelDir: null,
      lastDisruptionActiveMin: -Infinity,
      loggedTimedPhases: {},
      dinnerBusy: false,
      timedPhaseTotal: 0,
      timedPhaseBusy: 0,
      maxFullCrowdStations: 0,
      rainWarningMissCount: 0,
      longestWaitByLine: (() => {
        const map = {};
        const ids = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
        for (const lid of ids) map[lid] = null;
        return map;
      })(),
      byStation: {},
      eventCounts: {},
      sysCounts: { vehicle: 0, line: 0, external: 0, total: 0 },
    },
    stationWaitChannelList: [],
    timetableTriggerList: [],
    timetableCursor: 0,
    nextSameGroupDepBySlotId: new Map(),
    _lastStepView: null,
    _lastStepViewSimMin: null,
    eventSessionMult: createInitialEventSessionMults(),
    eventTimers: createInitialEventTimers(firstPhase, true, resolvedMode),
    replay: createReplayState(),
  };
}

// ---------------------------------------------------------------------------
// ROUTE-LEG LOCATION, TRACK & CONTINUUM HELPERS
// ---------------------------------------------------------------------------
function getCurrentLeg(t) {
  return (t.legs && t.legIdx < t.legs.length) ? t.legs[t.legIdx] : null;
}

function isTrainAtStation(t) {
  return t.legProg <= 1e-7;
}

function doesTrainStopAtWithExtra(t, stId, typeId = null, leg = null) {
  const effType = typeId || getActiveTypeId(t, leg);
  if (stId === t.start || stId === t.end) return true;
  if (doesTrainStopAt(effType, stId, t)) return true;
  const tt = getTrainType(effType);
  return !!(tt && tt.canExtraStop && t.extraStop && leg && leg.trackType === 'double');
}

function getActiveTypeId(t, leg = null) {
  const targetLeg = leg || getCurrentLeg(t);
  if (targetLeg) return getLegTypeId(t, targetLeg);
  return t.typeId || 'local';
}

function getLegLineContinuum(leg, prog) {
  if (!leg) return null;
  if (leg.isJunction && leg.sharedSegmentKey) {
    const shared = NETWORK.segmentsByKey[leg.sharedSegmentKey];
    if (shared) {
      const a = NETWORK.getLinePositionMin(shared.from);
      const b = NETWORK.getLinePositionMin(shared.to);
      const contMin = leg.dir === 'down' ? (a + (b - a) * prog) : (b + (a - b) * prog);
      return { lineId: shared.lineId, contMin, startMin: leg.dir === 'down' ? a : b, endMin: leg.dir === 'down' ? b : a };
    }
  }
  const a = NETWORK.getLinePositionMin(leg.fromSt);
  const b = NETWORK.getLinePositionMin(leg.toSt);
  return { lineId: leg.lineId, contMin: a + (b - a) * prog, startMin: a, endMin: b };
}

/**
 * 列車が現在物理的に占有している路線・連続座標（後続列車からの参照用）
 */
function getTrainPhysicalContinuum(t) {
  const leg = getCurrentLeg(t);
  if (isTrainAtStation(t)) {
    const st = getStation(t.currentStationId);
    if (st) {
      return { lineId: st.lineId, contMin: NETWORK.getLinePositionMin(st.id), stationId: st.id };
    }
  }
  if (leg) {
    const info = getLegLineContinuum(leg, t.legProg);
    return {
      lineId: info.lineId,
      contMin: info.contMin,
      stationId: t.legProg < 0.5 ? leg.fromSt : leg.toSt,
    };
  }
  const endSt = getStation(t.end);
  return { lineId: endSt ? endSt.lineId : 'main', contMin: NETWORK.getLinePositionMin(t.end), stationId: t.end };
}

/**
 * 列車が次に進出しようとしている路線・連続座標（自身の閉塞・時隔チェック用）
 */
function getTrainDepartureContinuum(t) {
  const leg = getCurrentLeg(t);
  if (leg) {
    const info = getLegLineContinuum(leg, t.legProg);
    return { lineId: info.lineId, contMin: info.contMin, startMin: info.startMin, endMin: info.endMin, leg };
  }
  return getTrainPhysicalContinuum(t);
}

function getExpectedTimeAtCurrentPos(t) {
  const leg = getCurrentLeg(t);
  if (!leg) {
    return t.schedArr[t.end] !== undefined ? t.schedArr[t.end] : t.depMin;
  }
  const depFrom = t.schedDep[leg.fromSt] !== undefined ? t.schedDep[leg.fromSt] : t.depMin;
  const arrTo = t.schedArr[leg.toSt];
  if (arrTo === undefined) return depFrom;
  return depFrom + t.legProg * (arrTo - depFrom);
}

function canTrackUsageAcceptTrain(trEntry, tOrType = null) {
  if (!trEntry) return false;
  const usage = trEntry.usage || 'both';
  if (usage === 'both') return true;
  if (!tOrType) return usage === 'passenger';
  const isFreight = typeof tOrType === 'string'
    ? (tOrType === 'freight')
    : isFreightTrain(tOrType);
  if (isFreight) return usage === 'freight';
  return usage === 'passenger';
}

function getUsableSidingTrackEntry(stId, dir, tOrType = null) {
  const st = getStation(stId);
  if (!st || !st.layout || !st.layout.tracks || !st.layout.tracks[dir]) return null;
  const lay = st.layout;
  if (lay.centerSiding && Array.isArray(lay.centerSiding.sidingDirs) &&
      !lay.centerSiding.sidingDirs.includes(dir)) {
    return null;
  }
  const dirTracks = lay.tracks[dir];
  const isFreight = tOrType
    ? (typeof tOrType === 'string' ? (tOrType === 'freight') : isFreightTrain(tOrType))
    : false;
  if (isFreight) {
    const fTr = dirTracks.find(tr => tr.role === 'freight_siding' && canTrackUsageAcceptTrain(tr, tOrType));
    if (fTr) return fTr;
    return dirTracks.find(tr => tr.role === 'siding' && tr.usage === 'both') || null;
  }
  return dirTracks.find(tr => tr.role === 'siding' && canTrackUsageAcceptTrain(tr, tOrType)) || null;
}

function hasStationSiding(stId, dir, tOrType = null) {
  return !!getUsableSidingTrackEntry(stId, dir, tOrType);
}

function isCenterSidingBusy(stId, excludeTrainId = null) {
  const st = getStation(stId);
  if (!st || !st.layout || !st.layout.centerSiding || !game || !Array.isArray(game.trains)) return false;
  return game.trains.some(x => {
    if (x.finished || x.id === excludeTrainId || x.state === 'toDepot') return false;
    if (x.state === 'pocket' && x.pocketStId === stId) return true;
    if (x.pendingTurnback && x.pendingTurnback[stId]) return true;
    const assigned = getStationAssignedTrack(x, stId);
    const inCenter = (assigned === 'siding' || assigned === 'freight_siding' || !!(x.sidingPlan && x.sidingPlan[stId]));
    if (!inCenter) return false;
    if (isTrainAtStation(x) && x.currentStationId === stId) return true;
    const xLeg = getCurrentLeg(x);
    if (xLeg && xLeg.toSt === stId && x.legProg >= 0.45) return true;
    if (xLeg && xLeg.fromSt === stId && x.legProg <= 0.16) return true;
    return false;
  });
}

function isSidingOccupiedByTrain(stId, dir, role, excludeTrainId = null) {
  const st = getStation(stId);
  if (!st || !st.layout || !game || !Array.isArray(game.trains)) return false;
  if (st.layout.centerSiding) {
    return isCenterSidingBusy(stId, excludeTrainId);
  }
  return game.trains.some(x => {
    if (x.finished || x.id === excludeTrainId || x.dir !== dir || x.state === 'toDepot') return false;
    if (x.state === 'pocket' && x.pocketStId === stId) return false;
    const assigned = getStationAssignedTrack(x, stId);
    if (assigned !== role) return false;
    if (isTrainAtStation(x) && x.currentStationId === stId) return true;
    const xLeg = getCurrentLeg(x);
    if (xLeg && xLeg.toSt === stId && x.legProg >= 0.45) return true;
    if (xLeg && xLeg.fromSt === stId && x.legProg <= 0.16) return true;
    return false;
  });
}

function isTurnbackExitTrackOccupied(stId, dir, exitRole, excludeTrainId = null) {
  const st = getStation(stId);
  if (!st || !st.layout || !game || !Array.isArray(game.trains)) return false;
  const isQuadLocal = st.layout.kind === 'quad' && exitRole === 'local';
  return game.trains.some(x => {
    if (x.finished || x.id === excludeTrainId || x.dir !== dir || x.state === 'toDepot') return false;
    if (x.state === 'pocket' && x.pocketStId === stId) {
      return x.pocketPhase === 'exiting';
    }
    const assigned = getStationAssignedTrack(x, stId);
    const sameTrack = isQuadLocal
      ? (assigned === 'local' || assigned === 'siding')
      : (assigned === exitRole);
    if (!sameTrack) return false;
    if (isTrainAtStation(x) && x.currentStationId === stId) return true;
    const xLeg = getCurrentLeg(x);
    if (xLeg && xLeg.toSt === stId && x.legProg >= 0.45) return true;
    if (xLeg && xLeg.fromSt === stId && x.legProg <= 0.16) return true;
    return false;
  });
}

function isSidingTrackOccupiedByTurnback(stId, excludeTrainId = null) {
  const st = getStation(stId);
  const tb = st && st.layout && st.layout.turnback;
  if (!tb || !tb.sharesTrackWithSiding || !game || !Array.isArray(game.trains)) return false;
  return game.trains.some(x => {
    if (x.finished || x.id === excludeTrainId || x.state === 'toDepot') return false;
    if (x.state === 'pocket' && x.pocketStId === stId) return true;
    // 折返し出区前のホーム待機・事前進入予約・進入接近中も排他対象
    if (x.pendingTurnback && x.pendingTurnback[stId]) return true;
    if (x.sidingPlan && x.sidingPlan[stId]) {
      if (isTrainAtStation(x) && x.currentStationId === stId) return true;
      const xLeg = getCurrentLeg(x);
      if (xLeg && xLeg.toSt === stId && x.legProg >= 0.35) return true;
      if (xLeg && xLeg.fromSt === stId && x.legProg <= 0.16) return true;
    }
    return false;
  });
}

function isTurnbackTrackFull(stId, excludeTrainId = null) {
  const st = getStation(stId);
  const tb = st && st.layout && st.layout.turnback;
  if (!tb || !game || !Array.isArray(game.trains)) return false;
  const cap = tb.capacity ?? 1;
  let occupied = 0;
  for (const x of game.trains) {
    if (x.finished || x.id === excludeTrainId || x.state === 'toDepot') continue;
    if ((x.state === 'pocket' && x.pocketStId === stId) || (x.pendingTurnback && x.pendingTurnback[stId])) {
      occupied++;
    }
  }
  if (tb.sharesTrackWithSiding) {
    const sidingInUse = game.trains.some(x => {
      if (x.finished || x.id === excludeTrainId || x.state === 'pocket' || x.state === 'toDepot') return false;
      if (x.pendingTurnback && x.pendingTurnback[stId]) return false;
      const inSiding = !!(x.sidingPlan && x.sidingPlan[stId]) || getStationAssignedTrack(x, stId) === 'siding';
      if (!inSiding) return false;
      if (isTrainAtStation(x) && x.currentStationId === stId) return true;
      const xLeg = getCurrentLeg(x);
      if (xLeg && xLeg.toSt === stId && x.legProg >= 0.35) return true;
      if (xLeg && xLeg.fromSt === stId && x.legProg <= 0.16) return true;
      return false;
    });
    if (sidingInUse) occupied++;
  }
  return occupied >= cap;
}

function resolveTurnbackConfigForDir(tbCfg, dir) {
  if (!tbCfg) return null;
  const ov = (tbCfg.dirOverrides && tbCfg.dirOverrides[dir]) || null;
  return {
    tbCfg,
    minDelayMin: (ov && ov.minDelayMin !== undefined) ? ov.minDelayMin : (tbCfg.minDelayMin !== undefined ? tbCfg.minDelayMin : 20),
    allowedTypes: (ov && ov.allowedTypes !== undefined) ? ov.allowedTypes : tbCfg.allowedTypes,
    excludedTypes: (ov && ov.excludedTypes !== undefined) ? ov.excludedTypes : tbCfg.excludedTypes,
    allowNonStopTrains: (ov && ov.allowNonStopTrains !== undefined) ? ov.allowNonStopTrains : !!tbCfg.allowNonStopTrains,
  };
}

function getTrainLineStationIndexFloat(t) {
  if (!t || !NETWORK || !NETWORK.stationLinePos) return null;
  if (isTrainAtStation(t) && t.currentStationId) {
    const pos = NETWORK.stationLinePos[t.currentStationId];
    return pos && pos.lineId === t.lineId ? pos.index : null;
  }
  const leg = getCurrentLeg(t);
  if (!leg) return null;
  const pFrom = NETWORK.stationLinePos[leg.fromSt];
  const pTo = NETWORK.stationLinePos[leg.toSt];
  if (!pFrom || !pTo || pFrom.lineId !== t.lineId || pTo.lineId !== t.lineId) return null;
  return pFrom.index + (pTo.index - pFrom.index) * (t.legProg || 0);
}

function markTrainCompleted(t) {
  if (!t) return;
  t.finished = true;
  if (!game) return;
  if (t.slotId && game.completedSlotIds) game.completedSlotIds.add(t.slotId);
  if (t.isLastTrain && game.completedLastTrains) {
    game.completedLastTrains.add(`${t.lineId}:${t.dir}:${t.end}`);
  }
}

function isEffectivelyLastTrain(t) {
  if (!t) return false;
  if (t.isLastTrain) return true;
  // 同じ方面・同じ終着駅の終電（isLastTrain）が既に先行・完走している快速は実質終電扱い（吹き出しは出さない）
  if (t.typeId !== 'rapid' || !game || !Array.isArray(game.trains)) return false;
  if (game.completedLastTrains && game.completedLastTrains.has(`${t.lineId}:${t.dir}:${t.end}`)) {
    return true;
  }
  const tPos = getTrainLineStationIndexFloat(t);
  if (tPos === null) return false;
  return game.trains.some(other => {
    if (!other || other.id === t.id || !other.isLastTrain) return false;
    if (other.lineId !== t.lineId || other.dir !== t.dir || other.end !== t.end) return false;
    if (other.finished) return true;
    const oPos = getTrainLineStationIndexFloat(other);
    if (oPos === null) return false;
    return t.dir === 'down' ? (oPos > tPos + 0.05) : (oPos < tPos - 0.05);
  });
}

function getTurnbackApproachCrossoverId(t, stId) {
  if (!t || !stId || t.end !== stId) return null;
  const st = getStation(stId);
  const tb = st && st.layout && st.layout.turnback;
  if (!tb || !tb.approachCrossover) return null;
  return tb.approachCrossover[t.dir] || null;
}

function getTurnbackExitCrossoverId(t, stId) {
  if (!t || !stId || t.start !== stId) return null;
  const st = getStation(stId);
  const tb = st && st.layout && st.layout.turnback;
  if (!tb || !tb.exitCrossover) return null;
  return tb.exitCrossover[t.dir] || null;
}

function getTurnbackExitTrackRole(st, dir, preferredRole) {
  const lay = st && st.layout;
  const dirTracks = lay && lay.tracks && lay.tracks[dir];
  if (!Array.isArray(dirTracks) || dirTracks.length === 0) return preferredRole;
  const hasExplicitAttr = dirTracks.some(tr => tr && tr.canExitTurnback !== undefined);
  if (!hasExplicitAttr) return preferredRole;
  const preferred = dirTracks.find(tr => tr && tr.role === preferredRole);
  if (preferred && preferred.canExitTurnback) return preferredRole;
  const allowed = dirTracks.find(tr => tr && tr.canExitTurnback);
  return allowed ? allowed.role : preferredRole;
}

function canTrackEnterTurnback(st, dir, trackRole, trackGroup) {
  const lay = st && st.layout;
  const tb = lay && lay.turnback;
  if (!tb) return false;
  const dirTracks = lay.tracks && lay.tracks[dir];
  if (!Array.isArray(dirTracks) || dirTracks.length === 0) return true;
  const hasExplicitAttr = dirTracks.some(tr => tr && tr.canEnterTurnback !== undefined);
  if (!hasExplicitAttr) return true;
  const matched = dirTracks.find(tr =>
    tr && ((trackGroup && tr.group === trackGroup) || (trackRole && tr.role === trackRole))
  );
  return !!(matched && matched.canEnterTurnback);
}

function findTerminusPocketSlot(t, arrStId) {
  if (!t || !arrStId) return null;
  const st = getStation(arrStId);
  const tb = st && st.layout && st.layout.turnback;
  if (!tb || tb.type !== 'pocket') return null;
  if (!Array.isArray(tb.terminusAutoEnterDirs) || !tb.terminusAutoEnterDirs.includes(t.dir)) return null;
  const pairedSvcId = (tb.terminusReturnServices && t.serviceId) ? tb.terminusReturnServices[t.serviceId] : null;
  if (!pairedSvcId) return null;
  const oppDir = t.dir === 'down' ? 'up' : 'down';
  let slot = findScheduledTurnbackServiceSlot(arrStId, oppDir, pairedSvcId, game.simMin);
  if (!slot) {
    const lateSlot = findScheduledTurnbackServiceSlot(arrStId, oppDir, pairedSvcId, -Infinity, true);
    if (lateSlot) {
      slot = { ...lateSlot, depAtSt: Math.max(lateSlot.depAtSt, game.simMin + 3.0) };
    }
  }
  if (!slot) {
    slot = findNextScheduledOppositeSlot(arrStId, t.dir, t.typeId, game.simMin + 3.0);
  }
  return slot || null;
}

function evaluateTurnbackCandidate(t, stId, nextTypeId, leg, phase) {
  const st = getStation(stId);
  const tbCfg = st && st.layout && st.layout.turnback;
  if (!tbCfg || !canOpenDecisionNow(phase) || stId === t.end) return null;
  if (nextTypeId === 'express' || t.typeId === 'express') return null; // 特急は遅延時の打ち切り判定から全て除外
  if (t.isBranchService || isEffectivelyLastTrain(t) || (t.askedTurnback && t.askedTurnback[stId])) return null;
  if (findCenterSidingReservation(stId, t.id)) return null;
  if (!Array.isArray(tbCfg.dirs) || !tbCfg.dirs.includes(t.dir)) return null;

  const rule = resolveTurnbackConfigForDir(tbCfg, t.dir);
  const nextTT = getTrainType(nextTypeId);
  if (!nextTT || !nextTT.canCarryPassengers) return null;
  // 走行している線路から引き上げ線等へ入れる進路があるか属性で判定
  if (st.layout && st.layout.kind === 'quad') {
    const stCont = NETWORK.getLinePositionMin(stId);
    const effGroup = getEffectiveQuadTrackGroupAtCont(t, stCont, nextTT.trackGroup);
    const effRole = effGroup === 'local' ? 'local' : 'main';
    if (!canTrackEnterTurnback(st, t.dir, effRole, effGroup)) return null;
  } else {
    const assignedRole = getStationAssignedTrack(t, stId);
    if (!canTrackEnterTurnback(st, t.dir, assignedRole, nextTT.trackGroup)) return null;
  }
  if (t.delay < rule.minDelayMin) return null;
  if (Array.isArray(rule.allowedTypes) && !rule.allowedTypes.includes(nextTypeId)) return null;
  if (Array.isArray(rule.excludedTypes) && rule.excludedTypes.includes(nextTypeId)) return null;

  const stopsAtSt = (stId === t.end) || doesTrainStopAt(nextTypeId, stId, t) ||
    (nextTT.canExtraStop && t.extraStop && leg && leg.trackType === 'double');
  if (!stopsAtSt && !rule.allowNonStopTrains) return null;

  // 中線折返し待ち駅：折り返しスジまでの待機時間が25分以上なら判定モーダルを出さない
  if (st.layout && st.layout.centerSiding && tbCfg.type === 'center_siding') {
    const oppSlot = findNextScheduledOppositeSlot(stId, t.dir, t.typeId, game.simMin + 4);
    if (oppSlot && (oppSlot.depAtSt - game.simMin) >= 25) return null;
  }

  return { tbCfg, stopsAtSt, nextTT };
}

function getSectionOpRangeStations(lineId, fromStId, toStId, inclusiveFrom = true) {
  const line = LINES[lineId];
  if (!line || !Array.isArray(line.stations)) return new Set();
  const i1 = line.stations.indexOf(fromStId);
  const i2 = line.stations.indexOf(toStId);
  if (i1 < 0 || i2 < 0) return new Set();
  const lo = Math.min(i1, i2);
  const hi = Math.max(i1, i2);
  const set = new Set();
  for (let i = lo; i <= hi; i++) {
    if (!inclusiveFrom && line.stations[i] === fromStId) continue;
    set.add(line.stations[i]);
  }
  return set;
}

function isLineRangeBlockedByHalt(lineId, stationSet) {
  if (!game || !Array.isArray(game.disruptions) || !stationSet || stationSet.size === 0) return false;
  return game.disruptions.some(d => {
    if (!d || d.status !== 'active' || d.lineId !== lineId) return false;
    if (d.effect && d.effect.mode !== 'halt') return false;
    if (d.effect && Array.isArray(d.effect.trackGroups) && d.effect.trackGroups.length < 2) return false;
    const ids = Array.isArray(d.stationIds) ? d.stationIds : [];
    if (ids.some(sid => stationSet.has(sid))) return true;
    return stationSet.has(d.stationId) || stationSet.has(d.fromSt) || stationSet.has(d.toSt);
  });
}

function isSectionOpReturnSideClear(lineId, tbStId, destStId) {
  const returnSet = getSectionOpRangeStations(lineId, tbStId, destStId, true);
  return !isLineRangeBlockedByHalt(lineId, returnSet);
}

function findTurnbackPocketSectionOpStation(lineId) {
  const line = LINES[lineId];
  if (!line || !Array.isArray(line.stations)) return null;
  for (const stId of line.stations) {
    const st = STATIONS_BY_ID[stId];
    if (st && st.layout && st.layout.sectionOp && st.layout.sectionOp.role === 'turnback_pocket') {
      return stId;
    }
  }
  return null;
}

function hasActivePocketSectionOpHalt(tbStId) {
  const tbSt = getStation(tbStId);
  const secCfg = tbSt && tbSt.layout && tbSt.layout.sectionOp;
  if (!secCfg || secCfg.role !== 'turnback_pocket') return false;
  const line = LINES[secCfg.lineId];
  if (!line || !Array.isArray(line.stations)) return false;
  const idx = line.stations.indexOf(tbStId);
  if (idx < 0) return false;
  const haltSet = new Set();
  const isDown = secCfg.incomingDir === 'down';
  if (isDown) {
    for (let i = idx + 1; i < line.stations.length; i++) haltSet.add(line.stations[i]);
  } else {
    for (let i = 0; i < idx; i++) haltSet.add(line.stations[i]);
  }
  if (!isLineRangeBlockedByHalt(secCfg.lineId, haltSet)) return false;
  // 折返し駅自身の閉塞チェック
  return !isLineRangeBlockedByHalt(secCfg.lineId, new Set([tbStId]));
}

function isPocketReservedByScheduledExpress(tbStId, proposedDepMin) {
  const tbSt = getStation(tbStId);
  const secCfg = tbSt && tbSt.layout && tbSt.layout.sectionOp;
  if (!secCfg || !secCfg.expressReserveServiceId || !game) return false;
  const svcId = secCfg.expressReserveServiceId;
  const leadMin = secCfg.expressReserveLeadMin !== undefined ? secCfg.expressReserveLeadMin : 8.0;

  let estArr = null;
  if (Array.isArray(game.trains)) {
    for (const tr of game.trains) {
      if (!tr || tr.finished || tr.serviceId !== svcId) continue;
      if (tr.state === 'pocket' && tr.pocketStId === tbStId) return true;
      if (tr.schedArr && tr.schedArr[tbStId] !== undefined) {
        const arr = tr.schedArr[tbStId] + (tr.delay || 0);
        const eff = tr.state === 'incident' ? Math.max(arr, game.simMin + 2) : arr;
        if (estArr === null || eff < estArr) estArr = eff;
      } else {
        return true;
      }
    }
  }
  if (estArr === null && Array.isArray(game.delayedEntries)) {
    for (const entry of game.delayedEntries) {
      if (!entry || !entry.tpl || entry.tpl.serviceId !== svcId) continue;
      const baseArr = entry.tpl.schedArr && entry.tpl.schedArr[tbStId];
      if (baseArr !== undefined) {
        const d = Math.max(entry.initDelay || 0, game.simMin - entry.dep);
        const eff = baseArr + d;
        if (estArr === null || eff < estArr) estArr = eff;
      }
    }
  }
  if (estArr === null && Array.isArray(game.timetable)) {
    for (const tpl of game.timetable) {
      if (!tpl || tpl.serviceId !== svcId) continue;
      if (game.spawnedKeys && game.spawnedKeys.has(tpl.slotId)) continue;
      const baseArr = tpl.schedArr && tpl.schedArr[tbStId];
      if (baseArr !== undefined && (estArr === null || baseArr < estArr)) {
        estArr = baseArr;
      }
    }
  }
  if (estArr === null) return false;
  return proposedDepMin > (estArr - leadMin);
}

function findCenterSidingReservation(tbStId, excludeTrainId = null) {
  if (!game || !Array.isArray(game.trains)) return null;
  return game.trains.find(x =>
    x && !x.finished && x.id !== excludeTrainId &&
    x.pendingSectionOpReserve && x.pendingSectionOpReserve.turnbackStId === tbStId
  ) || null;
}

function findPassingPassengerInCenterSiding(tbStId, incomingDir, excludeTrainId = null) {
  if (!game || !Array.isArray(game.trains)) return null;
  return game.trains.find(x => {
    if (!x || x.finished || x.id === excludeTrainId) return false;
    // 打ち切り待機中（折返しスジ待ち）は即時折り返しの対象にしない
    if (x.state === 'pocket' || x.state === 'toDepot') return false;
    if (x.pendingTurnback && x.pendingTurnback[tbStId]) return false;
    if (x.pendingSectionOpReserve || x.askedSectionOpImmediate) return false;
    if (x.dir !== incomingDir || x.isBranchService || isEffectivelyLastTrain(x)) return false;
    const activeType = getActiveTypeId(x);
    if (x.typeId === 'express' || activeType === 'express') return false;
    const tt = getTrainType(activeType);
    if (!tt || !tt.canCarryPassengers) return false;
    if (!isTrainAtStation(x) || x.currentStationId !== tbStId) return false;
    const role = getStationAssignedTrack(x, tbStId);
    return role === 'siding' && (x.isPassing || x.stationHoldForBlock || x.state === 'dwelling' || x.state === 'held');
  }) || null;
}

function hasActiveSectionOpHalt(lineId) {
  if (!game || !Array.isArray(game.disruptions)) return false;
  const line = LINES[lineId];
  if (!line || !Array.isArray(line.stations)) return false;
  // 折返し設備（center_siding / inline_turnback）より手前側の駅群を属性から算出
  const tbStId = line.stations.find(sid => {
    const s = STATIONS_BY_ID[sid];
    return s && s.layout && (
      (s.layout.sectionOp && s.layout.sectionOp.role === 'turnback_center_siding') ||
      (s.layout.sectionOpTrigger && s.layout.sectionOpTrigger.role === 'inline_turnback')
    );
  });
  if (!tbStId) return false;
  const tbSt = STATIONS_BY_ID[tbStId];
  const tbIdx = line.stations.indexOf(tbStId);
  const incomingDir = (tbSt.layout.sectionOp && tbSt.layout.sectionOp.incomingDir) ||
    (tbSt.layout.sectionOpTrigger && tbSt.layout.sectionOpTrigger.incomingDir) || 'up';
  const haltSet = new Set();
  if (incomingDir === 'up') {
    for (let i = 0; i < tbIdx; i++) haltSet.add(line.stations[i]);
  } else {
    for (let i = tbIdx + 1; i < line.stations.length; i++) haltSet.add(line.stations[i]);
  }
  if (!isLineRangeBlockedByHalt(lineId, haltSet)) return false;
  const destStId = (tbSt.layout.sectionOp && tbSt.layout.sectionOp.turnbackDest) ||
    (tbSt.layout.sectionOpTrigger && tbSt.layout.sectionOpTrigger.turnbackDest) || tbStId;
  return isSectionOpReturnSideClear(lineId, tbStId, destStId);
}

function isInlineSectionOpBusy(stId, excludeTrainId = null) {
  if (!game || !Array.isArray(game.trains)) return false;
  return game.trains.some(x => {
    if (x.finished || x.id === excludeTrainId || !x.pendingSectionOpInline) return false;
    return !stId || x.pendingSectionOpInline.stId === stId;
  });
}

function buildSectionOpSlot(stId, oppDir, endStId, depAtSt) {
  const st = getStation(stId);
  const line = st && LINES ? LINES[st.lineId] : null;
  const isBranch = !!(line && line.isBranchLine);
  const fg = (line && line.defaultFleetGroup) ? line.defaultFleetGroup : (typeof getFleetGroup === 'function' ? getFleetGroup({ typeId: 'local', lineId: st ? st.lineId : null, isBranchService: isBranch }) : 'local');
  return {
    depAtSt,
    slotId: null,
    trainNo: null,
    isOrigin: false,
    isSectionOp: true,
    end: endStId,
    destName: null,
    tpl: {
      typeId: 'local',
      start: stId,
      end: endStId,
      dir: oppDir,
      isBranchService: isBranch,
      fleetGroup: fg,
    },
  };
}

function evaluateSectionOpCandidate(t, stId, nextTypeId, phase, options = {}) {
  if (!options.allowWhilePending && !canOpenDecisionNow(phase)) return null;
  if (!t || stId === t.end || isEffectivelyLastTrain(t) || t.askedSectionOp) return null;
  if (nextTypeId === 'express' || t.typeId === 'express') return null; // 特急は対象外
  const nextTT = getTrainType(nextTypeId);
  if (!nextTT || !nextTT.canCarryPassengers) return null;

  const st = getStation(stId);
  if (!st || !st.layout) return null;

  // 引き上げ線折返し型（栗江など）：既存打ち切りより優先、予約機構なし
  const pocketCfg = st.layout.sectionOp;
  if (pocketCfg && pocketCfg.role === 'turnback_pocket') {
    if (t.dir !== pocketCfg.incomingDir || t.isBranchService) return null;
    if (Array.isArray(pocketCfg.allowedTypes) && !pocketCfg.allowedTypes.includes(nextTypeId)) return null;
    if (!hasActivePocketSectionOpHalt(stId)) return null;
    if (!isSectionOpReturnSideClear(pocketCfg.lineId, stId, pocketCfg.turnbackDest)) return null;
    if (isTurnbackTrackFull(stId, t.id)) return null;
    const proposedDep = game.simMin + (pocketCfg.intervalMin || 5.0);
    if (isPocketReservedByScheduledExpress(stId, proposedDep)) return null;
    return {
      role: 'turnback_pocket',
      lineId: pocketCfg.lineId,
      stId,
      turnbackStId: stId,
      destStId: pocketCfg.turnbackDest,
      oppDir: pocketCfg.incomingDir === 'down' ? 'up' : 'down',
      intervalMin: pocketCfg.intervalMin || 5.0,
      busy: false,
    };
  }

  const trig = st.layout.sectionOpTrigger;
  if (!trig) return null;

  // 中線アプローチ型（斗々川 → 女土中線）
  if (trig.role === 'approach_center_siding') {
    const tbSt = getStation(trig.turnbackStId);
    const csCfg = tbSt && tbSt.layout && tbSt.layout.sectionOp;
    if (!csCfg || csCfg.role !== 'turnback_center_siding') return null;
    if (t.dir !== csCfg.incomingDir || t.isBranchService) return null;
    if (t.pendingTurnback && t.pendingTurnback[trig.turnbackStId]) return null;
    if (t.pendingSectionOpReserve) return null;
    // 栗江側と両方成立する不通では栗江を優先（既に進行中の女土区間運転には影響しない）
    const pocketStId = findTurnbackPocketSectionOpStation(csCfg.lineId);
    if (pocketStId && hasActivePocketSectionOpHalt(pocketStId)) return null;
    if (!hasActiveSectionOpHalt(csCfg.lineId)) return null;
    if (!isSectionOpReturnSideClear(csCfg.lineId, trig.turnbackStId, csCfg.turnbackDest)) return null;
    // 予約は1件まで。予約中は後続に判定を出さない。
    if (findCenterSidingReservation(trig.turnbackStId, t.id)) return null;

    // まず中線で待避中の上り旅客列車があれば即時折返しを先に判定する
    const waitingTrain = findPassingPassengerInCenterSiding(trig.turnbackStId, csCfg.incomingDir, t.id);
    if (waitingTrain) {
      return {
        role: 'immediate_center_siding',
        lineId: csCfg.lineId,
        stId: trig.turnbackStId,
        turnbackStId: trig.turnbackStId,
        destStId: csCfg.turnbackDest,
        oppDir: csCfg.incomingDir === 'up' ? 'down' : 'up',
        intervalMin: 0,
        immediateTrain: waitingTrain,
        followUpTrain: t,
        followUpStId: stId,
        busy: false,
      };
    }

    const tbBusy = isTurnbackTrackFull(trig.turnbackStId, t.id);
    if (tbBusy && !t.sectionOpHoldDone) {
      return {
        role: 'hold_center_siding',
        lineId: csCfg.lineId,
        stId,
        turnbackStId: trig.turnbackStId,
        destStId: csCfg.turnbackDest,
        holdMin: csCfg.holdMin || 8.0,
        needHold: true,
      };
    }
    if (tbBusy) {
      const hasTurnbackOccupant = game.trains.some(x => {
        if (!x || x.finished || x.id === t.id || x.state === 'toDepot') return false;
        const isPocketHere = (x.state === 'pocket' && x.pocketStId === trig.turnbackStId);
        const isPendingTbHere = !!(x.pendingTurnback && x.pendingTurnback[trig.turnbackStId]);
        return isPocketHere || isPendingTbHere;
      });
      if (!hasTurnbackOccupant) {
        const sidingStuck = game.trains.some(x => {
          if (!x || x.finished || x.id === t.id || x.state === 'toDepot' || x.state === 'pocket') return false;
          const inSiding = !!(x.sidingPlan && x.sidingPlan[trig.turnbackStId]) || getStationAssignedTrack(x, trig.turnbackStId) === 'siding';
          if (!inSiding) return false;
          return !!(x.stationHoldForBlock || x.state === 'blocked');
        });
        if (sidingStuck) return null;
      }
    }
    return {
      role: tbBusy ? 'reserve_center_siding' : 'turnback_center_siding',
      lineId: csCfg.lineId,
      stId,
      turnbackStId: trig.turnbackStId,
      destStId: csCfg.turnbackDest,
      oppDir: csCfg.incomingDir === 'up' ? 'down' : 'up',
      intervalMin: csCfg.intervalMin || 5.0,
      isReserve: tbBusy,
      busy: false,
      busyLabel: `${tbSt.name}中線使用中`,
    };
  }

  // 単線内折返し型（草南）
  if (trig.role === 'inline_turnback') {
    if (t.dir !== trig.incomingDir) return null;
    if (!hasActiveSectionOpHalt(trig.lineId)) return null;
    return {
      role: 'inline_turnback',
      lineId: trig.lineId,
      stId,
      turnbackStId: trig.turnbackStId,
      destStId: trig.turnbackDest,
      intervalMin: trig.intervalMin || 5.0,
      busy: isInlineSectionOpBusy(trig.turnbackStId || stId, t.id),
      busyLabel: `${st.name}折返し待機中`,
    };
  }
  return null;
}

function executeImmediateCenterSidingTurnback(t, tbStId, destStId, oppDir) {
  if (!t) return false;
  flushTrainDelay(t);
  const actualDep = game.simMin;
  t.dir = oppDir;
  t.typeId = 'local';
  t.type = 'local';
  t.isBranchService = false;
  t.fleetGroup = 'local';
  t.serviceId = null;
  t.via = null;
  t.idSuffix = null;
  t.colorOverride = null;
  t.legTypeOverrides = null;
  t.quadTrackGroupOverride = null;
  t.segmentRunTimes = null;
  t.speedScale = 1.0;
  t.skipStops = null;
  t.mandatoryStops = null;
  t.stopStations = null;
  t.extraDwell = {};
  t.stationDwellOverrides = null;
  t.scheduledSidings = {};
  t.destName = null;
  t.isLastTrain = false;
  t.slotId = `section_op_imm:${t.id}:${Math.round(actualDep * 10)}`;

  const sched = buildTrainSchedule({
    dir: oppDir,
    typeId: 'local',
    start: tbStId,
    end: destStId,
    isBranchService: false,
  }, actualDep);
  t.start = tbStId;
  t.end = destStId;
  t.legs = sched.legs;
  t.legRunTimes = sched.legRunTimes;
  t.legIdx = 0;
  t.legProg = 0;
  t.currentStationId = tbStId;
  t.visitedStations = new Set([tbStId]);
  t.depMin = actualDep;
  t.schedArr = sched.schedArr;
  t.schedDep = sched.schedDep;
  t.delay = 0;
  t.reportedDelay = 0;
  t.dwellLeft = 0;
  t.isPassing = false;
  t.passingTargetId = null;
  t.connYieldAuto = false;
  t.stationHoldForBlock = false;
  t.passWaitElapsed = 0;
  t.sidingPlan = { [tbStId]: true };
  t.decidedSiding = { [tbStId]: true };
  t.stationTracks = { [tbStId]: 'siding' };
  t.decidedTrack = { [tbStId]: true };
  t.askedTurnback = {};
  t.pendingTurnback = {};
  t.askedPassing = {};
  t.askedConn = {};
  t.autoConnDone = {};
  t.askedHeadwaySt = null;
  t.askedExtraStop = {};
  t.extraStop = false;
  t.headwayHoldUntil = 0;
  t.holdHigherForLower = null;
  t.pendingSpecial = null;
  t.quadReroute = null;
  t.askedReroute = {};
  t.connections = [];
  t.yieldOriginHigherId = null;
  t.askedSectionOp = false;
  t.askedSectionOpImmediate = false;
  t.sectionOpHoldUntil = 0;
  t.sectionOpHoldDone = false;
  t.pendingSectionOpReserve = null;
  t.passReleasedStId = null;
  clearManualConnState(t);
  t.state = 'running';
  t._posDirty = true;
  recordStationServicePass(oppDir, tbStId);
  if (game.stats) {
    game.stats.sectionOpCount = (game.stats.sectionOpCount || 0) + 1;
    game.stats.fleetDrift++;
  }
  return true;
}

function promoteCenterSidingReservation(t) {
  const res = t && t.pendingSectionOpReserve;
  if (!res) return false;
  const tbStId = res.turnbackStId;
  const destStId = res.destStId;
  const oppDir = res.oppDir || 'down';
  const intervalMin = res.intervalMin || 5.0;
  const slot = buildSectionOpSlot(tbStId, oppDir, destStId, game.simMin + intervalMin);
  t.end = tbStId;
  t.mandatoryStops = Array.isArray(t.mandatoryStops)
    ? (t.mandatoryStops.includes(tbStId) ? t.mandatoryStops : [...t.mandatoryStops, tbStId])
    : [tbStId];
  t.pendingTurnback = t.pendingTurnback || {};
  t.pendingTurnback[tbStId] = {
    slot,
    isSectionOp: true,
    intervalAfterArrivalMin: intervalMin,
  };
  t.sidingPlan[tbStId] = true;
  t.decidedSiding[tbStId] = true;
  t.passingTargetId = null;
  t.pendingSectionOpReserve = null;
  t.state = 'running';
  if (game.stats) {
    game.stats.sectionOpCount = (game.stats.sectionOpCount || 0) + 1;
    game.stats.fleetDrift++;
  }
  const tbName = getStation(tbStId)?.name || '';
  t.bubble = {
    text: `${tbName}止まり・区間運転`,
    color: '#d97706',
    untilMin: game.simMin + 3,
  };
  return true;
}

function applyInlineSectionOpTurnback(t, stId, depT) {
  flushTrainDelay(t);
  const st = getStation(stId);
  const trig = (st && st.layout && st.layout.sectionOpTrigger) || {};
  const destStId = trig.turnbackDest || stId;
  const line = st && LINES ? LINES[st.lineId] : null;
  const isBranch = !!(line && line.isBranchLine);
  const newDir = (t.dir === 'up') ? 'down' : 'up';
  const fg = (line && line.defaultFleetGroup) ? line.defaultFleetGroup : 'local';
  const destSt = getStation(destStId);
  const destLabel = trig.turnbackDestName || (destSt ? destSt.name : destStId);
  const actualDep = Math.max(game.simMin, depT);
  t.dir = newDir;
  t.typeId = 'local';
  t.type = 'local';
  t.isBranchService = isBranch;
  t.fleetGroup = fg;
  t.serviceId = null;
  t.via = null;
  t.idSuffix = null;
  t.colorOverride = null;
  t.legTypeOverrides = null;
  t.quadTrackGroupOverride = null;
  t.segmentRunTimes = null;
  t.speedScale = 1.0;
  t.skipStops = null;
  t.mandatoryStops = null;
  t.stopStations = null;
  t.extraDwell = {};
  t.stationDwellOverrides = null;
  t.scheduledSidings = {};
  t.destName = null;
  t.isLastTrain = false;
  t.slotId = `section_op:${t.id}:${Math.round(actualDep * 10)}`;

  const sched = buildTrainSchedule({
    dir: newDir,
    typeId: 'local',
    start: stId,
    end: destStId,
    isBranchService: isBranch,
  }, actualDep);
  t.start = stId;
  t.end = destStId;
  t.legs = sched.legs;
  t.legRunTimes = sched.legRunTimes;
  t.legIdx = 0;
  t.legProg = 0;
  t.currentStationId = stId;
  t.visitedStations = new Set([stId]);
  t.depMin = actualDep;
  t.schedArr = sched.schedArr;
  t.schedDep = sched.schedDep;
  t.delay = 0;
  t.reportedDelay = 0;
  t.extraStop = false;
  t.pendingSpecial = null;
  t.activeEventId = null;
  t.activeEventDoneText = '';
  t.specialEndMin = 0;
  t.connWaitEndMin = 0;
  t.yieldOriginHigherId = null;
  t.headwayHoldUntil = 0;
  t.holdHigherForLower = null;
  t.passingTargetId = null;
  t.isPassing = false;
  t.connYieldAuto = false;
  t.stationHoldForBlock = false;
  t.passWaitElapsed = 0;
  t.passReleasedStId = null;
  t.connections = [];
  t.stationTracks = {};
  t.decidedTrack = {};
  t.sidingPlan = {};
  t.decidedSiding = {};
  t.askedTurnback = {};
  t.pendingTurnback = {};
  t.askedPassing = {};
  t.askedConn = {};
  t.autoConnDone = {};
  t.askedHeadwaySt = null;
  t.askedExtraStop = {};
  t.state = 'dwelling';
  t.dwellLeft = Math.max(0.2, actualDep - game.simMin);
  t._posDirty = true;
  t.bubble = {
    text: `折り返し ${destLabel}行`,
    color: trig.turnbackBubbleColor || '#0284c7',
    untilMin: actualDep + 3,
  };
  resetStationWaitChannel(t, stId, 'local');
  recordStationServicePass(newDir, stId);
}

function isDynamicTrackStation(stId, dir) {
  const st = getStation(stId);
  return !!(st && st.layout && st.layout.dynamicTrackAssign && st.layout.dynamicTrackAssign[dir]);
}

function getStationAssignedTrack(t, stId) {
  if (t.stationTracks[stId]) return t.stationTracks[stId];
  const st = getStation(stId);
  if (!st || !st.layout) return 'main';
  const tt = getTrainType(getActiveTypeId(t));
  if (st.layout.kind === 'quad') {
    if (isFreightTrain(t) && t.sidingPlan && t.sidingPlan[stId]) {
      const fEntry = getUsableSidingTrackEntry(stId, t.dir, t);
      if (fEntry) return fEntry.role;
    }
    const stCont = NETWORK.getLinePositionMin(stId);
    const effGroup = getEffectiveQuadTrackGroupAtCont(t, stCont, tt.trackGroup);
    return effGroup === 'local' ? 'siding' : 'main';
  }
  if (st.layout.isTerminus4Track) {
    return tt.trackGroup === 'local' ? 'siding' : 'main';
  }
  if (st.layout.dynamicTrackAssign && st.layout.dynamicTrackAssign[t.dir]) {
    if (isFreightTrain(t)) {
      if (t.sidingPlan && t.sidingPlan[stId]) {
        const fEntry = getUsableSidingTrackEntry(stId, t.dir, t);
        if (fEntry) return fEntry.role;
      }
      return 'main';
    }
    return tt.trackGroup === 'local' ? 'siding' : 'main';
  }
  if (t.sidingPlan[stId]) {
    const usable = getUsableSidingTrackEntry(stId, t.dir, t);
    if (usable) return usable.role;
    if (!isFreightTrain(t)) return 'siding';
  }
  return 'main';
}

function getProximityToStation(t, stId) {
  if (t.currentStationId === stId && isTrainAtStation(t)) return 0;
  const leg = getCurrentLeg(t);
  if (!leg) return Infinity;
  if (leg.fromSt === stId) return t.legProg;
  if (leg.toSt === stId) return 1 - t.legProg;
  return Infinity;
}

function getDefaultTrackRoleForType(typeId) {
  return getTrainType(typeId).trackGroup === 'local' ? 'siding' : 'main';
}

// ---------------------------------------------------------------------------
// STATION WAIT DISSATISFACTION TRACKING (PER LINE & DIRECTION)
// ---------------------------------------------------------------------------
let fullMasterTimetableCache = null;
let fullChannelHeadwayCache = null;

function getBoardingChannelInfo(fromStId, nextStId, dir) {
  const toSt = getStation(nextStId);
  const fromSt = getStation(fromStId);
  const isJunctionHub = !!(fromSt && (fromSt.stationGroup || (Array.isArray(fromSt.transferHubs) && fromSt.transferHubs.length > 0)));
  // 分岐乗換ハブ駅（栗江など）のみ次駅路線で系統を分け、それ以外の途中駅（足山等）は出発駅の路線へ統一
  const lineId = (isJunctionHub && toSt) ? toSt.lineId : (fromSt ? fromSt.lineId : (toSt ? toSt.lineId : 'main'));
  const cid = getCrowdStationId(fromStId);
  const resolvedDir = (dir === 'up') ? 'up' : 'down';
  return {
    key: `${lineId}:${resolvedDir}:${cid}`,
    lineId,
    dir: resolvedDir,
    cid,
  };
}

function collectChannelDepartures(timetable) {
  const depsByKey = {};
  for (const tpl of timetable) {
    const tt = getTrainType(tpl.typeId);
    if (!tt || !tt.canCarryPassengers) continue;
    for (let i = 0; i < tpl.legs.length; i++) {
      const leg = tpl.legs[i];
      if (leg.fromSt === tpl.end) continue;
      const legTypeId = getLegTypeId(tpl, leg);
      const legTT = getTrainType(legTypeId);
      if (!legTT || !legTT.canCarryPassengers) continue;
      if (i > 0 && !doesTrainStopAt(legTypeId, leg.fromSt, tpl)) continue;
      const tDep = tpl.schedDep[leg.fromSt];
      if (tDep === undefined) continue;
      const info = getBoardingChannelInfo(leg.fromSt, leg.toSt, tpl.dir);
      if (!depsByKey[info.key]) depsByKey[info.key] = [];
      depsByKey[info.key].push(tDep);
    }
  }
  return depsByKey;
}

function getFullChannelHeadwaysMap() {
  if (fullChannelHeadwayCache) return fullChannelHeadwayCache;
  if (!fullMasterTimetableCache) {
    fullMasterTimetableCache = buildPhaseTimetable(CONTINUOUS_PHASE);
  }
  const depsByKey = collectChannelDepartures(fullMasterTimetableCache);
  const out = {};
  for (const [key, list] of Object.entries(depsByKey)) {
    list.sort((a, b) => a - b);
    const bandHeadways = {};
    for (const band of TIME_BANDS) {
      const win = list.filter(t => t >= band.startMin - 65 && t < band.endMin + 45);
      const gaps = [];
      for (let i = 1; i < win.length; i++) {
        if (win[i] > band.startMin && win[i - 1] >= band.startMin - 65 && win[i - 1] < band.endMin) {
          const g = win[i] - win[i - 1];
          if (g >= 2.0 && g <= 75) gaps.push(g);
        }
      }
      if (gaps.length > 0) {
        bandHeadways[band.id] = Math.max(8, Math.ceil(Math.max(...gaps)));
      } else {
        const allGaps = [];
        for (let i = 1; i < list.length; i++) {
          const g = list[i] - list[i - 1];
          if (g >= 2.0 && g <= 75) allGaps.push(g);
        }
        const fb = band.nominalHeadwayMin || 15;
        bandHeadways[band.id] = allGaps.length > 0 ? Math.max(8, Math.ceil(allGaps[allGaps.length - 1])) : fb;
      }
    }
    out[key] = bandHeadways;
  }
  fullChannelHeadwayCache = out;
  return out;
}

function initStationWaitChannels(timetable, phase) {
  const hwMaster = getFullChannelHeadwaysMap();
  const startBand = getTimeBandAt(phase.startMin);
  const channels = {};
  const depsByKey = collectChannelDepartures(timetable);

  for (const [key, list] of Object.entries(depsByKey)) {
    list.sort((a, b) => a - b);
    const [lineId, dir, cid] = key.split(':');
    const bandHeadways = hwMaster[key] || {};
    const initH = bandHeadways[startBand.id] || startBand.nominalHeadwayMin || 15;
    let lastPassed = null;
    let firstNext = null;
    for (const d of list) {
      if (d <= phase.startMin) lastPassed = d;
      else if (firstNext === null) firstNext = d;
    }
    const maxInitOffset = initH * 0.45;
    let initResetMin;
    if (lastPassed !== null) {
      initResetMin = lastPassed;
    } else if (firstNext !== null) {
      initResetMin = Math.min(phase.startMin, firstNext - initH);
    } else {
      initResetMin = phase.startMin - maxInitOffset;
    }
    channels[key] = {
      key,
      lineId,
      dir,
      cid,
      bandHeadways,
      schedList: list,
      activeHeadway: initH,
      lastResetMin: initResetMin,
      nextSchedMin: findNextSchedMinAfter(list, initResetMin),
      lastSchedDep: list[list.length - 1],
      extraDissat: 0,
      finished: false,
    };
  }
  return channels;
}

function findNextSchedMinAfter(schedList, refMin) {
  if (!Array.isArray(schedList) || schedList.length === 0) return null;
  const threshold = (refMin !== undefined ? refMin : -Infinity) + 0.5;
  for (let i = 0; i < schedList.length; i++) {
    if (schedList[i] > threshold) return schedList[i];
  }
  return null;
}

function recordLongestWaitGapIfNeeded(ch) {
  if (!game || !game.stats || !ch || ch.finished) return;
  if (ch.nextSchedMin === null || ch.nextSchedMin === undefined) return;
  const overdue = game.simMin - ch.nextSchedMin;
  if (overdue < 11) return;
  const gap = game.simMin - ch.lastResetMin;
  if (gap < 11) return;
  if (!game.stats.longestWaitByLine) {
    game.stats.longestWaitByLine = {};
    const ids = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
    for (const lid of ids) game.stats.longestWaitByLine[lid] = null;
  }
  const reportIds = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
  const lineKey = reportIds.includes(ch.lineId) ? ch.lineId : (reportIds[0] || ch.lineId);
  const cur = game.stats.longestWaitByLine[lineKey];
  const gapRounded = Math.round(gap);
  if (!cur || gap > cur.gapMinRaw) {
    const st = typeof getStation === 'function' ? getStation(ch.cid) : null;
    game.stats.longestWaitByLine[lineKey] = {
      lineId: lineKey,
      stId: ch.cid,
      stName: st ? st.name : ch.cid,
      dir: ch.dir,
      gapMin: gapRounded,
      gapMinRaw: gap,
      overdueMin: Math.round(overdue),
    };
  }
}

function computeWaitDissatisfaction(elapsed, H, extraBump = 0) {
  const safeH = Math.max(8, H || 15);
  const el = Math.max(0, elapsed);
  const base = (el <= safeH)
    ? 25 * (el / safeH)
    : 25 + 75 * ((el - safeH) / safeH);
  return Math.max(0, Math.min(100, base + Math.max(0, extraBump || 0)));
}

function resetStationWaitChannel(tr, stId, typeIdOverride = null) {
  if (!game || !game.stationWaitChannels || !tr || !stId || stId === tr.end) return;
  const activeType = typeIdOverride || tr.typeId;
  const tt = getTrainType(activeType);
  if (!tt || !tt.canCarryPassengers) return;
  const nextLeg = (tr.legs || []).find(l => l.fromSt === stId);
  if (!nextLeg) return;
  const info = getBoardingChannelInfo(stId, nextLeg.toSt, tr.dir);
  const ch = game.stationWaitChannels[info.key];
  if (!ch) return;
  const band = getActiveTimeBand();
  recordLongestWaitGapIfNeeded(ch);
  ch.lastResetMin = game.simMin;
  ch.extraDissat = 0;
  ch.activeHeadway = (ch.bandHeadways && ch.bandHeadways[band.id]) || band.nominalHeadwayMin || ch.activeHeadway || 15;
  if (band.isFinalBand && ch.lastSchedDep !== undefined) {
    const trSched = tr.schedDep && tr.schedDep[stId];
    if (trSched !== undefined && trSched >= ch.lastSchedDep - 0.5) {
      ch.finished = true;
    }
  }
  ch.nextSchedMin = ch.finished ? null : findNextSchedMinAfter(ch.schedList, ch.lastResetMin);
}

function addStationWaitPenalty(stId, tr, amount) {
  if (!game || !game.stationWaitChannels || !tr || !stId || !(amount > 0)) return;
  const nextLeg = (tr.legs || []).find(l => l.fromSt === stId);
  const cid = getCrowdStationId(stId);
  const info = nextLeg
    ? getBoardingChannelInfo(stId, nextLeg.toSt, tr.dir)
    : { key: `${tr.lineId || (getStation(stId)?.lineId || 'main')}:${tr.dir === 'up' ? 'up' : 'down'}:${cid}` };
  const ch = game.stationWaitChannels[info.key];
  if (!ch || ch.finished) return;
  ch.extraDissat = Math.min(100, (ch.extraDissat || 0) + amount);
}

function syncActiveHeadwayForBand(ch, band) {
  if (!ch || !band || ch.finished) return;
  const bandHeadway = (ch.bandHeadways && ch.bandHeadways[band.id]) || band.nominalHeadwayMin;
  if (bandHeadway > (ch.activeHeadway || 0)) {
    ch.activeHeadway = bandHeadway;
  }
}

function getChannelDissatForTrain(tr, stId, typeIdOverride = null) {
  if (!game || !game.stationWaitChannels || !tr || !stId || stId === tr.end) {
    return (game && game.crowds && game.crowds[getCrowdStationId(stId)]) || 0;
  }
  const nextLeg = (tr.legs || []).find(l => l.fromSt === stId);
  if (!nextLeg) return (game.crowds[getCrowdStationId(stId)] || 0);
  const info = getBoardingChannelInfo(stId, nextLeg.toSt, tr.dir);
  const ch = game.stationWaitChannels[info.key];
  if (!ch || ch.finished) return 0;
  syncActiveHeadwayForBand(ch, getActiveTimeBand());
  const elapsed = Math.max(0, game.simMin - ch.lastResetMin);
  return computeWaitDissatisfaction(elapsed, ch.activeHeadway, ch.extraDissat);
}

function doesSlotServeChannel(tpl, ch) {
  if (!tpl || tpl.dir !== ch.dir) return false;
  const tt = getTrainType(tpl.typeId);
  if (!tt || !tt.canCarryPassengers) return false;
  for (let i = 0; i < (tpl.legs || []).length; i++) {
    const leg = tpl.legs[i];
    if (leg.fromSt === tpl.end) continue;
    const legTypeId = getLegTypeId(tpl, leg);
    const legTT = getTrainType(legTypeId);
    if (!legTT || !legTT.canCarryPassengers) continue;
    if (i > 0 && !doesTrainStopAt(legTypeId, leg.fromSt, tpl)) continue;
    const info = getBoardingChannelInfo(leg.fromSt, leg.toSt, tpl.dir);
    if (info.key === ch.key) return true;
  }
  return false;
}

function doesTrainServeChannel(t, ch) {
  if (!t || t.finished) return false;
  const tt = getTrainType(t.typeId);
  if (!tt || !tt.canCarryPassengers) return false;
  if (t.pendingPocketSlot && t.pendingPocketSlot.tpl) {
    return doesSlotServeChannel(t.pendingPocketSlot.tpl, ch);
  }
  if (t.state === 'pocket') {
    if (t.pocketReleaseTpl && Array.isArray(t.pocketReleaseTpl.legs)) return doesSlotServeChannel(t.pocketReleaseTpl, ch);
    if (!t.pocketIsOriginDeparture) {
      if (t.pocketStId && t.pocketReleaseEnd && NETWORK && typeof NETWORK.findRouteLegs === 'function') {
        const legs = NETWORK.findRouteLegs(t.pocketStId, t.pocketReleaseEnd);
        if (Array.isArray(legs)) {
          for (let i = 0; i < legs.length; i++) {
            const leg = legs[i];
            if (leg.fromSt === t.pocketReleaseEnd) continue;
            const info = getBoardingChannelInfo(leg.fromSt, leg.toSt, leg.dir || ch.dir);
            if (info && info.key === ch.key) return true;
          }
        }
      }
      return false;
    }
  }
  if (t.dir !== ch.dir) return false;
  if (!t.legs) return false;
  for (let i = Math.max(0, t.legIdx || 0); i < t.legs.length; i++) {
    const leg = t.legs[i];
    if (leg.fromSt === t.end) continue;
    const legTypeId = getLegTypeId(t, leg);
    const legTT = getTrainType(legTypeId);
    if (!legTT || !legTT.canCarryPassengers) continue;
    if (i > 0 && !doesTrainStopAt(legTypeId, leg.fromSt, t)) continue;
    const info = getBoardingChannelInfo(leg.fromSt, leg.toSt, t.dir);
    if (info.key === ch.key) {
      if (i === (t.legIdx || 0) && t.state === 'running' && (t.legProg || 0) > 0.01) continue;
      return true;
    }
  }
  return false;
}

function hasRemainingServiceForChannel(ch) {
  for (const t of (game.trains || [])) {
    if (doesTrainServeChannel(t, ch)) return true;
  }
  for (const d of (game.delayedEntries || [])) {
    if (doesSlotServeChannel(d.tpl, ch)) return true;
  }
  for (const w of (game.pendingDepartures || [])) {
    if (doesSlotServeChannel(w.tpl, ch)) return true;
  }
  const trig = game.timetableTriggerList || [];
  for (let i = game.timetableCursor || 0; i < trig.length; i++) {
    const tpl = trig[i].tpl;
    if (game.spawnedKeys.has(tpl.slotId)) continue;
    if (doesSlotServeChannel(tpl, ch)) return true;
  }
  return false;
}

function updateStationDissatisfactions() {
  if (!game || !game.stationWaitChannels) return;
  const band = getActiveTimeBand();
  const crowdStIds = getCrowdStationIds();
  const stMax = {};
  for (let i = 0; i < crowdStIds.length; i++) stMax[crowdStIds[i]] = 0;

  const chList = game.stationWaitChannelList || Object.values(game.stationWaitChannels);
  for (let i = 0; i < chList.length; i++) {
    const ch = chList[i];
    if (ch.finished) continue;
    if (band.isFinalBand && ch.lastSchedDep !== undefined && game.simMin > ch.lastSchedDep + 2) {
      if (ch._lastRemainCheckMin === undefined || (game.simMin - ch._lastRemainCheckMin) >= 0.5) {
        ch._lastRemainCheckMin = game.simMin;
        if (!hasRemainingServiceForChannel(ch)) {
          ch.finished = true;
          continue;
        }
      }
    }
    syncActiveHeadwayForBand(ch, band);
    const elapsed = Math.max(0, game.simMin - ch.lastResetMin);
    recordLongestWaitGapIfNeeded(ch);
    const val = computeWaitDissatisfaction(elapsed, ch.activeHeadway, ch.extraDissat);
    if (val > (stMax[ch.cid] || 0)) stMax[ch.cid] = val;
  }

  for (let i = 0; i < crowdStIds.length; i++) {
    const stId = crowdStIds[i];
    game.crowds[stId] = stMax[stId] || 0;
  }
}

// ---------------------------------------------------------------------------
// TRAIN CREATION & TIMETABLE HELPERS
// ---------------------------------------------------------------------------
function createTrain(tpl, depMin, initDelay = 0) {
  const canReuseSched = (tpl.depMin === depMin && tpl.legs && tpl.legRunTimes && tpl.schedArr && tpl.schedDep);
  const sched = canReuseSched ? tpl : buildTrainSchedule(tpl, depMin);
  const t = {
    id: game.nextTrainId++,
    dayIndex: tpl.dayIndex || (game && game.dayIndex) || 1,
    serviceDay: tpl.serviceDay || tpl.dayIndex || (game && game.serviceDay) || 1,
    shiftDay: tpl.shiftDay || tpl.dayIndex || (game && game.shiftDay) || 1,
    dayKind: tpl.dayKind || (game && game.dayKind) || 'normal',
    slotId: tpl.slotId || `${tpl.serviceId || 'custom'}:${depMin}:${Math.random()}`,
    // 追加準備工事（編成と分割併合の入口）: 現行運用では null（分割併合・両数表示は無効）
    consistId: tpl.consistId || null,
    formation: tpl.formation ? { ...tpl.formation } : null,
    parentSlotIds: Array.isArray(tpl.parentSlotIds) ? [...tpl.parentSlotIds] : null,
    childSlotIds: Array.isArray(tpl.childSlotIds) ? [...tpl.childSlotIds] : null,
    trainNo: tpl.trainNo || '0000L',
    // 準備工事（列番表示）: 内部ID（trainNo / slotId）とは独立。現行は null・非表示。
    displayTrainNo: tpl.displayTrainNo || null,
    displayTrainNoBranch: tpl.displayTrainNoBranch || null,
    altDisplayTrainNos: Array.isArray(tpl.altDisplayTrainNos) ? [...tpl.altDisplayTrainNos] : null,
    serviceId: tpl.serviceId || null,
    lineId: tpl.lineId || (getStation(tpl.start) ? getStation(tpl.start).lineId : 'main'),
    dir: tpl.dir,
    typeId: tpl.typeId || tpl.type || 'local',
    type: tpl.typeId || tpl.type || 'local',
    start: tpl.start,
    end: tpl.end,
    via: tpl.via || null,
    destName: tpl.destName || null,
    idSuffix: tpl.idSuffix || null,
    colorOverride: tpl.colorOverride || null,
    fleetGroup: tpl.fleetGroup || null,
    freightGrade: tpl.freightGrade || null,
    subGrade: tpl.subGrade || null,
    speedProfile: tpl.speedProfile || null,
    priority: tpl.priority !== undefined ? tpl.priority : null,
    sundayCancel: !!tpl.sundayCancel,
    lowExternalDelay: !!tpl.lowExternalDelay,
    isBranchService: !!tpl.isBranchService,
    isThroughService: !!tpl.isThroughService,
    legTypeOverrides: tpl.legTypeOverrides || null,
    quadTrackGroupOverride: tpl.quadTrackGroupOverride || null,
    stationDwellOverrides: tpl.stationDwellOverrides ? { ...tpl.stationDwellOverrides } : null,
    extraDwell: tpl.extraDwell ? { ...tpl.extraDwell } : {},
    scheduledSidings: tpl.scheduledSidings ? { ...tpl.scheduledSidings } : {},
    segmentRunTimes: tpl.segmentRunTimes || null,
    speedScale: tpl.speedScale || 1.0,
    skipStops: tpl.skipStops || null,
    mandatoryStops: tpl.mandatoryStops || null,
    stopStations: tpl.stopStations || null,

    depMin,
    localDepMin: Number.isFinite(tpl.localDepMin) ? tpl.localDepMin : depMin,
    legs: sched.legs,
    legRunTimes: sched.legRunTimes,
    legIdx: 0,
    legProg: 0,
    currentStationId: tpl.start,
    visitedStations: new Set([tpl.start]),

    depMin,
    schedArr: sched.schedArr,
    schedDep: sched.schedDep,
    connections: tpl.connections ? tpl.connections.map(c => ({ ...c })) : [],

    delay: initDelay,
    reportedDelay: initDelay,
    state: 'running', // 'running' | 'dwelling' | 'held' | 'blocked' | 'cleaning' | 'patient' | 'connWait' | 'pocket' | 'toDepot'
    dwellLeft: 0,
    isPassing: false,
    extraStop: false,

    // 駅IDキーの汎用マップ（駅番号ハードコードフィールドを全廃）
    stationTracks: {},     // { [stId]: 'main' | 'siding' }
    decidedTrack: {},      // { [stId]: true }
    sidingPlan: tpl.scheduledSidings ? { ...tpl.scheduledSidings } : {}, // { [stId]: true | false }
    decidedSiding: tpl.scheduledSidings
      ? Object.fromEntries(Object.keys(tpl.scheduledSidings).map(k => [k, true]))
      : {}, // { [stId]: true }
    askedTurnback: {},     // { [stId]: true }
    pendingTurnback: {},   // { [stId]: { slot, isExtraTurnbackStop } }
    askedConn: {},         // { [hubStId]: true }
    autoConnDone: {},      // { [hubStId]: true }
    askedPassing: {},      // { [stId]: true }
    askedHeadwaySt: null,
    askedExtraStop: {},
    askedSectionOp: false,
    askedSectionOpImmediate: false,
    sectionOpHoldUntil: 0,
    sectionOpHoldDone: false,
    sectionOpHoldLineId: null,
    pendingSectionOpReserve: null,
    pendingSectionOpInline: null,
    quadReroute: null,
    askedReroute: {},

    passWaitElapsed: 0,
    passingTargetId: null,
    connYieldAuto: false,
    stationHoldForBlock: false,
    holdHigherForLower: null, // { stId, lowerId, elapsed }
    headwayHoldUntil: 0,

    manualConnTargetId: null,
    manualConnFeederSlotId: null,
    manualConnHubSt: null,
    manualConnFeederSt: null,
    manualConnArrivedMin: null,
    manualConnElapsed: 0,
    manualConnIsAuto: false,

    pocketStId: null,
    pocketPhase: null, // 'entering' | 'waiting' | 'exiting'
    pocketProg: 0,
    pocketReleaseMin: 0,
    pocketReleaseSlotId: null,
    pocketReleaseTrainNo: null,
    pocketReleaseDisplayTrainNo: null,
    pocketReleaseDestName: null,
    pocketReleaseEnd: null,
    pocketReleaseIsOrigin: false,
    pocketReleaseTpl: null,
    pocketPts: null,
    pendingPocketSlot: null,

    specialEndMin: 0,
    specialStartDelay: 0,
    specialStName: '',
    activeEventId: null,
    activeEventDoneText: '',
    pendingSpecial: null,
    connWaitEndMin: 0,
    connWaitDoneText: '接続完了・発車',
    yieldOriginHigherId: null,
    isLastTrain: !!tpl.isLastTrain,
    freightHaltHeld: false,
    freightHaltHeldStId: null,
    freightStowTargetStId: null,
    freightHaltReleaseAskedAtMin: -Infinity,
    freightHaltReleasedStId: null,
    bubble: null,
    finished: false,
  };

  // 始発駅の初期番線割当
  const startSt = getStation(t.start);
  if (startSt && startSt.layout && startSt.layout.dynamicTrackAssign && startSt.layout.dynamicTrackAssign[t.dir]) {
    t.stationTracks[t.start] = isFreightTrain(t) ? 'main' : getDefaultTrackRoleForType(t.typeId);
    t.decidedTrack[t.start] = true;
  }

  game.trains.push(t);
  return t;
}

function findNextScheduledOppositeSlot(stId, dir, typeId, minTime) {
  const oppDir = dir === 'down' ? 'up' : 'down';
  const timetable = (game && game.timetable && game.timetable.length > 0)
    ? game.timetable
    : buildPhaseTimetable(getActivePhase());
  const st = getStation(stId);
  const claimedSlots = new Set(game && game.spawnedKeys ? game.spawnedKeys : []);
  if (game && Array.isArray(game.trains)) {
    for (const tr of game.trains) {
      if (tr.finished) continue;
      if (tr.state === 'pocket' && tr.pocketReleaseSlotId) {
        claimedSlots.add(tr.pocketReleaseSlotId);
      }
      if (tr.pendingTurnback) {
        for (const tb of Object.values(tr.pendingTurnback)) {
          if (tb && tb.slot && tb.slot.slotId) {
            claimedSlots.add(tb.slot.slotId);
          }
        }
      }
    }
  }
  let best = null;

  for (const tpl of timetable) {
    if (tpl.isBranchService || tpl.dir !== oppDir || tpl.typeId !== typeId) continue;
    // 他駅始発の終電スジを途中駅折返しへ割り当てると、始発駅からの本物と2列車に増殖するため除外
    if (tpl.isLastTrain && tpl.start !== stId) continue;
    if (tpl.slotId && claimedSlots.has(tpl.slotId)) continue;
    const depAtSt = tpl.schedDep[stId];
    if (depAtSt !== undefined && depAtSt >= minTime) {
      if (!best || depAtSt < best.depAtSt) {
        best = {
          depAtSt,
          slotId: tpl.slotId,
          trainNo: tpl.trainNo,
          isOrigin: tpl.start === stId,
          end: tpl.end,
          destName: tpl.destName || null,
          tpl,
        };
      }
    }
  }
  const defaultTerm = (typeof ACTIVE_SCENARIO !== 'undefined' && ACTIVE_SCENARIO && ACTIVE_SCENARIO.meta && ACTIVE_SCENARIO.meta.defaultTerminusStationId) || (STATIONS_LIST[0] ? STATIONS_LIST[0].id : '');
  const fallbackEnd = st && LINES[st.lineId] ? (oppDir === 'up' ? LINES[st.lineId].stations[0] : LINES[st.lineId].stations[LINES[st.lineId].stations.length - 1]) : defaultTerm;
  return best || { depAtSt: minTime + 10, slotId: null, trainNo: null, isOrigin: false, end: fallbackEnd, destName: null, tpl: null };
}

function findScheduledTurnbackServiceSlot(stId, oppDir, serviceId, minTime, allowPendingDeparture = false) {
  const timetable = (game && game.timetable && game.timetable.length > 0)
    ? game.timetable
    : buildPhaseTimetable(getActivePhase());
  const pendingSlotIds = new Set();
  if (allowPendingDeparture && game && Array.isArray(game.pendingDepartures)) {
    for (const w of game.pendingDepartures) {
      if (w && w.tpl && w.tpl.slotId) pendingSlotIds.add(w.tpl.slotId);
    }
  }
  const claimedSlots = new Set();
  if (game && game.spawnedKeys) {
    for (const sk of game.spawnedKeys) {
      if (!pendingSlotIds.has(sk)) claimedSlots.add(sk);
    }
  }
  if (game && Array.isArray(game.trains)) {
    for (const tr of game.trains) {
      if (tr.finished) continue;
      if (tr.state === 'pocket' && tr.pocketReleaseSlotId) claimedSlots.add(tr.pocketReleaseSlotId);
      if (tr.pendingPocketSlot && tr.pendingPocketSlot.slotId) claimedSlots.add(tr.pendingPocketSlot.slotId);
    }
  }
  let best = null;
  for (const tpl of timetable) {
    if (tpl.dir !== oppDir || tpl.serviceId !== serviceId || tpl.start !== stId) continue;
    if (tpl.slotId && claimedSlots.has(tpl.slotId)) continue;
    const depAtSt = tpl.schedDep[stId];
    if (depAtSt !== undefined && depAtSt >= minTime) {
      if (!best || depAtSt < best.depAtSt) {
        best = {
          depAtSt,
          slotId: tpl.slotId,
          trainNo: tpl.trainNo,
          displayTrainNo: tpl.displayTrainNo || null,
          isOrigin: true,
          end: tpl.end,
          destName: tpl.destName || null,
          tpl,
        };
      }
    }
  }
  return best;
}

function enterTurnbackPocket(t, stId, slot, pocketPhase = 'entering', trackRole = null) {
  flushTrainDelay(t);
  t.dwellLeft = 0;
  t.pendingSpecial = null;
  t.state = 'pocket';
  t.pocketStId = stId;
  t.pocketPhase = pocketPhase;
  t.pocketProg = pocketPhase === 'waiting' ? 1 : 0;
  t.pocketReleaseMin = slot.depAtSt;
  t.pocketReleaseSlotId = slot.slotId;
  t.pocketReleaseTrainNo = slot.trainNo;
  t.pocketReleaseDisplayTrainNo = slot.displayTrainNo || null;
  t.pocketReleaseDestName = slot.destName || null;
  t.pocketReleaseEnd = slot.end;
  t.pocketReleaseIsOrigin = !!slot.isOrigin;
  t.pocketReleaseTpl = slot.tpl || null;
  t.pocketIsSectionOp = !!slot.isSectionOp;
  const role = trackRole || getStationAssignedTrack(t, stId);
  t.pocketPts = getTurnbackPolyline(stId, role, 'enter', t.dir);
  t._posDirty = true;
}

function reserveTurnbackOriginSlot(slot) {
  if (!slot || !slot.isOrigin || !slot.slotId || !game) return;
  game.spawnedKeys.add(slot.slotId);
  if (Array.isArray(game.pendingDepartures)) {
    const pIdx = game.pendingDepartures.findIndex(w => w.tpl && w.tpl.slotId === slot.slotId);
    if (pIdx >= 0) game.pendingDepartures.splice(pIdx, 1);
  }
}

function shouldTerminusEnterDepot(t, stId) {
  const st = getStation(stId);
  return !!(
    st && st.layout && st.layout.turnback &&
    st.layout.turnback.type === 'depot' &&
    Array.isArray(st.layout.turnback.terminusAutoEnterDirs) &&
    st.layout.turnback.terminusAutoEnterDirs.includes(t.dir)
  );
}

// ---------------------------------------------------------------------------
// FLEET TURNBACK POOLS, ORIGIN ENTRY GATE & AUTO-CANCELLATION (ウヤ)
// ---------------------------------------------------------------------------
function ensureFleetPool(stId, fleetGroup) {
  if (!game.fleetPools[stId]) game.fleetPools[stId] = {};
  if (!game.fleetPools[stId][fleetGroup]) game.fleetPools[stId][fleetGroup] = [];
  return game.fleetPools[stId][fleetGroup];
}

function releaseTrainToFleetPool(trainOrTpl, stId) {
  const st = getStation(stId);
  if (!st || !st.fleetPolicy) return;
  const policy = st.fleetPolicy;
  const fg = getFleetGroup(trainOrTpl);
  const pool = ensureFleetPool(stId, fg);
  const hasWaiter = (game.pendingDepartures || []).some(
    w => w.tpl.start === stId && w.fleetGroup === fg
  );
  const prep = hasWaiter
    ? (policy.rushTurnbackMin !== undefined ? policy.rushTurnbackMin : 1.2)
    : (policy.minTurnbackMin !== undefined ? policy.minTurnbackMin : 2.0);
  pool.push({
    readyMin: game.simMin + prep,
    fromTrainNo: trainOrTpl.trainNo || null,
    consistId: trainOrTpl.consistId || null,
    formation: trainOrTpl.formation ? { ...trainOrTpl.formation } : null,
  });
  pool.sort((a, b) => a.readyMin - b.readyMin);
}

function initFleetPoolsForPhase(phase) {
  game.fleetPools = {};
  game.scheduledInjections = new Set();
  game.pendingDepartures = [];

  const master = buildMasterTimetable(false, game ? { includeFreight: !!game.freightEnabled } : {});
  const pairs = new Map(); // "stId|fg" -> { stId, fg }
  for (const s of master) {
    if (s.typeId === 'freight') continue;
    const fg = getFleetGroup(s);
    if (getStation(s.start)?.fleetPolicy && !isExternalOriginSlot(s)) {
      pairs.set(`${s.start}|${fg}`, { stId: s.start, fg });
    }
    if (getStation(s.end)?.fleetPolicy) {
      pairs.set(`${s.end}|${fg}`, { stId: s.end, fg });
    }
  }

  for (const { stId, fg } of pairs.values()) {
    const st = getStation(stId);
    const policy = st.fleetPolicy;
    const minTb = policy.minTurnbackMin !== undefined ? policy.minTurnbackMin : 2.0;

    // 1. フェーズ開始時刻以前の所定到着・出発をシミュレートし、開始時点で駅に待機中の折返し編成数を算出
    const preEvs = [];
    for (const s of master) {
      if (getFleetGroup(s) !== fg) continue;
      if (s.end === stId && s.schedArr[stId] !== undefined) {
        const endArr = s.schedArr[stId];
        const hasDepotEnd = shouldTerminusEnterDepot(s, stId);
        // prePopulatePhase で盤面に配置される（未完了の）列車は除外して二重計上を防ぐ
        const preEndCutoff = hasDepotEnd ? endArr + 2.0 : endArr;
        if (preEndCutoff <= phase.startMin) {
          const finishMin = hasDepotEnd ? endArr + 3.4 : endArr;
          preEvs.push({ t: preEndCutoff, kind: 'arr', readyMin: finishMin + minTb, no: s.trainNo });
        }
      }
      if (s.start === stId && !isExternalOriginSlot(s) && s.depMin < phase.startMin) {
        preEvs.push({ t: s.depMin, kind: 'dep' });
      }
    }
    preEvs.sort((a, b) => a.t - b.t || (a.kind === 'arr' ? -1 : 1));

    const simPool = [];
    for (const ev of preEvs) {
      if (ev.kind === 'arr') {
        simPool.push({ readyMin: ev.readyMin, fromTrainNo: ev.no });
      } else if (simPool.length > 0) {
        simPool.shift();
      }
    }

    // 車庫・留置プール駅は過大な繰越を丸め、reserveStock が設定された駅は予備編成を追加
    const reserve = (policy.reserveStock && policy.reserveStock[fg] !== undefined)
      ? policy.reserveStock[fg]
      : 0;
    let initialPool;
    if (policy.mode === 'depot_pool') {
      const keepCarried = Math.min(simPool.length, 2);
      initialPool = simPool.slice(simPool.length - keepCarried);
    } else {
      initialPool = [...simPool];
    }
    for (let k = 0; k < reserve; k++) {
      initialPool.push({ readyMin: phase.startMin - 10, fromTrainNo: 'DEPOT' });
    }
    game.fleetPools[stId] = game.fleetPools[stId] || {};
    game.fleetPools[stId][fg] = initialPool.sort((a, b) => a.readyMin - b.readyMin);

    // 2. フェーズ開始以降の所定ダイヤ上で構造的に送り込み増発が必要なスジ（例: 夕ラッシュ増発枠）を自動検出
    const futurePool = game.fleetPools[stId][fg].map(x => ({ ...x }));
    const futEvs = [];
    for (const s of game.timetable) {
      if (getFleetGroup(s) !== fg) continue;
      if (s.end === stId && s.schedArr[stId] !== undefined) {
        const endArr = s.schedArr[stId];
        const hasDepotEnd = shouldTerminusEnterDepot(s, stId);
        const preEndCutoff = hasDepotEnd ? endArr + 2.0 : endArr;
        if (preEndCutoff > phase.startMin) {
          const finishMin = hasDepotEnd ? endArr + 3.4 : endArr;
          futEvs.push({ t: finishMin + minTb, kind: 'arr', readyMin: finishMin + minTb });
        }
      }
      if (s.start === stId && !isExternalOriginSlot(s) && s.depMin >= phase.startMin) {
        futEvs.push({ t: s.depMin, kind: 'dep', slotId: s.slotId });
      }
    }
    futEvs.sort((a, b) => a.t - b.t || (a.kind === 'arr' ? -1 : 1));
    for (const ev of futEvs) {
      if (ev.kind === 'arr') {
        futurePool.push({ readyMin: ev.readyMin });
        futurePool.sort((a, b) => a.readyMin - b.readyMin);
      } else {
        const idx = futurePool.findIndex(p => p.readyMin <= ev.t + 0.05);
        if (idx >= 0) {
          futurePool.splice(idx, 1);
        } else {
          game.scheduledInjections.add(ev.slotId);
        }
      }
    }
  }
}

const DEPOT_EXIT_LEAD_MIN = 2.0; // 所定発車の2分前から車庫出庫可否を審査（未指定時既定）
const DEPOT_EXIT_DUR_MIN = 1.5;  // 車庫→ホーム据付の所要分（未指定時既定）

function getDepotConfig(stId) {
  const st = getStation(stId);
  if (st && st.layout && st.layout.turnback && st.layout.turnback.type === 'depot') {
    return st.layout.turnback;
  }
  return null;
}

function getDepotExitLeadMin(stId) {
  const tb = getDepotConfig(stId);
  return (tb && typeof tb.exitLeadMin === 'number') ? tb.exitLeadMin : DEPOT_EXIT_LEAD_MIN;
}

function getDepotExitDurMin(stId) {
  const tb = getDepotConfig(stId);
  return (tb && typeof tb.exitDurMin === 'number') ? tb.exitDurMin : DEPOT_EXIT_DUR_MIN;
}

function shouldOriginUseDepot(tpl) {
  if (!tpl || !tpl.start) return false;
  if (typeof isExternalOriginSlot === 'function' && isExternalOriginSlot(tpl)) return false;
  return !!getDepotConfig(tpl.start);
}

function isFirstLegHaltedByDisruption(tpl) {
  const firstLeg = tpl && tpl.legs && tpl.legs[0];
  if (!firstLeg) return false;
  const tt = getTrainType(tpl.typeId || 'local');
  return game.disruptions.some(d => {
    if (d.status === 'warning') return false;
    if (d.effect && d.effect.mode === 'slow') return false;
    if (d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes(tt.trackGroup)) return false;
    return !!(d.segKeys &&
      (d.segKeys.has(firstLeg.key) || (firstLeg.sharedSegmentKey && d.segKeys.has(firstLeg.sharedSegmentKey))));
  });
}

function hasAvailableFleetForSlot(tpl) {
  if (isExternalOriginSlot(tpl) || game.scheduledInjections.has(tpl.slotId)) return true;
  const st = getStation(tpl.start);
  if (!st || !st.fleetPolicy) return true;
  const fg = getFleetGroup(tpl);
  const pool = ensureFleetPool(tpl.start, fg);
  return pool.some(item => item.readyMin <= game.simMin + 1e-6);
}

/**
 * 車庫からの出庫可否判定（種別不問の物理2線空き確認＋車庫単線/喉元分岐競合回避＋入庫優先）
 */
function evaluateDepotExit(stId, tpl) {
  const tb = getDepotConfig(stId);
  if (!tb) return { ok: false, reason: 'no_depot' };
  if (isStationItselfDisrupted(stId, tpl.typeId)) return { ok: false, reason: 'disrupted' };
  if (isFirstLegHaltedByDisruption(tpl)) return { ok: false, reason: 'first_leg_halted' };

  // 1. 車庫引込線・分岐の単線作業中、またはホーム上で入庫直前の終着列車がいる場合は入庫優先
  const depotLeadBusy = game.trains.some(o => {
    if (o.finished) return false;
    if (o.state === 'toDepot' && o.pocketStId === stId) return true;
    if (o.state === 'pocket' && o.pocketStId === stId && (o.pocketPhase === 'entering' || o.pocketPhase === 'exiting')) return true;
    if (o.end === stId && shouldTerminusEnterDepot(o, stId) && isTrainAtStation(o) && o.currentStationId === stId && o.dwellLeft <= 0.4) {
      return true;
    }
    return false;
  });
  if (depotLeadBusy) return { ok: false, reason: 'depot_lead_busy' };

  const throat = tb.throatGuard || null;
  const dir = tpl.dir;
  let mainBusy = false;
  let sidingBusy = false;

  for (const o of game.trains) {
    if (o.finished || o.dir !== dir || o.state === 'toDepot') continue;
    if (o.state === 'pocket') {
      if (o.pocketStId === stId && o.pocketPhase === 'exiting') {
        const tk = getStationAssignedTrack(o, stId);
        if (tk === 'siding') sidingBusy = true;
        else mainBusy = true;
      }
      continue;
    }

    const oLeg = getCurrentLeg(o);
    // 喉元シーサース分岐の横断干渉を回避（上り進入直前／下り発車直後）
    // 駅停車中・抑止中・貨物側線等の別線に停まっている列車は分岐を横断していないため除外
    const oAtSt = isTrainAtStation(o) && o.currentStationId === stId;
    const oTrackAtSt = oAtSt ? getStationAssignedTrack(o, stId) : null;
    const oHeldAtSideOrStation = oAtSt || o.freightHaltHeld || o.state === 'held' || oTrackAtSt === 'freight_siding';
    if (throat && !oHeldAtSideOrStation) {
      const upProg = typeof throat.upApproachProg === 'number' ? throat.upApproachProg : 0.72;
      const downProg = typeof throat.downDepartProg === 'number' ? throat.downDepartProg : 0.25;
      if (dir === 'up' && oLeg && oLeg.toSt === stId && o.legProg >= upProg) {
        return { ok: false, reason: 'east_throat_inbound' };
      }
      if (dir === 'down' && oLeg && oLeg.fromSt === stId && o.legProg < downProg) {
        return { ok: false, reason: 'east_throat_outbound' };
      }
    }

    const atDepotSt = isTrainAtStation(o) && o.currentStationId === stId;
    const approachingDepotSt = !!(oLeg && oLeg.toSt === stId && o.legProg >= 0.45);
    const proxClose = getProximityToStation(o, stId) <= 0.45;
    if (atDepotSt || approachingDepotSt || proxClose) {
      const tk = getStationAssignedTrack(o, stId);
      if (tk === 'siding') sidingBusy = true;
      else mainBusy = true;
    }
  }

  if (mainBusy && sidingBusy) {
    return { ok: false, reason: 'tracks_full' };
  }
  const pref = getDefaultTrackRoleForType(tpl.typeId);
  const trackRole = pref === 'main'
    ? (!mainBusy ? 'main' : 'siding')
    : (!sidingBusy ? 'siding' : 'main');
  return { ok: true, trackRole };
}

function spawnOriginFromDepot(stId, tpl, dep, trackRole, initProg = 0) {
  const tr = createTrain(tpl, dep, 0);
  tr.stationTracks[stId] = trackRole;
  tr.decidedTrack[stId] = true;
  tr.sidingPlan[stId] = (trackRole === 'siding');

  if (initProg >= 1) {
    tr.visitedStations = new Set([stId]);
    tr.state = 'dwelling';
    tr.dwellLeft = Math.max(0.25, dep - game.simMin);
    tr.delay = Math.max(0, game.simMin - dep);
    tr.reportedDelay = tr.delay;
    resetStationWaitChannel(tr, stId, tpl.typeId);
    if (getTrainType(tpl.typeId).canCarryPassengers) {
      recordStationServicePass(tpl.dir, stId);
    }
    return tr;
  }

  tr.visitedStations = new Set();
  tr.state = 'pocket';
  tr.pocketStId = stId;
  tr.pocketPhase = 'exiting';
  tr.pocketProg = Math.max(0, Math.min(0.99, initProg));
  tr.pocketReleaseMin = dep;
  tr.pocketReleaseSlotId = tpl.slotId;
  tr.pocketReleaseTrainNo = tpl.trainNo;
  tr.pocketReleaseDisplayTrainNo = tpl.displayTrainNo || null;
  tr.pocketReleaseDestName = tpl.destName || null;
  tr.pocketReleaseEnd = tpl.end;
  tr.pocketReleaseIsOrigin = true;
  tr.pocketReleaseTpl = tpl;
  tr.pocketIsOriginDeparture = true;
  tr.pocketPts = getTurnbackPolyline(stId, trackRole, 'exit', tpl.dir);
  tr.delay = Math.max(0, game.simMin - dep);
  tr.reportedDelay = 0;
  return tr;
}

function canStationAcceptDeparture(tpl) {
  const startStId = tpl.start;
  if (isStationItselfDisrupted(startStId, tpl.typeId)) return false;
  if (isFirstLegHaltedByDisruption(tpl)) return false;

  const tt = getTrainType(tpl.typeId);
  const startSt = getStation(startStId);
  const isSingle = startSt && startSt.layout && startSt.layout.kind === 'single';

  // 始発駅の同一線群・同方向ホームに既に滞留列車がいる場合は多重湧きを抑止
  const jammedAtOrigin = game.trains.some(o => {
    if (o.finished || o.state === 'pocket' || o.state === 'toDepot') return false;
    if (o.dir !== tpl.dir) return false;
    const prox = getProximityToStation(o, startStId);
    if (prox >= (isSingle ? 0.15 : 0.12)) return false;
    if (isSingle) return true;
    const oTT = getTrainType(getActiveTypeId(o));
    return oTT.trackGroup === tt.trackGroup;
  });
  return !jammedAtOrigin;
}

function tryConsumeFleetForSlot(tpl) {
  if (isExternalOriginSlot(tpl) || game.scheduledInjections.has(tpl.slotId)) {
    return { ok: true, usedPool: false };
  }
  const st = getStation(tpl.start);
  if (!st || !st.fleetPolicy) {
    return { ok: true, usedPool: false };
  }
  const fg = getFleetGroup(tpl);
  const pool = ensureFleetPool(tpl.start, fg);
  const idx = pool.findIndex(item => item.readyMin <= game.simMin + 1e-6);
  if (idx >= 0) {
    const [entry] = pool.splice(idx, 1);
    return { ok: true, usedPool: true, entry };
  }
  return { ok: false, usedPool: false };
}

function hasAnyPossibleInboundVehicle(stId, fleetGroup, allowPendingRef = true) {
  const pool = game.fleetPools[stId] && game.fleetPools[stId][fleetGroup];
  if (pool && pool.length > 0) return true;

  const activeInbound = game.trains.some(t => {
    if (t.finished || getFleetGroup(t) !== fleetGroup) return false;
    if (t.state === 'toDepot') return t.pocketStId === stId;
    if (t.state === 'pocket') return t.pocketReleaseEnd === stId;
    return t.end === stId;
  });
  if (activeInbound) return true;

  const delayedInbound = (game.delayedEntries || []).some(
    e => e.tpl && e.tpl.end === stId && getFleetGroup(e.tpl) === fleetGroup
  );
  if (delayedInbound) return true;

  const trig = game.timetableTriggerList || [];
  let unspawnedInbound = false;
  for (let i = game.timetableCursor || 0; i < trig.length; i++) {
    const s = trig[i].tpl;
    if (!game.spawnedKeys.has(s.slotId) && s.end === stId && getFleetGroup(s) === fleetGroup) {
      unspawnedInbound = true;
      break;
    }
  }
  if (unspawnedInbound) return true;

  if (allowPendingRef) {
    const pendingInbound = (game.pendingDepartures || []).some(
      w => w.tpl && w.tpl.end === stId && w.fleetGroup === fleetGroup && w.tpl.start !== stId
    );
    if (pendingInbound) return true;
  }
  return false;
}

function cancelScheduledSlot(tpl, reasonText = '車両繰りのため運休') {
  if (!game || !tpl) return;
  game.stats.cancelledCount = (game.stats.cancelledCount || 0) + 1;
  game.stats.lastCancelMin = game.simMin;
  game.stats.lastCancelDir = tpl.dir;
  const startSt = getStation(tpl.start);
  const startName = startSt ? startSt.name : tpl.start;
  const typeName = getTrainType(tpl.typeId).name;
  const destName = getDestName(tpl);
  const trainLabel = tpl.typeId === 'freight' ? '貨物列車' : `${typeName}・${destName}行`;
  const msg = `${startName} ${formatTime(tpl.depMin)}発 ${trainLabel} ${reasonText}`;
  pushRadio(msg, 'danger');
  recordReplayEvent('cancellation', msg, 'danger', tpl.start);
}

function cancelSupersededPendingDepartures(newTpl) {
  if (!game || !Array.isArray(game.pendingDepartures)) return;
  if (newTpl && newTpl.typeId === 'freight') return;
  const fg = getFleetGroup(newTpl);
  for (let i = game.pendingDepartures.length - 1; i >= 0; i--) {
    const w = game.pendingDepartures[i];
    if (w.tpl && w.tpl.typeId === 'freight') continue;
    if (w.tpl.start === newTpl.start && w.tpl.dir === newTpl.dir && w.fleetGroup === fg &&
        newTpl.depMin >= w.dep + 10) {
      game.pendingDepartures.splice(i, 1);
      const reasonText = w.reason === 'external_gate' ? '運行支障のため運休' : '車両繰りのため運休';
      cancelScheduledSlot(w.tpl, reasonText);
    }
  }
}

function spawnTrainWithOriginEvents(tpl, dep, initDelay, originWaitEvents, phase, band, diff, mode, delayReason = null) {
  const tt = getTrainType(tpl.typeId);
  const startSt = getStation(tpl.start);
  const tr = createTrain(tpl, dep, initDelay);
  tr.delay = initDelay;
  tr.reportedDelay = initDelay;
  resetStationWaitChannel(tr, tpl.start, tpl.typeId);
  if (tt.canCarryPassengers) recordStationServicePass(tpl.dir, tpl.start);

  if (initDelay >= 1.0) {
    addCumDelay(initDelay, tr);
    const dInt = Math.round(initDelay);
    const label = delayReason === 'external_gate' ? '進入遅れ' : '折返し遅れ';
    const trainLabel = tpl.typeId === 'freight' ? '貨物列車' : `${tt.name}・${getDestName(tpl)}行`;
    pushRadio(`${startSt.name} ${formatTime(dep)}発 ${trainLabel} ${label} +${dInt}分 発車`, 'warn');
  } else if (tt.canCarryPassengers) {
    // 始発駅での強制待機イベント（洛条終電・舞原終日の他路線接続待ち等）
    for (const ev of originWaitEvents) {
      if (ev.requirePassenger && !tt.canCarryPassengers) continue;
      if (Array.isArray(ev.dirs) && !ev.dirs.includes(tpl.dir)) continue;
      if (Array.isArray(ev.lineIds) && !ev.lineIds.includes(tpl.lineId)) continue;
      if (!NETWORK.isTargetEligibleForEvent(startSt, ev)) continue;
      const nextT = game.eventTimers[ev.id] !== undefined ? game.eventTimers[ev.id] : 0;
      const cutoff = ev.cutoffBeforeEndMin ? (phase.endMin - ev.cutoffBeforeEndMin) : Infinity;
      if (game.simMin < nextT || game.simMin > cutoff) continue;

      const [cdLo, cdHi] = pickPhaseRange(ev.cooldownMin, band.rush, [24, 38]);
      game.eventTimers[ev.id] = game.simMin + randomRange(cdLo, cdHi) * resolveScaleSpec(mode.cooldownScale);
      const sMult = (game.eventSessionMult && game.eventSessionMult[ev.id] !== undefined) ? game.eventSessionMult[ev.id] : 1.0;
      const rate = getEffectiveEventRate(ev, diff, band, sMult);
      if (Math.random() < rate) {
        const [wLo, wHi] = pickPhaseRange(ev.durationMin, band.rush, [3, 8]);
        const durScale = getEventModeDurationScale(ev, mode);
        const waitDur = Math.max(1, Math.round(randomIntRange(wLo, wHi) * durScale));
        tr.state = 'connWait';
        tr.connWaitEndMin = game.simMin + waitDur;
        tr.connWaitDoneText = ev.doneText || '接続完了・発車';
        tr.bubble = { text: ev.bubbleText || ev.label, color: ev.bubbleColor || '#d97706', untilMin: tr.connWaitEndMin + 0.5 };
        recordEventCount(ev.id);
        pushRadio(`${startSt.name} ${ev.label}`, 'warn');
        recordReplayEvent('origin_wait', `${startSt.name} ${ev.label} (${waitDur}分)`, 'warn', startSt.id);
        playSe('alert', 'minor');
        break;
      }
    }
  }
  return tr;
}

// ---------------------------------------------------------------------------
// PHASE INITIALIZATION & TIMETABLE SPAWNER
// ---------------------------------------------------------------------------
function buildTimetableRuntimeIndexes(timetable) {
  const triggerList = timetable.map(tpl => {
    const isDepotOrigin = shouldOriginUseDepot(tpl);
    const triggerMin = isDepotOrigin ? (tpl.depMin - getDepotExitLeadMin(tpl.start)) : tpl.depMin;
    return { tpl, triggerMin, isDepotOrigin };
  });
  triggerList.sort((a, b) => a.triggerMin - b.triggerMin);

  const byGroup = new Map();
  for (const tpl of timetable) {
    const gKey = `${tpl.start}|${tpl.dir}|${getFleetGroup(tpl)}`;
    let list = byGroup.get(gKey);
    if (!list) {
      list = [];
      byGroup.set(gKey, list);
    }
    list.push(tpl);
  }
  const nextSameGroupDepBySlotId = new Map();
  for (const list of byGroup.values()) {
    list.sort((a, b) => a.depMin - b.depMin);
    for (let i = 0; i < list.length; i++) {
      const base = list[i];
      let nextDep = Infinity;
      for (let j = i + 1; j < list.length; j++) {
        if (list[j].slotId !== base.slotId && list[j].depMin >= base.depMin + 10) {
          nextDep = list[j].depMin;
          break;
        }
      }
      nextSameGroupDepBySlotId.set(base.slotId, nextDep);
    }
  }
  return { triggerList, nextSameGroupDepBySlotId };
}

function rebuildTimetableRuntimeIndexes() {
  if (!game || !Array.isArray(game.timetable)) return;
  const idxInfo = buildTimetableRuntimeIndexes(game.timetable);
  game.timetableTriggerList = idxInfo.triggerList;
  game.nextSameGroupDepBySlotId = idxInfo.nextSameGroupDepBySlotId;
  let cur = 0;
  const spawned = game.spawnedKeys;
  while (cur < game.timetableTriggerList.length &&
         spawned && spawned.has(game.timetableTriggerList[cur].tpl.slotId)) {
    cur++;
  }
  game.timetableCursor = cur;
}

function prePopulatePhase(phase) {
  game.timetable = buildPhaseTimetable(phase, {
    includeFreight: game.freightEnabled !== undefined ? !!game.freightEnabled : true,
    difficultyId: game.difficulty,
  });
  const idxInfo = buildTimetableRuntimeIndexes(game.timetable);
  game.timetableTriggerList = idxInfo.triggerList;
  game.timetableCursor = 0;
  game.nextSameGroupDepBySlotId = idxInfo.nextSameGroupDepBySlotId;
  game._lastStepView = null;
  game._lastStepViewSimMin = null;
  game.trains = [];
  game.delayedEntries = [];
  game.pendingDepartures = [];
  game.spawnedKeys = new Set();
  game.judgedKeys = new Set();
  game.completedLastTrains = new Set();
  game.completedSlotIds = new Set();
  game.disruptions = [];
  game.freightHaltActive = false;
  game.freightHaltClearedAtMin = -Infinity;
  game.freightHaltReleasePrompted = false;
  game.freightReleaseMode = null;
  game.crowds = createInitialCrowdMap(0);
  game.stationWaitChannels = initStationWaitChannels(game.timetable, phase);
  game.stationWaitChannelList = Object.values(game.stationWaitChannels);
  game.lastPassMin = createInitialLastPassMap(phase.startMin);
  game.lastHeadwayAskMin = -999;
  game.autoClusterUntil = {};
  game.manualClusterCooldown = {};
  if (game.stats) {
    game.stats.lastTurnbackMin = -999;
    game.stats.lastCancelMin = -999;
    game.stats.freightBusyMajorCount = 0;
  }
  initFleetPoolsForPhase(phase);

  for (const tpl of game.timetable) {
    const dep = tpl.depMin;
    const key = tpl.slotId;
    if (dep >= phase.startMin) {
      // 車庫始発便で開始直後に発車するものは出庫途中または据付済みとして配置
      if (shouldOriginUseDepot(tpl)) {
        const exitLead = getDepotExitLeadMin(tpl.start);
        const exitDur = getDepotExitDurMin(tpl.start);
        if (dep < phase.startMin + exitLead) {
          const gate = evaluateDepotExit(tpl.start, tpl);
          const fleet = gate.ok ? tryConsumeFleetForSlot(tpl) : { ok: false };
          if (gate.ok && fleet.ok) {
            game.spawnedKeys.add(key);
            const elapsed = phase.startMin - (dep - exitLead);
            spawnOriginFromDepot(tpl.start, tpl, dep, gate.trackRole, elapsed / exitDur);
          }
        }
      }
      continue;
    }

    const endArr = tpl.schedArr && tpl.schedArr[tpl.end];
    if (endArr === undefined) {
      game.spawnedKeys.add(key);
      continue;
    }
    const hasDepotEnd = shouldTerminusEnterDepot(tpl, tpl.end);
    const endTime = hasDepotEnd ? endArr + 2.0 : endArr;
    if (phase.startMin >= endTime) {
      game.spawnedKeys.add(key);
      continue;
    }

    game.spawnedKeys.add(key);
    const tr = createTrain(tpl, dep, 0);

    let placed = false;
    for (let i = 0; i < tr.legs.length; i++) {
      const leg = tr.legs[i];
      const fromSt = leg.fromSt;
      const toSt = leg.toSt;
      tr.visitedStations.add(fromSt);

      if (i > 0 && phase.startMin >= tr.schedArr[fromSt] && phase.startMin < tr.schedDep[fromSt]) {
        tr.legIdx = i;
        tr.legProg = 0;
        tr.currentStationId = fromSt;
        tr.dwellLeft = tr.schedDep[fromSt] - phase.startMin;
        tr.state = 'dwelling';
        if (isDynamicTrackStation(fromSt, tr.dir)) {
          if (isFreightTrain(tr)) {
            const fEntry = (tr.sidingPlan && tr.sidingPlan[fromSt]) ? getUsableSidingTrackEntry(fromSt, tr.dir, tr) : null;
            tr.stationTracks[fromSt] = fEntry ? fEntry.role : 'main';
          } else {
            tr.stationTracks[fromSt] = getDefaultTrackRoleForType(tr.typeId);
          }
          tr.decidedTrack[fromSt] = true;
        }
        placed = true;
        break;
      }

      if (phase.startMin >= tr.schedDep[fromSt] && phase.startMin < tr.schedArr[toSt]) {
        const span = tr.schedArr[toSt] - tr.schedDep[fromSt];
        tr.legIdx = i;
        tr.legProg = span > 0 ? Math.max(0, Math.min(0.9999, (phase.startMin - tr.schedDep[fromSt]) / span)) : 0;
        tr.currentStationId = tr.legProg <= 1e-7 ? fromSt : toSt;
        tr.dwellLeft = 0;
        tr.state = 'running';
        if (isDynamicTrackStation(toSt, tr.dir) && tr.legProg >= 0.05) {
          if (isFreightTrain(tr)) {
            const fEntry = (tr.sidingPlan && tr.sidingPlan[toSt]) ? getUsableSidingTrackEntry(toSt, tr.dir, tr) : null;
            tr.stationTracks[toSt] = fEntry ? fEntry.role : 'main';
          } else {
            tr.stationTracks[toSt] = getDefaultTrackRoleForType(tr.typeId);
          }
          tr.decidedTrack[toSt] = true;
        }
        placed = true;
        break;
      }
    }

    if (!placed && hasDepotEnd && phase.startMin >= endArr && phase.startMin < endArr + 2.0) {
      for (const leg of tr.legs) tr.visitedStations.add(leg.toSt);
      tr.legIdx = tr.legs.length;
      tr.legProg = 0;
      tr.currentStationId = tr.end;
      tr.dwellLeft = (endArr + 2.0) - phase.startMin;
      tr.state = 'dwelling';
      if (isDynamicTrackStation(tr.end, tr.dir)) {
        tr.stationTracks[tr.end] = getDefaultTrackRoleForType(tr.typeId);
        tr.decidedTrack[tr.end] = true;
      }
    }
  }
  updateStationDissatisfactions();
}

function isSlotSupersededNow(tpl, depMin) {
  const nextMap = game && game.nextSameGroupDepBySlotId;
  if (nextMap && tpl && nextMap.has(tpl.slotId)) {
    return game.simMin >= nextMap.get(tpl.slotId);
  }
  const fg = getFleetGroup(tpl);
  return game.timetable.some(
    s => s.slotId !== tpl.slotId &&
      s.start === tpl.start && s.dir === tpl.dir && getFleetGroup(s) === fg &&
      s.depMin >= depMin + 10 && game.simMin >= s.depMin
  );
}

function spawnScheduledTrains() {
  const phase = getActivePhase();
  const band = getActiveTimeBand();

  syncMainlineHaltState();
  const mainlineHaltNow = hasActiveMainlineHalt();
  const diff = getDifficultyConfig();
  const mode = getGameModeConfig();
  let extDelayEvents = null;
  let originWaitEvents = null;
  const getExtDelayEvents = () => extDelayEvents || (extDelayEvents = ACCIDENT_EVENTS.filter(ev => ev.category === 'external_delay' && isEventAllowed(ev, band, diff)));
  const getOriginWaitEvents = () => originWaitEvents || (originWaitEvents = ACCIDENT_EVENTS.filter(ev => ev.category === 'origin_wait' && isEventAllowed(ev, band, diff)));

  // 1. 遅延流入キューの発車処理（始発駅・第1区間抑止時は進入待機、次便跨ぎで自動運休／貨物は抑止中エリア外待機）
  if (!game.freightOutsideRelease) {
    game.freightOutsideRelease = {
      down: { streak: 0, nextAllowedMin: -Infinity },
      up: { streak: 0, nextAllowedMin: -Infinity },
    };
  }
  if (mainlineHaltNow) {
    game.freightOutsideRelease.down.streak = 0;
    game.freightOutsideRelease.down.nextAllowedMin = -Infinity;
    game.freightOutsideRelease.up.streak = 0;
    game.freightOutsideRelease.up.nextAllowedMin = -Infinity;
  }
  for (let i = game.delayedEntries.length - 1; i >= 0; i--) {
    const entry = game.delayedEntries[i];
    const isFreightSlot = entry.tpl && entry.tpl.typeId === 'freight';
    if (isFreightSlot && mainlineHaltNow && game.simMin >= entry.dep) {
      entry.heldOutsideHalt = true;
      continue;
    }
    if (game.simMin >= entry.actualSpawnMin) {
      if (isFreightSlot && mainlineHaltNow) {
        entry.heldOutsideHalt = true;
        continue;
      }
      const relDir = entry.tpl && entry.tpl.dir === 'up' ? 'up' : 'down';
      const relState = game.freightOutsideRelease[relDir];
      if (isFreightSlot && entry.heldOutsideHalt && game.simMin < relState.nextAllowedMin) {
        continue;
      }
      if (canStationAcceptDeparture(entry.tpl)) {
        game.delayedEntries.splice(i, 1);
        if (isFreightSlot && entry.heldOutsideHalt) {
          relState.streak++;
          if (relState.streak >= 2) {
            const gaps = [4, 6, 10];
            const gap = gaps[Math.floor(Math.random() * gaps.length)];
            relState.nextAllowedMin = game.simMin + gap;
            relState.streak = 0;
          }
        }
        const realDelay = Math.max(entry.initDelay || 0, game.simMin - entry.dep);
        const tr = createTrain(entry.tpl, entry.dep, realDelay);
        const originName = getStation(entry.tpl.start).name;
        const typeName = getTrainType(entry.tpl.typeId).name;
        const dInt = Math.round(tr.delay);
        const extLabels = (typeof ACTIVE_SCENARIO !== 'undefined' && ACTIVE_SCENARIO && ACTIVE_SCENARIO.meta && ACTIVE_SCENARIO.meta.externalDelayLabels) || {};
        const dirAreaLabel = extLabels[entry.tpl.dir] || (entry.tpl.dir === 'up' ? '以東遅れ' : '以西遅れ');
        const heldBubble = entry.heldOutsideHalt
          ? (dInt >= 1 ? `抑止による +${dInt}分` : '抑止による')
          : `${originName}${dirAreaLabel} +${dInt}分`;
        tr.bubble = {
          text: heldBubble,
          color: getTrainType(entry.tpl.typeId).color,
          untilMin: game.simMin + 8,
        };
        resetStationWaitChannel(tr, entry.tpl.start, entry.tpl.typeId);
        if (getTrainType(entry.tpl.typeId).canCarryPassengers) {
          recordStationServicePass(entry.tpl.dir, entry.tpl.start);
        }
        addCumDelay(realDelay, tr);
        if (entry.eventId) recordEventCount(entry.eventId);
        if (isFreightSlot) {
          const msgTag = entry.heldOutsideHalt ? '抑止による遅延' : '遅延進入';
          pushRadio(`${originName}から貨物列車 ${msgTag} +${Math.round(realDelay)}分 進入`, 'warn');
          recordReplayEvent('external_delay', `${originName}から貨物列車 ${msgTag} +${Math.round(realDelay)}分`, 'warn', entry.tpl.start);
        } else {
          pushRadio(`${originName}から${typeName} +${Math.round(realDelay)}分 進入`, 'warn');
          recordReplayEvent('external_delay', `${originName}から${typeName} +${Math.round(realDelay)}分 遅延進入`, 'warn', entry.tpl.start);
        }
        playSe('alert', 'minor');
      } else if (!isFreightSlot) {
        const superseded = isSlotSupersededNow(entry.tpl, entry.dep);
        if (superseded || (phase.isFinalPhase && game.simMin >= Math.max(phase.endMin, entry.dep + 35))) {
          game.delayedEntries.splice(i, 1);
          cancelScheduledSlot(entry.tpl, '運行支障のため運休');
        }
      }
    }
  }

  // 2. 所定ダイヤの新規発車時刻到達処理（トリガー時刻ソート済みカーソルで償却O(1)走査）
  const trigList = game.timetableTriggerList || [];
  let cursor = game.timetableCursor || 0;
  while (cursor < trigList.length && game.simMin >= trigList[cursor].triggerMin) {
    const item = trigList[cursor++];
    const tpl = item.tpl;
    const dep = tpl.depMin;
    const key = tpl.slotId;
    if (game.spawnedKeys.has(key)) continue;

    game.spawnedKeys.add(key);
    const tt = getTrainType(tpl.typeId);
    const startSt = getStation(tpl.start);

    // 案B：同一駅・同方向・同運用群の先行未発車スジが次便時刻を跨いだ場合は自動運休（ウヤ）整理
    if (game.simMin >= dep) {
      cancelSupersededPendingDepartures(tpl);
    }

    if (item.isDepotOrigin) {
      const gate = evaluateDepotExit(tpl.start, tpl);
      if (gate.ok && tryConsumeFleetForSlot(tpl).ok) {
        spawnOriginFromDepot(tpl.start, tpl, dep, gate.trackRole, 0);
      } else {
        game.pendingDepartures.push({
          tpl,
          dep,
          fleetGroup: getFleetGroup(tpl),
          reason: (!gate.ok && hasAvailableFleetForSlot(tpl)) ? 'depot_gate' : 'turnback',
          queuedAtMin: game.simMin,
        });
      }
      continue;
    }

    // 貨物列車の他エリア遅延および本線全線ストップ中の他エリア抑止
    if (tpl.typeId === 'freight') {
      const busyCnt = game.stats ? (game.stats.freightBusyMajorCount || 0) : 0;
      const fDelay = typeof sampleFreightExternalDelayMin === 'function'
        ? sampleFreightExternalDelayMin(tpl, game.mode, game.difficulty, busyCnt, !!game.isCursedEx, !!game.isCursedEx)
        : 0;
      if (fDelay >= 15 && (!tpl.lowExternalDelay || game.isCursedEx) && game.stats) {
        game.stats.freightBusyMajorCount = busyCnt + 1;
      }
      if (fDelay > 0 || mainlineHaltNow) {
        game.delayedEntries.push({
          tpl,
          dep,
          initDelay: fDelay,
          actualSpawnMin: dep + fDelay,
          eventId: null,
          heldOutsideHalt: mainlineHaltNow,
        });
      } else if (canStationAcceptDeparture(tpl)) {
        spawnTrainWithOriginEvents(tpl, dep, 0, getOriginWaitEvents(), phase, band, diff, mode, null);
      } else {
        game.delayedEntries.push({
          tpl,
          dep,
          initDelay: 0,
          actualSpawnMin: dep + 0.5,
          eventId: null,
          heldOutsideHalt: false,
        });
      }
      continue;
    }

    // 外部路線からの遅延流入（データ駆動: enabled / 難易度 / lineIds / dirs / targetFilter 準拠）
    let delayedByExternal = false;
    if (tt.canBeDelayedExternal) {
      for (const ev of getExtDelayEvents()) {
        if (Array.isArray(ev.dirs) && !ev.dirs.includes(tpl.dir)) continue;
        if (Array.isArray(ev.lineIds) && !ev.lineIds.includes(tpl.lineId)) continue;
        if (!NETWORK.isTargetEligibleForEvent(startSt, ev)) continue;
        const nextT = game.eventTimers[ev.id] !== undefined ? game.eventTimers[ev.id] : 0;
        if (game.simMin < nextT) continue;

        const [cdLo, cdHi] = pickPhaseRange(ev.cooldownMin, band.rush, [30, 46]);
        game.eventTimers[ev.id] = game.simMin + randomRange(cdLo, cdHi) * resolveScaleSpec(mode.cooldownScale);
        const sMult = (game.eventSessionMult && game.eventSessionMult[ev.id] !== undefined) ? game.eventSessionMult[ev.id] : 1.0;
        const rate = getEffectiveEventRate(ev, diff, band, sMult);
        if (Math.random() < rate) {
          const bigDelay = band.rush && Math.random() < (ev.bigDelayRushChance || 0);
          const [dLo, dHi] = bigDelay ? (ev.bigDelayMin || [20, 25]) : (ev.normalDelayMin || [6, 13]);
          const extScale = resolveScaleSpec(mode.externalDelayScale);
          let initDelay = Math.max(1, Math.round(randomIntRange(dLo, dHi) * extScale));
          if (game.isCursedEx) {
            if (bigDelay) {
              initDelay += Math.round(-Math.log(Math.max(1e-6, 1 - Math.random())) * 20);
            } else if (Math.random() < 0.20) {
              initDelay += Math.round(-Math.log(Math.max(1e-6, 1 - Math.random())) * 10);
            }
          }
          game.delayedEntries.push({
            tpl,
            dep,
            initDelay,
            actualSpawnMin: dep + initDelay,
            eventId: ev.id,
          });
          delayedByExternal = true;
          break;
        }
      }
    }
    if (delayedByExternal) continue;

    // 折返し車両プール確認 ＆ 始発駅進入ゲート判定
    if (canStationAcceptDeparture(tpl) && tryConsumeFleetForSlot(tpl).ok) {
      spawnTrainWithOriginEvents(tpl, dep, 0, getOriginWaitEvents(), phase, band, diff, mode, null);
    } else {
      const isExt = isExternalOriginSlot(tpl) || game.scheduledInjections.has(tpl.slotId);
      const hasFleet = isExt || hasAvailableFleetForSlot(tpl);
      const reason = isExt ? 'external_gate' : (hasFleet ? 'stationGate' : 'turnback');
      game.pendingDepartures.push({
        tpl,
        dep,
        fleetGroup: getFleetGroup(tpl),
        reason,
        queuedAtMin: game.simMin,
      });
    }
  }
  game.timetableCursor = cursor;

  // 3. 折返し車両待ち／車庫出庫待ち／進入待ちキューの発車充当 ＆ 車両不足ソフトロック防止
  for (let i = 0; i < game.pendingDepartures.length; ) {
    const w = game.pendingDepartures[i];
    // 後続便の発車時刻を10分以上過ぎた未発車待機便は車両繰り運休（ウヤ）整理
    if (isSlotSupersededNow(w.tpl, w.dep)) {
      game.pendingDepartures.splice(i, 1);
      const reasonText = (w.reason === 'external_gate' || w.reason === 'depot_gate' || w.reason === 'stationGate') ? '運行支障のため運休' : '車両繰りのため運休';
      cancelScheduledSlot(w.tpl, reasonText);
      continue;
    }

    if (shouldOriginUseDepot(w.tpl)) {
      const gate = evaluateDepotExit(w.tpl.start, w.tpl);
      if (gate.ok && tryConsumeFleetForSlot(w.tpl).ok) {
        game.pendingDepartures.splice(i, 1);
        spawnOriginFromDepot(w.tpl.start, w.tpl, w.dep, gate.trackRole, 0);
        continue;
      }
      w.reason = (!gate.ok && hasAvailableFleetForSlot(w.tpl)) ? 'depot_gate' : 'turnback';
    } else if (canStationAcceptDeparture(w.tpl) && tryConsumeFleetForSlot(w.tpl).ok) {
      game.pendingDepartures.splice(i, 1);
      const initDelay = Math.max(0, game.simMin - w.dep);
      spawnTrainWithOriginEvents(w.tpl, w.dep, initDelay, getOriginWaitEvents(), phase, band, diff, mode, w.reason);
      continue;
    } else if (w.reason === 'turnback' && hasAvailableFleetForSlot(w.tpl)) {
      w.reason = 'stationGate';
    }

    // 充当可能な到着見込み列車が完全に途絶えた場合（打ち切り・運休連鎖など）の自動運休セーフティネット
    if (w.reason === 'turnback' && game.simMin >= w.dep + 5.0) {
      const allowPendingRef = (game.simMin < w.dep + 25.0);
      if (!hasAnyPossibleInboundVehicle(w.tpl.start, w.fleetGroup, allowPendingRef)) {
        game.pendingDepartures.splice(i, 1);
        cancelScheduledSlot(w.tpl, '車両不足のため運休');
        continue;
      }
    }
    if ((w.reason === 'external_gate' || w.reason === 'depot_gate' || w.reason === 'stationGate') && phase.isFinalPhase && game.simMin >= Math.max(phase.endMin, w.dep + 35.0)) {
      game.pendingDepartures.splice(i, 1);
      cancelScheduledSlot(w.tpl, '運行支障のため運休');
      continue;
    }
    i++;
  }
}

// ---------------------------------------------------------------------------
// DATA-DRIVEN ACCIDENT / INCIDENT ENGINE
// ---------------------------------------------------------------------------
function activateTrainIncident(target, ev, dur, stId) {
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const typeName = getTrainType(getActiveTypeId(target)).name;
  target.dwellLeft = 0;
  target.state = 'incident';
  target.activeEventId = ev.id;
  target.activeEventDoneText = ev.doneText || `${ev.label}完了`;
  target.specialEndMin = game.simMin + dur;
  target.specialStartDelay = target.delay;
  target.specialStName = stName;
  target.bubble = {
    text: ev.bubbleText || `${ev.label}中`,
    color: ev.bubbleColor || '#d97706',
    untilMin: target.specialEndMin + 0.5,
  };
  recordEventCount(ev.id);
  pushRadio(`${stName} ${typeName} ${ev.bubbleText || ev.label}`, 'warn');
  recordReplayEvent('incident', `${stName} ${typeName} ${ev.label} (${Math.round(dur)}分)`, 'warn', stId);
  playSe('alert', 'minor', { highFreq: !!ev.seHighFreq });
}

function scheduleTrainStopEvent(ev, dur, triggerRate = 1.0) {
  const allowedLines = Array.isArray(ev.lineIds) ? new Set(ev.lineIds) : null;
  const cands = game.trains.filter(t => {
    if (t.finished || t.pendingSpecial || t.state === 'incident') return false;
    if (t.pendingSectionOpInline) return false;
    if (t.freightHaltHeld || t.freightStowTargetStId) return false;
    const tt = getTrainType(getActiveTypeId(t));
    if (ev.requirePassenger !== false && !tt.canCarryPassengers) return false;
    if (ev.allowDwelling ? (t.state !== 'running' && t.state !== 'dwelling') : (t.state !== 'running')) return false;
    if (allowedLines && !allowedLines.has(t.lineId)) return false;
    if (Array.isArray(ev.dirs) && !ev.dirs.includes(t.dir)) return false;
    const leg = getCurrentLeg(t);
    if (!leg) return false;
    const targetStId = isTrainAtStation(t) ? t.currentStationId : leg.toSt;
    if (!targetStId || targetStId === t.start || targetStId === t.end) return false;
    const targetSt = getStation(targetStId);
    if (!targetSt) return false;
    // 乗客扱い・ドア関連トラブル（車内清掃・急病人救護・ドア点検等）は停車駅でのみ発生させる
    if (ev.requirePassenger !== false && !doesTrainStopAt(getActiveTypeId(t), targetStId, t)) return false;
    // 複々線通過駅（是非・瀬萱島等）で優等線が停車する不自然な停止を除外
    if (targetSt.layout && targetSt.layout.kind === 'quad' && Array.isArray(targetSt.stopClasses) && !targetSt.stopClasses.includes('rapid') && tt.trackGroup !== 'local') return false;
    return NETWORK.isTargetEligibleForEvent(targetSt, ev, game.simMin);
  });
  if (cands.length === 0) return false;
  if (Math.random() >= triggerRate) return true;
  const target = cands[Math.floor(Math.random() * cands.length)];
  const leg = getCurrentLeg(target);
  if (isTrainAtStation(target) && target.currentStationId !== target.start && target.currentStationId !== target.end) {
    activateTrainIncident(target, ev, dur, target.currentStationId);
  } else if (leg) {
    target.pendingSpecial = { eventId: ev.id, dur, stId: leg.toSt };
  }
  return true;
}

function formatDisruptionLocation(d) {
  const s1 = getStation(d.fromSt);
  const s2 = getStation(d.toSt);
  if (d.kind === 'station' || d.fromSt === d.toSt) return s1 ? s1.name : '';
  return `${s1 ? s1.name : ''}〜${s2 ? s2.name : ''}`;
}

function pickWeightedItem(items) {
  const total = items.reduce((acc, it) => acc + (it.weight || 1), 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const it of items) {
    r -= (it.weight || 1);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

function isTrainPresentAtStationForEvent(stId, mode) {
  if (!game || !Array.isArray(game.trains)) return false;
  return game.trains.some(t => {
    if (t.finished || t.state === 'pocket' || t.state === 'toDepot') return false;
    if (isTrainAtStation(t) && t.currentStationId === stId) return true;
    if (mode !== 'running') {
      const leg = getCurrentLeg(t);
      if (leg && leg.toSt === stId && t.legProg >= 0.50) return true;
      if (leg && leg.fromSt === stId && t.legProg <= 0.15) return true;
    }
    return false;
  });
}

function isTrainPresentOnSegmentForEvent(seg, mode) {
  if (!game || !Array.isArray(game.trains) || !seg) return false;
  return game.trains.some(t => {
    if (t.finished || t.state === 'pocket' || t.state === 'toDepot') return false;
    const leg = getCurrentLeg(t);
    if (!leg) return false;
    if (!isTrainAtStation(t) && (leg.key === seg.segKey || leg.sharedSegmentKey === seg.segKey)) {
      return true;
    }
    if (mode !== 'running') {
      if (isTrainAtStation(t) && (leg.key === seg.segKey || leg.sharedSegmentKey === seg.segKey)) {
        return true;
      }
      const nextLeg = (t.legs && t.legIdx + 1 < t.legs.length) ? t.legs[t.legIdx + 1] : null;
      if (!isTrainAtStation(t) && t.legProg >= 0.65 && nextLeg &&
          (nextLeg.key === seg.segKey || nextLeg.sharedSegmentKey === seg.segKey)) {
        return true;
      }
    }
    return false;
  });
}

function getLiveCandidatesForDisruption(ev) {
  if (!ev) return [];
  if (ev.targetScope === 'station') {
    const cands = NETWORK.getCandidateStationsForEvent(ev);
    return ev.requireTrainPresence
      ? cands.filter(stId => isTrainPresentAtStationForEvent(stId, ev.requireTrainPresence))
      : cands;
  }
  if (ev.targetScope === 'segment') {
    const cands = NETWORK.getCandidateSegmentsForEvent(ev);
    return ev.requireTrainPresence
      ? cands.filter(seg => isTrainPresentOnSegmentForEvent(seg, ev.requireTrainPresence))
      : cands;
  }
  if (ev.targetScope === 'multi_segment') {
    return NETWORK.getCandidateMultiRangesForEvent(ev);
  }
  return [];
}

const DISRUPTION_GROUPS_LIST = Object.values(DISRUPTION_GROUPS);

function triggerDisruptionEvent(ev, band, preCandidates = null) {
  const mode = getGameModeConfig();
  const diffExCfg = (DIFFICULTIES[game.difficulty] && DIFFICULTIES[game.difficulty].exMode) || null;
  const exTargetGrp = (diffExCfg && diffExCfg.targetGroupId) || 'major';
  let pick = null;
  if (ev.targetScope === 'station') {
    let stations = preCandidates || getLiveCandidatesForDisruption(ev);
    if (game.isCursedEx && ev.disruptionGroup === exTargetGrp) {
      stations = stations.filter(stId => !game.disruptions.some(d => d.kind === 'station' && d.stationId === stId));
    }
    if (stations.length === 0) return false;
    const stId = stations[Math.floor(Math.random() * stations.length)];
    const st = getStation(stId);
    pick = {
      kind: 'station',
      stationId: stId,
      fromSt: stId,
      toSt: stId,
      stationIds: [stId],
      lineId: st.lineId,
      segKey: null,
      segKeys: null,
    };
  } else if (ev.targetScope === 'segment') {
    let segs = preCandidates || getLiveCandidatesForDisruption(ev);
    if (game.isCursedEx && ev.disruptionGroup === exTargetGrp) {
      segs = segs.filter(seg => !game.disruptions.some(d => d.segKey === seg.segKey || (d.segKeys && d.segKeys.has(seg.segKey))));
    }
    if (segs.length === 0) return false;
    const seg = segs[Math.floor(Math.random() * segs.length)];
    pick = {
      kind: 'segment',
      stationId: null,
      fromSt: seg.from,
      toSt: seg.to,
      stationIds: [seg.from, seg.to],
      lineId: seg.lineId,
      segKey: seg.segKey,
      segKeys: new Set([seg.segKey]),
    };
  } else if (ev.targetScope === 'multi_segment') {
    let ranges = preCandidates || getLiveCandidatesForDisruption(ev);
    if (game.isCursedEx && ev.disruptionGroup === exTargetGrp) {
      ranges = ranges.filter(r => !game.disruptions.some(d =>
        (d.kind === 'multi_segment' && d.fromSt === r.fromSt && d.toSt === r.toSt) ||
        (d.segKeys && r.segKeys && r.segKeys.some(k => d.segKeys.has(k)))
      ));
    }
    if (ranges.length === 0) return false;
    const r = ranges[Math.floor(Math.random() * ranges.length)];
    pick = {
      kind: 'multi_segment',
      stationId: null,
      fromSt: r.fromSt,
      toSt: r.toSt,
      stationIds: r.stationIds,
      lineId: r.lineId,
      segKey: null,
      segKeys: new Set(r.segKeys),
    };
  }
  if (!pick) return false;

  const exRainEvId = (diffExCfg && diffExCfg.rainEventId) || null;
  const [dLo, dHi] = pickPhaseRange(ev.durationMin, band.rush, [11, 19]);
  const durScale = getEventModeDurationScale(ev, mode);
  const freightMajorDurScale = (game.freightEnabled && !game.isCursedEx && ev.disruptionGroup === exTargetGrp) ? 0.85 : 1.0;
  const exRainDurScale = (game.isCursedEx && exRainEvId && ev.id === exRainEvId) ? ((diffExCfg && diffExCfg.rainDurScale) || 1.3) : 1.0;
  const dur = Math.max(1, Math.round(randomIntRange(dLo, dHi) * durScale * freightMajorDurScale * exRainDurScale));
  const extendMin = Math.max(1, Math.round((ev.extendMin || 6) * resolveScaleSpec(mode.extendScale) * freightMajorDurScale));

  const eff = ev.effect ? { ...ev.effect } : { mode: 'halt', trackGroups: 'all' };
  let timeMult = 1;
  let resolvedLabel = ev.label;
  if (eff.mode === 'slow') {
    if (Array.isArray(ev.slowTimeMultipliers) && ev.slowTimeMultipliers.length > 0) {
      timeMult = ev.slowTimeMultipliers[Math.floor(Math.random() * ev.slowTimeMultipliers.length)];
      eff.speedMult = 1 / timeMult;
    } else if (eff.speedMult) {
      timeMult = Math.round((1 / eff.speedMult) * 10) / 10;
    } else {
      timeMult = 2;
      eff.speedMult = 0.5;
    }
    if (ev.slowLabels && ev.slowLabels[timeMult]) {
      resolvedLabel = ev.slowLabels[timeMult];
    }
  }

  // 予告フェーズあり（例: 大雨徐行の30分前予告＋50%空振り）
  if (ev.warningLeadMin && ev.warningLeadMin > 0) {
    const trigChance = (game.isCursedEx && exRainEvId && ev.id === exRainEvId)
      ? ((diffExCfg && diffExCfg.rainTriggerChance) || 0.65)
      : (ev.warningTriggerChance !== undefined ? ev.warningTriggerChance : 1.0);
    const dis = {
      eventId: ev.id,
      groupId: ev.disruptionGroup || null,
      label: resolvedLabel,
      warningLabel: ev.warningLabel || `${ev.label}の可能性`,
      status: 'warning',
      warningEndMin: game.simMin + ev.warningLeadMin,
      warningTriggerChance: trigChance,
      pendingDurationMin: dur,
      timeMult,
      effect: eff,
      ...pick,
      actualEndMin: Infinity,
      willExtend: false,
      extendTriggerMin: Infinity,
      extendMin,
      extended: false,
    };
    game.disruptions.push(dis);
    pushRadio(`${formatDisruptionLocation(dis)} ${dis.warningLabel}`, 'warn');
    recordReplayEvent('disruption', `${formatDisruptionLocation(dis)} ${dis.warningLabel}`, 'warn', dis.fromSt);
    playSe('alert', 'minor');
    return true;
  }

  const actualEndMin = game.simMin + dur;
  const willExtend = Math.random() < (ev.extendChance || 0);
  const extendLead = ev.extendLeadMin || 4;
  const dis = {
    eventId: ev.id,
    groupId: ev.disruptionGroup || null,
    label: resolvedLabel,
    warningLabel: null,
    status: 'active',
    timeMult,
    effect: eff,
    ...pick,
    actualEndMin,
    willExtend,
    extendChance: ev.extendChance || 0,
    extendLeadMin: extendLead,
    extendTriggerMin: actualEndMin - extendLead,
    extendMin,
    extended: false,
  };
  game.disruptions.push(dis);
  recordEventCount(ev.id);
  pushRadio(`${formatDisruptionLocation(dis)} ${dis.label}中`, dis.effect.mode === 'slow' ? 'warn' : 'danger');
  recordReplayEvent('disruption', `${formatDisruptionLocation(dis)} ${dis.label} (${Math.round(dur)}分)`, dis.effect.mode === 'slow' ? 'warn' : 'danger', dis.fromSt);
  playSe('alert', 'major');
  return true;
}

function updateEvents() {
  const phase = getActivePhase();
  const band = getActiveTimeBand();

  syncMainlineHaltState();
  const mainlineHaltNow = hasActiveMainlineHalt();
  const diff = getDifficultyConfig();
  const mode = getGameModeConfig();
  const allowNewEvents = !(phase.isFinalPhase && game.simMin >= phase.endMin);

  if (allowNewEvents) {
    // 1. 単独列車トラブル（train_stop カテゴリの全有効・難易度適合イベントを汎用処理）
    for (const ev of ACCIDENT_EVENTS) {
      const nextT = game.eventTimers[ev.id];
      if (nextT === undefined || game.simMin < nextT) continue;
      if (ev.category !== 'train_stop' || !isEventAllowed(ev, band, diff, !!game.isCursedEx)) continue;
      if (Array.isArray(ev.activeMinRange) && (game.simMin < ev.activeMinRange[0] || game.simMin >= ev.activeMinRange[1])) continue;

      const [dLo, dHi] = pickPhaseRange(ev.durationMin, band.rush, [4, 9]);
      const durScale = getEventModeDurationScale(ev, mode);
      const dur = Math.max(1, Math.round(randomIntRange(dLo, dHi) * durScale));
      const sMult = (game.eventSessionMult && game.eventSessionMult[ev.id] !== undefined) ? game.eventSessionMult[ev.id] : 1.0;
      const rate = getEffectiveEventRate(ev, diff, band, sMult);
      if (scheduleTrainStopEvent(ev, dur, rate)) {
        const [cdLo, cdHi] = pickPhaseRange(ev.cooldownMin, band.rush, [48, 78]);
        game.eventTimers[ev.id] = game.simMin + randomRange(cdLo, cdHi) * resolveScaleSpec(mode.cooldownScale);
      } else {
        game.eventTimers[ev.id] = game.simMin + (ev.retryMin || 8);
      }
    }

    // 2. グループ化された駅・区間トラブル（DISRUPTION_GROUPS 単位で難易度・重み抽選）
    for (const grp of DISRUPTION_GROUPS_LIST) {
      const timerKey = `group:${grp.id}`;
      const nextT = game.eventTimers[timerKey] !== undefined ? game.eventTimers[timerKey] : Infinity;
      if (game.simMin < nextT) continue;
      let activeInGroup = 0;
      for (const d of game.disruptions) {
        if (d.groupId === grp.id) activeInGroup++;
      }
      const diffExCfg = (DIFFICULTIES[game.difficulty] && DIFFICULTIES[game.difficulty].exMode) || null;
      const exTargetGrp = (diffExCfg && diffExCfg.targetGroupId) || 'major';
      const maxActiveGrp = (game.isCursedEx && grp.id === exTargetGrp) ? ((diffExCfg && diffExCfg.maxActiveGroup) || 2) : (grp.maxActive || 1);
      if (activeInGroup >= maxActiveGrp) continue;

      const grpCd = (game.isCursedEx && grp.id === exTargetGrp)
        ? { normal: (diffExCfg && diffExCfg.groupCooldownNormal) || [55, 95], rush: grp.cooldownMin.rush }
        : grp.cooldownMin;
      const [cdLo, cdHi] = pickPhaseRange(grpCd, band.rush, [75, 105]);
      const freightMajorCdScale = (game.freightEnabled && !game.isCursedEx && grp.id === exTargetGrp) ? 1.15 : 1.0;
      game.eventTimers[timerKey] = game.simMin + randomRange(cdLo, cdHi) * resolveScaleSpec(mode.cooldownScale) * freightMajorCdScale;

      const rate = diff[grp.rateKey || 'incidentRate'] !== undefined ? diff[grp.rateKey || 'incidentRate'] : diff.incidentRate;
      if (Math.random() >= rate) continue;

      const candidateMap = new Map();
      const eligibleEvents = ACCIDENT_EVENTS.filter(ev => {
        if (ev.category !== 'disruption' || ev.disruptionGroup !== grp.id) return false;
        if (!isEventAllowed(ev, band, diff, !!game.isCursedEx)) return false;
        const cands = getLiveCandidatesForDisruption(ev);
        if (cands.length > 0) {
          candidateMap.set(ev.id, cands);
          return true;
        }
        return false;
      });
      const chosen = pickWeightedItem(eligibleEvents);
      if (chosen) triggerDisruptionEvent(chosen, band, candidateMap.get(chosen.id) || null);
    }

    // 3. 単独枠の駅・区間トラブル（大雨徐行など disruptionGroup 未指定のイベント）
    for (const ev of ACCIDENT_EVENTS) {
      const nextT = game.eventTimers[ev.id];
      if (nextT === undefined || game.simMin < nextT) continue;
      if (ev.category !== 'disruption' || ev.disruptionGroup || !isEventAllowed(ev, band, diff, !!game.isCursedEx)) continue;
      let activeSame = 0;
      for (const d of game.disruptions) {
        if (d.eventId === ev.id) activeSame++;
      }
      if (activeSame >= (ev.maxActive || 1)) continue;

      const [cdLo, cdHi] = pickPhaseRange(ev.cooldownMin, band.rush, [60, 90]);
      game.eventTimers[ev.id] = game.simMin + randomRange(cdLo, cdHi) * resolveScaleSpec(mode.cooldownScale);
      const sMult = (game.eventSessionMult && game.eventSessionMult[ev.id] !== undefined) ? game.eventSessionMult[ev.id] : 1.0;
      const rate = getEffectiveEventRate(ev, diff, band, sMult);
      if (Math.random() < rate) triggerDisruptionEvent(ev, band);
    }
  }

  // 4. 発生中の駅・区間トラブルの予告遷移・延長・運転再開処理
  for (let i = game.disruptions.length - 1; i >= 0; i--) {
    const d = game.disruptions[i];

    // 予告フェーズ（例: 雨規制の可能性 → 30分後に50%で本規制 / 50%で解除）
    if (d.status === 'warning') {
      if (game.simMin >= d.warningEndMin) {
        if (allowNewEvents && Math.random() < d.warningTriggerChance) {
          d.status = 'active';
          d.actualEndMin = game.simMin + d.pendingDurationMin;
          recordEventCount(d.eventId);
          pushRadio(`${formatDisruptionLocation(d)} ${d.label}開始`, 'warn');
          recordReplayEvent('disruption', `${formatDisruptionLocation(d)} ${d.label}開始`, 'warn', d.fromSt);
          playSe('alert', 'start');
        } else {
          const evDef = (typeof getAccidentEvent === 'function') ? getAccidentEvent(d.eventId) : null;
          const missStatKey = (evDef && evDef.warningMissStatKey) || 'rainWarningMissCount';
          const missMsg = (evDef && evDef.warningMissMsg) || '規制見送り';
          if (game.stats && missStatKey) {
            game.stats[missStatKey] = (game.stats[missStatKey] || 0) + 1;
          }
          pushRadio(`${formatDisruptionLocation(d)} ${missMsg}`, 'ok');
          recordReplayEvent('disruption', `${formatDisruptionLocation(d)} ${missMsg}`, 'ok', d.fromSt);
          game.disruptions.splice(i, 1);
        }
      }
      continue;
    }

    if (!d.extended && d.willExtend && game.simMin >= d.extendTriggerMin) {
      if (game.isCursedEx) {
        d.actualEndMin += (d.extendMin || 6);
        d.willExtend = Math.random() < (d.extendChance || 0);
        d.extendTriggerMin = d.actualEndMin - (d.extendLeadMin || 4);
        d.extendedCount = (d.extendedCount || 0) + 1;
      } else {
        d.extended = true;
        d.actualEndMin += (d.extendMin || 6);
      }
      pushRadio(`${formatDisruptionLocation(d)} 再点検のため確認延長`, 'danger');
      recordReplayEvent('disruption', `${formatDisruptionLocation(d)} ${d.label} 確認延長`, 'danger', d.fromSt);
    }
    if (game.simMin >= d.actualEndMin) {
      const doneMsg = (d.effect && d.effect.mode === 'slow') ? '規制解除・通常運転再開' : '確認終了・運転再開';
      pushRadio(`${formatDisruptionLocation(d)} ${doneMsg}`, 'ok');
      recordReplayEvent('disruption', `${formatDisruptionLocation(d)} ${doneMsg}`, 'ok', d.fromSt);
      playSe('recovery');
      game.disruptions.splice(i, 1);
    }
  }
}

function resolveDisruptionTrackGroup(typeIdOrTrain) {
  if (!typeIdOrTrain) return null;
  if (typeof typeIdOrTrain === 'string') {
    return getTrainType(typeIdOrTrain).trackGroup;
  }
  return typeof getEffectiveQuadTrackGroup === 'function'
    ? getEffectiveQuadTrackGroup(typeIdOrTrain)
    : getTrainType(getActiveTypeId(typeIdOrTrain)).trackGroup;
}

function isStationItselfDisrupted(stId, typeIdOrTrain = null) {
  const trackGroup = resolveDisruptionTrackGroup(typeIdOrTrain);
  return game.disruptions.some(d => {
    if (d.status === 'warning') return false;
    if (d.effect && d.effect.mode === 'slow') return false;
    if (trackGroup && d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes(trackGroup)) {
      return false;
    }
    if (d.kind === 'station') return d.stationId === stId;
    if (d.kind === 'multi_segment' && Array.isArray(d.stationIds) && d.stationIds.includes(stId)) {
      return d.fromSt !== stId && d.toSt !== stId;
    }
    return false;
  });
}

function isStationDisrupted(stId, typeIdOrTrain = null) {
  const trackGroup = resolveDisruptionTrackGroup(typeIdOrTrain);
  return game.disruptions.some(d => {
    if (d.status === 'warning') return false;
    if (d.effect && d.effect.mode === 'slow') return false;
    if (trackGroup && d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes(trackGroup)) {
      return false;
    }
    return d.fromSt === stId || d.toSt === stId || d.stationId === stId ||
      (Array.isArray(d.stationIds) && d.stationIds.includes(stId));
  });
}

function doesDisruptionAffectTrain(d, t) {
  if (d.status === 'warning') return false;
    if (d.effect && Array.isArray(d.effect.trackGroups)) {
    const grp = typeof getEffectiveQuadTrackGroup === 'function'
      ? getEffectiveQuadTrackGroup(t)
      : getTrainType(getActiveTypeId(t)).trackGroup;
    if (!d.effect.trackGroups.includes(grp)) return false;
  }
  const leg = getCurrentLeg(t);
  if (d.kind === 'station') {
    if (isTrainAtStation(t) && t.currentStationId === d.stationId) return true;
    if (leg && leg.toSt === d.stationId && t.legProg >= 0.88) return true;
    if (leg && leg.fromSt === d.stationId && t.legProg <= 0.05) return true;
  } else if (d.kind === 'segment') {
    if (leg && (leg.key === d.segKey || (leg.sharedSegmentKey && leg.sharedSegmentKey === d.segKey))) return true;
    if (leg && leg.trackType !== 'single' &&
        ((t.dir === 'down' && leg.toSt === d.fromSt && t.legProg >= 0.88) ||
         (t.dir === 'up' && leg.toSt === d.toSt && t.legProg >= 0.88))) {
      return true;
    }
  } else if (d.kind === 'multi_segment' && d.segKeys) {
    if (leg && (d.segKeys.has(leg.key) || (leg.sharedSegmentKey && d.segKeys.has(leg.sharedSegmentKey)))) {
      return true;
    }
  }
  return false;
}

function getBlockingDisruptionForTrain(t) {
  for (const d of game.disruptions) {
    if (d.effect && d.effect.mode === 'slow') continue;
    if (doesDisruptionAffectTrain(d, t)) return d;
  }
  return null;
}

function isTrainStoppedForDisruption(tr) {
  if (!tr || tr.finished) return false;
  if (tr.state === 'blocked' || tr.state === 'incident' || tr.state === 'junctionWait') return true;
  if (tr.freightHaltHeld || tr.stationHoldForBlock) return true;
  return !!getBlockingDisruptionForTrain(tr);
}

function getSlowDisruptionForTrain(t) {
  for (const d of game.disruptions) {
    if (!d.effect || d.effect.mode !== 'slow') continue;
    if (doesDisruptionAffectTrain(d, t)) return d;
  }
  return null;
}

function syncMainlineHaltState() {
  if (!game) return false;
  const mainlineHaltNow = hasActiveMainlineHalt();
  if (mainlineHaltNow) {
    if (!game.freightHaltActive) {
      game.freightHaltActive = true;
      game.freightHaltClearedAtMin = -Infinity;
      game.freightHaltReleasePrompted = false;
      game.freightReleaseMode = null;
      for (const tr of game.trains) {
        if (!tr.finished && isFreightTrain(tr)) {
          tr.freightHaltReleaseAskedAtMin = -Infinity;
        }
      }
    }
  } else if (game.freightHaltActive) {
    game.freightHaltActive = false;
    const anyHeldFreight = game.trains.some(x => !x.finished && x.freightHaltHeld);
    game.freightHaltClearedAtMin = anyHeldFreight ? game.simMin : -Infinity;
    game.freightHaltReleasePrompted = false;
    game.freightReleaseMode = null;
    for (const tr of game.trains) {
      if (!tr.finished && tr.freightStowTargetStId && !tr.freightHaltHeld) {
        const stClear = tr.freightStowTargetStId;
        tr.freightStowTargetStId = null;
        const trLeg = getCurrentLeg(tr);
        const alreadyEnteringOrAt = (isTrainAtStation(tr) && tr.currentStationId === stClear) ||
          (trLeg && trLeg.toSt === stClear && tr.legProg >= 0.65);
        if (!(tr.scheduledSidings && tr.scheduledSidings[stClear])) {
          if (!alreadyEnteringOrAt) {
            tr.sidingPlan[stClear] = false;
            if (tr.stationTracks && tr.stationTracks[stClear]) delete tr.stationTracks[stClear];
          } else {
            tr.askedPassing[stClear] = true;
            tr.freightHaltReleasedStId = stClear;
          }
        }
      }
    }
  }
  return mainlineHaltNow;
}

function isFreightHaltLine(lineId) {
  const line = lineId && LINES ? LINES[lineId] : null;
  return !!(line && line.freightHaltEnabled);
}

function isQuadLine(lineId) {
  const line = lineId && LINES ? LINES[lineId] : null;
  return !!(line && line.hasQuadSection);
}

function hasActiveMainlineHalt() {
  if (!game || !Array.isArray(game.disruptions)) return false;
  return game.disruptions.some(d =>
    d && d.status === 'active' && isFreightHaltLine(d.lineId) &&
    (!d.effect || d.effect.mode === 'halt')
  );
}

function getActiveMainlineHaltRange(d) {
  if (!d || typeof NETWORK === 'undefined' || typeof NETWORK.getLinePositionMin !== 'function') return null;
  const pts = [];
  if (d.stationId) pts.push(NETWORK.getLinePositionMin(d.stationId));
  if (d.fromSt) pts.push(NETWORK.getLinePositionMin(d.fromSt));
  if (d.toSt) pts.push(NETWORK.getLinePositionMin(d.toSt));
  if (Array.isArray(d.stationIds)) {
    for (const sid of d.stationIds) pts.push(NETWORK.getLinePositionMin(sid));
  }
  const valid = pts.filter(v => typeof v === 'number' && !isNaN(v));
  if (valid.length === 0) return null;
  return { min: Math.min(...valid), max: Math.max(...valid) };
}

function hasActiveMainlineHaltForTrain(t) {
  if (!game || !Array.isArray(game.disruptions)) return false;
  if (!t) return hasActiveMainlineHalt();
  const phys = typeof getTrainPhysicalContinuum === 'function' ? getTrainPhysicalContinuum(t) : null;
  const tPos = (phys && isFreightHaltLine(phys.lineId))
    ? phys.contMin
    : (t.currentStationId && typeof NETWORK !== 'undefined' ? NETWORK.getLinePositionMin(t.currentStationId) : null);
  return game.disruptions.some(d => {
    if (!d || d.status !== 'active' || !isFreightHaltLine(d.lineId) || (d.effect && d.effect.mode !== 'halt')) return false;
    if (typeof tPos !== 'number' || isNaN(tPos)) return true;
    const range = getActiveMainlineHaltRange(d);
    if (!range) return true;
    if (t.dir === 'down') return tPos <= range.max + 1e-6;
    if (t.dir === 'up') return tPos >= range.min - 1e-6;
    return true;
  });
}

function isSegmentOrStationBlockedByDisruption(stId, legKey = null, sharedSegKey = null, train = null) {
  if (!game || !Array.isArray(game.disruptions)) return false;
  const grp = train
    ? (typeof getEffectiveQuadTrackGroup === 'function'
      ? getEffectiveQuadTrackGroup(train)
      : getTrainType(getActiveTypeId(train)).trackGroup)
    : null;
  return game.disruptions.some(d => {
    if (!d || d.status === 'warning') return false;
    if (d.effect && d.effect.mode === 'slow') return false;
    if (grp && d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes(grp)) {
      return false;
    }
    if (stId && (d.stationId === stId || d.fromSt === stId || d.toSt === stId ||
        (Array.isArray(d.stationIds) && d.stationIds.includes(stId)))) {
      return true;
    }
    if (legKey && d.segKeys && (d.segKeys.has(legKey) || (sharedSegKey && d.segKeys.has(sharedSegKey)))) {
      return true;
    }
    return false;
  });
}

function findNearestFreightStowTarget(t, fromIdx = null) {
  if (!t || !Array.isArray(t.legs) || t.legs.length === 0) return null;
  const startIdx = fromIdx !== null ? fromIdx : Math.max(0, t.legIdx || 0);
  for (let i = startIdx; i < t.legs.length; i++) {
    const leg = t.legs[i];
    if (isSegmentOrStationBlockedByDisruption(null, leg.key, leg.sharedSegmentKey, t)) {
      return null;
    }
    const candSt = leg.toSt;
    if (isSegmentOrStationBlockedByDisruption(candSt, null, null, t)) {
      return null;
    }
    if (candSt === t.end) return null;
    const usable = getUsableSidingTrackEntry(candSt, t.dir, t);
    if (usable && !isSidingOccupiedByTrain(candSt, t.dir, usable.role, t.id)) {
      return { stId: candSt, role: usable.role };
    }
  }
  return null;
}

function isPassengerInPrevBlockForHeldFreight(t) {
  if (!t || !Array.isArray(t.legs) || !game || !Array.isArray(game.trains)) return false;
  const stId = t.freightHaltHeldStId || t.currentStationId;
  const assignedTrack = getStationAssignedTrack(t, stId);
  const inSiding = assignedTrack === 'siding' || assignedTrack === 'freight_siding';
  if (!inSiding) return false;
  const idx = t.legs.findIndex(l => l.fromSt === stId);
  const prevLeg = idx > 0 ? t.legs[idx - 1] : null;
  const stObj = getStation(stId);
  const isQuad = !!(stObj && stObj.layout && stObj.layout.kind === 'quad');

  for (const o of game.trains) {
    if (o.finished || o.id === t.id || o.dir !== t.dir || o.state === 'pocket' || o.state === 'toDepot') continue;
    if (!isTrainPassengerCapable(o)) continue;
    if (prevLeg && !isTrainAtStation(o)) {
      const oLeg = getCurrentLeg(o);
      if (oLeg && oLeg.fromSt === prevLeg.fromSt && oLeg.toSt === prevLeg.toSt) {
        if (isQuad && getEffectiveQuadTrackGroup(o, oLeg) !== 'express') continue;
        if (o.state === 'held' || o.state === 'blocked' || o.state === 'incident' || o.state === 'connWait' || o.stationHoldForBlock) continue;
        // 同じ待避線・中線へ入ろうとしている列車（前閉塞で停止中の相互待ち含む）は除外
        if (o.sidingPlan && o.sidingPlan[stId] && getStationAssignedTrack(o, stId) === assignedTrack) continue;
        return true;
      }
    }
    if (isTrainAtStation(o) && o.currentStationId === stId && !o.sidingPlan[stId]) {
      if (isQuad && getEffectiveQuadTrackGroup(o) !== 'express') continue;
      if (o.state === 'held' || o.state === 'blocked' || o.state === 'incident' || o.state === 'connWait') continue;
      if (o.state === 'running' || (o.state === 'dwelling' && o.dwellLeft <= 1.2)) return true;
    }
  }
  return false;
}

function isFreightHeldOnMainline(t) {
  if (!t || !t.freightHaltHeld) return false;
  const stId = t.freightHaltHeldStId || t.currentStationId;
  const role = stId ? getStationAssignedTrack(t, stId) : 'main';
  return role === 'main';
}

function holdFreightTrainForHalt(t, stId) {
  const wasHeld = !!t.freightHaltHeld;
  t.freightHaltHeld = true;
  t.freightHaltHeldStId = stId;
  t.freightStowTargetStId = null;
  t.freightHaltReleasedStId = null;
  if (!wasHeld && game.stats) {
    game.stats.freightHoldCount = (game.stats.freightHoldCount || 0) + 1;
    const stName = getStation(stId)?.name || stId || '';
    pushRadio(`${stName} 貨物列車を待避収容・抑止`, 'warn');
  }
}

function releaseHeldFreightTrain(t, reasonLabel = '抑止解除・発車') {
  if (!t) return;
  const stId = t.freightHaltHeldStId || t.currentStationId;
  t.freightHaltHeld = false;
  t.freightHaltHeldStId = null;
  t.freightStowTargetStId = null;
  t.freightHaltReleaseAskedAtMin = -Infinity;
  t.dwellLeft = 0;
  t.isPassing = false;
  t.passingTargetId = null;
  t.connYieldAuto = false;
  if (stId) {
    t.askedPassing[stId] = true;
    t.freightHaltReleasedStId = stId;
  }
  t.state = 'running';
  flushTrainDelay(t);
  setTrainBubble(t, reasonLabel, '#059669', game.simMin + 3);
  const stName = getStation(stId)?.name || '';
  if (typeof pushRadio === 'function') {
    pushRadio(`${stName} 貨物列車 ${reasonLabel}`, 'ok');
  }
}

// ---------------------------------------------------------------------------
// QUAD-TRACK REROUTE (複々線 経路変更) & TRACK SEPARATION HELPERS
// ---------------------------------------------------------------------------
function isQuadSectionStation(stId) {
  const st = getStation(stId);
  return !!(st && st.layout && st.layout.kind === 'quad');
}

function isQuadRerouteEligibleType(typeId) {
  return typeId === 'rapid' || typeId === 'express';
}

function getQuadApproachZones(dir = null) {
  if (typeof QUAD_CROSSOVERS === 'undefined' || !Array.isArray(QUAD_CROSSOVERS)) return [];
  return QUAD_CROSSOVERS.filter(co => co && co.approachZone && (!dir || co.dir === dir));
}

function getThroughCrossoverForDir(dir) {
  if (typeof QUAD_CROSSOVERS === 'undefined' || !Array.isArray(QUAD_CROSSOVERS)) return null;
  const match = QUAD_CROSSOVERS.find(co => co && co.isThroughCrossover && co.dir === dir);
  if (!match) return null;
  return (typeof BOARD_GEOM !== 'undefined' && BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[match.id]) || match;
}

function isTrainInQuadJudgmentZone(t) {
  if (!t || t.finished) return false;
  if (isTrainAtStation(t)) return isQuadSectionStation(t.currentStationId);
  const leg = getCurrentLeg(t);
  if (!leg) return false;
  if (leg.trackType === 'quad') return true;
  for (const co of getQuadApproachZones(t.dir)) {
    const az = co.approachZone;
    if (leg.fromSt === az.fromSt && leg.toSt === az.toSt && t.legProg >= az.minProg) {
      return true;
    }
  }
  return false;
}

function getBaseQuadTrackGroupAtCont(t, contMin, fallbackGroup) {
  if (t && t.quadTrackGroupOverride) return t.quadTrackGroupOverride;
  const approachCoId = (t && fallbackGroup !== 'local') ? getTurnbackApproachCrossoverId(t, t.end) : null;
  if (approachCoId) {
    const co = typeof BOARD_GEOM !== 'undefined' && BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[approachCoId];
    if (co && typeof contMin === 'number') {
      const midMin = (co.startMin + co.endMin) / 2;
      return contMin >= midMin ? 'local' : 'express';
    }
  }
  const exitCoId = (t && fallbackGroup !== 'local') ? getTurnbackExitCrossoverId(t, t.start) : null;
  if (exitCoId) {
    const co = typeof BOARD_GEOM !== 'undefined' && BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[exitCoId];
    if (co && typeof contMin === 'number') {
      const midMin = (co.startMin + co.endMin) / 2;
      return contMin > midMin ? 'local' : 'express';
    }
    return 'local';
  }
  if (t && t.isThroughService) {
    if (t.dir === 'down') return 'express';
    const co = getThroughCrossoverForDir(t.dir);
    if (co && typeof contMin === 'number' && typeof co.startMin === 'number') {
      const midMin = (co.startMin + co.endMin) / 2;
      return contMin > midMin ? 'express' : 'local';
    }
    return 'local';
  }
  return fallbackGroup;
}

function getEffectiveQuadTrackGroupAtCont(t, contMin, baseGroup) {
  const effectiveBase = getBaseQuadTrackGroupAtCont(t, contMin, baseGroup);
  const rr = t && t.quadReroute;
  if (!rr || rr.dir !== t.dir || effectiveBase === 'local') return effectiveBase;
  if (rr.dir === 'down') {
    if (contMin >= rr.divStartMin - 1e-6 && contMin <= rr.mrgEndMin + 1e-6) return 'local';
  } else {
    if (contMin <= rr.divStartMin + 1e-6 && contMin >= rr.mrgEndMin - 1e-6) return 'local';
  }
  return effectiveBase;
}

function getEffectiveQuadTrackGroup(t, leg = null, physPos = null) {
  const activeLeg = leg || getCurrentLeg(t);
  const tt = getTrainType(getActiveTypeId(t, activeLeg));
  const pos = physPos || getTrainPhysicalContinuum(t);
  if (!pos || !isQuadLine(pos.lineId)) return tt.trackGroup;
  const baseGroup = getBaseQuadTrackGroupAtCont(t, pos.contMin, tt.trackGroup);
  const rr = t && t.quadReroute;
  if (!rr || rr.dir !== t.dir || baseGroup === 'local') return baseGroup;

  if (rr.divId && activeLeg) {
    const divCo = getQuadApproachZones(rr.dir).find(c => c.id === rr.divId);
    if (divCo) {
      const az = divCo.approachZone;
      if (activeLeg.fromSt === az.fromSt && activeLeg.toSt === az.toSt && t.legProg >= az.minProg) {
        return 'local';
      }
    }
  }
  return getEffectiveQuadTrackGroupAtCont(t, pos.contMin, baseGroup);
}

function hasQuadDetourDisruption(divStartMin, mrgEndMin) {
  const lo = Math.min(divStartMin, mrgEndMin);
  const hi = Math.max(divStartMin, mrgEndMin);
  for (const d of game.disruptions) {
    if (!d || d.status === 'warning') continue;
    if (d.effect && d.effect.mode === 'slow') continue;
    if (d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes('local')) {
      continue;
    }
    if (d.kind === 'station' && d.stationId) {
      const st = getStation(d.stationId);
      if (st && isQuadLine(st.lineId)) {
        const c = NETWORK.getLinePositionMin(d.stationId);
        if (c >= lo - 1e-6 && c <= hi + 1e-6) return true;
      }
    } else if (d.kind === 'segment' && d.fromSt && d.toSt) {
      const s1 = getStation(d.fromSt);
      const s2 = getStation(d.toSt);
      if (s1 && s2 && isQuadLine(s1.lineId) && isQuadLine(s2.lineId)) {
        const c1 = NETWORK.getLinePositionMin(d.fromSt);
        const c2 = NETWORK.getLinePositionMin(d.toSt);
        if (Math.max(c1, c2) >= lo - 1e-6 && Math.min(c1, c2) <= hi + 1e-6) return true;
      }
    } else if (d.kind === 'multi_segment' && Array.isArray(d.stationIds) && d.stationIds.length > 0) {
      const cs = d.stationIds
        .filter(id => isQuadLine(getStation(id)?.lineId))
        .map(id => NETWORK.getLinePositionMin(id));
      if (cs.length > 0) {
        if (Math.max(...cs) >= lo - 1e-6 && Math.min(...cs) <= hi + 1e-6) return true;
      }
    }
  }
  return false;
}

function findQuadReroutePlan(follower) {
  if (!follower || follower.finished || follower.quadReroute || follower.state === 'incident') return null;
  if (follower.state === 'pocket' || follower.state === 'toDepot') return null;
  if (!isQuadRerouteEligibleType(follower.typeId)) return null;
  if (typeof BOARD_GEOM === 'undefined' || !Array.isArray(BOARD_GEOM.quadCrossoverList)) return null;
  if (!isTrainInQuadJudgmentZone(follower)) return null;

  const fPos = getTrainPhysicalContinuum(follower);
  if (!fPos || !isQuadLine(fPos.lineId)) return null;
  const dir = follower.dir;
  const fCont = fPos.contMin;

  const remSegKeys = new Set();
  for (let i = follower.legIdx; i < follower.legs.length; i++) {
    remSegKeys.add(follower.legs[i].key);
  }

  const disabledLeaders = [];
  for (const o of game.trains) {
    if (o.finished || o.id === follower.id || o.dir !== dir) continue;
    if (o.state !== 'incident') continue;
    const oLeg = getCurrentLeg(o);
    const oOnQuad = (isTrainAtStation(o) && isQuadSectionStation(o.currentStationId)) ||
      (oLeg && oLeg.trackType === 'quad');
    if (!oOnQuad) continue;
    const oPos = getTrainPhysicalContinuum(o);
    if (!oPos || !isQuadLine(oPos.lineId)) continue;
    if (getEffectiveQuadTrackGroup(o, oLeg, oPos) !== 'express') continue;
    const isAhead = dir === 'down' ? (oPos.contMin > fCont + 0.05) : (oPos.contMin < fCont - 0.05);
    if (!isAhead) continue;
    disabledLeaders.push({
      train: o,
      contMin: oPos.contMin,
      stId: isTrainAtStation(o) ? o.currentStationId : (oLeg ? oLeg.toSt : null),
    });
  }
  if (disabledLeaders.length === 0) return null;

  disabledLeaders.sort((a, b) => dir === 'down' ? (a.contMin - b.contMin) : (b.contMin - a.contMin));

  const allCos = BOARD_GEOM.quadCrossoverList.filter(c => c.dir === dir && remSegKeys.has(c.segKey));
  const diverges = allCos.filter(c => c.kind === 'diverge');
  const merges = allCos.filter(c => c.kind === 'merge');
  if (diverges.length === 0 || merges.length === 0) return null;

  const fLeg = getCurrentLeg(follower);
  const approachZones = getQuadApproachZones(dir);
  for (const leaderInfo of disabledLeaders) {
    const leader = leaderInfo.train;
    if (follower.askedReroute && follower.askedReroute[leader.id]) continue;
    const lCont = leaderInfo.contMin;

    // 複々線手前区間前半では境界駅自体が支障している時のみ接近信号で判定許可
    if (!isTrainAtStation(follower) && fLeg) {
      let blockedByApproachZone = false;
      for (const co of approachZones) {
        const az = co.approachZone;
        if (fLeg.fromSt === az.fromSt && fLeg.toSt === az.toSt && follower.legProg < az.maxPlanProg) {
          if (leaderInfo.stId !== az.leaderStId) {
            blockedByApproachZone = true;
            break;
          }
        }
      }
      if (blockedByApproachZone) continue;
    }

    const validDivs = diverges.filter(d => (
      dir === 'down'
        ? (fCont < d.startMin - 0.05 && d.endMin < lCont - 0.05)
        : (fCont > d.startMin + 0.05 && d.endMin > lCont + 0.05)
    ));
    validDivs.sort((a, b) => dir === 'down' ? (b.startMin - a.startMin) : (a.startMin - b.startMin));

    const validMrgs = merges.filter(m => (
      dir === 'down' ? (m.startMin > lCont + 0.05) : (m.startMin < lCont - 0.05)
    ));
    validMrgs.sort((a, b) => dir === 'down' ? (a.startMin - b.startMin) : (b.startMin - a.startMin));
    if (validDivs.length === 0 || validMrgs.length === 0) continue;

    for (const div of validDivs) {
      const mainBlockedBeforeDiv = game.trains.some(o => {
        if (o.finished || o.id === follower.id || o.id === leader.id || o.dir !== dir) return false;
        if (o.state === 'pocket' || o.state === 'toDepot') return false;
        const oPos = getTrainPhysicalContinuum(o);
        if (!oPos || !isQuadLine(oPos.lineId)) return false;
        if (getEffectiveQuadTrackGroup(o, getCurrentLeg(o), oPos) !== 'express') return false;
        const inSpan = dir === 'down'
          ? (oPos.contMin > fCont && oPos.contMin <= div.endMin)
          : (oPos.contMin < fCont && oPos.contMin >= div.endMin);
        if (!inSpan) return false;
        return o.state === 'incident' || o.state === 'blocked' || !!o.stationHoldForBlock;
      });
      if (mainBlockedBeforeDiv) continue;

      for (const mrg of validMrgs) {
        if (hasQuadDetourDisruption(div.startMin, mrg.endMin)) continue;
        const localIncidentInDetour = game.trains.some(o => {
          if (o.finished || o.id === follower.id || o.dir !== dir) return false;
          if (o.state !== 'incident') return false;
          const oPos = getTrainPhysicalContinuum(o);
          if (!oPos || !isQuadLine(oPos.lineId)) return false;
          if (getEffectiveQuadTrackGroup(o, getCurrentLeg(o), oPos) !== 'local') return false;
          return dir === 'down'
            ? (oPos.contMin >= div.startMin && oPos.contMin <= mrg.endMin)
            : (oPos.contMin <= div.startMin && oPos.contMin >= mrg.endMin);
        });
        if (localIncidentInDetour) continue;

        return {
          dir,
          divId: div.id,
          mrgId: mrg.id,
          divStId: div.stId,
          mrgStId: mrg.stId,
          divStartMin: div.startMin,
          divEndMin: div.endMin,
          mrgStartMin: mrg.startMin,
          mrgEndMin: mrg.endMin,
          divXMain: div.xMain,
          divXLoc: div.xLoc,
          mrgXLoc: mrg.xLoc,
          mrgXMain: mrg.xMain,
          leaderId: leader.id,
          leader,
          leaderStId: leaderInfo.stId,
        };
      }
    }
  }
  return null;
}

function isTrainOnDifferentTrack(t, o, tDepPos, oPhysPos) {
  // 0. 異なる路線上は干渉しない
  if (tDepPos.lineId !== oPhysPos.lineId) return true;

  const tLeg = getCurrentLeg(t);
  const oLeg = getCurrentLeg(o);
  const tType = getTrainType(getActiveTypeId(t, tLeg));
  const oType = getTrainType(getActiveTypeId(o, oLeg));

  // 1. 単線区間: 交換可能駅構内での対向列車のみ別線
  if (tLeg && tLeg.trackType === 'single') {
    if (t.dir !== o.dir) {
      const stId = tDepPos.stationId || t.currentStationId;
      const st = getStation(stId);
      if (st && st.layout && st.layout.canPass &&
          getProximityToStation(t, stId) < 0.2 && getProximityToStation(o, stId) < 0.2) {
        return true;
      }
    }
    return false;
  }

  // 2. 複々線区間: effective trackGroup（通常線群＋経路変更による電車線迂回）で線路分離
  const tOnQuad = (tLeg && tLeg.trackType === 'quad') ||
    (isTrainAtStation(t) && getStation(t.currentStationId)?.layout?.kind === 'quad');
  const oOnQuad = (oLeg && oLeg.trackType === 'quad') ||
    (isTrainAtStation(o) && getStation(o.currentStationId)?.layout?.kind === 'quad');
  const tEffQuad = getEffectiveQuadTrackGroup(t, tLeg, tDepPos);
  const oEffQuad = getEffectiveQuadTrackGroup(o, oLeg, oPhysPos);

  // 分岐渡り線進入直前の経路確保済み迂回列車は、分岐先の列車線側障害物から分離
  if (t.quadReroute && t.quadReroute.dir === t.dir && oEffQuad === 'express' && oOnQuad) {
    const rr = t.quadReroute;
    const oPastDiv = rr.dir === 'down' ? (oPhysPos.contMin >= rr.divEndMin - 1e-6) : (oPhysPos.contMin <= rr.divEndMin + 1e-6);
    const tApproachingDiv = rr.dir === 'down'
      ? (tDepPos.contMin >= rr.divStartMin - 2.0 && tDepPos.contMin <= rr.mrgStartMin)
      : (tDepPos.contMin <= rr.divStartMin + 2.0 && tDepPos.contMin >= rr.mrgStartMin);
    if (oPastDiv && tApproachingDiv) {
      const oPastQuadEnd = getQuadApproachZones(rr.dir).some(co => {
        const az = co.approachZone;
        return oLeg && oLeg.fromSt === az.fromSt && oLeg.toSt === az.toSt && o.legProg < az.sepProg;
      });
      if (!oPastQuadEnd) return true;
    }
  }

  if (tEffQuad !== oEffQuad) {
    if (tOnQuad && oOnQuad) {
      // 複々線終端駅（栗江など）の複線側への合流直後は除外
      const tPastQuadEnd = tLeg && tLeg.trackType !== 'quad' && t.legProg > 0.05;
      const oPastQuadEnd = oLeg && oLeg.trackType !== 'quad' && o.legProg > 0.05;
      if (!tPastQuadEnd && !oPastQuadEnd) return true;
    }
    // 複々線区間走行中は、既に複線側へ進出した別線群列車とは干渉しない（終端駅ホーム自体は独立）
    if (tLeg && tLeg.trackType === 'quad' && oLeg && oLeg.trackType !== 'quad') {
      return true;
    }
  }

  // 複々線駅の貨物専用待避線（是非・本岸寺・栗江下り）に収容中／進入中の列車と本線列車を分離
  const qc0 = oPhysPos.stationId || null;
  const qc1 = (tDepPos.stationId && tDepPos.stationId !== qc0) ? tDepPos.stationId : null;
  const qc2 = (tLeg && tLeg.toSt && tLeg.toSt !== qc0 && tLeg.toSt !== qc1) ? tLeg.toSt : null;
  const qc3 = (oLeg && oLeg.toSt && oLeg.toSt !== qc0 && oLeg.toSt !== qc1 && oLeg.toSt !== qc2) ? oLeg.toSt : null;
  for (let qi = 0; qi < 4; qi++) {
    const qSt = qi === 0 ? qc0 : (qi === 1 ? qc1 : (qi === 2 ? qc2 : qc3));
    if (!qSt || !isQuadSectionStation(qSt)) continue;
    const qObj = getStation(qSt);
    const clearFracQ = (qObj && qObj.layout && qObj.layout.turnoutClearFrac) || 0.14;
    const oProxQ = getProximityToStation(o, qSt);
    const oTrackQ = getStationAssignedTrack(o, qSt);
    const tTrackQ = getStationAssignedTrack(t, qSt);
    const oDepartingQ = !isTrainAtStation(o) && oLeg && oLeg.fromSt === qSt;
    if (oProxQ <= clearFracQ && !oDepartingQ && oTrackQ === 'freight_siding' && tTrackQ !== 'freight_siding') {
      return true;
    }
  }

  // 3. 複線区間の多線駅（2面4線・2面3線待避駅・4線終端駅）の汎用分離判定（Set未確保の最大4駅インライン重複排除）
  const c0 = oPhysPos.stationId || null;
  const c1 = (tDepPos.stationId && tDepPos.stationId !== c0) ? tDepPos.stationId : null;
  const c2 = (oLeg && oLeg.fromSt && oLeg.fromSt !== c0 && oLeg.fromSt !== c1) ? oLeg.fromSt : null;
  const c3 = (oLeg && oLeg.toSt && oLeg.toSt !== c0 && oLeg.toSt !== c1 && oLeg.toSt !== c2) ? oLeg.toSt : null;

  for (let ci = 0; ci < 4; ci++) {
    const stId = ci === 0 ? c0 : (ci === 1 ? c1 : (ci === 2 ? c2 : c3));
    if (!stId) continue;
    const st = getStation(stId);
    if (!st || !st.layout || st.layout.kind !== 'double') continue;
    const hasCenterSiding = !!st.layout.centerSiding;
    const dirTracks = st.layout.tracks && st.layout.tracks[t.dir];
    if (!hasCenterSiding && (!dirTracks || dirTracks.length < 2)) continue;

    const clearFrac = st.layout.turnoutClearFrac || 0.14;
    const oProx = getProximityToStation(o, stId);
    const tProx = getProximityToStation(t, stId);

    if (st.layout.isTerminus4Track) {
      if (oProx <= clearFrac && tProx <= clearFrac && tType.trackGroup !== oType.trackGroup) {
        return true;
      }
      continue;
    }

    if (isDynamicTrackStation(stId, t.dir)) {
      const tTrack = getStationAssignedTrack(t, stId);
      const oTrack = getStationAssignedTrack(o, stId);
      if (tTrack !== oTrack) {
        // 先行列車が駅停車中／進入中の場合、または後続列車が別番線へ進入中（まだ出発していない）場合のみ別番線分離。
        // 先行列車が発車済みで後続列車も同駅から出発しようとしている場合は出口合流のため MIN_HEADWAY を厳守する。
        const oDeparting = !isTrainAtStation(o) && oLeg && oLeg.fromSt === stId;
        const tAlreadyDeparted = !isTrainAtStation(t) && tLeg && tLeg.fromSt === stId;
        const tEntering = !isTrainAtStation(t) && tLeg && tLeg.toSt === stId;
        if ((!oDeparting && !tAlreadyDeparted) || (oDeparting && tEntering)) {
          if (oProx <= clearFrac && tProx <= clearFrac) return true;
          if (oProx <= 0.15) return true;
        }
      }
      continue;
    }

    // 通常の待避駅（2面3線等・貨物待避線・中線折返し含む）: どちらかが待避線に確実に入っている場合のみ別線
    if ((hasCenterSiding || hasStationSiding(stId, t.dir, t) || hasStationSiding(stId, o.dir, o)) && oProx <= clearFrac) {
      const oTrack = getStationAssignedTrack(o, stId);
      const tTrack = getStationAssignedTrack(t, stId);
      const oInSiding = (oTrack === 'siding' || oTrack === 'freight_siding');
      const tInSiding = (tTrack === 'siding' || tTrack === 'freight_siding');
      if (oInSiding !== tInSiding) {
        const oDeparting = !isTrainAtStation(o) && oLeg && oLeg.fromSt === stId;
        if (!oDeparting && oInSiding) {
          const tPri = getEffectiveTrainPriority(t, getActiveTypeId(t, tLeg));
          const oPri = getEffectiveTrainPriority(o, getActiveTypeId(o, oLeg));
          if ((hasCenterSiding && oTrack === 'siding' && tTrack !== 'siding') ||
              tPri > oPri || (o.scheduledSidings && o.scheduledSidings[stId]) || o.freightHaltHeld || o.freightHaltReleasedStId === stId || o.isPassing || oTrack === 'freight_siding') {
            return true;
          }
        }
      }
    }
  }

  return false;
}

function chooseDynamicTrackAtStation(t, stId) {
  if (isFreightTrain(t)) {
    const fEntry = getUsableSidingTrackEntry(stId, t.dir, t);
    if (t.sidingPlan && t.sidingPlan[stId] && fEntry && !isSidingOccupiedByTrain(stId, t.dir, fEntry.role, t.id)) {
      return fEntry.role;
    }
    const occupied = game.trains.filter(o => {
      if (o.finished || o.id === t.id || o.dir !== t.dir || o.state === 'toDepot') return false;
      if (o.state === 'pocket') {
        return o.pocketStId === stId && o.pocketPhase === 'exiting';
      }
      return getProximityToStation(o, stId) <= 0.35;
    });
    const mainBusy = occupied.some(o => getStationAssignedTrack(o, stId) === 'main');
    if (mainBusy && fEntry) {
      const fBusy = occupied.some(o => getStationAssignedTrack(o, stId) === fEntry.role);
      if (!fBusy) return fEntry.role;
    }
    return 'main';
  }
  const occupied = game.trains.filter(o => {
    if (o.finished || o.id === t.id || o.dir !== t.dir || o.state === 'toDepot') return false;
    if (o.state === 'pocket') {
      return o.pocketStId === stId && o.pocketPhase === 'exiting';
    }
    return getProximityToStation(o, stId) <= 0.35;
  });
  // 自身が別番線で接続待ち・臨時待避待ちされている場合、相手列車の反対番線を優先する
  const waiter = occupied.find(o =>
    o.manualConnTargetId === t.id ||
    (o.manualConnFeederSlotId && o.manualConnFeederSlotId === t.slotId) ||
    o.passingTargetId === t.id
  );
  if (waiter) {
    return getStationAssignedTrack(waiter, stId) === 'main' ? 'siding' : 'main';
  }
  const mainBusy = occupied.some(o => getStationAssignedTrack(o, stId) === 'main');
  const sidingBusy = occupied.some(o => getStationAssignedTrack(o, stId) === 'siding');
  const pref = getDefaultTrackRoleForType(getActiveTypeId(t));
  if (pref === 'main') {
    if (!mainBusy) return 'main';
    if (!sidingBusy) return 'siding';
    return 'main';
  } else {
    if (!sidingBusy) return 'siding';
    if (!mainBusy) return 'main';
    return 'siding';
  }
}

function findConnectionEntryAtStation(t, stId) {
  if (!t.connections || t.connections.length === 0) return null;
  return t.connections.find(c => c.waitStation === stId) || null;
}

function isSameTrackFeederBlockedBehind(waitTrain, feederTrain, hubStId, feederStId) {
  if (!waitTrain || !feederTrain || feederTrain.isDelayedEntry) return false;
  if (!hubStId || hubStId !== feederStId) return false;
  if (feederTrain.dir !== waitTrain.dir) return false;
  if (feederTrain.visitedStations && feederTrain.visitedStations.has(hubStId)) return false;

  if (isDynamicTrackStation(hubStId, waitTrain.dir)) {
    return !!(feederTrain.decidedTrack && feederTrain.decidedTrack[hubStId] &&
      getStationAssignedTrack(feederTrain, hubStId) === getStationAssignedTrack(waitTrain, hubStId));
  }

  const st = getStation(hubStId);
  if (!st || !st.layout) return false;
  if (st.layout.kind === 'quad' || st.layout.isTerminus4Track) {
    const wPos = getTrainPhysicalContinuum(waitTrain);
    const fPos = getTrainPhysicalContinuum(feederTrain);
    if (!wPos || !fPos || wPos.lineId !== fPos.lineId) return false;
    const isBehind = waitTrain.dir === 'down'
      ? (fPos.contMin < wPos.contMin - 1e-6)
      : (fPos.contMin > wPos.contMin + 1e-6);
    if (!isBehind) return false;
    const wGrp = typeof getEffectiveQuadTrackGroup === 'function'
      ? getEffectiveQuadTrackGroup(waitTrain, null, wPos)
      : getTrainType(getActiveTypeId(waitTrain)).trackGroup;
    const fGrp = typeof getEffectiveQuadTrackGroup === 'function'
      ? getEffectiveQuadTrackGroup(feederTrain, null, fPos)
      : getTrainType(getActiveTypeId(feederTrain)).trackGroup;
    return wGrp === fGrp;
  }
  return false;
}

function findActiveFeederTrain(waitTrain, conn) {
  const active = game.trains.find(o => {
    if (o.finished || o.slotId !== conn.feederSlotId) return false;
    if (o.state === 'toDepot' || o.state === 'pocket') return false;
    if (o.visitedStations.has(conn.feederStation)) return false;
    // 同駅・同方向で同一番線／同一線群の後方競合している場合は接続待ち不可（自己デッドロック防止）
    if (isSameTrackFeederBlockedBehind(waitTrain, o, conn.hubStation, conn.feederStation)) {
      return false;
    }
    return true;
  });
  if (active) return active;

  // 遅延流入キュー・折返し待ちキュー内で未発車のフィーダー列車も接続判断対象に含める
  const queued = (game.delayedEntries || []).find(e => e.tpl && e.tpl.slotId === conn.feederSlotId)
    || (game.pendingDepartures || []).find(w => w.tpl && w.tpl.slotId === conn.feederSlotId);
  if (queued) {
    return {
      id: `delayed:${queued.tpl.slotId}`,
      slotId: queued.tpl.slotId,
      typeId: queued.tpl.typeId,
      dir: queued.tpl.dir,
      end: queued.tpl.end,
      destName: queued.tpl.destName || null,
      isBranchService: !!queued.tpl.isBranchService,
      delay: Math.max(queued.initDelay || 0, game.simMin - queued.dep),
      isDelayedEntry: true,
    };
  }
  return null;
}

function findHigherConnReceiverAtStation(feederTrain, stId) {
  if (!feederTrain || feederTrain.end === stId) return null;
  const fPri = getEffectiveTrainPriority(feederTrain, getActiveTypeId(feederTrain));
  return game.trains.find(w => {
    if (w.finished || w.id === feederTrain.id) return false;
    if (w.dir !== feederTrain.dir || w.end === stId) return false;
    if (w.state === 'pocket' || w.state === 'toDepot' || w.state === 'incident' || w.state === 'blocked') return false;
    if (!isTrainAtStation(w) || w.currentStationId !== stId) return false;
    if (w.holdHigherForLower && w.holdHigherForLower.stId === stId && w.holdHigherForLower.lowerId === feederTrain.id) {
      return false;
    }
    const matchesFeeder = (w.manualConnHubSt === stId && w.manualConnFeederSt === stId) &&
      (w.manualConnTargetId === feederTrain.id || (w.manualConnFeederSlotId && w.manualConnFeederSlotId === feederTrain.slotId));
    if (!matchesFeeder) return false;
    return getEffectiveTrainPriority(w, getActiveTypeId(w)) > fPri;
  }) || null;
}

function syncConnectionYieldAtStation(feederTrain, stId) {
  const receiver = findHigherConnReceiverAtStation(feederTrain, stId);
  if (!receiver) return null;
  if (isDynamicTrackStation(stId, feederTrain.dir) &&
      getStationAssignedTrack(feederTrain, stId) === 'main' &&
      findApproachingHigherPriorityTrain(feederTrain, stId, 7.5, false)) {
    return null;
  }
  feederTrain.sidingPlan[stId] = true;
  feederTrain.decidedSiding[stId] = true;
  feederTrain.passingTargetId = receiver.id;
  feederTrain.connYieldAuto = true;
  feederTrain.askedPassing[stId] = true;
  return receiver;
}

function getStationUsableCapacityForTrain(t, stId, typeId = null) {
  const st = getStation(stId);
  if (!st || !st.layout) return 1;
  const lay = st.layout;
  const effTypeId = typeId || getActiveTypeId(t);
  const tt = getTrainType(effTypeId);

  if (lay.kind === 'quad' || lay.isTerminus4Track) {
    return 1;
  }
  if (isDynamicTrackStation(stId, t.dir)) {
    const dirTracks = lay.tracks && lay.tracks[t.dir];
    return Array.isArray(dirTracks)
      ? Math.max(1, dirTracks.filter(tr => tr.role === 'main' || canTrackUsageAcceptTrain(tr, t)).length)
      : 2;
  }
  if (hasStationSiding(stId, t.dir, t)) {
    const canUseSiding = !!(t.sidingPlan && t.sidingPlan[stId]);
    return canUseSiding ? 2 : 1;
  }
  return 1;
}

/**
 * 案3：車両トラブル等で前方駅／駅間に異常停止・抑止列車が滞留している場合、
 * 駅間で数珠つなぎ停車しないよう手前の停車駅ホーム上で自動的に発車を抑止する。
 */
function shouldHoldAtStationForAheadDisruption(t, curStId) {
  const curLeg = getCurrentLeg(t);
  if (!curLeg || curLeg.trackType === 'single' || curStId === t.end) return false;

  const activeTypeId = getActiveTypeId(t, curLeg);
  const activeTT = getTrainType(activeTypeId);
  const canHoldHere = curStId === t.start ||
    doesTrainStopAt(activeTypeId, curStId, t) ||
    (activeTT.canExtraStop && t.extraStop && curLeg.trackType === 'double');
  if (!canHoldHere) return false;

  const curSt = getStation(curStId);
  if (!curSt) return false;

  const corridorSegKeys = new Set();
  const corridorStations = [];
  const corridorStationSet = new Set();
  const stationTypes = {};

  for (let i = t.legIdx; i < t.legs.length; i++) {
    const seg = t.legs[i];
    if (seg.trackType === 'single') break;
    const segTypeId = getActiveTypeId(t, seg);
    const segTT = getTrainType(segTypeId);
    corridorSegKeys.add(seg.key);
    corridorStations.push(seg.toSt);
    corridorStationSet.add(seg.toSt);
    stationTypes[seg.toSt] = segTypeId;

    const isStopTo = seg.toSt === t.end ||
      doesTrainStopAt(segTypeId, seg.toSt, t) ||
      (segTT.canExtraStop && t.extraStop && seg.trackType === 'double');
    if (isStopTo) break;
  }

  if (corridorStations.length === 0) return false;

  const tGroup = activeTT.trackGroup;
  const tPri = getEffectiveTrainPriority(t, activeTypeId);
  const stationObstacleCounts = {};

  for (const o of game.trains) {
    if (o.finished || o.id === t.id || o.dir !== t.dir) continue;
    if (o.state === 'pocket' || o.state === 'toDepot') continue;
    const isStalledObstacle = o.state === 'incident' || o.state === 'blocked' ||
      o.state === 'connWait' || !!o.stationHoldForBlock || !!o.freightHaltHeld;
    if (!isStalledObstacle) continue;

    // 自身を待っている／先発させようとしている相手列車には抑止しない
    if (o.passingTargetId === t.id || o.manualConnTargetId === t.id ||
        (o.holdHigherForLower && o.holdHigherForLower.lowerId === t.id)) {
      continue;
    }

    const oPos = getTrainPhysicalContinuum(o);
    if (!oPos || oPos.lineId !== curSt.lineId) continue;

    if (isTrainAtStation(o) && corridorStationSet.has(o.currentStationId)) {
      const oStId = o.currentStationId;
      const oSt = getStation(oStId);
      const oTypeId = getActiveTypeId(o);
      const oType = getTrainType(oTypeId);
      const oLay = oSt && oSt.layout;
      if (oLay && oLay.kind === 'quad') {
        const tStGroup = getEffectiveQuadTrackGroupAtCont(t, NETWORK.getLinePositionMin(oStId), tGroup);
        const oStGroup = getEffectiveQuadTrackGroup(o, getCurrentLeg(o), oPos);
        if (tStGroup !== oStGroup) continue;
      } else if (oLay && oLay.isTerminus4Track && oType.trackGroup !== tGroup) {
        continue;
      }
      if ((o.isPassing || o.freightHaltHeld) && getStationAssignedTrack(o, oStId) !== 'main') {
        continue;
      }
      if (o.isPassing && tPri > getEffectiveTrainPriority(o, oTypeId) && hasStationSiding(oStId, o.dir, o)) {
        continue;
      }
      stationObstacleCounts[oStId] = (stationObstacleCounts[oStId] || 0) + 1;
      const cap = getStationUsableCapacityForTrain(t, oStId, stationTypes[oStId] || activeTypeId);
      if (stationObstacleCounts[oStId] >= cap) {
        return true;
      }
    } else if (!isTrainAtStation(o)) {
      const oLeg = getCurrentLeg(o);
      if (oLeg && corridorSegKeys.has(oLeg.key)) {
        const oGroup = getEffectiveQuadTrackGroup(o, oLeg, oPos);
        const tLegGroup = getEffectiveQuadTrackGroupAtCont(t, oPos.contMin, tGroup);
        if (oLeg.trackType === 'quad' && curLeg.trackType === 'quad' && oGroup !== tLegGroup) {
          continue;
        }
        return true;
      }
    }
  }

  return false;
}

function isSingleTrackDestOccupied(t, destStId) {
  const st = getStation(destStId);
  if (!st || !st.layout || st.layout.isTerminalBay) return false;
  return game.trains.some(o =>
    !o.finished && o.id !== t.id && o.dir === t.dir &&
    o.state !== 'pocket' && o.state !== 'toDepot' &&
    getProximityToStation(o, destStId) < 0.05
  );
}

function findApproachingHigherPriorityTrain(lowerTrain, stId, maxRangeMin = 9.0, allowCoLocated = false) {
  const lowerPos = getTrainPhysicalContinuum(lowerTrain);
  const lowerPri = getEffectiveTrainPriority(lowerTrain, getActiveTypeId(lowerTrain));
  const stObj = getStation(stId);
  const isQuadSt = !!(stObj && stObj.layout && stObj.layout.kind === 'quad');

  return game.trains.find(o => {
    if (o.finished || o.id === lowerTrain.id || o.dir !== lowerTrain.dir) return false;
    if (o.state === 'toDepot' || o.state === 'pocket' || o.state === 'incident' ||
        o.state === 'connWait' || o.state === 'junctionWait' ||
        o.stationHoldForBlock || o.freightHaltHeld) return false;
    const oPri = getEffectiveTrainPriority(o, getActiveTypeId(o));
    if (oPri <= lowerPri) return false;
    if (o.state === 'blocked' && (!!getBlockingDisruptionForTrain(o) || isStationDisrupted(o.currentStationId))) return false;

    // 複々線区間では別線群（電車線の各停等）への待避を行わない
    if (isQuadSt && isFreightTrain(lowerTrain)) {
      const oGrp = getEffectiveQuadTrackGroup(o, getCurrentLeg(o));
      if (oGrp === 'local') return false;
    }

    // stId を通過・経由してさらに先へ向かう列車のみ対象
    const oPassesSt = o.legs.some(l => l.fromSt === stId);
    if (!oPassesSt) return false;

    const oPos = getTrainPhysicalContinuum(o);
    if (oPos.lineId !== lowerPos.lineId) return false;

    const gap = lowerTrain.dir === 'down' ? (lowerPos.contMin - oPos.contMin) : (oPos.contMin - lowerPos.contMin);
    const coLocated = allowCoLocated && getProximityToStation(o, stId) < 0.05;
    return coLocated || (gap > 0 && gap <= maxRangeMin);
  }) || null;
}

function hasDelayForTempPassing(tr) {
  // 遅延3分以下（表示上 +3分 まで）は臨時待避の選択肢を出さずダイヤ通り進行させる
  return !!tr && Math.round(tr.delay || 0) > 3;
}

function tryOpenSidingPassingDecision(lowerTrain, stId) {
  if (isStationDisrupted(stId, lowerTrain)) return false;
  if (isSidingTrackOccupiedByTurnback(stId, lowerTrain.id)) return false;
  if (findCenterSidingReservation(stId, lowerTrain.id)) return false;
  const usable = getUsableSidingTrackEntry(stId, lowerTrain.dir, lowerTrain);
  if (!usable || isSidingOccupiedByTrain(stId, lowerTrain.dir, usable.role, lowerTrain.id)) return false;

  const isYieldingFreightML = isFreightTrain(lowerTrain) && lowerTrain.freightGrade !== 'S';
  const higherBehind = findApproachingHigherPriorityTrain(lowerTrain, stId, 8.5, false);
  if (!higherBehind) return false;

  // 貨物(M/L)はあらゆる旅客列車・貨物Sを優先し、モーダルを出さず自動待避する
  if (isYieldingFreightML) {
    if ((lowerTrain.delay || 0) < 1.5 && (higherBehind.delay || 0) < 2.0 && !hasActiveMainlineHalt()) {
      return false;
    }
    lowerTrain.sidingPlan[stId] = true;
    lowerTrain.stationTracks[stId] = usable.role;
    lowerTrain.decidedSiding[stId] = true;
    lowerTrain.decidedTrack[stId] = true;
    lowerTrain.passingTargetId = higherBehind.id;
    lowerTrain.askedPassing[stId] = true;
    const hName = getTrainType(getActiveTypeId(higherBehind)).name;
    setTrainBubble(lowerTrain, `待避・${hName}先行`, '#64748b', game.simMin + 3);
    return false;
  }

  if (!hasDelayForTempPassing(lowerTrain) && !hasDelayForTempPassing(higherBehind)) return false;
  const jKey = `passing:${stId}:${lowerTrain.id}:${higherBehind.id}`;
  if (game.judgedKeys.has(jKey)) return false;
  game.judgedKeys.add(jKey);
  openPassingDecision(lowerTrain, higherBehind, stId);
  return true;
}

function isTrainHeldOrImpairedForExtraStop(tr) {
  if (!tr || tr.finished) return true;
  if (tr.state === 'incident' || tr.state === 'held' || tr.state === 'blocked' ||
      tr.state === 'connWait' || tr.state === 'pocket' || tr.state === 'toDepot') {
    return true;
  }
  if ((tr.headwayHoldUntil && tr.headwayHoldUntil > game.simMin) ||
      tr.stationHoldForBlock || tr.holdHigherForLower) {
    return true;
  }
  if (getBlockingDisruptionForTrain(tr)) return true;
  return false;
}

function checkPassGapAhead(t, fromStId) {
  const myPos = getTrainPhysicalContinuum(t);
  const myPriority = getTrainType(t.typeId).priority;
  const isDown = t.dir === 'down';

  // 前方を走行中の同方向・下位種別旅客列車（支線・貨物・回送除外）を抽出し、抑止中／非抑止を判定
  const aheadLower = [];
  for (const o of game.trains) {
    if (o.finished || o.id === t.id || o.isBranchService || o.dir !== t.dir || o.lineId !== t.lineId) continue;
    const oTT = getTrainType(o.typeId);
    if (!oTT.canCarryPassengers || oTT.priority >= myPriority) continue;
    const oPos = getTrainPhysicalContinuum(o);
    if (oPos.lineId !== myPos.lineId) continue;
    const ahead = isDown ? (oPos.contMin >= myPos.contMin - 0.15) : (oPos.contMin <= myPos.contMin + 0.15);
    if (!ahead) continue;
    aheadLower.push({ train: o, contMin: oPos.contMin, held: isTrainHeldOrImpairedForExtraStop(o) });
  }

  // 抑止していない先行列車が多数（2本以上）存在する場合は臨時停車の選択肢を出さない
  const unheldAhead = aheadLower.filter(a => !a.held);
  if (unheldAhead.length >= 2) {
    return { maxGap: 0, worstSt: '' };
  }

  // すぐ後方（10分圏内・または同駅で臨時待避中）に支障停止していない続行各停がいる場合は臨時停車を出さない
  const followerCoveringLocal = game.trains.some(o => {
    if (o.finished || o.id === t.id || o.isBranchService || o.dir !== t.dir || o.lineId !== t.lineId) return false;
    const oTT = getTrainType(o.typeId);
    if (oTT.priority >= myPriority || !oTT.canCarryPassengers) return false;
    if (o.state === 'incident' || o.state === 'blocked' || o.state === 'pocket' || o.state === 'toDepot') return false;
    if (o.stationHoldForBlock || getBlockingDisruptionForTrain(o)) return false;
    if (o.state === 'held' && !o.isPassing && !(o.sidingPlan && o.sidingPlan[fromStId])) return false;
    const oPos = getTrainPhysicalContinuum(o);
    if (oPos.lineId !== myPos.lineId) return false;
    const behindGap = isDown ? (myPos.contMin - oPos.contMin) : (oPos.contMin - myPos.contMin);
    if (behindGap < -0.15 || behindGap > 10.0) return false;
    const oEndCont = NETWORK.getLinePositionMin(o.end);
    return isDown ? (oEndCont >= myPos.contMin + 3.0) : (oEndCont <= myPos.contMin - 3.0);
  });
  if (followerCoveringLocal) {
    return { maxGap: 0, worstSt: '' };
  }

  // 実際に前方で下位列車の大幅遅延・抑止・直近の同方向打切り/運休があるかを確認
  const hasAheadDelayOrHeld = aheadLower.some(a => a.held || a.train.delay >= 8);
  const recentTurnback = game.stats && game.stats.lastTurnbackDir === t.dir &&
    (game.simMin - (game.stats.lastTurnbackMin ?? -999)) <= 50;
  const recentCancel = game.stats && game.stats.lastCancelDir === t.dir &&
    (game.simMin - (game.stats.lastCancelMin ?? -999)) <= 50;
  if (!hasAheadDelayOrHeld && !recentTurnback && !recentCancel) {
    return { maxGap: 0, worstSt: '' };
  }

  let maxGap = 0;
  let worstSt = '';
  const dirLastPass = (game.lastPassMin && game.lastPassMin[t.dir]) || {};
  for (let i = t.legIdx; i < t.legs.length; i++) {
    const leg = t.legs[i];
    if (leg.trackType !== 'double') continue;
    const stId = leg.toSt;
    if (stId === t.end) continue;

    // すでに前方にいる非抑止の先発各停が向かっている（t〜stId間にある）駅は空白から除外
    const stContMin = NETWORK.getLinePositionMin(stId);
    const coveredByUnheld = unheldAhead.some(a =>
      isDown ? (a.contMin <= stContMin + 0.05) : (a.contMin >= stContMin - 0.05)
    );

    if (!doesTrainStopAt(t.typeId, stId, t) && !coveredByUnheld) {
      const lastMin = dirLastPass[stId] !== undefined ? dirLastPass[stId] : game.simMin;
      const gap = game.simMin - lastMin;
      if (gap > maxGap) {
        maxGap = gap;
        worstSt = getStation(stId).name;
      }
    }

    // 次の臨時停車判定境界（例：栗江発時点における馬洲）以遠は、その境界到達時に改めて判定する
    const nextBoundarySt = getStation(stId);
    if (nextBoundarySt && nextBoundarySt.extraStopBoundary && nextBoundarySt.extraStopBoundary[t.dir]) {
      break;
    }
  }
  return { maxGap: Math.round(maxGap), worstSt };
}

function computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, extraStop) {
  if (!extraStop && t.delay < 1.0 && t.schedDep[arrStId] !== undefined && game.simMin < t.schedDep[arrStId]) {
    return t.schedDep[arrStId] - game.simMin;
  }
  let dwell = t.delay >= 1.0 ? (nextTT.dwellMin || 0.5) : (getScheduledDwell(nextTypeId, arrStId, t) || 0.5);
  const crowdVal = getChannelDissatForTrain(t, arrStId, nextTypeId);
  if (nextTT.canCarryPassengers && crowdVal > 65) dwell += 0.35;
  if (extraStop) dwell += 0.35;
  // 遅延回復で停車時分を短縮しても所定発車時刻より早発しない
  if (!extraStop && t.schedDep[arrStId] !== undefined && game.simMin < t.schedDep[arrStId]) {
    dwell = Math.max(dwell, t.schedDep[arrStId] - game.simMin);
  }
  return dwell;
}

// ---------------------------------------------------------------------------
// MAIN SIMULATION STEP (STRICT TRACK SEPARATION & ZERO DEADLOCKS)
// ---------------------------------------------------------------------------
const simStepTrainsById = new Map();
const simStepPhysPos = new Map();

function setTrainBubble(t, text, color, untilMin, compact = false) {
  if (t.bubble && t.bubble.text === text && t.bubble.color === color && !!t.bubble.compact === !!compact) {
    t.bubble.untilMin = untilMin;
    return;
  }
  t.bubble = compact ? { text, color, untilMin, compact: true } : { text, color, untilMin };
}

function clearManualConnState(t) {
  t.manualConnTargetId = null;
  t.manualConnFeederSlotId = null;
  t.manualConnHubSt = null;
  t.manualConnFeederSt = null;
  t.manualConnArrivedMin = null;
  t.manualConnElapsed = 0;
  t.manualConnIsAuto = false;
}

function getJunctionWaitBay(leg) {
  if (!leg || !leg.isJunction || !leg.waitBay) return null;
  if (leg.waitBay.dir && leg.dir !== leg.waitBay.dir) return null;
  return leg.waitBay;
}

function getJunctionMergeProg(leg) {
  if (!leg || !leg.isJunction) return 0.5;
  if (typeof BOARD_GEOM !== 'undefined' && BOARD_GEOM.junctions && BOARD_GEOM.junctions[leg.junctionId] &&
      typeof BOARD_GEOM.junctions[leg.junctionId].uWarp === 'number') {
    return BOARD_GEOM.junctions[leg.junctionId].uWarp;
  }
  if (typeof leg.warpSplitFrac === 'number') return leg.warpSplitFrac;
  return 0.5;
}

function isJunctionWaitBayFull(leg, excludeTrainId = null) {
  const wb = getJunctionWaitBay(leg);
  if (!wb) return true;
  const cap = wb.capacity || 1;
  let count = 0;
  for (const o of game.trains) {
    if (o.finished || o.id === excludeTrainId) continue;
    if (o.junctionWaitId === leg.junctionId) {
      count++;
      if (count >= cap) return true;
    }
  }
  return false;
}

function isDisruptionOnNextLeg(d, leg) {
  if (!d || !leg || d.status === 'warning') return false;
  if (d.effect && d.effect.mode === 'slow') return false;
  if (d.kind === 'station') {
    return !!d.stationId && d.stationId === leg.toSt;
  }
  if (d.kind === 'segment') {
    return d.segKey === leg.key || (!!leg.sharedSegmentKey && d.segKey === leg.sharedSegmentKey);
  }
  if (d.kind === 'multi_segment' && d.segKeys) {
    return d.segKeys.has(leg.key) || (!!leg.sharedSegmentKey && d.segKeys.has(leg.sharedSegmentKey));
  }
  return false;
}

function getNextLegBlockingDisruption(t, leg) {
  if (!leg || !game || !Array.isArray(game.disruptions)) return null;
  const grp = typeof getEffectiveQuadTrackGroup === 'function'
    ? getEffectiveQuadTrackGroup(t)
    : getTrainType(getActiveTypeId(t)).trackGroup;
  for (const d of game.disruptions) {
    if (!d || d.status === 'warning') continue;
    if (d.effect && d.effect.mode === 'slow') continue;
    if (d.effect && Array.isArray(d.effect.trackGroups) && !d.effect.trackGroups.includes(grp)) continue;
    if (isDisruptionOnNextLeg(d, leg)) return d;
  }
  return null;
}

function getDisruptionBlockingSingleEntry(t, leg) {
  if (!leg || leg.trackType !== 'single' || !game || !Array.isArray(game.trains)) return null;
  const blk = NETWORK.getSingleBlockForSeg(leg.key);
  if (!blk) return null;
  const oppEndSt = leg.dir === 'down' ? blk.rightSt : blk.leftSt;
  for (const o of game.trains) {
    if (o.finished || o.id === t.id || o.state === 'pocket' || o.state === 'toDepot' || o.state === 'junctionWait') continue;
    const insideBlk = isTrainInsideSingleBlock(o, blk);
    const atOppEnd = o.dir === t.dir && isTrainAtStation(o) && o.currentStationId === oppEndSt;
    if (!insideBlk && !atOppEnd) continue;
    const oDis = getBlockingDisruptionForTrain(o);
    if (oDis) return oDis;
    if (o.state === 'blocked') {
      const oNextDis = getNextLegBlockingDisruption(o, getCurrentLeg(o));
      if (oNextDis) return oNextDis;
    }
  }
  return null;
}

function isTrainInsideSingleBlock(o, blk) {
  if (!o || o.finished || o.state === 'pocket' || o.state === 'toDepot' || o.state === 'junctionWait') return false;
  const oLeg = getCurrentLeg(o);
  if (!oLeg) return false;
  // 接続線待機位置へ前進中（合流点手前）の列車は共有単線区間を占有しない
  if (o.junctionWaitId && oLeg.isJunction && o.junctionWaitId === oLeg.junctionId &&
      o.legProg < getJunctionMergeProg(oLeg)) {
    return false;
  }
  if (!isTrainAtStation(o) && blk.segKeys.has(oLeg.key)) return true;
  if (isTrainAtStation(o) && blk.stationIds.has(o.currentStationId) &&
      o.currentStationId !== blk.leftSt && o.currentStationId !== blk.rightSt) {
    return true;
  }
  return false;
}

function applyTurnbackDepartureSchedule(t, stIdExit, isCenterDirectExit) {
  if (t.pocketIsOriginDeparture) {
    const relMin = t.pocketReleaseMin || t.depMin;
    t.legIdx = 0;
    t.legProg = 0;
    t.currentStationId = stIdExit;
    t.visitedStations = new Set([stIdExit]);
    t.pocketStId = null;
    t.pocketPhase = null;
    t.pocketReleaseIsOrigin = false;
    t.pocketReleaseTpl = null;
    t.pocketReleaseSlotId = null;
    t.pocketReleaseEnd = null;
    t.pocketReleaseMin = 0;
    t.pocketReleaseDestName = null;
    t.pocketReleaseTrainNo = null;
    t.pocketIsOriginDeparture = false;
    t.pocketPts = null;
    t.state = 'dwelling';
    t.dwellLeft = Math.max(0.25, relMin - game.simMin);
    t.delay = Math.max(0, game.simMin - relMin);
    t._posDirty = true;
    resetStationWaitChannel(t, stIdExit, t.typeId);
    if (getTrainType(t.typeId).canCarryPassengers) {
      recordStationServicePass(t.dir, stIdExit);
    }
    if (t.delay >= 2.0) {
      const stName = getStation(stIdExit)?.name || '';
      pushRadio(`${stName} ${formatTime(t.depMin)}発 ${getTrainType(t.typeId).name}・${getDestName(t)}行 出庫遅れ +${Math.round(t.delay)}分`, 'warn');
    }
    flushTrainDelay(t);
    return;
  }

  const depT = Math.max(game.simMin, t.pocketReleaseMin);
  const stExit = getStation(stIdExit);
  const defaultTerm = (typeof ACTIVE_SCENARIO !== 'undefined' && ACTIVE_SCENARIO && ACTIVE_SCENARIO.meta && ACTIVE_SCENARIO.meta.defaultTerminusStationId) || (STATIONS_LIST[0] ? STATIONS_LIST[0].id : '');
  const fallbackEnd = stExit && LINES[stExit.lineId]
    ? (t.dir === 'up' ? LINES[stExit.lineId].stations[0] : LINES[stExit.lineId].stations[LINES[stExit.lineId].stations.length - 1])
    : defaultTerm;
  const reliefEnd = t.pocketReleaseEnd || fallbackEnd;
  const relTpl = t.pocketReleaseTpl || null;
  if (relTpl) {
    if (relTpl.typeId) {
      t.typeId = relTpl.typeId;
      t.type = relTpl.typeId;
    }
    t.serviceId = relTpl.serviceId || null;
    t.via = relTpl.via || null;
    t.idSuffix = relTpl.idSuffix || null;
    t.colorOverride = relTpl.colorOverride || null;
    t.fleetGroup = relTpl.fleetGroup || null;
    t.legTypeOverrides = relTpl.legTypeOverrides || null;
    t.quadTrackGroupOverride = relTpl.quadTrackGroupOverride || null;
    t.segmentRunTimes = relTpl.segmentRunTimes || null;
    t.speedScale = relTpl.speedScale || 1.0;
  } else {
    t.serviceId = null;
    t.via = null;
    t.idSuffix = null;
    t.colorOverride = null;
    t.fleetGroup = null;
    t.legTypeOverrides = null;
    t.quadTrackGroupOverride = null;
    t.segmentRunTimes = null;
    t.speedScale = 1.0;
  }
  t.skipStops = relTpl && relTpl.skipStops ? [...relTpl.skipStops] : null;
  t.mandatoryStops = relTpl && relTpl.mandatoryStops ? [...relTpl.mandatoryStops] : null;
  t.stopStations = relTpl && relTpl.stopStations ? [...relTpl.stopStations] : null;
  t.extraDwell = relTpl && relTpl.extraDwell ? { ...relTpl.extraDwell } : {};
  t.stationDwellOverrides = relTpl && relTpl.stationDwellOverrides ? { ...relTpl.stationDwellOverrides } : null;
  t.scheduledSidings = relTpl && relTpl.scheduledSidings ? { ...relTpl.scheduledSidings } : {};

  const reliefTpl = {
    dir: t.dir,
    typeId: t.typeId,
    start: stIdExit,
    end: reliefEnd,
    via: t.via,
    legTypeOverrides: t.legTypeOverrides,
    segmentRunTimes: t.segmentRunTimes,
    speedScale: t.speedScale,
    skipStops: t.skipStops,
    mandatoryStops: t.mandatoryStops,
    stopStations: t.stopStations,
    extraDwell: t.extraDwell,
    stationDwellOverrides: t.stationDwellOverrides,
  };
  const sched = buildTrainSchedule(reliefTpl, depT);
  t.start = stIdExit;
  t.end = reliefEnd;
  t.legs = sched.legs;
  t.legRunTimes = sched.legRunTimes;
  t.legIdx = 0;
  t.legProg = 0;
  t.currentStationId = stIdExit;
  t.visitedStations = new Set([stIdExit]);
  t.depMin = depT;
  t.schedArr = sched.schedArr;
  t.schedDep = sched.schedDep;
  const originSchedDep = t.pocketReleaseIsOrigin ? (t.pocketReleaseMin || depT) : depT;
  t.delay = Math.max(0, game.simMin - originSchedDep);
  t.reportedDelay = 0;
  t.extraStop = false;
  t.pendingSpecial = null;
  t.activeEventId = null;
  t.activeEventDoneText = '';
  t.specialEndMin = 0;
  t.connWaitEndMin = 0;
  t.yieldOriginHigherId = null;
  t.headwayHoldUntil = 0;
  t.holdHigherForLower = null;
  t.passingTargetId = null;
  t.isPassing = false;
  t.connYieldAuto = false;
  t.stationHoldForBlock = false;
  t.passWaitElapsed = 0;
  t.passReleasedStId = null;
  t.connections = (t.pocketReleaseIsOrigin && relTpl && Array.isArray(relTpl.connections))
    ? relTpl.connections.map(c => ({ ...c }))
    : [];
  t.sidingPlan = { ...t.scheduledSidings };
  t.decidedSiding = Object.fromEntries(Object.keys(t.scheduledSidings).map(k => [k, true]));
  if (isCenterDirectExit) {
    t.sidingPlan[stIdExit] = true;
    t.decidedSiding[stIdExit] = true;
  }
  t.askedTurnback = {};
  t.pendingTurnback = {};
  t.askedPassing = {};
  t.askedConn = {};
  t.autoConnDone = {};
  t.askedHeadwaySt = null;
  t.askedExtraStop = {};
  t.quadReroute = null;
  t.askedReroute = {};
  t.pocketStId = null;
  t.pocketPhase = null;
  t.pocketReleaseIsOrigin = false;
  t.pocketIsSectionOp = false;
  t.askedSectionOp = false;
  t.askedSectionOpImmediate = false;
  t.sectionOpHoldUntil = 0;
  t.sectionOpHoldDone = false;
  t.pendingSectionOpReserve = null;
  t.pocketReleaseTpl = null;
  t.pocketReleaseSlotId = null;
  t.pocketReleaseEnd = null;
  t.pocketReleaseMin = 0;
  t.pocketReleaseDestName = null;
  t.pocketReleaseTrainNo = null;
  t.pocketPts = null;
  t.state = 'dwelling';
  t.dwellLeft = Math.max(0.3, depT - game.simMin);
  t._posDirty = true;
  if (getTrainType(t.typeId).canCarryPassengers) {
    resetStationWaitChannel(t, stIdExit, t.typeId);
    recordStationServicePass(t.dir, stIdExit);
  }
}

function getCachedStepPhysPos(tr) {
  if (!tr) return null;
  if (!tr._posDirty) {
    const cached = simStepPhysPos.get(tr.id);
    if (cached) return cached;
  }
  const pos = getTrainPhysicalContinuum(tr);
  simStepPhysPos.set(tr.id, pos);
  tr._posDirty = false;
  return pos;
}

function updateLastDisruptionActiveMin() {
  if (!game || !game.stats) return;
  const activeNow = game.disruptions.some(d => d.status !== 'warning') ||
    game.trains.some(t => !t.finished && t.state === 'incident');
  if (activeNow) {
    game.stats.lastDisruptionActiveMin = game.simMin;
  }
}

function checkTimedPhaseLogs() {
  if (!game || !game.stats || !Array.isArray(TIMED_PHASE_LOGS)) return;
  updateLastDisruptionActiveMin();
  const loggedMap = game.stats.loggedTimedPhases || (game.stats.loggedTimedPhases = {});
  for (const entry of TIMED_PHASE_LOGS) {
    if (entry.onlyCursedEx && !game.isCursedEx) continue;
    if (loggedMap[entry.id]) continue;
    if (game.simMin < entry.targetMin || game.simMin >= entry.targetMin + 2) continue;
    loggedMap[entry.id] = true;
    const hadDisruptionInWin = (game.stats.lastDisruptionActiveMin || -Infinity) >= (entry.targetMin - entry.lookbackMin);
    const delayThresh = entry.minDelayMin !== undefined ? entry.minDelayMin : 20;
    const hasHeavyDelay = game.trains.some(t => !t.finished && !isFreightTrain(t) && (t.delay || 0) >= delayThresh);
    const isBusy = !!(hadDisruptionInWin && hasHeavyDelay);
    if (entry.countAsBreak !== false) {
      game.stats.timedPhaseTotal = (game.stats.timedPhaseTotal || 0) + 1;
      if (isBusy) game.stats.timedPhaseBusy = (game.stats.timedPhaseBusy || 0) + 1;
    }
    if (entry.statsFlag) game.stats[entry.statsFlag] = isBusy;
    const msg = isBusy ? entry.busyMsg : entry.normalMsg;
    const level = entry.onlyCursedEx ? 'warn' : (isBusy ? 'warn' : 'ok');
    if (typeof pushRadio === 'function') pushRadio(msg, level);
    recordReplayEvent('phase', msg, level);
  }
}

function stepTrainPocket(t, dtMin) {
  const pocketSt = getStation(t.pocketStId);
  const tbCfg = pocketSt && pocketSt.layout && pocketSt.layout.turnback;
  const isDepot = !!(tbCfg && tbCfg.type === 'depot');
  const isCenterDirectExit = !!(tbCfg && tbCfg.type === 'center_siding');

  if (t.pocketPhase === 'entering') {
    t.pocketProg += dtMin / (isCenterDirectExit ? 1.0 : 1.5);
    if (t.pocketProg >= 1) {
      t.pocketProg = 1;
      t.pocketPhase = 'waiting';
      if (!isDepot) {
        t.bubble = {
          text: `${formatTime(t.pocketReleaseMin)}発まで待機`,
          color: '#475569',
          untilMin: t.pocketReleaseMin,
        };
      } else {
        t.bubble = null;
      }
    }
  } else if (t.pocketPhase === 'waiting') {
    const exitLeadMin = isCenterDirectExit ? 0.5 : 1.5;
    if (game.simMin >= t.pocketReleaseMin - exitLeadMin) {
      const stIdExit = t.pocketStId;
      const oppDir = t.dir === 'down' ? 'up' : 'down';
      const nextTypeId = (t.pocketReleaseTpl && t.pocketReleaseTpl.typeId) || t.typeId;
      let exitRole = isCenterDirectExit
        ? 'siding'
        : getTurnbackExitTrackRole(pocketSt, oppDir, getDefaultTrackRoleForType(nextTypeId));
      if (isDepot) {
        const exitEnd = t.pocketReleaseEnd || t.end;
        const exitLegs = (t.pocketReleaseTpl && Array.isArray(t.pocketReleaseTpl.legs))
          ? t.pocketReleaseTpl.legs
          : NETWORK.findRouteLegs(stIdExit, exitEnd);
        const pseudoTpl = {
          ...(t.pocketReleaseTpl || {}),
          dir: oppDir,
          typeId: nextTypeId,
          start: stIdExit,
          end: exitEnd,
          legs: exitLegs,
        };
        const gate = evaluateDepotExit(stIdExit, pseudoTpl);
        if (!gate.ok) {
          t.bubble = {
            text: gate.reason === 'tracks_full' ? 'ホーム空き待ち' : '出区待ち',
            color: '#475569',
            untilMin: game.simMin + 1.0,
          };
          return;
        }
        exitRole = gate.trackRole || exitRole;
      } else if (!isCenterDirectExit && isTurnbackExitTrackOccupied(stIdExit, oppDir, exitRole, t.id)) {
        t.bubble = {
          text: 'ホーム空き待ち',
          color: '#475569',
          untilMin: game.simMin + 1.0,
        };
        return;
      }
      if (t.pocketReleaseTpl && t.pocketReleaseTpl.typeId) {
        t.typeId = t.pocketReleaseTpl.typeId;
        t.type = t.pocketReleaseTpl.typeId;
      }
      if (t.pocketIsSectionOp) {
        t.isBranchService = !!(t.pocketReleaseTpl && t.pocketReleaseTpl.isBranchService);
        t.colorOverride = null;
        t.serviceId = null;
        t.fleetGroup = getFleetGroup({ typeId: 'local', isBranchService: t.isBranchService, lineId: stIdExit ? (getStation(stIdExit)?.lineId || null) : null });
      }
      t.dir = oppDir;
      t.end = t.pocketReleaseEnd || t.end;
      t.stationTracks = { [stIdExit]: exitRole };
      t.decidedTrack = { [stIdExit]: true };
      t.destName = t.pocketReleaseDestName || null;
      t.isLastTrain = !!(t.pocketReleaseTpl && t.pocketReleaseTpl.isLastTrain);
      if (t.pocketReleaseTrainNo) t.trainNo = t.pocketReleaseTrainNo;
      // 折り返し後は新しい表示用列番を持てる（編成の追跡は consistId で行う）
      t.displayTrainNo = t.pocketReleaseDisplayTrainNo || (t.pocketReleaseTpl && t.pocketReleaseTpl.displayTrainNo) || null;
      if (t.pocketReleaseIsOrigin && t.pocketReleaseSlotId) {
        t.slotId = t.pocketReleaseSlotId;
      } else {
        t.slotId = `turnback:${t.id}:${Math.round(t.pocketReleaseMin * 10)}`;
      }
      t.bubble = {
        text: t.typeId === 'deadhead' ? `回送 ${getDestName(t)}行` : `折り返し ${getDestName(t)}行`,
        color: t.typeId === 'deadhead' ? '#475569' : '#0284c7',
        untilMin: t.pocketReleaseMin + 3,
      };
      if (isCenterDirectExit) {
        applyTurnbackDepartureSchedule(t, stIdExit, true);
      } else {
        t.pocketPhase = 'exiting';
        t.pocketProg = 0;
        t.pocketPts = getTurnbackPolyline(stIdExit, exitRole, 'exit', oppDir);
      }
    }
  } else if (t.pocketPhase === 'exiting') {
    t.pocketProg += dtMin / getDepotExitDurMin(t.pocketStId);
    if (t.pocketIsOriginDeparture) {
      t.delay = Math.max(0, game.simMin - (t.pocketReleaseMin || t.depMin));
    }
    if (t.pocketProg >= 1) {
      applyTurnbackDepartureSchedule(t, t.pocketStId, false);
    }
  }
}

function stepTrainIncident(t, atSt, curStId, activeTypeId) {
  t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
  if (game.simMin >= t.specialEndMin) {
    const added = Math.max(0, Math.round(t.delay - t.specialStartDelay));
    const doneMsg = t.activeEventDoneText || '確認完了';
    t.activeEventId = null;
    t.activeEventDoneText = '';
    // 所定停車時間内に完了した場合は早発せず残余停車時間まで待機
    const remainSched = (atSt && t.schedDep[curStId] !== undefined && doesTrainStopAt(activeTypeId, curStId, t))
      ? (t.schedDep[curStId] - game.simMin)
      : 0;
    if (remainSched > 1e-6) {
      t.dwellLeft = remainSched;
      t.state = 'dwelling';
    } else {
      t.state = 'running';
    }
    const suffix = added >= 1 ? ` (+${added}分)` : '';
    flushTrainDelay(t);
    t.bubble = { text: `${doneMsg}${suffix}`, color: '#059669', untilMin: game.simMin + 4 };
    pushRadio(`${t.specialStName} ${doneMsg}${suffix}`, 'ok');
  }
}

function stepTrainConnWait(t, curStId) {
  t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
  if (game.simMin >= t.connWaitEndMin) {
    const doneMsg = t.connWaitDoneText || '接続完了・発車';
    flushTrainDelay(t);
    t.state = 'running';
    t.bubble = { text: doneMsg, color: '#059669', untilMin: game.simMin + 3 };
    const st = getStation(curStId);
    pushRadio(`${st ? st.name : ''} ${doneMsg}`, 'ok');
  }
}

function stepTrainManualConnection(t, curStId, dtMin, phase) {
  const hubStId = t.manualConnHubSt;
  const schedDepHub = t.schedDep[curStId] !== undefined ? t.schedDep[curStId] : game.simMin;

  if (t.manualConnArrivedMin !== null) {
    if (game.simMin - t.manualConnArrivedMin < 0.8) {
      t.state = 'held';
      t.manualConnElapsed += dtMin;
      t.delay = Math.max(0, game.simMin - schedDepHub);
      return true;
    }
    if (t.manualConnIsAuto) t.autoConnDone[hubStId] = true;
    flushTrainDelay(t);
    clearManualConnState(t);
    t.bubble = { text: '接続完了・発車', color: '#059669', untilMin: game.simMin + 3 };
    return false;
  }

  let target = (typeof t.manualConnTargetId === 'number')
    ? simStepTrainsById.get(t.manualConnTargetId)
    : null;
  if (target && (target.finished || target.state === 'toDepot' || target.state === 'pocket')) {
    target = null;
  }
  if (!target) {
    target = game.trains.find(o =>
      (o.id === t.manualConnTargetId || (t.manualConnFeederSlotId && o.slotId === t.manualConnFeederSlotId)) &&
      o.state !== 'toDepot' && o.state !== 'pocket'
    );
  }
  let queuedTarget = null;
  if (!target && t.manualConnFeederSlotId) {
    queuedTarget = (game.delayedEntries || []).find(e => e.tpl && e.tpl.slotId === t.manualConnFeederSlotId)
      || (game.pendingDepartures || []).find(w => w.tpl && w.tpl.slotId === t.manualConnFeederSlotId)
      || null;
  }
  if (target && typeof t.manualConnTargetId === 'string') {
    t.manualConnTargetId = target.id;
  }
  const sameTrackDynamicBlocked = target && !target.finished &&
    hubStId === t.manualConnFeederSt && target.dir === t.dir &&
    isDynamicTrackStation(hubStId, t.dir) &&
    target.decidedTrack[hubStId] &&
    getStationAssignedTrack(target, hubStId) === getStationAssignedTrack(t, hubStId) &&
    getProximityToStation(target, hubStId) <= 0.35 && !target.visitedStations.has(hubStId);
  const sameTrackQuadBlocked = target && !target.finished &&
    !isDynamicTrackStation(hubStId, t.dir) &&
    isSameTrackFeederBlockedBehind(t, target, hubStId, t.manualConnFeederSt);
  const blockedSameTrack = !!(sameTrackDynamicBlocked || sameTrackQuadBlocked);

  const targetDelay = target
    ? target.delay
    : (queuedTarget ? Math.max(queuedTarget.initDelay || 0, game.simMin - queuedTarget.dep) : 0);
  const suppressThroughDelayedModal = !!(t.isThroughService && t.isBranchService && Array.isArray(CONNECTION_RULES) && CONNECTION_RULES.some(r => r && r.hubStation === hubStId && r.suppressThroughDelayedModal));
  const connModalMinDelay = typeof getConnModalThresholdMin === 'function' ? getConnModalThresholdMin(game) : 4.5;
  const escalated = !suppressThroughDelayedModal && t.manualConnIsAuto && (target || queuedTarget) &&
    !(target && (target.visitedStations.has(t.manualConnFeederSt) || target.finished)) &&
    (!target || !target.finished) && targetDelay >= connModalMinDelay && !t.askedConn[hubStId] && canOpenDecisionNow(phase);
  if (!target && t.manualConnFeederSlotId && game.completedSlotIds && game.completedSlotIds.has(t.manualConnFeederSlotId)) {
    t.manualConnArrivedMin = game.simMin;
    t.state = 'held';
    t.manualConnElapsed += dtMin;
    t.delay = Math.max(0, game.simMin - schedDepHub);
    return true;
  }
  const autoConnMaxWait = typeof getAutoConnMaxWaitMin === 'function' ? getAutoConnMaxWaitMin(game) : 8.0;
  const maxWait = t.manualConnIsAuto ? autoConnMaxWait : 25.0;

  if (!escalated && (target || queuedTarget) && !blockedSameTrack && t.manualConnElapsed < maxWait) {
    const targetArrived = target ? (target.visitedStations.has(t.manualConnFeederSt) || target.finished) : false;
    if (targetArrived) {
      t.manualConnArrivedMin = game.simMin;
      if (target && !target.finished && target.dir === t.dir && hubStId === t.manualConnFeederSt &&
          target.end !== hubStId && getEffectiveTrainPriority(t, getActiveTypeId(t)) > getEffectiveTrainPriority(target, getActiveTypeId(target))) {
        target.sidingPlan[hubStId] = true;
        target.decidedSiding[hubStId] = true;
        target.passingTargetId = t.id;
        target.connYieldAuto = true;
        target.askedPassing[hubStId] = true;
      }
    } else if (t.manualConnIsAuto) {
      const dInt = Math.round(targetDelay);
      setTrainBubble(t, dInt >= 1 ? `接続待ち (+${dInt}分)` : '接続待ち', '#0284c7', game.simMin + 1.5);
    } else {
      const connTypeName = target
        ? getTrainType(getActiveTypeId(target)).name
        : (queuedTarget && queuedTarget.tpl ? getTrainType(queuedTarget.tpl.typeId).name : '');
      const dInt = Math.round(targetDelay);
      const baseLabel = connTypeName ? `${connTypeName}接続待ち` : '接続待ち';
      setTrainBubble(t, dInt >= 1 ? `${baseLabel} (+${dInt}分)` : baseLabel, '#0284c7', game.simMin + 1.5);
    }
    t.state = 'held';
    t.manualConnElapsed += dtMin;
    t.delay = Math.max(0, game.simMin - schedDepHub);
    return true;
  }

  if (blockedSameTrack) {
    const hName = getStation(hubStId)?.name || '';
    const fTypeName = target ? getTrainType(getActiveTypeId(target)).name : '';
    const kindStr = t.manualConnIsAuto ? '自動接続待ち' : '手動接続待ち';
    pushRadio(`${hName} ${kindStr}解除（同一線群後方の${fTypeName}が到着できないため）`, 'warn');
    recordReplayEvent('connection', `${hName} ${kindStr}解除（後方閉塞）`, 'warn', curStId);
    if (t.manualConnIsAuto) t.autoConnDone[hubStId] = true;
    else t.askedConn[hubStId] = true;
    if (t.bubble && t.bubble.text && t.bubble.text.includes('接続待ち')) t.bubble = null;
    flushTrainDelay(t);
    clearManualConnState(t);
    return false;
  }

  if (t.manualConnIsAuto) t.autoConnDone[hubStId] = true;
  if (t.bubble && t.bubble.text && t.bubble.text.includes('接続待ち')) t.bubble = null;
  flushTrainDelay(t);
  clearManualConnState(t);
  return false;
}

function isBlockedBySingleTrack(t, curStId, leg) {
  const blk = NETWORK.getSingleBlockForSeg(leg.key);
  if (!blk) return false;
  const isEntry = leg.dir === 'down'
    ? blk.entryNodesLeft.has(curStId)
    : blk.entryNodesRight.has(curStId);
  if (!isEntry) return false;

  const oppEndSt = leg.dir === 'down' ? blk.rightSt : blk.leftSt;
  const oppEntryNodes = leg.dir === 'down' ? blk.entryNodesRight : blk.entryNodesLeft;

  let oppInside = false;
  let sameInside = false;
  let oppWaitingHigher = false;
  for (const o of game.trains) {
    if (o.finished || o.id === t.id) continue;
    if (isTrainInsideSingleBlock(o, blk)) {
      if (o.dir !== t.dir) { oppInside = true; break; }
      sameInside = true;
    } else if (!oppWaitingHigher && o.dir !== t.dir &&
        isTrainAtStation(o) && oppEntryNodes.has(o.currentStationId)) {
      const oNext = getCurrentLeg(o);
      if (oNext && blk.segKeys.has(oNext.key) &&
          o.dwellLeft <= 1e-6 && !o.manualConnTargetId && o.state !== 'incident' &&
          !isSingleTrackDestOccupied(o, curStId) &&
          (o.depMin < t.depMin || (o.depMin === t.depMin && o.id < t.id))) {
        oppWaitingHigher = true;
      }
    }
  }
  const destBusy = (!oppInside && !sameInside && !oppWaitingHigher) && isSingleTrackDestOccupied(t, oppEndSt);
  return !!(oppInside || sameInside || destBusy || oppWaitingHigher);
}

function handleTrainStationArrival(t, leg, activeTT, phase, band) {
  const arrStId = leg.toSt;
  t.legIdx++;
  t.legProg = 0;
  t.currentStationId = arrStId;
  t.junctionWaitId = null;
  t._loggedConnWaitDisKey = null;
  t._posDirty = true;
  t.visitedStations.add(arrStId);
  t.passWaitElapsed = 0;

  if (t.schedArr[arrStId] !== undefined) {
    const rawD = game.simMin - t.schedArr[arrStId];
    t.delay = rawD >= 0.6 ? rawD : 0;
  }

  const arrSt = getStation(arrStId);
  const nextLegAfter = getCurrentLeg(t);
  const nextTypeId = getActiveTypeId(t, nextLegAfter);
  const nextTT = getTrainType(nextTypeId);

  // 割り込み1: 事前予約済み中線打ち切り折返し到着（ワープなしで中線待機へ移行）
  const plannedTb = t.pendingTurnback && t.pendingTurnback[arrStId];
  if (plannedTb) {
    delete t.pendingTurnback[arrStId];
    const slot = plannedTb.slot;
    if (plannedTb.isSectionOp && plannedTb.intervalAfterArrivalMin > 0) {
      slot.depAtSt = game.simMin + plannedTb.intervalAfterArrivalMin;
    }
    enterTurnbackPocket(t, arrStId, slot, 'waiting', 'siding');
    t.bubble = {
      text: `${formatTime(slot.depAtSt)}発まで待機`,
      color: '#475569',
      untilMin: slot.depAtSt,
    };
    return { finished: false, decisionOpened: false };
  }

  // 次駅予告トラブル（到着時の打ち切り／臨時停車判断より先に確定させ、喪失を防止）
  if (t.pendingSpecial && arrStId === t.pendingSpecial.stId) {
    const sp = t.pendingSpecial;
    t.pendingSpecial = null;
    const ev = getAccidentEvent(sp.eventId);
    if (ev) {
      activateTrainIncident(t, ev, sp.dur, arrStId);
      if (nextTT.canCarryPassengers && doesTrainStopAt(nextTypeId, arrStId, t)) {
        resetStationWaitChannel(t, arrStId, nextTypeId);
        recordStationServicePass(t.dir, arrStId);
      }
      return { finished: false, decisionOpened: false };
    }
  }

  // 割り込み1a: 引き上げ線折返し型（栗江など）の区間運転は既存打ち切りより優先し、実施しなくても打ち切りを続けて出さない
  const arrSecCfg = arrSt && arrSt.layout && arrSt.layout.sectionOp;
  if (arrSecCfg && arrSecCfg.role === 'turnback_pocket') {
    const pocketSop = evaluateSectionOpCandidate(t, arrStId, nextTypeId, phase);
    if (pocketSop) {
      t.askedSectionOp = true;
      t.askedTurnback[arrStId] = true;
      const jKey = `sectionOp:${arrStId}:${t.id}`;
      if (!game.judgedKeys.has(jKey)) {
        game.judgedKeys.add(jKey);
        t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, false);
        t.state = 'dwelling';
        if (typeof openSectionOpDecision === 'function') {
          openSectionOpDecision(t, arrStId, pocketSop);
          return { finished: false, decisionOpened: true };
        }
      }
    }
  }

  // 割り込み1b: 大幅遅延時の打ち切り折返し判断（引き上げ線・車庫等、中線除く既存方式）
  const arrTbCfg = arrSt && arrSt.layout && arrSt.layout.turnback;
  if (arrTbCfg && arrTbCfg.type !== 'center_siding' && !(t.askedTurnback && t.askedTurnback[arrStId])) {
    const tbCand = evaluateTurnbackCandidate(t, arrStId, nextTypeId, leg, phase);
    if (tbCand) {
      t.askedTurnback[arrStId] = true;
      const jKey = `turnback:${arrStId}:${t.id}`;
      if (!game.judgedKeys.has(jKey)) {
        game.judgedKeys.add(jKey);
        if (tbCand.stopsAtSt) {
          t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, false);
          t.state = 'dwelling';
        } else {
          t.dwellLeft = 0;
        }
        openTurnbackDecision(t, arrStId, isTurnbackTrackFull(arrStId, t.id), !tbCand.stopsAtSt);
        return { finished: false, decisionOpened: true };
      }
    }
  }

  // 割り込み1c: 抑止に伴う区間運転実施判断（中線アプローチ型・単線内折返し型）
  const sopCand = evaluateSectionOpCandidate(t, arrStId, nextTypeId, phase);
  if (sopCand) {
    if (sopCand.needHold) {
      t.sectionOpHoldUntil = game.simMin + (sopCand.holdMin || 8.0);
      t.sectionOpHoldLineId = sopCand.lineId;
      t.dwellLeft = 0;
      t.state = 'held';
      resetStationWaitChannel(t, arrStId, nextTypeId);
      recordStationServicePass(t.dir, arrStId);
      setTrainBubble(t, '抑止！', '#dc2626', t.sectionOpHoldUntil);
      pushRadio(`${arrSt ? arrSt.name : ''} 中線使用中のため${Math.round(sopCand.holdMin || 8)}分抑止`, 'warn');
      return { finished: false, decisionOpened: false };
    }
    if (sopCand.role === 'immediate_center_siding' && sopCand.immediateTrain) {
      const immTrain = sopCand.immediateTrain;
      immTrain.askedSectionOpImmediate = true;
      const jKey = `sectionOpImm:${sopCand.turnbackStId}:${immTrain.id}`;
      if (!game.judgedKeys.has(jKey)) {
        game.judgedKeys.add(jKey);
        t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, false);
        t.state = 'dwelling';
        resetStationWaitChannel(t, arrStId, nextTypeId);
        recordStationServicePass(t.dir, arrStId);
        if (typeof openSectionOpDecision === 'function') {
          openSectionOpDecision(immTrain, sopCand.turnbackStId, sopCand);
          return { finished: false, decisionOpened: true };
        }
      }
    } else {
      t.askedSectionOp = true;
      const jKey = `sectionOp:${arrStId}:${t.id}`;
      if (!game.judgedKeys.has(jKey)) {
        game.judgedKeys.add(jKey);
        t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, false);
        t.state = 'dwelling';
        if (typeof openSectionOpDecision === 'function') {
          openSectionOpDecision(t, arrStId, sopCand);
          return { finished: false, decisionOpened: true };
        }
      }
    }
  }

  // 割り込み2: 快速等の臨時停車判断（extraStopBoundary 指定駅で動作）
  if (nextTT.canExtraStop && !t.extraStop && !(t.askedExtraStop && t.askedExtraStop[arrStId]) && canOpenDecisionNow(phase) &&
      arrSt && arrSt.extraStopBoundary && arrSt.extraStopBoundary[t.dir] && arrStId !== t.end) {
    const { maxGap, worstSt } = checkPassGapAhead(t, arrStId);
    const gapThresh = Math.max(25, Math.round((band.nominalHeadwayMin || 15) * 2.33));
    if (maxGap >= gapThresh) {
      if (!t.askedExtraStop || typeof t.askedExtraStop !== 'object') t.askedExtraStop = {};
      t.askedExtraStop[arrStId] = true;
      const jKey = `extrastop:${arrStId}:${t.id}`;
      if (!game.judgedKeys.has(jKey)) {
        game.judgedKeys.add(jKey);
        t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, false);
        t.state = 'dwelling';
        resetStationWaitChannel(t, arrStId, nextTypeId);
        recordStationServicePass(t.dir, arrStId);
        openExtraStopDecision(t, arrStId, maxGap, worstSt);
        return { finished: false, decisionOpened: true };
      }
    }
  }

  // 終点到達処理（車庫入庫あり vs 通常終着）
  if (arrStId === t.end || t.legIdx >= t.legs.length) {
    flushTrainDelay(t);
    if (activeTT.canCarryPassengers) recordStationServicePass(t.dir, arrStId);
    if ((t.isLastTrain || isEffectivelyLastTrain(t)) && activeTT.canCarryPassengers && t.delay > game.stats.finalTrainDelay) {
      game.stats.finalTrainDelay = t.delay;
    }
    if (shouldTerminusEnterDepot(t, arrStId)) {
      t.dwellLeft = t.delay >= 1.0 ? 0.7 : 2.0;
      t.state = 'dwelling';
      return { finished: false, decisionOpened: false };
    }
    const pocketSlot = findTerminusPocketSlot(t, arrStId);
    if (pocketSlot) {
      reserveTurnbackOriginSlot(pocketSlot);
      t.pendingPocketSlot = pocketSlot;
      t.dwellLeft = t.delay >= 1.0 ? 0.7 : 1.5;
      t.state = 'dwelling';
      return { finished: false, decisionOpened: false };
    }
    markTrainCompleted(t);
    releaseTrainToFleetPool(t, arrStId);
    return { finished: true, decisionOpened: false };
  }

  // 全線ストップ中の貨物収容到着判定（至近の待避線、23時以降は最寄り駅でも抑止）
  if (isFreightTrain(t) && hasActiveMainlineHaltForTrain(t)) {
    const isLateNight = game.simMin >= 23 * 60;
    const usableHere = getUsableSidingTrackEntry(arrStId, t.dir, t);
    const alreadyBusyHere = usableHere ? isSidingOccupiedByTrain(arrStId, t.dir, usableHere.role, t.id) : true;
    const nextForwardTarget = findNearestFreightStowTarget(t);

    if (usableHere && !alreadyBusyHere) {
      t.sidingPlan[arrStId] = true;
      t.stationTracks[arrStId] = usableHere.role;
      t.decidedSiding[arrStId] = true;
      t.decidedTrack[arrStId] = true;
      holdFreightTrainForHalt(t, arrStId);
      t.dwellLeft = 0;
      t.state = 'held';
      setTrainBubble(t, '貨物抑止中', '#334155', game.simMin + 1.5);
      return { finished: false, decisionOpened: false };
    }
    if (arrStId === t.freightStowTargetStId && !(t.scheduledSidings && t.scheduledSidings[arrStId])) {
      t.sidingPlan[arrStId] = false;
      if (t.stationTracks && t.stationTracks[arrStId]) delete t.stationTracks[arrStId];
    }
    if (isLateNight || !nextForwardTarget) {
      holdFreightTrainForHalt(t, arrStId);
      t.dwellLeft = 0;
      t.state = 'held';
      setTrainBubble(t, '貨物抑止中', '#334155', game.simMin + 1.5);
      return { finished: false, decisionOpened: false };
    }
    t.freightStowTargetStId = nextForwardTarget.stId;
    t.sidingPlan[nextForwardTarget.stId] = true;
    t.stationTracks[nextForwardTarget.stId] = nextForwardTarget.role;
    t.decidedSiding[nextForwardTarget.stId] = true;
    t.decidedTrack[nextForwardTarget.stId] = true;
    setTrainBubble(t, `${getStation(nextForwardTarget.stId)?.name || ''}へ収容中`, '#64748b', game.simMin + 1.5);
    return { finished: false, decisionOpened: false };
  }

  // 中間駅停車処理
  const normalStop = doesTrainStopAt(nextTypeId, arrStId, t);
  const extraStop = (nextTT.canExtraStop && t.extraStop && leg.trackType === 'double' && !normalStop);
  if (normalStop || extraStop) {
    t.dwellLeft = computeStationArrivalDwell(t, arrStId, nextTypeId, nextTT, extraStop);
    t.state = 'dwelling';
    resetStationWaitChannel(t, arrStId, nextTypeId);
    if (nextTT.canCarryPassengers) recordStationServicePass(t.dir, arrStId);
  }
  return { finished: false, decisionOpened: false };
}

function updateDetourExpress() {
  if (!game || game.mode !== 'continuous' || game.difficulty === 'peaceful') return;
  if (typeof DETOUR_EXPRESS_CONFIG === 'undefined' || !DETOUR_EXPRESS_CONFIG || typeof buildDetourExpressSlotsForSet !== 'function') return;
  const cfg = DETOUR_EXPRESS_CONFIG;
  const maxSets = cfg.maxSets || 0;
  if (maxSets <= 0) return;
  if (!game.detourExpress) {
    game.detourExpress = { decided: Array(maxSets).fill(false), active: false, setsConfirmed: 0, endedLogged: false, slots: [] };
  }
  const d = game.detourExpress;
  const t = game.simMin;
  const msgs = cfg.radioMessages || {};
  const msgStart = msgs.start || '他線が強風による運転見合わせとなったため、特急が迂回運行します。';
  const msgExtend = msgs.extend || '他線の運転見合わせが続いているため、特急が引き続き迂回運行します。';
  const msgStop = msgs.stopEarly || '他線の強風が弱まったため、迂回運行は順次終了します。';
  const msgEnded = msgs.ended || '他線の強風が弱まったため、迂回運行は順次終了します。';

  // 初回・継続判定を maxSets 分ループで汎用処理
  for (let i = 0; i < maxSets; i++) {
    const decisionTime = Array.isArray(cfg.decisionTimes) ? cfg.decisionTimes[i] : undefined;
    if (decisionTime === undefined || d.decided[i] || t < decisionTime) continue;
    d.decided[i] = true;
    if (i === 0) {
      const prob = (cfg.startProbs && cfg.startProbs[game.difficulty]) || 0;
      if (Math.random() < prob) {
        d.active = true;
        d.setsConfirmed = 1;
        const newSlots = buildDetourExpressSlotsForSet(0);
        game.timetable.push(...newSlots);
        rebuildTimetableRuntimeIndexes();
        d.slots.push(...newSlots);
        game.stats.detourExpressCount = (game.stats.detourExpressCount || 0) + newSlots.length;
        if (typeof pocketTimetableCache !== 'undefined' && pocketTimetableCache) pocketTimetableCache.clear();
        pushRadio(msgStart, 'warn');
        recordReplayEvent('external_delay', `強風による迂回特急の運行開始（${cfg.startHour || 13}:00〜）`, 'warn', null);
      }
    } else if (d.active && d.setsConfirmed === i) {
      const prob = (cfg.continueProbs && cfg.continueProbs[game.difficulty]) || 0;
      if (Math.random() < prob) {
        d.setsConfirmed = i + 1;
        const newSlots = buildDetourExpressSlotsForSet(i);
        game.timetable.push(...newSlots);
        rebuildTimetableRuntimeIndexes();
        d.slots.push(...newSlots);
        game.stats.detourExpressCount = (game.stats.detourExpressCount || 0) + newSlots.length;
        if (typeof pocketTimetableCache !== 'undefined' && pocketTimetableCache) pocketTimetableCache.clear();
        pushRadio(msgExtend, 'warn');
        const extNote = (i + 1 === maxSets) ? `強風継続により迂回特急を1時間延長（最大${maxSets}セット）` : '強風継続により迂回特急を1時間延長';
        recordReplayEvent('external_delay', extNote, 'warn', null);
      } else {
        d.active = false;
        d.endedLogged = true;
        pushRadio(msgStop, 'normal');
        recordReplayEvent('external_delay', '強風弱まり迂回運行は順次終了', 'normal', null);
      }
    }
  }

  // 最大セット運行時は終了時刻に必ず終了ログを表示
  if (d.setsConfirmed === maxSets && !d.endedLogged && cfg.endLogTime !== undefined && t >= cfg.endLogTime) {
    d.active = false;
    d.endedLogged = true;
    pushRadio(msgEnded, 'normal');
    recordReplayEvent('external_delay', '強風弱まり迂回運行は順次終了', 'normal', null);
  }
}

function updateSim(dtMin) {
  game._inUpdateSimStep = true;
  game.simMin += dtMin;
  game._lastStepView = null;
  game._lastStepViewSimMin = null;
  updateDetourExpress();
  spawnScheduledTrains();
  updateEvents();
  checkTimedPhaseLogs();

  const phase = getActivePhase();
  const band = getActiveTimeBand();

  syncMainlineHaltState();
  const mainlineHaltNow = hasActiveMainlineHalt();

  // サブステップ冒頭の O(N) 事前パス（ID索引・物理位置キャッシュ・各種アクティブ件数）
  simStepTrainsById.clear();
  simStepPhysPos.clear();
  let activeIncidentCount = 0;
  let stalledObstacleCount = 0;
  let manualConnWaiterCount = 0;
  let anyFinished = false;
  for (let i = 0; i < game.trains.length; i++) {
    const o = game.trains[i];
    if (o.finished) {
      anyFinished = true;
      continue;
    }
    simStepTrainsById.set(o.id, o);
    if (o.state === 'incident') activeIncidentCount++;
    if (o.state === 'incident' || o.state === 'blocked' || o.state === 'connWait' || o.stationHoldForBlock || o.freightHaltHeld) {
      stalledObstacleCount++;
    }
    if (o.manualConnHubSt) manualConnWaiterCount++;
    if (o.state !== 'pocket' && o.state !== 'toDepot') {
      simStepPhysPos.set(o.id, getTrainPhysicalContinuum(o));
      o._posDirty = false;
    } else {
      o._posDirty = true;
    }
  }

  for (const t of game.trains) {
    if (t.finished) {
      anyFinished = true;
      continue;
    }
    if (t.bubble && t.bubble.untilMin && game.simMin >= t.bubble.untilMin) {
      t.bubble = null;
    }

    const atSt = isTrainAtStation(t);
    const curStId = t.currentStationId;
    const leg = getCurrentLeg(t);
    const activeTypeId = getActiveTypeId(t, leg);
    const activeTT = getTrainType(activeTypeId);

    // 0. 車庫入庫中
    if (t.state === 'toDepot') {
      t.pocketProg += dtMin / 1.4;
      if (t.pocketProg >= 1) {
        markTrainCompleted(t);
        anyFinished = true;
        releaseTrainToFleetPool(t, t.pocketStId || t.end);
      }
      continue;
    }

    // 1. 引き上げ線 / 車庫 / 中線 折り返し待機
    if (t.state === 'pocket') {
      stepTrainPocket(t, dtMin);
      continue;
    }

    // 2. 単独列車トラブル（データ駆動: 車内清掃・急病人救護および将来の追加イベント）
    if (t.state === 'incident') {
      stepTrainIncident(t, atSt, curStId, activeTypeId);
      continue;
    }

    // 3. 強制他路線接続待ち
    if (t.state === 'connWait') {
      stepTrainConnWait(t, curStId);
      continue;
    }

    // 4. 駅・区間全列車抑止トラブル ＆ 接続線待機位置の自動制御（属性駆動：leg.waitBay）
    const activeDis = getBlockingDisruptionForTrain(t);
    const wb = getJunctionWaitBay(leg);
    const mergeProg = wb ? getJunctionMergeProg(leg) : 0.5;
    const nextLegDis = wb ? (getNextLegBlockingDisruption(t, leg) || getDisruptionBlockingSingleEntry(t, leg)) : null;
    const curStDis = (atSt && activeDis && activeDis.kind === 'station' && activeDis.stationId === curStId) ? activeDis : null;
    let pendingJunctionWaitDis = null;

    if (t.state !== 'junctionWait' && t.junctionWaitId && (!nextLegDis || !leg || !leg.isJunction || t.legProg >= mergeProg)) {
      if (!nextLegDis && leg && leg.isJunction && wb && t.legProg < mergeProg &&
          leg.trackType === 'single' && isBlockedBySingleTrack(t, leg.fromSt, leg)) {
        if (t.legProg < wb.waitProg) {
          const runTimeToBay = t.legRunTimes[t.legIdx] || getSegmentRunTime(leg, activeTypeId, t);
          t.legProg = Math.min(wb.waitProg, t.legProg + (dtMin / runTimeToBay));
          t._posDirty = true;
        }
        t.state = t.legProg >= wb.waitProg - 1e-9 ? 'junctionWait' : 'running';
        if (t.legProg >= wb.waitProg - 1e-9) t.legProg = wb.waitProg;
        t.stationHoldForBlock = false;
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        setTrainBubble(t, '行き違い待ち', '#0284c7', game.simMin + 1.2);
        continue;
      }
      t.junctionWaitId = null;
    }

    if (t.state === 'junctionWait') {
      const waitDis = nextLegDis;
      const waitBlockedBySingle = !!(leg && leg.trackType === 'single' && isBlockedBySingleTrack(t, leg.fromSt, leg));
      if (waitDis || waitBlockedBySingle) {
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        setTrainBubble(t, waitDis ? '接続線待機' : '行き違い待ち', waitDis ? '#059669' : '#0284c7', game.simMin + 1.2);
        continue;
      }
      t.junctionWaitId = null;
      t.state = 'running';
      if (t.bubble && (t.bubble.text === '接続線待機' || t.bubble.text === '行き違い待ち')) t.bubble = null;
      flushTrainDelay(t);
      const jFromName = (leg && getStation(leg.fromSt)?.name) || '';
      const jToName = (leg && getStation(leg.toSt)?.name) || '';
      pushRadio(`接続線待機の${getTrainType(activeTypeId).name}・${getDestName(t)}行、${jToName}へ運転再開`, 'ok');
      if (jFromName) recordReplayEvent('disruption', `接続線待機から${jToName}へ再開`, 'ok', leg.fromSt);
    } else if (activeDis || nextLegDis) {
      if (atSt && leg && wb && !curStDis && nextLegDis) {
        // 接続線待機の対象列車は、停車時分と接続待ちを凍結させずに完了させてから退避判定へ進む
        pendingJunctionWaitDis = nextLegDis;
      } else if (!atSt && leg && wb && nextLegDis && t.legProg > 0 && t.legProg < mergeProg &&
          !isJunctionWaitBayFull(leg, t.id)) {
        if (t.legProg < wb.waitProg) {
          // 待機位置より手前：その場で停止せず、接続線待機位置まで進んで待機へ移る（容量1を即時予約）
          const runTimeToBay = t.legRunTimes[t.legIdx] || getSegmentRunTime(leg, activeTypeId, t);
          const nextBayProg = Math.min(wb.waitProg, t.legProg + (dtMin / runTimeToBay));
          t.junctionWaitId = leg.junctionId;
          t.legProg = nextBayProg;
          t.stationHoldForBlock = false;
          t._posDirty = true;
          t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
          if (t.legProg >= wb.waitProg - 1e-9) {
            t.legProg = wb.waitProg;
            t.state = 'junctionWait';
            if (game.stats) game.stats.junctionWaitCount = (game.stats.junctionWaitCount || 0) + 1;
            setTrainBubble(t, '接続線待機', '#059669', game.simMin + 1.5);
            const jFromName = getStation(leg.fromSt)?.name || leg.fromSt;
            const jToName = getStation(leg.toSt)?.name || leg.toSt;
            pushRadio(`${jFromName}発 ${getTrainType(activeTypeId).name}・${getDestName(t)}行、支障のため接続線（${jToName}手前）で待機`, 'warn');
            recordReplayEvent('disruption', `${jFromName}発→${jToName} 接続線待機へ移動`, 'warn', leg.fromSt);
          } else {
            t.state = 'running';
            setTrainBubble(t, '接続線待機', '#059669', game.simMin + 1.2);
          }
          continue;
        }
        // 待機位置〜合流点手前：後退させず現在位置のまま接続線待機扱い（共有単線区間は占有しない）
        t.state = 'junctionWait';
        t.junctionWaitId = leg.junctionId;
        t.stationHoldForBlock = false;
        t._posDirty = true;
        if (game.stats) game.stats.junctionWaitCount = (game.stats.junctionWaitCount || 0) + 1;
        setTrainBubble(t, '接続線待機', '#059669', game.simMin + 1.5);
        const jFromName = getStation(leg.fromSt)?.name || leg.fromSt;
        const jToName = getStation(leg.toSt)?.name || leg.toSt;
        pushRadio(`${jFromName}発 ${getTrainType(activeTypeId).name}・${getDestName(t)}行、支障のため接続線（${jToName}手前）で待機`, 'warn');
        recordReplayEvent('disruption', `${jFromName}発→${jToName} 接続線待機へ移動`, 'warn', leg.fromSt);
        continue;
      } else if (activeDis) {
        t.state = 'blocked';
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        setTrainBubble(t, activeDis.bubbleText || activeDis.label, '#dc2626', game.simMin + 1);
        continue;
      }
    }

    // 4.5. 貨物列車の全線抑止収容・待機・解除制御
    if (isFreightTrain(t)) {
      if (t.freightHaltHeld) {
        if (!mainlineHaltNow) {
          if (isFreightHeldOnMainline(t)) {
            releaseHeldFreightTrain(t, '抑止解除・発車');
          } else if (game.freightReleaseMode === 'auto') {
            if (!isPassengerInPrevBlockForHeldFreight(t)) {
              releaseHeldFreightTrain(t, 'おまかせ抑止解除・発車');
            }
          } else if (game.freightReleaseMode === 'manual') {
            if (canOpenDecisionNow(phase) &&
                (t.freightHaltReleaseAskedAtMin === undefined || game.simMin >= t.freightHaltReleaseAskedAtMin + 6.0)) {
              t.freightHaltReleaseAskedAtMin = game.simMin;
              if (typeof openFreightReleaseTrainDecision === 'function') {
                openFreightReleaseTrainDecision(t, t.freightHaltHeldStId || curStId);
                if (pendingDecision) continue;
              }
            }
          }
        }
        if (t.freightHaltHeld) {
          t.state = 'held';
          t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
          if (!(t.bubble && t.bubble.text === '抑止継続中' && (!t.bubble.untilMin || game.simMin < t.bubble.untilMin))) {
            setTrainBubble(t, '貨物抑止中', '#334155', game.simMin + 1.2);
          }
          continue;
        }
      } else if (hasActiveMainlineHaltForTrain(t)) {
        const isLateNight = game.simMin >= 23 * 60;
        if (atSt && curStId !== t.end) {
          const usableHere = getUsableSidingTrackEntry(curStId, t.dir, t);
          const alreadyOnMainAtSt = getStationAssignedTrack(t, curStId) === 'main';
          const sidingFreeHere = usableHere && !alreadyOnMainAtSt &&
            !isSidingOccupiedByTrain(curStId, t.dir, usableHere.role, t.id);
          if (sidingFreeHere) {
            t.sidingPlan[curStId] = true;
            t.stationTracks[curStId] = usableHere.role;
            t.decidedSiding[curStId] = true;
            t.decidedTrack[curStId] = true;
            t.dwellLeft = 0;
            holdFreightTrainForHalt(t, curStId);
            t.state = 'held';
            t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
            setTrainBubble(t, '貨物抑止中', '#334155', game.simMin + 1.2);
            continue;
          }
          const target = !isLateNight ? findNearestFreightStowTarget(t) : null;
          if (target) {
            t.dwellLeft = 0;
            t.freightStowTargetStId = target.stId;
            t.sidingPlan[target.stId] = true;
            t.stationTracks[target.stId] = target.role;
            t.decidedSiding[target.stId] = true;
            t.decidedTrack[target.stId] = true;
            setTrainBubble(t, `${getStation(target.stId)?.name || ''}へ収容中`, '#64748b', game.simMin + 1.5);
          } else {
            t.dwellLeft = 0;
            holdFreightTrainForHalt(t, curStId);
            t.state = 'held';
            t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
            setTrainBubble(t, '貨物抑止中', '#334155', game.simMin + 1.2);
            continue;
          }
        } else if (!atSt && leg) {
          if (isLateNight) {
            t.freightStowTargetStId = leg.toSt;
            const usableNext = getUsableSidingTrackEntry(leg.toSt, t.dir, t);
            if (usableNext && !isSidingOccupiedByTrain(leg.toSt, t.dir, usableNext.role, t.id)) {
              t.sidingPlan[leg.toSt] = true;
              t.stationTracks[leg.toSt] = usableNext.role;
              t.decidedSiding[leg.toSt] = true;
              t.decidedTrack[leg.toSt] = true;
            }
            setTrainBubble(t, '最寄駅へ収容中', '#64748b', game.simMin + 1.5);
          } else if (!t.freightStowTargetStId) {
            const target = findNearestFreightStowTarget(t);
            if (target) {
              t.freightStowTargetStId = target.stId;
              t.sidingPlan[target.stId] = true;
              t.stationTracks[target.stId] = target.role;
              t.decidedSiding[target.stId] = true;
              t.decidedTrack[target.stId] = true;
              setTrainBubble(t, `${getStation(target.stId)?.name || ''}へ収容中`, '#64748b', game.simMin + 1.5);
            } else {
              t.freightStowTargetStId = leg.toSt;
              setTrainBubble(t, '最寄駅へ収容中', '#64748b', game.simMin + 1.5);
            }
          }
        }
      }
    }

    // 4.5. 区間運転の予約待機（中線空き待ち）および抑止タイマー（斗々川8分等）
    if (atSt && t.pendingSectionOpReserve) {
      const tbStId = t.pendingSectionOpReserve.turnbackStId;
      const resLineId = t.pendingSectionOpReserve.lineId || t.lineId;
      if (!hasActiveSectionOpHalt(resLineId)) {
        t.pendingSectionOpReserve = null;
        t.bubble = null;
        t.state = 'running';
        pushRadio(`${getStation(curStId)?.name || ''} 不通解消・区間運転予約解除`, 'ok');
      } else if (!isTurnbackTrackFull(tbStId, t.id)) {
        promoteCenterSidingReservation(t);
        const tbName = getStation(tbStId)?.name || '';
        pushRadio(`${tbName}中線空き確認・予約列車発車`, 'ok');
      } else {
        t.state = 'held';
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        const tbName = getStation(tbStId)?.name || '';
        setTrainBubble(t, `${tbName}中線 空き待ち`, '#475569', game.simMin + 1.2);
        continue;
      }
    }
    if (atSt && t.sectionOpHoldUntil > 0) {
      const holdLineId = t.sectionOpHoldLineId || t.lineId;
      if (!hasActiveSectionOpHalt(holdLineId)) {
        t.sectionOpHoldUntil = 0;
        t.sectionOpHoldLineId = null;
        t.sectionOpHoldDone = false;
        t.bubble = null;
        t.state = 'running';
        pushRadio(`${getStation(curStId)?.name || ''} 不通解消・抑止解除`, 'ok');
      } else if (game.simMin < t.sectionOpHoldUntil) {
        t.state = 'held';
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        setTrainBubble(t, '抑止！', '#dc2626', t.sectionOpHoldUntil);
        continue;
      } else {
        t.sectionOpHoldUntil = 0;
        t.sectionOpHoldLineId = null;
        t.sectionOpHoldDone = true;
        t.bubble = null;
        const reCand = evaluateSectionOpCandidate(t, curStId, activeTypeId, phase);
        if (reCand && !reCand.needHold) {
          if (reCand.role === 'immediate_center_siding' && reCand.immediateTrain) {
            const immTrain = reCand.immediateTrain;
            immTrain.askedSectionOpImmediate = true;
            const jKey = `sectionOpImm:${reCand.turnbackStId}:${immTrain.id}`;
            if (!game.judgedKeys.has(jKey)) {
              game.judgedKeys.add(jKey);
              openSectionOpDecision(immTrain, reCand.turnbackStId, reCand);
              if (pendingDecision || immTrain.pendingSectionOpReserve || immTrain.sectionOpHoldUntil > 0 || t.pendingSectionOpReserve || t.sectionOpHoldUntil > 0) continue;
            }
          } else {
            t.askedSectionOp = true;
            const jKey = `sectionOp:${curStId}:${t.id}`;
            if (!game.judgedKeys.has(jKey)) {
              game.judgedKeys.add(jKey);
              openSectionOpDecision(t, curStId, reCand);
              if (pendingDecision || t.pendingSectionOpReserve || t.sectionOpHoldUntil > 0) continue;
            }
          }
        }
        t.state = 'running';
      }
    }

    // 5. 停車中（dwell）
    if (atSt && t.pendingSectionOpInline && curStId === t.pendingSectionOpInline.stId && t.dwellLeft <= 1e-6) {
      const sop = t.pendingSectionOpInline;
      t.pendingSectionOpInline = null;
      applyInlineSectionOpTurnback(t, curStId, sop.depAtSt);
      continue;
    }
    if (t.dwellLeft > 1e-6) {
      t.dwellLeft -= dtMin;
      t.state = 'dwelling';
      if (t.dwellLeft <= 1e-6) {
        t.dwellLeft = 0;
        if (t.pendingSectionOpInline && curStId === t.pendingSectionOpInline.stId) {
          const sop = t.pendingSectionOpInline;
          t.pendingSectionOpInline = null;
          applyInlineSectionOpTurnback(t, curStId, sop.depAtSt);
          continue;
        }
        if (curStId === t.end && t.pendingPocketSlot) {
          if (isTurnbackTrackFull(curStId, t.id)) {
            t.state = 'held';
            setTrainBubble(t, '引き上げ線 空き待ち', '#475569', game.simMin + 1.0);
            continue;
          }
          const pocketSlot = t.pendingPocketSlot;
          t.pendingPocketSlot = null;
          reserveTurnbackOriginSlot(pocketSlot);
          enterTurnbackPocket(t, curStId, pocketSlot, 'entering', getStationAssignedTrack(t, curStId));
          continue;
        }
        if (curStId === t.end && shouldTerminusEnterDepot(t, curStId)) {
          t.state = 'toDepot';
          t.pocketStId = curStId;
          t.pocketPhase = 'entering';
          t.pocketProg = 0;
          t.pocketPts = getTurnbackPolyline(curStId, getStationAssignedTrack(t, curStId), 'enter', t.dir);
          continue;
        }
        if (t.schedDep[curStId] !== undefined) {
          const rawD = game.simMin - t.schedDep[curStId];
          const cleanD = rawD >= 0.6 ? rawD : 0;
          t.delay = cleanD;
          flushTrainDelay(t);
        }
        t.state = 'running';
      }
      continue;
    }

    // 5.2. 終着ホームで引き上げ線空き待ち中の列車制御
    if (atSt && curStId === t.end && t.pendingPocketSlot && t.dwellLeft <= 1e-6) {
      if (isTurnbackTrackFull(curStId, t.id)) {
        t.state = 'held';
        setTrainBubble(t, '引き上げ線 空き待ち', '#475569', game.simMin + 1.0);
        continue;
      }
      const pocketSlot = t.pendingPocketSlot;
      t.pendingPocketSlot = null;
      reserveTurnbackOriginSlot(pocketSlot);
      enterTurnbackPocket(t, curStId, pocketSlot, 'entering', getStationAssignedTrack(t, curStId));
      continue;
    }

    // 5.5. 汎用接続待ち実行中（+4分まで自動・+5分以上は判断モーダル）
    if (atSt && t.manualConnTargetId && t.manualConnHubSt) {
      if (stepTrainManualConnection(t, curStId, dtMin, phase)) {
        if (pendingJunctionWaitDis) {
          const disKey = `${pendingJunctionWaitDis.eventId}|${pendingJunctionWaitDis.kind}|${pendingJunctionWaitDis.segKey || pendingJunctionWaitDis.stationId || ''}`;
          if (t._loggedConnWaitDisKey !== disKey) {
            t._loggedConnWaitDisKey = disKey;
            const jFromName = getStation(curStId)?.name || curStId;
            pushRadio(`${jFromName} ${getTrainType(activeTypeId).name}・${getDestName(t)}行、接続待ち継続（前方支障：${pendingJunctionWaitDis.label}）`, 'warn');
          }
        }
        continue;
      }
    }

    // 5.8. 汎用接続待ち判定（任意駅・任意路線ペアで統一動作）
    if (atSt && !t.manualConnTargetId && activeTT.canCarryPassengers) {
      const conn = findConnectionEntryAtStation(t, curStId);
      if (conn) {
        const feeder = findActiveFeederTrain(t, conn);
        if (feeder) {
          const hubStId = conn.hubStation;
          const hubName = getStation(hubStId)?.name || '';
          const schedDepHub = t.schedDep[curStId] !== undefined ? t.schedDep[curStId] : game.simMin;

          const suppressThroughDelayedModal = !!(t.isThroughService && t.isBranchService && Array.isArray(CONNECTION_RULES) && CONNECTION_RULES.some(r => r && r.hubStation === hubStId && r.suppressThroughDelayedModal));
          const connModalMinDelay = typeof getConnModalThresholdMin === 'function' ? getConnModalThresholdMin(game) : 4.5;
          if (feeder.delay >= connModalMinDelay) {
            if (suppressThroughDelayedModal) {
              t.askedConn[hubStId] = true;
            } else if (!t.askedConn[hubStId] && canOpenDecisionNow(phase)) {
              t.askedConn[hubStId] = true;
              const jKey = `pairConn:${hubStId}:${t.dir}:${t.id}:${feeder.slotId || feeder.id}`;
              if (!game.judgedKeys.has(jKey)) {
                game.judgedKeys.add(jKey);
                openPairConnDecision(t, feeder, hubStId, conn.feederStation);
                if (pendingDecision || t.manualConnTargetId) continue;
              }
            }
          } else if (!t.autoConnDone[hubStId]) {
            t.manualConnTargetId = feeder.id;
            t.manualConnFeederSlotId = feeder.slotId || null;
            t.manualConnHubSt = hubStId;
            t.manualConnFeederSt = conn.feederStation;
            t.manualConnArrivedMin = null;
            t.manualConnElapsed = 0;
            t.manualConnIsAuto = true;
            const dInt = Math.round(feeder.delay);
            const connTypeStr = getTrainType(feeder.typeId).name;
            t.bubble = {
              text: dInt >= 1 ? `接続待ち (+${dInt}分)` : '接続待ち',
              color: '#0284c7',
              untilMin: game.simMin + 2.0,
            };
            if (dInt >= 1) {
              pushRadio(`${hubName} 自動接続待ち (${connTypeStr} +${dInt}分遅れ)`, 'ok');
            }
            t.state = 'held';
            t.manualConnElapsed += dtMin;
            t.delay = Math.max(0, game.simMin - schedDepHub);
            continue;
          }
        }
      }
    }

    // 5.9. 停車・接続待ち完了後、前方支障が継続していれば接続線待機位置へ退避（ホームを空ける）
    if (pendingJunctionWaitDis && atSt && leg && wb && !curStDis) {
      if (!isJunctionWaitBayFull(leg, t.id)) {
        t.state = 'junctionWait';
        t.junctionWaitId = leg.junctionId;
        t.legProg = wb.waitProg;
        t.stationHoldForBlock = false;
        t._loggedConnWaitDisKey = null;
        t._posDirty = true;
        if (game.stats) game.stats.junctionWaitCount = (game.stats.junctionWaitCount || 0) + 1;
        setTrainBubble(t, '接続線待機', '#059669', game.simMin + 1.5);
        const jFromName = getStation(leg.fromSt)?.name || leg.fromSt;
        const jToName = getStation(leg.toSt)?.name || leg.toSt;
        pushRadio(`${jFromName}発 ${getTrainType(activeTypeId).name}・${getDestName(t)}行、支障のため接続線（${jToName}手前）で待機`, 'warn');
        recordReplayEvent('disruption', `${jFromName}発→${jToName} 接続線待機へ移動`, 'warn', leg.fromSt);
        continue;
      }
      t.state = 'blocked';
      t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
      setTrainBubble(t, pendingJunctionWaitDis.bubbleText || pendingJunctionWaitDis.label, '#dc2626', game.simMin + 1);
      continue;
    }

    // 7. 間隔調整（フェーズ所定ヘッド比で柔軟に動作）
    if (t.headwayHoldUntil > game.simMin) {
      t.state = 'held';
      t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
      continue;
    }
    const curStObj = getStation(curStId);
    const headwayDelayThresh = Math.max(8, Math.round((band.nominalHeadwayMin || 15) * 0.73)); // 15分ヘッド時 11分
    // 運行間隔調整は各駅停車のみ実施（快速・特急・回送等では実施しない）
    if (atSt && activeTypeId === 'local' && activeTT.canCarryPassengers && !t.isBranchService && curStId !== t.start && curStId !== t.end &&
        doesTrainStopAt(activeTypeId, curStId, t) &&
        t.delay < 2.5 && t.askedHeadwaySt !== curStId && canOpenDecisionNow(phase) &&
        (game.simMin - game.lastHeadwayAskMin >= 15) &&
        curStObj && curStObj.allowHeadway !== false &&
        (curStObj.tier === 'major' || hasStationSiding(curStId, t.dir))) {
      const myPos = getTrainPhysicalContinuum(t);
      const behindLate = game.trains.find(o => {
        if (o.finished || o.id === t.id || o.isBranchService || o.dir !== t.dir || o.typeId !== t.typeId) return false;
        if (o.state === 'pocket' || o.state === 'toDepot') return false;
        if (o.delay < headwayDelayThresh) return false;
        const oPos = getTrainPhysicalContinuum(o);
        if (oPos.lineId !== myPos.lineId) return false;
        const gap = t.dir === 'down' ? (myPos.contMin - oPos.contMin) : (oPos.contMin - myPos.contMin);
        return gap > 8.0;
      });
      if (behindLate) {
        t.askedHeadwaySt = curStId;
        const jKey = `headway:${curStId}:${t.id}:${behindLate.id}`;
        if (!game.judgedKeys.has(jKey)) {
          game.judgedKeys.add(jKey);
          game.lastHeadwayAskMin = game.simMin;
          openHeadwayDecision(t, behindLate, curStId);
          if (pendingDecision || t.headwayHoldUntil > game.simMin) continue;
        }
      }
    }

    // 7.4. 複々線区間（洛条〜栗江）内の単独支障優等（快速・特急）に対する経路変更判断
    if (activeIncidentCount > 0 && canOpenDecisionNow(phase) && isQuadRerouteEligibleType(t.typeId) && !t.quadReroute &&
        t.state !== 'incident' && t.state !== 'pocket' && t.state !== 'toDepot') {
      const reroutePlan = findQuadReroutePlan(t);
      if (reroutePlan) {
        if (!t.askedReroute) t.askedReroute = {};
        t.askedReroute[reroutePlan.leaderId] = true;
        const jKey = `reroute:${t.id}:${reroutePlan.leaderId}`;
        if (!game.judgedKeys.has(jKey)) {
          game.judgedKeys.add(jKey);
          openRerouteDecision(t, reroutePlan);
          if (pendingDecision) continue;
        }
      }
    }

    // 7.5. 動的番線割当（馬洲等）＆ 待避線・中線折返し進入前判断（女土・斗々川・河師等）
    if (leg) {
      const nextStId = leg.toSt;
      if (isDynamicTrackStation(nextStId, t.dir) && !t.decidedTrack[nextStId] && t.legProg >= 0.05 && t.legProg < 0.65) {
        t.decidedTrack[nextStId] = true;
        t.stationTracks[nextStId] = chooseDynamicTrackAtStation(t, nextStId);
      }
      // 続行列車（貨物・旅客）が、すでに他列車（待避線抑止貨物等）で占有中の待避線・中線へ入ろうとして本線を塞がないよう本線へ逃がす
      if (!atSt) {
        const nextStObjForGuard = getStation(nextStId);
        const assignedNext = getStationAssignedTrack(t, nextStId);
        const isTargetSiding = (assignedNext === 'siding' || assignedNext === 'freight_siding');
        const isNonQuadNormalSiding = !isQuadSectionStation(nextStId) &&
          !(nextStObjForGuard && nextStObjForGuard.layout && nextStObjForGuard.layout.isTerminus4Track) &&
          !isDynamicTrackStation(nextStId, t.dir);
        const shouldEscapeSiding = isFreightTrain(t) || (
          isNonQuadNormalSiding &&
          !!(t.sidingPlan && t.sidingPlan[nextStId]) &&
          !(t.pendingTurnback && t.pendingTurnback[nextStId])
        );
        if (shouldEscapeSiding && isTargetSiding &&
            isSidingOccupiedByTrain(nextStId, t.dir, assignedNext, t.id)) {
          t.sidingPlan[nextStId] = false;
          t.stationTracks[nextStId] = 'main';
          t.decidedTrack[nextStId] = true;
          t.decidedSiding[nextStId] = true;
          t.passingTargetId = null;
          if (t.freightStowTargetStId === nextStId) {
            t.freightStowTargetStId = null;
          }
        }
      }
      // 中線折返し駅（女土等）では分岐器手前（legProg 0.35〜0.68）で事前打ち切り判定し、渡り線から中線へ進入する（案A）
      const nextStObj = getStation(nextStId);
      const nextTbCfg = nextStObj && nextStObj.layout && nextStObj.layout.turnback;
      if (nextTbCfg && nextTbCfg.type === 'center_siding' && t.legProg >= 0.35 && t.legProg < 0.68) {
        const preNextLeg = (t.legs && t.legs[t.legIdx + 1]) ? t.legs[t.legIdx + 1] : null;
        const preNextTypeId = getActiveTypeId(t, preNextLeg);
        const tbCand = evaluateTurnbackCandidate(t, nextStId, preNextTypeId, leg, phase);
        if (tbCand) {
          t.askedTurnback[nextStId] = true;
          const jKey = `turnback:${nextStId}:${t.id}`;
          if (!game.judgedKeys.has(jKey)) {
            game.judgedKeys.add(jKey);
            openTurnbackDecision(t, nextStId, isTurnbackTrackFull(nextStId, t.id), !tbCand.stopsAtSt, true);
            if (pendingDecision) continue;
          }
        }
      }
      // 動的番線駅ではない通常の待避駅（2面3線・貨物待避線含む）では分岐手前で待避判断
      if (!isDynamicTrackStation(nextStId, t.dir) && hasStationSiding(nextStId, t.dir, t)) {
        if (t.sidingPlan[nextStId] && !(t.pendingTurnback && t.pendingTurnback[nextStId]) &&
            t.legProg >= 0.35 && isSidingTrackOccupiedByTurnback(nextStId, t.id)) {
          t.sidingPlan[nextStId] = false;
          t.passingTargetId = null;
        }
        if (canOpenDecisionNow(phase) && !t.decidedSiding[nextStId] && t.legProg >= 0.55 && t.legProg < 0.72) {
          t.decidedSiding[nextStId] = true;
          if (tryOpenSidingPassingDecision(t, nextStId) && pendingDecision) continue;
        }
      }
    }

    // 7.7. 同駅・同方向で乗継元を待つ優等列車がいる場合、接続完了まで発車を自動抑止（案A）
    if (manualConnWaiterCount > 0 && atSt && curStId !== t.end && hasStationSiding(curStId, t.dir, t)) {
      syncConnectionYieldAtStation(t, curStId);
    }

    // 7.8. 動的番線駅（馬洲等）停車中の臨時待避判断
    if (atSt && curStId !== t.end && isDynamicTrackStation(curStId, t.dir) &&
        !t.askedPassing[curStId] && canOpenDecisionNow(phase) && !isStationDisrupted(curStId, activeTypeId)) {
      const higherBehind = findApproachingHigherPriorityTrain(t, curStId, 7.5, false);
      const curClearFrac = (getStation(curStId)?.layout?.turnoutClearFrac) || 0.24;
      const sameTrackLocked = higherBehind &&
        higherBehind.decidedTrack[curStId] &&
        getStationAssignedTrack(higherBehind, curStId) === getStationAssignedTrack(t, curStId) &&
        getProximityToStation(higherBehind, curStId) <= curClearFrac;
      const isFreightAutoYield = isFreightTrain(t) && t.freightGrade !== 'S';
      if (isFreightAutoYield && higherBehind && !sameTrackLocked &&
          ((t.delay || 0) >= 1.5 || (higherBehind.delay || 0) >= 2.0)) {
        const fEntry = getUsableSidingTrackEntry(curStId, t.dir, t);
        if (fEntry && !isSidingOccupiedByTrain(curStId, t.dir, fEntry.role, t.id)) {
          t.askedPassing[curStId] = true;
          t.sidingPlan[curStId] = true;
          t.stationTracks[curStId] = fEntry.role;
          t.decidedTrack[curStId] = true;
          t.passingTargetId = higherBehind.id;
          const hName = getTrainType(getActiveTypeId(higherBehind)).name;
          setTrainBubble(t, `待避・${hName}先行`, '#64748b', game.simMin + 3);
        }
      } else if (!isFreightAutoYield && higherBehind && !sameTrackLocked && (hasDelayForTempPassing(t) || hasDelayForTempPassing(higherBehind))) {
        const curTrackRole = getStationAssignedTrack(t, curStId);
        const usableSiding = getUsableSidingTrackEntry(curStId, t.dir, t);
        const canUseSidingHere = (curTrackRole === 'siding' || curTrackRole === 'freight_siding') ||
          !!(usableSiding && !isSidingOccupiedByTrain(curStId, t.dir, usableSiding.role, t.id));
        if (canUseSidingHere) {
          t.askedPassing[curStId] = true;
          t.askedConn[curStId] = true;
          const jKey = `passing:${curStId}:${t.id}:${higherBehind.id}`;
          if (!game.judgedKeys.has(jKey)) {
            game.judgedKeys.add(jKey);
            openPassingDecision(t, higherBehind, curStId);
            if (pendingDecision || t.sidingPlan[curStId]) continue;
          }
        }
      }
    }

    // 8. 臨時待避・所定待避の実行（優先度上位列車の通過待ち）
    const onMainAtDynamic = isDynamicTrackStation(curStId, t.dir) && getStationAssignedTrack(t, curStId) === 'main';
    if (atSt && curStId !== t.end && hasStationSiding(curStId, t.dir, t) && t.sidingPlan[curStId] &&
        (!onMainAtDynamic || t.connYieldAuto) &&
        t.freightHaltReleasedStId !== curStId && t.passReleasedStId !== curStId) {
      const isDelayedScheduledFreight = isFreightTrain(t) && t.freightGrade !== 'S' &&
        !!(t.scheduledSidings && t.scheduledSidings[curStId]) && (t.delay || 0) >= 1.5;
      const passWaitLimit = isDelayedScheduledFreight ? 18.0 : 12.0;
      if (t.passWaitElapsed < passWaitLimit) {
        let higherBehind = null;
        if (t.passingTargetId) {
          const candTarget = simStepTrainsById.get(t.passingTargetId);
          const target = (candTarget && !candTarget.finished && candTarget.state !== 'toDepot' && candTarget.state !== 'pocket') ? candTarget : null;
          const isYieldingToConnHub = !!(t.connYieldAuto && target && target.manualConnHubSt === curStId);
          const isTargetHardStalled = !!(target && (
            target.state === 'incident' ||
            (!isYieldingToConnHub && (
              target.state === 'connWait' ||
              target.state === 'junctionWait' ||
              target.stationHoldForBlock ||
              target.freightHaltHeld ||
              target.headwayHoldUntil > game.simMin ||
              !!target.pendingSectionOpReserve ||
              target.sectionOpHoldUntil > 0 ||
              (target.state === 'blocked' && !!getBlockingDisruptionForTrain(target))
            ))
          ));
          let isTargetBlockedLong = false;
          if (target && !isYieldingToConnHub && !isTargetHardStalled && target.state === 'blocked') {
            if (t._passTargetBlockedId !== target.id) {
              t._passTargetBlockedId = target.id;
              t._passTargetBlockedElapsed = 0;
            }
            t._passTargetBlockedElapsed = (t._passTargetBlockedElapsed || 0) + dtMin;
            if (t._passTargetBlockedElapsed >= 2.5) {
              isTargetBlockedLong = true;
            }
          } else {
            t._passTargetBlockedId = null;
            t._passTargetBlockedElapsed = 0;
          }
          const isTargetStalled = isTargetHardStalled || isTargetBlockedLong;
          if (isTargetStalled) {
            t.passingTargetId = null;
            t.connYieldAuto = false;
            t._passTargetBlockedId = null;
            t._passTargetBlockedElapsed = 0;
            t.passReleasedStId = curStId;
            if (t.bubble && t.bubble.text && t.bubble.text.endsWith('臨時待避')) {
              t.bubble = null;
            }
          } else {
            const clearMargin = isDynamicTrackStation(curStId, t.dir) ? 0.25 : 0.15;
            const targetPos = target ? getCachedStepPhysPos(target) : null;
            const myCont = NETWORK.getLinePositionMin(curStId);
            const stillBehindOrPassing = target && targetPos && targetPos.lineId === getStation(curStId).lineId && (
              !target.visitedStations.has(curStId) || getProximityToStation(target, curStId) < clearMargin ||
              (t.dir === 'down' ? targetPos.contMin < myCont + 0.5 : targetPos.contMin > myCont - 0.5)
            );
            if (stillBehindOrPassing) {
              higherBehind = target;
            } else {
              t.passingTargetId = null;
              t.connYieldAuto = false;
            }
          }
        } else {
          const rangeMin = isDelayedScheduledFreight ? 14.0 : 9.0;
          higherBehind = findApproachingHigherPriorityTrain(t, curStId, rangeMin, true);
          if (higherBehind) {
            t.passingTargetId = higherBehind.id;
            if (isDelayedScheduledFreight) {
              const hName = getTrainType(getActiveTypeId(higherBehind)).name;
              setTrainBubble(t, `待避・${hName}先行`, '#64748b', game.simMin + 3);
            }
          }
        }

        if (higherBehind) {
          t.isPassing = true;
          t.state = 'held';
          t.passWaitElapsed += dtMin;
          t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
          if (t.connYieldAuto) {
            const hName = getTrainType(getActiveTypeId(higherBehind)).name;
            setTrainBubble(t, `接続・${hName}先行`, '#0284c7', game.simMin + 1.2);
          } else if (!isDelayedScheduledFreight && !(t.scheduledSidings && t.scheduledSidings[curStId])) {
            const stName = getStation(curStId)?.name || '';
            setTrainBubble(t, `${stName} 臨時待避`, '#0284c7', game.simMin + 1.2);
          }
          continue;
        } else {
          t.connYieldAuto = false;
          t.isPassing = false;
        }
      } else {
        t.passingTargetId = null;
        t.connYieldAuto = false;
        t.isPassing = false;
      }
    } else {
      t.connYieldAuto = false;
      t.isPassing = false;
    }

    // 8.5. 「待避なし先発」時の上位列車一時抑止
    if (atSt && t.holdHigherForLower && curStId === t.holdHigherForLower.stId) {
      const candLower = simStepTrainsById.get(t.holdHigherForLower.lowerId);
      const targetLower = (candLower && !candLower.finished && candLower.dir === t.dir) ? candLower : null;
      const stillClearing = targetLower && (
        (isTrainAtStation(targetLower) && targetLower.currentStationId === curStId) ||
        (getCurrentLeg(targetLower) && getCurrentLeg(targetLower).fromSt === curStId && targetLower.legProg < 0.35)
      );
      if (stillClearing && t.holdHigherForLower.elapsed < 4.0) {
        t.state = 'held';
        t.holdHigherForLower.elapsed += dtMin;
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        continue;
      } else {
        t.holdHigherForLower = null;
      }
    }

    // 8.6. 始発駅（舞原等）で上位列車が他路線接続待ち（connWait）中の下位列車発車抑止（案A）
    if (atSt && curStId === t.start && curStId !== t.end && activeTT.canCarryPassengers) {
      let connWaitHigher = null;
      if (t.yieldOriginHigherId) {
        const cand = simStepTrainsById.get(t.yieldOriginHigherId);
        if (cand && !cand.finished && cand.dir === t.dir && cand.start === curStId &&
            (cand.state === 'connWait' || (cand.state === 'running' && cand.legIdx === 0 && cand.legProg < 0.20))) {
          connWaitHigher = cand;
        } else {
          t.yieldOriginHigherId = null;
          flushTrainDelay(t);
        }
      }
      if (!connWaitHigher) {
        connWaitHigher = game.trains.find(o =>
          !o.finished && o.id !== t.id && o.dir === t.dir && o.start === curStId &&
          o.state === 'connWait' && o.currentStationId === curStId &&
          getTrainType(getActiveTypeId(o)).priority > activeTT.priority
        ) || null;
        if (connWaitHigher) t.yieldOriginHigherId = connWaitHigher.id;
      }
      if (connWaitHigher) {
        const hName = getTrainType(getActiveTypeId(connWaitHigher)).name;
        t.state = 'held';
        t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
        setTrainBubble(t, `接続・${hName}先行`, '#0284c7', game.simMin + 1.2);
        continue;
      }
    }

    // 8.8. 単線区間閉塞ロック（任意の単線支線・単線区間で自動動作）
    if (atSt && leg && leg.trackType === 'single' && isBlockedBySingleTrack(t, curStId, leg)) {
      t.state = 'held';
      t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
      setTrainBubble(t, '行き違い待ち', '#0284c7', game.simMin + 1.2);
      continue;
    }

    // 終点到達済みでまだ抜けていない場合
    if (!leg) {
      t.stationHoldForBlock = false;
      markTrainCompleted(t);
      anyFinished = true;
      continue;
    }

    // 8.9. 前方駅／駅間の支障滞留に対する駅ホーム自動抑止（案3）
    if (stalledObstacleCount > 0 && atSt && leg.trackType !== 'single' && shouldHoldAtStationForAheadDisruption(t, curStId)) {
      t.stationHoldForBlock = true;
      t.state = 'held';
      t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
      setTrainBubble(t, '抑止！', '#dc2626', game.simMin + 1.0);
      continue;
    } else if (t.stationHoldForBlock) {
      t.stationHoldForBlock = false;
      if (t.bubble && t.bubble.text === '抑止！') t.bubble = null;
      flushTrainDelay(t);
    }

    // 9. 厳密な時隔閉塞（MIN_HEADWAY = 2.0分）＋ 先行列車位置検出
    const myDepPos = getTrainDepartureContinuum(t);
    let aheadBlocked = false;
    let closestLeaderCont = null;
    const isDown = t.dir === 'down';

    for (let oi = 0; oi < game.trains.length; oi++) {
      const o = game.trains[oi];
      if (o.finished || o.id === t.id || o.dir !== t.dir || o.state === 'pocket' || o.state === 'toDepot' || o.state === 'junctionWait' || o.junctionWaitId) continue;
      const oPhysPos = getCachedStepPhysPos(o);
      if (!oPhysPos || myDepPos.lineId !== oPhysPos.lineId) continue;

      const distMin = isDown
        ? (oPhysPos.contMin - myDepPos.contMin)
        : (myDepPos.contMin - oPhysPos.contMin);
      if (!(distMin > 0 || (distMin === 0 && t.id > o.id))) continue;
      if (distMin > MIN_HEADWAY + 1.5) continue;

      if (isTrainOnDifferentTrack(t, o, myDepPos, oPhysPos)) continue;

      if (distMin > 0 && (closestLeaderCont === null || (isDown ? oPhysPos.contMin < closestLeaderCont : oPhysPos.contMin > closestLeaderCont))) {
        closestLeaderCont = oPhysPos.contMin;
      }
      if (distMin < MIN_HEADWAY) {
        aheadBlocked = true;
      }
    }

    if (aheadBlocked) {
      t._carryOvershootMin = 0;
      t.state = 'blocked';
      t.delay = Math.max(0, game.simMin - getExpectedTimeAtCurrentPos(t));
      continue;
    }

    // 10. 走行更新（先行列車背後で厳密クランプ・徐行トラブル対応）
    t.state = 'running';
    let runTime = t.legRunTimes[t.legIdx] || getSegmentRunTime(leg, activeTypeId, t);
    const isExtraNext = (activeTT.canExtraStop && t.extraStop && leg.trackType === 'double' &&
      leg.toSt !== t.end && !doesTrainStopAt(activeTypeId, leg.toSt, t));
    if (isExtraNext) runTime += 0.5;
    const slowDis = getSlowDisruptionForTrain(t);
    if (slowDis) {
      const mult = Math.max(0.2, (slowDis.effect && slowDis.effect.speedMult) || 0.5);
      runTime /= mult;
      setTrainBubble(t, slowDis.label, '#d97706', game.simMin + 1);
    }

    const carryMin = t._carryOvershootMin > 0 ? t._carryOvershootMin : 0;
    t._carryOvershootMin = 0;
    let nextProg = t.legProg + ((dtMin + carryMin) / runTime);

    if (closestLeaderCont !== null) {
      const spanMin = Math.abs(myDepPos.endMin - myDepPos.startMin);
      if (spanMin > 0) {
        const nextCont = myDepPos.startMin + (myDepPos.endMin - myDepPos.startMin) * nextProg;
        if (t.dir === 'down' && nextCont > closestLeaderCont - MIN_HEADWAY) {
          const clampedCont = Math.max(myDepPos.contMin, closestLeaderCont - MIN_HEADWAY);
          nextProg = Math.max(t.legProg, (clampedCont - myDepPos.startMin) / (myDepPos.endMin - myDepPos.startMin));
          t.state = 'blocked';
        } else if (t.dir === 'up' && nextCont < closestLeaderCont + MIN_HEADWAY) {
          const clampedCont = Math.min(myDepPos.contMin, closestLeaderCont + MIN_HEADWAY);
          nextProg = Math.max(t.legProg, (myDepPos.startMin - clampedCont) / (myDepPos.startMin - myDepPos.endMin));
          t.state = 'blocked';
        }
      }
    }

    if (atSt && nextProg > 0 && t.delay < 1.0 && activeTT.canCarryPassengers) {
      if (doesTrainStopAtWithExtra(t, leg.fromSt, activeTypeId, leg)) {
        resetStationWaitChannel(t, leg.fromSt, activeTypeId);
      }
    }

    if (nextProg >= 1 - 1e-9) {
      const overshootMin = Math.max(0, (nextProg - 1) * runTime);
      const res = handleTrainStationArrival(t, leg, activeTT, phase, band);
      if (!res.finished && t.state === 'running' && (t.dwellLeft || 0) <= 1e-6 && overshootMin > 0) {
        t._carryOvershootMin = Math.min(overshootMin, dtMin + carryMin);
      } else {
        t._carryOvershootMin = 0;
      }
      if (res.finished) anyFinished = true;
    } else {
      t.legProg = nextProg;
      t._posDirty = true;
    }
  }

  if (anyFinished) {
    game.trains = game.trains.filter(t => !t.finished);
  }

  // 全線ストップ解消10分後の「貨物の抑止解除」選択トリガー
  if (!mainlineHaltNow && !game.freightHaltReleasePrompted &&
      game.freightHaltClearedAtMin > -Infinity && game.simMin >= game.freightHaltClearedAtMin + 10) {
    const heldFreights = game.trains.filter(t => !t.finished && t.freightHaltHeld && !isFreightHeldOnMainline(t));
    if (heldFreights.length === 0) {
      game.freightHaltClearedAtMin = -Infinity;
    } else if (canOpenDecisionNow(phase) && typeof openFreightReleaseModeDecision === 'function') {
      game.freightHaltReleasePrompted = true;
      openFreightReleaseModeDecision(heldFreights);
    }
  }

  // 到着リセット後の状態を再集計し、全駅の最大不満度・100%到達駅数を更新
  updateStationDissatisfactions();
  let peak = 0;
  let fullCount = 0;
  for (const stId of getCrowdStationIds()) {
    const val = game.crowds[stId] || 0;
    if (val > peak) peak = val;
    if (val >= 99.9) fullCount++;
  }
  if (peak > game.stats.maxCrowd) game.stats.maxCrowd = peak;
  if (fullCount > (game.stats.maxFullCrowdStations || 0)) {
    game.stats.maxFullCrowdStations = fullCount;
  }
  game._inUpdateSimStep = false;
  captureReplayFrame(false);
}
