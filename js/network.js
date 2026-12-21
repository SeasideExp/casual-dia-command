'use strict';

// ---------------------------------------------------------------------------
// NETWORK, STATION TIERS, TRACK LAYOUTS, JUNCTIONS & BOARD ROW CONFIGURATION
// ---------------------------------------------------------------------------
// 駅名・路線名は全て架空のものです


const ACTIVE_SCENARIO = getActiveScenario();
const STATION_TIERS = ACTIVE_SCENARIO.network.STATION_TIERS;
const STATIONS_LIST = ACTIVE_SCENARIO.network.STATIONS_LIST;
const LINES = ACTIVE_SCENARIO.network.LINES;
const JUNCTIONS = ACTIVE_SCENARIO.network.JUNCTIONS;
const QUAD_CROSSOVERS = ACTIVE_SCENARIO.network.QUAD_CROSSOVERS;
const FACILITIES = Array.isArray(ACTIVE_SCENARIO.network.FACILITIES) ? ACTIVE_SCENARIO.network.FACILITIES : [];
const BOARD_CONFIG = ACTIVE_SCENARIO.network.BOARD_CONFIG;

const STATIONS_BY_ID = {};
STATIONS_LIST.forEach((st, idx) => {
  st.orderIdx = idx;
  STATIONS_BY_ID[st.id] = st;
});

function getStation(id) {
  return STATIONS_BY_ID[id] || null;
}

function getStationTier(stOrId) {
  const st = typeof stOrId === 'string' ? STATIONS_BY_ID[stOrId] : stOrId;
  return STATION_TIERS[(st && st.tier) || 'standard'] || STATION_TIERS.standard;
}

function getCrowdStationId(stId) {
  const st = STATIONS_BY_ID[stId];
  return (st && st.crowdTarget) ? st.crowdTarget : stId;
}

const CROWD_STATION_IDS = Object.freeze(STATIONS_LIST.filter(st => !st.crowdTarget).map(st => st.id));

function getCrowdStationIds() {
  return CROWD_STATION_IDS;
}

// 追加準備工事（駅・配線・車庫の属性化）:
// 関連機能の改造を依頼された場合は、実装前に「追加準備工事がありますが、使いますか？」と確認し、
// 駅名・設備名の決め打ちではなく、以下の属性参照・FACILITIES 定義で表現すること。
function getFacilitiesByKind(kind = null) {
  if (!kind) return FACILITIES.slice();
  return FACILITIES.filter(f => f && f.kind === kind);
}

function getFacilityForStation(stId, kind = null) {
  if (!stId) return null;
  return FACILITIES.find(f => f && f.stationId === stId && (!kind || f.kind === kind)) || null;
}

function getStationCapabilities(stOrId) {
  const st = typeof stOrId === 'string' ? STATIONS_BY_ID[stOrId] : stOrId;
  if (!st) return null;
  const lay = st.layout || {};
  const tb = lay.turnback || null;
  const tracksDown = (lay.tracks && Array.isArray(lay.tracks.down)) ? lay.tracks.down : [];
  const tracksUp = (lay.tracks && Array.isArray(lay.tracks.up)) ? lay.tracks.up : [];
  const allTracks = tracksDown.concat(tracksUp);
  const trackTypes = Array.from(new Set(allTracks.map(tr => tr && tr.role).filter(Boolean)));
  const hasJunction = JUNCTIONS.some(j => j && (j.fromStation === st.id || j.toStation === st.id));
  const facility = getFacilityForStation(st.id);
  return {
    stationId: st.id,
    lineId: st.lineId || null,
    layoutKind: lay.kind || null,
    hasCenterSiding: !!lay.centerSiding,
    hasPocket: !!(tb && tb.type === 'pocket'),
    hasDepot: !!(tb && tb.type === 'depot') || !!(facility && facility.kind === 'depot'),
    hasSiding: allTracks.some(tr => tr && tr.role === 'siding'),
    hasFreightSiding: allTracks.some(tr => tr && tr.role === 'freight_siding'),
    canTurnback: !!tb,
    canSectionOp: !!(lay.sectionOp || lay.sectionOpTrigger),
    canPass: lay.kind !== 'single' ? true : !!lay.canPass,
    hasJunction,
    isExternalConn: !!st.externalConn,
    isQuadTrack: lay.kind === 'quad',
    isDoubleTrack: lay.kind === 'double',
    isSingleTrack: lay.kind === 'single',
    trackTypes,
    facilityId: facility ? facility.id : null,
  };
}

