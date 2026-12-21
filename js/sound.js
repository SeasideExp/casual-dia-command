'use strict';

// ---------------------------------------------------------------------------
// WEB AUDIO API SOUND EFFECTS & BGM CONTROLLER
// ---------------------------------------------------------------------------
let audioCtx = null;
let seMasterGain = null;
let seCompressor = null;
let seNoiseBuffer = null;
const seLastPlayedAt = Object.create(null);
let seSuppressLowUntil = 0;


const _SC_BGM = (typeof getActiveScenario === 'function' ? getActiveScenario().bgm : null) || {};
const BGM_TRACK_IDS = _SC_BGM.trackIds || {};

let bgmVolume = 0.5;
let bgmMuted = false;
let lastNonZeroBgmVolume = 0.5;
let seVolume = 1.0;
let seMuted = false;
let lastNonZeroSeVolume = 1.0;
let bgmDuckFactor = 1.0; // 一時的なダッキング倍率（「全体を見る」選択時は 0.5）
let activeBgmPlayer = null;
let activeBgmKey = null;
let pendingBgmKey = null;
const fadingBgmPlayers = new Set();
let desiredBgmRole = 'title'; // 'title' | 'game' | 'none'
let desiredBgmDiff = 'normal';
let desiredBgmSimMin = 12 * 60;
let bgmTransitionSeq = 0;
let bgmUnlockAttached = false;
let audioPopoverHooksAttached = false;

function getEffectiveBgmVolume() {
  return bgmMuted ? 0 : (bgmVolume * bgmDuckFactor);
}

function getEffectiveSeVolume(baseVol = 0.05) {
  return seMuted ? 0 : (baseVol * seVolume);
}

function setBgmDuckFactor(factor = 1.0) {
  const num = Number(factor);
  bgmDuckFactor = Math.max(0, Math.min(1, Number.isFinite(num) ? num : 1.0));
  if (activeBgmPlayer && !activeBgmPlayer.isFadingOut) {
    activeBgmPlayer.setVolume(getEffectiveBgmVolume());
  }
}

function syncSeMasterGain() {
  if (!seMasterGain || !audioCtx) return;
  const target = seMuted ? 0 : Math.max(0, Math.min(1, seVolume));
  try {
    seMasterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.012);
  } catch (e) {
    seMasterGain.gain.value = target;
  }
}

function ensureAudioContext() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        seMasterGain = audioCtx.createGain();
        seMasterGain.gain.value = seMuted ? 0 : Math.max(0, Math.min(1, seVolume));

        seCompressor = audioCtx.createDynamicsCompressor();
        seCompressor.threshold.value = -12;
        seCompressor.knee.value = 10;
        seCompressor.ratio.value = 4;
        seCompressor.attack.value = 0.003;
        seCompressor.release.value = 0.12;

        seMasterGain.connect(seCompressor);
        seCompressor.connect(audioCtx.destination);

        const bufLen = Math.floor(audioCtx.sampleRate * 0.5);
        seNoiseBuffer = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
        const data = seNoiseBuffer.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
    }
  } catch (e) {}
  return audioCtx;
}

function seDisconnectNodes(nodes) {
  for (let i = 0; i < nodes.length; i++) {
    try { nodes[i].disconnect(); } catch (e) {}
  }
}

function sePlayNoise(ctx, dest, opts) {
  if (!seNoiseBuffer) return;
  const t0 = opts.t;
  const dur = opts.dur;
  const src = ctx.createBufferSource();
  src.buffer = seNoiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType || 'bandpass';
  filter.frequency.setValueAtTime(opts.freqStart, t0);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    filter.frequency.exponentialRampToValueAtTime(opts.freqEnd, t0 + dur);
  }
  filter.Q.setValueAtTime(opts.q || 1.5, t0);

  const g = ctx.createGain();
  const atk = opts.attack || 0.001;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(opts.gain, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(dest);

  src.start(t0);
  src.stop(t0 + dur + 0.015);
  src.onended = () => seDisconnectNodes([src, filter, g]);
}

function sePlayTone(ctx, dest, opts) {
  const t0 = opts.t;
  const dur = opts.dur;
  const atk = opts.attack || 0.002;

  const osc = ctx.createOscillator();
  osc.type = opts.wave || 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, t0);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, t0 + (opts.pitchDur || dur));
  }

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(opts.gain, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const nodes = [osc, g];
  if (opts.lpfFreq) {
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(opts.lpfFreq, t0);
    osc.connect(lpf);
    lpf.connect(g);
    nodes.push(lpf);
  } else {
    osc.connect(g);
  }
  g.connect(dest);

  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  osc.onended = () => {
    seDisconnectNodes(nodes);
    if (typeof opts.onEnded === 'function') opts.onEnded();
  };
  return osc;
}

