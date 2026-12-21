'use strict';

// ---------------------------------------------------------------------------
// SPEED LEVER, PHASE FLOW, CONTINUOUS MODE, MAIN LOOP & ENTRYPOINT
// ---------------------------------------------------------------------------
let lastFrameTs = 0;
let gameLoopRafId = null;

const SPEED_NOTCHES = [
  { speed: 0, short: '停', label: '一時停止', state: 'paused' },
  { speed: 1, short: '1x', label: '1x 標準',  state: 'normal' },
  { speed: 2, short: '2x', label: '2x',       state: 'fast'   },
  { speed: 4, short: '4x', label: '4x',       state: 'fast'   },
  { speed: 6, short: '6x', label: '6x',       state: 'turbo'  },
  { speed: 8, short: '8x', label: '8x',       state: 'turbo'  },
];

let selectedSpeedNotch = 1;
let phaseTransitionSeq = 0;

function setSpeedNotch(notchIdx, silent = false) {
  const num = Number(notchIdx);
  if (!Number.isFinite(num)) return;
  const clamped = Math.max(0, Math.min(SPEED_NOTCHES.length - 1, Math.round(num)));
  const changed = clamped !== selectedSpeedNotch;
  selectedSpeedNotch = clamped;
  const cfg = SPEED_NOTCHES[clamped];

  if (game) {
    game.speed = cfg.speed > 0 ? cfg.speed : 1;
    game.userPaused = cfg.speed === 0;
    if (!silent && game.running && cfg.speed === 0 && game.stats) {
      game.stats.usedManualPause = true;
    }
  }

  const lever = document.getElementById('speed-lever');
  if (lever) lever.value = String(clamped);

  const win = document.getElementById('speed-window');
  if (win) {
    win.dataset.state = cfg.state;
    win.title = cfg.label;
  }

  const txt = document.getElementById('speed-window-text');
  if (txt) txt.textContent = cfg.short || cfg.label;

  document.querySelectorAll('.speed-tick').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.notch) === clamped);
  });

  if (!silent && changed) {
    playSe('ui', 'toggle', { on: cfg.speed !== 0, level: cfg.speed === 0 ? -2 : clamped - 1 });
  }
}

function startGame() {
  const mySeq = ++phaseTransitionSeq;
  if (gameLoopRafId !== null) {
    cancelAnimationFrame(gameLoopRafId);
    gameLoopRafId = null;
  }
  if (typeof exitReplayMode === 'function') exitReplayMode(false);
  if (typeof lastCompletedReplay !== 'undefined') lastCompletedReplay = null;
  if (typeof closeAllModals === 'function') closeAllModals();
  dismissDecisionModal();
  if (typeof resetLiveZoom === 'function') resetLiveZoom(false);
  currentViewBox = [...BOARD_CONFIG.defaultViewBox];
  targetViewBox = [...BOARD_CONFIG.defaultViewBox];
  setSvgViewBox(BOARD_CONFIG.defaultViewBox);

  game = createState(selectedGameMode);
  game.running = true;
  game.paused = true;
  setSpeedNotch(1, true);
  if (typeof playBgmForState === 'function') {
    playBgmForState('game', selectedDifficulty, { fadeOutSec: 0.45, fadeInSec: 0.35, simMin: game.simMin });
  }

  const firstPhase = getActivePhase();
  prePopulatePhase(firstPhase);
  syncEnvironmentTimeState(game.simMin);
  const diff = getDifficultyConfig();
  const mode = getGameModeConfig();
  if (typeof captureReplayFrame === 'function') captureReplayFrame(true);
  renderHud();
  renderBoard();

  const intervalEl = document.getElementById('modal-start-interval');
  const intervalSubEl = document.getElementById('start-interval-sub');
  const beginLoop = () => {
    if (mySeq !== phaseTransitionSeq || !game || !game.running) return;
    if (intervalEl) {
      intervalEl.classList.remove('show');
      intervalEl.setAttribute('aria-hidden', 'true');
    }
    pushRadio(`${firstPhase.radioStart || '勤務開始'} [${mode.label}・${diff.label}]`, 'ok');
    if (typeof recordReplayEvent === 'function') recordReplayEvent('phase', `${firstPhase.name} 監視開始`, 'ok');
    if (typeof isAnyUtilityModalOpen === 'function' && isAnyUtilityModalOpen()) {
      wasPausedBeforeOverlay = false;
    } else {
      game.paused = false;
    }
    lastFrameTs = performance.now();
    gameLoopRafId = requestAnimationFrame(gameLoop);
  };

  if (intervalEl) {
    if (intervalSubEl) intervalSubEl.textContent = `${mode.label}／${diff.label}`;
    intervalEl.classList.add('show');
    intervalEl.setAttribute('aria-hidden', 'false');
    playSe('milestone', 'start');
    setTimeout(beginLoop, 2500);
  } else {
    beginLoop();
  }
}

