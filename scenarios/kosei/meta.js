'use strict';

registerScenarioPart('kosei', 'meta', {
  id: 'kosei',
  title: '江西指令',
  fullTitle: '江西指令 - 運行管理シミュレーター',
  description: 'スマホでポチポチしてても終わる、遅延分数で判定しない鉄道指令ゲーム。',
  url: 'https://seasideexp.github.io/casual-dia-command/',
  ogpImage: 'https://seasideexp.github.io/casual-dia-command/assets/ogp.png',
  replayFormat: 'kosei_replay',
  replayFilePrefix: 'kosei_replay_',
  storageKeys: {
    theme: 'kosei_theme_v1',
    bgmVolume: 'kosei_bgm_vol_v1',
    audio: 'kosei_audio_v1',
    freight: 'kosei_freight_v1',
    mode: 'kosei_mode_v1',
    difficulty: 'kosei_diff_v1',
    cameraMotion: 'kosei_camera_motion_v1',
    trophies: 'kosei_trophies_v4',
    dailyReport: 'kosei_daily_report_v1',
  },
  // 追加準備工事（保存データの版管理）:
  // 各保存形式の現行版番号。旧データに版番号が無い場合は 1 として安全に読み込む。
  storageSchemaVersions: {
    dailyReport: 1,
    trophies: 1,
    settings: 1,
    replay: 1,
    runRecord: 1,
  },
  timeWindow: {
    dayStartMin: 720,
    daySpanMin: 750,
    sunNoonMin: 12 * 60,
    sunHalfSpanMin: 12 * 60,
    nightCutoffMin: 1140,
    bgmNightMin: 1200,
    delaySplitMin: 1200,
    defaultFinalArrMin: 1498,
    defaultSkyPhase: 'noon',
    skyPhases: [
      { minMin: 22 * 60 + 30, phase: 'midnight' },
      { minMin: 19 * 60, phase: 'night' },
      { minMin: 18 * 60, phase: 'dusk' },
      { minMin: 17 * 60, phase: 'sunset' },
      { minMin: 15 * 60 + 30, phase: 'afternoon' },
    ],
  },
  reportLines: ['main', 'tsuka'],
  reportLineLabels: {
    main: '本線',
    tsuka: '津家線',
  },
  share: {
    title: '江西指令',
    url: 'https://seasideexp.github.io/casual-dia-command/',
    hashtag: '#casual_dia_command',
    dinnerBusyText: '夕食を取る暇もありませんでした。',
    dinnerNormalText: '夕食は普通に取れました。',
  },
  defaultPocketStationId: 'rakujo',
  defaultFallbackStationId: 'mashu',
  defaultTerminusStationId: 'rakujo',
  defaultConnFocusStationId: 'kurie',
  externalOriginRules: [
    { stationId: 'rakujo', dir: 'down', typeIds: ['rapid', 'express'] },
  ],
  externalDelayLabels: {
    down: '以西遅れ',
    up: '以東遅れ',
  },
  // 追加準備工事（外部との境界）:
  // 盤面外との接続境界・他路線列車種別・盤面外地名の定義入口。現行挙動は変更しない。
  externalBoundaries: [
    {
      id: 'west_rakujo',
      stationId: 'rakujo',
      lineId: 'main',
      dirs: ['down', 'up'],
      allowExternalDelay: true,
      connectionGuarantee: 'normal',
      maxConnWaitMin: null,
      beyondBoundaryNoWait: false,
      isNonWaitingExternal: false,
      externalPlaceNames: ['姫市', '西朱石', '未来川', '忠州赤河', '輝田'],
    },
    {
      id: 'east_maibara',
      stationId: 'maibara',
      lineId: 'main',
      dirs: ['down', 'up'],
      allowExternalDelay: true,
      connectionGuarantee: 'normal',
      maxConnWaitMin: null,
      beyondBoundaryNoWait: false,
      isNonWaitingExternal: false,
      externalPlaceNames: ['郭賀'],
    },
  ],
  externalPlaceNames: ['姫市', '西朱石', '未来川', '忠州赤河', '輝田', '郭賀'],
  // 追加準備工事（ゲーム終了判定）:
  // 現行は「最終フェーズ終了時刻到達後、貨物以外の列車がすべて完了で終了」。
  endConditionPolicy: {
    mode: 'after_end_and_trains_clear',
    reasonCode: 'passenger_last_completed',
    trainScope: {
      passenger: true,
      freight: false,
      deadhead: true,
      detour: true,
      external: true,
    },
    supportedModes: [
      'time_only',
      'after_end_and_trains_clear',
      'all_trains_clear',
      'depot_return_complete',
      'maintenance_window',
    ],
    multiDay: {
      advanceOnDayBoundary: false,
      endOnlyOnFinalDay: true,
      carryOverOnHeavyDelay: false,
      heavyDelayThresholdMin: null,
    },
  },
  pocketTabCols: 6,
});