function sePlayTineBell(ctx, dest, t0, freq, dur, gainVal, opts = {}) {
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(opts.lpfHz || 5200, t0);
  lpf.connect(dest);

  sePlayTone(ctx, lpf, {
    t: t0, wave: 'sine', freqStart: freq, dur, attack: 0.002, gain: gainVal,
    onEnded: () => seDisconnectNodes([lpf]),
  });
  sePlayTone(ctx, lpf, {
    t: t0,
    wave: opts.harm2Wave || 'sine',
    freqStart: freq * 2,
    dur: dur * 0.42,
    attack: 0.002,
    gain: gainVal * (opts.harm2Ratio || 0.25),
  });
  if (opts.inharmonic) {
    sePlayTone(ctx, lpf, {
      t: t0,
      wave: 'sine',
      freqStart: freq * 2.76,
      dur: Math.min(0.065, dur * 0.22),
      attack: 0.001,
      gain: gainVal * 0.15,
    });
  }
  if (opts.clickAttack) {
    sePlayNoise(ctx, lpf, {
      t: t0, filterType: 'highpass', freqStart: 4800, q: 0.8, dur: 0.007, attack: 0.001, gain: gainVal * 0.22,
    });
  }
}

function getCurrentSeSimSpeed() {
  if (typeof game !== 'undefined' && game && game.running && !game.paused && !game.userPaused) {
    const sp = Number(game.speed);
    return Number.isFinite(sp) && sp > 0 ? sp : 1;
  }
  return 1;
}

const SE_CATEGORY_PRIORITY = {
  milestone: 4,
  'decision:open': 3,
  'alert:major': 3,
  recovery: 2,
  'decision:yes': 2,
  'decision:no': 2,
  ui: 2,
  'alert:start': 1,
  'alert:minor': 1,
};

function getSeCooldownSec(category, sub, opts) {
  if (category === 'ui') return 0.03;
  if (category === 'decision') return sub === 'open' ? 0.15 : 0.06;
  if (category === 'milestone') return 0.30;
  if (category === 'recovery') return 0.40;
  if (category === 'alert') {
    if (sub === 'major') return 0.50;
    if (sub === 'start') return 0.40;
    // minor: 高倍速（特に6x/8x）での支障連発を間引く
    const sp = getCurrentSeSimSpeed();
    const isHighFreq = !!(opts && opts.highFreq);
    if (sp >= 6) return isHighFreq ? 1.60 : 1.10;
    if (sp >= 4) return isHighFreq ? 0.85 : 0.60;
    return 0.35;
  }
  return 0.05;
}

function getSeSuppressWindowSec(category, sub) {
  if (category === 'milestone') return 0.65;
  if (category === 'alert' && sub === 'major') return 0.55;
  if (category === 'decision' && sub === 'open') return 0.50;
  return 0;
}

/**
 * 5分類の統一効果音API（WebAudioコード合成 / WAV不使用）
 * 1. ui        : 'click' | 'soft' | 'toggle'   — ドライ物理クリック
 * 2. decision  : 'open' | 'yes' | 'no'         — 指令着信タイン／無線送出＋確認ピン
 * 3. alert     : 'major' | 'start' | 'minor'   — 下降2音異常チャイム（軽微は単発＋倍速間引き）
 * 4. recovery  : (標準)                         — 運転再開の軽快な5度上昇ベル
 * 5. milestone : 'start' | 'phase' | 'result'  — フェーズ移行・業務終了の5度上昇ベルチャイム
 */
