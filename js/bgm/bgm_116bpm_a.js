/**
 * Game BGM Track Data: Neon Grid Protocol (ネオン・グリッド・プロトコル)
 * Exported by: J-Fusion & Train BGM Studio Ver.0.19
 * Settings: 116 BPM | Synth: ON | LEAD: MUTE | Loop: full (16 bars)
 *
 * [ブラウザゲームでの使い方]
 *   <script defer src="game-bgm-engine.js"></script>
 *   <script defer src="imp_neon_grid_protocol_116_full_bgm.js"></script>
 *   <script>
 *     // ボタン押下後などのユーザー操作内で再生:
 *     const bgm = new window.GameBgmEngine.GameBgmPlayer({ track: window.GAME_BGM_TRACK });
 *     bgm.play();
 *   </script>
 */
(function (global) {
  'use strict';

  /* BEGIN_GAME_BGM_TRACK_JSON */
  const TRACK_DATA = {
  "format": "unison-bgm-track",
  "formatVersion": 1,
  "exportedBy": "J-Fusion & Train BGM Studio Ver.0.19",
  "exportedAt": "2026-12-15T14:36:04.781Z",
  "id": "imp_neon_grid_protocol_116",
  "num": "IMP",
  "titleEn": "Neon Grid Protocol",
  "titleJa": "ネオン・グリッド・プロトコル",
  "genre": "サイバーフュージョン / フューチャー・シンセ・フュージョン",
  "keyLabel": "F# Minor",
  "bpm": 116,
  "swing": 0,
  "volume": 0.5,
  "useSynth": true,
  "leadEnabled": false,
  "partsEnabled": {
    "lead": false,
    "bass": true,
    "chord": true,
    "arp": true,
    "drums": true
  },
  "delayEnabled": true,
  "leadVoiceId": "original",
  "leadVoiceLabel": "ORIG Track Original",
  "loopMode": "full",
  "sectionMode": "AB",
  "sections": {
    "A": "A: 電脳グリッド・アクセス",
    "B": "B: 情報ハイウェイの加速展開"
  },
  "accentColor": "#06b6d4",
  "accentGlow": "rgba(6, 182, 212, 0.45)",
  "delayCfg": {
    "feedback": 0.26,
    "lpf": 3300,
    "wet": 0.18
  },
  "simplePresets": {
    "lead": {
      "wave": "sawtooth",
      "gain": 0.21,
      "attack": 0.006,
      "release": 0.16
    },
    "bass": {
      "wave": "sawtooth",
      "gain": 0.28,
      "attack": 0.002,
      "release": 0.09
    },
    "chord": {
      "wave": "sawtooth",
      "gain": 0.08,
      "attack": 0.008,
      "release": 0.2
    },
    "arp": {
      "wave": "square",
      "gain": 0.08,
      "attack": 0.002,
      "release": 0.09
    }
  },
  "synthPresets": {
    "lead": {
      "voices": 3,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": true,
        "wave": "square",
        "gain": 0.3,
        "octave": -1
      },
      "detuneSpread": 9,
      "stereoSpread": 0.46,
      "gain": 0.25,
      "filter": {
        "stages": 2,
        "q": 2.4,
        "keyTrack": 1.35,
        "baseHz": 320,
        "velSensitivity": 1.48,
        "envAmount": 3500,
        "attack": 0.012,
        "decay": 0.2,
        "sustain": 0.52,
        "release": 0.24
      },
      "amp": {
        "attack": 0.01,
        "decay": 0.18,
        "sustain": 0.8,
        "release": 0.24
      }
    },
    "bass": {
      "voices": 4,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": true,
        "wave": "sine",
        "gain": 0.84,
        "octave": -1
      },
      "detuneSpread": 8,
      "stereoSpread": 0.18,
      "gain": 0.28,
      "filter": {
        "stages": 2,
        "q": 2.3,
        "keyTrack": 0.92,
        "baseHz": 105,
        "velSensitivity": 1.38,
        "envAmount": 2500,
        "attack": 0.002,
        "decay": 0.11,
        "sustain": 0.18,
        "release": 0.09
      },
      "amp": {
        "attack": 0.002,
        "decay": 0.11,
        "sustain": 0.62,
        "release": 0.09
      }
    },
    "chord": {
      "voices": 4,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": false
      },
      "detuneSpread": 20,
      "stereoSpread": 0.92,
      "gain": 0.088,
      "filter": {
        "stages": 2,
        "q": 1.6,
        "keyTrack": 1.15,
        "baseHz": 340,
        "velSensitivity": 1.25,
        "envAmount": 2600,
        "attack": 0.01,
        "decay": 0.18,
        "sustain": 0.36,
        "release": 0.24
      },
      "amp": {
        "attack": 0.008,
        "decay": 0.18,
        "sustain": 0.56,
        "release": 0.24
      }
    },
    "arp": {
      "voices": 2,
      "wave": "square",
      "subOsc": {
        "enabled": true,
        "wave": "triangle",
        "gain": 0.25,
        "octave": 1
      },
      "detuneSpread": 8,
      "stereoSpread": 0.94,
      "gain": 0.09,
      "filter": {
        "stages": 1,
        "q": 1.9,
        "keyTrack": 1.35,
        "baseHz": 680,
        "velSensitivity": 1.2,
        "envAmount": 3500,
        "attack": 0.002,
        "decay": 0.08,
        "sustain": 0.05,
        "release": 0.1
      },
      "amp": {
        "attack": 0.002,
        "decay": 0.08,
        "sustain": 0.08,
        "release": 0.1
      }
    }
  },
  "leadDurRatio": 0.9,
  "chords": [
    {
      "name": "F#m9",
      "root": 42,
      "notes": [
        61,
        64,
        68,
        69
      ]
    },
    {
      "name": "DMaj7#11",
      "root": 38,
      "notes": [
        61,
        66,
        68,
        69
      ]
    },
    {
      "name": "Bm11",
      "root": 35,
      "notes": [
        61,
        62,
        64,
        69
      ]
    },
    {
      "name": "C#7alt",
      "root": 37,
      "notes": [
        59,
        62,
        65,
        69
      ]
    },
    {
      "name": "F#m9",
      "root": 42,
      "notes": [
        61,
        64,
        68,
        69
      ]
    },
    {
      "name": "EMaj9",
      "root": 40,
      "notes": [
        59,
        63,
        66,
        68
      ]
    },
    {
      "name": "G#m7b5",
      "root": 44,
      "notes": [
        59,
        62,
        66,
        68
      ]
    },
    {
      "name": "C#7b13",
      "root": 37,
      "notes": [
        59,
        61,
        65,
        69
      ]
    },
    {
      "name": "DMaj9",
      "root": 38,
      "notes": [
        61,
        64,
        66,
        69
      ]
    },
    {
      "name": "E13",
      "root": 40,
      "notes": [
        61,
        62,
        64,
        68
      ]
    },
    {
      "name": "C#m9",
      "root": 37,
      "notes": [
        59,
        63,
        64,
        68
      ]
    },
    {
      "name": "F#m9",
      "root": 42,
      "notes": [
        61,
        64,
        68,
        69
      ]
    },
    {
      "name": "GMaj7#11",
      "root": 43,
      "notes": [
        61,
        66,
        67,
        71
      ]
    },
    {
      "name": "F#m9",
      "root": 42,
      "notes": [
        61,
        64,
        68,
        69
      ]
    },
    {
      "name": "Bm9",
      "root": 35,
      "notes": [
        61,
        62,
        66,
        69
      ]
    },
    {
      "name": "C#7sus4",
      "root": 37,
      "notes": [
        59,
        61,
        66,
        68
      ]
    }
  ],
  "melody": [
    [
      0,
      80,
      2,
      0.94
    ],
    [
      2,
      81,
      2,
      0.9
    ],
    [
      4,
      76,
      2,
      0.88
    ],
    [
      6,
      73,
      4,
      0.92
    ],
    [
      10,
      76,
      2,
      0.86
    ],
    [
      12,
      80,
      4,
      0.92
    ],
    [
      16,
      80,
      3,
      0.96
    ],
    [
      19,
      78,
      3,
      0.92
    ],
    [
      22,
      73,
      4,
      0.9
    ],
    [
      26,
      76,
      2,
      0.86
    ],
    [
      28,
      78,
      4,
      0.9
    ],
    [
      32,
      76,
      2,
      0.92
    ],
    [
      34,
      78,
      2,
      0.9
    ],
    [
      36,
      81,
      4,
      0.96
    ],
    [
      40,
      76,
      2,
      0.88
    ],
    [
      42,
      74,
      2,
      0.88
    ],
    [
      44,
      73,
      4,
      0.9
    ],
    [
      48,
      77,
      3,
      0.95
    ],
    [
      51,
      81,
      3,
      0.94
    ],
    [
      54,
      80,
      4,
      0.96
    ],
    [
      58,
      77,
      2,
      0.88
    ],
    [
      60,
      74,
      4,
      0.9
    ],
    [
      64,
      80,
      2,
      0.94
    ],
    [
      66,
      81,
      2,
      0.92
    ],
    [
      68,
      85,
      4,
      0.98
    ],
    [
      72,
      81,
      2,
      0.9
    ],
    [
      74,
      80,
      2,
      0.9
    ],
    [
      76,
      76,
      4,
      0.9
    ],
    [
      80,
      83,
      3,
      0.96
    ],
    [
      83,
      80,
      3,
      0.92
    ],
    [
      86,
      78,
      4,
      0.94
    ],
    [
      90,
      75,
      2,
      0.86
    ],
    [
      92,
      78,
      4,
      0.9
    ],
    [
      96,
      80,
      3,
      0.94
    ],
    [
      99,
      78,
      3,
      0.9
    ],
    [
      102,
      74,
      4,
      0.92
    ],
    [
      106,
      78,
      2,
      0.88
    ],
    [
      108,
      80,
      4,
      0.92
    ],
    [
      112,
      81,
      3,
      0.96
    ],
    [
      115,
      80,
      3,
      0.92
    ],
    [
      118,
      77,
      4,
      0.94
    ],
    [
      122,
      80,
      2,
      0.9
    ],
    [
      124,
      83,
      4,
      0.94
    ],
    [
      128,
      85,
      4,
      0.98
    ],
    [
      132,
      81,
      2,
      0.9
    ],
    [
      134,
      78,
      4,
      0.94
    ],
    [
      138,
      76,
      2,
      0.88
    ],
    [
      140,
      81,
      4,
      0.92
    ],
    [
      144,
      85,
      3,
      0.98
    ],
    [
      147,
      83,
      3,
      0.94
    ],
    [
      150,
      80,
      4,
      0.94
    ],
    [
      154,
      76,
      2,
      0.88
    ],
    [
      156,
      80,
      4,
      0.92
    ],
    [
      160,
      83,
      3,
      0.96
    ],
    [
      163,
      80,
      3,
      0.92
    ],
    [
      166,
      76,
      4,
      0.94
    ],
    [
      170,
      75,
      2,
      0.88
    ],
    [
      172,
      76,
      4,
      0.9
    ],
    [
      176,
      80,
      6,
      0.98
    ],
    [
      182,
      78,
      2,
      0.88
    ],
    [
      184,
      76,
      4,
      0.9
    ],
    [
      188,
      73,
      4,
      0.88
    ],
    [
      192,
      85,
      3,
      0.98
    ],
    [
      195,
      83,
      3,
      0.94
    ],
    [
      198,
      79,
      4,
      0.96
    ],
    [
      202,
      78,
      2,
      0.9
    ],
    [
      204,
      83,
      4,
      0.94
    ],
    [
      208,
      85,
      4,
      0.98
    ],
    [
      212,
      81,
      2,
      0.9
    ],
    [
      214,
      80,
      4,
      0.94
    ],
    [
      218,
      76,
      2,
      0.88
    ],
    [
      220,
      80,
      4,
      0.92
    ],
    [
      224,
      85,
      3,
      0.98
    ],
    [
      227,
      81,
      3,
      0.92
    ],
    [
      230,
      78,
      4,
      0.94
    ],
    [
      234,
      74,
      2,
      0.88
    ],
    [
      236,
      78,
      4,
      0.92
    ],
    [
      240,
      80,
      2,
      0.96
    ],
    [
      243,
      83,
      3,
      0.98
    ],
    [
      246,
      80,
      2,
      0.92
    ],
    [
      250,
      78,
      3,
      0.94
    ],
    [
      254,
      76,
      2,
      0.9
    ]
  ],
  "backing": {
    "bass": {
      "mode": "prog",
      "offsets": [
        0,
        0,
        12,
        0,
        7,
        0,
        12,
        0,
        0,
        10,
        12,
        0,
        7,
        0,
        12,
        7
      ]
    },
    "chord": {
      "hitsA": [
        {
          "s": 0,
          "dur": 2.4,
          "vel": 0.84
        },
        {
          "s": 3,
          "dur": 1.6,
          "vel": 0.76
        },
        {
          "s": 6,
          "dur": 2.4,
          "vel": 0.82
        },
        {
          "s": 12,
          "dur": 2.6,
          "vel": 0.84
        }
      ],
      "hitsB": [
        {
          "s": 0,
          "dur": 2.4,
          "vel": 0.88
        },
        {
          "s": 3,
          "dur": 1.5,
          "vel": 0.8
        },
        {
          "s": 6,
          "dur": 2.2,
          "vel": 0.86
        },
        {
          "s": 10,
          "dur": 1.8,
          "vel": 0.8
        },
        {
          "s": 14,
          "dur": 1.6,
          "vel": 0.84
        }
      ]
    },
    "arp": {
      "mode": "ordered",
      "order": [
        0,
        2,
        1,
        3,
        2,
        0,
        3,
        1
      ],
      "octMode": "mod4_3",
      "velMain": 0.62,
      "velSub": 0.4,
      "durSteps": 0.58
    },
    "drums": "prog"
  }
};
  /* END_GAME_BGM_TRACK_JSON */

  global.GAME_BGM_TRACK = TRACK_DATA;
  global.GAME_BGM_TRACKS = global.GAME_BGM_TRACKS || {};
  global.GAME_BGM_TRACKS[TRACK_DATA.id] = TRACK_DATA;
})(window);