function advancePhase() {
  dismissDecisionModal();
  if (typeof flushAllActiveTrainDelays === 'function') flushAllActiveTrainDelays();
  // ガッツリ（通し）モードは途中カットインなしで最終完走時にのみ終了
  if (game.mode === 'continuous') {
    finishGame();
    return;
  }

  if (game.phaseIdx < PHASES.length - 1) {
    const mySeq = ++phaseTransitionSeq;
    game.phaseIdx++;
    const next = PHASES[game.phaseIdx];
    game.simMin = next.startMin;
    resetEventTimersForPhase(next, false);
    game.paused = true;
    document.getElementById('cutin-time').textContent = formatTime(next.startMin);
    document.getElementById('cutin-label').textContent = next.cutinLabel || `${next.name}へ移行`;
    document.getElementById('modal-cutin').classList.add('show');
    playSe('milestone', 'phase');

    setTimeout(() => {
      if (mySeq !== phaseTransitionSeq || !game || !game.running) return;
      document.getElementById('modal-cutin').classList.remove('show');
      dismissDecisionModal();
      prePopulatePhase(next);
      syncEnvironmentTimeState(game.simMin);
      if (typeof syncGameBgmForTime === 'function') syncGameBgmForTime(game.difficulty, game.simMin);
      if (typeof captureReplayFrame === 'function') captureReplayFrame(true);
      pushRadio(next.radioStart || `${next.name} 監視開始`, 'warn');
      if (typeof recordReplayEvent === 'function') recordReplayEvent('phase', `${next.name} 監視開始`, 'warn');
      renderHud();
      renderBoard();
      if (typeof isAnyUtilityModalOpen === 'function' && isAnyUtilityModalOpen()) {
        wasPausedBeforeOverlay = false;
      } else {
        game.paused = false;
      }
    }, 1500);
  } else {
    finishGame();
  }
}

function gameLoop(ts) {
  if (!game || !game.running) {
    gameLoopRafId = null;
    return;
  }
  const rawDt = Math.max(0, Math.min(0.1, (ts - lastFrameTs) / 1000));
  lastFrameTs = ts;

  const blinkChanged = (typeof advanceHoldBubbleBlink === 'function')
    ? advanceHoldBubbleBlink(rawDt, 1)
    : false;

  if (!game.paused && !game.userPaused) {
    const phase = getActivePhase();
    const band = getActiveTimeBand();
    const minPerRealSec = band.minPerRealSec || ((phase.endMin - phase.startMin) / phase.realSec);
    const dtMin = rawDt * minPerRealSec * game.speed;

    // 6x / 8x 高倍速時でも待避判定区間を見逃さないよう 0.08 分単位でサブステップ実行する
    let rem = dtMin;
    const prevPendingDecision = pendingDecision;
    while (rem > 1e-6 && !game.paused && !game.userPaused && game.running) {
      const cap = !phase.isFinalPhase ? Math.max(0, phase.endMin - game.simMin) : 0.08;
      if (!phase.isFinalPhase && cap <= 1e-6) break;
      const stepDt = Math.min(0.08, rem, cap);
      updateSim(stepDt);
      rem -= stepDt;
      if (!phase.isFinalPhase && game.simMin >= phase.endMin) break;
    }
    syncEnvironmentTimeState(game.simMin);
    if (typeof syncGameBgmForTime === 'function') syncGameBgmForTime(game.difficulty, game.simMin);
    renderHud();
    if (!(pendingDecision && pendingDecision !== prevPendingDecision)) {
      renderBoard();
    }

    if (!pendingDecision) {
      // 追加準備工事（ゲーム終了判定）: シナリオ側の終了方針を参照（現行は貨物以外完了で終了）
      if (typeof evaluateGameEndCondition === 'function') {
        const endCheck = evaluateGameEndCondition(phase, game);
        if (endCheck && endCheck.shouldEnd) {
          if (phase.isFinalPhase && endCheck.reason) game.endReason = endCheck.reason;
          advancePhase();
        }
      } else if (!phase.isFinalPhase) {
        if (game.simMin >= phase.endMin) {
          advancePhase();
        }
      } else if (game.simMin >= phase.endMin &&
          !game.trains.some(t => !t.finished && !isFreightTrain(t)) &&
          !game.delayedEntries.some(e => e.tpl && !isFreightTrain(e.tpl)) &&
          (!game.pendingDepartures || !game.pendingDepartures.some(w => w.tpl && !isFreightTrain(w.tpl))) &&
          (() => {
            const trig = game.timetableTriggerList || [];
            for (let i = game.timetableCursor || 0; i < trig.length; i++) {
              const slot = trig[i].tpl;
              if (!isFreightTrain(slot) && !game.spawnedKeys.has(slot.slotId)) return false;
            }
            return true;
          })()) {
        advancePhase();
      }
    }
  } else if (blinkChanged && (typeof hasVisibleHoldBubble !== 'function' || hasVisibleHoldBubble())) {
    renderBoard();
  }
  gameLoopRafId = requestAnimationFrame(gameLoop);
}