function playSe(category, sub = 'default', opts = {}) {
  try {
    if (seMuted || seVolume <= 0.0001) return;
    const ctx = ensureAudioContext();
    if (!ctx || !seMasterGain) return;
    if (ctx.state === 'suspended') {
      try { ctx.resume().catch(() => {}); } catch (e) {}
    }

    // 第2引数がオブジェクトだった場合は opts 扱いとする
    if (sub && typeof sub === 'object') {
      opts = sub;
      sub = 'default';
    }
    const subKey = sub || 'default';
    const fullKey = `${category}:${subKey}`;
    // 一時停止中（suspended等）は非操作系SEをスケジュールせず破棄し復帰時のバーストを防ぐ
    const isInteractiveSe = (category === 'ui' || fullKey === 'decision:yes' || fullKey === 'decision:no');
    if (ctx.state !== 'running' && !isInteractiveSe) return;
    const priority = SE_CATEGORY_PRIORITY[fullKey] ?? SE_CATEGORY_PRIORITY[category] ?? 2;
    const now = ctx.currentTime;

    // 高優先度（P3/P4）発音直後の抑制窓内では、低優先度（P1: 軽微支障等）を間引く
    if (priority <= 1 && now < seSuppressLowUntil) {
      return;
    }

    // カテゴリ・サブ種別ごとのクールダウン（支障系は倍速連動で伸縮）
    const cdKey = category === 'ui' ? 'ui' : fullKey;
    const cd = getSeCooldownSec(category, subKey, opts);
    if (cd > 0 && seLastPlayedAt[cdKey] !== undefined && (now - seLastPlayedAt[cdKey]) < cd) {
      return;
    }
    seLastPlayedAt[cdKey] = now;

    const suppressSec = getSeSuppressWindowSec(category, subKey);
    if (suppressSec > 0) {
      seSuppressLowUntil = Math.max(seSuppressLowUntil, now + suppressSec);
    }

    syncSeMasterGain();
    const dest = seMasterGain;

    // 1. UI操作（ドライ物理クリック）
    if (category === 'ui') {
      if (subKey === 'soft') {
        sePlayNoise(ctx, dest, {
          t: now, filterType: 'bandpass', freqStart: 2200, q: 2.0, dur: 0.014, attack: 0.001, gain: 0.095,
        });
        sePlayTone(ctx, dest, {
          t: now, wave: 'sine', freqStart: 760, freqEnd: 200, pitchDur: 0.013, dur: 0.017, attack: 0.001, gain: 0.075,
        });
        return;
      }
      if (subKey === 'toggle') {
        const bright = opts.on !== undefined ? !!opts.on : ((opts.level || 0) >= 0);
        const stepOffset = Number.isFinite(Number(opts.level)) ? Math.max(-2, Math.min(4, Number(opts.level))) * 140 : 0;
        const noiseHz = Math.max(1600, Math.min(4000, (bright ? 3100 : 2100) + stepOffset));
        const bodyStart = Math.max(580, Math.min(1400, (bright ? 1080 : 720) + stepOffset * 0.45));
        const bodyEnd = bright ? 270 : 185;
        sePlayNoise(ctx, dest, {
          t: now, filterType: 'bandpass', freqStart: noiseHz, q: 2.3, dur: 0.015, attack: 0.001, gain: 0.125,
        });
        sePlayTone(ctx, dest, {
          t: now, wave: 'sine', freqStart: bodyStart, freqEnd: bodyEnd, pitchDur: 0.014, dur: 0.018, attack: 0.001, gain: 0.095,
        });
        return;
      }
      // click (default)
      sePlayNoise(ctx, dest, {
        t: now, filterType: 'bandpass', freqStart: 2800, q: 2.2, dur: 0.015, attack: 0.001, gain: 0.13,
      });
      sePlayTone(ctx, dest, {
        t: now, wave: 'sine', freqStart: 980, freqEnd: 240, pitchDur: 0.014, dur: 0.018, attack: 0.001, gain: 0.10,
      });
      return;
    }

    // 2. 判断・整理（指令着信タイン／無線送出＋確認ピン）
    if (category === 'decision') {
      if (subKey === 'open') {
        sePlayTone(ctx, dest, {
          t: now, wave: 'sine', freqStart: 540, freqEnd: 920, pitchDur: 0.032, dur: 0.038, attack: 0.003, gain: 0.055,
        });
        sePlayTineBell(ctx, dest, now + 0.036, 1318.5, 0.28, 0.105, {
          harm2Ratio: 0.26, clickAttack: true, lpfHz: 5600,
        });
        return;
      }
      if (subKey === 'no') {
        sePlayNoise(ctx, dest, {
          t: now, filterType: 'bandpass', freqStart: 2600, freqEnd: 1100, q: 1.8, dur: 0.052, attack: 0.006, gain: 0.050,
        });
        sePlayTineBell(ctx, dest, now + 0.038, 1046.5, 0.135, 0.068, {
          harm2Ratio: 0.18, lpfHz: 4200,
        });
        return;
      }
      // yes (default)
      sePlayNoise(ctx, dest, {
        t: now, filterType: 'bandpass', freqStart: 1200, freqEnd: 3800, q: 1.8, dur: 0.060, attack: 0.008, gain: 0.068,
      });
      sePlayTineBell(ctx, dest, now + 0.042, 1568.0, 0.175, 0.085, {
        harm2Ratio: 0.20, lpfHz: 5800,
      });
      return;
    }

    // 3. 支障・警告（下降2音異常チャイム系）
    if (category === 'alert') {
      if (subKey === 'major') {
        sePlayTineBell(ctx, dest, now, 659.25, 0.28, 0.115, {
          harm2Wave: 'triangle', harm2Ratio: 0.28, inharmonic: true, lpfHz: 3200,
        });
        sePlayTineBell(ctx, dest, now + 0.135, 523.25, 0.34, 0.120, {
          harm2Wave: 'triangle', harm2Ratio: 0.28, inharmonic: true, lpfHz: 3000,
        });
        return;
      }
      if (subKey === 'start') {
        sePlayTineBell(ctx, dest, now, 659.25, 0.28, 0.105, {
          harm2Wave: 'triangle', harm2Ratio: 0.28, inharmonic: true, lpfHz: 3200,
        });
        return;
      }
      // minor (default): 軽微支障・遅延流入・予告の単発タイン
      sePlayTineBell(ctx, dest, now, 783.99, 0.18, 0.076, {
        harm2Wave: 'triangle', harm2Ratio: 0.22, inharmonic: true, lpfHz: 3000,
      });
      return;
    }

    // 4. 運転再開（軽快な5度上昇ベル）
    if (category === 'recovery') {
      sePlayTineBell(ctx, dest, now, 783.99, 0.22, 0.086, {
        harm2Ratio: 0.26, clickAttack: true, lpfHz: 5600,
      });
      sePlayTineBell(ctx, dest, now + 0.105, 1174.66, 0.32, 0.092, {
        harm2Ratio: 0.24, clickAttack: true, lpfHz: 6000,
      });
      return;
    }

    // 5. フェーズ移行・リザルト（澄んだ5度上昇ベルチャイム）
    if (category === 'milestone') {
      if (subKey === 'start') {
        sePlayTineBell(ctx, dest, now, 783.99, 0.24, 0.082, {
          harm2Ratio: 0.24, clickAttack: true, lpfHz: 5400,
        });
        sePlayTineBell(ctx, dest, now + 0.115, 1046.5, 0.36, 0.088, {
          harm2Ratio: 0.24, clickAttack: true, lpfHz: 5800,
        });
        return;
      }
      if (subKey === 'phase') {
        sePlayTineBell(ctx, dest, now, 1046.5, 0.26, 0.088, {
          harm2Ratio: 0.26, clickAttack: true, lpfHz: 6000,
        });
        sePlayTineBell(ctx, dest, now + 0.12, 1568.0, 0.38, 0.094, {
          harm2Ratio: 0.24, clickAttack: true, lpfHz: 6200,
        });
        return;
      }
      // result (default)
      sePlayTineBell(ctx, dest, now, 1046.5, 0.36, 0.098, {
        harm2Ratio: 0.28, clickAttack: true, lpfHz: 6200,
      });
      sePlayTineBell(ctx, dest, now + 0.135, 1568.0, 0.50, 0.105, {
        harm2Ratio: 0.26, clickAttack: true, lpfHz: 6500,
      });
      return;
    }
  } catch (e) {}
}

