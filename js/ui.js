'use strict';

// ---------------------------------------------------------------------------
// HUD, RADIO LOG, DECISION MODALS & RESULT UI
// ---------------------------------------------------------------------------
let wasPausedBeforeOverlay = false;
let wasReplayPlayingBeforeOverlay = false;
let selectedDifficulty = 'normal';
let selectedGameMode = 'split';
let decisionZoomOverview = false;
let preDecisionViewBox = null;
let decisionCameraTouched = false;
let decisionCameraRestoreTimer = null;
let selectedCameraMotion = 'normal';
let liveBoardHooksAttached = false;
let liveActivePointers = new Map();
let liveDragPan = null;
let livePinchState = null;
let suppressBoardClickUntil = 0;
const _UI_SC = (typeof getActiveScenario === 'function' ? getActiveScenario() : null) || {};
const _UI_META = _UI_SC.meta || {};
const _UI_TEXTS = _UI_SC.texts || {};
const _UI_SK = _UI_META.storageKeys || {};
let ttStationId = _UI_META.defaultPocketStationId || ((typeof POCKET_TIMETABLE_STATIONS !== 'undefined' && POCKET_TIMETABLE_STATIONS[0]) ? POCKET_TIMETABLE_STATIONS[0].id : '');
let ttDirId = 'down';
let ttIncludeExtra = false;
let ttCurrentEntries = [];
let lastCompletedReplay = null;
let replaySession = null;
let lastRenderedSkyKey = '';
let lastResultShareData = null;
let reportFilterMode = 'all';
let reportFilterDiff = 'all';
let reportFilterFreight = 'all';
let pendingReportResetTarget = null;
let copyBtnTimerId = null;

const VALID_RADIO_LEVELS = new Set(['normal', 'ok', 'warn', 'danger', 'bad']);
const ALL_OVERLAY_MODAL_IDS = [
  'modal-start',
  'modal-about',
  'modal-result',
  'modal-help',
  'modal-report',
  'modal-report-reset-confirm',
  'modal-routemap',
  'modal-timetable',
  'modal-cutin',
  'modal-start-interval',
  'modal-quit',
];
const UTILITY_MODAL_IDS = [
  'modal-help',
  'modal-report',
  'modal-report-reset-confirm',
  'modal-timetable',
  'modal-routemap',
  'modal-about',
  'modal-quit',
];

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeRadioLevel(level) {
  const lv = typeof level === 'string' ? level : 'normal';
  return VALID_RADIO_LEVELS.has(lv) ? lv : 'normal';
}

function renderRadioLineHtml(r) {
  const lv = sanitizeRadioLevel(r && r.level);
  return `<div class="radio-line ${lv}"><span class="radio-time">${escapeHtml(r && r.time)}</span><span>${escapeHtml(r && r.text)}</span></div>`;
}

function closeAllModals() {
  for (const id of ALL_OVERLAY_MODAL_IDS) {
    document.getElementById(id)?.classList.remove('show');
  }
  if (typeof closeAudioPopover === 'function') closeAudioPopover();
}

const hudDomCache = {
  time: null,
  sky: null,
  modeDiff: null,
  delay: null,
  freightWrap: null,
  freightDelay: null,
  cancelled: null,
  sys: {},
};

const hudLastRendered = {
  timeStr: null,
  modeDiffKey: null,
  delayInt: null,
  freightVisible: null,
  freightDelayInt: null,
  cancelledInt: null,
  sys: {},
};

function loadSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (e) {}
  return 'dark';
}

function setTheme(theme, persist = true) {
  const next = theme === 'light' ? 'light' : 'dark';
  currentTheme = next;
  document.documentElement.dataset.theme = next;

  document.querySelectorAll('.theme-seg-btn[data-theme-choice]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.themeChoice === next);
  });

  if (persist) {
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch (e) {}
  }
  if (typeof drawStaticBoard === 'function') {
    drawStaticBoard();
    if (replaySession && replaySession.data) {
      if (typeof renderReplayAtCursor === 'function') renderReplayAtCursor();
    } else if (typeof game !== 'undefined' && game && typeof renderBoard === 'function') {
      renderBoard();
    }
  }
}

function buildSkyWindowSvg(sceneKey) {
  const sc = SKY_WINDOW_SCENES && (SKY_WINDOW_SCENES[sceneKey] || SKY_WINDOW_SCENES.day_sunny || Object.values(SKY_WINDOW_SCENES)[0]);
  if (!sc) return '';
  const gradId = `sky-g-${sceneKey}`;
  let extras = '';

  if (sc.stars === 1) {
    extras += `
      <g fill="#fef9c3">
        <circle cx="14" cy="7" r="0.9"/><circle cx="32" cy="11" r="0.7"/><circle cx="52" cy="5.5" r="1.0"/>
        <circle cx="72" cy="12" r="0.8"/><circle cx="94" cy="6.5" r="0.75"/><circle cx="118" cy="14" r="0.7"/><circle cx="134" cy="7" r="0.85"/><circle cx="24" cy="16" r="0.6"/>
      </g>`;
  } else if (sc.stars === 2) {
    extras += `
      <g fill="#cbd5e1" opacity="0.65">
        <circle cx="18" cy="8" r="0.7"/><circle cx="46" cy="6" r="0.65"/>
        <circle cx="78" cy="13" r="0.6"/><circle cx="104" cy="8" r="0.7"/><circle cx="132" cy="9" r="0.65"/>
      </g>`;
  }

  if (sc.celestial === 'sun') {
    extras += `<circle cx="116" cy="10" r="7.5" fill="#fef08a" opacity="0.32"/><circle cx="116" cy="10" r="4.8" fill="#fde047"/>`;
  } else if (sc.celestial === 'sunset') {
    extras += `<circle cx="112" cy="21" r="9.5" fill="#fed7aa" opacity="0.32"/><circle cx="112" cy="21" r="5.5" fill="#fde047"/>`;
  } else if (sc.celestial === 'moon') {
    extras += `<circle cx="116" cy="10" r="6.8" fill="#fef08a" opacity="0.18"/><path d="M117 5.5 A4.6 4.6 0 1 0 120.5 13 A3.8 3.8 0 1 1 117 5.5 Z" fill="#fef08a"/>`;
  } else if (sc.celestial === 'dim_moon') {
    extras += `<path d="M117 6 A4.2 4.2 0 1 0 120 12.8 A3.4 3.4 0 1 1 117 6 Z" fill="#cbd5e1" opacity="0.75"/>`;
  }

  if (sc.cloudStyle === 'white') {
    extras += `
      <path d="M14 13 Q18 8 25 9.5 Q30 6.5 36 9.5 Q42 9.5 43 13 Z" fill="#ffffff" opacity="0.92"/>
      <path d="M62 9.5 Q66 6 72 7.2 Q77 5.5 82 8.2 Q86 8.5 87 10.5 L61 10.5 Z" fill="#ffffff" opacity="0.82"/>
      <path d="M126 14 Q130 10 136 11 Q140 10.5 142 14 Z" fill="#ffffff" opacity="0.68"/>`;
  } else if (sc.cloudStyle === 'sunset') {
    extras += `
      <ellipse cx="34" cy="11.5" rx="16" ry="2.6" fill="#fdba74" opacity="0.58"/>
      <ellipse cx="82" cy="8.5" rx="14" ry="2.1" fill="#fb923c" opacity="0.48"/>`;
  } else if (sc.cloudStyle === 'storm' || sc.cloudStyle === 'dark_storm') {
    const col1 = sc.cloudStyle === 'dark_storm' ? '#1e293b' : '#475569';
    const col2 = sc.cloudStyle === 'dark_storm' ? '#0f172a' : '#334155';
    extras += `
      <path d="M-2 10 Q16 3 34 6 Q54 2 74 6.5 Q94 2 114 6 Q132 3 146 8 L146 0 L-2 0 Z" fill="${col2}" opacity="0.92"/>
      <path d="M6 13 Q20 7 36 10.5 Q50 7.5 64 12 L6 13 Z" fill="${col1}" opacity="0.72"/>
      <path d="M78 12 Q94 7 110 10.5 Q126 7 138 12 Z" fill="${col1}" opacity="0.72"/>`;
  }

  // Horizon hills & urban skyline (extended cleanly to 144px wide)
  extras += `
    <path d="M0 24 Q28 18 58 22 T116 20 L144 22 L144 32 L0 32 Z" fill="${sc.hillFar}"/>
    <path d="M0 26 L10 26 L10 22 L17 22 L17 27 L25 27 L25 20 L34 20 L34 26 L48 26 Q68 23 88 26 L95 26 L95 21 L103 21 L103 25 L114 25 L114 22 L123 22 L123 26 L133 26 L133 23 L140 23 L140 27 L144 27 L144 32 L0 32 Z" fill="${sc.hillNear}"/>`;

  if (sc.cityLights === 'warm') {
    extras += `
      <g fill="#fde047">
        <rect x="11.5" y="23.5" width="1.6" height="1.5"/><rect x="14.2" y="25" width="1.6" height="1.5"/>
        <rect x="27" y="21.5" width="1.7" height="1.6"/><rect x="30" y="23.8" width="1.7" height="1.6"/><rect x="27" y="26" width="1.7" height="1.6"/>
        <rect x="97" y="22.5" width="1.6" height="1.5"/><rect x="99.8" y="24.5" width="1.6" height="1.5"/>
        <rect x="116" y="23.5" width="1.5" height="1.5"/><rect x="135" y="24.5" width="1.5" height="1.4"/>
      </g>`;
  } else if (sc.cityLights === 'blur') {
    extras += `
      <g fill="#f59e0b" opacity="0.58">
        <circle cx="13.5" cy="24.5" r="1.1"/><circle cx="29.5" cy="23" r="1.2"/><circle cx="99" cy="23.5" r="1.1"/><circle cx="118.5" cy="24.2" r="1.1"/>
      </g>`;
  } else if (sc.cityLights === 'sparse') {
    extras += `
      <g fill="#fbbf24" opacity="0.45">
        <rect x="28" y="22.5" width="1.4" height="1.3"/><circle cx="99" cy="24.2" r="0.8"/><circle cx="136" cy="24.8" r="0.8"/>
      </g>`;
  }

  if (sc.rain) {
    const rCol = (sc.rain === 'day' || sc.rain === 'evening') ? '#e2e8f0' : '#94a3b8';
    const rOp = sc.rain === 'late' ? '0.42' : '0.62';
    extras += `
      <g stroke="${rCol}" stroke-width="0.95" stroke-linecap="round" opacity="${rOp}">
        <line x1="12" y1="6" x2="8" y2="15"/><line x1="28" y1="12" x2="24" y2="21"/><line x1="44" y1="4" x2="40" y2="13"/>
        <line x1="60" y1="14" x2="56" y2="23"/><line x1="76" y1="7" x2="72" y2="16"/><line x1="92" y1="15" x2="88" y2="24"/>
        <line x1="108" y1="5" x2="104" y2="14"/><line x1="124" y1="12" x2="120" y2="21"/><line x1="138" y1="7" x2="134" y2="16"/>
        <line x1="20" y1="22" x2="16" y2="30"/><line x1="68" y1="21" x2="64" y2="29"/><line x1="114" y1="22" x2="110" y2="30"/>
      </g>`;
  }

  if (sc.thunder) {
    extras += `
      <g>
        <path d="M46 2 L39 13 L45 13 L37 25" fill="none" stroke="#fef08a" stroke-width="2.4" stroke-linejoin="round" opacity="0.32"/>
        <path d="M46 2 L39 13 L45 13 L37 25" fill="none" stroke="#fef9c3" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M108 3 L103 12 L108 12 L102 22" fill="none" stroke="#fde047" stroke-width="2.0" stroke-linejoin="round" opacity="0.28"/>
        <path d="M108 3 L103 12 L108 12 L102 22" fill="none" stroke="#fef9c3" stroke-width="1.05" stroke-linejoin="round"/>
      </g>`;
  }

  return `<svg viewBox="0 0 144 32" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${sc.skyTop}"/><stop offset="52%" stop-color="${sc.skyMid}"/><stop offset="100%" stop-color="${sc.skyBot}"/>
    </linearGradient></defs>
    <rect width="144" height="32" fill="url(#${gradId})"/>
    ${extras}
  </svg>`;
}

function renderSkyWindow(bandKey = 'day', diffId = 'normal', isThunder = false) {
  const el = hudDomCache.sky || (hudDomCache.sky = document.getElementById('hud-sky-window'));
  if (!el) return;
  const key = getSkyWindowSceneKey(bandKey, diffId, isThunder);
  if (key === lastRenderedSkyKey && el.firstChild !== null) return;
  lastRenderedSkyKey = key;
  const sc = SKY_WINDOW_SCENES && (SKY_WINDOW_SCENES[key] || SKY_WINDOW_SCENES.day_sunny || Object.values(SKY_WINDOW_SCENES)[0]);
  if (!sc) return;
  el.dataset.scene = key;
  el.title = sc.label || '';
  el.setAttribute('aria-label', sc.label || '');
  el.innerHTML = buildSkyWindowSvg(key);
}

function updateHeaderModeBadge(modeId = null, diffId = null, freightEnabled = null) {
  const el = hudDomCache.modeDiff || (hudDomCache.modeDiff = document.getElementById('hud-mode-diff'));
  if (!el) return;
  const resolvedMode = modeId || ((typeof game !== 'undefined' && game && game.mode) ? game.mode : selectedGameMode);
  const resolvedDiff = diffId || ((typeof game !== 'undefined' && game && game.difficulty) ? game.difficulty : selectedDifficulty);
  const resolvedFreight = typeof freightEnabled === 'boolean'
    ? freightEnabled
    : ((typeof game !== 'undefined' && game && typeof game.freightEnabled === 'boolean')
        ? game.freightEnabled
        : (typeof isFreightFeatureEnabled === 'function' ? isFreightFeatureEnabled() : true));
  const freightKey = resolvedFreight ? 'freight' : 'nofreight';
  const key = `${resolvedMode}:${resolvedDiff}:${freightKey}`;
  if (key === hudLastRendered.modeDiffKey) return;
  hudLastRendered.modeDiffKey = key;
  const modeCfg = getGameMode(resolvedMode);
  const diffCfg = DIFFICULTIES[resolvedDiff] || DIFFICULTIES.normal;
  const modeShortMap = { split: '手軽', continuous: 'ガッツリ' };
  const diffShortMap = { peaceful: '平和', normal: '普通', busy: '忙しい', cursed: '魔の一日' };
  const modeLabel = modeShortMap[resolvedMode] || modeCfg.label;
  const diffLabel = diffShortMap[diffCfg.id] || diffCfg.label;
  const freightLabel = resolvedFreight ? '貨物有' : '貨物無';
  el.textContent = `${modeLabel}・${diffLabel}・${freightLabel}`;
  el.dataset.diff = diffCfg.id;
}

const GAME_MODE_STORAGE_KEY = _UI_SK.mode || 'mode_v1';
const DIFFICULTY_STORAGE_KEY = _UI_SK.difficulty || 'diff_v1';
const CAMERA_MOTION_STORAGE_KEY = _UI_SK.cameraMotion || 'kosei_camera_motion_v1';

function isValidCameraMotionMode(val) {
  return val === 'normal' || val === 'reduced' || val === 'off';
}

function getCameraMotionMode() {
  return isValidCameraMotionMode(selectedCameraMotion) ? selectedCameraMotion : 'normal';
}

function loadSavedCameraMotion() {
  try {
    const saved = localStorage.getItem(CAMERA_MOTION_STORAGE_KEY);
    if (isValidCameraMotionMode(saved)) return saved;
  } catch (e) {}
  try {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'reduced';
    }
  } catch (e) {}
  return 'normal';
}

function syncCameraMotionUi() {
  const mode = getCameraMotionMode();
  document.querySelectorAll('.camera-motion-btn').forEach(btn => {
    const active = btn.dataset.cameraMotion === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function selectCameraMotion(mode, persist = true, silent = false) {
  if (!isValidCameraMotionMode(mode)) return;
  selectedCameraMotion = mode;
  if (persist) {
    try { localStorage.setItem(CAMERA_MOTION_STORAGE_KEY, mode); } catch (e) {}
  }
  syncCameraMotionUi();
  if (typeof syncDecisionCardPosition === 'function' && pendingDecision) {
    syncDecisionCardPosition(pendingDecision);
  }
  if (typeof syncOverviewFadeDuration === 'function') {
    syncOverviewFadeDuration(mode === 'off' ? 0 : (mode === 'reduced' ? 200 : 300));
  }
  if (!silent) playSe('ui', 'click');
}

function hideCameraRestoreCountdown() {
  const wrap = document.getElementById('live-zoom-countdown');
  const fill = document.getElementById('live-zoom-countdown-fill');
  if (wrap) wrap.classList.remove('show');
  if (fill) {
    fill.style.transition = 'none';
    fill.style.width = '100%';
  }
}

function showCameraRestoreCountdown(delayMs) {
  const wrap = document.getElementById('live-zoom-countdown');
  const fill = document.getElementById('live-zoom-countdown-fill');
  if (!wrap || !fill || delayMs <= 0) {
    hideCameraRestoreCountdown();
    return;
  }
  fill.style.transition = 'none';
  fill.style.width = '100%';
  wrap.classList.add('show');
  void fill.offsetWidth;
  fill.style.transition = `width ${Math.round(delayMs)}ms linear`;
  fill.style.width = '0%';
}

function clearPendingCameraRestore() {
  if (decisionCameraRestoreTimer !== null) {
    clearTimeout(decisionCameraRestoreTimer);
    decisionCameraRestoreTimer = null;
  }
  hideCameraRestoreCountdown();
}

function getDecisionRestoreDelayMs() {
  const mode = getCameraMotionMode();
  if (mode === 'off') return 0;
  const speed = (typeof game !== 'undefined' && game && Number.isFinite(game.speed)) ? game.speed : 1;
  if (mode === 'reduced') {
    return speed >= 8 ? 1400 : 1200;
  }
  return speed >= 8 ? 1400 : 800;
}

function syncDecisionCardPosition(cfg = pendingDecision) {
  const modal = document.getElementById('modal-decision');
  if (!modal) return;
  let placeOneRowUp = false;
  let bottomPx = null;
  if (getCameraMotionMode() === 'off' && cfg && cfg.focusSt !== undefined &&
      typeof BOARD_GEOM !== 'undefined' && BOARD_GEOM.stations &&
      typeof BOARD_CONFIG !== 'undefined') {
    const sg = BOARD_GEOM.stations[cfg.focusSt];
    const vb = (typeof currentViewBox !== 'undefined' && Array.isArray(currentViewBox) && currentViewBox.length >= 4)
      ? currentViewBox
      : BOARD_CONFIG.defaultViewBox;
    const divs = Array.isArray(BOARD_CONFIG.panelDividers) ? BOARD_CONFIG.panelDividers : [];
    const lastDivY = divs.length ? divs[divs.length - 1] : BOARD_CONFIG.height * 0.76;
    const isBottomRow = !!(sg && Number.isFinite(sg.yCenter) && sg.yCenter >= lastDivY);
    if (isBottomRow && vb[3] > 0) {
      const relY = (sg.yCenter - vb[1]) / vb[3];
      if (relY >= 0.72) {
        placeOneRowUp = true;
        // 1列上（最下段の一つ上の列：馬洲列あたり）へ配置する位置を盤面描画矩形から算出
        const svg = document.getElementById('track-svg');
        const rows = Array.isArray(BOARD_CONFIG.rows) ? BOARD_CONFIG.rows : [];
        const upperRowY = rows.length >= 2 ? rows[rows.length - 2].yCenter : (lastDivY - 148);
        if (svg && typeof svg.getBoundingClientRect === 'function') {
          const rect = svg.getBoundingClientRect();
          const modalRect = modal.getBoundingClientRect();
          if (rect.height > 0 && modalRect.height > 0) {
            const targetRelY = (upperRowY - vb[1]) / vb[3];
            const targetScreenY = rect.top + Math.max(0, Math.min(1, targetRelY)) * rect.height;
            const cardEl = modal.querySelector('.tb-card');
            const cardHalfH = cardEl && cardEl.offsetHeight > 0 ? cardEl.offsetHeight * 0.5 : 88;
            const desiredBottom = Math.round(modalRect.bottom - (targetScreenY + cardHalfH));
            const maxBottom = Math.max(120, Math.round(modalRect.height - (cardHalfH * 2) - 16));
            bottomPx = Math.max(120, Math.min(maxBottom, desiredBottom));
          }
        }
      }
    }
  }
  modal.classList.toggle('is-card-top', placeOneRowUp);
  if (placeOneRowUp && bottomPx !== null) {
    modal.style.setProperty('--dec-card-bottom', `${bottomPx}px`);
  } else {
    modal.style.removeProperty('--dec-card-bottom');
  }
}

function loadSavedGameMode() {
  try {
    const saved = localStorage.getItem(GAME_MODE_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(GAME_MODES, saved) && GAME_MODES[saved].playable) return saved;
  } catch (e) {}
  return 'split';
}

function loadSavedDifficulty() {
  try {
    const saved = localStorage.getItem(DIFFICULTY_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(DIFFICULTIES, saved)) return saved;
  } catch (e) {}
  return 'normal';
}

function selectGameMode(id, persist = true, silent = false) {
  const mode = GAME_MODES[id];
  if (!mode || !mode.playable) return;
  selectedGameMode = id;
  if (persist) {
    try { localStorage.setItem(GAME_MODE_STORAGE_KEY, id); } catch (e) {}
  }
  document.querySelectorAll('#mode-grid .mode-card').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === id);
  });
  const startBtn = document.getElementById('btn-start-game');
  if (startBtn && mode.startBtnText) {
    startBtn.textContent = mode.startBtnText;
  }
  updateHeaderModeBadge(selectedGameMode, selectedDifficulty);
  renderSkyWindow('day', selectedDifficulty);
  if (!silent) playSe('ui', 'click');
}

function selectDifficulty(id, persist = true, silent = false) {
  if (!DIFFICULTIES[id]) return;
  selectedDifficulty = id;
  if (persist) {
    try { localStorage.setItem(DIFFICULTY_STORAGE_KEY, id); } catch (e) {}
  }
  document.querySelectorAll('#diff-grid .diff-card').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.diff === id);
  });
  updateHeaderModeBadge(selectedGameMode, selectedDifficulty);
  renderSkyWindow('day', selectedDifficulty);
  if (!silent) playSe('ui', 'click');
}