// ---------------------------------------------------------------------------
// NETWORK GRAPH & SINGLE-TRACK BLOCK AUTO-BUILDER
// ---------------------------------------------------------------------------
const NETWORK = (() => {
  const segmentsByKey = {};
  const adj = {}; // stationId -> [{ segKey, from, to, dir, lineId, trackType, runTimes, junctionId?, sharedSegmentKey? }]
  const stationLinePos = {}; // stationId -> { lineId, index, cumLocalMin }
  const singleBlocks = []; // [{ id, lineId, leftSt, rightSt, segKeys: Set, stationIds: Set }]
  const singleBlockBySegKey = {};

  const addAdj = (from, edge) => {
    if (!adj[from]) adj[from] = [];
    adj[from].push(edge);
  };

  for (const line of Object.values(LINES)) {
    let cum = 0;
    line.stations.forEach((stId, i) => {
      stationLinePos[stId] = { lineId: line.id, index: i, cumLocalMin: cum };
      if (i < line.segments.length) {
        cum += (line.segments[i].runTimes.local || 3.0) + 0.5;
      }
    });

    line.segments.forEach((seg, segIdx) => {
      const segKey = `${line.id}:${seg.from}->${seg.to}`;
      const record = {
        key: segKey,
        lineId: line.id,
        segIdx,
        from: seg.from,
        to: seg.to,
        trackType: seg.trackType,
        hasCrossing: !!seg.hasCrossing,
        tags: Array.isArray(seg.tags) ? seg.tags : [],
        allowEvents: seg.allowEvents || null,
        excludeEvents: seg.excludeEvents || null,
        runTimes: seg.runTimes,
        isJunction: false,
      };
      segmentsByKey[segKey] = record;

      addAdj(seg.from, { ...record, dir: 'down', fromSt: seg.from, toSt: seg.to });
      addAdj(seg.to,   { ...record, dir: 'up',   fromSt: seg.to,   toSt: seg.from });
    });

    // 単線区間（trackType === 'single'）の閉塞ブロックを交換可能駅（canPass）から自動生成
    let blockStart = null;
    let blockSegs = [];
    let blockStations = [];
    for (let i = 0; i < line.segments.length; i++) {
      const seg = line.segments[i];
      const segKey = `${line.id}:${seg.from}->${seg.to}`;
      if (seg.trackType === 'single') {
        if (blockStart === null) {
          blockStart = seg.from;
          blockSegs = [];
          blockStations = [seg.from];
        }
        blockSegs.push(segKey);
        blockStations.push(seg.to);

        const toSt = STATIONS_BY_ID[seg.to];
        const isLast = (i === line.segments.length - 1) || (line.segments[i + 1].trackType !== 'single');
        if (isLast || (toSt && toSt.layout && toSt.layout.canPass)) {
          const blk = {
            id: `blk:${line.id}:${blockStart}-${seg.to}`,
            lineId: line.id,
            leftSt: blockStart,
            rightSt: seg.to,
            segKeys: new Set(blockSegs),
            stationIds: new Set(blockStations),
            entryNodesLeft: new Set([blockStart]),
            entryNodesRight: new Set([seg.to]),
          };
          singleBlocks.push(blk);
          for (const k of blockSegs) singleBlockBySegKey[k] = blk;
          blockStart = null;
        }
      } else {
        blockStart = null;
      }
    }
  }

  // 連絡線（JUNCTIONS）をグラフと単線閉塞共有へ登録
  for (const j of JUNCTIONS) {
    const segKey = `junc:${j.id}`;
    const record = {
      key: segKey,
      lineId: j.toLineId,
      fromLineId: j.fromLineId,
      toLineId: j.toLineId,
      from: j.fromStation,
      to: j.toStation,
      trackType: j.trackType,
      hasCrossing: false,
      runTimes: j.runTimes,
      isJunction: true,
      junctionId: j.id,
      sharedSegmentKey: j.sharedSegmentKey || null,
      bypassStation: j.bypassStation || null,
      waitBay: j.waitBay || null,
      warpSplitFrac: typeof j.warpSplitFrac === 'number' ? j.warpSplitFrac : null,
    };
    segmentsByKey[segKey] = record;

    const sharedBlk = (j.sharedSegmentKey && singleBlockBySegKey[j.sharedSegmentKey])
      ? singleBlockBySegKey[j.sharedSegmentKey]
      : null;
    const isRightAttach = !!(sharedBlk && (j.bypassStation === sharedBlk.rightSt || j.toStation === sharedBlk.leftSt));
    const fwdDir = isRightAttach ? 'up' : 'down';
    const revDir = isRightAttach ? 'down' : 'up';

    addAdj(j.fromStation, { ...record, dir: fwdDir, fromSt: j.fromStation, toSt: j.toStation });
    addAdj(j.toStation,   { ...record, dir: revDir, fromSt: j.toStation,   toSt: j.fromStation });

    if (sharedBlk) {
      sharedBlk.segKeys.add(segKey);
      if (isRightAttach) {
        sharedBlk.entryNodesRight.add(j.fromStation);
      } else {
        sharedBlk.entryNodesLeft.add(j.fromStation);
      }
      singleBlockBySegKey[segKey] = sharedBlk;
    } else if (j.trackType === 'single' && !j.sharedSegmentKey) {
      const blk = {
        id: `blk:junc:${j.id}`,
        lineId: j.toLineId,
        leftSt: j.fromStation,
        rightSt: j.toStation,
        segKeys: new Set([segKey]),
        stationIds: new Set([j.fromStation, j.toStation]),
        entryNodesLeft: new Set([j.fromStation]),
        entryNodesRight: new Set([j.toStation]),
      };
      singleBlocks.push(blk);
      singleBlockBySegKey[segKey] = blk;
    }
  }

  // 駅間の最短経路探索（任意の発着駅・経由指定・直通に対応・結果メモ化）
  const routeLegsCache = new Map();
  function findRouteLegs(startStId, endStId, viaStations = null) {
    const cacheKey = `${startStId}|${endStId}|${viaStations && viaStations.length > 0 ? viaStations.join(',') : ''}`;
    const cached = routeLegsCache.get(cacheKey);
    if (cached) return cached.slice();

    const waypoints = [startStId, ...(viaStations || []), endStId];
    const allLegs = [];
    for (let w = 0; w < waypoints.length - 1; w++) {
      const src = waypoints[w];
      const dst = waypoints[w + 1];
      if (src === dst) continue;

      const queue = [[src, []]];
      let qHead = 0;
      const visited = new Set([src]);
      let found = null;
      while (qHead < queue.length) {
        const [curr, path] = queue[qHead++];
        if (curr === dst) { found = path; break; }
        const edges = adj[curr] || [];
        for (const e of edges) {
          if (!visited.has(e.toSt)) {
            visited.add(e.toSt);
            queue.push([e.toSt, [...path, e]]);
          }
        }
      }
      if (!found) {
        throw new Error(`経路が見つかりません: ${src} -> ${dst}`);
      }
      allLegs.push(...found);
    }
    routeLegsCache.set(cacheKey, allLegs);
    return allLegs.slice();
  }

  // 路線上の2駅間の純走行＋標準停車時間（ダイヤ逆算・待避距離計算用）
  function getLinePositionMin(stId) {
    const info = stationLinePos[stId];
    return info ? info.cumLocalMin : 0;
  }

  function getSingleBlockForSeg(segKey) {
    return singleBlockBySegKey[segKey] || null;
  }

  function isTargetEligibleForEvent(targetObj, eventDef, simMin = null) {
    if (!targetObj || !eventDef) return false;
    if (Array.isArray(targetObj.excludeEvents) && targetObj.excludeEvents.includes(eventDef.id)) return false;
    if (Array.isArray(targetObj.allowEvents) && targetObj.allowEvents.length > 0 && !targetObj.allowEvents.includes(eventDef.id)) return false;
    const tags = Array.isArray(targetObj.tags) ? targetObj.tags : [];
    if (Array.isArray(eventDef.requiredTags) && eventDef.requiredTags.some(tag => !tags.includes(tag))) return false;
    if (Array.isArray(eventDef.excludedTags) && eventDef.excludedTags.some(tag => tags.includes(tag))) return false;
    if (typeof eventDef.targetFilter === 'function' && !eventDef.targetFilter(targetObj, simMin)) return false;
    return true;
  }

  const candidateStationCache = new Map();
  const candidateSegmentCache = new Map();
  const candidateMultiRangeCache = new Map();

  function clearEventCaches() {
    candidateStationCache.clear();
    candidateSegmentCache.clear();
    candidateMultiRangeCache.clear();
  }

  function getCandidateStationsForEvent(eventDef, simMin = null) {
    if (!eventDef) return [];
    const canCache = !!(eventDef.id && typeof eventDef.targetFilter !== 'function');
    if (canCache && candidateStationCache.has(eventDef.id)) {
      return candidateStationCache.get(eventDef.id).slice();
    }
    const allowedLines = Array.isArray(eventDef.lineIds) ? new Set(eventDef.lineIds) : null;
    const out = STATIONS_LIST
      .filter(st => (!allowedLines || allowedLines.has(st.lineId)) && isTargetEligibleForEvent(st, eventDef, simMin))
      .map(st => st.id);
    if (canCache) candidateStationCache.set(eventDef.id, out);
    return out.slice();
  }

  function getCandidateSegmentsForEvent(eventDef, simMin = null) {
    if (!eventDef) return [];
    const canCache = !!(eventDef.id && typeof eventDef.targetFilter !== 'function');
    if (canCache && candidateSegmentCache.has(eventDef.id)) {
      return candidateSegmentCache.get(eventDef.id).slice();
    }
    const allowedLines = Array.isArray(eventDef.lineIds) ? eventDef.lineIds : Object.keys(LINES);
    const out = [];
    for (const lineId of allowedLines) {
      const line = LINES[lineId];
      if (!line) continue;
      for (const seg of line.segments) {
        const segObj = { ...seg, lineId, segKey: `${lineId}:${seg.from}->${seg.to}` };
        if (isTargetEligibleForEvent(segObj, eventDef, simMin)) {
          out.push(segObj);
        }
      }
    }
    if (canCache) candidateSegmentCache.set(eventDef.id, out);
    return out.slice();
  }

  /**
   * 連続複数駅間（例: 大雨徐行の 3〜6駅間）の候補レンジを生成する
   * eventDef.multiRanges: [{ lineId, startSt, endSt }]
   */
  function getCandidateMultiRangesForEvent(eventDef, simMin = null) {
    if (!eventDef) return [];
    const canCache = !!(eventDef.id && typeof eventDef.targetFilter !== 'function');
    if (canCache && candidateMultiRangeCache.has(eventDef.id)) {
      return candidateMultiRangeCache.get(eventDef.id).slice();
    }
    const ranges = Array.isArray(eventDef.multiRanges) ? eventDef.multiRanges : [];
    const minSpan = eventDef.minSpanSegs || 3;
    const maxSpan = eventDef.maxSpanSegs || 6;
    const candidates = [];

    for (const r of ranges) {
      const line = LINES[r.lineId];
      if (!line) continue;
      const sIdx = line.stations.indexOf(r.startSt);
      const eIdx = line.stations.indexOf(r.endSt);
      if (sIdx < 0 || eIdx < 0) continue;
      const lo = Math.min(sIdx, eIdx);
      const hi = Math.max(sIdx, eIdx);
      const availSegs = hi - lo;
      if (availSegs < minSpan) continue;

      for (let span = minSpan; span <= Math.min(maxSpan, availSegs); span++) {
        for (let start = lo; start + span <= hi; start++) {
          const stationIds = line.stations.slice(start, start + span + 1);
          const segKeys = [];
          for (let k = start; k < start + span; k++) {
            const seg = line.segments[k];
            if (seg) segKeys.push(`${r.lineId}:${seg.from}->${seg.to}`);
          }
          const candObj = {
            lineId: r.lineId,
            fromSt: stationIds[0],
            toSt: stationIds[stationIds.length - 1],
            stationIds,
            segKeys,
          };
          if (isTargetEligibleForEvent(candObj, eventDef, simMin)) {
            candidates.push(candObj);
          }
        }
      }
    }
    if (canCache) candidateMultiRangeCache.set(eventDef.id, candidates);
    return candidates.slice();
  }

  function getEmergencyStations() {
    return STATIONS_LIST.filter(st => st.emergencyButton).map(st => st.id);
  }

  function getCrossingSegments(lineId = 'main') {
    const line = LINES[lineId];
    if (!line) return [];
    return line.segments
      .filter(s => s.hasCrossing)
      .map(s => ({ lineId, from: s.from, to: s.to, segKey: `${lineId}:${s.from}->${s.to}` }));
  }

  return {
    segmentsByKey,
    adj,
    stationLinePos,
    singleBlocks,
    singleBlockBySegKey,
    findRouteLegs,
    getLinePositionMin,
    getSingleBlockForSeg,
    isTargetEligibleForEvent,
    clearEventCaches,
    getCandidateStationsForEvent,
    getCandidateSegmentsForEvent,
    getCandidateMultiRangesForEvent,
    getEmergencyStations,
    getCrossingSegments,
  };
})();