function beep(freq = 660, dur = 0.08, type = 'sine', vol = 0.05, delay = 0) {
  try {
    if (seMuted || seVolume <= 0.0001 || vol <= 0.0001) return;
    const ctx = ensureAudioContext();
    if (!ctx || !seMasterGain) return;
    if (ctx.state === 'suspended') {
      try { ctx.resume().catch(() => {}); } catch (e) {}
    }
    if (ctx.state !== 'running') return;
    syncSeMasterGain();
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(seMasterGain);
    osc.start(now);
    osc.stop(now + dur + 0.015);
    osc.onended = () => seDisconnectNodes([osc, gain]);
  } catch (e) {}
}

function loadSavedAudioSettings() {
  const clampPct = (v, fallback) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fallback;
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
  };
  try {
    const key = typeof AUDIO_SETTINGS_STORAGE_KEY !== 'undefined' ? AUDIO_SETTINGS_STORAGE_KEY : 'audio_v1';
    const rawNew = localStorage.getItem(key);
    if (rawNew) {
      // 追加準備工事（保存データの版管理）: schemaVersion 欠損の旧設定も版1として安全に読込
      const parsed = typeof parseVersionedStoragePayload === 'function'
        ? parseVersionedStoragePayload(rawNew, null).data
        : JSON.parse(rawNew);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          bgmVolume: clampPct(parsed.bgmVolume, 50),
          bgmMuted: !!parsed.bgmMuted,
          seVolume: clampPct(parsed.seVolume, 100),
          seMuted: !!parsed.seMuted,
        };
      }
    }
  } catch (e) {}
  // 旧BGM単体設定（kosei_bgm_vol_v1）からの引き継ぎ
  try {
    const legacyKey = typeof BGM_VOLUME_STORAGE_KEY !== 'undefined' ? BGM_VOLUME_STORAGE_KEY : 'bgm_vol_v1';
    const rawOld = localStorage.getItem(legacyKey);
    if (rawOld !== null && rawOld !== '') {
      const parsedOld = Math.round(Number(rawOld));
      if (Number.isFinite(parsedOld)) {
        const clamped = Math.max(0, Math.min(100, parsedOld));
        if (clamped === 0) {
          return { bgmVolume: 50, bgmMuted: true, seVolume: 100, seMuted: false };
        }
        return { bgmVolume: clamped, bgmMuted: false, seVolume: 100, seMuted: false };
      }
    }
  } catch (e) {}
  return { bgmVolume: 50, bgmMuted: false, seVolume: 100, seMuted: false };
}