function syncFreightToggleUi() {
  const enabled = typeof isFreightFeatureEnabled === 'function' ? isFreightFeatureEnabled() : true;
  document.querySelectorAll('.freight-seg-btn').forEach(btn => {
    const isOn = btn.dataset.freightChoice === 'on';
    const active = isOn === enabled;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function selectFreightEnabled(enabled) {
  if (typeof setFreightFeatureEnabled === 'function') {
    setFreightFeatureEnabled(!!enabled);
  }
  if (typeof cachedMasterTimetable !== 'undefined') cachedMasterTimetable = null;
  if (typeof pocketTimetableCache !== 'undefined' && pocketTimetableCache) pocketTimetableCache.clear();
  cachedScheduledFinalArrivalMin = null;
  syncFreightToggleUi();
  updateHeaderModeBadge();
  playSe('ui', 'toggle', { on: !!enabled });
}

function renderHeaderDelayAndCounts(cumDelay, sysCounts, cancelledCount = 0, freightDelay = null) {
  const cum = Math.round(cumDelay || 0);
  if (cum !== hudLastRendered.delayInt) {
    hudLastRendered.delayInt = cum;
    const dEl = hudDomCache.delay || (hudDomCache.delay = document.getElementById('hud-delay'));
    if (dEl) dEl.textContent = `${cum}分`;
  }
  const showFreight = freightDelay !== null && freightDelay !== undefined;
  if (showFreight !== hudLastRendered.freightVisible) {
    hudLastRendered.freightVisible = showFreight;
    const fwEl = hudDomCache.freightWrap || (hudDomCache.freightWrap = document.getElementById('hud-freight-wrap'));
    if (fwEl) fwEl.hidden = !showFreight;
  }
  if (showFreight) {
    const fInt = Math.max(0, Math.round(freightDelay || 0));
    if (fInt !== hudLastRendered.freightDelayInt) {
      hudLastRendered.freightDelayInt = fInt;
      const fdEl = hudDomCache.freightDelay || (hudDomCache.freightDelay = document.getElementById('hud-freight-delay'));
      if (fdEl) fdEl.textContent = `+${fInt}分`;
    }
  }
  const cancelInt = Math.max(0, Math.round(cancelledCount || 0));
  if (cancelInt !== hudLastRendered.cancelledInt) {
    hudLastRendered.cancelledInt = cancelInt;
    const cEl = hudDomCache.cancelled || (hudDomCache.cancelled = document.getElementById('hud-cancelled'));
    if (cEl) cEl.textContent = `${cancelInt}本`;
  }
  const counts = sysCounts || { vehicle: 0, line: 0, external: 0 };
  for (const sys of EVENT_SYSTEMS) {
    const val = counts[sys.id] || 0;
    if (val !== hudLastRendered.sys[sys.id]) {
      hudLastRendered.sys[sys.id] = val;
      const el = hudDomCache.sys[sys.id] || (hudDomCache.sys[sys.id] = document.getElementById(`hud-sys-${sys.id}`));
      if (el) el.textContent = String(val);
    }
  }
}

function renderHudSnapshot({ simMin, mode, difficulty, cumDelay, sysCounts, cancelledCount = 0, freightDelay = null, freightEnabled = null, isThunder = false }) {
  const timeStr = formatTime(simMin);
  if (timeStr !== hudLastRendered.timeStr) {
    hudLastRendered.timeStr = timeStr;
    const timeEl = hudDomCache.time || (hudDomCache.time = document.getElementById('hud-time'));
    if (timeEl) timeEl.textContent = timeStr;
  }
  const band = getTimeBandAt(simMin);
  const skyBandKey = (band.key === 'evening' && simMin >= 19 * 60) ? 'night' : band.key;
  renderSkyWindow(skyBandKey, difficulty, isThunder);
  const resolvedFreight = typeof freightEnabled === 'boolean'
    ? freightEnabled
    : (freightDelay !== null && freightDelay !== undefined ? true : null);
  updateHeaderModeBadge(mode, difficulty, resolvedFreight);
  renderHeaderDelayAndCounts(cumDelay, sysCounts, cancelledCount, freightDelay);
}

function returnToStart() {
  if (typeof phaseTransitionSeq !== 'undefined') phaseTransitionSeq++;
  if (typeof gameLoopRafId !== 'undefined' && gameLoopRafId !== null) {
    cancelAnimationFrame(gameLoopRafId);
    gameLoopRafId = null;
  }
  if (typeof game !== 'undefined' && game) {
    game.running = false;
    game = null;
  }
  wasPausedBeforeOverlay = false;
  if (typeof dismissDecisionModal === 'function') dismissDecisionModal();
  if (typeof exitReplayMode === 'function') exitReplayMode(false);
  if (typeof resetLiveZoom === 'function') resetLiveZoom(false);
  closeAllModals();
  document.getElementById('modal-start')?.classList.add('show');
  syncFreightToggleUi();
  syncCameraMotionUi();
  if (typeof syncDecisionCardPosition === 'function' && pendingDecision) {
    syncDecisionCardPosition(pendingDecision);
  }
  updateHeaderModeBadge(selectedGameMode, selectedDifficulty);
  renderHeaderDelayAndCounts(0, null, 0, null);
  renderSkyWindow('day', selectedDifficulty);
  const timeEl = hudDomCache.time || (hudDomCache.time = document.getElementById('hud-time'));
  if (timeEl) timeEl.textContent = '12:00';
  hudLastRendered.timeStr = '12:00';
  if (typeof playBgmForState === 'function') {
    playBgmForState('title', selectedDifficulty, { fadeOutSec: 0.45, fadeInSec: 0.4 });
  }
}

function renderHud() {
  if (!game) return;
  const sysCounts = (game.stats && game.stats.sysCounts)
    ? game.stats.sysCounts
    : getEventSystemCounts(game.stats && game.stats.eventCounts);
  renderHudSnapshot({
    simMin: game.simMin,
    mode: game.mode,
    difficulty: game.difficulty,
    cumDelay: game.cumDelay,
    sysCounts,
    cancelledCount: (game.stats && game.stats.cancelledCount) || 0,
    freightDelay: game.freightEnabled ? (game.freightDelay || 0) : null,
    isThunder: !!game.isCursedEx,
  });
}

function pushRadio(text, level = 'normal') {
  const orderMin = (game.replay && typeof getNextReplayOrderMin === 'function')
    ? getNextReplayOrderMin(game.simMin, game.phaseIdx)
    : (game.replay ? game.replay.replayOrderMin : 0);
  const entry = {
    simMin: game.simMin,
    orderMin,
    time: formatTime(game.simMin),
    text,
    level: sanitizeRadioLevel(level),
  };
  if (game.replay && Array.isArray(game.replay.radioHistory)) {
    game.replay.radioHistory.push(entry);
  }
  game.radioLog.unshift({ time: entry.time, text, level: entry.level });
  if (game.radioLog.length > 20) game.radioLog.length = 20;
  const box = document.getElementById('radio-box');
  if (box) box.innerHTML = game.radioLog.map(renderRadioLineHtml).join('');
}

// ---------------------------------------------------------------------------
// DECISION INTERRUPT MODALS (WITH CAMERA ZOOM)
// ---------------------------------------------------------------------------
function buildDecisionTrainChip(trainOrObj) {
  const typeId = (typeof getActiveTypeId === 'function' && trainOrObj.legs)
    ? getActiveTypeId(trainOrObj)
    : (trainOrObj.typeId || 'local');
  const tt = getTrainType(typeId);
  const bg = trainOrObj.colorOverride || (trainOrObj.isBranchService ? '#059669' : tt.color);
  const dest = getDestName(trainOrObj);
  return `<span class="dec-train-chip"><span class="dec-train-cap" style="background:${bg}">${tt.shortName}</span>${dest}</span>`;
}

function formatDecisionDelayTag(delayMin) {
  const d = Math.round(delayMin || 0);
  if (d < 1) return '<span class="dec-delay-tag is-ok">定時</span>';
  const cls = d >= 15 ? 'is-high' : 'is-warn';
  return `<span class="dec-delay-tag ${cls}">+${d}分</span>`;
}

function applyDispatcherProfileToUi(dispatcherId = null) {
  const disp = typeof getDispatcherConfig === 'function'
    ? (dispatcherId ? getDispatcherConfig(dispatcherId) : getActiveDispatcher())
    : (typeof CHARACTER_PROFILE !== 'undefined' ? CHARACTER_PROFILE : null);
  if (!disp) return;
  const startImg = document.getElementById('start-chara-img') || document.querySelector('#modal-start .start-chara-img');
  if (startImg && disp.portraitSrc) {
    startImg.src = disp.portraitSrc;
    if (disp.portraitAlt || disp.name) startImg.alt = disp.portraitAlt || disp.name;
  }
  const aboutImg = document.getElementById('about-chara-img');
  if (aboutImg && disp.portraitSrc) {
    aboutImg.src = disp.portraitSrc;
    if (disp.aboutAlt || disp.name) aboutImg.alt = disp.aboutAlt || disp.name;
  }
  const aboutTitle = document.getElementById('about-chara-title');
  if (aboutTitle) {
    aboutTitle.textContent = disp.aboutTitle || `キャラクター……「${disp.name || '指令'}」`;
  }
  const aboutSub = document.getElementById('about-chara-sub');
  if (aboutSub) {
    aboutSub.textContent = disp.aboutSub || disp.description || '';
  }
}

function resolveDecisionPortraitKey(cfg) {
  const disp = typeof getActiveDispatcher === 'function' ? getActiveDispatcher() : null;
  const portraits = (disp && disp.portraits && typeof disp.portraits === 'object')
    ? disp.portraits
    : DECISION_PORTRAITS;
  if (cfg.portraitKey && portraits && portraits[cfg.portraitKey]) return cfg.portraitKey;
  const maxDelay = Math.max(
    (cfg.train && cfg.train.delay) || 0,
    (cfg.connTrain && cfg.connTrain.delay) || 0,
    (cfg.higher && cfg.higher.delay) || 0,
    (cfg.obstacleTrain && cfg.obstacleTrain.delay) || 0
  );
  if (cfg.kind === 'turnback' || cfg.yesDisabled || maxDelay >= 15) return 'heavy';
  return 'light';
}

function renderDecisionPortrait(cfg) {
  const frame = document.getElementById('dec-avatar-frame');
  const img = document.getElementById('dec-avatar-img');
  if (!frame || !img) return;
  const key = resolveDecisionPortraitKey(cfg);
  const spec = getDecisionPortraitSpec(key);
  frame.dataset.portrait = key;
  if (!spec.src) {
    frame.classList.add('is-fallback');
    img.removeAttribute('src');
    return;
  }
  frame.classList.remove('is-fallback');
  img.alt = spec.alt || '指令';
  img.onerror = () => {
    const defSpec = getDecisionPortraitSpec('default');
    if (key !== 'default' && defSpec && defSpec.src && img.dataset.triedDefault !== '1') {
      img.dataset.triedDefault = '1';
      img.src = defSpec.src;
      return;
    }
    frame.classList.add('is-fallback');
  };
  img.dataset.triedDefault = '0';
  img.src = spec.src;
}

function getDecisionStationId(cfg) {
  const fbSt = _UI_META.defaultFallbackStationId || ((typeof STATIONS_LIST !== 'undefined' && STATIONS_LIST[0]) ? STATIONS_LIST[0].id : '');
  if (!cfg) return fbSt;
  if (cfg.stId) return cfg.stId;
  if (cfg.focusSt) return cfg.focusSt;
  if (cfg.train) {
    if (cfg.train.currentStationId) return cfg.train.currentStationId;
    if (typeof getCurrentLeg === 'function') {
      const leg = getCurrentLeg(cfg.train);
      if (leg && leg.fromSt) return leg.fromSt;
    }
  }
  return fbSt;
}

function getDenseClusterInfo(stId, cfg) {
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const lineId = (st && st.lineId) || (cfg && cfg.train && cfg.train.lineId) || 'main';
  if (!st || !game || !Array.isArray(game.trains) || typeof getTrainPhysicalContinuum !== 'function') {
    return { isDense: false, ids: [], total: 0, delayedCount: 0, maxDelay: 0, stId, stName };
  }
  const stMin = NETWORK.getLinePositionMin(st.id);
  const nearby = [];
  for (const tr of game.trains) {
    if (!tr || tr.finished || tr.state === 'pocket') continue;
    const phys = getTrainPhysicalContinuum(tr);
    if (!phys || phys.lineId !== lineId || !Number.isFinite(phys.contMin)) continue;
    if (Math.abs(phys.contMin - stMin) <= 6.0) {
      nearby.push(tr);
    }
  }
  const idSet = new Set(nearby.map(tr => tr.id));
  if (cfg) {
    if (cfg.train && cfg.train.id) idSet.add(cfg.train.id);
    if (cfg.connTrain && typeof cfg.connTrain.id === 'number') idSet.add(cfg.connTrain.id);
    if (cfg.higher && cfg.higher.id) idSet.add(cfg.higher.id);
    if (cfg.obstacleTrain && typeof cfg.obstacleTrain.id === 'number') idSet.add(cfg.obstacleTrain.id);
  }
  let delayedCount = 0;
  let maxDelay = 0;
  for (const tr of nearby) {
    const d = Math.round(tr.delay || 0);
    if (d > maxDelay) maxDelay = d;
    const held = (typeof isTrainStoppedForDisruption === 'function' && isTrainStoppedForDisruption(tr)) || tr.stationHoldForBlock || tr.holdHigherForLower || tr.headwayHoldUntil > game.simMin;
    if (d >= 3 || held) delayedCount++;
  }
  // 定時運行同士のすれ違い等（遅延なし）では密集整理を出さず、遅延・抑止が2本以上含まれる場合のみ密集と判定する
  const isDense = delayedCount >= 2 && nearby.length >= 3;
  return {
    isDense,
    ids: Array.from(idSet),
    total: nearby.length,
    delayedCount,
    maxDelay,
    stId,
    stName,
  };
}

function resolveAutoActionPolicy(policyVal, cfg) {
  if (typeof policyVal === 'function') {
    try {
      return !!policyVal(cfg, { game, crowds: game ? game.crowds : null });
    } catch (e) {
      return false;
    }
  }
  if (typeof policyVal === 'boolean') return policyVal;
  if (policyVal === 'skip' || policyVal === 'never' || policyVal === 'decline') return false;
  return true;
}

function computeOptimalDecision(cfg) {
  if (!cfg || cfg.yesDisabled) return false;
  const autoPol = (typeof getDispatcherPolicy === 'function')
    ? getDispatcherPolicy(game).autoDecision
    : {
        turnbackMinDelay: 12,
        pairConnMaxFeederDelay: 8,
        headwayMaxHoldMin: 6,
        passing: 'execute',
        reroute: 'execute',
        sectionOp: 'execute',
        freightReleaseMode: 'execute',
        freightReleaseTrain: 'execute',
        extraStop: { minGap: 35, minCrowd: 45, minDelay: 8 },
      };
  if (cfg.kind === 'turnback') {
    const tbStObj = getStation(cfg.stId);
    const tbCfg = tbStObj && tbStObj.layout && tbStObj.layout.turnback;
    if (tbCfg && tbCfg.type === 'depot' && tbCfg.guardDownstreamWait && cfg.train && cfg.train.dir === 'down' &&
        typeof NETWORK !== 'undefined' && typeof game !== 'undefined' && game) {
      const tbLineId = tbStObj.lineId;
      const tbPos = NETWORK.getLinePositionMin(cfg.stId);
      const eastDownAlive = (game.trains || []).some(o => {
        if (o.finished || o.id === cfg.train.id || o.dir !== 'down') return false;
        if (o.state === 'pocket' || o.state === 'toDepot') return false;
        const pos = typeof getTrainPhysicalContinuum === 'function' ? getTrainPhysicalContinuum(o) : null;
        return !!(pos && pos.lineId === tbLineId && pos.contMin > tbPos + 0.5);
      });
      let eastHighDissat = false;
      for (const st of STATIONS_LIST) {
        if (st.lineId !== tbLineId || st.crowdTarget) continue;
        if (NETWORK.getLinePositionMin(st.id) <= tbPos + 0.5) continue;
        const downCh = game.stationWaitChannels && game.stationWaitChannels[`${tbLineId}:down:${st.id}`];
        const chVal = downCh
          ? (downCh.finished ? 0 : computeWaitDissatisfaction(Math.max(0, game.simMin - downCh.lastResetMin), downCh.activeHeadway, downCh.extraDissat))
          : ((game.crowds && game.crowds[st.id]) || 0);
        const stVal = Math.max(chVal, (game.crowds && game.crowds[st.id]) || 0);
        if (stVal >= 60) {
          eastHighDissat = true;
          break;
        }
      }
      if (!eastDownAlive || eastHighDissat) return false;
    }
    return !!(cfg.train && (cfg.train.delay || 0) >= autoPol.turnbackMinDelay);
  }
  if (cfg.kind === 'pairConn') {
    if (cfg.connTrain && typeof isTrainStoppedForDisruption === 'function' && isTrainStoppedForDisruption(cfg.connTrain)) {
      return false;
    }
    if (cfg.connTrain && cfg.train && typeof isSameTrackFeederBlockedBehind === 'function' &&
        isSameTrackFeederBlockedBehind(cfg.train, cfg.connTrain, cfg.stId, cfg.feederStId)) {
      return false;
    }
    const connDelay = (cfg.connTrain && cfg.connTrain.delay) || 0;
    return connDelay <= autoPol.pairConnMaxFeederDelay;
  }
  if (cfg.kind === 'headway') {
    return (cfg.holdMin || 0) <= autoPol.headwayMaxHoldMin;
  }
  if (cfg.kind === 'passing') {
    return resolveAutoActionPolicy(autoPol.passing, cfg);
  }
  if (cfg.kind === 'extraStop') {
    const targetStId = cfg.stId || cfg.focusSt || _UI_META.defaultConnFocusStationId || _UI_META.defaultFallbackStationId || '';
    const cid = typeof getCrowdStationId === 'function' ? getCrowdStationId(targetStId) : targetStId;
    const crowd = (game.crowds && game.crowds[cid]) || 0;
    const esPol = autoPol.extraStop || { minGap: 35, minCrowd: 45, minDelay: 8 };
    return (cfg.maxGap || 0) >= esPol.minGap || crowd >= esPol.minCrowd || ((cfg.train && cfg.train.delay) || 0) >= esPol.minDelay;
  }
  if (cfg.kind === 'reroute') {
    return resolveAutoActionPolicy(autoPol.reroute, cfg);
  }
  if (cfg.kind === 'freightReleaseMode') {
    return resolveAutoActionPolicy(autoPol.freightReleaseMode, cfg);
  }
  if (cfg.kind === 'freightReleaseTrain') {
    return resolveAutoActionPolicy(autoPol.freightReleaseTrain, cfg);
  }
  if (cfg.kind === 'sectionOp') {
    return resolveAutoActionPolicy(autoPol.sectionOp, cfg);
  }
  return false;
}

function showDecisionModal(cfg) {
  const stId = getDecisionStationId(cfg);
  if (cfg && !cfg._bypassDenseCheck && cfg.kind !== 'clusterPrompt') {
    if (game.autoClusterUntil && game.autoClusterUntil[stId] > game.simMin) {
      const autoYes = computeOptimalDecision(cfg);
      applyDecisionOutcome(cfg, autoYes, { isAuto: true });
      return;
    }
    const cooldownUntil = (game.manualClusterCooldown && game.manualClusterCooldown[stId]) || -999;
    if (game.simMin >= cooldownUntil) {
      const cluster = getDenseClusterInfo(stId, cfg);
      if (cluster.isDense) {
        const denseSeverity = (cluster.delayedCount >= 3 || cluster.maxDelay >= 15) ? 'heavy' : 'light';
        showDecisionModal({
          kind: 'clusterPrompt',
          stId,
          focusSt: cfg.focusSt !== undefined ? cfg.focusSt : stId,
          clusterTrainIds: cluster.ids,
          innerCfg: cfg,
          portraitKey: denseSeverity,
          stationTitle: `${cluster.stName}駅 周辺 列車が密集しています`,
          badge: '密集整理',
          title: `${cluster.stName}周辺 列車が密集しています`,
          infoHtml: `
            <div class="dec-visual-row">
              <span class="dec-dir-tag">列車が密集しています（周辺 ${cluster.total}本）</span>
              <span class="dec-delay-tag ${cluster.delayedCount >= 3 ? 'is-high' : 'is-warn'}">遅延 ${cluster.delayedCount}本</span>
            </div>
            <div class="dec-legend">
              <span>左 個別に指示：通常通り判断</span>
              <span>右 おまかせ：周辺を最適自動整理</span>
            </div>
          `,
          noLabel: '個別に指示',
          yesLabel: 'おまかせ',
          yesDisabled: false,
        });
        return;
      }
    }
  }

  game.paused = true;
  clearPendingCameraRestore();
  pendingDecision = cfg;
  if (preDecisionViewBox === null) {
    const baseVb = (typeof targetViewBox !== 'undefined' && Array.isArray(targetViewBox))
      ? targetViewBox
      : ((typeof currentViewBox !== 'undefined' && Array.isArray(currentViewBox)) ? currentViewBox : BOARD_CONFIG.defaultViewBox);
    preDecisionViewBox = [...baseVb];
    decisionCameraTouched = false;
  }
  decisionZoomOverview = false;
  if (cfg.focusSt !== undefined) {
    zoomToStation(cfg.focusSt);
  } else if (typeof syncOverviewFadeDuration === 'function') {
    syncOverviewFadeDuration(0);
  }
  syncDecisionZoomUi();
  syncLiveZoomUi();
  renderDecisionPortrait(cfg);
  document.getElementById('dec-title').textContent = cfg.stationTitle || cfg.title;
  document.getElementById('dec-badge').textContent = cfg.badge || '運行判断';
  document.getElementById('dec-info').innerHTML = cfg.infoHtml;
  const noBtn = document.getElementById('dec-btn-no');
  const yesBtn = document.getElementById('dec-btn-yes');
  noBtn.textContent = cfg.noLabel || 'ダイヤ優先';
  yesBtn.textContent = cfg.yesLabel;
  yesBtn.disabled = !!cfg.yesDisabled;
  const decModal = document.getElementById('modal-decision');
  decModal.classList.remove('is-overview');
  decModal.classList.add('show');
  syncDecisionCardPosition(cfg);
  if (typeof renderBoard === 'function') renderBoard();
  playSe('decision', 'open');
}

function syncDecisionZoomUi() {
  const zoomBtn = document.getElementById('dec-zoom-btn');
  const decModal = document.getElementById('modal-decision');
  const hasFocus = !!(pendingDecision && pendingDecision.focusSt !== undefined);
  if (zoomBtn) {
    zoomBtn.style.display = hasFocus ? '' : 'none';
    zoomBtn.textContent = decisionZoomOverview ? '拡大へ戻る' : '全体を見る';
    zoomBtn.classList.toggle('active', !!decisionZoomOverview);
  }
  if (decModal) {
    decModal.classList.toggle('is-overview', !!decisionZoomOverview);
  }
}

function syncDecisionZoomWithViewBox() {
  if (!pendingDecision || pendingDecision.focusSt === undefined) return;
  if (typeof isBoardViewZoomed !== 'function') return;
  const shouldBeOverview = !isBoardViewZoomed(currentViewBox);
  if (decisionZoomOverview !== shouldBeOverview) {
    decisionZoomOverview = shouldBeOverview;
    syncDecisionZoomUi();
    syncBgmDuckState();
    if (typeof renderBoard === 'function') renderBoard();
  }
}

function syncLiveZoomUi() {
  const bar = document.getElementById('live-zoom-bar');
  const boardArea = document.getElementById('board-area');
  const appEl = document.getElementById('app');
  const isReplay = !!(appEl && appEl.classList.contains('is-replay'));
  const activeVb = (typeof viewBoxAnimId !== 'undefined' && viewBoxAnimId !== null && typeof targetViewBox !== 'undefined' && Array.isArray(targetViewBox))
    ? targetViewBox
    : currentViewBox;
  const zoomed = typeof isBoardViewZoomed === 'function' ? isBoardViewZoomed(activeVb) : false;
  const showBar = !isReplay && !pendingDecision && zoomed;
  if (bar) bar.classList.toggle('show', showBar);
  if (boardArea) {
    boardArea.classList.toggle('is-live-zoomed', !isReplay && zoomed);
    if (!zoomed || isReplay) boardArea.classList.remove('is-live-panning');
  }
}

function resetLiveZoom(animate = true) {
  clearPendingCameraRestore();
  if (!pendingDecision) {
    preDecisionViewBox = null;
    decisionCameraTouched = false;
  }
  liveDragPan = null;
  livePinchState = null;
  liveActivePointers.clear();
  if (animate && typeof resetZoom === 'function') {
    resetZoom();
    if (typeof playSe === 'function') playSe('ui', 'soft');
  } else if (typeof setSvgViewBoxImmediate === 'function') {
    setSvgViewBoxImmediate(BOARD_CONFIG.defaultViewBox);
  }
  syncLiveZoomUi();
}

function markLiveCameraManualChange() {
  clearPendingCameraRestore();
  if (pendingDecision) {
    decisionCameraTouched = true;
    syncDecisionCardPosition(pendingDecision);
  } else {
    preDecisionViewBox = null;
    decisionCameraTouched = false;
  }
}

function ensureLiveBoardZoomHooks() {
  if (liveBoardHooksAttached) return;
  const boardArea = document.getElementById('board-area');
  if (!boardArea) return;
  liveBoardHooksAttached = true;

  const isActiveLiveBoard = (ev) => {
    const app = document.getElementById('app');
    if (app && app.classList.contains('is-replay')) return false;
    if (typeof game === 'undefined' || !game || !game.running) return false;
    if (document.querySelector('.overlay.show:not(#modal-decision)')) return false;
    if (ev.target && ev.target.closest) {
      if (ev.target.closest('#live-zoom-bar') || ev.target.closest('#replay-zoom-bar')) return false;
      if (ev.target.closest('#modal-decision .tb-card')) return false;
    }
    return true;
  };

  const getPinchMetrics = (p1, p2) => ({
    dist: Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
    midX: (p1.x + p2.x) * 0.5,
    midY: (p1.y + p2.y) * 0.5,
  });

  const beginPinchFromActivePointers = () => {
    if (liveActivePointers.size < 2) return;
    if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
    const pts = Array.from(liveActivePointers.values());
    const m = getPinchMetrics(pts[0], pts[1]);
    const vb0 = (typeof currentViewBox !== 'undefined' && currentViewBox)
      ? [...currentViewBox]
      : [...BOARD_CONFIG.defaultViewBox];
    const svg = document.getElementById('track-svg');
    const ctm = (svg && typeof svg.getScreenCTM === 'function') ? svg.getScreenCTM() : null;
    const rect = svg ? svg.getBoundingClientRect() : { width: 1, height: 1 };
    const svgDispW = (ctm && ctm.a > 1e-6) ? (vb0[2] * ctm.a) : Math.max(1, rect.width);
    const svgDispH = (ctm && ctm.d > 1e-6) ? (vb0[3] * ctm.d) : Math.max(1, rect.height);
    const anchorSvg = typeof clientToSvgCoords === 'function'
      ? clientToSvgCoords(m.midX, m.midY)
      : { x: vb0[0] + vb0[2] * 0.5, y: vb0[1] + vb0[3] * 0.5 };
    livePinchState = {
      dist0: m.dist,
      midX: m.midX,
      midY: m.midY,
      vb0,
      svgDispW,
      svgDispH,
      anchorSvg,
      anchorFracX: (anchorSvg.x - vb0[0]) / Math.max(1, vb0[2]),
      anchorFracY: (anchorSvg.y - vb0[1]) / Math.max(1, vb0[3]),
    };
    liveDragPan = null;
    boardArea.classList.remove('is-live-panning');
    suppressBoardClickUntil = performance.now() + 350;
  };

  boardArea.addEventListener('click', (ev) => {
    if (ev.target && ev.target.closest &&
        (ev.target.closest('#live-zoom-bar') || ev.target.closest('#replay-zoom-bar'))) {
      return;
    }
    if (performance.now() < suppressBoardClickUntil) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);

  boardArea.addEventListener('pointerdown', (ev) => {
    if (!isActiveLiveBoard(ev)) return;
    if (ev.pointerType === 'mouse' && ev.button !== undefined && ev.button !== 0) return;

    liveActivePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, type: ev.pointerType || 'mouse' });
    if (typeof boardArea.setPointerCapture === 'function') {
      try { boardArea.setPointerCapture(ev.pointerId); } catch (e) {}
    }

    if (liveActivePointers.size >= 2) {
      if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
      beginPinchFromActivePointers();
      syncDecisionZoomWithViewBox();
      syncLiveZoomUi();
      return;
    }

    const activeVb = (typeof viewBoxAnimId !== 'undefined' && viewBoxAnimId !== null && typeof targetViewBox !== 'undefined' && Array.isArray(targetViewBox))
    ? targetViewBox
    : currentViewBox;
  const zoomed = typeof isBoardViewZoomed === 'function' ? isBoardViewZoomed(activeVb) : false;
    if (zoomed) {
      liveDragPan = {
        pointerId: ev.pointerId,
        pointerType: ev.pointerType || 'mouse',
        startX: ev.clientX,
        startY: ev.clientY,
        lastX: ev.clientX,
        lastY: ev.clientY,
        moved: false,
      };
    }
  });

  boardArea.addEventListener('pointermove', (ev) => {
    if (!liveActivePointers.has(ev.pointerId)) return;
    liveActivePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, type: ev.pointerType || 'mouse' });

    if (liveActivePointers.size >= 2 && livePinchState) {
      if (typeof setSvgViewBoxImmediate !== 'function') return;
      const pts = Array.from(liveActivePointers.values());
      const m = getPinchMetrics(pts[0], pts[1]);
      const vb0 = livePinchState.vb0;
      const maxW = BOARD_CONFIG.width;
      const maxH = BOARD_CONFIG.height;
      const minScale = Math.max(180 / vb0[2], 176 / vb0[3]);
      const maxScale = Math.min(maxW / vb0[2], maxH / vb0[3]);
      const clampedScale = Math.max(minScale, Math.min(maxScale, livePinchState.dist0 / m.dist));
      const nextW = vb0[2] * clampedScale;
      const nextH = vb0[3] * clampedScale;
      if (nextW >= maxW * 0.96 && nextH >= maxH * 0.96) {
        setSvgViewBoxImmediate(BOARD_CONFIG.defaultViewBox);
      } else {
        const dxMid = m.midX - livePinchState.midX;
        const dyMid = m.midY - livePinchState.midY;
        const nextX = livePinchState.anchorSvg.x - livePinchState.anchorFracX * nextW - dxMid * (nextW / Math.max(1, livePinchState.svgDispW));
        const nextY = livePinchState.anchorSvg.y - livePinchState.anchorFracY * nextH - dyMid * (nextH / Math.max(1, livePinchState.svgDispH));
        setSvgViewBoxImmediate([nextX, nextY, nextW, nextH]);
      }
      suppressBoardClickUntil = performance.now() + 350;
      markLiveCameraManualChange();
      syncLiveZoomUi();
      syncDecisionZoomWithViewBox();
      return;
    }

    if (liveDragPan && ev.pointerId === liveDragPan.pointerId) {
      const dxTotal = ev.clientX - liveDragPan.startX;
      const dyTotal = ev.clientY - liveDragPan.startY;
      const moveThresh = liveDragPan.pointerType === 'touch' ? 8 : 6;
      if (!liveDragPan.moved && Math.hypot(dxTotal, dyTotal) >= moveThresh) {
        if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
        liveDragPan.moved = true;
        boardArea.classList.add('is-live-panning');
      }
      if (liveDragPan.moved && typeof panSvgViewBoxByClientDelta === 'function') {
        panSvgViewBoxByClientDelta(ev.clientX - liveDragPan.lastX, ev.clientY - liveDragPan.lastY);
        markLiveCameraManualChange();
        syncLiveZoomUi();
      }
      liveDragPan.lastX = ev.clientX;
      liveDragPan.lastY = ev.clientY;
    }
  });

  const finishLivePointer = (ev) => {
    const hadPointer = liveActivePointers.delete(ev.pointerId);
    if (!hadPointer && (!liveDragPan || ev.pointerId !== liveDragPan.pointerId)) return;
    if (typeof boardArea.releasePointerCapture === 'function') {
      try { boardArea.releasePointerCapture(ev.pointerId); } catch (e) {}
    }

    if (livePinchState) {
      suppressBoardClickUntil = performance.now() + 350;
      if (liveActivePointers.size >= 2) {
        beginPinchFromActivePointers();
      } else {
        livePinchState = null;
        if (liveActivePointers.size === 1) {
          const [remId, remPt] = liveActivePointers.entries().next().value;
          if (typeof isBoardViewZoomed === 'function' && isBoardViewZoomed(currentViewBox)) {
            liveDragPan = {
              pointerId: remId,
              pointerType: remPt.type || 'touch',
              startX: remPt.x,
              startY: remPt.y,
              lastX: remPt.x,
              lastY: remPt.y,
              moved: true,
            };
          }
        }
      }
      return;
    }

    if (liveDragPan && ev.pointerId === liveDragPan.pointerId) {
      const wasMoved = liveDragPan.moved;
      liveDragPan = null;
      boardArea.classList.remove('is-live-panning');
      if (wasMoved) {
        suppressBoardClickUntil = performance.now() + 300;
      }
    }
  };

  boardArea.addEventListener('pointerup', finishLivePointer);
  boardArea.addEventListener('pointercancel', finishLivePointer);

  boardArea.addEventListener('wheel', (ev) => {
    if (!isActiveLiveBoard(ev)) return;
    ev.preventDefault();
    if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
    if (typeof clientToSvgCoords !== 'function' || typeof setSvgViewBoxImmediate !== 'function') return;
    const factor = ev.deltaY < 0 ? 0.84 : 1.19;
    const vb = (typeof currentViewBox !== 'undefined' && currentViewBox) ? currentViewBox : BOARD_CONFIG.defaultViewBox;
    const minScale = Math.max(180 / vb[2], 176 / vb[3]);
    const maxScale = Math.min(BOARD_CONFIG.width / vb[2], BOARD_CONFIG.height / vb[3]);
    const clampedFactor = Math.max(minScale, Math.min(maxScale, factor));
    const nextW = vb[2] * clampedFactor;
    const nextH = vb[3] * clampedFactor;
    if (nextW >= BOARD_CONFIG.width * 0.96 && nextH >= BOARD_CONFIG.height * 0.96) {
      setSvgViewBoxImmediate(BOARD_CONFIG.defaultViewBox);
    } else {
      const anchor = clientToSvgCoords(ev.clientX, ev.clientY);
      const rx = (anchor.x - vb[0]) / Math.max(1, vb[2]);
      const ry = (anchor.y - vb[1]) / Math.max(1, vb[3]);
      setSvgViewBoxImmediate([
        anchor.x - rx * nextW,
        anchor.y - ry * nextH,
        nextW,
        nextH,
      ]);
    }
    markLiveCameraManualChange();
    syncLiveZoomUi();
    syncDecisionZoomWithViewBox();
  }, { passive: false });
}

