'use strict';

(() => {
const DECISION_PORTRAITS = {
  default: {
    candidates: [
      { src: 'assets/chara_a.webp', alt: '指令' },
      { src: 'assets/chara_b.webp', alt: '指令' },
    ],
  },
  light: {
    candidates: [
      { src: 'assets/chara_a.webp', alt: '指令' },
      { src: 'assets/chara_b.webp', alt: '指令' },
    ],
  },
  heavy: {
    candidates: [
      { src: 'assets/chara_c.webp', alt: '指令（重度遅延）' },
      { src: 'assets/chara_d.webp', alt: '指令（重度遅延）' },
    ],
  },
};

const DEFAULT_DISPATCHER_ID = 'uya';

const DISPATCHERS = {
  uya: {
    id: 'uya',
    name: '憂谷（うや）さん',
    shortName: '憂谷さん',
    role: '指令',
    portraitSrc: 'assets/chara_a.webp',
    portraitAlt: '憂谷さん',
    aboutTitle: 'キャラクター……作者のオリジナルキャラクター「憂谷（うや）さん」',
    aboutSub: '（以前ゲーム動画用に作画したキャラクターです）',
    aboutAlt: '憂谷（うや）さん',
    description: '列車が乱れると少し焦りやすい鉄道指令員。みなさんと一緒に定時運行と安全を守ります。',
    tendencySummary: '標準的なバランス判断を行います。',
    portraits: DECISION_PORTRAITS,
    policy: {
      autoDecision: {
        turnbackMinDelay: 12,
        pairConnMaxFeederDelay: 8,
        headwayMaxHoldMin: 6,
        passing: 'execute',
        reroute: 'execute',
        sectionOp: 'execute',
        freightReleaseMode: 'execute',
        freightReleaseTrain: 'execute',
        extraStop: {
          minGap: 35,
          minCrowd: 45,
          minDelay: 8,
        },
      },
      decisionThresholds: {
        pairConnModalMinDelay: 4.5,
        autoConnMaxWaitMin: 8.0,
      },
    },
    texts: {},
  },
};

const CHARACTER_PROFILE = {
  name: DISPATCHERS.uya.name,
  role: DISPATCHERS.uya.role,
  portraitSrc: DISPATCHERS.uya.portraitSrc,
  portraitAlt: DISPATCHERS.uya.portraitAlt,
  description: DISPATCHERS.uya.description,
};

registerScenarioPart('kosei', 'assets', {
  DEFAULT_DISPATCHER_ID,
  DISPATCHERS,
  CHARACTER_PROFILE,
  DECISION_PORTRAITS,
});
})();