function saveAudioSettings() {
  try {
    const key = typeof AUDIO_SETTINGS_STORAGE_KEY !== 'undefined' ? AUDIO_SETTINGS_STORAGE_KEY : 'audio_v1';
    const payload = {
      schemaVersion: typeof getStorageSchemaVersion === 'function' ? getStorageSchemaVersion('settings') : 1,
      bgmVolume: Math.max(0, Math.min(100, Math.round(bgmVolume * 100))),
      bgmMuted: !!bgmMuted,
      seVolume: Math.max(0, Math.min(100, Math.round(seVolume * 100))),
      seMuted: !!seMuted,
    };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (e) {}
}

function resolveBgmTrackKey(role, diffId = 'normal', simMin = null) {
  if (role === 'title' || role === 'result') return BGM_TRACK_IDS.title;
  if (role === 'replay') return BGM_TRACK_IDS.gameCursed;
  if (role === 'game') {
    if (diffId === 'cursed') return BGM_TRACK_IDS.gameCursed;
    const resolvedSimMin = (simMin !== null && simMin !== undefined)
      ? simMin
      : ((typeof game !== 'undefined' && game && game.simMin !== undefined) ? game.simMin : desiredBgmSimMin);
    const nightMin = (_SC_BGM && typeof _SC_BGM.nightSwitchMin === 'number') ? _SC_BGM.nightSwitchMin : (20 * 60);
    return resolvedSimMin >= nightMin ? BGM_TRACK_IDS.gameNormal : BGM_TRACK_IDS.gameDay;
  }
  return null;
}

function syncAudioSettingsUi() {
  const bgmPct = bgmMuted ? 0 : Math.round(bgmVolume * 100);
  const bgmSliderPct = Math.round(bgmVolume * 100);
  const sePct = seMuted ? 0 : Math.round(seVolume * 100);
  const seSliderPct = Math.round(seVolume * 100);

  const bgmIcon = (bgmMuted || bgmSliderPct === 0) ? '🔇' : (bgmSliderPct < 40 ? '🔉' : '🔊');
  const seIcon = (seMuted || seSliderPct === 0) ? '🔇' : (seSliderPct < 40 ? '🔉' : '🔊');
  const bgmLabel = bgmMuted || bgmSliderPct === 0 ? 'OFF' : `${bgmSliderPct}%`;
  const seLabel = seMuted || seSliderPct === 0 ? 'OFF' : `${seSliderPct}%`;

  const applyChannelUi = (sliderId, valId, muteId, sliderPct, displayVal, icon, muted) => {
    const slider = document.getElementById(sliderId);
    if (slider && slider.value !== String(sliderPct)) slider.value = String(sliderPct);
    const valEl = document.getElementById(valId);
    if (valEl) valEl.textContent = displayVal;
    const muteBtn = document.getElementById(muteId);
    if (muteBtn) {
      muteBtn.textContent = icon;
      muteBtn.classList.toggle('is-muted', muted);
      muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }
  };

  // トップ画面 & ヘッダーポップオーバーを同一設定で同期
  applyChannelUi('start-bgm-volume', 'start-bgm-vol-val', 'start-bgm-mute-btn', bgmSliderPct, bgmLabel, bgmIcon, bgmPct === 0);
  applyChannelUi('start-se-volume', 'start-se-vol-val', 'start-se-mute-btn', seSliderPct, seLabel, seIcon, sePct === 0);
  applyChannelUi('audio-bgm-slider', 'audio-bgm-val', 'audio-bgm-mute', bgmSliderPct, bgmLabel, bgmIcon, bgmPct === 0);
  applyChannelUi('audio-se-slider', 'audio-se-val', 'audio-se-mute', seSliderPct, seLabel, seIcon, sePct === 0);

  const hdrBtn = document.getElementById('btn-hdr-audio');
  if (hdrBtn) {
    const bothOff = (bgmPct === 0 && sePct === 0);
    const anyOff = (bgmPct === 0 || sePct === 0);
    hdrBtn.textContent = bothOff ? '🔇' : (anyOff || Math.max(bgmPct, sePct) < 40 ? '🔉' : '🔊');
    hdrBtn.classList.toggle('is-muted', bothOff);
  }
}

function syncBgmVolumeUi() {
  syncAudioSettingsUi();
}

function positionAudioPopover() {
  const pop = document.getElementById('audio-popover');
  const btn = document.getElementById('btn-hdr-audio');
  if (!pop || !btn) return;
  const r = btn.getBoundingClientRect();
  const top = Math.max(8, Math.round(r.bottom + 6));
  pop.style.top = `${top}px`;
  const popW = pop.offsetWidth || Math.min(304, window.innerWidth - 16);
  const maxRight = Math.max(8, window.innerWidth - popW - 8);
  const right = Math.max(8, Math.min(maxRight, Math.round(window.innerWidth - r.right)));
  pop.style.right = `${right}px`;
}

function openAudioPopover() {
  const pop = document.getElementById('audio-popover');
  const btn = document.getElementById('btn-hdr-audio');
  if (!pop) return;
  syncAudioSettingsUi();
  positionAudioPopover();
  pop.classList.add('show');
  if (btn) btn.setAttribute('aria-expanded', 'true');
  attachAudioPopoverOutsideHooks();
}

function closeAudioPopover() {
  const pop = document.getElementById('audio-popover');
  const btn = document.getElementById('btn-hdr-audio');
  if (!pop) return;
  pop.classList.remove('show');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleAudioPopover(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const pop = document.getElementById('audio-popover');
  if (!pop) return;
  if (pop.classList.contains('show')) {
    closeAudioPopover();
  } else {
    openAudioPopover();
  }
}

function attachAudioPopoverOutsideHooks() {
  if (audioPopoverHooksAttached) return;
  audioPopoverHooksAttached = true;
  document.addEventListener('pointerdown', (ev) => {
    const pop = document.getElementById('audio-popover');
    if (!pop || !pop.classList.contains('show')) return;
    const btn = document.getElementById('btn-hdr-audio');
    if (pop.contains(ev.target) || (btn && btn.contains(ev.target))) return;
    closeAudioPopover();
  }, { capture: true, passive: true });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const pop = document.getElementById('audio-popover');
      if (pop && pop.classList.contains('show')) closeAudioPopover();
    }
  });
  window.addEventListener('resize', () => {
    const pop = document.getElementById('audio-popover');
    if (pop && pop.classList.contains('show')) positionAudioPopover();
  });
}

