/**
 * Game BGM Engine Bundle (UnisonFilterSynth + GameBgmPlayer)
 * Exported by: J-Fusion & Train BGM Studio Ver.0.28b
 *
 * - ビルド不要 / file:// 直開き対応 / ES Modules 不使用
 * - 楽曲専用 .js (window.GAME_BGM_TRACK / window.GAME_BGM_TRACKS) をそのまま読み込んでループ再生できます。
 *
 * [API]
 *   const { GameBgmPlayer } = window.GameBgmEngine;
 *   const bgm = new GameBgmPlayer({ track: window.GAME_BGM_TRACK, maxPolyphony: 32 });
 *   await bgm.play();                    // 再生開始（track を指定して play(trackData) も可）
 *   bgm.pause();                         // 一時停止（位置保持・余韻フェード停止）
 *   await bgm.resume();                  // 再開
 *   bgm.stop();                          // 停止（先頭に戻す・余韻フェード停止）
 *   bgm.dispose();                       // 解放（自前 AudioContext をクローズ）
 *   bgm.setVolume(0.5);                  // 音量設定 (0.0 .. 1.0)
 *   bgm.setMuted(true / false);          // ミュート切替
 *   bgm.setBpm(120);                     // テンポ動的変更 (60 .. 180)
 *   bgm.setUseSynth(true / false);       // UnisonFilterSynth ON / Simple Osc OFF 切替
 *   bgm.setPartEnabled('lead', true);    // パート別 ON / MUTE 切替 (lead/bass/chord/arp/drums)
 *   bgm.setLeadEnabled(true / false);    // LEAD ON / MUTE 切替
 *   bgm.setDelayEnabled(true / false);   // DELAY ON / OFF 切替
 */