function syncBgmDuckState() {
  if (typeof setBgmDuckFactor !== 'function') return;
  const ttEl = document.getElementById('modal-timetable');
  const appEl = document.getElementById('app');
  const ttOpen = !!(ttEl && ttEl.classList.contains('show'));
  const replayOpen = !!(appEl && appEl.classList.contains('is-replay'));
  setBgmDuckFactor(decisionZoomOverview || ttOpen || replayOpen ? 0.5 : 1.0);
}

function toggleDecisionZoom() {
  if (!pendingDecision || pendingDecision.focusSt === undefined) return;
  decisionZoomOverview = !decisionZoomOverview;
  if (decisionZoomOverview) {
    resetZoom();
    syncDecisionZoomUi();
    syncBgmDuckState();
    if (typeof renderBoard === 'function') renderBoard();
    playSe('ui', 'soft');
  } else {
    zoomToStation(pendingDecision.focusSt, { isManualToggle: true });
    syncDecisionZoomUi();
    syncBgmDuckState();
    if (typeof renderBoard === 'function') renderBoard();
    playSe('ui', 'click');
  }
}

function openTurnbackDecision(train, stId, pocketFull, isExtraTurnbackStop = false, isPreArrival = false) {
  if (!train || train.isLastTrain) return;
  const st = getStation(stId);
  const tb = st && st.layout && st.layout.turnback;
  const slot = findNextScheduledOppositeSlot(stId, train.dir, train.typeId, game.simMin + 4);
  const stName = st ? st.name : '';
  const dirStr = train.dir === 'down' ? '下り' : '上り';
  const oppDestName = slot.destName || (getStation(slot.end) ? getStation(slot.end).name : '');
  const placeName = (tb && tb.label) || '引き上げ線';
  const extraTag = isExtraTurnbackStop ? '<span class="dec-dir-tag">臨時停車</span>' : '';

  showDecisionModal({
    kind: 'turnback',
    portraitKey: pocketFull ? 'heavy' : null,
    focusSt: stId,
    train,
    stId,
    slot,
    isExtraTurnbackStop: !!isExtraTurnbackStop,
    isPreArrival: !!isPreArrival,
    stationTitle: `${stName}駅`,
    badge: '打ち切り',
    title: `${stName}駅 打ち切り`,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirStr}</span>
        ${buildDecisionTrainChip(train)}
        ${formatDecisionDelayTag(train.delay)}
        ${extraTag}
        <span class="dec-arrow">⇄</span>
        <span class="dec-sub-val">${formatTime(slot.depAtSt)}発 ${oppDestName}行</span>
      </div>
      <div class="dec-legend">
        <span>左：そのまま運転</span>
        <span>右：${placeName}待機</span>
      </div>
    `,
    yesLabel: pocketFull ? `${placeName}使用中` : '打ち切り折返し',
    yesDisabled: !!pocketFull,
  });
}

function openSectionOpDecision(train, stId, sopCand) {
  if (!train || !sopCand) return;
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const tbSt = getStation(sopCand.turnbackStId);
  const tbStName = tbSt ? tbSt.name : '';
  const destSt = getStation(sopCand.destStId);
  const destName = destSt ? destSt.name : '';
  const busy = !!sopCand.busy;
  const lineObj = sopCand.lineId && LINES ? LINES[sopCand.lineId] : null;
  const role = sopCand.role || (!(lineObj && lineObj.isBranchLine) ? 'turnback_center_siding' : 'inline_turnback');
  const isPocket = role === 'turnback_pocket';
  const isImmediate = role === 'immediate_center_siding';
  const isReserve = role === 'reserve_center_siding';
  const dirLabel = isPocket ? '下り' : '上り';
  const sopMeta = (tbSt && tbSt.layout && tbSt.layout.sectionOp) || (st && st.layout && st.layout.sectionOpTrigger) || {};
  const haltRangeLabel = sopMeta.haltRangeLabel || '前方区間 抑止中';
  const opDesc = isImmediate
    ? `${tbStName}中線から即時 → ${destName}行各停`
    : isReserve
      ? `${tbStName}中線空き待ち → 折返し${destName}行各停`
      : isPocket
        ? `引き上げ線経由 → ${sopCand.intervalMin || 5}分後 ${destName}行各停`
        : !(lineObj && lineObj.isBranchLine)
          ? `${tbStName}止まり → ${sopCand.intervalMin || 5}分後 ${destName}行各停`
          : `${tbStName}折返し → ${sopCand.intervalMin || 5}分後 ${destName}行各停`;
  const titleText = isImmediate
    ? `${tbStName}中線 即時折返し`
    : isReserve
      ? `${stName}駅 区間運転予約`
      : `${stName}駅 区間運転実施`;
  const yesLabel = busy
    ? (sopCand.busyLabel || '折返し待機中')
    : isImmediate
      ? '即時折返し実施'
      : isReserve
        ? '折返し予約'
        : '区間運転実施';

  showDecisionModal({
    kind: 'sectionOp',
    portraitKey: (busy || isReserve) ? 'heavy' : 'light',
    focusSt: stId,
    train,
    stId,
    sopCand,
    stationTitle: `${stName}駅`,
    badge: '区間運転',
    title: titleText,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirLabel}</span>
        ${buildDecisionTrainChip(train)}
        <span class="dec-dir-tag">${haltRangeLabel}</span>
        <span class="dec-arrow">⇄</span>
        <span class="dec-sub-val">${opDesc}</span>
      </div>
      <div class="dec-legend">
        <span>左：そのまま運転</span>
        <span>右：${yesLabel}（運用ズレ）</span>
      </div>
    `,
    yesLabel,
    yesDisabled: busy,
  });
}

function openPairConnDecision(waitTrain, connTrain, hubStId, feederStId) {
  const hubSt = getStation(hubStId);
  const stName = hubSt ? hubSt.name : '';
  const connTypeStr = getTrainType(connTrain.typeId).name;
  const isCrossLine = hubStId !== feederStId || waitTrain.isBranchService || connTrain.isBranchService;
  const badgeText = isCrossLine ? '支線接続' : '接続待ち';
  const hubFocus = hubSt && hubSt.layout && hubSt.layout.connFocusStationId;
  const feederStObj = getStation(feederStId);
  const feederFocus = feederStObj && feederStObj.layout && feederStObj.layout.connFocusStationId;
  const focusSt = isCrossLine ? (hubFocus || feederFocus || hubStId) : hubStId;

  showDecisionModal({
    kind: 'pairConn',
    isCrossLine,
    focusSt,
    stId: hubStId,
    feederStId,
    stName,
    train: waitTrain,
    connTrain,
    stationTitle: `${stName}駅`,
    badge: badgeText,
    title: `${stName}駅 ${badgeText}`,
    infoHtml: `
      <div class="dec-visual-row">
        ${buildDecisionTrainChip(waitTrain)}
        <span class="dec-dir-tag">発車前</span>
        <span class="dec-arrow">←</span>
        ${buildDecisionTrainChip(connTrain)}
        ${formatDecisionDelayTag(connTrain.delay)}
      </div>
      <div class="dec-legend">
        <span>左：待たずに発車</span>
        <span>右：遅れ${connTypeStr}を待つ</span>
      </div>
    `,
    yesLabel: '接続待ち',
    yesDisabled: false,
  });
}

function openHeadwayDecision(train, behindLate, stId) {
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const dirStr = train.dir === 'down' ? '下り' : '上り';
  const holdMin = 3.5;

  showDecisionModal({
    kind: 'headway',
    focusSt: stId,
    stId,
    train,
    behindLate,
    holdMin,
    stationTitle: `${stName}駅`,
    badge: '間隔調整',
    title: `${stName}駅 間隔調整`,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirStr}</span>
        ${buildDecisionTrainChip(train)}
        ${formatDecisionDelayTag(train.delay)}
        <span class="dec-dir-tag">…</span>
        ${buildDecisionTrainChip(behindLate)}
        ${formatDecisionDelayTag(behindLate.delay)}
      </div>
      <div class="dec-legend">
        <span>左：定刻発車</span>
        <span>右：約3〜4分待機</span>
      </div>
    `,
    yesLabel: '間隔調整',
    yesDisabled: false,
  });
}

function openPassingDecision(lowerTrain, higherTrain, stId) {
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const dirStr = lowerTrain.dir === 'down' ? '下り' : '上り';
  const hType = getTrainType(getActiveTypeId(higherTrain)).name;

  showDecisionModal({
    kind: 'passing',
    focusSt: stId,
    train: lowerTrain,
    higher: higherTrain,
    stId,
    stationTitle: `${stName}駅`,
    badge: '臨時待避',
    title: `${stName}駅 臨時待避`,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirStr}</span>
        ${buildDecisionTrainChip(lowerTrain)}
        ${formatDecisionDelayTag(lowerTrain.delay)}
        <span class="dec-arrow">◀</span>
        ${buildDecisionTrainChip(higherTrain)}
        ${formatDecisionDelayTag(higherTrain.delay)}
      </div>
      <div class="dec-legend">
        <span>左：待避せず先発</span>
        <span>右：${hType}を先に通す</span>
      </div>
    `,
    yesLabel: '臨時待避',
    yesDisabled: false,
  });
}

function openExtraStopDecision(train, stId, maxGap, worstSt) {
  const st = getStation(stId);
  const stName = st ? st.name : '';

  showDecisionModal({
    kind: 'extraStop',
    focusSt: stId,
    stId,
    maxGap,
    worstSt,
    train,
    stationTitle: `${stName}発`,
    badge: '臨時停車',
    title: `${stName}発 臨時停車`,
    infoHtml: `
      <div class="dec-visual-row">
        ${buildDecisionTrainChip(train)}
        <span class="dec-dir-tag">${worstSt}など</span>
        <span class="dec-delay-tag is-warn">約${maxGap}分空き</span>
      </div>
      <div class="dec-legend">
        <span>左：通常通り通過</span>
        <span>右：複線区間 各駅停車</span>
      </div>
    `,
    yesLabel: '臨時停車',
    yesDisabled: false,
  });
}