function attachBgmUnlockHooks() {
  if (bgmUnlockAttached) return;
  bgmUnlockAttached = true;

  const onUserGesture = () => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const tryStart = () => {
      if (desiredBgmRole === 'none' || bgmMuted || bgmVolume <= 0.0001 || document.hidden) return;
      const targetKey = resolveBgmTrackKey(desiredBgmRole, desiredBgmDiff, desiredBgmSimMin);
      if (!targetKey || (pendingBgmKey && pendingBgmKey === targetKey)) return;
      if (activeBgmPlayer && activeBgmKey === targetKey && activeBgmPlayer.isPlaying && !activeBgmPlayer.isFadingOut) return;
      ensureDesiredBgmPlaying({ fadeInSec: 0.35 });
    };
    if (ctx.state === 'suspended') {
      try {
        ctx.resume().then(() => {
          setTimeout(tryStart, 0);
        }).catch(() => {});
      } catch (e) {}
    } else if (ctx.state === 'running') {
      setTimeout(tryStart, 0);
    }
  };

  const cleanupIfRunning = () => {
    const ctx = audioCtx;
    if (ctx && ctx.state === 'running') {
      document.removeEventListener('click', gestureWrapper, true);
      document.removeEventListener('keydown', gestureWrapper, true);
      document.removeEventListener('touchstart', gestureWrapper, true);
      bgmUnlockAttached = false;
    }
  };

  function gestureWrapper() {
    onUserGesture();
    setTimeout(cleanupIfRunning, 80);
  }

  document.addEventListener('click', gestureWrapper, { capture: true, passive: true });
  document.addEventListener('keydown', gestureWrapper, { capture: true, passive: true });
  document.addEventListener('touchstart', gestureWrapper, { capture: true, passive: true });
}

function fadeOutTrackedBgmPlayer(player, fadeSec, disposeGraph = true) {
  if (!player) return;
  fadingBgmPlayers.add(player);
  player._onFadeOutDone = () => {
    fadingBgmPlayers.delete(player);
  };
  player.fadeOutAndStop(fadeSec, disposeGraph);
}

function stopAllFadingBgmPlayers(fadeSec = 0.04) {
  for (const fp of Array.from(fadingBgmPlayers)) {
    fp._onFadeOutDone = () => {
      fadingBgmPlayers.delete(fp);
    };
    fp.fadeOutAndStop(fadeSec, true);
  }
}

async function startBgmTrackByKey(targetKey, { fadeInSec = 0.35 } = {}, seq = bgmTransitionSeq) {
  if (bgmMuted || bgmVolume <= 0.0001) {
    pendingBgmKey = null;
    return false;
  }
  if (typeof document !== 'undefined' && document.hidden) {
    pendingBgmKey = null;
    return false;
  }
  const tracks = window.GAME_BGM_TRACKS || {};
  const track = tracks[targetKey];
  const engine = window.GameBgmEngine;
  if (!track || !engine || !engine.GameBgmPlayer) return false;

  const ctx = ensureAudioContext();
  if (!ctx) return false;

  pendingBgmKey = targetKey;
  if (ctx.state !== 'running') {
    attachBgmUnlockHooks();
    try {
      await Promise.race([
        ctx.resume(),
        new Promise(resolve => setTimeout(resolve, 60)),
      ]);
    } catch (e) {}
    if (seq !== bgmTransitionSeq || ctx.state !== 'running' || bgmMuted || bgmVolume <= 0.0001 || (typeof document !== 'undefined' && document.hidden)) {
      if (seq === bgmTransitionSeq) pendingBgmKey = null;
      return false;
    }
  }
  if (seq !== bgmTransitionSeq || bgmMuted || bgmVolume <= 0.0001) {
    if (seq === bgmTransitionSeq) pendingBgmKey = null;
    return false;
  }

  const player = new engine.GameBgmPlayer({
    ctx,
    track,
    initialVolume: getEffectiveBgmVolume(),
  });
  activeBgmPlayer = player;
  activeBgmKey = targetKey;

  try {
    await player.play(track, { fadeInSec });
  } catch (e) {
    try { player.dispose(); } catch (_) {}
    if (activeBgmPlayer === player) {
      activeBgmPlayer = null;
      activeBgmKey = null;
    }
    if (seq === bgmTransitionSeq) pendingBgmKey = null;
    return false;
  }

  if (seq === bgmTransitionSeq) pendingBgmKey = null;
  if (seq !== bgmTransitionSeq) {
    fadeOutTrackedBgmPlayer(player, 0.2, true);
    return false;
  }
  return true;
}

async function transitionToBgmTrack(targetKey, { fadeOutSec = 0.45, fadeInSec = 0.35 } = {}) {
  const seq = ++bgmTransitionSeq;
  if (fadingBgmPlayers.size > 0) {
    stopAllFadingBgmPlayers(0.08);
  }
  if (activeBgmPlayer) {
    const prev = activeBgmPlayer;
    const wasAudible = !!(!prev.paused && prev.isPlaying && getEffectiveBgmVolume() > 0.0001 && prev.graph && prev.ctx);
    activeBgmPlayer = null;
    activeBgmKey = null;
    fadeOutTrackedBgmPlayer(prev, fadeOutSec, true);
    if (wasAudible) {
      const waitMs = Math.ceil((Math.max(0.08, Number(fadeOutSec) || 0.08) + 0.1) * 1000);
      await new Promise(resolve => setTimeout(resolve, waitMs));
      if (seq !== bgmTransitionSeq) return false;
    }
  }
  if (bgmMuted || bgmVolume <= 0.0001) {
    pendingBgmKey = null;
    return false;
  }
  return startBgmTrackByKey(targetKey, { fadeInSec }, seq);
}

