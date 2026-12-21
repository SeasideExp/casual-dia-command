'use strict';

// ---------------------------------------------------------------------------
// THEME PALETTES FOR SVG TRACK BOARD (DARK = DEFAULT, LIGHT)
// ---------------------------------------------------------------------------
let currentTheme = 'dark';

const BOARD_THEMES = {
  dark: {
    id: 'dark',
    boardBg: '#0c1a16',
    branchBg: '#091f20',
    mainBg: '#0c1a16',
    zoneSplitLine: '#17372f',
    bracketBranch: '#1f6356',
    bracketMain: '#274f43',
    zoneLabelBranch: '#6ee7b7',
    zoneLabelMain: '#94b8aa',
    showBezels: true,
    bezelCol: '#132a23',
    trackIdle: '#334b44',
    trackOcc: '#f43f5e',
    trackRoute: '#fbbf24',
    trackSingleLock: '#22d3ee',
    warpIdle: '#3d6357',
    wrapArc: '#234238',
    platFill: '#335c50',
    platStroke: 'none',
    depotMaskBg: '#0c1a16',
    depotText: '#fbbf24',
    depotWaitText: '#34d399',
    pocketStop: '#fbbf24',
    juncDot: '#fbbf24',
    stMajorText: '#f0fdf4',
    stSubText: '#94b8aa',
    crowdTrackBg: '#162c25',
    crowdLow: '#10b981',
    crowdMid: '#f59e0b',
    crowdHigh: '#f43f5e',
    trainStyle: 'dark',
    decisionRing: '#fbbf24',
  },
  light: {
    id: 'light',
    boardBg: '#f6f5f0',
    branchBg: '#ebf3ef',
    mainBg: '#f6f5f0',
    zoneSplitLine: '#d4ddd8',
    bracketBranch: '#34d399',
    bracketMain: '#a8a29e',
    zoneLabelBranch: '#065f46',
    zoneLabelMain: '#3f3f46',
    showBezels: false,
    bezelCol: '#e4e2d9',
    trackIdle: '#b8b5aa',
    trackOcc: '#dc2626',
    trackRoute: '#0284c7',
    trackSingleLock: '#059669',
    warpIdle: '#059669',
    wrapArc: '#a8a29e',
    platFill: '#d4d4ce',
    platStroke: '#a8a29e',
    depotMaskBg: '#f6f5f0',
    depotText: '#ea580c',
    depotWaitText: '#b45309',
    pocketStop: '#ea580c',
    juncDot: '#059669',
    stMajorText: '#18181b',
    stSubText: '#52525b',
    crowdTrackBg: '#e4e4dc',
    crowdLow: '#16a34a',
    crowdMid: '#d97706',
    crowdHigh: '#dc2626',
    trainStyle: 'light',
    decisionRing: '#0369a1',
  },
};

function getBoardTheme() {
  return BOARD_THEMES[currentTheme] || BOARD_THEMES.dark;
}

// ---------------------------------------------------------------------------
// SINGLE SOURCE OF TRUTH BOARD GEOMETRY BUILDER
// ---------------------------------------------------------------------------
const BOARD_GEOM = (() => {
  const rows = {};
  const stations = {};
  const turnbacks = {};
  const junctions = {};

  for (const row of BOARD_CONFIG.rows) {
    rows[row.id] = row;
    const count = row.stations.length;
    row.stations.forEach((stId, i) => {
      const frac = count > 1 ? i / (count - 1) : 0;
      const x = row.xStart + frac * (row.xEnd - row.xStart);
      const st = getStation(stId);
      const layout = (st && st.layout) || {};
      stations[stId] = {
        id: stId,
        st,
        row,
        rowIndex: i,
        x,
        yCenter: row.yCenter,
        turnoutHalf: layout.turnoutHalfSpanPx || (layout.kind === 'single' ? 23 : 28),
        sidingFlat: layout.sidingFlatHalfPx || (layout.kind === 'single' ? 13 : 14),
      };
    });
  }

  for (const st of STATIONS_LIST) {
    if (!st.layout || !st.layout.turnback) continue;
    const sg = stations[st.id];
    if (!sg) continue;
    const tb = st.layout.turnback;
    const ty = sg.row.tracksY;
    const x = sg.x;

    if (tb.type === 'pocket') {
      const pocketLen = tb.pocketLength || 62;
      const stopX = x + pocketLen - 8;
      turnbacks[st.id] = {
        type: 'pocket',
        enter: {
          siding: [[x, ty.d_loc], [x + 12, ty.d_loc], [x + 30, ty.pocket], [stopX, ty.pocket]],
          main:   [[x, ty.d_main], [x + 12, ty.d_loc], [x + 30, ty.pocket], [stopX, ty.pocket]],
        },
        exit: {
          siding: [[stopX, ty.pocket], [x + 30, ty.pocket], [x + 12, ty.u_loc], [x, ty.u_loc]],
          main:   [[stopX, ty.pocket], [x + 30, ty.pocket], [x + 12, ty.u_loc], [x, ty.u_main]],
        },
        draw: { x, ty, pocketLen },
      };
    } else if (tb.type === 'depot') {
      const geo = tb.geometry || {};
      const offX1 = geo.offsetX1 !== undefined ? geo.offsetX1 : 54;
      const offX2 = geo.offsetX2 !== undefined ? geo.offsetX2 : 50;
      const rawEndY = geo.endY !== undefined ? geo.endY : (ty.u_side + 20);
      const bridgeKey = geo.bridgeTrackKey || 'u_main';
      const depotY = (ty.d_main + ty.u_main) / 2;
      const depotX1 = x + offX1;
      const depotX2 = x + offX2;
      const endY = Math.max((ty.u_side !== undefined ? ty.u_side : ty.u_main) + 14, rawEndY);
      const tHalf = sg.turnoutHalf;
      const sFlat = sg.sidingFlat;
      turnbacks[st.id] = {
        type: 'depot',
        enter: {
          down: {
            siding: [[x, ty.d_side], [x + sFlat, ty.d_side], [x + tHalf, ty.d_main], [x + tHalf + 4, ty.d_main], [x + tHalf + 14, depotY], [depotX1, depotY], [depotX2, endY]],
            main:   [[x, ty.d_main], [x + tHalf + 4, ty.d_main], [x + tHalf + 14, depotY], [depotX1, depotY], [depotX2, endY]],
          },
          up: {
            siding: [[x, ty.u_side], [x + sFlat, ty.u_side], [x + tHalf, ty.u_main], [x + tHalf + 4, ty.u_main], [x + tHalf + 14, depotY], [depotX1, depotY], [depotX2, endY]],
            main:   [[x, ty.u_main], [x + tHalf + 4, ty.u_main], [x + tHalf + 14, depotY], [depotX1, depotY], [depotX2, endY]],
          },
        },
        exit: {
          up: {
            siding: [[depotX2, endY], [depotX1, depotY], [x + tHalf + 14, depotY], [x + tHalf + 4, ty.u_main], [x + tHalf, ty.u_main], [x + sFlat, ty.u_side], [x, ty.u_side]],
            main:   [[depotX2, endY], [depotX1, depotY], [x + tHalf + 14, depotY], [x + tHalf + 4, ty.u_main], [x, ty.u_main]],
          },
          down: {
            siding: [[depotX2, endY], [depotX1, depotY], [x + tHalf + 14, depotY], [x + tHalf + 4, ty.d_main], [x + tHalf, ty.d_main], [x + sFlat, ty.d_side], [x, ty.d_side]],
            main:   [[depotX2, endY], [depotX1, depotY], [x + tHalf + 14, depotY], [x + tHalf + 4, ty.d_main], [x, ty.d_main]],
          },
        },
        draw: { x, ty, depotY, depotX1, depotX2, endY, tHalf, bridgeY: ty[bridgeKey] !== undefined ? ty[bridgeKey] : ty.u_main },
      };
    } else if (tb.type === 'center_siding') {
      const midKey = (st.layout.centerSiding && st.layout.centerSiding.yKey) || 'mid';
      const midY = ty[midKey] !== undefined ? ty[midKey] : (ty.d_main + ty.u_main) / 2;
      const tHalf = sg.turnoutHalf;
      const sFlat = sg.sidingFlat;
      turnbacks[st.id] = {
        type: 'center_siding',
        enter: {
          down: {
            main:   [[x, ty.d_main], [x + tHalf, ty.d_main], [x + sFlat, midY], [x, midY]],
            siding: [[x, midY], [x, midY]],
          },
          up: {
            main:   [[x, ty.u_main], [x - tHalf, ty.u_main], [x - sFlat, midY], [x, midY]],
            siding: [[x, midY], [x, midY]],
          },
        },
        idlePts: [[x - sFlat, midY], [x + sFlat, midY]],
        exitToMainDirect: true,
        draw: { x, ty, midY, tHalf, sFlat },
      };
    }
  }

  for (const j of JUNCTIONS) {
    const fromSg = stations[j.fromStation];
    const toSg = stations[j.toStation];
    const bypassSg = j.bypassStation ? stations[j.bypassStation] : null;
    if (!fromSg || !toSg) continue;
    const xFrom = fromSg.x;
    const xBypass = bypassSg ? bypassSg.x : toSg.x;
    const xTo = toSg.x;
    const xJunc = xBypass + (xTo < xBypass ? -32 : 32);
    const uWarp = Math.abs(xBypass - xTo) > 0 ? Math.abs(xBypass - xJunc) / Math.abs(xBypass - xTo) : 0.45;
    const fromTy = fromSg.row.tracksY;
    const toTy = toSg.row.tracksY;
    const warpStartY = fromTy.pocket !== undefined ? fromTy.pocket : fromSg.yCenter;
    const warpEndY = toTy.mid !== undefined ? toTy.mid : toSg.yCenter;
    const wpControl = [
      [xFrom + 72, warpStartY],
      [BOARD_CONFIG.width - 32, warpStartY - 40],
      [BOARD_CONFIG.width - 36, warpStartY - 80],
      [xBypass - 22, warpEndY + 68],
      [xJunc, warpEndY],
    ];
    // 2次ベジェ区間(wpControl[0]→wpControl[1]→wpControl[2])を分割ポリラインへ展開し、描画とsamplePolylineで同一頂点列を使用
    const warpPts = [];
    const bezSteps = 8;
    for (let bi = 0; bi <= bezSteps; bi++) {
      const tBez = bi / bezSteps;
      const omt = 1 - tBez;
      const bx = omt * omt * wpControl[0][0] + 2 * omt * tBez * wpControl[1][0] + tBez * tBez * wpControl[2][0];
      const by = omt * omt * wpControl[0][1] + 2 * omt * tBez * wpControl[1][1] + tBez * tBez * wpControl[2][1];
      warpPts.push([Math.round(bx * 100) / 100, Math.round(by * 100) / 100]);
    }
    warpPts.push(wpControl[3], wpControl[4]);
    junctions[j.id] = {
      j,
      fromSg,
      toSg,
      bypassSg,
      xJunc,
      uWarp,
      warpPts,
      fromLead: {
        down: [[xFrom + 12, fromTy.d_main], [xFrom + 52, fromTy.d_main], [xFrom + 72, warpStartY]],
        up:   [[xFrom + 12, fromTy.u_main], [xFrom + 52, fromTy.u_main], [xFrom + 72, warpStartY]],
      },
    };
  }

  const quadCrossovers = {};
  const quadCrossoverList = [];
  const throughCrossovers = {};
  for (const co of (typeof QUAD_CROSSOVERS !== 'undefined' ? QUAD_CROSSOVERS : [])) {
    const sg = stations[co.stId];
    if (!sg || sg.row.trackKind !== 'quad') continue;
    const ty = sg.row.tracksY;
    const x1 = sg.x + co.x1Off;
    const x2 = sg.x + co.x2Off;
    const y1 = ty[co.y1Key];
    const y2 = ty[co.y2Key];
    const lSg = stations[co.leftSt];
    const rSg = stations[co.rightSt];
    const posL = NETWORK.getLinePositionMin(co.leftSt);
    const posR = NETWORK.getLinePositionMin(co.rightSt);
    let cont1 = posL;
    let cont2 = posR;
    if (lSg && rSg && lSg.row.id === rSg.row.id) {
      const spanX = rSg.x - lSg.x;
      const f1 = spanX !== 0 ? (x1 - lSg.x) / spanX : 0;
      const f2 = spanX !== 0 ? (x2 - lSg.x) / spanX : 0;
      cont1 = posL + (posR - posL) * f1;
      cont2 = posL + (posR - posL) * f2;
    } else if (lSg && lSg.row.trackKind === 'quad') {
      const spanX = BOARD_CONFIG.rightX - lSg.x;
      const f1 = spanX > 0 ? 0.5 * ((x1 - lSg.x) / spanX) : 0;
      const f2 = spanX > 0 ? 0.5 * ((x2 - lSg.x) / spanX) : 0;
      cont1 = posL + (posR - posL) * f1;
      cont2 = posL + (posR - posL) * f2;
    }
    const startMin = co.dir === 'down' ? Math.min(cont1, cont2) : Math.max(cont1, cont2);
    const endMin = co.dir === 'down' ? Math.max(cont1, cont2) : Math.min(cont1, cont2);
    const isDown = co.dir === 'down';
    const isDiv = co.kind === 'diverge';
    const xMain = isDown ? (isDiv ? x1 : x2) : (isDiv ? x2 : x1);
    const xLoc = isDown ? (isDiv ? x2 : x1) : (isDiv ? x1 : x2);
    const rec = { ...co, x1, y1, x2, y2, xMain, xLoc, startMin, endMin };
    quadCrossovers[co.id] = rec;
    quadCrossoverList.push(rec);
    if (co.isThroughCrossover && co.dir) {
      throughCrossovers[co.dir] = rec;
    }
  }

  return { rows, stations, turnbacks, junctions, quadCrossovers, quadCrossoverList, throughCrossovers };
})();