window.addEventListener('DOMContentLoaded', () => {
  setTheme(loadSavedTheme(), false);
  if (typeof selectGameMode === 'function' && typeof loadSavedGameMode === 'function') {
    selectGameMode(loadSavedGameMode(), false, true);
  }
  if (typeof selectDifficulty === 'function' && typeof loadSavedDifficulty === 'function') {
    selectDifficulty(loadSavedDifficulty(), false, true);
  }
  if (typeof selectCameraMotion === 'function' && typeof loadSavedCameraMotion === 'function') {
    selectCameraMotion(loadSavedCameraMotion(), false, true);
  }
  setSpeedNotch(1, true);
  const verEl = document.getElementById('start-version');
  if (verEl && typeof APP_VERSION !== 'undefined') verEl.textContent = APP_VERSION;
  const aboutVerEl = document.getElementById('about-version');
  if (aboutVerEl && typeof APP_VERSION !== 'undefined') aboutVerEl.textContent = APP_VERSION;
  if (typeof syncFreightToggleUi === 'function') syncFreightToggleUi();
  if (typeof initStartReplayDropZone === 'function') initStartReplayDropZone();
  if (typeof ensureLiveBoardZoomHooks === 'function') ensureLiveBoardZoomHooks();
  if (typeof updateHeaderModeBadge === 'function') updateHeaderModeBadge();
  const sc = typeof getActiveScenario === 'function' ? getActiveScenario() : null;
  const scMeta = (sc && sc.meta) || {};
  const scAssets = (sc && sc.assets) || {};
  if (scMeta.pocketTabCols && document.documentElement) {
    document.documentElement.style.setProperty('--tt-tab-cols', String(scMeta.pocketTabCols));
  }
  const dayStartMin = (scMeta.timeWindow && typeof scMeta.timeWindow.dayStartMin === 'number')
    ? scMeta.timeWindow.dayStartMin
    : (12 * 60);
  if (typeof applyDispatcherProfileToUi === 'function') {
    applyDispatcherProfileToUi();
  } else if (scAssets.CHARACTER_PROFILE) {
    const prof = scAssets.CHARACTER_PROFILE;
    const startImg = document.querySelector('#modal-start .start-chara-img');
    if (startImg && prof.portraitSrc) {
      startImg.src = prof.portraitSrc;
      if (prof.portraitAlt) startImg.alt = prof.portraitAlt;
    }
  }
  if (typeof renderSkyWindow === 'function') renderSkyWindow('day', selectedDifficulty);
  syncEnvironmentTimeState(dayStartMin);
  if (typeof initBgmSystem === 'function') initBgmSystem();
});
