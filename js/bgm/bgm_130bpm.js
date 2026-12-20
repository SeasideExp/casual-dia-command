/**
 * Game BGM Track Data: Arrival at Terminal One (アライバル・アット・ターミナル・ワン)
 * Exported by: J-Fusion & Train BGM Studio Ver.0.19
 * Settings: 130 BPM | Synth: ON | LEAD: MUTE | Loop: full (16 bars)
 *
 * [ブラウザゲームでの使い方]
 *   <script defer src="game-bgm-engine.js"></script>
 *   <script defer src="imp_imp_arrival_at_terminal_one_130_full_full_bgm.js"></script>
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
  "exportedAt": "2026-12-16T09:34:32.891Z",
  "id": "imp_imp_arrival_at_terminal_one_130_full",
  "num": "IMP",
  "titleEn": "Arrival at Terminal One",
  "titleJa": "アライバル・アット・ターミナル・ワン",
  "genre": "ジャズ・フュージョン / シティポップ・インスト",
  "keyLabel": "Bb Major",
  "bpm": 130,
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
  "leadVoiceId": "choir",
  "leadVoiceLabel": "#23 Angel Synth Choir",
  "loopMode": "full",
  "sectionMode": "AB",
  "sections": {
    "A": "A: メインテーマ（第1展開）",
    "B": "B: メインテーマ（階段上昇・ループ回帰）"
  },
  "accentColor": "#38bdf8",
  "accentGlow": "rgba(56, 189, 248, 0.45)",
  "delayCfg": {
    "feedback": 0.24,
    "lpf": 3600,
    "wet": 0.16
  },
  "simplePresets": {
    "lead": {
      "wave": "sawtooth",
      "gain": 0.22,
      "attack": 0.012,
      "release": 0.16
    },
    "bass": {
      "wave": "sawtooth",
      "gain": 0.28,
      "attack": 0.002,
      "release": 0.08
    },
    "chord": {
      "wave": "sawtooth",
      "gain": 0.08,
      "attack": 0.008,
      "release": 0.22
    },
    "arp": {
      "wave": "square",
      "gain": 0.075,
      "attack": 0.002,
      "release": 0.09
    }
  },
  "synthPresets": {
    "lead": {
      "voices": 5,
      "wave": "triangle",
      "subOsc": {
        "enabled": true,
        "wave": "sine",
        "gain": 0.45,
        "octave": 1
      },
      "detuneSpread": 16,
      "stereoSpread": 0.88,
      "gain": 0.25,
      "filter": {
        "stages": 2,
        "q": 3.4,
        "keyTrack": 1,
        "baseHz": 320,
        "velSensitivity": 1.15,
        "envAmount": 1400,
        "attack": 0.085,
        "decay": 0.4,
        "sustain": 0.65,
        "release": 0.5
      },
      "amp": {
        "attack": 0.075,
        "decay": 0.28,
        "sustain": 0.86,
        "release": 0.52
      }
    },
    "bass": {
      "voices": 3,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": true,
        "wave": "sine",
        "gain": 0.8,
        "octave": -1
      },
      "detuneSpread": 6,
      "stereoSpread": 0.14,
      "gain": 0.29,
      "filter": {
        "stages": 2,
        "q": 2.6,
        "keyTrack": 0.95,
        "baseHz": 115,
        "velSensitivity": 1.45,
        "envAmount": 2900,
        "attack": 0.002,
        "decay": 0.095,
        "sustain": 0.16,
        "release": 0.08
      },
      "amp": {
        "attack": 0.002,
        "decay": 0.1,
        "sustain": 0.58,
        "release": 0.08
      }
    },
    "chord": {
      "voices": 4,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": false
      },
      "detuneSpread": 18,
      "stereoSpread": 0.92,
      "gain": 0.085,
      "filter": {
        "stages": 2,
        "q": 1.4,
        "keyTrack": 1.2,
        "baseHz": 380,
        "velSensitivity": 1.25,
        "envAmount": 2500,
        "attack": 0.01,
        "decay": 0.2,
        "sustain": 0.38,
        "release": 0.26
      },
      "amp": {
        "attack": 0.008,
        "decay": 0.2,
        "sustain": 0.54,
        "release": 0.26
      }
    },
    "arp": {
      "voices": 2,
      "wave": "square",
      "subOsc": {
        "enabled": true,
        "wave": "triangle",
        "gain": 0.3,
        "octave": 1
      },
      "detuneSpread": 8,
      "stereoSpread": 0.94,
      "gain": 0.082,
      "filter": {
        "stages": 1,
        "q": 1.8,
        "keyTrack": 1.4,
        "baseHz": 720,
        "velSensitivity": 1.2,
        "envAmount": 3600,
        "attack": 0.002,
        "decay": 0.075,
        "sustain": 0.05,
        "release": 0.1
      },
      "amp": {
        "attack": 0.002,
        "decay": 0.075,
        "sustain": 0.08,
        "release": 0.1
      }
    }
  },
  "leadDurRatio": 0.88,
  "chords": [
    {
      "name": "EbMaj9",
      "root": 39,
      "notes": [
        62,
        65,
        67,
        70
      ]
    },
    {
      "name": "D7alt",
      "root": 38,
      "notes": [
        60,
        65,
        66,
        70
      ]
    },
    {
      "name": "Gm9",
      "root": 43,
      "notes": [
        62,
        65,
        69,
        70
      ]
    },
    {
      "name": "Bb9sus4",
      "root": 46,
      "notes": [
        60,
        63,
        65,
        68
      ]
    },
    {
      "name": "EbMaj9",
      "root": 39,
      "notes": [
        62,
        65,
        67,
        70
      ]
    },
    {
      "name": "D7b13",
      "root": 38,
      "notes": [
        60,
        63,
        66,
        70
      ]
    },
    {
      "name": "Cm9",
      "root": 36,
      "notes": [
        62,
        63,
        67,
        70
      ]
    },
    {
      "name": "F13sus4",
      "root": 41,
      "notes": [
        62,
        63,
        65,
        70
      ]
    },
    {
      "name": "EbMaj9",
      "root": 39,
      "notes": [
        62,
        65,
        67,
        70
      ]
    },
    {
      "name": "D7alt",
      "root": 38,
      "notes": [
        60,
        65,
        66,
        70
      ]
    },
    {
      "name": "Gm9",
      "root": 43,
      "notes": [
        62,
        65,
        69,
        70
      ]
    },
    {
      "name": "Bb13",
      "root": 46,
      "notes": [
        62,
        67,
        68,
        72
      ]
    },
    {
      "name": "Cm9",
      "root": 36,
      "notes": [
        62,
        63,
        67,
        70
      ]
    },
    {
      "name": "Dm9",
      "root": 38,
      "notes": [
        60,
        64,
        65,
        69
      ]
    },
    {
      "name": "EbMaj9",
      "root": 39,
      "notes": [
        62,
        65,
        67,
        70
      ]
    },
    {
      "name": "Bb9sus4",
      "root": 46,
      "notes": [
        60,
        63,
        65,
        68
      ]
    }
  ],
  "melody": [
    [
      0,
      82,
      3,
      0.96
    ],
    [
      3,
      84,
      3,
      0.92
    ],
    [
      6,
      86,
      4,
      0.98
    ],
    [
      10,
      82,
      2,
      0.88
    ],
    [
      12,
      79,
      4,
      0.92
    ],
    [
      16,
      81,
      3,
      0.94
    ],
    [
      19,
      79,
      3,
      0.9
    ],
    [
      22,
      78,
      4,
      0.96
    ],
    [
      26,
      77,
      2,
      0.88
    ],
    [
      28,
      74,
      4,
      0.9
    ],
    [
      32,
      77,
      2,
      0.92
    ],
    [
      34,
      79,
      2,
      0.9
    ],
    [
      36,
      82,
      4,
      0.96
    ],
    [
      40,
      81,
      2,
      0.9
    ],
    [
      42,
      79,
      2,
      0.88
    ],
    [
      44,
      77,
      4,
      0.92
    ],
    [
      48,
      79,
      3,
      0.94
    ],
    [
      51,
      80,
      3,
      0.94
    ],
    [
      54,
      79,
      4,
      0.92
    ],
    [
      58,
      77,
      2,
      0.88
    ],
    [
      60,
      75,
      4,
      0.9
    ],
    [
      64,
      82,
      3,
      0.96
    ],
    [
      67,
      84,
      3,
      0.94
    ],
    [
      70,
      86,
      4,
      0.98
    ],
    [
      74,
      87,
      2,
      0.92
    ],
    [
      76,
      86,
      4,
      0.94
    ],
    [
      80,
      84,
      3,
      0.96
    ],
    [
      83,
      82,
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
      79,
      2,
      0.88
    ],
    [
      92,
      81,
      4,
      0.92
    ],
    [
      96,
      82,
      3,
      0.94
    ],
    [
      99,
      79,
      3,
      0.9
    ],
    [
      102,
      75,
      4,
      0.92
    ],
    [
      106,
      77,
      2,
      0.88
    ],
    [
      108,
      79,
      4,
      0.92
    ],
    [
      112,
      82,
      2,
      0.96
    ],
    [
      115,
      84,
      3,
      0.98
    ],
    [
      118,
      82,
      2,
      0.9
    ],
    [
      122,
      81,
      2,
      0.92
    ],
    [
      124,
      84,
      4,
      0.96
    ],
    [
      128,
      86,
      4,
      0.98
    ],
    [
      132,
      84,
      2,
      0.92
    ],
    [
      134,
      82,
      4,
      0.94
    ],
    [
      138,
      79,
      2,
      0.88
    ],
    [
      140,
      82,
      4,
      0.94
    ],
    [
      144,
      86,
      3,
      0.98
    ],
    [
      147,
      84,
      3,
      0.94
    ],
    [
      150,
      82,
      4,
      0.96
    ],
    [
      154,
      81,
      2,
      0.9
    ],
    [
      156,
      78,
      4,
      0.92
    ],
    [
      160,
      81,
      3,
      0.96
    ],
    [
      163,
      79,
      3,
      0.92
    ],
    [
      166,
      77,
      4,
      0.94
    ],
    [
      170,
      74,
      2,
      0.88
    ],
    [
      172,
      77,
      4,
      0.92
    ],
    [
      176,
      79,
      6,
      0.98
    ],
    [
      182,
      77,
      2,
      0.88
    ],
    [
      184,
      75,
      4,
      0.9
    ],
    [
      188,
      74,
      4,
      0.9
    ],
    [
      192,
      79,
      3,
      0.94
    ],
    [
      195,
      82,
      3,
      0.96
    ],
    [
      198,
      84,
      4,
      0.96
    ],
    [
      202,
      82,
      2,
      0.9
    ],
    [
      204,
      79,
      4,
      0.92
    ],
    [
      208,
      81,
      3,
      0.96
    ],
    [
      211,
      84,
      3,
      0.96
    ],
    [
      214,
      86,
      4,
      0.98
    ],
    [
      218,
      84,
      2,
      0.9
    ],
    [
      220,
      81,
      4,
      0.92
    ],
    [
      224,
      86,
      3,
      0.98
    ],
    [
      227,
      87,
      3,
      0.98
    ],
    [
      230,
      89,
      4,
      0.98
    ],
    [
      234,
      86,
      2,
      0.92
    ],
    [
      236,
      82,
      4,
      0.94
    ],
    [
      240,
      84,
      2,
      0.96
    ],
    [
      243,
      82,
      3,
      0.96
    ],
    [
      246,
      80,
      2,
      0.92
    ],
    [
      250,
      79,
      3,
      0.94
    ],
    [
      254,
      77,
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
        10,
        12,
        0,
        0,
        0,
        12,
        7,
        0,
        10,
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
          "vel": 0.78
        },
        {
          "s": 6,
          "dur": 2.4,
          "vel": 0.82
        },
        {
          "s": 12,
          "dur": 2.4,
          "vel": 0.84
        }
      ],
      "hitsB": [
        {
          "s": 0,
          "dur": 2.2,
          "vel": 0.88
        },
        {
          "s": 3,
          "dur": 1.5,
          "vel": 0.82
        },
        {
          "s": 6,
          "dur": 2.2,
          "vel": 0.86
        },
        {
          "s": 10,
          "dur": 1.8,
          "vel": 0.82
        },
        {
          "s": 14,
          "dur": 1.6,
          "vel": 0.86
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
        3,
        1,
        0
      ],
      "octMode": "mod4_3",
      "velMain": 0.62,
      "velSub": 0.42,
      "durSteps": 0.56
    },
    "drums": "prog"
  }
};
  /* END_GAME_BGM_TRACK_JSON */

  global.GAME_BGM_TRACK = TRACK_DATA;
  global.GAME_BGM_TRACKS = global.GAME_BGM_TRACKS || {};
  global.GAME_BGM_TRACKS[TRACK_DATA.id] = TRACK_DATA;
})(window);