function getStationSidingTrackEntry(sg, dir, trackRole = 'siding') {
  const lay = (sg && sg.st && sg.st.layout) || {};
  const dirTracks = lay.tracks && lay.tracks[dir];
  if (!Array.isArray(dirTracks)) return null;
  if (trackRole === 'freight_siding') {
    return dirTracks.find(tr => tr.role === 'freight_siding' || (tr.role === 'siding' && (tr.usage === 'freight' || tr.usage === 'both'))) || null;
  }
  return dirTracks.find(tr => tr.role === trackRole) || null;
}

function getStationSidingGeometry(sg, dir, trackRole = 'siding') {
  if (!sg) return null;
  const ty = sg.row.tracksY;
  const lay = (sg.st && sg.st.layout) || {};
  const mainY = dir === 'down' ? ty.d_main : ty.u_main;
  const entry = getStationSidingTrackEntry(sg, dir, trackRole);
  let sidingY = null;
  if (entry && entry.yKey && ty[entry.yKey] !== undefined) {
    sidingY = ty[entry.yKey];
  } else if (trackRole === 'freight_siding') {
    sidingY = dir === 'down'
      ? (ty.d_freight !== undefined ? ty.d_freight : (lay.centerSiding ? ty[lay.centerSiding.yKey || 'mid'] : null))
      : (ty.u_freight !== undefined ? ty.u_freight : (lay.centerSiding ? ty[lay.centerSiding.yKey || 'mid'] : null));
  } else if (lay.centerSiding) {
    const midKey = lay.centerSiding.yKey || 'mid';
    if (ty[midKey] !== undefined) sidingY = ty[midKey];
  }
  if (sidingY == null) {
    sidingY = dir === 'down' ? ty.d_side : ty.u_side;
  }
  if (sidingY == null || mainY == null) return null;
  const wT = (entry && entry.wTurnout) || sg.turnoutHalf;
  const wF = (entry && entry.wFlat) || sg.sidingFlat;
  const eF = (entry && entry.eFlat) || sg.sidingFlat;
  const eT = (entry && entry.eTurnout) || sg.turnoutHalf;
  return {
    mainY,
    sidingY,
    x1: sg.x - wT,
    x2: sg.x - wF,
    x3: sg.x + eF,
    x4: sg.x + eT,
  };
}

function getDoubleSidingY(sg, dir) {
  const geom = getStationSidingGeometry(sg, dir, 'siding');
  if (geom) return geom.sidingY;
  const ty = sg.row.tracksY;
  return dir === 'down' ? ty.d_side : ty.u_side;
}

function getTurnbackPolyline(stId, trackRole, mode, dir = null) {
  const tb = BOARD_GEOM.turnbacks[stId];
  if (!tb || !tb[mode]) return [[0, 0]];
  const key = (trackRole === 'siding' || trackRole === 'local') ? 'siding' : 'main';
  const modeMap = tb[mode];
  if (modeMap.down || modeMap.up) {
    const dirKey = (dir === 'up' || dir === 'down') ? dir : (mode === 'enter' ? 'down' : 'up');
    const dirMap = modeMap[dirKey] || modeMap.down || modeMap.up;
    return (dirMap && dirMap[key]) ? dirMap[key] : [[0, 0]];
  }
  return modeMap[key] ? modeMap[key] : [[0, 0]];
}

// ---------------------------------------------------------------------------
// SVG CAMERA ZOOM ANIMATION
// ---------------------------------------------------------------------------
let currentViewBox = [...BOARD_CONFIG.defaultViewBox];
let targetViewBox = [...BOARD_CONFIG.defaultViewBox];
let viewBoxAnimId = null;
let lastCameraAnimDurationMs = 0;

function getEffectiveCameraMotionMode() {
  if (typeof getCameraMotionMode === 'function') {
    const m = getCameraMotionMode();
    if (m === 'normal' || m === 'reduced' || m === 'off') return m;
  }
  return 'normal';
}

function getDecisionZoomSize(motionMode = getEffectiveCameraMotionMode(), opts = {}) {
  const highSpeed = !!(typeof game !== 'undefined' && game && game.running && game.speed >= 8 && !opts.isManualToggle);
  if (motionMode === 'off') {
    return null;
  }
  if (motionMode === 'reduced') {
    // 控えめ: 通常時は約1.4倍、8倍速時はさらに弱めて約1.25倍で短時間に軽く寄る
    const scale = highSpeed ? 1.25 : 1.4;
    return [
      Math.max(180, Math.min(BOARD_CONFIG.width, BOARD_CONFIG.width / scale)),
      Math.max(176, Math.min(BOARD_CONFIG.height, BOARD_CONFIG.height / scale)),
    ];
  }
  return [...BOARD_CONFIG.zoomSize];
}

function syncOverviewFadeDuration(camMs) {
  const motionMode = getEffectiveCameraMotionMode();
  let fadeMs = 0;
  if (motionMode === 'off') {
    fadeMs = 0;
  } else if (motionMode === 'reduced') {
    fadeMs = camMs > 0 ? Math.min(120, Math.round(camMs * 0.5)) : 80;
  } else if (camMs > 0 && camMs <= 150) {
    fadeMs = Math.min(120, Math.round(camMs));
  } else if (camMs <= 260) {
    fadeMs = Math.min(180, Math.round(camMs));
  } else if (camMs > 260) {
    fadeMs = Math.min(320, Math.round(camMs * 0.45));
  }
  const val = `${fadeMs}ms`;
  const svg = document.getElementById('track-svg');
  if (svg && svg.style) svg.style.setProperty('--overview-fade-ms', val);
  const modal = document.getElementById('modal-decision');
  if (modal && modal.style) modal.style.setProperty('--overview-fade-ms', val);
}

function getCameraAnimDurationMs(dist, zoomDelta, motionMode = getEffectiveCameraMotionMode()) {
  if (motionMode === 'off') return 0;
  if (dist < 4 && zoomDelta < 0.01) return 0;
  const boardDiag = Math.max(1, Math.hypot(BOARD_CONFIG.width, BOARD_CONFIG.height));
  const distNorm = Math.min(1, dist / (boardDiag * 0.65));
  const zoomNorm = Math.min(1, zoomDelta / Math.log(2.4));
  const travel = Math.max(distNorm, zoomNorm);

  if (motionMode === 'reduced') {
    if (travel < 0.10) return 0;
    // 控えめ: 180〜300ms
    return Math.round(180 + Math.min(1, (travel - 0.10) / 0.90) * 120);
  }

  if (travel < 0.10) {
    // 極近距離・倍率差が小さい移動: 即時反映
    return 0;
  }
  if (travel < 0.30) {
    // 近距離の移動: 180〜260ms
    return Math.round(180 + ((travel - 0.10) / 0.20) * 80);
  }
  if (travel < 0.60) {
    // 中距離の移動: 300〜450ms
    return Math.round(300 + ((travel - 0.30) / 0.30) * 150);
  }
  // 遠距離・全体表示↔駅ズーム: 500〜700ms
  return Math.round(500 + ((travel - 0.60) / 0.40) * 200);
}

function setSvgViewBox(vb) {
  const svg = document.getElementById('track-svg');
  if (svg) svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' '));
}

function cancelSvgViewBoxAnim() {
  if (viewBoxAnimId !== null) {
    cancelAnimationFrame(viewBoxAnimId);
    viewBoxAnimId = null;
  }
  targetViewBox = [...currentViewBox];
  lastCameraAnimDurationMs = 0;
  syncOverviewFadeDuration(0);
}

function animateSvgViewBox(nextVb) {
  const clampedTarget = clampSvgViewBox(nextVb);
  const endW = Math.max(1, clampedTarget[2]);
  const endH = Math.max(1, clampedTarget[3]);
  const endCx = clampedTarget[0] + endW * 0.5;
  const endCy = clampedTarget[1] + endH * 0.5;

  // 連続判断・連鎖判断で既にほぼ同じ目標へ向かって移動中なら、最初からやり直さない
  if (viewBoxAnimId !== null && Array.isArray(targetViewBox) && targetViewBox.length >= 4) {
    const prevTW = Math.max(1, targetViewBox[2]);
    const prevTH = Math.max(1, targetViewBox[3]);
    const prevTCx = targetViewBox[0] + prevTW * 0.5;
    const prevTCy = targetViewBox[1] + prevTH * 0.5;
    const tDist = Math.hypot(endCx - prevTCx, endCy - prevTCy);
    const tZoomDelta = Math.max(Math.abs(Math.log(endW / prevTW)), Math.abs(Math.log(endH / prevTH)));
    if (tDist < 12 && tZoomDelta < 0.03) {
      return lastCameraAnimDurationMs;
    }
  }

  targetViewBox = [...clampedTarget];
  if (viewBoxAnimId !== null) {
    cancelAnimationFrame(viewBoxAnimId);
    viewBoxAnimId = null;
  }
  const startVb = [...currentViewBox];
  const startW = Math.max(1, startVb[2]);
  const startH = Math.max(1, startVb[3]);
  const startCx = startVb[0] + startW * 0.5;
  const startCy = startVb[1] + startH * 0.5;
  const dist = Math.hypot(endCx - startCx, endCy - startCy);
  const logZoomW = Math.log(endW / startW);
  const logZoomH = Math.log(endH / startH);
  const zoomDelta = Math.max(Math.abs(logZoomW), Math.abs(logZoomH));

  const duration = getCameraAnimDurationMs(dist, zoomDelta);
  lastCameraAnimDurationMs = duration;
  syncOverviewFadeDuration(duration);

  if (duration <= 0) {
    currentViewBox = [...clampedTarget];
    setSvgViewBox(currentViewBox);
    if (typeof syncLiveZoomUi === 'function') syncLiveZoomUi();
    return 0;
  }

  const logStartW = Math.log(startW);
  const logStartH = Math.log(startH);
  let startTime = null;

  function step(now) {
    if (startTime === null) startTime = now;
    const raw = Math.max(0, Math.min(1, (now - startTime) / duration));
    if (raw >= 1) {
      currentViewBox = [...targetViewBox];
      setSvgViewBox(currentViewBox);
      viewBoxAnimId = null;
      if (typeof syncLiveZoomUi === 'function') syncLiveZoomUi();
      return;
    }
    const ease = raw < 0.5
      ? 4 * raw * raw * raw
      : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    const w = Math.abs(logZoomW) < 1e-6 ? endW : Math.exp(logStartW + logZoomW * ease);
    const h = Math.abs(logZoomH) < 1e-6 ? endH : Math.exp(logStartH + logZoomH * ease);
    const cx = startCx + (endCx - startCx) * ease;
    const cy = startCy + (endCy - startCy) * ease;
    currentViewBox = [cx - w * 0.5, cy - h * 0.5, w, h];
    setSvgViewBox(currentViewBox);
    viewBoxAnimId = requestAnimationFrame(step);
  }
  viewBoxAnimId = requestAnimationFrame(step);
  return duration;
}

function getSvgBottomPad(h) {
  const maxH = BOARD_CONFIG.height;
  if (!Number.isFinite(h) || h >= maxH) return 0;
  // ズーム深度に応じて連続的に下部余白を広げ、不連続なジャンプを防ぐ
  const zoomDepth = Math.max(0, Math.min(1, (maxH - h) / Math.max(1, maxH - 176)));
  return Math.round(280 * Math.min(1, zoomDepth * 4));
}

function clampSvgViewBox(vb) {
  if (!Array.isArray(vb) || vb.length < 4 ||
      !Number.isFinite(vb[0]) || !Number.isFinite(vb[1]) ||
      !Number.isFinite(vb[2]) || !Number.isFinite(vb[3])) {
    return [...BOARD_CONFIG.defaultViewBox];
  }
  const maxW = BOARD_CONFIG.width;
  const maxH = BOARD_CONFIG.height;
  const w = Math.max(180, Math.min(maxW, vb[2]));
  const h = Math.max(176, Math.min(maxH, vb[3]));
  // 最下段（稲肥〜舞原）拡大時に画面下部の別窓より上へ盤面を引き上げられるよう下部余白を許容する
  const bottomPad = getSvgBottomPad(h);
  const x = Math.max(0, Math.min(maxW - w, vb[0]));
  const y = Math.max(0, Math.min(maxH + bottomPad - h, vb[1]));
  return [x, y, w, h];
}

function setSvgViewBoxImmediate(vb) {
  if (viewBoxAnimId) {
    cancelAnimationFrame(viewBoxAnimId);
    viewBoxAnimId = null;
  }
  const clamped = clampSvgViewBox(vb);
  currentViewBox = [...clamped];
  targetViewBox = [...clamped];
  setSvgViewBox(clamped);
  return clamped;
}