function openRerouteDecision(train, plan) {
  const divSt = getStation(plan.divStId);
  const mrgSt = getStation(plan.mrgStId);
  const leaderSt = getStation(plan.leaderStId);
  const divName = divSt ? divSt.name : '';
  const mrgName = mrgSt ? mrgSt.name : '';
  const leaderName = leaderSt ? leaderSt.name : '前方';
  const dirStr = train.dir === 'down' ? '下り' : '上り';

  showDecisionModal({
    kind: 'reroute',
    focusSt: plan.divStId,
    stId: plan.divStId,
    train,
    obstacleTrain: plan.leader || null,
    plan,
    stationTitle: `${divName}〜${mrgName} 経路変更`,
    badge: '経路変更',
    title: `${divName}〜${mrgName} 経路変更`,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirStr}</span>
        ${buildDecisionTrainChip(train)}
        ${formatDecisionDelayTag(train.delay)}
        <span class="dec-dir-tag">先方 ${leaderName} 単独支障</span>
      </div>
      <div class="dec-legend">
        <span>左：通常経路（列車線）</span>
        <span>右：渡り線経由で電車線へ迂回</span>
      </div>
    `,
    noLabel: '通常経路',
    yesLabel: '経路変更',
    yesDisabled: false,
  });
}

function openFreightReleaseModeDecision(heldFreights) {
  if (!heldFreights || heldFreights.length === 0) return;
  const firstStId = heldFreights[0].freightHaltHeldStId || heldFreights[0].currentStationId || _UI_META.defaultFallbackStationId || '';
  const locNames = heldFreights.slice(0, 3).map(tr => {
    const stId = tr.freightHaltHeldStId || tr.currentStationId;
    return (stId && getStation(stId)?.name) || '待避線';
  });
  const locStr = heldFreights.length > 3 ? `${locNames.join('・')} ほか` : locNames.join('・');

  showDecisionModal({
    kind: 'freightReleaseMode',
    _bypassDenseCheck: true,
    focusSt: firstStId,
    stId: firstStId,
    targetTrains: heldFreights,
    portraitKey: 'light',
    stationTitle: '抑止した貨物列車の運転再開',
    badge: '貨物抑止解除',
    title: '貨物の抑止解除',
    infoHtml: `
      <div class="dec-visual-row">
        ${buildDecisionTrainChip(heldFreights[0])}
        <span class="dec-dir-tag">抑止中 ${heldFreights.length}本</span>
        <span class="dec-sub-val">${locStr}</span>
      </div>
      <div class="dec-legend">
        <span>左：個別選択（各列車ごとに解除を判断）</span>
        <span>右：おまかせ（前区間安全確認後に自動発車）</span>
      </div>
    `,
    noLabel: '個別選択',
    yesLabel: 'おまかせ',
    yesDisabled: false,
  });
}

function openFreightReleaseTrainDecision(train, stId) {
  if (!train) return;
  const st = getStation(stId);
  const stName = st ? st.name : '';
  const dirStr = train.dir === 'down' ? '下り' : '上り';
  const gradeStr = train.freightGrade ? `貨物${train.freightGrade}` : '貨物';
  const paxAhead = (typeof isPassengerInPrevBlockForHeldFreight === 'function')
    ? isPassengerInPrevBlockForHeldFreight(train, stId)
    : false;
  const statusTag = paxAhead
    ? '<span class="dec-delay-tag is-warn">旅客先行あり</span>'
    : '<span class="dec-delay-tag is-ok">前区間クリア</span>';

  showDecisionModal({
    kind: 'freightReleaseTrain',
    _bypassDenseCheck: true,
    focusSt: stId,
    stId,
    train,
    portraitKey: 'light',
    stationTitle: `${stName}駅 ${gradeStr}`,
    badge: '貨物抑止解除',
    title: `${stName} 貨物抑止解除`,
    infoHtml: `
      <div class="dec-visual-row">
        <span class="dec-dir-tag">${dirStr}</span>
        ${buildDecisionTrainChip(train)}
        ${formatDecisionDelayTag(train.delay)}
        ${statusTag}
      </div>
      <div class="dec-legend">
        <span>左：抑止を継続（一定時間後に再確認）</span>
        <span>右：抑止解除して発車</span>
      </div>
    `,
    noLabel: '抑止継続',
    yesLabel: '抑止解除（発車）',
    yesDisabled: false,
  });
}

function dismissDecisionModal(opts = {}) {
  const preserveCamera = !!(opts && opts.preserveCamera);
  if (!preserveCamera) clearPendingCameraRestore();
  const wasCameraTouched = decisionCameraTouched;
  const restoreVb = (!preserveCamera && !wasCameraTouched) ? preDecisionViewBox : null;
  pendingDecision = null;
  decisionZoomOverview = false;
  if (!preserveCamera) {
    preDecisionViewBox = null;
    decisionCameraTouched = false;
  }
  const modal = document.getElementById('modal-decision');
  if (modal) {
    modal.classList.remove('show', 'is-overview', 'is-card-top');
    modal.style.removeProperty('--dec-card-bottom');
  }
  const zoomBtn = document.getElementById('dec-zoom-btn');
  if (zoomBtn) {
    zoomBtn.textContent = '全体を見る';
    zoomBtn.classList.remove('active');
  }
  syncBgmDuckState();
  if (!preserveCamera && !wasCameraTouched && getCameraMotionMode() !== 'off') {
    if (restoreVb && typeof animateSvgViewBox === 'function') {
      animateSvgViewBox(restoreVb);
    } else if (typeof resetZoom === 'function') {
      resetZoom();
    }
  }
  syncLiveZoomUi();
  if (typeof renderBoard === 'function') renderBoard();
}

function applyDecisionOutcome(cfg, yes, opts = {}) {
  const isAuto = !!opts.isAuto;
  const autoTag = isAuto ? '【おまかせ】' : '';

  if (yes) game.stats.policyChanges++;

  if (cfg.kind === 'turnback') {
    const { train, stId, slot } = cfg;
    const st = getStation(stId);
    const stName = st ? st.name : '';
    if (yes) {
      if (cfg.isPreArrival) {
        train.pendingTurnback = train.pendingTurnback || {};
        train.pendingTurnback[stId] = {
          slot,
          isExtraTurnbackStop: !!cfg.isExtraTurnbackStop,
        };
        train.sidingPlan[stId] = true;
        train.decidedSiding[stId] = true;
        train.passingTargetId = null;
        if (typeof reserveTurnbackOriginSlot === 'function') reserveTurnbackOriginSlot(slot);
        train.bubble = {
          text: `${stName}中線へ進入`,
          color: '#d97706',
          untilMin: game.simMin + 3,
        };
        game.stats.turnbackCount++;
        game.stats.lastTurnbackMin = game.simMin;
        game.stats.lastTurnbackDir = train.dir;
        game.stats.fleetDrift++;
        const tbHooks = getStation(stId)?.statHooks;
        if (tbHooks) {
          if (tbHooks.turnbackFlag) game.stats[tbHooks.turnbackFlag] = true;
          if (tbHooks.turnbackCountKey) game.stats[tbHooks.turnbackCountKey] = (game.stats[tbHooks.turnbackCountKey] || 0) + 1;
        }
        pushRadio(`${autoTag}${stName}打切り (${formatTime(slot.depAtSt)}発まで待機・中線進入)`, 'warn');
        if (!isAuto) playSe('decision', 'yes');
      } else {
        if (typeof enterTurnbackPocket === 'function') {
          enterTurnbackPocket(train, stId, slot, 'entering');
        }
        if (typeof reserveTurnbackOriginSlot === 'function') reserveTurnbackOriginSlot(slot);
        train.bubble = {
          text: `${stName}打切り・回送`,
          color: '#d97706',
          untilMin: game.simMin + 2,
        };
        game.stats.turnbackCount++;
        game.stats.lastTurnbackMin = game.simMin;
        game.stats.lastTurnbackDir = train.dir;
        game.stats.fleetDrift++;
        const tbHooks = getStation(stId)?.statHooks;
        if (tbHooks) {
          if (tbHooks.turnbackFlag) game.stats[tbHooks.turnbackFlag] = true;
          if (tbHooks.turnbackCountKey) game.stats[tbHooks.turnbackCountKey] = (game.stats[tbHooks.turnbackCountKey] || 0) + 1;
        }
        pushRadio(`${autoTag}${stName}打切り (${formatTime(slot.depAtSt)}発まで待機)`, 'warn');
        if (!isAuto) playSe('decision', 'yes');
      }
    } else {
      if (!cfg.isPreArrival && !cfg.isExtraTurnbackStop) {
        if (typeof resetStationWaitChannel === 'function') resetStationWaitChannel(train, stId);
        if (typeof recordStationServicePass === 'function' && getTrainType(getActiveTypeId(train)).canCarryPassengers) {
          recordStationServicePass(train.dir, stId);
        }
        if (typeof updateStationDissatisfactions === 'function') updateStationDissatisfactions();
      }
      pushRadio(`${autoTag}${stName} そのまま運転継続`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'sectionOp') {
    const { train, stId, sopCand } = cfg;
    const st = getStation(stId);
    const stName = st ? st.name : '';
    const tbStId = sopCand && sopCand.turnbackStId;
    const tbName = (tbStId && getStation(tbStId)?.name) || stName;
    const destStId = sopCand && sopCand.destStId;
    const destName = (destStId && getStation(destStId)?.name) || '';
    const role = (sopCand && sopCand.role) || (sopCand && sopCand.lineId === 'main' ? 'turnback_center_siding' : 'inline_turnback');

    if (role === 'immediate_center_siding') {
      if (yes && typeof executeImmediateCenterSidingTurnback === 'function') {
        executeImmediateCenterSidingTurnback(train, tbStId, destStId, sopCand.oppDir || 'down');
        train.bubble = {
          text: `即時折返し ${destName}行各停`,
          color: '#d97706',
          untilMin: game.simMin + 3,
        };
        pushRadio(`${autoTag}${tbName}中線待避列車 即時折返し（${destName}行各停）`, 'warn');
        if (!isAuto) playSe('decision', 'yes');
      } else {
        pushRadio(`${autoTag}${tbName}中線待避列車 そのまま運転継続`, 'ok');
        if (!isAuto) playSe('decision', 'no');
      }
      // 中線列車の判定完了後、後続（斗々川停車中）にも同じ順序で区間運転判定または抑止を適用する
      const fu = sopCand.followUpTrain;
      const fuStId = sopCand.followUpStId;
      if (fu && !fu.finished && fuStId && typeof evaluateSectionOpCandidate === 'function') {
        const nextCand = evaluateSectionOpCandidate(fu, fuStId, getActiveTypeId(fu), getActivePhase(), { allowWhilePending: true });
        if (nextCand) {
          if (nextCand.needHold) {
            fu.sectionOpHoldUntil = game.simMin + (nextCand.holdMin || 8.0);
            fu.sectionOpHoldLineId = nextCand.lineId;
            fu.dwellLeft = 0;
            fu.state = 'held';
            setTrainBubble(fu, '抑止！', '#dc2626', fu.sectionOpHoldUntil);
            pushRadio(`${getStation(fuStId)?.name || ''} 中線使用中のため${Math.round(nextCand.holdMin || 8)}分抑止`, 'warn');
          } else if (nextCand.role !== 'immediate_center_siding') {
            fu.askedSectionOp = true;
            const jKey = `sectionOp:${fuStId}:${fu.id}`;
            if (!game.judgedKeys.has(jKey)) {
              game.judgedKeys.add(jKey);
              openSectionOpDecision(fu, fuStId, nextCand);
            }
          }
        }
      }
    } else if (yes && sopCand) {
      if (role === 'turnback_pocket') {
        const ivMin = sopCand.intervalMin || 5.0;
        const slot = typeof buildSectionOpSlot === 'function'
          ? buildSectionOpSlot(tbStId, sopCand.oppDir || 'up', destStId, game.simMin + ivMin)
          : null;
        if (slot && typeof enterTurnbackPocket === 'function') {
          enterTurnbackPocket(train, tbStId, slot, 'entering', getStationAssignedTrack(train, tbStId));
          train.bubble = {
            text: `${tbName}止まり・区間運転`,
            color: '#d97706',
            untilMin: game.simMin + 3,
          };
          game.stats.sectionOpCount = (game.stats.sectionOpCount || 0) + 1;
          game.stats.fleetDrift++;
          pushRadio(`${autoTag}${stName} 区間運転実施（引き上げ線経由・折返し${destName}行各停）`, 'warn');
          if (!isAuto) playSe('decision', 'yes');
        }
      } else if (role === 'reserve_center_siding') {
        train.pendingSectionOpReserve = {
          turnbackStId: tbStId,
          destStId,
          oppDir: sopCand.oppDir || 'down',
          intervalMin: sopCand.intervalMin || 5.0,
        };
        train.dwellLeft = 0;
        train.state = 'held';
        train.bubble = {
          text: `${tbName}中線 空き待ち`,
          color: '#475569',
          untilMin: game.simMin + 3,
        };
        pushRadio(`${autoTag}${stName} 区間運転予約（${tbName}中線空き待ち・折返し${destName}行各停）`, 'warn');
        if (!isAuto) playSe('decision', 'yes');
      } else if (sopCand.role !== 'inline_turnback') {
        const ivMin = sopCand.intervalMin || 5.0;
        const slot = typeof buildSectionOpSlot === 'function'
          ? buildSectionOpSlot(tbStId, sopCand.oppDir || 'down', destStId, game.simMin + ivMin)
          : null;
        if (slot) {
          train.end = tbStId;
          train.mandatoryStops = Array.isArray(train.mandatoryStops)
            ? (train.mandatoryStops.includes(tbStId) ? train.mandatoryStops : [...train.mandatoryStops, tbStId])
            : [tbStId];
          train.pendingTurnback = train.pendingTurnback || {};
          train.pendingTurnback[tbStId] = {
            slot,
            isSectionOp: true,
            intervalAfterArrivalMin: ivMin,
          };
          train.sidingPlan[tbStId] = true;
          train.decidedSiding[tbStId] = true;
          train.passingTargetId = null;
          train.bubble = {
            text: `${tbName}止まり・区間運転`,
            color: '#d97706',
            untilMin: game.simMin + 3,
          };
          game.stats.sectionOpCount = (game.stats.sectionOpCount || 0) + 1;
          game.stats.fleetDrift++;
          pushRadio(`${autoTag}${stName} 区間運転実施（${tbName}止まり・折返し${destName}行各停）`, 'warn');
          if (!isAuto) playSe('decision', 'yes');
        }
      } else {
        const depAt = game.simMin + (sopCand.intervalMin || 5.0);
        train.dwellLeft = sopCand.intervalMin || 5.0;
        train.state = 'dwelling';
        train.pendingSectionOpInline = { stId: sopCand.turnbackStId || sopCand.stId, depAtSt: depAt };
        train.bubble = {
          text: `${formatTime(depAt)}発 ${destName}行へ折返し`,
          color: '#d97706',
          untilMin: depAt,
        };
        game.stats.sectionOpCount = (game.stats.sectionOpCount || 0) + 1;
        game.stats.fleetDrift++;
        pushRadio(`${autoTag}${stName} 区間運転実施（${formatTime(depAt)}発 ${destName}行各停へ折返し）`, 'warn');
        if (!isAuto) playSe('decision', 'yes');
      }
    } else {
      if (train && (role === 'turnback_pocket' || role === 'inline_turnback') && typeof resetStationWaitChannel === 'function' && typeof recordStationServicePass === 'function') {
        const effTypeId = getActiveTypeId(train);
        resetStationWaitChannel(train, stId, effTypeId);
        recordStationServicePass(train.dir, stId);
      }
      pushRadio(`${autoTag}${stName} 区間運転せず運転継続`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'pairConn') {
    const { train, connTrain, stId, feederStId, stName } = cfg;
    const connTypeStr = getTrainType(connTrain.typeId).name;
    if (yes) {
      train.manualConnTargetId = connTrain.id;
      train.manualConnFeederSlotId = connTrain.slotId || null;
      train.manualConnHubSt = stId;
      train.manualConnFeederSt = feederStId;
      train.manualConnArrivedMin = null;
      train.manualConnElapsed = 0;
      train.manualConnIsAuto = false;
      train.bubble = { text: `${connTypeStr}接続待ち`, color: '#0284c7', untilMin: game.simMin + 6 };
      game.stats.usedManualConn = true;
      game.stats.connWaitCount = (game.stats.connWaitCount || 0) + 1;
      const isFinalConn = !!(train.isLastTrain ||
        (typeof isEffectivelyLastTrain === 'function' && isEffectivelyLastTrain(train)) ||
        (typeof getActiveTimeBand === 'function' && getActiveTimeBand()?.isFinalBand));
      if (isFinalConn) {
        game.stats.finalConnWaitCount = (game.stats.finalConnWaitCount || 0) + 1;
      }
      const connHooks = getStation(stId)?.statHooks;
      if (connHooks && connHooks.connFlag) game.stats[connHooks.connFlag] = true;
      pushRadio(`${autoTag}${stName} 遅れ${connTypeStr}接続待ち`, 'warn');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      game.stats.cutCount = (game.stats.cutCount || 0) + 1;
      const cutHooks = getStation(stId)?.statHooks;
      if (cutHooks && cutHooks.cutFlag) game.stats[cutHooks.cutFlag] = true;
      if (typeof addStationWaitPenalty === 'function') {
        addStationWaitPenalty(stId, train, 16);
        if (typeof updateStationDissatisfactions === 'function') updateStationDissatisfactions();
      }
      pushRadio(`${autoTag}${stName} 接続打ち切り発車`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'headway') {
    const { train, stId, holdMin } = cfg;
    const stName = getStation(stId)?.name || '';
    const typeStr = getTrainType(train.typeId).name;
    if (yes) {
      train.headwayHoldUntil = game.simMin + holdMin;
      train.bubble = { text: '間隔調整待機', color: '#0284c7', untilMin: train.headwayHoldUntil + 0.5 };
      game.stats.usedHeadwayMin += holdMin;
      game.stats.headwayCount = (game.stats.headwayCount || 0) + 1;
      pushRadio(`${autoTag}${stName} ${typeStr} 間隔調整実施`, 'warn');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      pushRadio(`${autoTag}${stName} ${typeStr} 定刻発車`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'passing') {
    const { train, higher, stId } = cfg;
    const stName = getStation(stId)?.name || '';
    const lType = getTrainType(getActiveTypeId(train)).name;
    const hType = higher ? getTrainType(getActiveTypeId(higher)).name : '優等';
    if (yes) {
      if (isDynamicTrackStation(stId, train.dir)) {
        const curTrack = getStationAssignedTrack(train, stId);
        const alreadyOnSiding = (curTrack === 'siding' || curTrack === 'freight_siding');
        const alreadyStoppedAtSt = isTrainAtStation(train) && train.currentStationId === stId;
        if (!alreadyOnSiding) {
          if (alreadyStoppedAtSt) {
            train.sidingPlan[stId] = false;
            train.passingTargetId = null;
            pushRadio(`${autoTag}${stName} 本線停車中のため${lType}臨時待避を中止`, 'warn');
            if (!isAuto) playSe('decision', 'no');
            const decLabel = yes ? (cfg.yesLabel || '実行') : (cfg.noLabel || 'ダイヤ優先');
            if (typeof recordReplayEvent === 'function') {
              recordReplayEvent('decision', `${autoTag}${cfg.title || '運行判断'} → ${decLabel}`, 'warn', cfg.focusSt || null);
            }
            return;
          }
          const usable = getUsableSidingTrackEntry(stId, train.dir, train);
          if (usable && !isSidingOccupiedByTrain(stId, train.dir, usable.role, train.id)) {
            train.stationTracks[stId] = usable.role;
            train.decidedTrack[stId] = true;
          } else {
            train.sidingPlan[stId] = false;
            train.passingTargetId = null;
            pushRadio(`${autoTag}${stName} 待避線使用中のため${lType}臨時待避を中止`, 'warn');
            if (!isAuto) playSe('decision', 'no');
            const decLabel = yes ? (cfg.yesLabel || '実行') : (cfg.noLabel || 'ダイヤ優先');
            if (typeof recordReplayEvent === 'function') {
              recordReplayEvent('decision', `${autoTag}${cfg.title || '運行判断'} → ${decLabel}`, 'warn', cfg.focusSt || null);
            }
            return;
          }
        }
      }
      train.sidingPlan[stId] = true;
      train.passWaitElapsed = 0;
      train.passingTargetId = higher ? higher.id : null;
      // 動的番線駅（馬洲等）で後続優等列車がまだ分岐手前かつ同一番線割当なら反対番線へ振り替え
      if (higher && isDynamicTrackStation(stId, train.dir)) {
        const tTrack = getStationAssignedTrack(train, stId);
        const clearFrac = (getStation(stId)?.layout?.turnoutClearFrac) || 0.24;
        if (getProximityToStation(higher, stId) > clearFrac && getStationAssignedTrack(higher, stId) === tTrack) {
          higher.stationTracks[stId] = tTrack === 'main' ? 'siding' : 'main';
          higher.decidedTrack[stId] = true;
        }
      }
      train.bubble = { text: `${stName} 臨時待避`, color: '#0284c7', untilMin: game.simMin + 5 };
      game.stats.usedTempPassing = true;
      game.stats.passingCount = (game.stats.passingCount || 0) + 1;
      pushRadio(`${autoTag}${stName} ${lType}臨時待避・${hType}先行`, 'warn');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      train.sidingPlan[stId] = false;
      train.passingTargetId = null;
      if (higher) {
        higher.holdHigherForLower = { stId, lowerId: train.id, elapsed: 0 };
      }
      game.stats.usedFifo = true;
      game.stats.fifoCount = (game.stats.fifoCount || 0) + 1;
      pushRadio(`${autoTag}${stName} 待避なし・${lType}先発`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'extraStop') {
    const { train } = cfg;
    const typeName = getTrainType(train.typeId).name;
    const trainLabel = train.typeId === 'freight' ? '貨物列車' : `${typeName}・${getDestName(train)}行`;
    if (yes) {
      train.extraStop = true;
      train.bubble = { text: '複線区間 臨時停車', color: '#d97706', untilMin: game.simMin + 8 };
      game.stats.usedExtraStop = true;
      game.stats.extraStopCount = (game.stats.extraStopCount || 0) + 1;
      pushRadio(`${autoTag}${trainLabel} 臨時停車手配`, 'warn');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      pushRadio(`${autoTag}${trainLabel} 通常通り通過`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'reroute') {
    const { train, plan } = cfg;
    const typeName = getTrainType(train.typeId).name;
    const trainLabel = train.typeId === 'freight' ? '貨物列車' : `${typeName}・${getDestName(train)}行`;
    if (yes) {
      train.quadReroute = {
        dir: plan.dir,
        divId: plan.divId,
        mrgId: plan.mrgId,
        divStId: plan.divStId,
        mrgStId: plan.mrgStId,
        divStartMin: plan.divStartMin,
        divEndMin: plan.divEndMin,
        mrgStartMin: plan.mrgStartMin,
        mrgEndMin: plan.mrgEndMin,
        divXMain: plan.divXMain,
        divXLoc: plan.divXLoc,
        mrgXLoc: plan.mrgXLoc,
        mrgXMain: plan.mrgXMain,
        leaderId: plan.leaderId,
      };
      train.bubble = { text: '電車線へ経路変更', color: '#0284c7', untilMin: game.simMin + 5 };
      game.stats.usedReroute = true;
      game.stats.rerouteCount = (game.stats.rerouteCount || 0) + 1;
      const divName = getStation(plan.divStId)?.name || '';
      const mrgName = getStation(plan.mrgStId)?.name || '';
      pushRadio(`${autoTag}${trainLabel} 経路変更 (${divName}〜${mrgName} 電車線)`, 'warn');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      pushRadio(`${autoTag}${trainLabel} 通常経路を維持`, 'ok');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'freightReleaseMode') {
    if (yes) {
      game.freightReleaseMode = 'auto';
      pushRadio(`${autoTag}貨物の抑止解除：おまかせ（前区間確認後に順次自動発車）`, 'ok');
      if (!isAuto) playSe('decision', 'yes');
    } else {
      game.freightReleaseMode = 'manual';
      pushRadio(`${autoTag}貨物の抑止解除：個別選択（各貨物列車の運転再開を順次確認）`, 'warn');
      if (!isAuto) playSe('decision', 'no');
    }
  } else if (cfg.kind === 'freightReleaseTrain') {
    const { train, stId } = cfg;
    const stName = getStation(stId)?.name || '';
    if (yes) {
      if (typeof releaseHeldFreightTrain === 'function') {
        releaseHeldFreightTrain(train, '抑止解除・発車');
      }
      if (!isAuto) playSe('decision', 'yes');
    } else {
      train.freightHaltReleaseAskedAtMin = game.simMin;
      train.bubble = { text: '抑止継続中', color: '#475569', untilMin: game.simMin + 5 };
      pushRadio(`${autoTag}${stName} 貨物列車 抑止を継続`, 'warn');
      if (!isAuto) playSe('decision', 'no');
    }
  }

  const decLabel = yes ? (cfg.yesLabel || '実行') : (cfg.noLabel || 'ダイヤ優先');
  if (typeof recordReplayEvent === 'function') {
    recordReplayEvent('decision', `${autoTag}${cfg.title || '運行判断'} → ${decLabel}`, yes ? 'warn' : 'ok', cfg.focusSt || null);
  }
}

function resolveDecision(yes) {
  if (!pendingDecision) return;
  const cfg = pendingDecision;
  const savedCameraTouched = decisionCameraTouched;
  const savedRestoreVb = !savedCameraTouched ? preDecisionViewBox : null;
  dismissDecisionModal({ preserveCamera: true });

  const finalizeCameraIfNoChain = () => {
    if (game) {
      game._lastStepView = null;
      game._lastStepViewSimMin = null;
    }
    if (!pendingDecision) {
      const motionMode = getCameraMotionMode();
      const doRestoreNow = () => {
        if (pendingDecision) return;
        const targetRestore = !decisionCameraTouched ? preDecisionViewBox : null;
        preDecisionViewBox = null;
        decisionCameraTouched = false;
        if (!savedCameraTouched && motionMode !== 'off') {
          if (targetRestore && typeof animateSvgViewBox === 'function') {
            animateSvgViewBox(targetRestore);
          } else if (typeof resetZoom === 'function') {
            resetZoom();
          }
        }
        syncLiveZoomUi();
        if (typeof renderBoard === 'function') renderBoard();
      };

      clearPendingCameraRestore();
      if (savedCameraTouched || motionMode === 'off') {
        preDecisionViewBox = null;
        decisionCameraTouched = false;
      } else {
        const delayMs = getDecisionRestoreDelayMs();
        if (delayMs > 0 && game && game.running) {
          // 連続判断の往復を防ぐため、落ち着いたタイミングで復帰する（進行は止めない）
          showCameraRestoreCountdown(delayMs);
          decisionCameraRestoreTimer = setTimeout(() => {
            decisionCameraRestoreTimer = null;
            hideCameraRestoreCountdown();
            doRestoreNow();
          }, delayMs);
        } else {
          doRestoreNow();
        }
      }
      syncLiveZoomUi();
      game.paused = false;
    }
    if (typeof renderBoard === 'function') renderBoard();
  };

  if (cfg.kind === 'clusterPrompt') {
    if (!yes) {
      if (!game.manualClusterCooldown) game.manualClusterCooldown = {};
      game.manualClusterCooldown[cfg.stId] = game.simMin + 2.5;
      showDecisionModal(Object.assign({}, cfg.innerCfg, { _bypassDenseCheck: true }));
      return;
    }
    if (!game.autoClusterUntil) game.autoClusterUntil = {};
    game.autoClusterUntil[cfg.stId] = game.simMin + 8.0;
    const stName = getStation(cfg.stId)?.name || '';
    const autoYes = computeOptimalDecision(cfg.innerCfg);
    pushRadio(`${stName}周辺 密集整理をおまかせ実行`, 'warn');
    playSe('decision', 'yes');
    applyDecisionOutcome(cfg.innerCfg, autoYes, { isAuto: true });
    finalizeCameraIfNoChain();
    return;
  }

  applyDecisionOutcome(cfg, yes, { isAuto: false });
  finalizeCameraIfNoChain();
}

// ---------------------------------------------------------------------------
// RESULT SCREEN (EVENT COUNTS + SINGLE-SCREEN LINE-STYLE CHAT)
// ---------------------------------------------------------------------------
function buildResultAvatarSvg(kind) {
  switch (kind) {
    case 'station':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#0f766e"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#1e293b"/>
        <path d="M16 29 L20 35 L24 29 Z" fill="#f8fafc"/>
        <circle cx="20" cy="20" r="7.2" fill="#fde6c8"/>
        <path d="M12 15 Q20 9.5 28 15 L26.5 17.5 L13.5 17.5 Z" fill="#0f172a"/>
        <rect x="13" y="15.2" width="14" height="1.8" fill="#fbbf24"/>
        <circle cx="17.6" cy="20.5" r="0.9" fill="#18181b"/><circle cx="22.4" cy="20.5" r="0.9" fill="#18181b"/>
        <path d="M18 23.5 Q20 24.8 22 23.5" fill="none" stroke="#7c2d12" stroke-width="1.1" stroke-linecap="round"/>
      </svg>`;
    case 'crew':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#1d4ed8"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#0f172a"/>
        <path d="M16.5 29 L20 35.5 L23.5 29 Z" fill="#ffffff"/>
        <path d="M19 30.5 L20 36 L21 30.5 Z" fill="#38bdf8"/>
        <circle cx="20" cy="20" r="7.2" fill="#fde6c8"/>
        <path d="M12 14.8 Q20 9.5 28 14.8 L27 17.5 L13 17.5 Z" fill="#1e3a8a"/>
        <rect x="13" y="15.2" width="14" height="1.8" fill="#e2e8f0"/>
        <circle cx="17.6" cy="20.5" r="0.9" fill="#18181b"/><circle cx="22.4" cy="20.5" r="0.9" fill="#18181b"/>
        <line x1="18" y1="23.8" x2="22" y2="23.8" stroke="#7c2d12" stroke-width="1.1" stroke-linecap="round"/>
      </svg>`;
    case 'fleet':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#475569"/>
        <rect x="10" y="9" width="20" height="21" rx="4" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>
        <rect x="12.5" y="12.5" width="15" height="7" rx="1.5" fill="#0f172a"/>
        <rect x="10.7" y="21.5" width="18.6" height="2.6" fill="#0284c7"/>
        <circle cx="14.2" cy="26.8" r="1.5" fill="#fbbf24"/><circle cx="25.8" cy="26.8" r="1.5" fill="#fbbf24"/>
        <line x1="14" y1="31" x2="12" y2="35" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="26" y1="31" x2="28" y2="35" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    case 'track':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#b45309"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#1e293b"/>
        <path d="M13 30 L16 40 M27 30 L24 40" stroke="#facc15" stroke-width="2.2"/>
        <circle cx="20" cy="20.5" r="7" fill="#fde6c8"/>
        <path d="M11.5 17.5 Q12 10 20 10 Q28 10 28.5 17.5 Z" fill="#facc15"/>
        <rect x="10.5" y="16.5" width="19" height="2.2" rx="1" fill="#eab308"/>
        <circle cx="17.6" cy="21" r="0.9" fill="#18181b"/><circle cx="22.4" cy="21" r="0.9" fill="#18181b"/>
        <path d="M18.2 24 Q20 23.2 21.8 24" fill="none" stroke="#7c2d12" stroke-width="1.1" stroke-linecap="round"/>
      </svg>`;
    case 'pax_commuter':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#334155"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#1e293b"/>
        <path d="M16.5 29 L20 35 L23.5 29 Z" fill="#f8fafc"/>
        <path d="M19.2 30.5 L20 35.5 L20.8 30.5 Z" fill="#e11d48"/>
        <circle cx="20" cy="19.5" r="7" fill="#fde6c8"/>
        <path d="M13 18 Q13.5 11.5 20 11.5 Q26.5 11.5 27 18 Q24 14.8 20 14.8 Q16 14.8 13 18 Z" fill="#1f2937"/>
        <circle cx="17.6" cy="20" r="0.9" fill="#18181b"/><circle cx="22.4" cy="20" r="0.9" fill="#18181b"/>
      </svg>`;
    case 'pax_student':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#0369a1"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#1e3a8a"/>
        <path d="M15.5 29 L20 34.5 L24.5 29 Z" fill="#ffffff"/>
        <circle cx="20" cy="19.5" r="7" fill="#fde6c8"/>
        <path d="M12.5 20 Q12.5 11 20 11 Q27.5 11 27.5 20 L26.5 23.5 L25 21 L25 16 Q20 14 15 16 L15 21 L13.5 23.5 Z" fill="#27272a"/>
        <circle cx="17.6" cy="20" r="0.9" fill="#18181b"/><circle cx="22.4" cy="20" r="0.9" fill="#18181b"/>
      </svg>`;
    case 'pax_casual':
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#047857"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#f59e0b"/>
        <circle cx="20" cy="19.5" r="7" fill="#fde6c8"/>
        <path d="M12.5 19 Q13 11 20 11 Q27 11 27.5 19 Q24.5 15 20 15 Q15.5 15 12.5 19 Z" fill="#78350f"/>
        <circle cx="17.6" cy="20" r="0.9" fill="#18181b"/><circle cx="22.4" cy="20" r="0.9" fill="#18181b"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill="#6d28d9"/>
        <path d="M8 40 Q10 29 20 29 Q30 29 32 40 Z" fill="#475569"/>
        <circle cx="20" cy="19.5" r="7" fill="#fde6c8"/>
        <path d="M13 18 Q13.5 11.5 20 11.5 Q26.5 11.5 27 18 Q24 14.8 20 14.8 Q16 14.8 13 18 Z" fill="#cbd5e1"/>
        <circle cx="17.4" cy="20" r="1.9" fill="none" stroke="#18181b" stroke-width="0.9"/>
        <circle cx="22.6" cy="20" r="1.9" fill="none" stroke="#18181b" stroke-width="0.9"/>
        <line x1="19.3" y1="20" x2="20.7" y2="20" stroke="#18181b" stroke-width="0.9"/>
      </svg>`;
  }
}

function renderResultChatRow(item) {
  const toneCls = item.tone ? `is-${item.tone}` : '';
  const noSenderCls = item.sender ? '' : 'is-no-sender';
  const cleanMsg = String(item.msg || '').replace(/^「|」$/g, '');
  const senderHtml = item.sender ? `<div class="res-chat-sender">${item.sender}</div>` : '';
  return `
    <div class="res-chat-row ${toneCls} ${noSenderCls}">
      <div class="res-chat-avatar">${buildResultAvatarSvg(item.avatar)}</div>
      <div class="res-chat-body">
        ${senderHtml}
        <div class="res-chat-bubble">${cleanMsg}</div>
      </div>
    </div>
  `;
}

let cachedScheduledFinalArrivalMin = null;
function getScheduledFinalArrivalMin() {
  if (cachedScheduledFinalArrivalMin !== null) return cachedScheduledFinalArrivalMin;
  const slots = typeof buildMasterTimetable === 'function'
    ? buildMasterTimetable(false, { includeFreight: false })
    : (game && Array.isArray(game.timetable) ? game.timetable : []);
  if (!slots || slots.length === 0) {
    return 24 * 60 + 56;
  }
  let maxArr = 0;
  for (const s of slots) {
    if (s.typeId === 'freight' || !getTrainType(s.typeId).canCarryPassengers) continue;
    const a = (s.schedArr && s.schedArr[s.end] !== undefined) ? s.schedArr[s.end] : s.depMin;
    if (a > maxArr) maxArr = a;
  }
  cachedScheduledFinalArrivalMin = maxArr || (24 * 60 + 56);
  return cachedScheduledFinalArrivalMin;
}

function finishGame() {
  dismissDecisionModal();
  game.running = false;
  if (typeof playBgmForState === 'function') {
    playBgmForState('result', game.difficulty, { fadeOutSec: 1.4, fadeInSec: 0.6 });
  }
  renderHud();
  if (typeof recordReplayEvent === 'function') {
    recordReplayEvent('phase', '旅客終電運転完了・業務終了', 'ok');
  }
  const schedEndForFinish = getScheduledFinalArrivalMin();
  const endOverrunMin = Math.max(0, Math.floor(game.simMin) - Math.round(schedEndForFinish));
  if (game.stats) {
    game.stats.finalTrainDelay = Math.max(Math.round(game.stats.finalTrainDelay || 0), endOverrunMin);
  }
  if (!game._dailyReportRecorded) {
    game._dailyReportRecorded = true;
    if (typeof recordDailyReportRun === 'function') recordDailyReportRun(game);
  }
  lastCompletedReplay = (game && game.replay && game.replay.frames.length > 0) ? {
    mode: game.mode,
    difficulty: game.difficulty,
    dispatcherId: typeof getDispatcherConfig === 'function' ? getDispatcherConfig(game.dispatcherId).id : undefined,
    dayIndex: game.dayIndex || 1,
    shiftDay: game.shiftDay || game.dayIndex || 1,
    serviceDay: game.serviceDay || game.dayIndex || 1,
    startWeekday: game.startWeekday || null,
    weekday: game.weekday || null,
    dayKind: game.dayKind || 'normal',
    totalDays: game.totalDays || 1,
    displayTrainNo: null,
    endReason: game.endReason || null,
    freightEnabled: !!game.freightEnabled,
    isCursedEx: !!game.isCursedEx,
    cumDelay: game.cumDelay,
    freightDelay: game.freightDelay || 0,
    endSimMin: game.simMin,
    scheduledEndMin: schedEndForFinish,
    stats: { ...game.stats, eventCounts: { ...(game.stats && game.stats.eventCounts) } },
    frames: game.replay.frames,
    events: game.replay.events,
    radioHistory: game.replay.radioHistory,
  } : null;
  const replayBtn = document.getElementById('btn-open-replay');
  if (replayBtn) replayBtn.disabled = !(lastCompletedReplay && lastCompletedReplay.frames.length > 0);
  const exportBtn = document.getElementById('btn-export-replay');
  if (exportBtn) exportBtn.disabled = !(lastCompletedReplay && lastCompletedReplay.frames.length > 0);

  renderResultFromRunData(game, { saveTrophies: true, playSe: true });
}

function buildDepartmentReports(runState, srcStats, sysCounts, cancelCnt) {
  const depts = [];
  const cumDelayInt = Math.round(runState.cumDelay || 0);
  const fDelayInt = Math.round(srcStats.finalTrainDelay || 0);
  const driftInt = Math.round(srcStats.fleetDrift || 0);
  const isCont = runState.mode === 'continuous';
  const waitMap = srcStats.longestWaitByLine || {};
  const reportLines = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
  const hasManned100MinWait = reportLines.some(lk => {
    const w = waitMap[lk];
    if (!w || (Number(w.gapMin) || 0) < 100) return false;
    const st = typeof getStation === 'function' ? getStation(w.stId) : null;
    return !st || st.tier !== 'unmanned';
  });
  const tw = _UI_META.timeWindow || {};
  const delaySplitMin = tw.delaySplitMin !== undefined ? tw.delaySplitMin : 20 * 60;
  const nightCumDelayInt = Math.round(
    srcStats.cumDelayAfter20 !== undefined
      ? srcStats.cumDelayAfter20
      : (srcStats.cumDelayBefore20 === undefined && (runState.simMin || 0) >= delaySplitMin ? cumDelayInt : 0)
  );
  const ctx = { runState, srcStats, sysCounts, cancelCnt, cumDelayInt, fDelayInt, driftInt, isCont, hasManned100MinWait, nightCumDelayInt };
  const defs = _UI_TEXTS.departmentReports;
  if (!defs) return depts;

  for (const key of ['station', 'crew', 'fleet', 'track']) {
    const d = defs[key];
    if (!d) continue;
    const matched = (d.rules || []).filter(r => {
      try { return !!r.when(ctx); } catch (e) { return false; }
    });
    if (d.mode === 'random') {
      const picked = matched.length > 0
        ? matched[Math.floor(Math.random() * matched.length)]
        : d.fallback;
      if (picked) depts.push({ avatar: d.avatar, sender: d.sender, tone: picked.tone || '', msg: picked.msg });
    } else {
      const picked = matched.length > 0 ? matched[0] : d.fallback;
      if (picked) depts.push({ avatar: d.avatar, sender: d.sender, tone: picked.tone || '', msg: picked.msg });
    }
  }
  return depts;
}

function pickPassengerVoices(voiceCtx, limit = 3) {
  const paxAvatars = ['pax_commuter', 'pax_student', 'pax_casual', 'pax_senior'];
  const scoredVoices = PASSENGER_VOICE_CATALOG
    .filter(v => v.match(voiceCtx))
    .map(v => ({ ...v, score: v.priority + Math.random() * 28 }))
    .sort((a, b) => b.score - a.score);
  const usedExclusiveGroups = new Set();
  const pickedVoices = [];
  for (const v of scoredVoices) {
    if (v.exclusiveGroup) {
      if (usedExclusiveGroups.has(v.exclusiveGroup)) continue;
      usedExclusiveGroups.add(v.exclusiveGroup);
    }
    pickedVoices.push(v);
    if (pickedVoices.length >= limit) break;
  }
  return pickedVoices.map((v, idx) => ({
    avatar: paxAvatars[idx % paxAvatars.length],
    sender: '',
    tone: v.tone,
    msg: v.msg,
  }));
}

function renderResultFromRunData(runData, { saveTrophies = true, playSe = false } = {}) {
  const src = runData || {};
  const srcStats = src.stats || {};
  const srcEvCounts = srcStats.eventCounts || {};
  const getEvCnt = (id) => srcEvCounts[id] || 0;
  const hasFreightInfo = src.freightEnabled !== undefined
    ? !!src.freightEnabled
    : (src.freightDelay !== undefined && src.freightDelay > 0);
  const fDelayMin = Math.max(0, Number(src.freightDelay) || 0);
  const runState = {
    mode: src.mode || 'split',
    difficulty: src.difficulty || 'normal',
    freightEnabled: hasFreightInfo,
    freightDelay: fDelayMin,
    cumDelay: src.cumDelay || 0,
    simMin: src.simMin !== undefined ? src.simMin : (src.endSimMin || 0),
    stats: { ...srcStats, eventCounts: srcEvCounts },
  };

  const existingUnlockedSet = new Set(getUnlockedTrophies());
  const trophyEval = evaluateRunTrophies(runState, existingUnlockedSet);
  const matchedTrophies = trophyEval.sortedMatched;
  const trophy = trophyEval.headline;
  const newlyUnlocked = saveTrophies ? trophyEval.newlyUnlocked : [];
  if (saveTrophies) {
    saveUnlockedTrophies([
      ...trophyEval.newlyUnlocked.map(t => t.id),
      ...trophyEval.matchedFallbacks.map(t => t.id),
    ]);
  }

  const diff = DIFFICULTIES[runState.difficulty] || DIFFICULTIES.normal;
  const mode = getGameMode(runState.mode);
  document.getElementById('res-t-kicker').textContent = `${mode.label}・${diff.label}`;
  document.getElementById('res-t-name').textContent = `🏆 ${trophy.name}`;
  document.getElementById('res-t-desc').textContent = trophy.desc;
  const resNewEl = document.getElementById('res-t-new');
  if (resNewEl) {
    if (newlyUnlocked.length > 0) {
      resNewEl.textContent = newlyUnlocked.map(t => t.name).join(' ／ ');
      resNewEl.hidden = false;
    } else {
      resNewEl.textContent = '';
      resNewEl.hidden = true;
    }
  }
  const resMoreEl = document.getElementById('res-t-more');
  if (resMoreEl) {
    resMoreEl.textContent = '';
    resMoreEl.hidden = true;
  }

  // 0. 終電の終着時刻（ゲーム終了時刻）＆到着遅れ分数（所定終着時刻との差）
  const actualEndDisplayMin = Math.floor(runState.simMin || 0);
  const schedEndDisplayMin = Math.round(
    src.scheduledEndMin !== undefined ? src.scheduledEndMin : getScheduledFinalArrivalMin()
  );
  const arrivalDelayMin = Math.max(0, actualEndDisplayMin - schedEndDisplayMin);
  const finalDelayDisplayMin = Math.max(arrivalDelayMin, Math.round(Number.isFinite(Number(srcStats.finalTrainDelay)) ? Number(srcStats.finalTrainDelay) : 0));
  const finishTimeEl = document.getElementById('res-finish-time');
  const finishDelayEl = document.getElementById('res-finish-delay');
  const finishSchedEl = document.getElementById('res-finish-sched');
  if (finishTimeEl) finishTimeEl.textContent = formatTime(actualEndDisplayMin);
  if (finishSchedEl) finishSchedEl.textContent = `所定 ${formatTime(schedEndDisplayMin)}`;
  if (finishDelayEl) {
    finishDelayEl.classList.remove('is-warn', 'is-high');
    if (finalDelayDisplayMin <= 0) {
      finishDelayEl.textContent = '+0分（定時到着）';
    } else {
      finishDelayEl.textContent = finalDelayDisplayMin > arrivalDelayMin
        ? `終電最大 +${finalDelayDisplayMin}分`
        : `+${finalDelayDisplayMin}分遅れ`;
      finishDelayEl.classList.add(finalDelayDisplayMin >= 15 ? 'is-high' : 'is-warn');
    }
  }

  // 1. 発生事象・運行記録（遅延分数なし・回数のみ淡々と表示）
  const sysCounts = getEventSystemCounts(srcEvCounts);
  const cancelCnt = Number.isFinite(Number(srcStats.cancelledCount)) ? Math.max(0, Math.round(Number(srcStats.cancelledCount))) : 0;
  const resSysGridEl = document.getElementById('res-sys-counts');
  if (resSysGridEl) {
    const cells = [
      ...EVENT_SYSTEMS.map(sys => ({ lbl: sys.shortLabel, val: `${sysCounts[sys.id] || 0}` })),
      { lbl: 'ウヤ', val: `${cancelCnt}` },
    ];
    resSysGridEl.innerHTML = cells.map(c => `
      <div class="res-sys-cell">
        <span class="res-sys-lbl">${escapeHtml(String(c.lbl))}</span>
        <span class="res-sys-val">${escapeHtml(String(c.val))}</span>
      </div>
    `).join('');
  }

  const chips = [];
  const mergedLabels = new Map();
  for (const ev of ACCIDENT_EVENTS) {
    const cnt = getEvCnt(ev.id);
    if (cnt > 0) mergedLabels.set(ev.label, (mergedLabels.get(ev.label) || 0) + cnt);
  }
  for (const [label, cnt] of mergedLabels.entries()) {
    chips.push({ name: label, val: `${cnt}回` });
  }
  const opItems = [
    { name: '打切折返', cnt: srcStats.turnbackCount || 0 },
    { name: '区間運転', cnt: srcStats.sectionOpCount || 0 },
    { name: '臨時待避', cnt: srcStats.passingCount || 0 },
    { name: '接続待ち', cnt: srcStats.connWaitCount || 0 },
    { name: '間隔調整', cnt: srcStats.headwayCount || 0 },
    { name: '臨時停車', cnt: srcStats.extraStopCount || 0 },
    { name: '経路変更', cnt: srcStats.rerouteCount || 0 },
    { name: '貨物列車抑止', cnt: hasFreightInfo ? (srcStats.freightHoldCount || 0) : 0 },
  ];
  for (const op of opItems) {
    if (op.cnt > 0) chips.push({ name: op.name, val: `${op.cnt}回` });
  }
  const detourCnt = srcStats.detourExpressCount || 0;
  if (detourCnt > 0) {
    chips.push({ name: '迂回特急', val: `${detourCnt}本` });
  }
  const resLogEl = document.getElementById('res-event-log');
  if (resLogEl) {
    resLogEl.innerHTML = chips.length > 0
      ? chips.map(c => `<span class="res-ev-chip">${c.name}<strong>${c.val}</strong></span>`).join('')
      : '<div class="res-ev-empty">支障事象・運転整理なし</div>';
  }

  const resWaitEl = document.getElementById('res-longest-wait');
  if (resWaitEl) {
    const waitMap = srcStats.longestWaitByLine || {};
    const fmtPart = (lineLabel, w) => {
      if (!w || !(Number(w.gapMin) > 0)) return `${lineLabel} 記録なし`;
      const stLabel = w.stName || (typeof getStation === 'function' && getStation(w.stId)?.name) || w.stId || '';
      const dirLabel = w.dir === 'up' ? '上り' : '下り';
      return `${lineLabel} <strong>${escapeHtml(stLabel)}（${dirLabel}）${Math.round(Number(w.gapMin) || 0)}分</strong>`;
    };
    const reportLines = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
    const lineLabels = _UI_META.reportLineLabels || {};
    const hasAny = reportLines.some(lid => waitMap[lid] && Number(waitMap[lid].gapMin) > 0);
    resWaitEl.innerHTML = hasAny
      ? `<div class="res-wait-title">最長無発着</div>` + reportLines.map(lid => {
          const lbl = lineLabels[lid] || (LINES[lid] && LINES[lid].name) || lid;
          return `<div class="res-wait-line">${fmtPart(lbl, waitMap[lid])}</div>`;
        }).join('')
      : '最長無発着：記録なし（遅延+11分以上の空白なし）';
  }

  // 2. 現場4部門の声 ＆ 3. お客様の声（称号・プレイ状況連動で3件選出）
  const cumDelayInt = Math.round(runState.cumDelay || 0);
  const fDelayInt = Math.round(srcStats.finalTrainDelay || 0);
  const depts = buildDepartmentReports(runState, srcStats, sysCounts, cancelCnt);
  const unlockedThisRunIds = new Set(matchedTrophies.map(t => t.id));
  const voiceCtx = {
    mode: runState.mode,
    difficulty: runState.difficulty,
    cumDelay: cumDelayInt,
    finalDelay: fDelayInt,
    maxCrowd: srcStats.maxCrowd || 0,
    cancelled: cancelCnt,
    turnbackCount: srcStats.turnbackCount || 0,
    passingCount: srcStats.passingCount || 0,
    connWaitCount: srcStats.connWaitCount || 0,
    headwayCount: srcStats.headwayCount || 0,
    fifoCount: srcStats.fifoCount || 0,
    cutCount: srcStats.cutCount || 0,
    policyChanges: srcStats.policyChanges || 0,
    sysCounts,
    stats: runState.stats,
    hasTrophy: (id) => unlockedThisRunIds.has(id),
    evCount: getEvCnt,
  };
  const voices = pickPassengerVoices(voiceCtx, 3);

  const chatFeedEl = document.getElementById('res-chat-feed');
  if (chatFeedEl) {
    chatFeedEl.innerHTML =
      '<div class="res-chat-divider">現場からの報告</div>' +
      depts.map(renderResultChatRow).join('') +
      '<div class="res-chat-divider">お客様の声</div>' +
      `<div class="res-chat-voices-group">${voices.slice(0, 3).map(renderResultChatRow).join('')}</div>`;
  }

  const cumRefEl = document.getElementById('res-cum-ref');
  if (cumRefEl) {
    const totalDelayMin = Math.max(0, Math.round(runState.cumDelay || 0));
    const fDelayIntRef = Math.max(0, Math.round(runState.freightDelay || 0));
    cumRefEl.textContent = hasFreightInfo
      ? `（参考情報）積算遅延${totalDelayMin}分 ／ 貨物遅延+${fDelayIntRef}分`
      : `（参考情報）積算遅延${totalDelayMin}分`;
  }

  const evList = (src.replay && Array.isArray(src.replay.events)) ? src.replay.events : (Array.isArray(src.events) ? src.events : []);
  const dinnerBusyFromEvents = evList.some(e => e.kind === 'phase' && typeof e.title === 'string' && e.title.includes('取る暇がありません'));
  const shareNewTrophyNames = newlyUnlocked
    .filter(t => t.id !== trophy.id && t.name !== trophy.name)
    .map(t => t.name);
  lastResultShareData = {
    trophyName: trophy.name,
    modeLabel: mode.label,
    diffLabel: diff.label,
    freightLabel: hasFreightInfo ? '貨物あり' : '貨物なし',
    finishTimeStr: formatTime(actualEndDisplayMin),
    totalEvents: sysCounts.total || ((sysCounts.vehicle || 0) + (sysCounts.line || 0) + (sysCounts.external || 0)),
    cancelled: cancelCnt,
    dinnerBusy: !!(srcStats.dinnerBusy || dinnerBusyFromEvents),
    newTrophyNames: shareNewTrophyNames,
  };
  const copyBtn = document.getElementById('btn-res-sns-copy');
  if (copyBtn) copyBtn.textContent = 'SNSコピー';

  document.getElementById('modal-result').classList.add('show');
  if (playSe && typeof window.playSe === 'function') {
    window.playSe('milestone', 'result');
  }
}

function buildResultShareText() {
  const d = lastResultShareData;
  if (!d) return '';
  const sh = _UI_META.share || {};
  const title = sh.title || _UI_META.title || '';
  const dinnerText = d.dinnerBusy
    ? (sh.dinnerBusyText || '夕食を取る暇もありませんでした。')
    : (sh.dinnerNormalText || '夕食は普通に取れました。');
  const lines = [
    `【${title}】${d.trophyName}`,
    `${d.modeLabel}　${d.diffLabel}　${d.freightLabel}　${d.finishTimeStr}業務終了`,
    `支障${d.totalEvents}回・ウヤ${d.cancelled}本。${dinnerText}`,
  ];
  if (Array.isArray(d.newTrophyNames) && d.newTrophyNames.length > 0) {
    lines.push(`新規称号: ${d.newTrophyNames.join('／')}`);
  }
  if (sh.url) lines.push(sh.url);
  if (sh.hashtag) lines.push(sh.hashtag);
  return lines.join('\n');
}

function postResultToX() {
  const text = buildResultShareText();
  if (!text) return;
  const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  playSe('ui', 'click');
}

function copyTextWithTextareaFallback(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

function copyResultToClipboard() {
  const text = buildResultShareText();
  if (!text) return;
  const btn = document.getElementById('btn-res-sns-copy');
  const markCopied = () => {
    if (btn) {
      btn.textContent = 'コピーしました';
      if (copyBtnTimerId) clearTimeout(copyBtnTimerId);
      copyBtnTimerId = setTimeout(() => {
        copyBtnTimerId = null;
        if (btn.textContent === 'コピーしました') btn.textContent = 'SNSコピー';
      }, 1800);
    }
    playSe('decision', 'yes');
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).then(markCopied).catch(() => {
      copyTextWithTextareaFallback(text);
      markCopied();
    });
  } else {
    copyTextWithTextareaFallback(text);
    markCopied();
  }
}

function openQuitModal() {
  pauseForUtilityModalIfFirst();
  document.getElementById('modal-quit')?.classList.add('show');
}

function closeQuitModal() {
  document.getElementById('modal-quit')?.classList.remove('show');
  resumeAfterUtilityModalIfAllClosed();
}

function restartFromQuitModal() {
  document.getElementById('modal-quit')?.classList.remove('show');
  wasPausedBeforeOverlay = false;
  wasReplayPlayingBeforeOverlay = false;
  startGame();
}

function quitToStartFromModal() {
  document.getElementById('modal-quit')?.classList.remove('show');
  wasPausedBeforeOverlay = false;
  wasReplayPlayingBeforeOverlay = false;
  returnToStart();
}

// ---------------------------------------------------------------------------
// UTILITY MODALS (UNIFIED PAUSE / RESUME LIFECYCLE) & POCKET TIMETABLE
// ---------------------------------------------------------------------------
function isAnyUtilityModalOpen() {
  return UTILITY_MODAL_IDS.some(id => document.getElementById(id)?.classList.contains('show'));
}

function pauseForUtilityModalIfFirst() {
  if (isAnyUtilityModalOpen()) return;
  if (typeof game !== 'undefined' && game && game.running) {
    wasPausedBeforeOverlay = game.paused;
    game.paused = true;
  }
  if (replaySession) {
    wasReplayPlayingBeforeOverlay = !!replaySession.playing;
    replaySession.playing = false;
    updateReplayPlayBtn();
  }
}

function resumeAfterUtilityModalIfAllClosed() {
  if (isAnyUtilityModalOpen()) return;
  if (typeof game !== 'undefined' && game && game.running && !pendingDecision) {
    game.paused = wasPausedBeforeOverlay;
  }
  if (replaySession && wasReplayPlayingBeforeOverlay) {
    replaySession.playing = true;
    replaySession.lastTs = performance.now();
    updateReplayPlayBtn();
  }
  wasReplayPlayingBeforeOverlay = false;
}

function openAboutModal() {
  pauseForUtilityModalIfFirst();
  const verEl = document.getElementById('about-version');
  if (verEl && typeof APP_VERSION !== 'undefined') verEl.textContent = APP_VERSION;
  applyDispatcherProfileToUi();
  document.getElementById('modal-about')?.classList.add('show');
  playSe('ui', 'click');
}

function closeAboutModal() {
  document.getElementById('modal-about')?.classList.remove('show');
  resumeAfterUtilityModalIfAllClosed();
  playSe('ui', 'soft');
}

function openTimetableModal(stId = null, dirId = null) {
  pauseForUtilityModalIfFirst();
  if (stId) {
    const group = POCKET_TIMETABLE_STATIONS.find(g => g.id === stId);
    if (group) {
      ttStationId = group.id;
      ttDirId = (dirId && group.dirs.some(d => d.id === dirId)) ? dirId : group.dirs[0].id;
    }
  }
  renderPocketTimetable();
  document.getElementById('modal-timetable')?.classList.add('show');
  syncBgmDuckState();
  playSe('ui', 'click');
}

function closeTimetableModal() {
  document.getElementById('modal-routemap')?.classList.remove('show');
  document.getElementById('modal-timetable')?.classList.remove('show');
  syncBgmDuckState();
  resumeAfterUtilityModalIfAllClosed();
}

/**
 * 旅客案内様式のシンプル路線図 SVG を生成する（データ駆動）
 */
function renderPassengerRouteMap() {
  const host = document.getElementById('rm-map-canvas');
  if (!host || !LINES || !STATIONS_BY_ID) return;
  if (host.firstChild !== null) return;
  const scNet = (_UI_SC && _UI_SC.network) || {};
  const rm = scNet.routeMap;
  if (!rm || !LINES[rm.mainLineId]) return;

  const mainIds = LINES[rm.mainLineId].stations;
  const startX = rm.startX;
  const stepX = rm.stepX;
  const xOfMain = (i) => +(startX + i * stepX).toFixed(1);
  const yRap = rm.rapidY;
  const yLoc = rm.localY;
  const cRap = TRAIN_TYPES.rapid ? TRAIN_TYPES.rapid.color : '#ef4444';
  const cLoc = TRAIN_TYPES.local ? TRAIN_TYPES.local.color : '#0284c7';
  const emphasisSet = new Set(Array.isArray(rm.emphasisStations) ? rm.emphasisStations : []);

  const br = rm.branch && LINES[rm.branch.lineId] ? rm.branch : null;
  const branchIds = br ? LINES[br.lineId].stations.slice(1) : [];
  const cBr = br ? (LINES[br.lineId].trainColor || '#059669') : '#059669';
  const joinStId = br ? br.joinStationId : null;
  const joinIdx = joinStId ? mainIds.indexOf(joinStId) : -1;
  const xJoin = joinIdx >= 0 ? xOfMain(joinIdx) : 0;
  const yBranch = br ? br.y : 90;
  const yJoin = br ? br.joinY : 152;
  const branchStartX = br ? br.startX : 0;
  const branchEndX = xOfMain(mainIds.length - 1);
  const branchStep = (branchEndX - branchStartX) / Math.max(1, branchIds.length - 1);
  const xOfBranch = (j) => +(branchStartX + j * branchStep).toFixed(1);
  const keyBranchSet = new Set(br && Array.isArray(br.keyStations) ? br.keyStations : []);
  const nameStartY = rm.stationNameStartY !== undefined ? rm.stationNameStartY : 228;

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rm.width} ${rm.height}" role="img" aria-label="${escapeHtml(rm.ariaLabel || '')}">`);
  parts.push(`<rect x="0" y="0" width="${rm.width}" height="${rm.height}" fill="#ffffff"/>`);

  // 他エリア直通案内
  if (rm.externalArrow) {
    const ea = rm.externalArrow;
    parts.push(`<line x1="${ea.x1}" y1="${yRap}" x2="${xOfMain(0)}" y2="${yRap}" stroke="${cRap}" stroke-width="4.5"/>`);
    parts.push(`<polygon points="${ea.polyPoints[0]},${yRap} ${ea.polyPoints[1]},${yRap - 5} ${ea.polyPoints[1]},${yRap + 5}" fill="${cRap}"/>`);
    (ea.lines || []).forEach((ln, idx) => {
      const ly = idx === 0 ? (yRap - 1) : (yRap + 10 + (idx - 1) * 11);
      parts.push(`<text x="${ea.textX}" y="${ly}" text-anchor="end" font-size="9" font-weight="800" fill="#475569">${ln}</text>`);
    });
  }

  // 路線名見出しラベル
  if (rm.mainBadge) {
    const mb = rm.mainBadge;
    parts.push(`<rect x="${mb.x}" y="${mb.y}" width="${mb.w}" height="${mb.h}" rx="4" fill="${mb.fill}"/>`);
    parts.push(`<text x="${mb.x + mb.w / 2}" y="${mb.y + mb.h - 6}" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">${mb.label}</text>`);
  }
  if (br && br.badge) {
    const bb = br.badge;
    parts.push(`<rect x="${bb.x}" y="${bb.y}" width="${bb.w}" height="${bb.h}" rx="4" fill="${cBr}"/>`);
    parts.push(`<text x="${bb.x + bb.w / 2}" y="${bb.y + bb.h - 6}" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">${bb.label}</text>`);
  }
  if (br && br.note) {
    parts.push(`<text x="${br.note.x}" y="${br.note.y}" text-anchor="end" font-size="9.5" font-weight="800" fill="${br.note.fill}">${br.note.text}</text>`);
  }

  // 幹線トラック（快速・各停のみ・特急非表示）
  const xEnd = xOfMain(mainIds.length - 1);
  parts.push(`<line x1="${xOfMain(0)}" y1="${yRap}" x2="${xEnd}" y2="${yRap}" stroke="${cRap}" stroke-width="5" stroke-linecap="round"/>`);
  parts.push(`<line x1="${xOfMain(0)}" y1="${yLoc}" x2="${xEnd}" y2="${yLoc}" stroke="${cLoc}" stroke-width="5" stroke-linecap="round"/>`);

  // 支線分岐トラック
  if (br && joinIdx >= 0) {
    const rad = br.curveRadius || 26;
    parts.push(`<path d="M ${xJoin} ${yJoin} L ${xJoin} ${yBranch + rad} Q ${xJoin} ${yBranch} ${xJoin + rad} ${yBranch} L ${branchEndX} ${yBranch}" fill="none" stroke="${cBr}" stroke-width="5" stroke-linecap="round"/>`);
  }

  // 本線駅の停車丸・カプセル・縦書き駅名
  mainIds.forEach((stId, i) => {
    const st = STATIONS_BY_ID[stId];
    if (!st) return;
    const x = xOfMain(i);
    const stops = st.stopClasses || [];
    const hasRap = stops.includes('rapid');
    const isHub = !!(br && stId === joinStId);
    const isMajor = st.tier === 'major' || emphasisSet.has(stId);

    if (hasRap || isHub) {
      const topY = isHub ? yJoin - 7 : yRap - 7;
      const botY = yLoc + 7;
      parts.push(`<rect x="${x - 7}" y="${topY}" width="14" height="${botY - topY}" rx="7" fill="#ffffff" stroke="${isHub ? cBr : '#94a3b8'}" stroke-width="${isHub ? 2 : 1.3}"/>`);
    }

    if (isHub) {
      parts.push(`<circle cx="${x}" cy="${yJoin}" r="4.8" fill="#ffffff" stroke="${cBr}" stroke-width="2.5"/>`);
    }
    if (hasRap) {
      parts.push(`<circle cx="${x}" cy="${yRap}" r="4.8" fill="#ffffff" stroke="${cRap}" stroke-width="2.5"/>`);
    }
    parts.push(`<circle cx="${x}" cy="${yLoc}" r="4.8" fill="#ffffff" stroke="${cLoc}" stroke-width="2.5"/>`);

    // 縦書き駅名
    const chars = Array.from(st.name);
    const nameCol = isMajor ? '#0f172a' : (hasRap ? '#1e293b' : '#475569');
    const nameWt = isMajor ? '900' : (hasRap ? '800' : '600');
    const nameSz = isMajor ? '12.5' : '11.5';
    chars.forEach((ch, ci) => {
      parts.push(`<text x="${x}" y="${nameStartY + ci * 14.5}" text-anchor="middle" font-size="${nameSz}" font-weight="${nameWt}" fill="${nameCol}">${ch}</text>`);
    });
    if (isHub && br.transferLabel) {
      const ty = nameStartY + chars.length * 14.5 + 2;
      if (ty <= rm.height - 8) {
        parts.push(`<text x="${x}" y="${ty}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${cBr}">${br.transferLabel}</text>`);
      }
    }
  });

  // 支線駅の停車丸・上側縦書き駅名
  branchIds.forEach((stId, j) => {
    const st = STATIONS_BY_ID[stId];
    if (!st) return;
    const x = xOfBranch(j);
    const isKeyBranch = keyBranchSet.has(stId);
    parts.push(`<circle cx="${x}" cy="${yBranch}" r="4.8" fill="#ffffff" stroke="${cBr}" stroke-width="2.5"/>`);

    const chars = Array.from(st.name);
    const baseBottomY = yBranch - 17;
    const nameWt = isKeyBranch ? '900' : '700';
    const nameCol = isKeyBranch ? '#064e3b' : '#1e293b';
    chars.forEach((ch, ci) => {
      const cy = baseBottomY - (chars.length - 1 - ci) * 14;
      parts.push(`<text x="${x}" y="${cy}" text-anchor="middle" font-size="11.5" font-weight="${nameWt}" fill="${nameCol}">${ch}</text>`);
    });
  });

  parts.push('</svg>');
  host.innerHTML = parts.join('');
}

