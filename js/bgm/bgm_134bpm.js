/**
 * Game BGM Track Data: 3B6 (スリー・ビー・シックス)
 * Exported by: J-Fusion & Train BGM Studio Ver.0.19
 * Settings: 134 BPM | Synth: ON | LEAD: MUTE | Loop: full (16 bars)
 *
 * [ブラウザゲームでの使い方]
 *   <script defer src="game-bgm-engine.js"></script>
 *   <script defer src="three_b_six_full_bgm.js"></script>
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
  "exportedAt": "2026-12-15T14:35:16.642Z",
  "id": "three_b_six",
  "num": "07",
  "titleEn": "3B6",
  "titleJa": "スリー・ビー・シックス",
  "genre": "3+3+2 サイバー・フュージョン",
  "keyLabel": "F# Minor",
  "bpm": 134,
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
    "A": "A: 3-3-2 パルス・シークエンス",
    "B": "B: 3B6 ブレイクアウト"
  },
  "accentColor": "#a3e635",
  "accentGlow": "rgba(163, 230, 53, 0.45)",
  "delayCfg": {
    "feedback": 0.25,
    "lpf": 3400,
    "wet": 0.17
  },
  "simplePresets": {
    "lead": {
      "wave": "sawtooth",
      "gain": 0.19,
      "attack": 0.005,
      "release": 0.16
    },
    "bass": {
      "wave": "sawtooth",
      "gain": 0.24,
      "attack": 0.004,
      "release": 0.1
    },
    "chord": {
      "wave": "square",
      "gain": 0.055,
      "attack": 0.006,
      "release": 0.14
    },
    "arp": {
      "wave": "square",
      "gain": 0.075,
      "attack": 0.003,
      "release": 0.1
    }
  },
  "synthPresets": {
    "lead": {
      "voices": 4,
      "wave": "square",
      "subOsc": {
        "enabled": true,
        "wave": "sawtooth",
        "gain": 0.38,
        "octave": -1
      },
      "detuneSpread": 12,
      "stereoSpread": 0.68,
      "gain": 0.22,
      "filter": {
        "stages": 2,
        "q": 2.5,
        "keyTrack": 1.35,
        "baseHz": 420,
        "velSensitivity": 1.4,
        "envAmount": 4600,
        "attack": 0.004,
        "decay": 0.18,
        "sustain": 0.42,
        "release": 0.24
      },
      "amp": {
        "attack": 0.004,
        "decay": 0.16,
        "sustain": 0.72,
        "release": 0.24
      }
    },
    "bass": {
      "voices": 3,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": true,
        "wave": "square",
        "gain": 0.56,
        "octave": -1
      },
      "detuneSpread": 8,
      "stereoSpread": 0.18,
      "gain": 0.27,
      "filter": {
        "stages": 2,
        "q": 2.6,
        "keyTrack": 0.9,
        "baseHz": 110,
        "velSensitivity": 1.4,
        "envAmount": 2800,
        "attack": 0.003,
        "decay": 0.12,
        "sustain": 0.2,
        "release": 0.11
      },
      "amp": {
        "attack": 0.003,
        "decay": 0.12,
        "sustain": 0.64,
        "release": 0.12
      }
    },
    "chord": {
      "voices": 4,
      "wave": "sawtooth",
      "subOsc": {
        "enabled": false
      },
      "detuneSpread": 15,
      "stereoSpread": 0.86,
      "gain": 0.09,
      "filter": {
        "stages": 2,
        "q": 1.7,
        "keyTrack": 1.15,
        "baseHz": 360,
        "velSensitivity": 1.25,
        "envAmount": 3000,
        "attack": 0.006,
        "decay": 0.16,
        "sustain": 0.22,
        "release": 0.2
      },
      "amp": {
        "attack": 0.005,
        "decay": 0.15,
        "sustain": 0.5,
        "release": 0.2
      }
    },
    "arp": {
      "voices": 3,
      "wave": "triangle",
      "subOsc": {
        "enabled": true,
        "wave": "sawtooth",
        "gain": 0.26,
        "octave": 1
      },
      "detuneSpread": 10,
      "stereoSpread": 0.92,
      "gain": 0.095,
      "filter": {
        "stages": 1,
        "q": 1.9,
        "keyTrack": 1.4,
        "baseHz": 680,
        "velSensitivity": 1.25,
        "envAmount": 3500,
        "attack": 0.002,
        "decay": 0.09,
        "sustain": 0.05,
        "release": 0.12
      },
      "amp": {
        "attack": 0.002,
        "decay": 0.08,
        "sustain": 0.1,
        "release": 0.12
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
      "name": "E6/F#",
      "root": 42,
      "notes": [
        61,
        64,
        68,
        71
      ]
    },
    {
      "name": "DMaj7#11",
      "root": 38,
      "notes": [
        61,
        64,
        66,
        68
      ]
    },
    {
      "name": "C#7#9",
      "root": 37,
      "notes": [
        64,
        65,
        68,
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
      "name": "G#m7b5",
      "root": 44,
      "notes": [
        62,
        66,
        68,
        71
      ]
    },
    {
      "name": "C#7alt",
      "root": 37,
      "notes": [
        62,
        65,
        68,
        71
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
      "name": "E6",
      "root": 40,
      "notes": [
        61,
        64,
        68,
        71
      ]
    },
    {
      "name": "C#m7",
      "root": 37,
      "notes": [
        64,
        68,
        71,
        73
      ]
    },
    {
      "name": "F#m11",
      "root": 42,
      "notes": [
        61,
        64,
        69,
        71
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
      "name": "C#m7",
      "root": 37,
      "notes": [
        64,
        68,
        71,
        73
      ]
    },
    {
      "name": "DMaj7",
      "root": 38,
      "notes": [
        61,
        64,
        66,
        69
      ]
    },
    {
      "name": "E13sus4",
      "root": 40,
      "notes": [
        61,
        66,
        69,
        71
      ]
    }
  ],
  "melody": [
    [
      0,
      73,
      2,
      0.95
    ],
    [
      2,
      76,
      1,
      0.86
    ],
    [
      3,
      78,
      3,
      0.96
    ],
    [
      6,
      81,
      2,
      0.92
    ],
    [
      8,
      80,
      3,
      0.94
    ],
    [
      11,
      78,
      3,
      0.92
    ],
    [
      14,
      76,
      2,
      0.88
    ],
    [
      16,
      73,
      3,
      0.92
    ],
    [
      19,
      76,
      3,
      0.92
    ],
    [
      22,
      80,
      2,
      0.94
    ],
    [
      24,
      83,
      3,
      0.98
    ],
    [
      27,
      81,
      3,
      0.92
    ],
    [
      30,
      80,
      2,
      0.88
    ],
    [
      32,
      78,
      3,
      0.96
    ],
    [
      35,
      80,
      3,
      0.94
    ],
    [
      38,
      81,
      2,
      0.92
    ],
    [
      40,
      85,
      3,
      0.98
    ],
    [
      43,
      83,
      3,
      0.92
    ],
    [
      46,
      81,
      2,
      0.88
    ],
    [
      48,
      80,
      3,
      0.96
    ],
    [
      51,
      77,
      3,
      0.92
    ],
    [
      54,
      76,
      2,
      0.9
    ],
    [
      56,
      73,
      3,
      0.92
    ],
    [
      59,
      76,
      3,
      0.9
    ],
    [
      62,
      77,
      2,
      0.92
    ],
    [
      64,
      78,
      2,
      0.96
    ],
    [
      66,
      80,
      1,
      0.88
    ],
    [
      67,
      81,
      3,
      0.96
    ],
    [
      70,
      85,
      2,
      0.96
    ],
    [
      72,
      83,
      3,
      0.94
    ],
    [
      75,
      81,
      3,
      0.92
    ],
    [
      78,
      80,
      2,
      0.88
    ],
    [
      80,
      78,
      3,
      0.94
    ],
    [
      83,
      81,
      3,
      0.94
    ],
    [
      86,
      86,
      2,
      0.98
    ],
    [
      88,
      85,
      3,
      0.96
    ],
    [
      91,
      81,
      3,
      0.9
    ],
    [
      94,
      78,
      2,
      0.88
    ],
    [
      96,
      74,
      3,
      0.92
    ],
    [
      99,
      78,
      3,
      0.92
    ],
    [
      102,
      80,
      2,
      0.92
    ],
    [
      104,
      83,
      4,
      0.96
    ],
    [
      108,
      80,
      2,
      0.9
    ],
    [
      110,
      78,
      2,
      0.88
    ],
    [
      112,
      77,
      3,
      0.94
    ],
    [
      115,
      80,
      3,
      0.94
    ],
    [
      118,
      83,
      2,
      0.96
    ],
    [
      120,
      85,
      2,
      0.96
    ],
    [
      122,
      86,
      2,
      0.98
    ],
    [
      124,
      88,
      4,
      1
    ],
    [
      128,
      85,
      3,
      0.98
    ],
    [
      131,
      86,
      3,
      0.96
    ],
    [
      134,
      88,
      2,
      0.98
    ],
    [
      136,
      85,
      3,
      0.96
    ],
    [
      139,
      81,
      3,
      0.92
    ],
    [
      142,
      80,
      2,
      0.9
    ],
    [
      144,
      83,
      3,
      0.98
    ],
    [
      147,
      85,
      3,
      0.96
    ],
    [
      150,
      88,
      2,
      1
    ],
    [
      152,
      86,
      3,
      0.94
    ],
    [
      155,
      83,
      3,
      0.92
    ],
    [
      158,
      80,
      2,
      0.88
    ],
    [
      160,
      80,
      3,
      0.96
    ],
    [
      163,
      83,
      3,
      0.96
    ],
    [
      166,
      85,
      2,
      0.96
    ],
    [
      168,
      88,
      4,
      1
    ],
    [
      172,
      85,
      2,
      0.92
    ],
    [
      174,
      83,
      2,
      0.9
    ],
    [
      176,
      81,
      3,
      0.96
    ],
    [
      179,
      83,
      3,
      0.94
    ],
    [
      182,
      85,
      2,
      0.96
    ],
    [
      184,
      81,
      4,
      0.94
    ],
    [
      188,
      78,
      4,
      0.9
    ],
    [
      192,
      81,
      3,
      0.96
    ],
    [
      195,
      85,
      3,
      0.96
    ],
    [
      198,
      86,
      2,
      0.98
    ],
    [
      200,
      85,
      3,
      0.94
    ],
    [
      203,
      81,
      3,
      0.9
    ],
    [
      206,
      78,
      2,
      0.88
    ],
    [
      208,
      80,
      3,
      0.94
    ],
    [
      211,
      83,
      3,
      0.96
    ],
    [
      214,
      85,
      2,
      0.96
    ],
    [
      216,
      88,
      4,
      1
    ],
    [
      220,
      85,
      4,
      0.94
    ],
    [
      224,
      85,
      2,
      0.96
    ],
    [
      226,
      86,
      2,
      0.96
    ],
    [
      228,
      88,
      4,
      1
    ],
    [
      232,
      86,
      2,
      0.94
    ],
    [
      234,
      85,
      2,
      0.94
    ],
    [
      236,
      81,
      4,
      0.92
    ],
    [
      240,
      83,
      3,
      0.96
    ],
    [
      243,
      81,
      3,
      0.92
    ],
    [
      246,
      80,
      2,
      0.9
    ],
    [
      248,
      78,
      2,
      0.9
    ],
    [
      250,
      76,
      2,
      0.88
    ],
    [
      252,
      73,
      4,
      0.92
    ]
  ],
  "backing": {
    "bass": {
      "mode": "pattern",
      "pattern": {
        "0": {
          "offset": 0,
          "vel": 0.96,
          "dur": 1.6
        },
        "3": {
          "offset": 12,
          "vel": 0.86,
          "dur": 1.3
        },
        "6": {
          "offset": 7,
          "vel": 0.88,
          "dur": 1.1
        },
        "8": {
          "offset": 0,
          "vel": 0.94,
          "dur": 1.5
        },
        "11": {
          "offset": 10,
          "vel": 0.84,
          "dur": 1.3
        },
        "14": {
          "offset": 12,
          "vel": 0.9,
          "dur": 1.1
        }
      }
    },
    "chord": {
      "hitsA": [
        {
          "s": 0,
          "dur": 1.8,
          "vel": 0.8
        },
        {
          "s": 3,
          "dur": 1.8,
          "vel": 0.78
        },
        {
          "s": 6,
          "dur": 1.4,
          "vel": 0.76
        },
        {
          "s": 8,
          "dur": 1.8,
          "vel": 0.8
        },
        {
          "s": 11,
          "dur": 1.8,
          "vel": 0.78
        },
        {
          "s": 14,
          "dur": 1.4,
          "vel": 0.76
        }
      ],
      "hitsB": [
        {
          "s": 0,
          "dur": 2.2,
          "vel": 0.84
        },
        {
          "s": 3,
          "dur": 2,
          "vel": 0.8
        },
        {
          "s": 6,
          "dur": 1.6,
          "vel": 0.78
        },
        {
          "s": 8,
          "dur": 2.2,
          "vel": 0.84
        },
        {
          "s": 11,
          "dur": 2,
          "vel": 0.8
        },
        {
          "s": 14,
          "dur": 1.6,
          "vel": 0.82
        }
      ]
    },
    "arp": {
      "mode": "ordered",
      "order": [
        0,
        1,
        2,
        3,
        2,
        1,
        3,
        2
      ],
      "octMode": "mod4_3",
      "velMain": 0.64,
      "velSub": 0.44,
      "durSteps": 0.62
    },
    "drums": "prog"
  }
};
  /* END_GAME_BGM_TRACK_JSON */

  global.GAME_BGM_TRACK = TRACK_DATA;
  global.GAME_BGM_TRACKS = global.GAME_BGM_TRACKS || {};
  global.GAME_BGM_TRACKS[TRACK_DATA.id] = TRACK_DATA;
})(window);