function clientToSvgCoords(clientX, clientY) {
  const svg = document.getElementById('track-svg');
  if (!svg) return { x: BOARD_CONFIG.width * 0.5, y: BOARD_CONFIG.height * 0.5 };
  const vb = currentViewBox || BOARD_CONFIG.defaultViewBox;
  const maxY = BOARD_CONFIG.height + getSvgBottomPad(vb[3]);
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (ctm && typeof ctm.inverse === 'function') {
    const det = ctm.a * ctm.d - ctm.b * ctm.c;
    if (Number.isFinite(det) && Math.abs(det) > 1e-8) {
      try {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        if (Number.isFinite(svgPt.x) && Number.isFinite(svgPt.y)) {
          return {
            x: Math.max(0, Math.min(BOARD_CONFIG.width, svgPt.x)),
            y: Math.max(0, Math.min(maxY, svgPt.y)),
          };
        }
      } catch (e) {}
    }
  }
  const rect = svg.getBoundingClientRect();
  const fx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
  const fy = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
  return {
    x: Math.max(0, Math.min(BOARD_CONFIG.width, vb[0] + fx * vb[2])),
    y: Math.max(0, Math.min(maxY, vb[1] + fy * vb[3])),
  };
}

function zoomToSvgPoint(svgX, svgY, zoomW = 360, zoomH = 280, animate = true) {
  const vw = Math.max(180, Math.min(BOARD_CONFIG.width, zoomW));
  const vh = Math.max(176, Math.min(BOARD_CONFIG.height, zoomH));
  const nextVb = clampSvgViewBox([svgX - vw * 0.5, svgY - vh * 0.5, vw, vh]);
  if (animate) {
    animateSvgViewBox(nextVb);
  } else {
    setSvgViewBoxImmediate(nextVb);
  }
  return nextVb;
}

function panSvgViewBoxByClientDelta(dxClient, dyClient) {
  const svg = document.getElementById('track-svg');
  if (!svg) return currentViewBox;
  const vb = currentViewBox || BOARD_CONFIG.defaultViewBox;
  const rect = svg.getBoundingClientRect();
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  const scaleX = (ctm && ctm.a > 1e-6) ? (1 / ctm.a) : (rect.width > 0 ? vb[2] / rect.width : 1);
  const scaleY = (ctm && ctm.d > 1e-6) ? (1 / ctm.d) : (rect.height > 0 ? vb[3] / rect.height : 1);
  return setSvgViewBoxImmediate([
    vb[0] - dxClient * scaleX,
    vb[1] - dyClient * scaleY,
    vb[2],
    vb[3],
  ]);
}

function zoomToStation(stId, opts = {}) {
  const sg = BOARD_GEOM.stations[stId];
  if (!sg) return false;
  const motionMode = getEffectiveCameraMotionMode();
  const zoomSize = getDecisionZoomSize(motionMode, opts);
  if (!zoomSize) {
    syncOverviewFadeDuration(0);
    return false;
  }
  const [vw, vh] = zoomSize;
  const vx = Math.max(0, Math.min(BOARD_CONFIG.width - vw, sg.x - vw * 0.5));
  // 別窓の位置は下端固定のまま、最下部盤面も別窓より上に表示されるよう上寄り（~30%）へ配置
  const vy = sg.yCenter - vh * 0.30;
  const nextVb = clampSvgViewBox([vx, vy, vw, vh]);
  // 既にほぼ同じ目標にいる場合は動かさない
  const curVb = (viewBoxAnimId !== null && Array.isArray(targetViewBox)) ? targetViewBox : currentViewBox;
  if (Array.isArray(curVb) && curVb.length >= 4) {
    const curW = Math.max(1, curVb[2]), curH = Math.max(1, curVb[3]);
    const dist = Math.hypot((nextVb[0] + vw * 0.5) - (curVb[0] + curW * 0.5), (nextVb[1] + vh * 0.5) - (curVb[1] + curH * 0.5));
    const zoomDelta = Math.max(Math.abs(Math.log(vw / curW)), Math.abs(Math.log(vh / curH)));
    if (dist < 12 && zoomDelta < 0.03) {
      syncOverviewFadeDuration(0);
      return true;
    }
  }
  animateSvgViewBox(nextVb);
  return true;
}

function resetZoom() {
  animateSvgViewBox(BOARD_CONFIG.defaultViewBox);
}

function isBoardViewZoomed(vb = currentViewBox) {
  if (!Array.isArray(vb) || vb.length < 4) return false;
  return vb[2] < BOARD_CONFIG.width * 0.96 || vb[3] < BOARD_CONFIG.height * 0.96;
}

// ---------------------------------------------------------------------------
// DOM ELEMENT & DIFF RENDER CACHE FOR SVG TRACK BOARD
// ---------------------------------------------------------------------------
const SVG_NS = 'http://www.w3.org/2000/svg';