function openRouteMapModal() {
  pauseForUtilityModalIfFirst();
  renderPassengerRouteMap();
  document.getElementById('modal-routemap')?.classList.add('show');
  syncBgmDuckState();
  playSe('ui', 'click');
}

function closeRouteMapModal() {
  document.getElementById('modal-routemap')?.classList.remove('show');
  syncBgmDuckState();
  resumeAfterUtilityModalIfAllClosed();
}

function selectTimetableStation(stId) {
  const group = POCKET_TIMETABLE_STATIONS.find(g => g.id === stId);
  if (!group) return;
  ttStationId = group.id;
  if (!group.dirs.some(d => d.id === ttDirId)) {
    ttDirId = group.dirs[0].id;
  }
  renderPocketTimetable();
  playSe('ui', 'soft');
}

function selectTimetableDir(dirId) {
  ttDirId = dirId;
  renderPocketTimetable();
  playSe('ui', 'soft');
}

function toggleTimetableIncludeExtra(checked) {
  ttIncludeExtra = !!checked;
  renderPocketTimetable();
  playSe('ui', 'toggle', { on: !!checked });
}

function formatPocketTypeFull(entry) {
  if (entry.isDetourExpress) return '迂回特急';
  if (entry.isDeadhead) return '回送';
  if (entry.isFreight) return '貨物';
  if (entry.isThrough) return `支線直通（${entry.typeName}）`;
  if (entry.isBranch) return `支線（${entry.typeName}）`;
  return entry.typeName;
}