function ensureDesiredBgmPlaying({ fadeInSec = 0.35 } = {}) {
  const targetKey = resolveBgmTrackKey(desiredBgmRole, desiredBgmDiff, desiredBgmSimMin);
  if (!targetKey) return Promise.resolve(false);
  if (bgmMuted || bgmVolume <= 0.0001) {
    if (activeBgmPlayer) {
      const prev = activeBgmPlayer;
      activeBgmPlayer = null;
      activeBgmKey = null;
      fadeOutTrackedBgmPlayer(prev, 0.04, true);
    }
    stopAllFadingBgmPlayers(0.04);
    return Promise.resolve(false);
  }
  if (
    activeBgmPlayer &&
    activeBgmKey === targetKey &&
    activeBgmPlayer.isPlaying &&
    !activeBgmPlayer.isFadingOut
  ) {
    activeBgmPlayer.setVolume(getEffectiveBgmVolume());
    return Promise.resolve(true);
  }
  return transitionToBgmTrack(targetKey, { fadeOutSec: 0.45, fadeInSec });
}

/**
 * 画面状態・難易度・時刻に応じた BGM へ滑らかに切り替える（旧曲のフェードアウト完了後に次曲を再生）
 * - トップ／リザルト画面: 96 BPM
 * - ゲーム画面: 「魔」以外は 12:00〜19:59 が 130 BPM、20:00〜 が 116 BPM（「魔」は終日 134 BPM）
 */
function playBgmForState(role, diffId = 'normal', { fadeOutSec = 0.5, fadeInSec = 0.35, simMin = null } = {}) {
  desiredBgmRole = role || 'none';
  desiredBgmDiff = diffId || 'normal';
  if (simMin !== null && simMin !== undefined) desiredBgmSimMin = simMin;
  if (desiredBgmRole === 'title' || desiredBgmRole === 'none') bgmDuckFactor = 1.0;
  const targetKey = resolveBgmTrackKey(desiredBgmRole, desiredBgmDiff, desiredBgmSimMin);

  if (!targetKey) {
    return stopBgmWithFadeOut(fadeOutSec);
  }
  if (bgmMuted || bgmVolume <= 0.0001) {
    bgmTransitionSeq++;
    pendingBgmKey = null;
    if (activeBgmPlayer) {
      const prev = activeBgmPlayer;
      activeBgmPlayer = null;
      activeBgmKey = null;
      fadeOutTrackedBgmPlayer(prev, 0.04, true);
    }
    stopAllFadingBgmPlayers(0.04);
    return Promise.resolve(false);
  }

  if (
    activeBgmPlayer &&
    activeBgmKey === targetKey &&
    activeBgmPlayer.isPlaying &&
    !activeBgmPlayer.isFadingOut
  ) {
    activeBgmPlayer.setVolume(getEffectiveBgmVolume());
    return Promise.resolve(true);
  }

  return transitionToBgmTrack(targetKey, { fadeOutSec, fadeInSec });
}

function syncGameBgmForTime(diffId, simMin) {
  if (desiredBgmRole !== 'game') return;
  const prevKey = resolveBgmTrackKey('game', desiredBgmDiff, desiredBgmSimMin);
  desiredBgmDiff = diffId || desiredBgmDiff;
  if (simMin !== null && simMin !== undefined) desiredBgmSimMin = simMin;
  const nextKey = resolveBgmTrackKey('game', desiredBgmDiff, desiredBgmSimMin);
  if (nextKey && (nextKey !== prevKey || (activeBgmPlayer && activeBgmKey !== nextKey))) {
    playBgmForState('game', desiredBgmDiff, { fadeOutSec: 1.4, fadeInSec: 0.8, simMin: desiredBgmSimMin });
  }
}

/**
 * 再生中の BGM をぶつ切りにせずフェードアウトさせて停止する
 */
function stopBgmWithFadeOut(fadeSec = 1.6) {
  desiredBgmRole = 'none';
  bgmTransitionSeq++;
  pendingBgmKey = null;
  if (activeBgmPlayer) {
    const prev = activeBgmPlayer;
    activeBgmPlayer = null;
    activeBgmKey = null;
    fadeOutTrackedBgmPlayer(prev, fadeSec, true);
  }
  return Promise.resolve(true);
}