function escapeSvgText(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeSvgColor(col, fallback = '#64748b') {
  const s = String(col || '');
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}

const boardDomCache = {
  svg: null,
  gH: null,
  gA: null,
  gARoutes: null,
  gAOcc: null,
  gT: null,
  gTDim: null,
  gTFront: null,
  gB: null,
  gBDim: null,
  gBFront: null,
  crowdEls: {},
  depotLblEls: {},
};

const boardRenderState = {
  hazardsHtml: null,
  activeRoutesHtml: null,
  activeTracksHtml: null,
  trainsHtml: null,
  bubblesHtml: null,
  occLinePool: new Map(),
  trainNodePool: new Map(),
  bubbleNodePool: new Map(),
  crowdPrevW: {},
  crowdPrevCol: {},
  depotPrevText: {},
  hasHoldBubble: false,
};

function ensureActiveTrackSubgroups(gA) {
  if (!gA) return;
  if (!boardDomCache.gARoutes || boardDomCache.gARoutes.parentNode !== gA) {
    gA.innerHTML = '';
    const routesG = document.createElementNS(SVG_NS, 'g');
    routesG.setAttribute('id', 'layer-active-routes');
    const occG = document.createElementNS(SVG_NS, 'g');
    occG.setAttribute('id', 'layer-active-occ');
    gA.appendChild(routesG);
    gA.appendChild(occG);
    boardDomCache.gARoutes = routesG;
    boardDomCache.gAOcc = occG;
    boardRenderState.activeRoutesHtml = null;
    boardRenderState.occLinePool.clear();
  }
}

function ensureTrainAndBubbleSubgroups(gT, gB) {
  if (gT && (!boardDomCache.gTDim || boardDomCache.gTDim.parentNode !== gT)) {
    gT.innerHTML = '';
    const dimG = document.createElementNS(SVG_NS, 'g');
    dimG.setAttribute('class', 'decision-dim-layer');
    dimG.setAttribute('opacity', '0.24');
    const frontG = document.createElementNS(SVG_NS, 'g');
    frontG.setAttribute('class', 'decision-front-layer');
    gT.appendChild(dimG);
    gT.appendChild(frontG);
    boardDomCache.gTDim = dimG;
    boardDomCache.gTFront = frontG;
    boardRenderState.trainNodePool.clear();
  }
  if (gB && (!boardDomCache.gBDim || boardDomCache.gBDim.parentNode !== gB)) {
    gB.innerHTML = '';
    const dimG = document.createElementNS(SVG_NS, 'g');
    dimG.setAttribute('class', 'decision-dim-layer');
    dimG.setAttribute('opacity', '0.24');
    const frontG = document.createElementNS(SVG_NS, 'g');
    frontG.setAttribute('class', 'decision-front-layer');
    gB.appendChild(dimG);
    gB.appendChild(frontG);
    boardDomCache.gBDim = dimG;
    boardDomCache.gBFront = frontG;
    boardRenderState.bubbleNodePool.clear();
  }
}

function resetBoardRenderCache() {
  boardDomCache.svg = document.getElementById('track-svg');
  boardDomCache.gH = document.getElementById('layer-hazards');
  boardDomCache.gA = document.getElementById('layer-active-tracks');
  boardDomCache.gT = document.getElementById('layer-trains');
  boardDomCache.gB = document.getElementById('layer-bubbles');
  boardDomCache.gARoutes = null;
  boardDomCache.gAOcc = null;
  boardDomCache.gTDim = null;
  boardDomCache.gTFront = null;
  boardDomCache.gBDim = null;
  boardDomCache.gBFront = null;
  boardRenderState.occLinePool.clear();
  boardRenderState.trainNodePool.clear();
  boardRenderState.bubbleNodePool.clear();
  ensureActiveTrackSubgroups(boardDomCache.gA);
  ensureTrainAndBubbleSubgroups(boardDomCache.gT, boardDomCache.gB);
  boardDomCache.crowdEls = {};
  for (const stId of getCrowdStationIds()) {
    boardDomCache.crowdEls[stId] = document.getElementById(`crowd-${stId}`);
  }
  boardDomCache.depotLblEls = {};
  for (const [stId, tb] of Object.entries(BOARD_GEOM.turnbacks)) {
    if (tb.type === 'depot') {
      boardDomCache.depotLblEls[stId] = document.getElementById(`depot-wait-label-${stId}`);
    }
  }
  if (boardDomCache.gH) boardDomCache.gH.innerHTML = '';
  boardRenderState.hazardsHtml = null;
  boardRenderState.activeRoutesHtml = null;
  boardRenderState.activeTracksHtml = null;
  boardRenderState.trainsHtml = null;
  boardRenderState.bubblesHtml = null;
  boardRenderState.crowdPrevW = {};
  boardRenderState.crowdPrevCol = {};
  boardRenderState.depotPrevText = {};
  boardRenderState.hasHoldBubble = false;
}

function hasVisibleHoldBubble() {
  return boardRenderState.hasHoldBubble;
}

// ---------------------------------------------------------------------------
// STATIC TRACK SVG BOARD (THEME-AWARE & DATA-DRIVEN)
// ---------------------------------------------------------------------------
function drawStaticBoard() {
  const th = getBoardTheme();
  const gBg = document.getElementById('layer-bg');
  const gT = document.getElementById('layer-tracks');
  const gP = document.getElementById('layer-platforms');
  const gS = document.getElementById('layer-stations');
  const tParts = [];
  const pParts = [];
  const sParts = [];

  // ゾーン地色（支線／本線）＋左端の縦括弧ブラケット＋縦書き題字
  if (gBg) {
    const bgParts = [`<rect x="0" y="0" width="${BOARD_CONFIG.width}" height="${BOARD_CONFIG.height}" fill="${th.boardBg}" />`];
    const zones = BOARD_CONFIG.zones || [];
    zones.forEach((z, idx) => {
      const zBg = z.kind === 'branch' ? th.branchBg : th.mainBg;
      bgParts.push(`<rect x="0" y="${z.yStart}" width="${BOARD_CONFIG.width}" height="${z.yEnd - z.yStart}" fill="${zBg}" />`);
      if (idx > 0) {
        bgParts.push(`<line x1="0" y1="${z.yStart}" x2="${BOARD_CONFIG.width}" y2="${z.yStart}" stroke="${th.zoneSplitLine}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.85" />`);
      }
    });

    if (th.showBezels) {
      const dividers = Array.isArray(BOARD_CONFIG.panelDividers) ? BOARD_CONFIG.panelDividers : [];
      for (const bx of dividers) {
        bgParts.push(`<line x1="${bx}" y1="0" x2="${bx}" y2="${BOARD_CONFIG.height}" stroke="${th.bezelCol}" stroke-width="1.2" />`);
      }
    }

    // 縦括弧ブラケット（支線 / 本　線）
    for (const z of zones) {
      const cy = (z.bracketTop + z.bracketBottom) / 2;
      const bCol = z.kind === 'branch' ? th.bracketBranch : th.bracketMain;
      const lCol = z.kind === 'branch' ? th.zoneLabelBranch : th.zoneLabelMain;
      const gapHalf = z.gapHalf || 34;
      bgParts.push(`<path d="M 30 ${z.bracketTop} L 18 ${z.bracketTop} L 18 ${cy - gapHalf}" fill="none" stroke="${bCol}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`);
      bgParts.push(`<path d="M 18 ${cy + gapHalf} L 18 ${z.bracketBottom} L 30 ${z.bracketBottom}" fill="none" stroke="${bCol}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`);
      const chars = z.labelChars || [];
      const step = z.labelStep || 24;
      const fs = z.labelFontSize || 15;
      const startY = cy - ((chars.length - 1) * step) / 2 + fs * 0.36;
      chars.forEach((ch, i) => {
        if (ch === '　' || ch === ' ') return;
        bgParts.push(`<text x="18" y="${startY + i * step}" text-anchor="middle" fill="${lCol}" font-size="${fs}" font-weight="900">${ch}</text>`);
      });
    }

    gBg.innerHTML = bgParts.join('');
  }

  const idleCol = th.trackIdle;
  const line = (x1, y1, x2, y2, w = 3.4, col = idleCol) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" />`;
  const path = (d, w = 3.4, col = idleCol) =>
    `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" />`;
  const plat = (cx, y, w = 24) =>
    `<rect x="${cx - w / 2}" y="${y - 3}" width="${w}" height="6" rx="2.5" fill="${th.platFill}"${th.platStroke !== 'none' ? ` stroke="${th.platStroke}" stroke-width="0.6"` : ''} />`;

  for (const row of BOARD_CONFIG.rows) {
    const ty = row.tracksY;
    const firstSg = BOARD_GEOM.stations[row.stations[0]];
    const lastSg = BOARD_GEOM.stations[row.stations[row.stations.length - 1]];

    // --- 単線段 ---
    if (row.trackKind === 'single') {
      const orderedByX = row.stations
        .map(id => BOARD_GEOM.stations[id])
        .sort((a, b) => a.x - b.x);
      const passList = orderedByX.filter(sg => sg.st.layout && sg.st.layout.canPass);
      for (let k = 0; k < passList.length - 1; k++) {
        tParts.push(line(passList[k].x + 23, ty.mid, passList[k + 1].x - 23, ty.mid, 3.2));
      }

      for (const sg of orderedByX) {
        const lay = sg.st.layout || {};
        const sx = sg.x;
        if (lay.isTerminalBay === 'east') {
          tParts.push(path(`M ${sx - 23} ${ty.mid} L ${sx - 14} ${ty.top} L ${sx + 16} ${ty.top}`, 3.0));
          tParts.push(path(`M ${sx - 23} ${ty.mid} L ${sx - 14} ${ty.bot} L ${sx + 16} ${ty.bot}`, 3.0));
          pParts.push(plat(sx - 1, ty.mid, 22));
        } else if (lay.isTerminalBay === 'west') {
          tParts.push(path(`M ${sx - 16} ${ty.top} L ${sx + 14} ${ty.top} L ${sx + 23} ${ty.mid}`, 3.0));
          tParts.push(path(`M ${sx - 16} ${ty.bot} L ${sx + 14} ${ty.bot} L ${sx + 23} ${ty.mid}`, 3.0));
          pParts.push(plat(sx - 1, ty.mid, 22));
        } else if (lay.canPass) {
          tParts.push(path(`M ${sx - 23} ${ty.mid} L ${sx - 13} ${ty.top} L ${sx + 13} ${ty.top} L ${sx + 23} ${ty.mid}`, 3.0));
          tParts.push(path(`M ${sx - 23} ${ty.mid} L ${sx - 13} ${ty.bot} L ${sx + 13} ${ty.bot} L ${sx + 23} ${ty.mid}`, 3.0));
          pParts.push(plat(sx, ty.mid, 20));
        } else {
          pParts.push(plat(sx, ty.mid - 10, 20));
        }
      }
    }

    // --- 複々線段 ---
    if (row.trackKind === 'quad') {
      const xStart = firstSg.x;
      const xEndMain = row.continueEast ? BOARD_CONFIG.rightX : lastSg.x + 24;
      const xEndLoc = lastSg.x + 12;
      tParts.push(line(xStart, ty.d_main, xEndMain, ty.d_main, 3.4));
      tParts.push(line(xStart, ty.u_main, xEndMain, ty.u_main, 3.4));
      tParts.push(line(xStart, ty.d_loc, xEndLoc, ty.d_loc, 3.4));
      tParts.push(line(xStart, ty.u_loc, xEndLoc, ty.u_loc, 3.4));

      for (const co of BOARD_GEOM.quadCrossoverList) {
        if (co.drawStatic) {
          tParts.push(line(co.x1, co.y1, co.x2, co.y2, 3.0));
        }
      }

      for (const stId of row.stations) {
        const sg = BOARD_GEOM.stations[stId];
        const lay = sg.st.layout || {};
        if (lay.quadEnd) {
          tParts.push(line(sg.x + 12, ty.d_loc, sg.x + 24, ty.d_main, 3.4));
          tParts.push(line(sg.x + 12, ty.u_loc, sg.x + 24, ty.u_main, 3.4));
        }
        for (const dir of ['down', 'up']) {
          const dirTracks = lay.tracks && lay.tracks[dir];
          const fEntry = Array.isArray(dirTracks) ? dirTracks.find(tr => tr.role === 'freight_siding') : null;
          if (fEntry) {
            const g = getStationSidingGeometry(sg, dir, 'freight_siding');
            if (g) {
              tParts.push(path(`M ${g.x1} ${g.mainY} L ${g.x2} ${g.sidingY} L ${g.x3} ${g.sidingY} L ${g.x4} ${g.mainY}`, 3.0));
            }
          }
        }
        if (sg.rowIndex > 0) {
          if (lay.platforms === 'quad_outer') {
            pParts.push(plat(sg.x, ty.d_loc - 10));
            pParts.push(plat(sg.x, ty.u_loc + 10));
          } else {
            pParts.push(plat(sg.x, (ty.d_loc + ty.d_main) / 2));
            pParts.push(plat(sg.x, (ty.u_loc + ty.u_main) / 2));
          }
        }
      }
    }

    // --- 複線段 ---
    if (row.trackKind === 'double') {
      const xLeft = row.continueWest ? BOARD_CONFIG.leftMarginX : firstSg.x - 16;
      const xRight = row.continueEast ? BOARD_CONFIG.rightX : lastSg.x + 28;
      tParts.push(line(xLeft, ty.d_main, xRight, ty.d_main, 3.4));
      tParts.push(line(xLeft, ty.u_main, xRight, ty.u_main, 3.4));

      for (const stId of row.stations) {
        const sg = BOARD_GEOM.stations[stId];
        const lay = sg.st.layout || {};
        const sx = sg.x;
        const tHalf = sg.turnoutHalf;
        const sFlat = sg.sidingFlat;
        const hasDownSide = !!(lay.tracks && lay.tracks.down && lay.tracks.down.some(tr => tr.role === 'siding'));
        const hasUpSide = !!(lay.tracks && lay.tracks.up && lay.tracks.up.some(tr => tr.role === 'siding'));

        if (lay.eastCrossover === 'double_scissors') {
          tParts.push(line(sx + 24, ty.d_main, sx + 44, ty.u_main, 3.0));
          tParts.push(line(sx + 24, ty.u_main, sx + 44, ty.d_main, 3.0));
        } else if (lay.eastCrossover === 'double_scissors_wide') {
          tParts.push(line(sx + 80, ty.d_main, sx + 110, ty.u_main, 3.0));
          tParts.push(line(sx + 80, ty.u_main, sx + 110, ty.d_main, 3.0));
        }
        if (lay.westCrossover === 'down_to_up_single') {
          tParts.push(line(sx - tHalf, ty.d_main, sx - 8, ty.u_main, 3.0));
        }

        if (lay.isTerminus4Track) {
          tParts.push(path(`M ${sx - tHalf} ${ty.d_main} L ${sx - sFlat} ${ty.d_side} L ${sx + 28} ${ty.d_side}`, 3.4));
          tParts.push(path(`M ${sx - tHalf} ${ty.u_main} L ${sx - sFlat} ${ty.u_side} L ${sx + 28} ${ty.u_side}`, 3.4));
          pParts.push(plat(sx, (ty.d_side + ty.d_main) / 2, 34));
          pParts.push(plat(sx, (ty.u_side + ty.u_main) / 2, 34));
        } else if (lay.centerSiding) {
          const midKey = lay.centerSiding.yKey || 'mid';
          const midY = ty[midKey] !== undefined ? ty[midKey] : (ty.d_main + ty.u_main) / 2;
          const connDirs = Array.isArray(lay.centerSiding.connectDirs) ? lay.centerSiding.connectDirs : ['down', 'up'];
          if (connDirs.includes('down')) {
            tParts.push(line(sx - tHalf, ty.d_main, sx - sFlat, midY, 3.0));
            tParts.push(line(sx + sFlat, midY, sx + tHalf, ty.d_main, 3.0));
          }
          if (connDirs.includes('up')) {
            tParts.push(line(sx - tHalf, ty.u_main, sx - sFlat, midY, 3.0));
            tParts.push(line(sx + sFlat, midY, sx + tHalf, ty.u_main, 3.0));
          }
          tParts.push(line(sx - sFlat, midY, sx + sFlat, midY, 3.2));
          if (lay.centerSiding.platforms === 'jnr_2p3t_down_island') {
            pParts.push(plat(sx, (ty.d_main + midY) / 2, 26));
            pParts.push(plat(sx, ty.u_main + 11));
          } else if (lay.centerSiding.platforms === 'outer') {
            pParts.push(plat(sx, ty.d_main - 11));
            pParts.push(plat(sx, ty.u_main + 11));
          } else {
            pParts.push(plat(sx, ty.d_main - 11));
            pParts.push(plat(sx, (midY + ty.u_main) / 2, 26));
          }
        } else {
          if (hasDownSide) {
            tParts.push(path(`M ${sx - tHalf} ${ty.d_main} L ${sx - sFlat} ${ty.d_side} L ${sx + sFlat} ${ty.d_side} L ${sx + tHalf} ${ty.d_main}`, 3.2));
            pParts.push(plat(sx, (ty.d_side + ty.d_main) / 2, hasUpSide ? 32 : 24));
          } else {
            pParts.push(plat(sx, ty.d_main - 11));
          }
          if (hasUpSide) {
            tParts.push(path(`M ${sx - tHalf} ${ty.u_main} L ${sx - sFlat} ${ty.u_side} L ${sx + sFlat} ${ty.u_side} L ${sx + tHalf} ${ty.u_main}`, 3.2));
            pParts.push(plat(sx, (ty.u_side + ty.u_main) / 2, hasDownSide ? 32 : 24));
          } else {
            pParts.push(plat(sx, ty.u_main + 11));
          }
          // 貨物専用待避線（馬洲 d_freight、鶴翼市 d_freight 等）
          for (const dir of ['down', 'up']) {
            const dirTracks = lay.tracks && lay.tracks[dir];
            const fEntry = Array.isArray(dirTracks) ? dirTracks.find(tr => tr.role === 'freight_siding') : null;
            if (fEntry) {
              const g = getStationSidingGeometry(sg, dir, 'freight_siding');
              if (g) {
                tParts.push(path(`M ${g.x1} ${g.mainY} L ${g.x2} ${g.sidingY} L ${g.x3} ${g.sidingY} L ${g.x4} ${g.mainY}`, 3.0));
              }
            }
          }
        }
      }
    }

    // 段折り返しアーク
    if (row.continueToRow && BOARD_GEOM.rows[row.continueToRow]) {
      const nextRow = BOARD_GEOM.rows[row.continueToRow];
      const y1 = ty.u_main;
      const y2 = nextRow.tracksY.d_main;
      const midY1 = y1 + (y2 - y1) * 0.29;
      const midY2 = y1 + (y2 - y1) * 0.57;
      tParts.push(`<path d="M ${BOARD_CONFIG.rightX} ${y1} C ${BOARD_CONFIG.width - 6} ${midY1}, ${BOARD_CONFIG.leftMarginX - 10} ${midY2}, ${BOARD_CONFIG.leftMarginX} ${y2}" fill="none" stroke="${th.wrapArc}" stroke-width="1.8" stroke-dasharray="5 5" />`);
    }
  }

  // 折返し設備（引き上げ線・車庫線）
  for (const [stId, tb] of Object.entries(BOARD_GEOM.turnbacks)) {
    if (tb.type === 'pocket') {
      const { x, ty, pocketLen } = tb.draw;
      tParts.push(path(`M ${x + 12} ${ty.d_loc} L ${x + 30} ${ty.pocket} L ${x + pocketLen} ${ty.pocket}`, 3.0));
      tParts.push(path(`M ${x + 12} ${ty.u_loc} L ${x + 30} ${ty.pocket}`, 3.0));
      tParts.push(line(x + pocketLen, ty.pocket - 5, x + pocketLen, ty.pocket + 5, 3.4, th.pocketStop));
    } else if (tb.type === 'depot') {
      const { x, ty, depotY, depotX1, depotX2, endY, tHalf, bridgeY } = tb.draw;
      const bY = bridgeY !== undefined ? bridgeY : ty.u_main;
      tParts.push(path(`M ${x + tHalf + 4} ${ty.d_main} L ${x + tHalf + 14} ${depotY} L ${depotX1} ${depotY} L ${depotX2} ${endY}`, 3.0));
      tParts.push(line(x + tHalf + 4, ty.u_main, x + tHalf + 14, depotY, 3.0));
      tParts.push(`<rect x="${depotX1 - 8}" y="${bY - 7}" width="16" height="14" fill="${th.depotMaskBg}" />`);
      tParts.push(line(depotX1 - 12, bY, depotX1 + 12, bY, 3.4));
      tParts.push(`<text x="${depotX2 - 2}" y="${endY + 14}" text-anchor="middle" fill="${th.depotText}" font-size="11.5" font-weight="900">車庫へ</text>`);
      tParts.push(`<text id="depot-wait-label-${stId}" x="${depotX2 - 2}" y="${endY + 48}" text-anchor="middle" fill="${th.depotWaitText}" font-size="11" font-weight="800"></text>`);
    }
  }

  // 連絡線（JUNCTIONS）
  for (const jg of Object.values(BOARD_GEOM.junctions)) {
    const dLead = jg.fromLead.down;
    const uLead = jg.fromLead.up;
    // 水平引出部は実線、支線ワープ合流部へ斜めに接続する線分([1]→[2])は点線表示
    tParts.push(line(dLead[0][0], dLead[0][1], dLead[1][0], dLead[1][1], 3.0));
    tParts.push(line(uLead[0][0], uLead[0][1], uLead[1][0], uLead[1][1], 3.0));
    tParts.push(`<line x1="${dLead[1][0]}" y1="${dLead[1][1]}" x2="${dLead[2][0]}" y2="${dLead[2][1]}" stroke="${th.warpIdle}" stroke-width="2.0" stroke-dasharray="6 5" opacity="0.82" />`);
    tParts.push(`<line x1="${uLead[1][0]}" y1="${uLead[1][1]}" x2="${uLead[2][0]}" y2="${uLead[2][1]}" stroke="${th.warpIdle}" stroke-width="2.0" stroke-dasharray="6 5" opacity="0.82" />`);
    tParts.push(`<circle cx="${dLead[2][0]}" cy="${dLead[2][1]}" r="3.5" fill="${th.juncDot}" />`);

    const wp = jg.warpPts;
    const wpPathD = wp.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
    tParts.push(`<path d="${wpPathD}" fill="none" stroke="${th.warpIdle}" stroke-width="2.0" stroke-dasharray="6 5" opacity="0.82" />`);
    tParts.push(`<circle cx="${wp[wp.length - 1][0]}" cy="${wp[wp.length - 1][1]}" r="3.2" fill="${th.juncDot}" />`);
    if (jg.j.waitBay && jg.uWarp > 0) {
      const s = Math.max(0, Math.min(1, jg.j.waitBay.waitProg / jg.uWarp));
      const wPt = s >= 0.35
        ? samplePolyline(jg.warpPts, (s - 0.35) / 0.65)
        : samplePolyline(jg.fromLead[jg.j.waitBay.dir || 'down'], s / 0.35);
      tParts.push(`<circle cx="${wPt.x.toFixed(1)}" cy="${wPt.y.toFixed(1)}" r="4.0" fill="none" stroke="${th.juncDot}" stroke-width="1.6" opacity="0.78" />`);
    }
  }

  // 駅名ラベル ＆ 全駅不満度ゲージ
  for (const st of STATIONS_LIST) {
    const sg = BOARD_GEOM.stations[st.id];
    if (!sg) continue;
    const tier = getStationTier(st);
    const isSingle = sg.row.trackKind === 'single';
    const isMajor = st.tier === 'major' || (isSingle && st.layout && st.layout.canPass);
    const fs = isSingle ? tier.branchFontSize : tier.labelFontSize;
    const labelY = sg.row.labelY;

    sParts.push(`<text data-st-id="${st.id}" x="${sg.x}" y="${labelY}" text-anchor="middle" fill="${isMajor ? th.stMajorText : th.stSubText}" font-size="${fs}" font-weight="${isMajor ? 900 : 700}">${st.name}</text>`);
    if (!st.crowdTarget) {
      sParts.push(`<rect x="${sg.x - 14}" y="${labelY + 7}" width="28" height="4.5" rx="2" fill="${th.crowdTrackBg}" /><rect id="crowd-${st.id}" x="${sg.x - 14}" y="${labelY + 7}" width="0" height="4.5" rx="2" fill="${th.crowdLow}" />`);
    }
  }

  gT.innerHTML = tParts.join('');
  gP.innerHTML = pParts.join('');
  gS.innerHTML = sParts.join('');
  resetBoardRenderCache();
}

// ---------------------------------------------------------------------------
// UNIFIED BOARD VIEW SNAPSHOT BUILDER (SHARED BY LIVE RENDER & REPLAY CAPTURE)
// ---------------------------------------------------------------------------
function buildLiveBoardView(focusOverride = null) {
  const singleBlocks = NETWORK.singleBlocks || [];
  const activeBlockFlags = new Array(singleBlocks.length).fill(false);
  const depotWaitCounts = {};
  for (const [stId, tb] of Object.entries(BOARD_GEOM.turnbacks)) {
    if (tb.type === 'depot') depotWaitCounts[stId] = 0;
  }

  const activePockets = [];
  const activeJunctions = [];
  const litJunc = new Set();
  const activeSidings = [];
  const litSidings = new Set();
  const activeQuadCrossovers = [];
  const litQuadCo = new Set();
  const trains = [];

  const getPhysCached = (t) => {
    if (typeof simStepPhysPos !== 'undefined' && simStepPhysPos && !t._posDirty && simStepPhysPos.has(t.id)) {
      return simStepPhysPos.get(t.id);
    }
    return typeof getTrainPhysicalContinuum === 'function' ? getTrainPhysicalContinuum(t) : null;
  };

  const targetIds = new Set();
  if (typeof pendingDecision !== 'undefined' && pendingDecision) {
    if (pendingDecision.kind === 'clusterPrompt' && Array.isArray(pendingDecision.clusterTrainIds)) {
      for (const id of pendingDecision.clusterTrainIds) {
        if (typeof id === 'number') targetIds.add(id);
      }
    } else {
      if (pendingDecision.train && typeof pendingDecision.train.id === 'number') targetIds.add(pendingDecision.train.id);
      if (pendingDecision.connTrain && typeof pendingDecision.connTrain.id === 'number') targetIds.add(pendingDecision.connTrain.id);
      if (pendingDecision.higher && typeof pendingDecision.higher.id === 'number') targetIds.add(pendingDecision.higher.id);
      if (pendingDecision.obstacleTrain && typeof pendingDecision.obstacleTrain.id === 'number') targetIds.add(pendingDecision.obstacleTrain.id);
      if (pendingDecision.behindLate && typeof pendingDecision.behindLate.id === 'number') targetIds.add(pendingDecision.behindLate.id);
      if (Array.isArray(pendingDecision.targetTrains)) {
        for (const ttItem of pendingDecision.targetTrains) {
          if (ttItem && typeof ttItem.id === 'number') targetIds.add(ttItem.id);
        }
      }
    }
  }
  const hasTargetFocus = targetIds.size > 0;
  const targetSingleBlocks = hasTargetFocus ? new Set() : null;
  const targetPocketIndices = hasTargetFocus ? new Set() : null;
  const targetJunctionIds = hasTargetFocus ? new Set() : null;
  const targetSidingKeys = hasTargetFocus ? new Set() : null;
  const targetQuadCoIds = hasTargetFocus ? new Set() : null;

  for (const t of game.trains) {
    if (t.finished) continue;
    const isTargetTrain = hasTargetFocus && targetIds.has(t.id);
    for (let bi = 0; bi < singleBlocks.length; bi++) {
      if (isTrainInsideSingleBlock(t, singleBlocks[bi])) {
        activeBlockFlags[bi] = true;
        if (isTargetTrain && targetSingleBlocks) targetSingleBlocks.add(bi);
      }
    }
    if (t.state === 'pocket' && t.pocketPhase === 'waiting' && depotWaitCounts[t.pocketStId] !== undefined) {
      depotWaitCounts[t.pocketStId]++;
    }
    if ((t.state === 'pocket' || t.state === 'toDepot') && t.pocketPts && t.pocketPts.length > 1) {
      const tb = BOARD_GEOM.turnbacks[t.pocketStId];
      const pIdx = activePockets.length;
      if (t.state === 'pocket' && t.pocketPhase === 'waiting' && tb && tb.idlePts) {
        activePockets.push(tb.idlePts);
      } else {
        activePockets.push(t.pocketPts);
      }
      if (isTargetTrain && targetPocketIndices) targetPocketIndices.add(pIdx);
    } else {
      const leg = getCurrentLeg(t);
      if (leg && leg.isJunction) {
        const jKey = `${leg.junctionId}:${leg.dir}`;
        if (!litJunc.has(jKey)) {
          litJunc.add(jKey);
          activeJunctions.push({ junctionId: leg.junctionId, dir: leg.dir });
        }
        if (isTargetTrain && targetJunctionIds) targetJunctionIds.add(jKey);
      }
      const targetStIds = [];
      if (isTrainAtStation(t)) targetStIds.push(t.currentStationId);
      if (leg) {
        targetStIds.push(leg.fromSt, leg.toSt);
      }
      for (const stId of targetStIds) {
        const sg = BOARD_GEOM.stations[stId];
        if (!sg || (sg.row.trackKind !== 'double' && sg.row.trackKind !== 'quad')) continue;
        if (getProximityToStation(t, stId) > 0.55) continue;
        const assigned = getStationAssignedTrack(t, stId);
        let role = null;
        if (assigned === 'freight_siding') {
          role = 'freight_siding';
        } else if (sg.row.trackKind === 'double') {
          const useSide = isDynamicTrackStation(stId, t.dir)
            ? (assigned === 'siding')
            : !!t.sidingPlan[stId];
          if (useSide) {
            role = (assigned === 'freight_siding' || (!isTrainPassengerCapable(t) && getStationSidingTrackEntry(sg, t.dir, 'freight_siding') && !getStationSidingTrackEntry(sg, t.dir, 'siding')))
              ? 'freight_siding'
              : 'siding';
          }
        }
        if (!role) continue;
        const key = `${stId}:${t.dir}:${role}`;
        if (!litSidings.has(key)) {
          litSidings.add(key);
          activeSidings.push({ stId, dir: t.dir, role });
        }
        if (isTargetTrain && targetSidingKeys) targetSidingKeys.add(key);
      }
      const isLineMatchForCo = (coObj, physObj) => {
        if (!coObj || !physObj) return false;
        const coSt = getStation(coObj.stId);
        return !!(coSt && coSt.lineId === physObj.lineId);
      };
      if (t.quadReroute && typeof getTrainPhysicalContinuum === 'function') {
        const rr = t.quadReroute;
        const phys = getPhysCached(t);
        const divCo = rr.divId && BOARD_GEOM.quadCrossovers ? BOARD_GEOM.quadCrossovers[rr.divId] : null;
        if (phys && (!divCo || isLineMatchForCo(divCo, phys))) {
          const showDiv = rr.dir === 'down' ? (phys.contMin <= rr.divEndMin) : (phys.contMin >= rr.divEndMin);
          const showMrg = rr.dir === 'down'
            ? (phys.contMin >= rr.divStartMin && phys.contMin <= rr.mrgEndMin)
            : (phys.contMin <= rr.divStartMin && phys.contMin >= rr.mrgEndMin);
          if (showDiv && rr.divId) {
            if (!litQuadCo.has(rr.divId)) {
              litQuadCo.add(rr.divId);
              activeQuadCrossovers.push(rr.divId);
            }
            if (isTargetTrain && targetQuadCoIds) targetQuadCoIds.add(rr.divId);
          }
          if (showMrg && rr.mrgId) {
            if (!litQuadCo.has(rr.mrgId)) {
              litQuadCo.add(rr.mrgId);
              activeQuadCrossovers.push(rr.mrgId);
            }
            if (isTargetTrain && targetQuadCoIds) targetQuadCoIds.add(rr.mrgId);
          }
        }
      }
      if (t.isThroughService && t.dir === 'up' && typeof getTrainPhysicalContinuum === 'function') {
        const upDivCo = BOARD_GEOM.throughCrossovers && BOARD_GEOM.throughCrossovers[t.dir];
        const phys = getPhysCached(t);
        if (upDivCo && phys && isLineMatchForCo(upDivCo, phys)) {
          if (phys.contMin <= upDivCo.startMin + 0.35 && phys.contMin >= upDivCo.endMin - 0.15) {
            if (!litQuadCo.has(upDivCo.id)) {
              litQuadCo.add(upDivCo.id);
              activeQuadCrossovers.push(upDivCo.id);
            }
            if (isTargetTrain && targetQuadCoIds) targetQuadCoIds.add(upDivCo.id);
          }
        }
      }
      const approachCoId = typeof getTurnbackApproachCrossoverId === 'function'
        ? getTurnbackApproachCrossoverId(t, t.end)
        : null;
      if (approachCoId && typeof getTrainPhysicalContinuum === 'function') {
        const approachCo = BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[approachCoId];
        const phys = getPhysCached(t);
        if (approachCo && phys && isLineMatchForCo(approachCo, phys)) {
          if (phys.contMin >= approachCo.startMin - 0.35 && phys.contMin <= approachCo.endMin + 0.15) {
            if (!litQuadCo.has(approachCoId)) {
              litQuadCo.add(approachCoId);
              activeQuadCrossovers.push(approachCoId);
            }
            if (isTargetTrain && targetQuadCoIds) targetQuadCoIds.add(approachCoId);
          }
        }
      }
      const exitCoId = typeof getTurnbackExitCrossoverId === 'function'
        ? getTurnbackExitCrossoverId(t, t.start)
        : null;
      if (exitCoId && typeof getTrainPhysicalContinuum === 'function') {
        const exitTt = getTrainType(getActiveTypeId(t, leg));
        const upMrgCo = BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[exitCoId];
        const phys = getPhysCached(t);
        if (exitTt && exitTt.trackGroup !== 'local' && upMrgCo && phys && isLineMatchForCo(upMrgCo, phys)) {
          if (phys.contMin <= upMrgCo.startMin + 0.35 && phys.contMin >= upMrgCo.endMin - 0.15) {
            if (!litQuadCo.has(exitCoId)) {
              litQuadCo.add(exitCoId);
              activeQuadCrossovers.push(exitCoId);
            }
            if (isTargetTrain && targetQuadCoIds) targetQuadCoIds.add(exitCoId);
          }
        }
      }
    }

    const posInfo = getTrainCoords(t);
    if (posInfo.hidden) continue;
    const leg = getCurrentLeg(t);
    const activeTypeId = getActiveTypeId(t, leg);
    const tt = getTrainType(activeTypeId);
    const isDecisionTarget = hasTargetFocus && targetIds.has(t.id);
    const isDecisionDimmed = hasTargetFocus && !isDecisionTarget;
    const bubble = t.bubble
      ? { text: t.bubble.text, color: t.bubble.color, compact: !!t.bubble.compact, blink: !!t.bubble.blink }
      : (t.isLastTrain ? { text: '終電', color: '#7c3aed', compact: true, blink: false } : null);
    trains.push({
      id: t.id,
      x: Math.round(posInfo.x * 10) / 10,
      y: Math.round(posInfo.y * 10) / 10,
      forceRight: posInfo.forceRight,
      isRight: posInfo.forceRight != null ? posInfo.forceRight : (t.dir === 'down'),
      isJunctionWarp: !!posInfo.isJunctionWarp,
      isPocket: !!posInfo.isPocket,
      shortName: tt.shortName,
      badgeFill: activeTypeId === 'deadhead' ? tt.color : (t.colorOverride || (t.isBranchService ? ((LINES && Object.values(LINES).find(l => l.isBranchLine && l.trainColor)?.trainColor) || '#059669') : tt.color)),
      dest: getDestName(t),
      isSpecial: t.state === 'incident',
      isExtra: !!(tt.canExtraStop && t.extraStop),
      isDecisionTarget,
      isDecisionDimmed,
      delay: Math.round(t.delay),
      bubble,
    });
  }

  const disruptions = game.disruptions.map(d => ({
    status: d.status,
    label: d.label,
    warningLabel: d.warningLabel,
    timeMult: d.timeMult,
    effectMode: (d.effect && d.effect.mode) || 'halt',
    stationIds: Array.isArray(d.stationIds) ? [...d.stationIds] : null,
    fromSt: d.fromSt,
    toSt: d.toSt,
  }));

  const activeSingleBlocks = [];
  for (let bi = 0; bi < activeBlockFlags.length; bi++) {
    if (activeBlockFlags[bi]) activeSingleBlocks.push(bi);
  }

  const focusSt = focusOverride !== null
    ? focusOverride
    : (pendingDecision && pendingDecision.focusSt ? pendingDecision.focusSt : null);

  const viewObj = {
    activeSingleBlocks,
    activePockets,
    activeJunctions,
    activeSidings,
    activeQuadCrossovers,
    disruptions,
    crowds: { ...game.crowds },
    depotWaitCounts,
    trains,
    focusSt,
  };
  if (hasTargetFocus) {
    viewObj.decisionTargetRoutes = {
      singleBlocks: targetSingleBlocks,
      pockets: targetPocketIndices,
      junctions: targetJunctionIds,
      sidings: targetSidingKeys,
      quadCrossovers: targetQuadCoIds,
    };
  }
  return viewObj;
}

// ---------------------------------------------------------------------------
// ACTIVE TRACK CIRCUITS (在線赤点灯 / 進路開通黄・青点灯 / 単線閉塞点灯)
// ---------------------------------------------------------------------------
function renderActiveTracksFromView(view, th = getBoardTheme(), dimDelay = false, isOverview = false) {
  const gA = boardDomCache.gA || (boardDomCache.gA = document.getElementById('layer-active-tracks'));
  if (!gA) return;
  ensureActiveTrackSubgroups(gA);
  const gRoutes = boardDomCache.gARoutes;
  const gOcc = boardDomCache.gAOcc;
  const routeParts = [];
  const tRoutes = (isOverview && view.decisionTargetRoutes) ? view.decisionTargetRoutes : null;
  const pushRoute = (markup, isTarget) => {
    if (tRoutes && !isTarget) {
      routeParts.push(`<g opacity="0.24">${markup}</g>`);
    } else {
      routeParts.push(markup);
    }
  };

  for (const blkIdx of (view.activeSingleBlocks || [])) {
    const blk = NETWORK.singleBlocks[blkIdx];
    if (!blk) continue;
    const sgL = BOARD_GEOM.stations[blk.leftSt];
    const sgR = BOARD_GEOM.stations[blk.rightSt];
    if (sgL && sgR && sgL.row.id === sgR.row.id) {
      const lx = Math.min(sgL.x, sgR.x) + 23;
      const rx = Math.max(sgL.x, sgR.x) - 23;
      if (rx > lx) {
        const isTarget = !!(tRoutes && tRoutes.singleBlocks && tRoutes.singleBlocks.has(blkIdx));
        pushRoute(`<line x1="${lx}" y1="${sgL.row.tracksY.mid}" x2="${rx}" y2="${sgL.row.tracksY.mid}" stroke="${th.trackSingleLock}" stroke-width="3.8" stroke-linecap="round" opacity="0.88" />`, isTarget);
      }
    }
  }

  (view.activePockets || []).forEach((pts, pIdx) => {
    if (Array.isArray(pts) && pts.length > 1) {
      const validPts = pts
        .filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
        .map(p => [Number(p[0]), Number(p[1])]);
      if (validPts.length > 1) {
        const d = validPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
        const isTarget = !!(tRoutes && tRoutes.pockets && tRoutes.pockets.has(pIdx));
        pushRoute(`<path d="${d}" fill="none" stroke="${th.trackRoute}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" />`, isTarget);
      }
    }
  });

  for (const jn of (view.activeJunctions || [])) {
    if (!jn || typeof jn.junctionId !== 'string') continue;
    const jg = BOARD_GEOM.junctions[jn.junctionId];
    if (!jg || !jg.fromLead) continue;
    const lead = jg.fromLead[jn.dir];
    const wp = jg.warpPts;
    if (!Array.isArray(lead) || lead.length < 3 || !Array.isArray(wp) || wp.length < 2) continue;
    const allFinite = lead.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) &&
      wp.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!allFinite) continue;
    const jKey = `${jn.junctionId}:${jn.dir}`;
    const isTarget = !!(tRoutes && tRoutes.junctions && tRoutes.junctions.has(jKey));
    const wpPathD = wp.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
    pushRoute(
      `<line x1="${lead[0][0]}" y1="${lead[0][1]}" x2="${lead[1][0]}" y2="${lead[1][1]}" stroke="${th.trackRoute}" stroke-width="3.6" stroke-linecap="round" />`
      + `<line x1="${lead[1][0]}" y1="${lead[1][1]}" x2="${lead[2][0]}" y2="${lead[2][1]}" stroke="${th.trackRoute}" stroke-width="2.6" stroke-dasharray="6 4" stroke-linecap="round" />`
      + `<path d="${wpPathD}" fill="none" stroke="${th.trackRoute}" stroke-width="2.6" stroke-dasharray="6 4" />`,
      isTarget
    );
  }

  for (const sid of (view.activeSidings || [])) {
    const sg = BOARD_GEOM.stations[sid.stId];
    if (!sg || (sg.row.trackKind !== 'double' && sg.row.trackKind !== 'quad')) continue;
    const role = sid.role || 'siding';
    const g = getStationSidingGeometry(sg, sid.dir, role);
    if (!g) continue;
    const key = `${sid.stId}:${sid.dir}:${role}`;
    const isTarget = !!(tRoutes && tRoutes.sidings && tRoutes.sidings.has(key));
    pushRoute(`<path d="M ${g.x1} ${g.mainY} L ${g.x2} ${g.sidingY} L ${g.x3} ${g.sidingY} L ${g.x4} ${g.mainY}" fill="none" stroke="${th.trackRoute}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />`, isTarget);
  }

  for (const coId of (view.activeQuadCrossovers || [])) {
    const co = BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[coId];
    if (!co) continue;
    const isTarget = !!(tRoutes && tRoutes.quadCrossovers && tRoutes.quadCrossovers.has(coId));
    pushRoute(`<line x1="${co.x1}" y1="${co.y1}" x2="${co.x2}" y2="${co.y2}" stroke="${th.trackRoute}" stroke-width="3.8" stroke-linecap="round" opacity="0.92" />`, isTarget);
  }

  if (view.focusSt && BOARD_GEOM.stations[view.focusSt]) {
    const sg = BOARD_GEOM.stations[view.focusSt];
    const h = sg.row.hazardH || 116;
    routeParts.push(`<rect x="${sg.x - 46}" y="${sg.row.hazardY}" width="92" height="${h}" rx="10" fill="none" stroke="${th.decisionRing}" stroke-width="2.4" stroke-dasharray="6 4" class="hazard-blink" />`);
  }

  const rHtml = routeParts.join('');
  if (gRoutes && rHtml !== boardRenderState.activeRoutesHtml) {
    boardRenderState.activeRoutesHtml = rHtml;
    gRoutes.innerHTML = rHtml;
  }

  const occPool = boardRenderState.occLinePool;
  const seenOcc = new Set();
  for (const tr of (view.trains || [])) {
    if (tr.isJunctionWarp || tr.isPocket) continue;
    const id = tr.id;
    seenOcc.add(id);
    const x1 = Math.max(BOARD_CONFIG.leftMarginX, tr.x - 24).toFixed(1);
    const x2 = Math.min(BOARD_CONFIG.rightX, tr.x + 24).toFixed(1);
    const ty = tr.y.toFixed(1);
    const occOpacity = tr.isDecisionDimmed ? '0.22' : '0.92';
    let entry = occPool.get(id);
    if (!entry) {
      const el = document.createElementNS(SVG_NS, 'line');
      el.setAttribute('stroke-width', '4.4');
      el.setAttribute('stroke-linecap', 'round');
      el.setAttribute('x1', x1);
      el.setAttribute('x2', x2);
      el.setAttribute('y1', ty);
      el.setAttribute('y2', ty);
      el.setAttribute('stroke', th.trackOcc);
      el.setAttribute('opacity', occOpacity);
      if (gOcc) gOcc.appendChild(el);
      entry = { el, x1, x2, ty, stroke: th.trackOcc, opacity: occOpacity };
      occPool.set(id, entry);
    } else {
      if (entry.x1 !== x1) { entry.el.setAttribute('x1', x1); entry.x1 = x1; }
      if (entry.x2 !== x2) { entry.el.setAttribute('x2', x2); entry.x2 = x2; }
      if (entry.ty !== ty) {
        entry.el.setAttribute('y1', ty);
        entry.el.setAttribute('y2', ty);
        entry.ty = ty;
      }
      if (entry.stroke !== th.trackOcc) { entry.el.setAttribute('stroke', th.trackOcc); entry.stroke = th.trackOcc; }
      if (entry.opacity !== occOpacity) { entry.el.setAttribute('opacity', occOpacity); entry.opacity = occOpacity; }
    }
  }
  for (const [id, entry] of occPool.entries()) {
    if (!seenOcc.has(id)) {
      entry.el.remove();
      occPool.delete(id);
    }
  }
}