(function (global) {
  'use strict';

  class UnisonFilterSynth {
    /**
     * @param {AudioContext} ctx
     * @param {AudioNode} [destination] 出力先（省略時は ctx.destination）
     * @param {object} [options]
     * @param {boolean} [options.offline=false] オフライン書き出し時はボイス上限なし＆onended切断省略
     * @param {number} [options.maxPolyphony=32] リアルタイム時のソフト同時発音数上限（古い余韻から静かに回収）
     */
    constructor(ctx, destination = ctx.destination, { offline = false, maxPolyphony = 32 } = {}) {
      this.ctx = ctx;
      this.destination = destination;
      this.offline = Boolean(offline);
      this.maxPolyphony = this.offline ? Infinity : Math.max(4, Number(maxPolyphony) || 32);
      this.maxFreq = Math.min(20000, ctx.sampleRate * 0.45);
      this._activeVoices = [];
    }

    /**
     * 同時発音数上限を超えた際、リリース済みの最も古い余韻から静かに回収する
     */
    _enforcePolyphony(now) {
      if (this.offline || !Number.isFinite(this.maxPolyphony)) return;
      const list = this._activeVoices;

      // 既に停止時刻を過ぎたボイスを掃除
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].cleaned || list[i].stopAt <= now) {
          list.splice(i, 1);
        }
      }

      while (list.length >= this.maxPolyphony) {
        let victimIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          // リリース済みボイスを最優先で回収（早い releaseAt ほど優先）
          const score = v.released ? v.releaseAt : (v.startedAt + 1e9);
          if (score < bestScore) {
            bestScore = score;
            victimIdx = i;
          }
        }
        if (victimIdx < 0) break;
        const [victim] = list.splice(victimIdx, 1);
        victim.forceStop(now, 0.01);
      }
    }

    /**
     * 発音中の全ボイスを短時間フェードアウトして安全に停止する
     */
    stopAll(fadeSec = 0.025) {
      const now = this.ctx.currentTime;
      const voices = this._activeVoices.splice(0, this._activeVoices.length);
      for (const v of voices) {
        v.forceStop(now, fadeSec);
      }
    }

    /**
     * MIDIノート番号を周波数(Hz)に変換
     */
    static midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    /**
     * 非線形(pow 1.65)・非対称(+4% on positive side)のデチューン値(cent)とパン位置(-1..1)を生成
     */
    static computeUnisonLayout(voices, detuneSpread, stereoSpread) {
      if (voices <= 1) {
        return [{ detune: 0, pan: 0 }];
      }

      const layout = [];
      const mid = (voices - 1) / 2;

      for (let i = 0; i < voices; i++) {
        const norm = (i - mid) / mid;
        const sign = Math.sign(norm);
        const abs = Math.abs(norm);

        const asymmetry = sign > 0 ? 1.04 : 1.0;
        const detune = sign * Math.pow(abs, 1.65) * detuneSpread * asymmetry;
        const pan = norm * stereoSpread;

        layout.push({ detune, pan });
      }
      return layout;
    }

    /**
     * ノート発音を開始し、停止用ハンドル(release関数)を返す
     */
    noteOn(midi, preset, { velocity = 0.8, time = this.ctx.currentTime } = {}) {
      const ctx = this.ctx;
      const freq = UnisonFilterSynth.midiToFreq(midi);
      const vel = Math.max(0.01, Math.min(1.0, Number.isFinite(velocity) ? velocity : 0.8));
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);

      this._enforcePolyphony(t0);

      const safePreset = (preset && typeof preset === 'object') ? preset : {};
      const {
        voices: rawVoices = 3,
        wave = 'sawtooth',
        subOsc = { enabled: false, wave: 'square', gain: 0.35, octave: -1 },
        detuneSpread = 15,
        stereoSpread = 0.7,
        gain = 0.25,
        filter: rawFilter = {},
        amp: rawAmp = {},
      } = safePreset;

      const voices = Math.max(1, Math.min(8, Math.round(Number(rawVoices) || 1)));
      const fCfg = (rawFilter && typeof rawFilter === 'object') ? rawFilter : {};
      const aCfg = (rawAmp && typeof rawAmp === 'object') ? rawAmp : {};

      // 1. ゲイン・フィルター・アンプ段の構築
      const preGain = ctx.createGain();
      const totalSources = voices + (subOsc?.enabled ? 1 : 0);
      preGain.gain.setValueAtTime(1 / Math.sqrt(totalSources), t0);

      const filterStages = fCfg.stages === 2 ? 2 : 1;
      const filters = [];
      const rawQ = Math.max(0.1, Math.min(18, Number(fCfg.q ?? 1.0) || 1.0));
      const stageQ = filterStages === 2
        ? Math.max(0.7, Math.sqrt(rawQ))
        : rawQ;

      for (let s = 0; s < filterStages; s++) {
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.Q.setValueAtTime(stageQ, t0);
        filters.push(lpf);
      }

      const ampGain = ctx.createGain();
      ampGain.gain.setValueAtTime(0, 0);
      ampGain.gain.setValueAtTime(0.0001, t0);

      let tailNode = preGain;
      for (const f of filters) {
        tailNode.connect(f);
        tailNode = f;
      }
      tailNode.connect(ampGain);
      ampGain.connect(this.destination);

      // 2. オシレーター群（ユニゾン＆ステレオ配置・微小ジッターで位相分散し自然なアナログユニゾン感を維持）
      const oscNodes = [];
      const layout = UnisonFilterSynth.computeUnisonLayout(voices, detuneSpread, stereoSpread);
      const canPan = stereoSpread > 0 && typeof ctx.createStereoPanner === 'function';

      for (let i = 0; i < layout.length; i++) {
        const { detune, pan } = layout[i];
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime(detune, t0);

        const jitter = i === 0 ? 0 : (this.offline ? 0 : Math.random() * 0.0015);

        if (canPan && Math.abs(pan) >= 0.001) {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(pan, t0);
          osc.connect(panner);
          panner.connect(preGain);
        } else {
          osc.connect(preGain);
        }

        osc.start(t0 + jitter);
        oscNodes.push(osc);
      }

      // サブオシレーター（中央固定・octave対応）
      if (subOsc?.enabled) {
        const sub = ctx.createOscillator();
        const subGainNode = ctx.createGain();
        const octRatio = Math.pow(2, subOsc.octave ?? -1);

        sub.type = subOsc.wave ?? 'square';
        sub.frequency.setValueAtTime(freq * octRatio, t0);
        subGainNode.gain.setValueAtTime(subOsc.gain ?? 0.35, t0);

        sub.connect(subGainNode);
        subGainNode.connect(preGain);
        sub.start(t0);

        oscNodes.push(sub);
      }

      // 3. フィルターエンベロープ（キートラッキング＆ベロシティ連動）
      const clampFreq = (hz) => Math.max(25, Math.min(this.maxFreq, hz));
      const baseCutoff = clampFreq(freq * (fCfg.keyTrack ?? 1.0) + (fCfg.baseHz ?? 0));
      const velCurve = Math.pow(vel, fCfg.velSensitivity ?? 1.3);
      const peakCutoff = clampFreq(baseCutoff + (fCfg.envAmount ?? 3000) * velCurve);
      const sustainCutoff = clampFreq(baseCutoff + (peakCutoff - baseCutoff) * (fCfg.sustain ?? 0.2));

      const fAtk = Math.max(0.002, fCfg.attack ?? 0.01);
      const fDec = Math.max(0.01, fCfg.decay ?? 0.25);

      for (const lpf of filters) {
        lpf.frequency.setValueAtTime(baseCutoff, t0);
        lpf.frequency.exponentialRampToValueAtTime(peakCutoff, t0 + fAtk);
        lpf.frequency.setTargetAtTime(sustainCutoff, t0 + fAtk, fDec / 3);
      }

      // 4. アンプエンベロープ（指数減衰）
      const peakAmp = Math.max(0.0002, gain * vel);
      const sustainAmp = Math.max(0.0001, peakAmp * (aCfg.sustain ?? 0.7));
      const aAtk = Math.max(0.002, aCfg.attack ?? 0.01);
      const aDec = Math.max(0.01, aCfg.decay ?? 0.2);

      ampGain.gain.setValueAtTime(0.0001, t0);
      ampGain.gain.linearRampToValueAtTime(peakAmp, t0 + aAtk);
      ampGain.gain.setTargetAtTime(sustainAmp, t0 + aAtk, aDec / 3);

      // 5. リリース＆軽量ノード解放管理（終端 ampGain のみ 1 回切断してグラフロック競合を大幅削減）
      let stopScheduled = false;
      const cleanupNodes = () => {
        if (voiceRecord.cleaned) return;
        voiceRecord.cleaned = true;
        const idx = this._activeVoices.indexOf(voiceRecord);
        if (idx >= 0) this._activeVoices.splice(idx, 1);
        try {
          ampGain.disconnect();
        } catch (_) {}
      };

      const scheduleOscStop = (stopAt) => {
        if (stopScheduled) return;
        stopScheduled = true;
        voiceRecord.stopAt = stopAt;
        oscNodes.forEach((osc, idx) => {
          try {
            osc.stop(stopAt);
          } catch (_) {}
          if (idx === 0 && !this.offline) {
            osc.onended = cleanupNodes;
          }
        });
      };

      const forceStop = (now = ctx.currentTime, fadeSec = 0.012) => {
        if (voiceRecord.cleaned) return;
        voiceRecord.released = true;
        const tCut = Math.max(ctx.currentTime, now);
        const safeFade = Math.max(0.004, fadeSec);
        const tc = safeFade / 4;

        try {
          ampGain.gain.cancelScheduledValues(tCut);
          ampGain.gain.setTargetAtTime(0, tCut, tc);
        } catch (_) {}

        const cutStop = tCut + safeFade + 0.015;
        if (!stopScheduled) {
          scheduleOscStop(cutStop);
        } else {
          voiceRecord.stopAt = Math.min(voiceRecord.stopAt, cutStop);
          if (!this.offline) {
            const delayMs = Math.max(0, (cutStop - ctx.currentTime) * 1000) + 12;
            setTimeout(cleanupNodes, delayMs);
          }
        }
      };

      const voiceRecord = {
        startedAt: t0,
        released: false,
        releaseAt: Infinity,
        stopAt: Infinity,
        cleaned: false,
        forceStop,
      };
      if (!this.offline) {
        this._activeVoices.push(voiceRecord);
      }

      const release = (releaseTime = ctx.currentTime) => {
        if (voiceRecord.released) return;
        voiceRecord.released = true;

        const tRel = Math.max(t0 + 0.005, Number.isFinite(releaseTime) ? releaseTime : ctx.currentTime);
        voiceRecord.releaseAt = tRel;
        const fRel = Math.max(0.01, fCfg.release ?? 0.3);
        const aRel = Math.max(0.015, aCfg.release ?? 0.5);

        // 短尺ノートでリリースがアタック途中に来た場合もアタックを消失させず連続遷移
        for (const lpf of filters) {
          if (tRel < t0 + fAtk) {
            const fracF = Math.max(0, Math.min(1, (tRel - t0) / fAtk));
            const cutoffAtRel = clampFreq(baseCutoff * Math.pow(peakCutoff / baseCutoff, fracF));
            lpf.frequency.cancelScheduledValues(t0);
            lpf.frequency.setValueAtTime(baseCutoff, t0);
            lpf.frequency.exponentialRampToValueAtTime(cutoffAtRel, tRel);
          } else {
            lpf.frequency.cancelScheduledValues(tRel);
          }
          lpf.frequency.setTargetAtTime(baseCutoff, tRel, fRel / 3);
        }

        if (tRel < t0 + aAtk) {
          const fracA = Math.max(0, Math.min(1, (tRel - t0) / aAtk));
          const levelAtRel = Math.max(0.0001, 0.0001 + (peakAmp - 0.0001) * fracA);
          ampGain.gain.cancelScheduledValues(t0);
          ampGain.gain.setValueAtTime(0.0001, t0);
          ampGain.gain.linearRampToValueAtTime(levelAtRel, tRel);
        } else {
          ampGain.gain.cancelScheduledValues(tRel);
        }

        const tau = aRel / 3.5;
        ampGain.gain.setTargetAtTime(0.0001, tRel, tau);

        // 終端を 0 へフェードダウンしてからオシレーター停止（元の余韻長を維持）
        const fadeStart = tRel + Math.max(aRel * 1.55, 0.045);
        ampGain.gain.setTargetAtTime(0, fadeStart, 0.004);
        const stopAt = fadeStart + 0.03;

        scheduleOscStop(stopAt);
      };

      return { release, startedAt: t0 };
    }

    /**
     * シーケンサー向け：開始時刻と音の長さ(duration)を指定して発音
     */
    playNote(midi, preset, { velocity = 0.8, time = this.ctx.currentTime, duration = 0.5 } = {}) {
      const safeDur = Math.max(0.01, Number.isFinite(duration) ? duration : 0.5);
      const voice = this.noteOn(midi, preset, { velocity, time });
      voice.release(voice.startedAt + safeDur);
      return voice;
    }
  }

  function buildAudioGraph(ctx, { volume, bpm, delayCfg, delayEnabled = true, withAnalyser = false, offline = false, maxPolyphony = 32 }) {
    const safeVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.5));
    const safeBpm = Math.max(60, Math.min(180, Number(bpm) || 120));
    const cfg = delayCfg || { feedback: 0.22, lpf: 2600, wet: 0.16 };
    const safeFeedback = Math.max(0, Math.min(0.92, Number(cfg.feedback) || 0));
    const safeLpf = Math.max(100, Math.min(20000, Number(cfg.lpf) || 2600));
    const safeWet = Math.max(0, Math.min(1, Number(cfg.wet) || 0));

    const masterGain = ctx.createGain();
    masterGain.gain.value = safeVol;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const delayNode = ctx.createDelay(1.5);
    delayNode.delayTime.value = Math.min(1.4, (60 / safeBpm) * 0.75);

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = delayEnabled ? safeFeedback : 0;

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = safeLpf;

    const delayWet = ctx.createGain();
    delayWet.gain.value = delayEnabled ? safeWet : 0;

    compressor.connect(masterGain);
    compressor.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(masterGain);

    let analyser = null;
    if (withAnalyser) {
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.82;
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
    } else {
      masterGain.connect(ctx.destination);
    }

    const synth = new UnisonFilterSynth(ctx, compressor, { offline, maxPolyphony });

    const bufferSize = Math.floor(ctx.sampleRate * 0.5);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    if (offline) {
      let seed = 0x12345678;
      for (let i = 0; i < bufferSize; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        data[i] = (seed / 0x80000000) - 1;
      }
    } else {
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    const drumFilters = new Map();
    const getDrumFilter = (type, freq, q = 1) => {
      const key = `${type}_${freq}_${q}`;
      let f = drumFilters.get(key);
      if (!f) {
        f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        f.connect(masterGain);
        drumFilters.set(key, f);
      }
      return f;
    };

    return {
      ctx,
      offline,
      masterGain,
      compressor,
      analyser,
      delayNode,
      delayFeedback,
      delayFilter,
      delayWet,
      synth,
      noiseBuffer,
      getDrumFilter,
    };
  }

  function normalizeMelody(melody) {
    if (!Array.isArray(melody)) return [];
    return melody.map((item) => {
      if (Array.isArray(item)) {
        return { step: item[0], midi: item[1], dur: item[2], vel: item[3] };
      }
      return item;
    });
  }

  class GameBgmPlayer {
    constructor({ ctx = null, track = null, initialVolume = null, maxPolyphony = 32, onStep = null } = {}) {
      this.externalCtx = ctx;
      this.ctx = ctx || null;
      this.graph = null;
      this.track = null;
      this.melodyMap = new Map();

      this.bpm = 120;
      this._hasExplicitVolume = typeof initialVolume === 'number' && Number.isFinite(initialVolume);
      this.volume = this._hasExplicitVolume ? Math.max(0, Math.min(1, initialVolume)) : 0.5;
      this.maxPolyphony = Math.max(4, Number(maxPolyphony) || 32);
      this.muted = false;
      this.useSynth = true;
      this.partsEnabled = { lead: true, bass: true, chord: true, arp: true, drums: true };
      this.delayEnabled = true;

      this.isPlaying = false;
      this.paused = false;
      this.currentStep = 0;
      this.nextNoteTime = 0;
      this.timerId = null;
      this._playToken = 0;
      this._stepTimers = new Set();
      this._disposed = false;
      this.onStep = onStep;

      if (track) {
        this.loadTrack(track);
      } else if (global.GAME_BGM_TRACK) {
        this.loadTrack(global.GAME_BGM_TRACK);
      }
    }

    _clearStepTimers() {
      for (const id of this._stepTimers) {
        clearTimeout(id);
      }
      this._stepTimers.clear();
    }

    _silenceActiveSound(fadeSec = 0.025) {
      if (!this.graph || !this.ctx) return;
      if (this.graph.synth && typeof this.graph.synth.stopAll === 'function') {
        this.graph.synth.stopAll(fadeSec);
      }
      const t = this.ctx.currentTime;
      if (this.graph.delayFeedback) {
        this.graph.delayFeedback.gain.setTargetAtTime(0, t, 0.01);
      }
      if (this.graph.delayWet) {
        this.graph.delayWet.gain.setTargetAtTime(0, t, 0.01);
      }
    }

    loadTrack(trackData) {
      if (!trackData || !Array.isArray(trackData.chords) || trackData.chords.length === 0) {
        throw new Error('有効な楽曲データではありません。');
      }
      const wasPlaying = this.isPlaying;
      if (wasPlaying) {
        this._clearStepTimers();
        this._silenceActiveSound(0.02);
      }

      this.track = trackData;
      this.bpm = Math.max(60, Math.min(180, Math.round(Number(trackData.bpm) || 120)));
      if (typeof trackData.useSynth === 'boolean') this.useSynth = trackData.useSynth;
      if (trackData.partsEnabled && typeof trackData.partsEnabled === 'object') {
        this.partsEnabled = {
          lead: trackData.partsEnabled.lead !== false,
          bass: trackData.partsEnabled.bass !== false,
          chord: trackData.partsEnabled.chord !== false,
          arp: trackData.partsEnabled.arp !== false,
          drums: trackData.partsEnabled.drums !== false,
        };
      } else if (typeof trackData.leadEnabled === 'boolean') {
        this.partsEnabled.lead = trackData.leadEnabled;
      }
      if (typeof trackData.delayEnabled === 'boolean') this.delayEnabled = trackData.delayEnabled;
      if (!this._hasExplicitVolume && this.graph === null && typeof trackData.volume === 'number' && Number.isFinite(trackData.volume)) {
        this.volume = Math.max(0, Math.min(1, trackData.volume));
      }

      this.melodyMap.clear();
      for (const n of normalizeMelody(trackData.melody)) {
        let list = this.melodyMap.get(n.step);
        if (!list) {
          list = [];
          this.melodyMap.set(n.step, list);
        }
        list.push(n);
      }

      this.currentStep = 0;
      if (wasPlaying && this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        this._syncDelay(0.04);
      } else {
        this._syncDelay(0);
      }
      this._syncGain();
      return this;
    }

    _initAudio() {
      if (this.graph) return;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        try {
          this.ctx = new AudioCtx({ latencyHint: 'playback' });
        } catch (_) {
          this.ctx = new AudioCtx();
        }
      }
      const delayCfg = (this.track && this.track.delayCfg) || { feedback: 0.22, lpf: 2600, wet: 0.16 };
      this.graph = buildAudioGraph(this.ctx, {
        volume: this.muted ? 0 : this.volume,
        bpm: this.bpm,
        delayCfg,
        delayEnabled: this.delayEnabled,
        withAnalyser: false,
        maxPolyphony: this.maxPolyphony,
      });
    }

    _syncGain() {
      if (!this.graph || !this.ctx) return;
      const target = this.muted ? 0 : this.volume;
      this.graph.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }

    _syncDelay(startOffset = 0) {
      if (!this.graph || !this.ctx || !this.track) return;
      const t = this.ctx.currentTime + Math.max(0, Number(startOffset) || 0);
      const dotted8th = Math.min(1.4, (60 / this.bpm) * 0.75);
      const cfg = this.track.delayCfg || { feedback: 0.22, lpf: 2600, wet: 0.16 };
      const safeFb = Math.max(0, Math.min(0.92, Number(cfg.feedback) || 0));
      const safeLpf = Math.max(100, Math.min(20000, Number(cfg.lpf) || 2600));
      const safeWet = Math.max(0, Math.min(1, Number(cfg.wet) || 0));
      this.graph.delayNode.delayTime.setTargetAtTime(dotted8th, t, 0.035);
      this.graph.delayFeedback.gain.setTargetAtTime(this.delayEnabled ? safeFb : 0, t, 0.04);
      this.graph.delayFilter.frequency.setTargetAtTime(safeLpf, t, 0.04);
      this.graph.delayWet.gain.setTargetAtTime(this.delayEnabled ? safeWet : 0, t, 0.04);
    }

    async play(trackData = null) {
      if (this._disposed) {
        throw new Error('dispose() 済みの GameBgmPlayer は再利用できません。');
      }
      if (trackData) {
        this.loadTrack(trackData);
      } else if (!this.track && global.GAME_BGM_TRACK) {
        this.loadTrack(global.GAME_BGM_TRACK);
      }
      if (!this.track) throw new Error('楽曲データがロードされていません。');

      const token = ++this._playToken;
      this._initAudio();
      if (this.ctx.state !== 'running') {
        await this.ctx.resume();
      }
      if (token !== this._playToken || this._disposed) return false;

      const wasPlaying = this.isPlaying;
      if (wasPlaying) {
        this._clearStepTimers();
        this._silenceActiveSound(0.02);
      }

      this.paused = false;
      this.currentStep = 0;
      this._syncDelay(wasPlaying ? 0.04 : 0);
      this._syncGain();
      this.isPlaying = true;
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
      }
      this.timerId = setInterval(() => this._scheduler(), 20);
      return true;
    }

    stop() {
      this._playToken++;
      this.isPlaying = false;
      this.paused = false;
      this.currentStep = 0;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      this._clearStepTimers();
      this._silenceActiveSound(0.025);
    }

    pause() {
      if (!this.isPlaying) return;
      this._playToken++;
      this.isPlaying = false;
      this.paused = true;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      this._clearStepTimers();
      this._silenceActiveSound(0.025);
    }

    async resume() {
      if (!this.paused || !this.track || this._disposed) return false;
      const token = ++this._playToken;
      this._initAudio();
      if (this.ctx.state !== 'running') {
        await this.ctx.resume();
      }
      if (token !== this._playToken || !this.paused || this._disposed) return false;
      this.paused = false;
      this.isPlaying = true;
      this._syncDelay();
      this._syncGain();
      this.nextNoteTime = this.ctx.currentTime + 0.08;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
      }
      this.timerId = setInterval(() => this._scheduler(), 20);
      return true;
    }

    dispose() {
      if (this._disposed) return;
      this.stop();
      this._disposed = true;
      if (this.graph) {
        try { this.graph.masterGain.disconnect(); } catch (_) {}
        try { this.graph.compressor.disconnect(); } catch (_) {}
        try { if (this.graph.limiter) this.graph.limiter.disconnect(); } catch (_) {}
        try { if (this.graph.drumBus) this.graph.drumBus.disconnect(); } catch (_) {}
        try { this.graph.delayNode.disconnect(); } catch (_) {}
        try { this.graph.delayFeedback.disconnect(); } catch (_) {}
        try { this.graph.delayFilter.disconnect(); } catch (_) {}
        try { this.graph.delayWet.disconnect(); } catch (_) {}
        this.graph = null;
      }
      if (!this.externalCtx && this.ctx && typeof this.ctx.close === 'function') {
        try { this.ctx.close(); } catch (_) {}
        this.ctx = null;
      }
    }

    setVolume(val) {
      this._hasExplicitVolume = true;
      this.volume = Math.max(0, Math.min(1, Number(val)));
      this._syncGain();
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      this._syncGain();
    }

    setBpm(val) {
      this.bpm = Math.max(60, Math.min(180, Math.round(Number(val) || 120)));
      this._syncDelay();
    }

    setUseSynth(flag) {
      this.useSynth = Boolean(flag);
    }

    setPartEnabled(partKey, flag) {
      if (Object.prototype.hasOwnProperty.call(this.partsEnabled, partKey)) {
        this.partsEnabled[partKey] = Boolean(flag);
      }
    }

    setLeadEnabled(flag) {
      this.setPartEnabled('lead', flag);
    }

    setDelayEnabled(flag) {
      this.delayEnabled = Boolean(flag);
      this._syncDelay();
    }

    _scheduler() {
      if (!this.isPlaying || !this.track || !this.ctx) return;
      const totalSteps = this.track.chords.length * 16;
      const stepDur = 60 / this.bpm / 4;
      if (!Number.isFinite(stepDur) || stepDur <= 0) return;
      const lookahead = 0.20;

      // 過去時刻に遅れたステップを 5ms 団子発音させず即座に現在時刻へ同期復帰
      if (this.nextNoteTime < this.ctx.currentTime - 0.005) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }

      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        const swingOffset = (this.track.swing > 0 && this.currentStep % 2 === 1)
          ? stepDur * this.track.swing
          : 0;
        this._scheduleStep(this.currentStep, this.nextNoteTime + swingOffset, stepDur);
        this.nextNoteTime += stepDur;
        this.currentStep = (this.currentStep + 1) % totalSteps;
      }
    }

    _isBarSectionB(bar) {
      if (this.track.sectionMode === 'B') return true;
      if (this.track.sectionMode === 'A') return false;
      return bar >= 8;
    }

    getActiveLeadPreset() {
      return this.track.synthPresets.lead;
    }

    getActivePartPresets() {
      const sp = (this.track && this.track.synthPresets) || {};
      return {
        lead: sp.lead,
        bass: sp.bass,
        chord: sp.chord,
        arp: sp.arp,
        drums: sp.drums || null,
      };
    }

    _scheduleStep(step, time, stepDur) {
      const bar = Math.floor(step / 16);
      const localStep = step % 16;
      const isB = this._isBarSectionB(bar);
      const chord = this.track.chords[bar];

      const partPresets = this.getActivePartPresets();
      const cfg = {
        track: this.track,
        melodyMap: this.melodyMap,
        useSynth: this.useSynth,
        partsEnabled: { ...this.partsEnabled },
        leadPreset: partPresets.lead,
        partPresets,
      };
      this._scheduleStepAudio(this.graph, cfg, { step, bar, localStep, isB, chord, time, stepDur });

      if (typeof this.onStep === 'function') {
        const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
        const token = this._playToken;
        const payload = { step, bar: bar + 1, barIndex: bar, localStep, isB, chordName: chord.name, bpm: this.bpm };
        const tid = setTimeout(() => {
          this._stepTimers.delete(tid);
          if (!this.isPlaying || token !== this._playToken) return;
          try {
            this.onStep(payload);
          } catch (_) {}
        }, delayMs);
        this._stepTimers.add(tid);
      }
    }

    _scheduleStepAudio(graph, cfg, { step, localStep, isB, chord, time, stepDur }) {
      const { track, melodyMap, useSynth, partsEnabled, leadPreset, partPresets } = cfg;
      const leadOn = partsEnabled ? partsEnabled.lead !== false : cfg.leadEnabled !== false;
      const resolvedPresets = partPresets || {
        lead: leadPreset || track.synthPresets.lead,
        bass: track.synthPresets.bass,
        chord: track.synthPresets.chord,
        arp: track.synthPresets.arp,
        drums: track.synthPresets.drums || null,
      };

      // 1. LEAD (supports both single note and polyphonic note array per step)
      if (leadOn) {
        const melEntry = melodyMap.get(step);
        if (melEntry) {
          const melList = Array.isArray(melEntry) ? melEntry : [melEntry];
          for (const mel of melList) {
            this._playPartNote(graph, track, 'lead', mel.midi, {
              velocity: mel.vel,
              time,
              duration: mel.dur * stepDur * (track.leadDurRatio ?? 0.92),
              useSynth,
              leadPreset: resolvedPresets.lead,
              partPresets: resolvedPresets,
            });
          }
        }
      }

      // 2-5. Backing Parts
      if (track.backing) {
        this._playDeclarativeBacking(graph, track, {
          localStep,
          isB,
          chord,
          time,
          stepDur,
          useSynth,
          leadPreset: resolvedPresets.lead,
          partPresets: resolvedPresets,
          partsEnabled: partsEnabled || { lead: leadOn, bass: true, chord: true, arp: true, drums: true },
        });
      } else if (typeof track.scheduleBacking === 'function') {
        track.scheduleBacking(this, { step, localStep, isB, chord, time, stepDur });
      }
    }

    _playDeclarativeBacking(graph, track, { localStep, isB, chord, time, stepDur, useSynth, leadPreset, partPresets, partsEnabled }) {
      const b = track.backing;
      const parts = partsEnabled || { bass: true, chord: true, arp: true, drums: true };

      // Bass
      if (parts.bass !== false && b.bass) {
        if (b.bass.mode === 'prog') {
          if (isB || localStep % 2 === 0 || localStep === 3 || localStep === 11 || localStep === 15) {
            const offset = b.bass.offsets[localStep] || 0;
            const vel = localStep % 4 === 0 ? 0.96 : (localStep % 2 === 0 ? 0.84 : 0.74);
            this._playPartNote(graph, track, 'bass', chord.root + offset, {
              velocity: vel, time, duration: stepDur * (isB ? 0.85 : 1.1), useSynth, leadPreset, partPresets,
            });
          }
        } else if (b.bass.mode === 'pattern' && b.bass.pattern) {
          const hit = b.bass.pattern[localStep];
          if (hit) {
            this._playPartNote(graph, track, 'bass', chord.root + hit.offset, {
              velocity: hit.vel, time, duration: stepDur * hit.dur, useSynth, leadPreset, partPresets,
            });
          }
        } else if (b.bass.mode === 'steam') {
          if (localStep % 2 === 0) {
            let bassMidi = chord.root;
            let bassVel = 0.9;
            if (localStep === 6 || localStep === 14) {
              bassMidi = chord.root + 7;
              bassVel = 0.78;
            } else if (localStep % 4 === 2) {
              bassMidi = chord.root + 12;
              bassVel = 0.8;
            }
            this._playPartNote(graph, track, 'bass', bassMidi, {
              velocity: bassVel, time, duration: stepDur * 1.45, useSynth, leadPreset, partPresets,
            });
          }
        }
      }

      // Chord
      if (parts.chord !== false && b.chord) {
        const hits = isB ? b.chord.hitsB : b.chord.hitsA;
        const cHit = hits && hits.find((h) => h.s === localStep);
        if (cHit) {
          for (const noteMidi of chord.notes) {
            this._playPartNote(graph, track, 'chord', noteMidi, {
              velocity: cHit.vel, time, duration: cHit.dur * stepDur, useSynth, leadPreset, partPresets,
            });
          }
        }
      }

      // Arp
      if (parts.arp !== false && b.arp) {
        if (b.arp.mode === 'neon') {
          if (localStep % 2 === 0 || localStep === 15) {
            const idx = (localStep >> 1) % chord.notes.length;
            const arpNote = chord.notes[idx] + (localStep >= 8 ? 12 : 0);
            this._playPartNote(graph, track, 'arp', arpNote, {
              velocity: localStep % 4 === 0 ? b.arp.velMain : b.arp.velSub,
              time,
              duration: stepDur * b.arp.durSteps,
              useSynth,
              leadPreset,
              partPresets,
            });
          }
        } else if (b.arp.mode === 'ordered') {
          const order = b.arp.order;
          const idx = order[localStep % order.length];
          let oct = 12;
          if (b.arp.octMode === 'mod4_3') {
            oct = localStep % 4 === 3 ? 24 : 12;
          } else if (b.arp.octMode === 'ge4_high24') {
            oct = localStep % 8 >= 4 ? 24 : 12;
          }
          const arpNote = chord.notes[idx] + oct;
          this._playPartNote(graph, track, 'arp', arpNote, {
            velocity: localStep % 4 === 0 ? b.arp.velMain : b.arp.velSub,
            time,
            duration: stepDur * b.arp.durSteps,
            useSynth,
            leadPreset,
            partPresets,
          });
        }
      }

      // Drums
      if (parts.drums !== false) {
        const customDrumPreset = partPresets && partPresets.drums ? partPresets.drums : null;
        if (customDrumPreset && useSynth) {
          this._playSynthDrums(b.drums, localStep, isB, chord, time, graph, customDrumPreset);
        } else if (b.drums === 'prog') {
          this._playProgDrums(localStep, isB, time, graph, useSynth);
        } else if (b.drums === 'resort') {
          this._playResortDrums(localStep, isB, time, graph, useSynth);
        } else if (b.drums === 'jazzfunk') {
          this._playJazzFunkDrums(localStep, isB, time, graph, useSynth);
        } else if (b.drums === 'steam') {
          this._playSteamPercussion(localStep, time, graph, useSynth);
        } else if (b.drums === 'ballad') {
          this._playBalladDrums(localStep, isB, time, graph, useSynth);
        } else if (b.drums === 'rail') {
          this._playRailDrums(localStep, isB, time, graph, useSynth);
        }
      }
    }

    _playPartNote(graphOrPart, trackOrMidi, partKeyOrOpts, midiMaybe, optsMaybe) {
      if (typeof graphOrPart === 'string') {
        const partKey = graphOrPart;
        const midi = trackOrMidi;
        const opts = partKeyOrOpts;
        const partPresets = this.getActivePartPresets();
        return this._playPartNote(this.graph, this.track, partKey, midi, {
          ...opts,
          useSynth: this.useSynth,
          leadPreset: partPresets.lead,
          partPresets,
        });
      }

      const graph = graphOrPart;
      const track = trackOrMidi;
      const partKey = partKeyOrOpts;
      const midi = midiMaybe;
      const { velocity, time, duration, useSynth, leadPreset, partPresets } = optsMaybe;

      if (useSynth) {
        const preset = (partPresets && partPresets[partKey])
          ? partPresets[partKey]
          : (partKey === 'lead' ? leadPreset : track.synthPresets[partKey]);
        graph.synth.playNote(midi, preset, { velocity, time, duration });
      } else {
        this._playSimpleNote(graph, track, partKey, midi, { velocity, time, duration });
      }
    }

    _playSimpleNote(graph, track, partKey, midi, { velocity, time, duration }) {
      const ctx = graph.ctx;
      const cfg = track.simplePresets[partKey];
      const freq = UnisonFilterSynth.midiToFreq(midi);
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const safeDur = Math.max(0.01, Number.isFinite(duration) ? duration : 0.2);

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, t0);

      const peak = Math.max(0.0002, cfg.gain * velocity);
      const atk = Math.max(0.002, cfg.attack ?? 0.008);
      const rel = Math.max(0.015, cfg.release ?? 0.15);
      const releaseStart = Math.max(t0 + atk + 0.005, t0 + safeDur);
      const fadeStart = releaseStart + Math.max(rel * 1.6, 0.04);

      gainNode.gain.setValueAtTime(0, 0);
      gainNode.gain.setValueAtTime(0.0001, t0);
      gainNode.gain.linearRampToValueAtTime(peak, t0 + atk);
      gainNode.gain.setTargetAtTime(peak * 0.72, t0 + atk, 0.08);
      gainNode.gain.setTargetAtTime(0.0001, releaseStart, rel / 3.5);
      gainNode.gain.setTargetAtTime(0, fadeStart, 0.004);

      osc.connect(gainNode);
      gainNode.connect(graph.masterGain);

      osc.start(t0);
      osc.stop(fadeStart + 0.03);
      if (!graph.offline) {
        osc.onended = () => {
          try {
            gainNode.disconnect();
          } catch (_) {}
        };
      }
    }

    _playSynthDrums(drumStyle, localStep, isB, chord, time, graph, drumsPreset) {
      const root = (chord && typeof chord.root === 'number') ? chord.root : 36;
      const hit = (midi, vel, dur) => {
        graph.synth.playNote(midi, drumsPreset, { velocity: vel, time, duration: dur });
      };

      if (drumStyle === 'prog') {
        const kickSteps = isB ? [0, 2, 6, 8, 10, 14] : [0, 3, 6, 10, 14];
        if (kickSteps.includes(localStep)) hit(root, 0.88, 0.085);
        if (localStep === 4 || localStep === 12 || (isB && localStep === 15)) {
          const isFill = localStep === 15;
          hit(root + 12, isFill ? 0.42 : 0.68, isFill ? 0.045 : 0.07);
        }
        const isAccent = localStep % 4 === 0 || (isB && localStep === 14);
        hit(root + 24, isAccent ? 0.36 : 0.22, isAccent ? 0.05 : 0.025);
        return;
      }

      if (drumStyle === 'resort') {
        if (localStep === 0 || localStep === 6 || localStep === 10 || (isB && localStep === 14)) {
          hit(root, 0.86, 0.095);
        }
        if (localStep === 4 || localStep === 12) hit(root + 12, 0.64, 0.07);
        else if (localStep === 7 || localStep === 15) hit(root + 12, 0.26, 0.035);
        const isOpen = localStep === 14;
        hit(root + 24, isOpen ? 0.4 : (localStep % 2 === 0 ? 0.28 : 0.18), isOpen ? 0.09 : 0.028);
        return;
      }

      if (drumStyle === 'jazzfunk') {
        if (localStep === 0 || localStep === 7 || localStep === 10 || (isB && localStep === 13)) {
          hit(root, 0.86, 0.10);
        }
        if (localStep === 4 || localStep === 12) hit(root + 12, 0.62, 0.075);
        else if (localStep === 9 || localStep === 15) hit(root + 12, 0.24, 0.03);
        if (localStep % 2 === 0 || localStep === 3 || localStep === 11) {
          const isOpen = localStep === 6 || localStep === 14;
          hit(root + 24, isOpen ? 0.36 : 0.22, isOpen ? 0.08 : 0.026);
        }
        return;
      }

      if (drumStyle === 'steam') {
        if (localStep % 8 === 0) hit(root, 0.84, 0.095);
        const steamVel = [0.22, 0.14, 0.34, 0.18][localStep % 4];
        hit(root + 24, steamVel, 0.04);
        if (localStep === 4 || localStep === 12) {
          graph.synth.playNote(root + 19, drumsPreset, { velocity: 0.52, time, duration: 0.04 });
          graph.synth.playNote(root + 12, drumsPreset, { velocity: 0.38, time: time + 0.055, duration: 0.04 });
        }
        return;
      }

      if (drumStyle === 'ballad') {
        if (localStep === 0 || (isB && localStep === 10)) hit(root, 0.78, 0.11);
        if (localStep === 4 || localStep === 12) hit(root + 12, isB ? 0.46 : 0.34, 0.09);
        if (localStep % 2 === 0) {
          const isRide = localStep % 4 === 0;
          hit(root + 24, isRide ? 0.26 : 0.16, isRide ? 0.085 : 0.035);
        }
        return;
      }

      if (drumStyle === 'rail') {
        if (localStep === 0 || localStep === 8 || (isB && localStep === 6)) hit(root, 0.82, 0.095);
        if (localStep === 4 || localStep === 12) {
          graph.synth.playNote(root + 19, drumsPreset, { velocity: 0.48, time, duration: 0.042 });
          graph.synth.playNote(root + 12, drumsPreset, { velocity: 0.36, time: time + 0.062, duration: 0.042 });
        }
        if (localStep % 2 === 0 || localStep === 15) {
          const isAccent = localStep % 4 === 2;
          hit(root + 24, isAccent ? 0.26 : 0.16, isAccent ? 0.055 : 0.028);
        }
      }
    }

    _playProgDrums(localStep, isOverdrive, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const scale = useSynth ? 1.0 : 0.7;

      const kickSteps = isOverdrive ? [0, 2, 6, 8, 10, 14] : [0, 3, 6, 10, 14];
      if (kickSteps.includes(localStep)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, t0);
        osc.frequency.exponentialRampToValueAtTime(44, t0 + 0.075);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.34 * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.116);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.12);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      if (localStep === 4 || localStep === 12 || (isOverdrive && localStep === 15)) {
        const isFill = localStep === 15;
        const sDur = isFill ? 0.06 : 0.1;
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const hp = graph.getDrumFilter('highpass', 1600, 1);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime((isFill ? 0.12 : 0.2) * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + sDur);
        gain.gain.linearRampToValueAtTime(0, t0 + sDur + 0.005);
        src.connect(gain); gain.connect(hp);
        src.start(t0); src.stop(t0 + sDur + 0.008);
        if (!graph.offline) src.onended = () => { try { gain.disconnect(); } catch (_) {} };

        const body = ctx.createOscillator();
        const bGain = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(240, t0);
        body.frequency.exponentialRampToValueAtTime(125, t0 + 0.045);
        bGain.gain.setValueAtTime(0, 0);
        bGain.gain.setValueAtTime(0, t0);
        bGain.gain.linearRampToValueAtTime((isFill ? 0.1 : 0.16) * scale, t0 + 0.0005);
        bGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
        bGain.gain.linearRampToValueAtTime(0, t0 + 0.065);
        body.connect(bGain); bGain.connect(out);
        body.start(t0); body.stop(t0 + 0.07);
        if (!graph.offline) body.onended = () => { try { bGain.disconnect(); } catch (_) {} };
      }

      const isAccent = localStep % 4 === 0 || (isOverdrive && localStep === 14);
      const hDur = isAccent ? 0.08 : 0.028;
      const src = ctx.createBufferSource();
      src.buffer = graph.noiseBuffer;
      const hp = graph.getDrumFilter('highpass', isAccent ? 7200 : 9200, 1);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0, 0);
      hGain.gain.setValueAtTime(0, t0);
      hGain.gain.linearRampToValueAtTime((isAccent ? 0.07 : 0.036) * scale, t0 + 0.0005);
      hGain.gain.exponentialRampToValueAtTime(0.001, t0 + hDur);
      hGain.gain.linearRampToValueAtTime(0, t0 + hDur + 0.005);
      src.connect(hGain); hGain.connect(hp);
      src.start(t0); src.stop(t0 + hDur + 0.008);
      if (!graph.offline) src.onended = () => { try { hGain.disconnect(); } catch (_) {} };
    }

    _playResortDrums(localStep, isChorus, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const scale = useSynth ? 1.0 : 0.7;

      if (localStep === 0 || localStep === 6 || localStep === 10 || (isChorus && localStep === 14)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, t0);
        osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.09);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.32 * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.136);
        osc.connect(gain); gain.connect(out);
        osc.start(t0); osc.stop(t0 + 0.14);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      const isMainSnare = localStep === 4 || localStep === 12;
      const isGhostSnare = localStep === 7 || localStep === 15;
      if (isMainSnare || isGhostSnare) {
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const filter = graph.getDrumFilter('highpass', 1400, 1);
        const gain = ctx.createGain();
        const amp = (isMainSnare ? 0.17 : 0.055) * scale;
        const dur = isMainSnare ? 0.11 : 0.045;
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(amp, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        gain.gain.linearRampToValueAtTime(0, t0 + dur + 0.005);
        src.connect(gain); gain.connect(filter);
        src.start(t0); src.stop(t0 + dur + 0.008);
        if (!graph.offline) src.onended = () => { try { gain.disconnect(); } catch (_) {} };

        if (isMainSnare) {
          const body = ctx.createOscillator();
          const bGain = ctx.createGain();
          body.type = 'triangle';
          body.frequency.setValueAtTime(210, t0);
          body.frequency.exponentialRampToValueAtTime(115, t0 + 0.05);
          bGain.gain.setValueAtTime(0, 0);
          bGain.gain.setValueAtTime(0, t0);
          bGain.gain.linearRampToValueAtTime(0.14 * scale, t0 + 0.0005);
          bGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
          bGain.gain.linearRampToValueAtTime(0, t0 + 0.075);
          body.connect(bGain); bGain.connect(out);
          body.start(t0); body.stop(t0 + 0.08);
          if (!graph.offline) body.onended = () => { try { bGain.disconnect(); } catch (_) {} };
        }
      }

      const isOpen = localStep === 14;
      const src = ctx.createBufferSource();
      src.buffer = graph.noiseBuffer;
      const hp = graph.getDrumFilter('highpass', isOpen ? 6500 : 8200, 1);
      const hGain = ctx.createGain();
      const hAmp = (isOpen ? 0.085 : (localStep % 2 === 0 ? 0.055 : 0.032)) * scale;
      const hDur = isOpen ? 0.16 : 0.035;
      hGain.gain.setValueAtTime(0, 0);
      hGain.gain.setValueAtTime(0, t0);
      hGain.gain.linearRampToValueAtTime(hAmp, t0 + 0.0005);
      hGain.gain.exponentialRampToValueAtTime(0.001, t0 + hDur);
      hGain.gain.linearRampToValueAtTime(0, t0 + hDur + 0.005);
      src.connect(hGain); hGain.connect(hp);
      src.start(t0); src.stop(t0 + hDur + 0.008);
      if (!graph.offline) src.onended = () => { try { hGain.disconnect(); } catch (_) {} };
    }

    _playJazzFunkDrums(localStep, isBridge, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const scale = useSynth ? 1.0 : 0.7;

      if (localStep === 0 || localStep === 7 || localStep === 10 || (isBridge && localStep === 13)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, t0);
        osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.11);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.32 * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.156);
        osc.connect(gain); gain.connect(out);
        osc.start(t0); osc.stop(t0 + 0.16);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      const isMain = localStep === 4 || localStep === 12;
      const isGhost = localStep === 9 || localStep === 15;
      if (isMain || isGhost) {
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const bp = graph.getDrumFilter('bandpass', isMain ? 2400 : 3200, 0.9);
        const gain = ctx.createGain();
        const amp = (isMain ? 0.16 : 0.05) * scale;
        const dur = isMain ? 0.12 : 0.04;
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(amp, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        gain.gain.linearRampToValueAtTime(0, t0 + dur + 0.005);
        src.connect(gain); gain.connect(bp);
        src.start(t0); src.stop(t0 + dur + 0.008);
        if (!graph.offline) src.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      const isOpen = localStep === 6 || localStep === 14;
      if (localStep % 2 === 0 || localStep === 3 || localStep === 11) {
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const hp = graph.getDrumFilter('highpass', isOpen ? 6200 : 8600, 1);
        const hGain = ctx.createGain();
        const hAmp = (isOpen ? 0.075 : 0.042) * scale;
        const hDur = isOpen ? 0.14 : 0.032;
        hGain.gain.setValueAtTime(0, 0);
        hGain.gain.setValueAtTime(0, t0);
        hGain.gain.linearRampToValueAtTime(hAmp, t0 + 0.0005);
        hGain.gain.exponentialRampToValueAtTime(0.001, t0 + hDur);
        hGain.gain.linearRampToValueAtTime(0, t0 + hDur + 0.005);
        src.connect(hGain); hGain.connect(hp);
        src.start(t0); src.stop(t0 + hDur + 0.008);
        if (!graph.offline) src.onended = () => { try { hGain.disconnect(); } catch (_) {} };
      }
    }

    _playSteamPercussion(localStep, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const levelScale = useSynth ? 1.0 : 0.72;

      if (localStep % 8 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, t0);
        osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.11);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.28 * levelScale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.146);
        osc.connect(gain); gain.connect(out);
        osc.start(t0); osc.stop(t0 + 0.15);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      const steamPattern = [0.05, 0.025, 0.095, 0.035];
      const steamLevel = steamPattern[localStep % 4] * levelScale;
      const src = ctx.createBufferSource();
      src.buffer = graph.noiseBuffer;

      const filter = graph.getDrumFilter('bandpass', localStep % 4 === 2 ? 4200 : 6200, 1.4);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, 0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(steamLevel, t0 + 0.0005);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
      gain.gain.linearRampToValueAtTime(0, t0 + 0.06);

      src.connect(gain); gain.connect(filter);
      src.start(t0); src.stop(t0 + 0.064);
      if (!graph.offline) src.onended = () => { try { gain.disconnect(); } catch (_) {} };

      if (localStep === 4 || localStep === 12) {
        [0, 0.055].forEach((offset, idx) => {
          const hitTime = t0 + offset;
          const rimOsc = ctx.createOscillator();
          const rimGain = ctx.createGain();
          rimOsc.type = 'triangle';
          rimOsc.frequency.setValueAtTime(idx === 0 ? 520 : 440, hitTime);
          rimOsc.frequency.exponentialRampToValueAtTime(130, hitTime + 0.04);
          rimGain.gain.setValueAtTime(0, 0);
          rimGain.gain.setValueAtTime(0, hitTime);
          rimGain.gain.linearRampToValueAtTime((idx === 0 ? 0.12 : 0.09) * levelScale, hitTime + 0.0005);
          rimGain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.045);
          rimGain.gain.linearRampToValueAtTime(0, hitTime + 0.05);
          rimOsc.connect(rimGain); rimGain.connect(out);
          rimOsc.start(hitTime); rimOsc.stop(hitTime + 0.054);
          if (!graph.offline) rimOsc.onended = () => { try { rimGain.disconnect(); } catch (_) {} };
        });
      }
    }

    _playBalladDrums(localStep, isChorus, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const scale = useSynth ? 1.0 : 0.72;

      if (localStep === 0 || (isChorus && localStep === 10)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(102, t0);
        osc.frequency.exponentialRampToValueAtTime(36, t0 + 0.12);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.28 * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.166);
        osc.connect(gain); gain.connect(out);
        osc.start(t0); osc.stop(t0 + 0.17);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      if (localStep === 4 || localStep === 12) {
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const bp = graph.getDrumFilter('bandpass', isChorus ? 2200 : 1800, 0.7);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime((isChorus ? 0.11 : 0.075) * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.146);
        src.connect(gain); gain.connect(bp);
        src.start(t0); src.stop(t0 + 0.15);
        if (!graph.offline) src.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      if (localStep % 2 === 0) {
        const isRide = localStep % 4 === 0;
        const hDur = isRide ? 0.14 : 0.05;
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const hp = graph.getDrumFilter('highpass', isRide ? 5800 : 7600, 1);
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0, 0);
        hGain.gain.setValueAtTime(0, t0);
        hGain.gain.linearRampToValueAtTime((isRide ? 0.045 : 0.024) * scale, t0 + 0.0005);
        hGain.gain.exponentialRampToValueAtTime(0.001, t0 + hDur);
        hGain.gain.linearRampToValueAtTime(0, t0 + hDur + 0.005);
        src.connect(hGain); hGain.connect(hp);
        src.start(t0); src.stop(t0 + hDur + 0.008);
        if (!graph.offline) src.onended = () => { try { hGain.disconnect(); } catch (_) {} };
      }
    }

    _playRailDrums(localStep, isChorus, time, graph = this.graph, useSynth = this.useSynth) {
      const ctx = graph.ctx;
      const t0 = Math.max(ctx.currentTime, Number.isFinite(time) ? time : ctx.currentTime);
      const out = graph.masterGain;
      const scale = useSynth ? 1.0 : 0.72;

      if (localStep === 0 || localStep === 8 || (isChorus && localStep === 6)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, t0);
        osc.frequency.exponentialRampToValueAtTime(39, t0 + 0.10);
        gain.gain.setValueAtTime(0, 0);
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.27 * scale, t0 + 0.0005);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
        gain.gain.linearRampToValueAtTime(0, t0 + 0.136);
        osc.connect(gain); gain.connect(out);
        osc.start(t0); osc.stop(t0 + 0.14);
        if (!graph.offline) osc.onended = () => { try { gain.disconnect(); } catch (_) {} };
      }

      // Railcar double joint click ("ガタン・ゴトン") on 2 & 4
      if (localStep === 4 || localStep === 12) {
        [0, 0.062].forEach((offset, idx) => {
          const hitTime = t0 + offset;
          const joint = ctx.createOscillator();
          const jGain = ctx.createGain();
          joint.type = 'triangle';
          joint.frequency.setValueAtTime(idx === 0 ? 410 : 330, hitTime);
          joint.frequency.exponentialRampToValueAtTime(110, hitTime + 0.045);
          jGain.gain.setValueAtTime(0, 0);
          jGain.gain.setValueAtTime(0, hitTime);
          jGain.gain.linearRampToValueAtTime((idx === 0 ? 0.11 : 0.085) * scale, hitTime + 0.0005);
          jGain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.05);
          jGain.gain.linearRampToValueAtTime(0, hitTime + 0.055);
          joint.connect(jGain); jGain.connect(out);
          joint.start(hitTime); joint.stop(hitTime + 0.058);
          if (!graph.offline) joint.onended = () => { try { jGain.disconnect(); } catch (_) {} };
        });
      }

      if (localStep % 2 === 0 || localStep === 15) {
        const isAccent = localStep % 4 === 2;
        const hDur = isAccent ? 0.075 : 0.035;
        const src = ctx.createBufferSource();
        src.buffer = graph.noiseBuffer;
        const hp = graph.getDrumFilter('highpass', isAccent ? 6600 : 8400, 1);
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0, 0);
        hGain.gain.setValueAtTime(0, t0);
        hGain.gain.linearRampToValueAtTime((isAccent ? 0.05 : 0.028) * scale, t0 + 0.0005);
        hGain.gain.exponentialRampToValueAtTime(0.001, t0 + hDur);
        hGain.gain.linearRampToValueAtTime(0, t0 + hDur + 0.005);
        src.connect(hGain); hGain.connect(hp);
        src.start(t0); src.stop(t0 + hDur + 0.008);
        if (!graph.offline) src.onended = () => { try { hGain.disconnect(); } catch (_) {} };
      }
    }
  }

  global.GameBgmEngine = {
    UnisonFilterSynth,
    GameBgmPlayer,
  };
})(window);