function setBgmVolumePercent(pct, persist = true) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  bgmVolume = clamped / 100;
  if (clamped > 0) {
    lastNonZeroBgmVolume = bgmVolume;
    bgmMuted = false;
  } else {
    bgmMuted = true;
  }

  if (persist) saveAudioSettings();

  if (bgmMuted || bgmVolume <= 0.0001) {
    stopAllFadingBgmPlayers(0.04);
  }
  let resumedExisting = false;
  if (activeBgmPlayer && !activeBgmPlayer.isFadingOut) {
    const effVol = getEffectiveBgmVolume();
    activeBgmPlayer.setVolume(effVol);
    if (effVol <= 0.0001) {
      if (activeBgmPlayer.isPlaying && typeof activeBgmPlayer.pause === 'function') {
        activeBgmPlayer.pause();
      }
    } else if (activeBgmPlayer.paused && typeof activeBgmPlayer.resume === 'function') {
      activeBgmPlayer.resume().catch(() => {});
      resumedExisting = true;
    }
  }
  syncAudioSettingsUi();

  // ユーザーが音量バーに触れた時点で未起動なら BGM を即座に開始する
  if (!bgmMuted && bgmVolume > 0.0001 && desiredBgmRole !== 'none' && !resumedExisting) {
    if (!(activeBgmPlayer && activeBgmPlayer.isPlaying && !activeBgmPlayer.isFadingOut)) {
      ensureDesiredBgmPlaying({ fadeInSec: 0.25 });
    }
  }
}

function toggleBgmMute() {
  if (!bgmMuted && bgmVolume > 0) {
    bgmMuted = true;
  } else {
    bgmMuted = false;
    if (bgmVolume <= 0) {
      bgmVolume = Math.max(0.1, lastNonZeroBgmVolume || 0.5);
    }
  }
  saveAudioSettings();
  if (bgmMuted || bgmVolume <= 0.0001) {
    stopAllFadingBgmPlayers(0.04);
  }
  let resumedExisting = false;
  if (activeBgmPlayer && !activeBgmPlayer.isFadingOut) {
    const effVol = getEffectiveBgmVolume();
    activeBgmPlayer.setVolume(effVol);
    if (effVol <= 0.0001) {
      if (activeBgmPlayer.isPlaying && typeof activeBgmPlayer.pause === 'function') {
        activeBgmPlayer.pause();
      }
    } else if (activeBgmPlayer.paused && typeof activeBgmPlayer.resume === 'function') {
      activeBgmPlayer.resume().catch(() => {});
      resumedExisting = true;
    }
  }
  syncAudioSettingsUi();
  if (!bgmMuted && bgmVolume > 0.0001 && desiredBgmRole !== 'none' && !resumedExisting) {
    if (!(activeBgmPlayer && activeBgmPlayer.isPlaying && !activeBgmPlayer.isFadingOut)) {
      ensureDesiredBgmPlaying({ fadeInSec: 0.25 });
    }
  }
}

function setSeVolumePercent(pct, persist = true, preview = false) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  seVolume = clamped / 100;
  if (clamped > 0) {
    lastNonZeroSeVolume = seVolume;
    seMuted = false;
  } else {
    seMuted = true;
  }
  if (persist) saveAudioSettings();
  syncSeMasterGain();
  syncAudioSettingsUi();
  if (preview && !seMuted && seVolume > 0) {
    playSe('ui', 'click');
  }
}

function toggleSeMute() {
  if (!seMuted && seVolume > 0) {
    seMuted = true;
  } else {
    seMuted = false;
    if (seVolume <= 0) {
      seVolume = Math.max(0.1, lastNonZeroSeVolume || 1.0);
    }
  }
  saveAudioSettings();
  syncSeMasterGain();
  syncAudioSettingsUi();
  if (!seMuted && seVolume > 0) {
    playSe('ui', 'click');
  }
}

function initBgmSystem() {
  const saved = loadSavedAudioSettings();
  bgmVolume = saved.bgmVolume / 100;
  bgmMuted = !!saved.bgmMuted;
  if (bgmVolume > 0) lastNonZeroBgmVolume = bgmVolume;
  seVolume = saved.seVolume / 100;
  seMuted = !!saved.seMuted;
  if (seVolume > 0) lastNonZeroSeVolume = seVolume;
  syncSeMasterGain();
  syncAudioSettingsUi();
  attachAudioPopoverOutsideHooks();
  attachBgmUnlockHooks();
  if (typeof document !== 'undefined' && !window._koseiVisibilityHooked) {
    window._koseiVisibilityHooked = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (audioCtx && audioCtx.state === 'running') {
          try { audioCtx.suspend().catch(() => {}); } catch (e) {}
        }
      } else {
        if (typeof lastFrameTs !== 'undefined') lastFrameTs = performance.now();
        if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
          try {
            audioCtx.resume().then(() => {
              if (!document.hidden && desiredBgmRole !== 'none') {
                ensureDesiredBgmPlaying({ fadeInSec: 0.25 });
              }
            }).catch(() => {
              attachBgmUnlockHooks();
            });
          } catch (e) {
            attachBgmUnlockHooks();
          }
          setTimeout(() => {
            if (!document.hidden && audioCtx && audioCtx.state !== 'running') {
              attachBgmUnlockHooks();
            }
          }, 150);
        } else if (audioCtx && audioCtx.state === 'running' && desiredBgmRole !== 'none') {
          ensureDesiredBgmPlaying({ fadeInSec: 0.25 });
        }
      }
    });
  }
  playBgmForState('title', typeof selectedDifficulty !== 'undefined' ? selectedDifficulty : 'normal', {
    fadeOutSec: 0.3,
    fadeInSec: 0.4,
  });
}