// ---------------------------------------------------------------------------
// TRAIN COORDINATE CALCULATION (USES THE EXACT SAME BOARD_GEOM)
// ---------------------------------------------------------------------------
function computeTrackYOnRow(row, x, t, activeTypeId) {
  const ty = row.tracksY;
  const tt = getTrainType(activeTypeId);

  if (row.trackKind === 'single') {
    const sideY = t.dir === 'up' ? ty.top : ty.bot;
    for (const stId of row.stations) {
      const sg = BOARD_GEOM.stations[stId];
      const lay = sg.st.layout || {};
      if (!lay.canPass) continue;
      if (lay.isTerminalBay === 'east' && x >= sg.x - 23) {
        return x >= sg.x - 14 ? sideY : lerp(ty.mid, sideY, (x - (sg.x - 23)) / 9);
      }
      if (lay.isTerminalBay === 'west' && x <= sg.x + 23) {
        return x <= sg.x + 14 ? sideY : lerp(sideY, ty.mid, (x - (sg.x + 14)) / 9);
      }
      const dx = Math.abs(x - sg.x);
      if (dx <= 23) {
        return dx <= 13 ? sideY : lerp(sideY, ty.mid, (dx - 13) / 10);
      }
    }
    return ty.mid;
  }

  if (row.trackKind === 'quad') {
    const mainY = t.dir === 'down' ? ty.d_main : ty.u_main;
    const locY = t.dir === 'down' ? ty.d_loc : ty.u_loc;
    if (t && t.sidingPlan) {
      for (const stId of row.stations) {
        const sg = BOARD_GEOM.stations[stId];
        if (!sg) continue;
        const assigned = getStationAssignedTrack(t, stId);
        if (assigned === 'freight_siding') {
          const g = getStationSidingGeometry(sg, t.dir, 'freight_siding');
          if (g && x >= g.x1 && x <= g.x4) {
            if (x < g.x2) return lerp(g.mainY, g.sidingY, (x - g.x1) / Math.max(1, g.x2 - g.x1));
            if (x <= g.x3) return g.sidingY;
            return lerp(g.sidingY, g.mainY, (x - g.x3) / Math.max(1, g.x4 - g.x3));
          }
        }
      }
    }
    // 優先順位を sim.js の getBaseQuadTrackGroupAtCont と完全一致させる
    let baseY = null;
    if (t && t.quadTrackGroupOverride) {
      baseY = t.quadTrackGroupOverride === 'local' ? locY : mainY;
    }
    if (baseY === null) {
      const approachCoId = (t && tt.trackGroup !== 'local' && typeof getTurnbackApproachCrossoverId === 'function')
        ? getTurnbackApproachCrossoverId(t, t.end)
        : null;
      if (approachCoId) {
        const co = BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[approachCoId];
        if (co) {
          if (x <= co.x1) baseY = mainY;
          else if (x >= co.x2) baseY = locY;
          else baseY = lerp(mainY, locY, (x - co.x1) / (co.x2 - co.x1));
        }
      }
    }
    if (baseY === null) {
      const exitCoId = (t && tt.trackGroup !== 'local' && typeof getTurnbackExitCrossoverId === 'function')
        ? getTurnbackExitCrossoverId(t, t.start)
        : null;
      if (exitCoId) {
        const co = BOARD_GEOM.quadCrossovers && BOARD_GEOM.quadCrossovers[exitCoId];
        if (co) {
          if (x >= co.x2) baseY = locY;
          else if (x <= co.x1) baseY = mainY;
          else baseY = lerp(mainY, locY, (x - co.x1) / (co.x2 - co.x1));
        } else {
          baseY = locY;
        }
      }
    }
    if (baseY === null && t && t.isThroughService) {
      if (t.dir === 'down') {
        baseY = mainY;
      } else {
        const co = BOARD_GEOM.throughCrossovers && BOARD_GEOM.throughCrossovers[t.dir];
        if (co) {
          if (x <= co.x1) baseY = locY;
          else if (x >= co.x2) baseY = mainY;
          else baseY = lerp(locY, mainY, (x - co.x1) / (co.x2 - co.x1));
        } else {
          baseY = locY;
        }
      }
    }
    const rr = t.quadReroute;
    if (rr && rr.dir === t.dir && (baseY === mainY || (baseY === null && tt.trackGroup !== 'local'))) {
      if (t.dir === 'down') {
        if (x > rr.divXMain && x < rr.mrgXMain) {
          if (x < rr.divXLoc) return lerp(mainY, locY, (x - rr.divXMain) / (rr.divXLoc - rr.divXMain));
          if (x <= rr.mrgXLoc) return locY;
          return lerp(locY, mainY, (x - rr.mrgXLoc) / (rr.mrgXMain - rr.mrgXLoc));
        }
      } else {
        if (x < rr.divXMain && x > rr.mrgXMain) {
          if (x > rr.divXLoc) return lerp(mainY, locY, (rr.divXMain - x) / (rr.divXMain - rr.divXLoc));
          if (x >= rr.mrgXLoc) return locY;
          return lerp(locY, mainY, (rr.mrgXLoc - x) / (rr.mrgXLoc - rr.mrgXMain));
        }
      }
    }
    if (baseY !== null) return baseY;
    if (tt.trackGroup !== 'local') return mainY;
    const lastSg = BOARD_GEOM.stations[row.stations[row.stations.length - 1]];
    if (x <= lastSg.x + 12) return locY;
    if (x < lastSg.x + 24) return lerp(locY, mainY, (x - (lastSg.x + 12)) / 12);
    return mainY;
  }

  const mainY = t.dir === 'down' ? ty.d_main : ty.u_main;

  for (const stId of row.stations) {
    const sg = BOARD_GEOM.stations[stId];
    const lay = sg.st.layout || {};
    const tHalf = sg.turnoutHalf;
    if (Math.abs(x - sg.x) > tHalf + 20 && !lay.isTerminus4Track) continue;
    const sFlat = sg.sidingFlat;
    const dirTracks = lay.tracks && lay.tracks[t.dir];
    const hasCenterTrack = !!(lay.centerSiding && t.sidingPlan && t.sidingPlan[stId]);
    if ((!dirTracks || dirTracks.length < 2) && !hasCenterTrack) continue;

    if (lay.isTerminus4Track && x >= sg.x - tHalf) {
      const sideY = getDoubleSidingY(sg, t.dir);
      if (tt.trackGroup === 'local') {
        return x < sg.x - sFlat ? lerp(mainY, sideY, (x - (sg.x - tHalf)) / (tHalf - sFlat)) : sideY;
      }
      return mainY;
    }

    const assigned = getStationAssignedTrack(t, stId);
    const useSide = isDynamicTrackStation(stId, t.dir)
      ? (assigned === 'siding' || assigned === 'freight_siding')
      : !!(t.sidingPlan && t.sidingPlan[stId]);
    if (useSide) {
      const role = assigned === 'freight_siding'
        ? 'freight_siding'
        : ((!isTrainPassengerCapable(t) && getStationSidingTrackEntry(sg, t.dir, 'freight_siding') && !getStationSidingTrackEntry(sg, t.dir, 'siding')) ? 'freight_siding' : 'siding');
      const g = getStationSidingGeometry(sg, t.dir, role);
      if (g && x >= g.x1 && x <= g.x4) {
        if (x < g.x2) return lerp(g.mainY, g.sidingY, (x - g.x1) / Math.max(1, g.x2 - g.x1));
        if (x <= g.x3) return g.sidingY;
        return lerp(g.sidingY, g.mainY, (x - g.x3) / Math.max(1, g.x4 - g.x3));
      }
    }
  }
  return mainY;
}