function getPocketTone(entry) {
  if (entry.isDetourExpress) return 'express';
  if (entry.isDeadhead) return 'deadhead';
  if (entry.isFreight) return 'freight';
  if (entry.isThrough || entry.isBranch) return 'branch';
  return entry.typeId || 'local';
}

function getPocketToneColorVar(entry) {
  return `var(--tt-${getPocketTone(entry)})`;
}

function renderPocketTimetable() {
  const { group, dirCfg, byHour, totalCount } = getPocketTimetableRows(ttStationId, ttDirId, { includeExtra: ttIncludeExtra });
  ttStationId = group.id;
  ttDirId = dirCfg.id;

  const modalEl = document.getElementById('modal-timetable');
  if (modalEl) {
    modalEl.classList.toggle('tt-show-extra', ttIncludeExtra);
    const hasDetour = byHour.some(row => row.trains.some(e => e.isDetourExpress));
    modalEl.classList.toggle('tt-show-detour', hasDetour);
  }
  const extraCb = document.getElementById('tt-include-extra');
  if (extraCb) {
    extraCb.checked = ttIncludeExtra;
  }

  const stTabsEl = document.getElementById('tt-station-tabs');
  if (stTabsEl) {
    stTabsEl.innerHTML = POCKET_TIMETABLE_STATIONS.map(g =>
      `<button type="button" class="tt-st-tab ${g.id === ttStationId ? 'active' : ''}" role="tab" aria-selected="${g.id === ttStationId}" onclick="selectTimetableStation('${g.id}')">${g.name}</button>`
    ).join('');
  }

  const dirTabsEl = document.getElementById('tt-dir-tabs');
  if (dirTabsEl) {
    dirTabsEl.innerHTML = group.dirs.map(d =>
      `<button type="button" class="tt-dir-tab ${d.id === ttDirId ? 'active' : ''}" role="tab" aria-selected="${d.id === ttDirId}" onclick="selectTimetableDir('${d.id}')">${d.label}</button>`
    ).join('');
  }

  const subEl = document.getElementById('tt-sub');
  if (subEl) {
    const modeNote = ttIncludeExtra ? '・回送/貨物/当駅止まり含' : '';
    subEl.textContent = `${group.name}駅 ${dirCfg.label}（定時運行時${modeNote}・計${totalCount}本）`;
  }

  // 仕様：偶数時(白)・奇数時(薄青)の交互地色、時刻囲い枠なし、列車番号非表示、本線標準行先は無印
  ttCurrentEntries = [];
  const gridEl = document.getElementById('tt-grid');
  if (gridEl) {
    gridEl.innerHTML = byHour.map(row => {
      const parityCls = (row.hour % 2 === 1) ? 'is-odd' : 'is-even';
      const cells = row.trains.length === 0
        ? '<span class="tt-empty">—</span>'
        : row.trains.map(e => {
            const idx = ttCurrentEntries.length;
            ttCurrentEntries.push(e);
            const mm = String(e.minute).padStart(2, '0');
            const tone = getPocketTone(e);
            const destSpan = e.destLabel ? `<span>${e.destLabel}</span>` : '';
            const kindMark = e.isDetourExpress
              ? '<span class="tt-chip-kind tt-chip-kind-detour">迂</span>'
              : (e.isDeadhead
                  ? '<span class="tt-chip-kind tt-chip-kind-deadhead">回</span>'
                  : (e.isFreight ? '<span class="tt-chip-kind tt-chip-kind-freight">貨</span>' : ''));
            const origMark = e.isOrigin ? '<span class="tt-chip-origin">始</span>' : '';
            const passCls = e.isPass ? ' is-pass' : '';
            const timeHtml = e.isPass
              ? `<span class="tt-chip-min">(${mm})</span><span class="tt-chip-pass">通</span>`
              : `<span class="tt-chip-min">${mm}</span>`;
            return `
              <button type="button" class="tt-chip${passCls}" data-tt-idx="${idx}" data-tone="${tone}" onclick="selectTimetableEntry(${idx})">
                <span class="tt-chip-top">${destSpan}${kindMark}${origMark}</span>
                <span class="tt-chip-bot">${timeHtml}</span>
              </button>`;
          }).join('');
      return `
        <div class="tt-row ${parityCls}">
          <div class="tt-hour">${row.hour}</div>
          <div class="tt-mins">${cells}</div>
        </div>`;
    }).join('');
  }

  const detailEl = document.getElementById('tt-detail');
  if (detailEl) {
    detailEl.textContent = '列車をタップすると種別・行先・始発区分・停車駅を表示します';
  }
}

// 仕様：列車タップ時は欄外（#tt-detail）へ列車番号を出さず、始発/直通区分および停車駅一覧を表示する
function selectTimetableEntry(idx) {
  const e = ttCurrentEntries[idx];
  if (!e) return;
  const gridEl = document.getElementById('tt-grid');
  if (gridEl) {
    const prevSel = gridEl.querySelector('.tt-chip.selected');
    if (prevSel) prevSel.classList.remove('selected');
    const nextSel = gridEl.querySelector(`.tt-chip[data-tt-idx="${idx}"]`);
    if (nextSel) nextSel.classList.add('selected');
  }
  const detailEl = document.getElementById('tt-detail');
  if (detailEl) {
    const hh = String(e.hour).padStart(2, '0');
    const mm = String(e.minute).padStart(2, '0');
    const origText = e.isOrigin ? '当駅始発' : (e.isExternalOrigin ? (e.externalOriginText || '別エリアから直通') : `${e.startName}始発`);
    const isNonPax = !!(e.isDeadhead || e.isFreight || e.isDetourExpress);
    const nonPaxKindLabel = e.isDetourExpress ? '強風に伴う迂回通過運転' : (e.isDeadhead ? '回送列車' : '貨物列車');
    if (e.isTerminus) {
      const termNote = isNonPax ? `当駅止まり・${origText}` : '当駅止まり';
      const subHtml = isNonPax ? `<div class="tt-detail-stops">${nonPaxKindLabel}（ご乗車いただけません）</div>` : '';
      detailEl.innerHTML = `<div><strong style="color:${getPocketToneColorVar(e)}">${hh}:${mm}着 ${formatPocketTypeFull(e)}</strong>（${termNote}）</div>${subHtml}`;
    } else if (e.isPass) {
      let passNote = `通過・${origText}`;
      if (e.passDepTime !== null && e.passDepTime !== undefined) {
        const depTotal = Math.round(e.passDepTime);
        const dH = String(Math.floor(depTotal / 60)).padStart(2, '0');
        const dM = String(depTotal % 60).padStart(2, '0');
        passNote = `運転停車 ${hh}:${mm}着・${dH}:${dM}発／${origText}`;
      }
      const headHtml = `<div><strong style="color:${getPocketToneColorVar(e)}">${hh}:${mm}通 ${formatPocketTypeFull(e)}・${e.dest}行</strong>（${passNote}）</div>`;
      const subHtml = `<div class="tt-detail-stops">${nonPaxKindLabel}（当駅通過・ご乗車いただけません）</div>`;
      detailEl.innerHTML = `${headHtml}${subHtml}`;
    } else if (isNonPax) {
      const headHtml = `<div><strong style="color:${getPocketToneColorVar(e)}">${hh}:${mm}発 ${formatPocketTypeFull(e)}・${e.dest}行</strong>（${origText}）</div>`;
      const subHtml = `<div class="tt-detail-stops">${nonPaxKindLabel}（ご乗車いただけません）</div>`;
      detailEl.innerHTML = `${headHtml}${subHtml}`;
    } else {
      const headHtml = `<div><strong style="color:${getPocketToneColorVar(e)}">${hh}:${mm}発 ${formatPocketTypeFull(e)}・${e.dest}行</strong>（${origText}）</div>`;
      const stopsBody = e.stopSummary || ((e.stopNames && e.stopNames.length > 0) ? e.stopNames.join('・') : '');
      const stopsText = stopsBody ? `停車駅：${stopsBody}` : '';
      const stopsHtml = stopsText ? `<div class="tt-detail-stops">${stopsText}</div>` : '';
      detailEl.innerHTML = `${headHtml}${stopsHtml}`;
    }
  }
  playSe('ui', 'soft');
}

// ---------------------------------------------------------------------------
// ISOLATED HELP MODAL (指令ガイド専用) & DAILY REPORT / TROPHY MODAL (業務日報・称号図鑑)
// ---------------------------------------------------------------------------
function openHelp() {
  pauseForUtilityModalIfFirst();
  renderHelpGuideBody();
  document.getElementById('modal-help')?.classList.add('show');
}

function closeHelp() {
  document.getElementById('modal-help')?.classList.remove('show');
  resumeAfterUtilityModalIfAllClosed();
}

function renderHelpGuideBody() {
  const body = document.getElementById('help-body');
  if (!body || body.firstChild !== null) return;
  body.innerHTML = _UI_TEXTS.helpGuideHtml || '';
}

function openReportModal(tab = 'report') {
  pauseForUtilityModalIfFirst();
  switchReportTab(tab);
  document.getElementById('modal-report')?.classList.add('show');
}

function closeReportModal() {
  closeReportResetConfirm();
  document.getElementById('modal-report')?.classList.remove('show');
  resumeAfterUtilityModalIfAllClosed();
}

function openReportResetConfirm(target) {
  const normalized = target === 'trophy' ? 'trophy' : 'report';
  pendingReportResetTarget = normalized;
  const label = normalized === 'trophy' ? '称号図鑑' : '業務日報';
  const titleEl = document.getElementById('reset-confirm-title');
  const msgEl = document.getElementById('reset-confirm-msg');
  if (titleEl) titleEl.textContent = `${label}をリセット`;
  if (msgEl) msgEl.textContent = `${label}をリセットしますか？この操作は取り消せません。`;
  document.getElementById('modal-report-reset-confirm')?.classList.add('show');
}

function closeReportResetConfirm() {
  pendingReportResetTarget = null;
  document.getElementById('modal-report-reset-confirm')?.classList.remove('show');
}

function confirmReportReset() {
  const target = pendingReportResetTarget;
  closeReportResetConfirm();
  if (target === 'report') {
    if (typeof resetDailyReportData === 'function') resetDailyReportData();
    switchReportTab('report');
    playSe('decision', 'no');
  } else if (target === 'trophy') {
    if (typeof resetUnlockedTrophies === 'function') resetUnlockedTrophies();
    switchReportTab('trophy');
    playSe('decision', 'no');
  }
}

function setReportFilterMode(modeId) {
  reportFilterMode = modeId || 'all';
  switchReportTab('report');
}

function setReportFilterDiff(diffId) {
  reportFilterDiff = diffId || 'all';
  switchReportTab('report');
}

function setReportFilterFreight(freightId) {
  reportFilterFreight = freightId || 'all';
  switchReportTab('report');
}