function getTrainCoords(t) {
  if (t.state === 'pocket' || t.state === 'toDepot') {
    const tb = BOARD_GEOM.turnbacks[t.pocketStId];
    if (tb && tb.type === 'depot' && t.pocketPhase === 'waiting') {
      return { x: 0, y: 0, hidden: true, isPocket: true, forceRight: null };
    }
    const pt = samplePolylineWithDir(t.pocketPts, t.pocketProg);
    const forceRight = Math.abs(pt.dx) > 0.2 ? (pt.dx >= 0) : (t.pocketPhase === 'entering');
    return { x: pt.x, y: pt.y, hidden: false, isPocket: true, forceRight };
  }

  const leg = getCurrentLeg(t);
  const activeTypeId = getActiveTypeId(t, leg);

  if (isTrainAtStation(t) || !leg) {
    const sg = BOARD_GEOM.stations[t.currentStationId];
    if (!sg) return { x: 0, y: 0, hidden: true };
    const y = computeTrackYOnRow(sg.row, sg.x, t, activeTypeId);
    const forceRight = sg.row.reversed ? (t.dir === 'up') : (t.dir === 'down');
    return { x: sg.x, y, hidden: false, forceRight };
  }

  if (leg.isJunction && BOARD_GEOM.junctions[leg.junctionId]) {
    const jg = BOARD_GEOM.junctions[leg.junctionId];
    const u = leg.dir === 'down' ? t.legProg : (1 - t.legProg);
    if (u <= jg.uWarp) {
      const s = Math.max(0, Math.min(1, u / jg.uWarp));
      if (s < 0.35) {
        const pt = samplePolyline(jg.fromLead[leg.dir], s / 0.35);
        return { x: pt.x, y: pt.y, hidden: false, forceRight: leg.dir === 'down', isJunctionWarp: true };
      }
      const pt = samplePolyline(jg.warpPts, (s - 0.35) / 0.65);
      return { x: pt.x, y: pt.y, hidden: false, forceRight: leg.dir === 'up', isJunctionWarp: true };
    }
    const xStart = jg.bypassSg ? jg.bypassSg.x : jg.toSg.x;
    const x = lerp(xStart, jg.toSg.x, u);
    const y = computeTrackYOnRow(jg.toSg.row, x, t, activeTypeId);
    const forceRight = jg.toSg.row.reversed ? (leg.dir === 'up') : (leg.dir === 'down');
    return { x, y, hidden: false, forceRight };
  }

  const fromSg = BOARD_GEOM.stations[leg.fromSt];
  const toSg = BOARD_GEOM.stations[leg.toSt];
  if (!fromSg || !toSg) return { x: 0, y: 0, hidden: true };

  if (fromSg.row.id === toSg.row.id) {
    const x = lerp(fromSg.x, toSg.x, t.legProg);
    const y = computeTrackYOnRow(fromSg.row, x, t, activeTypeId);
    const forceRight = fromSg.row.reversed ? (leg.dir === 'up') : (leg.dir === 'down');
    return { x, y, hidden: false, forceRight };
  }

  const goingEast = !fromSg.row.reversed ? (leg.dir === 'down') : (leg.dir === 'up');
  if (t.legProg <= 0.5) {
    const f = t.legProg / 0.5;
    const edgeX = goingEast ? BOARD_CONFIG.rightX : BOARD_CONFIG.leftMarginX;
    const x = lerp(fromSg.x, edgeX, f);
    const y = computeTrackYOnRow(fromSg.row, x, t, activeTypeId);
    return { x, y, hidden: false, forceRight: goingEast };
  } else {
    const f = (t.legProg - 0.5) / 0.5;
    const toGoingEast = !toSg.row.reversed ? (leg.dir === 'down') : (leg.dir === 'up');
    const edgeX = toGoingEast ? BOARD_CONFIG.leftMarginX : BOARD_CONFIG.rightX;
    const x = lerp(edgeX, toSg.x, f);
    const y = computeTrackYOnRow(toSg.row, x, t, activeTypeId);
    return { x, y, hidden: false, forceRight: toGoingEast };
  }
}

function renderTrainIconLocalMarkup(tr, th = getBoardTheme(), dimDelay = false) {
  const { isRight, shortName, dest, isSpecial, isExtra, isDecisionTarget, isDecisionDimmed, delay } = tr;
  const safeShortName = escapeSvgText(shortName);
  const safeDest = escapeSvgText(dest);
  const safeBadgeFill = sanitizeSvgColor(tr.badgeFill, '#0284c7');
  const destStr = String(dest || '');
  const destFontSize = destStr.length >= 4 ? 7.8 : (destStr.length >= 3 ? 9 : 10.5);
  const dInt = Math.round(delay || 0);
  const isExtreme = dInt >= 30;
  const dCol = isExtreme ? '#09090b' : (dInt >= 20 ? '#dc2626' : (dInt >= 10 ? '#ef4444' : (dInt >= 4 ? '#f59e0b' : '#10b981')));
  const dStroke = isExtreme ? '#ef4444' : th.boardBg;
  const dStrokeW = isExtreme ? '1.5' : '1';
  const dTextCol = isExtreme ? '#fde047' : '#fff';

  const badgeW = dInt >= 100 ? 36 : 30;
  const badgeX = isRight ? (-11 - badgeW) : 11;
  const badgeY = 7;
  const shouldDimBadge = dimDelay && !isDecisionTarget && !isDecisionDimmed;
  const delayBadge = dInt >= 1 ? `<g${shouldDimBadge ? ' opacity="0.52"' : ''}><rect x="${badgeX}" y="${badgeY}" width="${badgeW}" height="15" rx="4" fill="${dCol}" stroke="${dStroke}" stroke-width="${dStrokeW}" /><text x="${badgeX + badgeW / 2}" y="${badgeY + 11.2}" text-anchor="middle" fill="${dTextCol}" font-size="10.5" font-weight="900">+${dInt}</text></g>` : '';

  if (th.trainStyle === 'light') {
    const stroke = isSpecial ? '#d97706' : (isExtra ? '#f59e0b' : safeBadgeFill);
    const tri = isRight ? '30,0 23,-4.5 23,4.5' : '-30,0 -23,-4.5 -23,4.5';
    const capX = isRight ? -23 : 7;
    const capTextX = isRight ? -15 : 15;
    const destX = isRight ? 7.5 : -7.5;
    const targetHalo = isDecisionTarget
      ? '<rect x="-26" y="-13" width="52" height="26" rx="7" fill="none" stroke="#f59e0b" stroke-width="2.6" opacity="0.95" />'
      : '';
    return `${targetHalo}<rect x="-23" y="-10" width="46" height="20" rx="5" fill="#ffffff" stroke="${stroke}" stroke-width="2" /><rect x="${capX}" y="-10" width="16" height="20" rx="4" fill="${safeBadgeFill}" /><text x="${capTextX}" y="3.8" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="900">${safeShortName}</text><text x="${destX}" y="3.6" text-anchor="middle" fill="#18181b" font-size="${destFontSize}" font-weight="900">${safeDest}</text><polygon points="${tri}" fill="${safeBadgeFill}" />${delayBadge}`;
  }

  // Dark Mode Train Icon: Sleek directional chevron window with solid type cap
  const stroke = isSpecial ? '#fde047' : (isExtra ? '#fbbf24' : safeBadgeFill);
  const polyPts = isRight
    ? '-23,-9.5 21,-9.5 31,0 21,9.5 -23,9.5'
    : '23,-9.5 -21,-9.5 -31,0 -21,9.5 23,9.5';
  const haloPts = isRight
    ? '-25.5,-12 22,-12 34,0 22,12 -25.5,12'
    : '25.5,-12 -22,-12 -34,0 -22,12 25.5,12';
  const targetHalo = isDecisionTarget
    ? `<polygon points="${haloPts}" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linejoin="round" opacity="0.95" />`
    : '';
  const capX = isRight ? -22 : 7;
  const capTextX = isRight ? -14.5 : 14.5;
  const destX = isRight ? 6 : -6;
  return `${targetHalo}<polygon points="${polyPts}" fill="#0a1512" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" /><rect x="${capX}" y="-8.5" width="15" height="17" rx="2.5" fill="${safeBadgeFill}" /><text x="${capTextX}" y="3.8" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="900">${safeShortName}</text><text x="${destX}" y="3.4" text-anchor="middle" fill="#f0fdf4" font-size="${destFontSize}" font-weight="900">${safeDest}</text>${delayBadge}`;
}

function renderTrainIconFromView(tr, th = getBoardTheme(), dimDelay = false) {
  const local = renderTrainIconLocalMarkup(tr, th, dimDelay);
  const cls = tr.isDecisionTarget ? ' class="decision-target-train"' : '';
  return `<g${cls} transform="translate(${tr.x},${tr.y})">${local}</g>`;
}

function renderTrainIcon(x, y, t, forceRight = null) {
  const th = getBoardTheme();
  const isRight = forceRight !== null ? forceRight : (t.dir === 'down');
  const activeTypeId = getActiveTypeId(t);
  const tt = getTrainType(activeTypeId);
  return renderTrainIconFromView({
    x,
    y,
    isRight,
    shortName: tt.shortName,
    badgeFill: activeTypeId === 'deadhead' ? tt.color : (t.colorOverride || (t.isBranchService ? ((LINES && Object.values(LINES).find(l => l.isBranchLine && l.trainColor)?.trainColor) || '#059669') : tt.color)),
    dest: getDestName(t),
    isSpecial: t.state === 'incident',
    isExtra: !!(tt.canExtraStop && t.extraStop),
    delay: Math.round(t.delay),
  }, th, !!pendingDecision);
}

const HOLD_BLINK_PERIOD_SEC = 2.0; // 1x時 2.0秒周期
const HOLD_BLINK_ON_RATIO = 0.8;   // 点灯8 : 消灯2
let holdBubbleBlinkPhase = 0;      // [0, 1)