function switchReportTab(tab) {
  const activeTab = (tab === 'trophy') ? 'trophy' : 'report';
  ['report', 'trophy'].forEach(t => {
    document.getElementById(`rtab-${t}`)?.classList.toggle('active', t === activeTab);
  });
  const body = document.getElementById('report-body');
  if (!body) return;

  if (activeTab === 'report') {
    const data = typeof loadDailyReportData === 'function' ? loadDailyReportData() : { byCombo: {} };
    const modeChoices = [
      { id: 'all', label: 'すべて' },
      { id: 'split', label: '手軽に' },
      { id: 'continuous', label: 'ガッツリ' },
    ];
    const diffChoices = [
      { id: 'all', label: 'すべて' },
      ...Object.values(DIFFICULTIES).map(d => ({ id: d.id, label: d.label })),
    ];
    const freightChoices = [
      { id: 'all', label: 'すべて' },
      { id: 'freight', label: '貨物列車あり' },
      { id: 'nofreight', label: '貨物列車なし' },
    ];

    let totalPlays = 0;
    let totalCancelled = 0;
    let totalFreightHold = 0;
    let totalDetourExpress = 0;
    const aggEvents = {};
    for (const [key, rec] of Object.entries(data.byCombo || {})) {
      if (!rec || typeof rec !== 'object') continue;
      const [mId, dId, fId] = key.split(':');
      const normFId = fId || 'nofreight';
      if (reportFilterMode !== 'all' && mId !== reportFilterMode) continue;
      if (reportFilterDiff !== 'all' && dId !== reportFilterDiff) continue;
      if (reportFilterFreight !== 'all' && normFId !== reportFilterFreight) continue;
      totalPlays += Number(rec.plays) || 0;
      totalCancelled += Number(rec.cancelled) || 0;
      totalFreightHold += Number(rec.freightHold) || 0;
      totalDetourExpress += Number(rec.detourExpress) || 0;
      for (const [eid, cnt] of Object.entries(rec.events || {})) {
        aggEvents[eid] = (aggEvents[eid] || 0) + (Number(cnt) || 0);
      }
    }
    const sysCounts = typeof getEventSystemCounts === 'function'
      ? getEventSystemCounts(aggEvents)
      : { vehicle: 0, line: 0, external: 0 };

    // 重複ラベル（例：他路線接続待ち2種）を合算して系統別に並べる
    const sectionHtml = EVENT_SYSTEMS.map(sys => {
      const merged = new Map();
      for (const ev of ACCIDENT_EVENTS) {
        if (!sys.categories.includes(ev.category)) continue;
        merged.set(ev.label, (merged.get(ev.label) || 0) + (aggEvents[ev.id] || 0));
      }
      const rowsHtml = Array.from(merged.entries()).map(([lbl, cnt]) => `
        <div class="report-ev-row ${cnt === 0 ? 'is-zero' : ''}">
          <span class="report-ev-name">${lbl}</span>
          <span class="report-ev-cnt">${cnt}回</span>
        </div>
      `).join('');
      return `
        <div class="report-sec">
          <div class="report-sec-head">${sys.label}<span>計 ${sysCounts[sys.id] || 0}回</span></div>
          <div class="report-ev-grid">${rowsHtml}</div>
        </div>
      `;
    }).join('');

    const filteredWaits = (data.waitRankings || []).filter(item =>
      item && Number.isFinite(Number(item.gapMin)) && Number(item.gapMin) > 0 &&
      (reportFilterMode === 'all' || item.mode === reportFilterMode) &&
      (reportFilterDiff === 'all' || item.diff === reportFilterDiff) &&
      (reportFilterFreight === 'all' || (item.freight || 'nofreight') === reportFilterFreight)
    );
    const buildLineWaitRanking = (lineKey, title) => {
      const topList = filteredWaits
        .filter(item => item.lineId === lineKey)
        .sort((a, b) => (b.gapMin - a.gapMin) || String(b.date).localeCompare(String(a.date)))
        .slice(0, 5);
      const rows = topList.length > 0
        ? topList.map((item, idx) => {
            const stLabel = item.stName || (typeof getStation === 'function' && getStation(item.stId)?.name) || item.stId || '';
            const dirLabel = item.dir === 'up' ? '上り' : '下り';
            return `
              <div class="report-wait-row">
                <span class="report-wait-rank">${idx + 1}位</span>
                <span class="report-wait-date">${escapeHtml(item.date || '--------')}</span>
                <span class="report-wait-st">${escapeHtml(stLabel)}（${dirLabel}）</span>
                <span class="report-wait-min">${Math.round(Number(item.gapMin) || 0)}分</span>
              </div>
            `;
          }).join('')
        : '<div class="report-wait-empty">該当記録なし</div>';
      return `
        <div class="report-sec report-wait-col">
          <div class="report-sec-head">${title}<span>上位5件</span></div>
          ${rows}
        </div>
      `;
    };
    const reportLines = typeof getReportLineIds === 'function' ? getReportLineIds() : Object.keys(LINES || {});
    const lineLabels = _UI_META.reportLineLabels || {};
    const waitRankSectionHtml = `
      <div class="report-wait-cols">
        ${reportLines.map(lid => {
          const lbl = lineLabels[lid] || (LINES[lid] && LINES[lid].name) || lid;
          return buildLineWaitRanking(lid, `最も電車が来なかった時間（${lbl}）`);
        }).join('')}
      </div>
    `;

    body.innerHTML = `
      <div class="report-filters">
        <div class="report-filter-row">
          <span class="report-filter-lbl">モード</span>
          <div class="report-pill-group">
            ${modeChoices.map(c => `<button type="button" class="report-filter-pill ${reportFilterMode === c.id ? 'active' : ''}" onclick="setReportFilterMode('${c.id}')">${c.label}</button>`).join('')}
          </div>
        </div>
        <div class="report-filter-row">
          <span class="report-filter-lbl">難易度</span>
          <div class="report-pill-group">
            ${diffChoices.map(c => `<button type="button" class="report-filter-pill ${reportFilterDiff === c.id ? 'active' : ''}" onclick="setReportFilterDiff('${c.id}')">${c.label}</button>`).join('')}
          </div>
        </div>
        <div class="report-filter-row">
          <span class="report-filter-lbl">貨物</span>
          <div class="report-pill-group">
            ${freightChoices.map(c => `<button type="button" class="report-filter-pill ${reportFilterFreight === c.id ? 'active' : ''}" onclick="setReportFilterFreight('${c.id}')">${c.label}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="report-kpi-grid">
        <div class="report-kpi"><span class="report-kpi-lbl">プレイ回数</span><span class="report-kpi-val">${totalPlays}回</span></div>
        <div class="report-kpi"><span class="report-kpi-lbl">車両</span><span class="report-kpi-val">${sysCounts.vehicle || 0}回</span></div>
        <div class="report-kpi"><span class="report-kpi-lbl">路線</span><span class="report-kpi-val">${sysCounts.line || 0}回</span></div>
        <div class="report-kpi"><span class="report-kpi-lbl">他線</span><span class="report-kpi-val">${sysCounts.external || 0}回</span></div>
        <div class="report-kpi"><span class="report-kpi-lbl">ウヤ</span><span class="report-kpi-val">${totalCancelled}本</span></div>
      </div>
      ${sectionHtml}
      ${reportFilterFreight !== 'nofreight' ? `
        <div class="report-sec">
          <div class="report-sec-head">貨物関連<span>計 ${totalFreightHold}回</span></div>
          <div class="report-ev-grid">
            <div class="report-ev-row ${totalFreightHold === 0 ? 'is-zero' : ''}">
              <span class="report-ev-name">貨物列車抑止</span>
              <span class="report-ev-cnt">${totalFreightHold}回</span>
            </div>
          </div>
        </div>
      ` : ''}
      ${reportFilterMode !== 'split' && reportFilterDiff !== 'peaceful' ? `
        <div class="report-sec">
          <div class="report-sec-head">臨時運行<span>計 ${totalDetourExpress}本</span></div>
          <div class="report-ev-grid">
            <div class="report-ev-row ${totalDetourExpress === 0 ? 'is-zero' : ''}">
              <span class="report-ev-name">迂回特急</span>
              <span class="report-ev-cnt">${totalDetourExpress}本</span>
            </div>
          </div>
        </div>
      ` : ''}
      ${waitRankSectionHtml}
      <div class="report-reset-wrap">
        <button type="button" class="report-reset-btn" id="btn-reset-daily-report" onclick="openReportResetConfirm('report')">業務日報をリセット</button>
      </div>
    `;
  } else {
    const unlocked = getUnlockedTrophies();
    const unlockedSet = new Set(unlocked);
    const categoriesHtml = TROPHY_CATEGORIES.map(cat => {
      const items = TROPHIES
        .filter(t => t.cat === cat.id)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      const catUnlocked = items.filter(t => unlockedSet.has(t.id)).length;
      const rowsHtml = items.map((t, idx) => {
        const ok = unlockedSet.has(t.id);
        const code = `${cat.code}-${String(idx + 1).padStart(2, '0')}`;
        const modeTag = t.continuousOnly ? ' <span class="trophy-mode-tag">[ガッツリ限定]</span>' : '';
        return `<div class="help-item trophy-item ${ok ? 'is-unlocked' : 'is-locked'}"><h4><span class="trophy-code">${code}</span>${ok ? '🏆 ' + escapeHtml(t.name) : '🔒 ？？？'}${modeTag}</h4><div>${escapeHtml(t.desc)}</div></div>`;
      }).join('');
      return `
        <div class="trophy-cat-sec">
          <div class="trophy-cat-head"><span>${escapeHtml(cat.label)}</span><span>${catUnlocked} / ${items.length}</span></div>
          ${rowsHtml}
        </div>
      `;
    }).join('');
    body.innerHTML = `<div class="trophy-summary-bar">獲得済み：${unlockedSet.size} / ${TROPHIES.length}</div>` +
      categoriesHtml +
      `<div class="report-reset-wrap">
        <button type="button" class="report-reset-btn" id="btn-reset-trophies" onclick="openReportResetConfirm('trophy')">称号図鑑をリセット</button>
      </div>`;
  }
}

// ---------------------------------------------------------------------------
// POST-RUN REPLAY PLAYER (SCRUBBING, EVENT TIMELINE & SMOOTH INTERPOLATION)
// ---------------------------------------------------------------------------
const REPLAY_KIND_LABELS = {
  decision: '判断',
  disruption: '支障',
  incident: '車障',
  external_delay: '流入',
  origin_wait: '接続',
  cancellation: '運休',
  phase: '時刻',
};

const REPLAY_FILTER_DEFS = [
  { id: 'all', label: 'すべて', dot: null },
  { id: 'decision', label: '判断', dot: '#38bdf8' },
  { id: 'disruption', label: '支障', dot: '#ef4444' },
  { id: 'incident', label: '車障', dot: '#f59e0b' },
  { id: 'external_delay', label: '流入', dot: '#f59e0b' },
  { id: 'origin_wait', label: '接続', dot: '#f59e0b' },
  { id: 'cancellation', label: '運休', dot: '#f43f5e' },
  { id: 'phase', label: '時刻', dot: '#10b981' },
];

let replayEventFilter = 'all';

function setReplayEventFilter(kind = 'all') {
  const valid = REPLAY_FILTER_DEFS.some(f => f.id === kind);
  replayEventFilter = valid ? kind : 'all';
  applyReplayEventFilter();
}

function applyReplayEventFilter() {
  const paneEl = document.getElementById('replay-events-pane');
  const filterBar = document.getElementById('replay-filter-bar');
  if (filterBar) {
    filterBar.querySelectorAll('.replay-filter-btn').forEach(btn => {
      const act = btn.dataset.rfilter === replayEventFilter;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
    });
  }
  let shownCount = 0;
  document.querySelectorAll('#replay-event-list .replay-event-item').forEach(item => {
    const k = item.dataset.revKind || '';
    const match = replayEventFilter === 'all' || k === replayEventFilter;
    item.classList.toggle('is-hidden', !match);
    if (match) shownCount++;
  });
  document.querySelectorAll('#replay-markers .replay-marker-pin').forEach(pin => {
    const k = pin.dataset.revKind || '';
    const match = replayEventFilter === 'all' || k === replayEventFilter;
    pin.classList.toggle('is-dimmed', !match);
  });
  if (paneEl) {
    paneEl.classList.toggle('is-empty', shownCount === 0);
  }
}

function findReplayBracketingFrames(frames, cursor) {
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].orderMin <= cursor) lo = mid;
    else hi = mid - 1;
  }
  const f0 = frames[lo];
  const f1 = (lo + 1 < frames.length) ? frames[lo + 1] : null;
  let frac = 0;
  if (f1 && f1.phaseIdx === f0.phaseIdx) {
    const span = f1.orderMin - f0.orderMin;
    if (span > 1e-6) frac = Math.max(0, Math.min(1, (cursor - f0.orderMin) / span));
  }
  return { f0, f1, frac, index: lo };
}

const replayInterpF1Map = new Map();

function findLastIndexByOrderMin(arr, maxOrderMin) {
  if (!arr || arr.length === 0) return -1;
  let lo = 0;
  let hi = arr.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((arr[mid].orderMin || 0) <= maxOrderMin) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function interpolateReplayFrame(f0, f1, frac) {
  if (!f1 || f0.phaseIdx !== f1.phaseIdx || frac <= 0.001) return f0;
  replayInterpF1Map.clear();
  for (const tr of f1.trains) replayInterpF1Map.set(tr.id, tr);

  const interpTrains = f0.trains.map(tr0 => {
    const tr1 = replayInterpF1Map.get(tr0.id);
    if (!tr1 || tr0.isPocket || tr1.isPocket || tr0.isJunctionWarp || tr1.isJunctionWarp) return tr0;
    if (Math.abs(tr1.x - tr0.x) > 180 || Math.abs(tr1.y - tr0.y) > 30) return tr0;
    return {
      ...tr0,
      x: tr0.x + (tr1.x - tr0.x) * frac,
      y: tr0.y + (tr1.y - tr0.y) * frac,
    };
  });

  return {
    ...f0,
    simMin: f0.simMin + (f1.simMin - f0.simMin) * frac,
    trains: interpTrains,
  };
}

function sanitizeReplayKind(kind) {
  return (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(REPLAY_KIND_LABELS, kind))
    ? kind
    : 'phase';
}

function buildReplayTimelineDom(data, maxOrder) {
  const markersEl = document.getElementById('replay-markers');
  const filterBar = document.getElementById('replay-filter-bar');
  const listEl = document.getElementById('replay-event-list');
  const statsEl = document.getElementById('replay-stats-bar');
  const paneEl = document.getElementById('replay-events-pane');
  const scrubber = document.getElementById('replay-scrubber');
  const events = data.events || [];
  const safeMax = Math.max(0.01, maxOrder);
  replayEventFilter = 'all';

  if (scrubber) {
    scrubber.max = String(maxOrder);
    scrubber.value = '0';
  }

  if (markersEl) {
    markersEl.innerHTML = events.map(ev => {
      const kind = sanitizeReplayKind(ev.kind);
      const pct = Math.max(0, Math.min(100, ((Number(ev.orderMin) || 0) / safeMax) * 100));
      return `<span class="replay-marker-pin kind-${kind}" data-rev-kind="${kind}" style="left:${pct.toFixed(2)}%;"></span>`;
    }).join('');
  }

  if (filterBar) {
    const counts = { all: events.length };
    for (const ev of events) {
      const kind = sanitizeReplayKind(ev.kind);
      counts[kind] = (counts[kind] || 0) + 1;
    }
    filterBar.innerHTML = REPLAY_FILTER_DEFS.map(def => {
      const cnt = counts[def.id] || 0;
      const dotHtml = def.dot ? `<span class="replay-filter-dot" style="background:${def.dot}"></span>` : '';
      return `<button type="button" class="replay-filter-btn${def.id === 'all' ? ' active' : ''}" data-rfilter="${def.id}" role="tab" aria-selected="${def.id === 'all' ? 'true' : 'false'}" onclick="setReplayEventFilter('${def.id}')">${dotHtml}<span>${def.label}</span><span class="replay-filter-cnt">${cnt}</span></button>`;
    }).join('');
  }

  if (listEl) {
    listEl.innerHTML = events.map((ev, idx) => {
      const kind = sanitizeReplayKind(ev.kind);
      const tag = REPLAY_KIND_LABELS[kind] || '記録';
      return `
        <button type="button" class="replay-event-item" data-rev-idx="${idx}" data-rev-kind="${kind}" onclick="selectReplayEvent(${idx})">
          <span class="replay-ev-time">${escapeHtml(ev.time)}</span>
          <span class="replay-ev-tag kind-${kind}">${escapeHtml(tag)}</span>
          <span class="replay-ev-text">${escapeHtml(ev.title)}</span>
        </button>
      `;
    }).join('');
  }
  if (paneEl) {
    paneEl.classList.toggle('is-empty', events.length === 0);
  }
  if (replaySession) {
    replaySession.eventItemEls = listEl ? Array.from(listEl.children) : [];
    replaySession.scrubberEl = scrubber;
    replaySession.timeLabelEl = document.getElementById('replay-time-label');
    replaySession.radioBoxEl = document.getElementById('replay-radio-box');
    replaySession.lastRadioEndIdx = -2;
    replaySession.lastTimeText = null;
    replaySession.lastView = null;
  }

  if (statsEl) {
    const decCnt = events.filter(e => e.kind === 'decision').length;
    const sysCounts = getEventSystemCounts(data.stats && data.stats.eventCounts);
    const cancelCnt = (data.stats && data.stats.cancelledCount) || 0;
    statsEl.textContent = `最終遅延 ${Math.round(data.cumDelay || 0)}分 / ウヤ ${cancelCnt}本 / 判断 ${decCnt}回 / 支障 ${sysCounts.total}件`;
  }
}

function renderReplayAtCursor(preBracket = null) {
  if (!replaySession || !replaySession.data) return;
  const { data, cursor } = replaySession;
  const frames = data.frames;
  if (!frames || frames.length === 0) return;

  const { f0, f1, frac } = preBracket || findReplayBracketingFrames(frames, cursor);
  const view = interpolateReplayFrame(f0, f1, frac);
  replaySession.lastView = view;
  renderBoardView(view, getBoardTheme(), false);

  renderHudSnapshot({
    simMin: view.simMin,
    mode: data.mode,
    difficulty: data.difficulty,
    cumDelay: view.cumDelay,
    sysCounts: view.sysCounts,
    cancelledCount: view.cancelledCount || 0,
    freightDelay: data.freightEnabled ? (view.freightDelay || 0) : null,
    freightEnabled: !!data.freightEnabled,
    isThunder: !!data.isCursedEx,
  });

  const scrubber = replaySession.scrubberEl || (replaySession.scrubberEl = document.getElementById('replay-scrubber'));
  if (scrubber) {
    scrubber.value = String(cursor);
  }
  const lastFrame = frames[frames.length - 1];
  const timeText = `${formatTime(view.simMin)} / ${formatTime(lastFrame.simMin)}`;
  if (timeText !== replaySession.lastTimeText) {
    replaySession.lastTimeText = timeText;
    const timeLbl = replaySession.timeLabelEl || (replaySession.timeLabelEl = document.getElementById('replay-time-label'));
    if (timeLbl) timeLbl.textContent = timeText;
  }

  const rBox = replaySession.radioBoxEl || (replaySession.radioBoxEl = document.getElementById('replay-radio-box'));
  if (rBox) {
    const history = data.radioHistory || [];
    const endIdx = findLastIndexByOrderMin(history, cursor + 1e-4);
    if (endIdx !== replaySession.lastRadioEndIdx) {
      replaySession.lastRadioEndIdx = endIdx;
      if (endIdx >= 0) {
        const startIdx = Math.max(0, endIdx - 2);
        const parts = [];
        for (let i = endIdx; i >= startIdx; i--) {
          parts.push(renderRadioLineHtml(history[i]));
        }
        rBox.innerHTML = parts.join('');
      } else {
        rBox.innerHTML = '<div class="radio-line"><span class="radio-time">--:--</span><span>リプレイ開始</span></div>';
      }
    }
  }

  const events = data.events || [];
  const activeEvIdx = findLastIndexByOrderMin(events, cursor + 0.05);
  if (activeEvIdx !== replaySession.lastActiveEvIdx) {
    const prevIdx = replaySession.lastActiveEvIdx;
    replaySession.lastActiveEvIdx = activeEvIdx;
    const items = replaySession.eventItemEls || [];
    if (prevIdx >= 0 && items[prevIdx]) {
      items[prevIdx].classList.remove('active');
    }
    const nextBtn = activeEvIdx >= 0 ? items[activeEvIdx] : null;
    if (nextBtn) {
      nextBtn.classList.add('active');
      if (!nextBtn.classList.contains('is-hidden')) {
        const listEl = nextBtn.parentElement;
        if (listEl) {
          const itemTop = nextBtn.offsetTop - listEl.offsetTop;
          const itemBottom = itemTop + nextBtn.offsetHeight;
          const viewTop = listEl.scrollTop;
          const viewBottom = viewTop + listEl.clientHeight;
          if (itemTop < viewTop) listEl.scrollTop = itemTop;
          else if (itemBottom > viewBottom) listEl.scrollTop = itemBottom - listEl.clientHeight;
        }
      }
    }
  }
}

function updateReplayPlayBtn() {
  const btn = document.getElementById('replay-play-btn');
  if (!btn || !replaySession) return;
  btn.textContent = replaySession.playing ? '一時停止' : '再生';
}

function setReplaySpeed(spd) {
  const valid = [1, 2, 4, 8, 16].includes(spd) ? spd : 4;
  if (replaySession) replaySession.speed = valid;
  document.querySelectorAll('.replay-spd-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.rspd) === valid);
  });
}

function toggleReplayPlay() {
  if (!replaySession) return;
  if (!replaySession.playing && replaySession.cursor >= replaySession.maxOrder - 1e-4) {
    replaySession.cursor = 0;
  }
  replaySession.playing = !replaySession.playing;
  replaySession.lastTs = performance.now();
  updateReplayPlayBtn();
  renderReplayAtCursor();
}

function scrubReplay(val) {
  if (!replaySession) return;
  replaySession.cursor = Math.max(0, Math.min(replaySession.maxOrder, val));
  renderReplayAtCursor();
}

function selectReplayEvent(evIdx) {
  if (!replaySession || !replaySession.data) return;
  const ev = replaySession.data.events[evIdx];
  if (!ev) return;
  replaySession.cursor = Math.max(0, Math.min(replaySession.maxOrder, ev.orderMin));
  renderReplayAtCursor();
}

function jumpReplayEvent(dir) {
  if (!replaySession || !replaySession.data) return;
  const allEvents = replaySession.data.events || [];
  if (allEvents.length === 0) return;
  const matching = allEvents
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => replayEventFilter === 'all' || ev.kind === replayEventFilter);
  const pool = matching.length > 0 ? matching : allEvents.map((ev, idx) => ({ ev, idx }));
  const cur = replaySession.cursor;
  let targetIdx = pool[0].idx;
  if (dir > 0) {
    const found = pool.find(({ ev }) => ev.orderMin > cur + 0.1);
    targetIdx = found ? found.idx : pool[pool.length - 1].idx;
  } else {
    targetIdx = pool[0].idx;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (pool[i].ev.orderMin < cur - 0.1) {
        targetIdx = pool[i].idx;
        break;
      }
    }
  }
  selectReplayEvent(targetIdx);
}

function replayLoop(ts) {
  if (!replaySession || !replaySession.data) return;
  const rawDt = replaySession.lastTs > 0 ? Math.min(0.1, (ts - replaySession.lastTs) / 1000) : 0;
  const blinkChanged = (typeof advanceHoldBubbleBlink === 'function')
    ? advanceHoldBubbleBlink(rawDt, 1)
    : false;
  if (replaySession.playing) {
    const frames = replaySession.data.frames;
    const prevBracket = findReplayBracketingFrames(frames, replaySession.cursor);
    const band = getTimeBandAt(prevBracket.f0.simMin);
    const minPerRealSec = band.minPerRealSec || 1.3333;
    const nextCursor = replaySession.cursor + rawDt * minPerRealSec * replaySession.speed;
    if (nextCursor >= replaySession.maxOrder) {
      replaySession.cursor = replaySession.maxOrder;
      replaySession.playing = false;
      updateReplayPlayBtn();
    } else {
      replaySession.cursor = nextCursor;
    }
    renderReplayAtCursor();
  } else if (blinkChanged && replaySession.lastView && (typeof hasVisibleHoldBubble !== 'function' || hasVisibleHoldBubble())) {
    renderBoardView(replaySession.lastView, getBoardTheme(), false);
  }
  replaySession.lastTs = ts;
  replaySession.rafId = requestAnimationFrame(replayLoop);
}

let replayZoomMode = 'idle'; // 'idle' | 'pick' | 'zoomed'
let replayBoardHooksAttached = false;
let replayDragPan = null;

function syncReplayZoomUi() {
  const btn = document.getElementById('replay-zoom-btn');
  const lbl = document.getElementById('replay-zoom-lbl');
  const hint = document.getElementById('replay-zoom-hint');
  const boardArea = document.getElementById('board-area');
  if (btn) {
    btn.classList.toggle('is-picking', replayZoomMode === 'pick');
    btn.classList.toggle('is-zoomed', replayZoomMode === 'zoomed');
  }
  if (lbl) {
    lbl.textContent = replayZoomMode === 'zoomed' ? '全体表示' : (replayZoomMode === 'pick' ? '場所選択' : '拡大');
  }
  if (hint) {
    hint.classList.toggle('show', replayZoomMode === 'pick');
  }
  if (boardArea) {
    boardArea.classList.toggle('is-replay-pick', replayZoomMode === 'pick');
    boardArea.classList.toggle('is-replay-zoomed', replayZoomMode === 'zoomed');
    if (replayZoomMode !== 'zoomed') boardArea.classList.remove('is-replay-panning');
  }
}

function resetReplayZoomState(animate = false) {
  replayZoomMode = 'idle';
  replayDragPan = null;
  if (animate && typeof resetZoom === 'function') {
    resetZoom();
  } else if (typeof setSvgViewBoxImmediate === 'function') {
    setSvgViewBoxImmediate(BOARD_CONFIG.defaultViewBox);
  }
  syncReplayZoomUi();
}

function toggleReplayZoomTool() {
  if (!replaySession) return;
  if (replayZoomMode === 'zoomed') {
    resetReplayZoomState(true);
    playSe('ui', 'soft');
  } else if (replayZoomMode === 'pick') {
    replayZoomMode = 'idle';
    syncReplayZoomUi();
    playSe('ui', 'soft');
  } else {
    replayZoomMode = 'pick';
    syncReplayZoomUi();
    playSe('ui', 'click');
  }
}

function replayZoomAtClientPoint(clientX, clientY, zoomW = 360, zoomH = 280, animate = true) {
  if (typeof clientToSvgCoords !== 'function' || typeof zoomToSvgPoint !== 'function') return;
  const pt = clientToSvgCoords(clientX, clientY);
  zoomToSvgPoint(pt.x, pt.y, zoomW, zoomH, animate);
  replayZoomMode = 'zoomed';
  syncReplayZoomUi();
  playSe('ui', 'click');
}

function ensureReplayBoardZoomHooks() {
  if (replayBoardHooksAttached) return;
  const boardArea = document.getElementById('board-area');
  if (!boardArea) return;
  replayBoardHooksAttached = true;

  const isActiveReplayBoard = (ev) => {
    const app = document.getElementById('app');
    if (!app || !app.classList.contains('is-replay') || !replaySession) return false;
    if (ev.target && ev.target.closest && ev.target.closest('#replay-zoom-bar')) return false;
    return true;
  };

  boardArea.addEventListener('pointerdown', (ev) => {
    if (!isActiveReplayBoard(ev)) return;
    if (replayDragPan) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
    if (replayZoomMode === 'idle') return;
    replayDragPan = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      lastX: ev.clientX,
      lastY: ev.clientY,
      moved: false,
    };
    if (typeof boardArea.setPointerCapture === 'function') {
      try { boardArea.setPointerCapture(ev.pointerId); } catch (e) {}
    }
  });

  boardArea.addEventListener('pointermove', (ev) => {
    if (!replayDragPan || ev.pointerId !== replayDragPan.pointerId) return;
    const dxTotal = ev.clientX - replayDragPan.startX;
    const dyTotal = ev.clientY - replayDragPan.startY;
    if (replayZoomMode === 'zoomed') {
      if (!replayDragPan.moved && Math.hypot(dxTotal, dyTotal) >= 4) {
        replayDragPan.moved = true;
        boardArea.classList.add('is-replay-panning');
      }
      if (replayDragPan.moved && typeof panSvgViewBoxByClientDelta === 'function') {
        panSvgViewBoxByClientDelta(ev.clientX - replayDragPan.lastX, ev.clientY - replayDragPan.lastY);
      }
    } else if (Math.hypot(dxTotal, dyTotal) >= 8) {
      replayDragPan.moved = true;
    }
    replayDragPan.lastX = ev.clientX;
    replayDragPan.lastY = ev.clientY;
  });

  const finishPointer = (ev) => {
    if (!replayDragPan || ev.pointerId !== replayDragPan.pointerId) return;
    const wasMoved = replayDragPan.moved;
    replayDragPan = null;
    boardArea.classList.remove('is-replay-panning');
    if (typeof boardArea.releasePointerCapture === 'function') {
      try { boardArea.releasePointerCapture(ev.pointerId); } catch (e) {}
    }
    if (ev.type === 'pointerup' && !wasMoved && isActiveReplayBoard(ev) && (replayZoomMode === 'pick' || replayZoomMode === 'zoomed')) {
      const curW = (replayZoomMode === 'zoomed' && typeof currentViewBox !== 'undefined' && currentViewBox[2] < BOARD_CONFIG.width - 20)
        ? currentViewBox[2] : 360;
      const curH = (replayZoomMode === 'zoomed' && typeof currentViewBox !== 'undefined' && currentViewBox[3] < BOARD_CONFIG.height - 20)
        ? currentViewBox[3] : 280;
      replayZoomAtClientPoint(ev.clientX, ev.clientY, curW, curH, true);
    }
  };
  boardArea.addEventListener('pointerup', finishPointer);
  boardArea.addEventListener('pointercancel', finishPointer);

  boardArea.addEventListener('wheel', (ev) => {
    if (!isActiveReplayBoard(ev)) return;
    ev.preventDefault();
    if (typeof cancelSvgViewBoxAnim === 'function') cancelSvgViewBoxAnim();
    if (typeof clientToSvgCoords !== 'function' || typeof setSvgViewBoxImmediate !== 'function') return;
    const factor = ev.deltaY < 0 ? 0.84 : 1.19;
    const vb = (typeof currentViewBox !== 'undefined' && currentViewBox) ? currentViewBox : BOARD_CONFIG.defaultViewBox;
    const minScale = Math.max(180 / vb[2], 176 / vb[3]);
    const maxScale = Math.min(BOARD_CONFIG.width / vb[2], BOARD_CONFIG.height / vb[3]);
    const clampedFactor = Math.max(minScale, Math.min(maxScale, factor));
    const nextW = vb[2] * clampedFactor;
    const nextH = vb[3] * clampedFactor;
    if (nextW >= BOARD_CONFIG.width * 0.96 && nextH >= BOARD_CONFIG.height * 0.96) {
      resetReplayZoomState(false);
      return;
    }
    const anchor = clientToSvgCoords(ev.clientX, ev.clientY);
    const rx = (anchor.x - vb[0]) / vb[2];
    const ry = (anchor.y - vb[1]) / vb[3];
    setSvgViewBoxImmediate([
      anchor.x - rx * nextW,
      anchor.y - ry * nextH,
      nextW,
      nextH,
    ]);
    replayZoomMode = 'zoomed';
    syncReplayZoomUi();
  }, { passive: false });
}

function openReplayMode() {
  if (!lastCompletedReplay || !lastCompletedReplay.frames || lastCompletedReplay.frames.length === 0) return;
  exitReplayMode(false);
  if (typeof game !== 'undefined' && game && game.running) {
    game.running = false;
  }
  dismissDecisionModal();
  closeAllModals();
  if (typeof resetLiveZoom === 'function') resetLiveZoom(false);
  document.getElementById('app').classList.add('is-replay');
  syncLiveZoomUi();
  syncBgmDuckState();
  if (typeof playBgmForState === 'function') {
    playBgmForState('replay', lastCompletedReplay.difficulty, { fadeOutSec: 0.45, fadeInSec: 0.35 });
  }

  ensureReplayBoardZoomHooks();
  resetReplayZoomState(false);

  const frames = lastCompletedReplay.frames;
  const maxOrder = Math.max(0.05, frames[frames.length - 1].orderMin || 0.05);
  replaySession = {
    data: lastCompletedReplay,
    cursor: 0,
    maxOrder,
    playing: true,
    speed: 4,
    lastTs: performance.now(),
    lastActiveEvIdx: -2,
    rafId: null,
  };
  buildReplayTimelineDom(lastCompletedReplay, maxOrder);
  setReplaySpeed(4);
  updateReplayPlayBtn();
  renderReplayAtCursor();
  replaySession.rafId = requestAnimationFrame(replayLoop);
}

function exitReplayMode(showResult = true) {
  if (replaySession && replaySession.rafId) {
    cancelAnimationFrame(replaySession.rafId);
  }
  replaySession = null;
  wasReplayPlayingBeforeOverlay = false;
  resetReplayZoomState(false);
  const appEl = document.getElementById('app');
  if (appEl) appEl.classList.remove('is-replay');
  syncLiveZoomUi();
  syncBgmDuckState();
  if (showResult && lastCompletedReplay) {
    if (typeof playBgmForState === 'function') {
      playBgmForState('result', lastCompletedReplay.difficulty, { fadeOutSec: 0.45, fadeInSec: 0.35 });
    }
    const frames = lastCompletedReplay.frames || [];
    const lastFrame = frames.length > 0 ? frames[frames.length - 1] : null;
    if (lastFrame) {
      renderBoardView(lastFrame, getBoardTheme(), false);
      renderHudSnapshot({
        simMin: lastFrame.simMin,
        mode: lastCompletedReplay.mode,
        difficulty: lastCompletedReplay.difficulty,
        cumDelay: lastCompletedReplay.cumDelay,
        sysCounts: getEventSystemCounts(lastCompletedReplay.stats && lastCompletedReplay.stats.eventCounts),
        cancelledCount: (lastCompletedReplay.stats && lastCompletedReplay.stats.cancelledCount) || 0,
        freightDelay: lastCompletedReplay.freightEnabled ? (lastCompletedReplay.freightDelay || 0) : null,
        isThunder: !!lastCompletedReplay.isCursedEx,
      });
    }
    if (lastCompletedReplay.fromExternalFile) {
      renderResultFromRunData({
        mode: lastCompletedReplay.mode,
        difficulty: lastCompletedReplay.difficulty,
        freightEnabled: lastCompletedReplay.freightEnabled,
        cumDelay: lastCompletedReplay.cumDelay,
        freightDelay: lastCompletedReplay.freightDelay || 0,
        simMin: lastCompletedReplay.endSimMin !== undefined
          ? lastCompletedReplay.endSimMin
          : (lastFrame ? lastFrame.simMin : getScheduledFinalArrivalMin()),
        scheduledEndMin: lastCompletedReplay.scheduledEndMin,
        stats: lastCompletedReplay.stats || {},
        events: lastCompletedReplay.events || [],
      }, { saveTrophies: false, playSe: false });
      const replayBtn = document.getElementById('btn-open-replay');
      if (replayBtn) replayBtn.disabled = frames.length === 0;
      const exportBtn = document.getElementById('btn-export-replay');
      if (exportBtn) exportBtn.disabled = frames.length === 0;
    } else {
      document.getElementById('modal-result').classList.add('show');
    }
  }
}

// ---------------------------------------------------------------------------
// COMPRESSED JSON REPLAY EXPORT / IMPORT (.json.gz / .json)
// ---------------------------------------------------------------------------
function serializeReplayPayload(replayData) {
  if (!replayData || !Array.isArray(replayData.frames) || replayData.frames.length === 0) {
    return null;
  }
  const frames = replayData.frames;
  const lastFrameSim = frames[frames.length - 1].simMin;
  const replayFmt = _UI_META.replayFormat || 'dia_replay';
  // 追加準備工事（保存データの版管理）: 旧リプレイに schemaVersion / endReason が無くても安全に読込
  const replaySchemaVer = typeof getStorageSchemaVersion === 'function' ? getStorageSchemaVersion('replay') : 1;
  return JSON.stringify({
    format: replayFmt,
    formatVersion: 1,
    schemaVersion: replaySchemaVer,
    appVersion: typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'unknown',
    exportedAt: new Date().toISOString(),
    replay: {
      mode: replayData.mode || 'split',
      difficulty: replayData.difficulty || 'normal',
      dispatcherId: typeof getDispatcherConfig === 'function' ? getDispatcherConfig(replayData.dispatcherId).id : undefined,
      dayIndex: Math.max(1, Math.floor(Number(replayData.dayIndex) || 1)),
      shiftDay: Math.max(1, Math.floor(Number(replayData.shiftDay || replayData.dayIndex) || 1)),
      serviceDay: Math.max(1, Math.floor(Number(replayData.serviceDay || replayData.dayIndex) || 1)),
      startWeekday: (typeof replayData.startWeekday === 'string' && replayData.startWeekday.length > 0) ? replayData.startWeekday : null,
      weekday: (typeof replayData.weekday === 'string' && replayData.weekday.length > 0) ? replayData.weekday : null,
      dayKind: (typeof replayData.dayKind === 'string' && replayData.dayKind.length > 0) ? replayData.dayKind : 'normal',
      totalDays: Math.max(1, Math.floor(Number(replayData.totalDays) || 1)),
      displayTrainNo: (typeof replayData.displayTrainNo === 'string' && replayData.displayTrainNo.length > 0) ? replayData.displayTrainNo : null,
      endReason: typeof replayData.endReason === 'string' ? replayData.endReason : null,
      freightEnabled: replayData.freightEnabled !== undefined ? !!replayData.freightEnabled : undefined,
      isCursedEx: !!replayData.isCursedEx,
      cumDelay: replayData.cumDelay || 0,
      freightDelay: replayData.freightDelay || 0,
      endSimMin: replayData.endSimMin !== undefined ? replayData.endSimMin : lastFrameSim,
      scheduledEndMin: replayData.scheduledEndMin,
      stats: replayData.stats || {},
      frames,
      events: replayData.events || [],
      radioHistory: replayData.radioHistory || [],
    },
  });
}

async function compressTextToReplayBytes(jsonText) {
  const rawBytes = new TextEncoder().encode(jsonText);
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return { bytes: new Uint8Array(buf), isGzip: true };
    } catch (e) {}
  }
  return { bytes: rawBytes, isGzip: false };
}

async function parseReplayBytes(arrayBuffer) {
  const MAX_REPLAY_BYTES = 50 * 1024 * 1024;
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.byteLength > MAX_REPLAY_BYTES) {
    throw new Error('リプレイファイルサイズが大きすぎます');
  }
  let jsonText = '';
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (isGzip) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('お使いのブラウザは gzip 展開に対応していません');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader = stream.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkLen = value ? value.byteLength : 0;
        totalBytes += chunkLen;
        if (totalBytes > MAX_REPLAY_BYTES) {
          try { await reader.cancel(); } catch (e) {}
          throw new Error('展開後のリプレイデータが大きすぎます');
        }
        if (chunkLen > 0) chunks.push(value);
      }
    } finally {
      try { reader.releaseLock(); } catch (e) {}
    }
    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    jsonText = new TextDecoder('utf-8').decode(merged);
  } else {
    jsonText = new TextDecoder('utf-8').decode(bytes);
  }

  const parsed = JSON.parse(jsonText);
  const replayFmt = _UI_META.replayFormat || 'dia_replay';
  const rep = (parsed && parsed.format === replayFmt && parsed.replay) ? parsed.replay : parsed;
  if (!rep || !Array.isArray(rep.frames) || rep.frames.length === 0) {
    throw new Error('有効なリプレイフレームが含まれていません');
  }
  const safeColor = (v, fallback) => {
    if (typeof v !== 'string') return fallback;
    const s = v.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
    if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(s)) return s;
    return fallback;
  };
  const safeNumMap = (obj) => {
    const out = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
    for (const k of Object.keys(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const n = Number(obj[k]);
      if (Number.isFinite(n)) out[k] = n;
    }
    return out;
  };
  const safeBoolOrNull = (v) => (v === undefined || v === null) ? null : !!v;
  const safeFinNum = (v, fallback = 0) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const validFrames = [];
  for (let i = 0; i < rep.frames.length; i++) {
    const f = rep.frames[i];
    if (!f || typeof f !== 'object' || !Array.isArray(f.trains)) continue;
    const orderMin = Number(f.orderMin);
    const simMin = Number(f.simMin);
    if (!Number.isFinite(orderMin) || !Number.isFinite(simMin)) continue;
    const safeTrains = [];
    for (let ti = 0; ti < f.trains.length; ti++) {
      const tr = f.trains[ti];
      if (!tr || typeof tr !== 'object') continue;
      const tx = Number(tr.x);
      const ty = Number(tr.y);
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
      safeTrains.push({
        id: safeFinNum(tr.id, 0),
        x: tx,
        y: ty,
        forceRight: safeBoolOrNull(tr.forceRight),
        isRight: !!tr.isRight,
        isJunctionWarp: !!tr.isJunctionWarp,
        isPocket: !!tr.isPocket,
        isSpecial: !!tr.isSpecial,
        isExtra: !!tr.isExtra,
        isDecisionTarget: !!tr.isDecisionTarget,
        isDecisionDimmed: !!tr.isDecisionDimmed,
        delay: safeFinNum(tr.delay, 0),
        shortName: String(tr.shortName || ''),
        dest: String(tr.dest || ''),
        badgeFill: safeColor(tr.badgeFill, '#0284c7'),
        bubble: (tr.bubble && typeof tr.bubble === 'object')
          ? {
              text: String(tr.bubble.text || ''),
              color: safeColor(tr.bubble.color, '#475569'),
              compact: !!tr.bubble.compact,
              blink: !!tr.bubble.blink,
            }
          : null,
      });
    }
    const safeDisruptions = Array.isArray(f.disruptions)
      ? f.disruptions
          .filter(d => d && typeof d === 'object')
          .map(d => ({
            status: typeof d.status === 'string' ? d.status : '',
            label: String(d.label || ''),
            warningLabel: String(d.warningLabel || ''),
            timeMult: Number.isFinite(Number(d.timeMult)) ? Number(d.timeMult) : 1,
            effectMode: typeof d.effectMode === 'string' ? d.effectMode : 'halt',
            stationIds: Array.isArray(d.stationIds) ? d.stationIds.filter(s => typeof s === 'string') : null,
            fromSt: typeof d.fromSt === 'string' ? d.fromSt : null,
            toSt: typeof d.toSt === 'string' ? d.toSt : null,
          }))
      : [];
    const safeSingleBlocks = Array.isArray(f.activeSingleBlocks)
      ? f.activeSingleBlocks.map(v => Number(v)).filter(v => Number.isInteger(v) && v >= 0)
      : [];
    const safePockets = Array.isArray(f.activePockets)
      ? f.activePockets
          .filter(pts => Array.isArray(pts) && pts.length > 1)
          .map(pts => pts
            .filter(p => Array.isArray(p) && p.length >= 2)
            .map(p => [Number(p[0]), Number(p[1])])
            .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1])))
          .filter(pts => pts.length > 1)
      : [];
    const safeJunctions = Array.isArray(f.activeJunctions)
      ? f.activeJunctions
          .filter(jn => jn && typeof jn === 'object' && typeof jn.junctionId === 'string' && (jn.dir === 'up' || jn.dir === 'down'))
          .map(jn => ({ junctionId: jn.junctionId, dir: jn.dir }))
      : [];
    const safeSidings = Array.isArray(f.activeSidings)
      ? f.activeSidings
          .filter(s => s && typeof s === 'object' && typeof s.stId === 'string' && (s.dir === 'up' || s.dir === 'down'))
          .map(s => ({ stId: s.stId, dir: s.dir, role: typeof s.role === 'string' ? s.role : 'siding' }))
      : [];
    const safeQuadCrossovers = Array.isArray(f.activeQuadCrossovers)
      ? f.activeQuadCrossovers.filter(id => typeof id === 'string')
      : [];
    validFrames.push({
      orderMin,
      simMin,
      phaseIdx: Number.isInteger(Number(f.phaseIdx)) ? Number(f.phaseIdx) : 0,
      cumDelay: safeFinNum(f.cumDelay, 0),
      freightDelay: safeFinNum(f.freightDelay, 0),
      sysCounts: safeNumMap(f.sysCounts),
      cancelledCount: Math.max(0, Math.round(safeFinNum(f.cancelledCount, 0))),
      crowds: safeNumMap(f.crowds),
      depotWaitCounts: safeNumMap(f.depotWaitCounts),
      focusSt: typeof f.focusSt === 'string' ? f.focusSt : null,
      activeSingleBlocks: safeSingleBlocks,
      activePockets: safePockets,
      activeJunctions: safeJunctions,
      activeSidings: safeSidings,
      activeQuadCrossovers: safeQuadCrossovers,
      trains: safeTrains,
      disruptions: safeDisruptions,
    });
  }
  if (validFrames.length === 0) {
    throw new Error('リプレイフレームの形式が不正です');
  }
  validFrames.sort((a, b) => a.orderMin - b.orderMin);

  const safeEvents = Array.isArray(rep.events)
    ? rep.events
        .filter(ev => ev && typeof ev === 'object' && Number.isFinite(Number(ev.orderMin)))
        .map(ev => ({
          ...ev,
          kind: sanitizeReplayKind(ev.kind),
          orderMin: Number(ev.orderMin),
          time: String(ev.time || ''),
          title: String(ev.title || ''),
        }))
        .sort((a, b) => a.orderMin - b.orderMin)
    : [];
  const safeRadio = Array.isArray(rep.radioHistory)
    ? rep.radioHistory
        .filter(r => r && typeof r === 'object' && Number.isFinite(Number(r.orderMin)))
        .map(r => ({
          ...r,
          level: sanitizeRadioLevel(r.level),
          orderMin: Number(r.orderMin),
          time: String(r.time || ''),
          text: String(r.text || ''),
        }))
        .sort((a, b) => a.orderMin - b.orderMin)
    : [];

  const rawStats = (rep.stats && typeof rep.stats === 'object' && !Array.isArray(rep.stats)) ? rep.stats : {};
  const safeStats = {
    cancelledCount: Math.max(0, Math.round(safeFinNum(rawStats.cancelledCount, 0))),
    finalTrainDelay: Math.max(0, safeFinNum(rawStats.finalTrainDelay, 0)),
    maxCrowd: Math.max(0, safeFinNum(rawStats.maxCrowd, 0)),
    turnbackCount: Math.max(0, Math.round(safeFinNum(rawStats.turnbackCount, 0))),
    sectionOpCount: Math.max(0, Math.round(safeFinNum(rawStats.sectionOpCount, 0))),
    passingCount: Math.max(0, Math.round(safeFinNum(rawStats.passingCount, 0))),
    connWaitCount: Math.max(0, Math.round(safeFinNum(rawStats.connWaitCount, 0))),
    headwayCount: Math.max(0, Math.round(safeFinNum(rawStats.headwayCount, 0))),
    extraStopCount: Math.max(0, Math.round(safeFinNum(rawStats.extraStopCount, 0))),
    rerouteCount: Math.max(0, Math.round(safeFinNum(rawStats.rerouteCount, 0))),
    freightHoldCount: Math.max(0, Math.round(safeFinNum(rawStats.freightHoldCount, 0))),
    mashuTurnbackCount: rawStats.mashuTurnbackCount !== undefined ? Math.max(0, Math.round(safeFinNum(rawStats.mashuTurnbackCount, 0))) : undefined,
    junctionWaitCount: Math.max(0, Math.round(safeFinNum(rawStats.junctionWaitCount, 0))),
    usedKurie: !!rawStats.usedKurie,
    eventCounts: safeNumMap(rawStats.eventCounts),
  };
  for (const k of Object.keys(rawStats)) {
    if (Object.prototype.hasOwnProperty.call(safeStats, k)) continue;
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const v = rawStats[k];
    if (typeof v === 'boolean') safeStats[k] = v;
    else if (typeof v === 'number' && Number.isFinite(v)) safeStats[k] = v;
  }

  return {
    mode: Object.prototype.hasOwnProperty.call(GAME_MODES, rep.mode) ? rep.mode : 'split',
    difficulty: Object.prototype.hasOwnProperty.call(DIFFICULTIES, rep.difficulty) ? rep.difficulty : 'normal',
    dispatcherId: typeof getDispatcherConfig === 'function' ? getDispatcherConfig(rep.dispatcherId).id : undefined,
    dayIndex: (Number.isFinite(Number(rep.dayIndex)) && Math.floor(Number(rep.dayIndex)) >= 1) ? Math.floor(Number(rep.dayIndex)) : 1,
    shiftDay: (Number.isFinite(Number(rep.shiftDay)) && Math.floor(Number(rep.shiftDay)) >= 1)
      ? Math.floor(Number(rep.shiftDay))
      : ((Number.isFinite(Number(rep.dayIndex)) && Math.floor(Number(rep.dayIndex)) >= 1) ? Math.floor(Number(rep.dayIndex)) : 1),
    serviceDay: (Number.isFinite(Number(rep.serviceDay)) && Math.floor(Number(rep.serviceDay)) >= 1)
      ? Math.floor(Number(rep.serviceDay))
      : ((Number.isFinite(Number(rep.dayIndex)) && Math.floor(Number(rep.dayIndex)) >= 1) ? Math.floor(Number(rep.dayIndex)) : 1),
    startWeekday: (typeof rep.startWeekday === 'string' && rep.startWeekday.length > 0) ? rep.startWeekday : null,
    weekday: (typeof rep.weekday === 'string' && rep.weekday.length > 0) ? rep.weekday : null,
    dayKind: (typeof rep.dayKind === 'string' && rep.dayKind.length > 0) ? rep.dayKind : 'normal',
    totalDays: (Number.isFinite(Number(rep.totalDays)) && Math.floor(Number(rep.totalDays)) >= 1) ? Math.floor(Number(rep.totalDays)) : 1,
    displayTrainNo: (typeof rep.displayTrainNo === 'string' && rep.displayTrainNo.length > 0) ? rep.displayTrainNo : null,
    schemaVersion: (Number.isFinite(Number(parsed && parsed.schemaVersion)) && Math.floor(Number(parsed.schemaVersion)) >= 1)
      ? Math.floor(Number(parsed.schemaVersion))
      : ((Number.isFinite(Number(parsed && parsed.formatVersion)) && Math.floor(Number(parsed.formatVersion)) >= 1) ? Math.floor(Number(parsed.formatVersion)) : 1),
    endReason: typeof rep.endReason === 'string' ? rep.endReason : null,
    freightEnabled: rep.freightEnabled !== undefined ? !!rep.freightEnabled : (validFrames.some(f => Number.isFinite(f.freightDelay) && f.freightDelay > 0)),
    isCursedEx: !!rep.isCursedEx,
    cumDelay: Number(rep.cumDelay) || 0,
    freightDelay: Number(rep.freightDelay) || 0,
    endSimMin: rep.endSimMin !== undefined && Number.isFinite(Number(rep.endSimMin))
      ? Number(rep.endSimMin)
      : validFrames[validFrames.length - 1].simMin,
    scheduledEndMin: (rep.scheduledEndMin !== undefined && Number.isFinite(Number(rep.scheduledEndMin)))
      ? Number(rep.scheduledEndMin)
      : undefined,
    stats: safeStats,
    frames: validFrames,
    events: safeEvents,
    radioHistory: safeRadio,
    fromExternalFile: true,
  };
}

function buildReplayExportFilename(isGzip) {
  const now = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}_${p2(now.getHours())}${p2(now.getMinutes())}`;
  const replayPrefix = _UI_META.replayFilePrefix || 'dia_replay_';
  return `${replayPrefix}${stamp}.${isGzip ? 'json.gz' : 'json'}`;
}

function exportReplayFile() {
  const jsonText = serializeReplayPayload(lastCompletedReplay);
  if (!jsonText) return;
  compressTextToReplayBytes(jsonText).then(({ bytes, isGzip }) => {
    const mime = isGzip ? 'application/gzip' : 'application/json';
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildReplayExportFilename(isGzip);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSe('decision', 'yes');
  });
}

function triggerReplayImport() {
  const inp = document.getElementById('replay-file-input');
  if (!inp) return;
  inp.value = '';
  inp.click();
}

async function importReplayFileObject(file) {
  if (!file) return;
  try {
    const buf = await file.arrayBuffer();
    const imported = await parseReplayBytes(buf);
    lastCompletedReplay = imported;
    openReplayMode();
    playSe('decision', 'yes');
  } catch (err) {
    alert(`リプレイファイルの読み込みに失敗しました：\n${err && err.message ? err.message : err}`);
  }
}

async function handleReplayFileInput(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  try {
    if (file) await importReplayFileObject(file);
  } finally {
    if (inputEl) inputEl.value = '';
  }
}

function initStartReplayDropZone() {
  const card = document.querySelector('#modal-start .modal-card');
  const btn = document.getElementById('btn-import-replay');
  if (!card || card.dataset.ddBound) return;
  card.dataset.ddBound = '1';

  let dragDepth = 0;
  const setHover = (on) => {
    card.classList.toggle('is-dragover', on);
    if (btn) btn.classList.toggle('is-dragover', on);
  };
  const hasFilePayload = (ev) => {
    const types = ev && ev.dataTransfer && ev.dataTransfer.types;
    return !types || Array.from(types).includes('Files');
  };

  card.addEventListener('dragenter', (ev) => {
    if (!hasFilePayload(ev)) return;
    ev.preventDefault();
    dragDepth++;
    setHover(true);
  });
  card.addEventListener('dragover', (ev) => {
    if (!hasFilePayload(ev)) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    setHover(true);
  });
  card.addEventListener('dragleave', (ev) => {
    if (!hasFilePayload(ev)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setHover(false);
  });
  card.addEventListener('drop', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    dragDepth = 0;
    setHover(false);
    const files = ev.dataTransfer && ev.dataTransfer.files;
    if (files && files.length > 0) {
      importReplayFileObject(files[0]);
    }
  });
}