function isHoldBubbleVisible() {
  return holdBubbleBlinkPhase < HOLD_BLINK_ON_RATIO;
}

function advanceHoldBubbleBlink(rawDtSec, speedScale = 1) {
  const dt = Math.max(0, Number(rawDtSec) || 0);
  const spd = Math.max(0.25, Number(speedScale) || 1);
  const prevVisible = isHoldBubbleVisible();
  holdBubbleBlinkPhase = (holdBubbleBlinkPhase + (dt * spd) / HOLD_BLINK_PERIOD_SEC) % 1;
  return isHoldBubbleVisible() !== prevVisible;
}

function resetHoldBubbleBlink() {
  holdBubbleBlinkPhase = 0;
}

function renderBoardView(view, th = getBoardTheme(), dimDelay = false, isOverview = false) {
  if (!view) return;
  const svgEl = boardDomCache.svg || (boardDomCache.svg = document.getElementById('track-svg'));
  if (svgEl) {
    svgEl.classList.toggle('is-decision-overview', !!isOverview);
    const focusStId = isOverview && view.focusSt ? String(view.focusSt) : null;
    const prevFocus = svgEl.querySelectorAll('#layer-stations text.is-decision-focus-st');
    prevFocus.forEach(el => {
      if (el.getAttribute('data-st-id') !== focusStId) el.classList.remove('is-decision-focus-st');
    });
    if (focusStId) {
      const targetLbl = svgEl.querySelector(`#layer-stations text[data-st-id="${focusStId}"]`);
      if (targetLbl) targetLbl.classList.add('is-decision-focus-st');
    }
  }

  // 1. Hazards（単駅・単区間・複数連続区間・段またぎ・予告フェーズ対応・差分更新で点滅リセット抑止）
  const gH = boardDomCache.gH || (boardDomCache.gH = document.getElementById('layer-hazards'));
  const hParts = [];
  for (const d of (view.disruptions || [])) {
    const isWarn = d.status === 'warning';
    const isSlow = !isWarn && d.effectMode === 'slow';
    const hazFill = isWarn ? '#38bdf8' : (isSlow ? '#f59e0b' : '#ef4444');
    const hazBadge = isWarn ? '#0369a1' : (isSlow ? '#b45309' : '#991b1b');
    const badgeText = isWarn
      ? (d.warningLabel || '規制の可能性')
      : (isSlow ? `${d.label}` : `${d.label}中`);
    const badgeW = Math.max(120, badgeText.length * 11 + 20);

    const stIds = (Array.isArray(d.stationIds) && d.stationIds.length > 0)
      ? d.stationIds
      : (d.fromSt === d.toSt ? [d.fromSt] : [d.fromSt, d.toSt]);

    const rowGroups = [];
    for (const stId of stIds) {
      const sg = BOARD_GEOM.stations[stId];
      if (!sg) continue;
      const last = rowGroups[rowGroups.length - 1];
      if (last && last.row.id === sg.row.id) {
        last.sgs.push(sg);
      } else {
        rowGroups.push({ row: sg.row, sgs: [sg] });
      }
    }
    if (rowGroups.length === 0) continue;

    rowGroups.forEach((grp, idx) => {
      let minX = Infinity;
      let maxX = -Infinity;
      for (const s of grp.sgs) {
        if (s.x < minX) minX = s.x;
        if (s.x > maxX) maxX = s.x;
      }
      const isSingleSt = rowGroups.length === 1 && grp.sgs.length === 1;
      const x1 = idx > 0 ? (BOARD_CONFIG.leftMarginX - 4) : (minX - (isSingleSt ? 24 : 8));
      const x2 = idx < rowGroups.length - 1 ? (BOARD_CONFIG.rightX + 4) : (maxX + (isSingleSt ? 24 : 8));
      const w = Math.max(48, x2 - x1);
      const y = grp.row.hazardY;
      const h = grp.row.hazardH;
      hParts.push(`<rect x="${x1}" y="${y}" width="${w}" height="${h}" rx="8" fill="${hazFill}" class="hazard-blink" />`);
      if (idx === 0) {
        const cx = Math.max(badgeW / 2 + 8, Math.min(BOARD_CONFIG.width - badgeW / 2 - 8, x1 + w / 2));
        hParts.push(`<rect x="${cx - badgeW / 2}" y="${y - 20}" width="${badgeW}" height="19" rx="5" fill="${hazBadge}" /><text x="${cx}" y="${y - 6.5}" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="900">${escapeSvgText(badgeText)}</text>`);
      }
    });
  }
  const hHtml = hParts.join('');
  if (gH && hHtml !== boardRenderState.hazardsHtml) {
    boardRenderState.hazardsHtml = hHtml;
    gH.innerHTML = hHtml;
  }

  // 2. 不満度ゲージ (全駅対象：要素キャッシュ＆差分時のみ属性更新)
  const crowds = view.crowds || {};
  for (const stId of getCrowdStationIds()) {
    const c = Math.max(0, Math.min(100, crowds[stId] || 0));
    const wNum = c <= 0.1 ? 0 : Math.max(2, (c / 100) * 28);
    const wStr = wNum === 0 ? '0' : wNum.toFixed(1);
    const col = c > 70 ? th.crowdHigh : (c > 45 ? th.crowdMid : th.crowdLow);
    let el = boardDomCache.crowdEls[stId];
    if (!el) {
      el = document.getElementById(`crowd-${stId}`);
      boardDomCache.crowdEls[stId] = el;
    }
    if (el) {
      if (boardRenderState.crowdPrevW[stId] !== wStr) {
        boardRenderState.crowdPrevW[stId] = wStr;
        el.setAttribute('width', wStr);
      }
      if (boardRenderState.crowdPrevCol[stId] !== col) {
        boardRenderState.crowdPrevCol[stId] = col;
        el.setAttribute('fill', col);
      }
    }
  }

  // 2.5. Depot waiting count indicators
  const depotCounts = view.depotWaitCounts || {};
  for (const [stId, tb] of Object.entries(BOARD_GEOM.turnbacks)) {
    if (tb.type !== 'depot') continue;
    const cnt = depotCounts[stId] || 0;
    const txt = cnt > 0 ? `待機 ${cnt}本` : '';
    if (boardRenderState.depotPrevText[stId] !== txt) {
      boardRenderState.depotPrevText[stId] = txt;
      let lbl = boardDomCache.depotLblEls[stId];
      if (!lbl) {
        lbl = document.getElementById(`depot-wait-label-${stId}`);
        boardDomCache.depotLblEls[stId] = lbl;
      }
      if (lbl) lbl.textContent = txt;
    }
  }

  // 3. Trains & Live Active Track Circuits & Bubbles（要素プールで毎フレームinnerHTML再構築を回避）
  const gT = boardDomCache.gT || (boardDomCache.gT = document.getElementById('layer-trains'));
  const gB = boardDomCache.gB || (boardDomCache.gB = document.getElementById('layer-bubbles'));
  ensureTrainAndBubbleSubgroups(gT, gB);
  renderActiveTracksFromView(view, th, dimDelay, isOverview);

  const gTDim = boardDomCache.gTDim;
  const gTFront = boardDomCache.gTFront;
  const gBDim = boardDomCache.gBDim;
  const gBFront = boardDomCache.gBFront;
  const trainPool = boardRenderState.trainNodePool;
  const bubblePool = boardRenderState.bubbleNodePool;
  const seenTrains = new Set();
  const seenBubbles = new Set();

  const showHoldBubble = isHoldBubbleVisible();
  let hasHold = false;
  for (const tr of (view.trains || [])) {
    const id = tr.id;
    seenTrains.add(id);
    const dimmed = !!tr.isDecisionDimmed;
    const dInt = Math.round(tr.delay || 0);
    const tSig = `${th.id}|${tr.isRight ? 1 : 0}|${tr.shortName}|${tr.badgeFill}|${tr.dest}|${tr.isSpecial ? 1 : 0}|${tr.isExtra ? 1 : 0}|${tr.isDecisionTarget ? 1 : 0}|${dimmed ? 1 : 0}|${dimDelay ? 1 : 0}|${dInt}`;
    const tTx = `translate(${tr.x.toFixed(1)},${tr.y.toFixed(1)})`;

    let tEntry = trainPool.get(id);
    if (!tEntry) {
      const el = document.createElementNS(SVG_NS, 'g');
      if (tr.isDecisionTarget) el.setAttribute('class', 'decision-target-train');
      el.setAttribute('transform', tTx);
      el.innerHTML = renderTrainIconLocalMarkup(tr, th, dimDelay);
      const parent = dimmed ? gTDim : gTFront;
      if (parent) parent.appendChild(el);
      tEntry = { el, sig: tSig, dimmed, tx: tTx, target: !!tr.isDecisionTarget };
      trainPool.set(id, tEntry);
    } else {
      if (tEntry.sig !== tSig) {
        tEntry.el.innerHTML = renderTrainIconLocalMarkup(tr, th, dimDelay);
        tEntry.sig = tSig;
        const isTarget = !!tr.isDecisionTarget;
        if (tEntry.target !== isTarget) {
          if (isTarget) tEntry.el.setAttribute('class', 'decision-target-train');
          else tEntry.el.removeAttribute('class');
          tEntry.target = isTarget;
        }
      }
      if (tEntry.tx !== tTx) {
        tEntry.el.setAttribute('transform', tTx);
        tEntry.tx = tTx;
      }
      if (tEntry.dimmed !== dimmed) {
        const parent = dimmed ? gTDim : gTFront;
        if (parent) parent.appendChild(tEntry.el);
        tEntry.dimmed = dimmed;
      }
    }

    const isHoldText = !!(tr.bubble && (tr.bubble.blink || tr.bubble.text === '抑止！'));
    if (isHoldText) hasHold = true;
    if (tr.bubble && (!isHoldText || showHoldBubble)) {
      seenBubbles.add(id);
      const bText = String(tr.bubble.text || '');
      const bColor = sanitizeSvgColor(tr.bubble.color, '#475569');
      const len = bText.length;
      const isCondensed = !tr.bubble.compact && len >= 7;
      const bw = tr.bubble.compact
        ? Math.max(46, len * 11 + 16)
        : isCondensed
          ? 82
          : Math.max(82, len * 10.5 + 16);
      const bx = Math.max(bw / 2 + 6, Math.min(BOARD_CONFIG.width - 6 - bw / 2, tr.x));
      const by = tr.y - 34;
      const tipX = Math.max(bx - bw / 2 + 10, Math.min(bx + bw / 2 - 10, tr.x));
      const tipDx = Math.round(tipX - bx);
      const bSig = `${bText}|${bColor}|${tr.bubble.compact ? 1 : 0}|${tipDx}`;
      const bTx = `translate(${bx.toFixed(1)},${by.toFixed(1)})`;

      let bEntry = bubblePool.get(id);
      if (!bEntry || bEntry.sig !== bSig) {
        const textLenAttr = isCondensed ? ` textLength="${bw - 16}" lengthAdjust="spacingAndGlyphs"` : '';
        const localHtml = `<rect x="${(-bw / 2).toFixed(1)}" y="0" width="${bw}" height="20" rx="2.5" fill="${bColor}" stroke="#ffffff" stroke-width="1.1" /><polygon points="${(tipDx - 5)},19.5 ${(tipDx + 5)},19.5 ${tipDx},25.5" fill="${bColor}" /><text x="0" y="14" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="900"${textLenAttr}>${escapeSvgText(bText)}</text>`;
        if (!bEntry) {
          const el = document.createElementNS(SVG_NS, 'g');
          el.setAttribute('transform', bTx);
          el.innerHTML = localHtml;
          const parent = dimmed ? gBDim : gBFront;
          if (parent) parent.appendChild(el);
          bEntry = { el, sig: bSig, dimmed, tx: bTx };
          bubblePool.set(id, bEntry);
        } else {
          bEntry.el.innerHTML = localHtml;
          bEntry.sig = bSig;
          if (bEntry.tx !== bTx) { bEntry.el.setAttribute('transform', bTx); bEntry.tx = bTx; }
          if (bEntry.dimmed !== dimmed) {
            const parent = dimmed ? gBDim : gBFront;
            if (parent) parent.appendChild(bEntry.el);
            bEntry.dimmed = dimmed;
          }
        }
      } else {
        if (bEntry.tx !== bTx) { bEntry.el.setAttribute('transform', bTx); bEntry.tx = bTx; }
        if (bEntry.dimmed !== dimmed) {
          const parent = dimmed ? gBDim : gBFront;
          if (parent) parent.appendChild(bEntry.el);
          bEntry.dimmed = dimmed;
        }
      }
    }
  }
  boardRenderState.hasHoldBubble = hasHold;

  for (const [id, entry] of trainPool.entries()) {
    if (!seenTrains.has(id)) {
      entry.el.remove();
      trainPool.delete(id);
    }
  }
  for (const [id, entry] of bubblePool.entries()) {
    if (!seenBubbles.has(id)) {
      entry.el.remove();
      bubblePool.delete(id);
    }
  }
}

function renderBoard() {
  if (!game) return;
  const view = (!pendingDecision && game._lastStepView &&
    game._lastStepViewSimMin === game.simMin &&
    game._lastStepView.phaseIdx === game.phaseIdx)
    ? game._lastStepView
    : buildLiveBoardView();
  const isOverview = !!(pendingDecision && typeof decisionZoomOverview !== 'undefined' && decisionZoomOverview);
  renderBoardView(view, getBoardTheme(), !!pendingDecision, isOverview);
}
