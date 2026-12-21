'use strict';

// 駅名・路線名は全て架空のものです
(() => {
const STATION_TIERS = {
  major: {
    id: 'major',
    label: '主要駅',
    crowdRate: 0.62,
    reliefScale: 1.0,
    crowdWeight: 1.0,
    labelFontSize: 19,
    branchFontSize: 16.5,
  },
  standard: {
    id: 'standard',
    label: '通常駅',
    crowdRate: 0.42,
    reliefScale: 1.0,
    crowdWeight: 1.0,
    labelFontSize: 16.5,
    branchFontSize: 15,
  },
  unmanned: {
    id: 'unmanned',
    label: '無人駅',
    crowdRate: 0.22,
    reliefScale: 1.15,
    crowdWeight: 0.85,
    labelFontSize: 15.5,
    branchFontSize: 14.5,
  },
};

const STATIONS_LIST = [
  // === 江西本線（洛条 〜 舞原）===
  {
    id: 'rakujo', name: '洛条', lineId: 'main', tier: 'major',
    stopClasses: ['express', 'rapid', 'local'],
    externalConn: true,
    emergencyButton: false,
    fleetPolicy: {
      mode: 'depot_pool',
      minTurnbackMin: 3.0,
      rushTurnbackMin: 2.0,
      reserveStock: { local: 2, branch_local: 0, rapid: 1 },
    },
    layout: {
      kind: 'quad',
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_loc', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_loc', role: 'local', group: 'local' }],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'kawakami', name: '川科', lineId: 'main', tier: 'major',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: true,
    allowHeadway: false,
    tags: ['signal_hub'],
    layout: {
      kind: 'quad',
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_loc', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_loc', role: 'local', group: 'local' }],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'koto', name: '江都', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    layout: {
      kind: 'quad',
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_loc', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_loc', role: 'local', group: 'local' }],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'zehi', name: '是非', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'quad',
      turnoutHalfSpanPx: 17,
      sidingFlatHalfPx: 10,
      turnoutClearFrac: 0.14,
      tracks: {
        down: [
          { id: 'd_main', role: 'main', group: 'express' },
          { id: 'd_loc', role: 'local', group: 'local' },
          { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'd_freight' },
        ],
        up: [
          { id: 'u_main', role: 'main', group: 'express' },
          { id: 'u_loc', role: 'local', group: 'local' },
          { id: 'u_freight', role: 'freight_siding', usage: 'freight', yKey: 'u_freight' },
        ],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'honganji', name: '本岸寺', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: true,
    layout: {
      kind: 'quad',
      turnoutHalfSpanPx: 17,
      sidingFlatHalfPx: 10,
      turnoutClearFrac: 0.14,
      tracks: {
        down: [
          { id: 'd_main', role: 'main', group: 'express' },
          { id: 'd_loc', role: 'local', group: 'local' },
          { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'd_freight' },
        ],
        up: [
          { id: 'u_main', role: 'main', group: 'express' },
          { id: 'u_loc', role: 'local', group: 'local' },
          { id: 'u_freight', role: 'freight_siding', usage: 'freight', yKey: 'u_freight' },
        ],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'segashima', name: '瀬萱島', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'quad',
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_loc', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_loc', role: 'local', group: 'local' }],
      },
      platforms: 'quad_island',
    },
  },
  {
    id: 'minamikurie', name: '南栗江', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: true,
    layout: {
      kind: 'quad',
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_loc', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_loc', role: 'local', group: 'local' }],
      },
      platforms: 'quad_island',
      eastCrossover: 'quad_down_loc_to_main',
    },
  },
  {
    id: 'kurie', name: '栗江', lineId: 'main', tier: 'major',
    stationGroup: 'kurie',
    transferHubs: ['kurie_branch'],
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    tags: ['signal_hub', 'point_hub'],
    statHooks: { turnbackFlag: 'usedKurie', connFlag: 'usedKurieConn' },
    extraStopBoundary: { down: true },
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 3.0,
      rushTurnbackMin: 2.0,
    },
    layout: {
      kind: 'quad',
      quadEnd: true,
      connFocusStationId: 'kurie_branch',
      turnoutHalfSpanPx: 17,
      sidingFlatHalfPx: 10,
      turnoutClearFrac: 0.14,
      tracks: {
        down: [
          { id: 'd_main', role: 'main', group: 'express', canEnterTurnback: false },
          { id: 'd_loc', role: 'local', group: 'local', canEnterTurnback: true },
          { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'd_freight', canEnterTurnback: false },
        ],
        up: [
          { id: 'u_main', role: 'main', group: 'express', canExitTurnback: false },
          { id: 'u_loc', role: 'local', group: 'local', canExitTurnback: true },
        ],
      },
      platforms: 'quad_island',
      turnback: {
        type: 'pocket',
        capacity: 1,
        label: '引き上げ線',
        dirs: ['down'],
        excludedTypes: ['express'],
        turnoutWidth: 24,
        pocketLength: 62,
        approachCrossover: { down: 'down_div_kurie_w' },
        exitCrossover: { up: 'up_mrg_minamikurie_e' },
        terminusAutoEnterDirs: ['down'],
        terminusReturnServices: {
          main_d_exp_kurie: 'main_u_deadhead_kurie',
          main_d_rap_kurie: 'main_u_rap_kurie',
        },
      },
      sectionOp: {
        role: 'turnback_pocket',
        lineId: 'main',
        incomingDir: 'down',
        turnbackDest: 'rakujo',
        haltRangeLabel: '馬東〜舞原 抑止中',
        intervalMin: 5.0,
        allowedTypes: ['local'],
        expressReserveServiceId: 'main_d_exp_kurie',
        expressReserveLeadMin: 8.0,
      },
    },
  },
  {
    id: 'bato', name: '馬東', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
    },
  },
  {
    id: 'seyama', name: '攻山', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
      eastCrossover: 'double_scissors',
    },
  },
  {
    id: 'mashu', name: '馬洲', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    tags: ['signal_hub', 'point_hub'],
    statHooks: { turnbackCountKey: 'mashuTurnbackCount', connFlag: 'usedMashuConn', cutFlag: 'usedMashuCut' },
    defaultDwell: { local: 5.0, rapid: 2.0, express: 1.0, freight: 0.0 },
    extraStopBoundary: { down: true },
    fleetPolicy: {
      mode: 'depot_pool',
      minTurnbackMin: 3.0,
      rushTurnbackMin: 2.0,
      reserveStock: { local: 3, rapid: 3 },
    },
    layout: {
      kind: 'double',
      dynamicTrackAssign: { down: true, up: true },
      turnoutHalfSpanPx: 34,
      sidingFlatHalfPx: 20,
      turnoutClearFrac: 0.24,
      tracks: {
        down: [
          { id: 'd_main', role: 'main' },
          { id: 'd_side', role: 'siding', usage: 'passenger' },
          { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'd_freight', wTurnout: 46, wFlat: 26, eFlat: 20, eTurnout: 36 },
        ],
        up: [
          { id: 'u_main', role: 'main' },
          { id: 'u_side', role: 'siding', usage: 'passenger' },
        ],
      },
      turnback: {
        type: 'depot',
        depotId: 'mashu',
        capacity: Infinity,
        label: '車庫',
        dirs: ['down', 'up'],
        terminusAutoEnterDirs: ['down', 'up'],
        excludedTypes: ['express'],
        exitLeadMin: 2.0,
        exitDurMin: 1.5,
        enterDurMin: 1.4,
        guardDownstreamWait: true,
        throatGuard: { side: 'east', upApproachProg: 0.72, downDepartProg: 0.25 },
        geometry: { offsetX1: 54, offsetX2: 50, endY: 526, side: 'east', verticalDir: 'down', bridgeTrackKey: 'u_main' },
        dirOverrides: {
          up: { allowedTypes: ['local'] }, // 上りは各停のみ対象（快速・特急は打ち切り対象外）
        },
      },
    },
  },
  {
    id: 'ryuoguchi', name: '龍皇口', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
    },
  },
  {
    id: 'kakuyokushi', name: '鶴翼市', lineId: 'main', tier: 'major',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      turnoutHalfSpanPx: 28,
      sidingFlatHalfPx: 14,
      turnoutClearFrac: 0.14,
      tracks: {
        down: [
          { id: 'd_main', role: 'main' },
          { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'mid' },
        ],
        up: [
          { id: 'u_main', role: 'main' },
          { id: 'u_side', role: 'siding', usage: 'both', yKey: 'u_side' },
        ],
      },
    },
  },
  {
    id: 'medo', name: '女土', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    tags: ['point_hub'],
    layout: {
      kind: 'double',
      turnoutHalfSpanPx: 30,
      sidingFlatHalfPx: 15,
      turnoutClearFrac: 0.14,
      centerSiding: {
        yKey: 'mid',
        connectDirs: ['down', 'up'],
        sidingDirs: ['up'],          // 構造上上下待避可だが、下りは待避不可・上りのみ中線待避
        usage: 'passenger',
        platforms: 'jnr_2p3t_up_island',
      },
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }, { id: 'u_mid', role: 'siding', usage: 'passenger', yKey: 'mid' }],
      },
      turnback: {
        type: 'center_siding',
        capacity: 1,
        label: '中線',
        dirs: ['down', 'up'],
        minDelayMin: 25,             // 下り基準：遅延25分以上のみ提示
        allowedTypes: ['local', 'rapid'], // 各停・快速のみ対象（特急等除外）
        allowNonStopTrains: true,    // 快速は通過駅でも臨時停車して折り返し可能
        sharesTrackWithSiding: true, // 上り待避線と中線を共用（排他管理）
        dirOverrides: {
          up: { allowedTypes: ['local'], minDelayMin: 40 }, // 上りは各停のみ＆遅延40分以上
        },
      },
      sectionOp: {
        role: 'turnback_center_siding',
        lineId: 'main',
        incomingDir: 'up',
        turnbackDest: 'maibara',
        haltRangeLabel: '洛条〜鶴翼市 抑止中',
        intervalMin: 5.0,
        holdMin: 8.0,
      },
    },
  },
  {
    id: 'tottogawa', name: '斗々川', lineId: 'main', tier: 'standard',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: false,
    tags: ['signal_hub'],
    layout: {
      kind: 'double',
      turnoutHalfSpanPx: 28,
      sidingFlatHalfPx: 14,
      turnoutClearFrac: 0.14,
      tracks: {
        down: [{ id: 'd_main', role: 'main' }, { id: 'd_side', role: 'siding', usage: 'both' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
      sectionOpTrigger: {
        role: 'approach_center_siding',
        turnbackStId: 'medo',
      },
    },
  },
  {
    id: 'inahi', name: '稲肥', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
    },
  },
  {
    id: 'kashi', name: '河師', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      turnoutHalfSpanPx: 30,
      sidingFlatHalfPx: 15,
      turnoutClearFrac: 0.14,
      centerSiding: {
        yKey: 'mid',
        connectDirs: ['down', 'up'],
        sidingDirs: ['down', 'up'],
        usage: 'both',
        platforms: 'jnr_2p3t_up_island',
      },
      tracks: {
        down: [{ id: 'd_main', role: 'main' }, { id: 'd_mid', role: 'siding', usage: 'both', yKey: 'mid' }],
        up:   [{ id: 'u_main', role: 'main' }, { id: 'u_mid', role: 'siding', usage: 'both', yKey: 'mid' }],
      },
    },
  },
  {
    id: 'minamihikoe', name: '南彦江', lineId: 'main', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'double',
      tracks: {
        down: [{ id: 'd_main', role: 'main' }],
        up:   [{ id: 'u_main', role: 'main' }],
      },
    },
  },
  {
    id: 'hikoe', name: '彦江', lineId: 'main', tier: 'major',
    stopClasses: ['express', 'rapid', 'local'],
    emergencyButton: true,
    allowHeadway: false,
    extraStopBoundary: { up: true },
    layout: {
      kind: 'double',
      turnoutHalfSpanPx: 30,
      sidingFlatHalfPx: 15,
      turnoutClearFrac: 0.14,
      eastCrossover: 'double_scissors_wide',
      centerSiding: {
        yKey: 'mid',
        connectDirs: ['down', 'up'],
        sidingDirs: ['down', 'up'],
        usage: 'freight',
        platforms: 'outer',
      },
      tracks: {
        down: [{ id: 'd_main', role: 'main' }, { id: 'd_freight', role: 'freight_siding', usage: 'freight', yKey: 'mid' }],
        up:   [{ id: 'u_main', role: 'main' }, { id: 'u_freight', role: 'freight_siding', usage: 'freight', yKey: 'mid' }],
      },
    },
  },
  {
    id: 'maibara', name: '舞原', lineId: 'main', tier: 'major',
    stopClasses: ['express', 'rapid', 'local'],
    externalConn: true,
    emergencyButton: false,
    tags: ['point_hub'],
    extraStopBoundary: { up: true },
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 3.0,
      rushTurnbackMin: 2.0,
      reserveStock: { local: 1 },
    },
    layout: {
      kind: 'double',
      isTerminus4Track: true,
      turnoutHalfSpanPx: 38,
      sidingFlatHalfPx: 22,
      turnoutClearFrac: 0.15,
      tracks: {
        down: [{ id: 'd_main', role: 'main', group: 'express' }, { id: 'd_side', role: 'local', group: 'local' }],
        up:   [{ id: 'u_main', role: 'main', group: 'express' }, { id: 'u_side', role: 'local', group: 'local' }],
      },
    },
  },

  // === 津家支線（栗江(支) 〜 津家・全区間単線・南瑞口以外は無人駅）===
  {
    id: 'kurie_branch', name: '栗江', lineId: 'tsuka', tier: 'unmanned',
    stationGroup: 'kurie',
    transferHubs: ['kurie'],
    crowdTarget: 'kurie', // 栗江駅の混雑は本線ノード側と統合
    stopClasses: ['local', 'rapid'],
    emergencyButton: false,
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 2.5,
      rushTurnbackMin: 1.5,
    },
    layout: {
      kind: 'single',
      canPass: true,
      isTerminalBay: 'east',
      tracks: {
        down: [{ id: 's_down', role: 'bay' }],
        up:   [{ id: 's_up',   role: 'bay' }],
      },
    },
  },
  {
    id: 'ashiyama', name: '足山', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
    },
  },
  {
    id: 'ishiyado', name: '石宿', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
    },
  },
  {
    id: 'kurinishi', name: '栗西', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: false,
      tracks: {
        down: [{ id: 's_single', role: 'main' }],
        up:   [{ id: 's_single', role: 'main' }],
      },
    },
  },
  {
    id: 'mikuma', name: '三隈', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local', 'rapid'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
    },
  },
  {
    id: 'nanzuiguchi', name: '南瑞口', lineId: 'tsuka', tier: 'standard',
    stopClasses: ['local', 'rapid'],
    emergencyButton: false,
    tags: ['signal_hub', 'point_hub'],
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 2.0,
      rushTurnbackMin: 1.2,
    },
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
    },
  },
  {
    id: 'konan', name: '草南', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
      sectionOpTrigger: {
        role: 'inline_turnback',
        lineId: 'tsuka',
        incomingDir: 'up',
        turnbackStId: 'konan',
        turnbackDest: 'tsuka',
        turnbackDestName: '津家',
        turnbackBubbleColor: '#0284c7',
        haltRangeLabel: '栗江〜南瑞口 抑止中',
        intervalMin: 5.0,
      },
    },
  },
  {
    id: 'gigasho', name: '戯画庄', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: false,
      tracks: {
        down: [{ id: 's_single', role: 'main' }],
        up:   [{ id: 's_single', role: 'main' }],
      },
    },
  },
  {
    id: 'ninga', name: '忍賀', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local', 'rapid'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: true,
      tracks: {
        down: [{ id: 's_down', role: 'pass' }],
        up:   [{ id: 's_up',   role: 'pass' }],
      },
    },
  },
  {
    id: 'shinninga', name: '新忍賀', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local'],
    emergencyButton: false,
    layout: {
      kind: 'single',
      canPass: false,
      tracks: {
        down: [{ id: 's_single', role: 'main' }],
        up:   [{ id: 's_single', role: 'main' }],
      },
    },
  },
  {
    id: 'tsuka', name: '津家', lineId: 'tsuka', tier: 'unmanned',
    stopClasses: ['local', 'rapid'],
    emergencyButton: false,
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 1.5,
      rushTurnbackMin: 1.0,
    },
    layout: {
      kind: 'single',
      canPass: true,
      isTerminalBay: 'west',
      tracks: {
        down: [{ id: 's_down', role: 'bay' }],
        up:   [{ id: 's_up',   role: 'bay' }],
      },
    },
  },
];

const LINES = {
  main: {
    id: 'main',
    name: '江西本線',
    color: '#f97316',
    trainColor: '#0284c7',
    freightHaltEnabled: true,
    hasQuadSection: true,
    defaultDestNames: { down: '舞原', up: '洛条' },
    stations: [
      'rakujo', 'kawakami', 'koto', 'zehi', 'honganji', 'segashima',
      'minamikurie', 'kurie', 'bato', 'seyama', 'mashu', 'ryuoguchi',
      'kakuyokushi', 'medo', 'tottogawa', 'inahi', 'kashi', 'minamihikoe',
      'hikoe', 'maibara',
    ],
    segments: [
      // 洛条(0) .. 栗江(7): 複々線区間（純走行合計: local=24.0 + 6停3.0 = 27.0分 / rapid=14.62 + 4停2.0）
      { from: 'rakujo',      to: 'kawakami',    trackType: 'quad',   hasCrossing: false, excludeEvents: ['person_entry'], runTimes: { local: 5.50, rapid: 3.20, express: 2.70, freight: 6.20 } },
      { from: 'kawakami',    to: 'koto',        trackType: 'quad',   hasCrossing: false, excludeEvents: ['person_entry'], runTimes: { local: 5.50, rapid: 3.20, express: 2.70, freight: 6.20 } },
      { from: 'koto',        to: 'zehi',        trackType: 'quad',   hasCrossing: false, runTimes: { local: 2.60, rapid: 1.37, express: 1.15, freight: 3.10 } },
      { from: 'zehi',        to: 'honganji',    trackType: 'quad',   hasCrossing: true,  runTimes: { local: 2.60, rapid: 1.37, express: 1.15, freight: 3.10 } },
      { from: 'honganji',    to: 'segashima',   trackType: 'quad',   hasCrossing: false, runTimes: { local: 2.60, rapid: 1.37, express: 1.15, freight: 3.10 } },
      { from: 'segashima',   to: 'minamikurie', trackType: 'quad',   hasCrossing: true,  runTimes: { local: 2.60, rapid: 1.37, express: 1.15, freight: 3.10 } },
      { from: 'minamikurie', to: 'kurie',       trackType: 'quad',   hasCrossing: true,  runTimes: { local: 2.60, rapid: 2.74, express: 2.30, freight: 3.10 } },
      // 栗江(7) .. 馬洲(10): 複線（純走行合計: local=7.50 → 0..10合計 31.5+4.5=36.0分 / rapid=5.48 → 0..10合計 20.10+3.0=23.10分）
      { from: 'kurie',       to: 'bato',        trackType: 'double', hasCrossing: false, runTimes: { local: 2.50, rapid: 1.37, express: 1.15, freight: 3.00 } },
      { from: 'bato',        to: 'seyama',      trackType: 'double', hasCrossing: true,  runTimes: { local: 2.50, rapid: 1.37, express: 1.15, freight: 3.00 } },
      { from: 'seyama',      to: 'mashu',       trackType: 'double', hasCrossing: true,  runTimes: { local: 2.50, rapid: 2.74, express: 2.30, freight: 3.20 } },
      // 馬洲(10) .. 舞原(19): 複線（純走行合計: local=38.00 + 8停4.0 = 42.0分 / rapid=27.40 + 3停1.5 = 28.90分 → 全線54.0分）
      { from: 'mashu',       to: 'ryuoguchi',   trackType: 'double', hasCrossing: true,  runTimes: { local: 5.50, rapid: 4.11, express: 3.45, freight: 6.40 } },
      { from: 'ryuoguchi',   to: 'kakuyokushi', trackType: 'double', hasCrossing: true,  runTimes: { local: 2.60, rapid: 2.28, express: 1.90, freight: 3.10 } },
      { from: 'kakuyokushi', to: 'medo',        trackType: 'double', hasCrossing: true,  runTimes: { local: 5.50, rapid: 3.65, express: 3.10, freight: 6.40 } },
      { from: 'medo',        to: 'tottogawa',   trackType: 'double', hasCrossing: true,  runTimes: { local: 5.50, rapid: 3.65, express: 3.10, freight: 6.40 } },
      { from: 'tottogawa',   to: 'inahi',       trackType: 'double', hasCrossing: true,  runTimes: { local: 2.60, rapid: 1.83, express: 1.55, freight: 3.10 } },
      { from: 'inahi',       to: 'kashi',       trackType: 'double', hasCrossing: true,  runTimes: { local: 2.60, rapid: 1.83, express: 1.55, freight: 3.10 } },
      { from: 'kashi',       to: 'minamihikoe', trackType: 'double', hasCrossing: true,  runTimes: { local: 5.60, rapid: 3.65, express: 3.10, freight: 6.50 } },
      { from: 'minamihikoe', to: 'hikoe',       trackType: 'double', hasCrossing: true,  runTimes: { local: 2.60, rapid: 1.83, express: 1.55, freight: 3.10 } },
      { from: 'hikoe',       to: 'maibara',     trackType: 'double', hasCrossing: true,  runTimes: { local: 5.50, rapid: 4.57, express: 3.80, freight: 6.40 } },
    ],
  },
  tsuka: {
    id: 'tsuka',
    name: '津家支線',
    color: '#f97316',
    trainColor: '#059669',
    isBranchLine: true,
    defaultFleetGroup: 'branch_local',
    freightHaltEnabled: false,
    stations: [
      'kurie_branch', 'ashiyama', 'ishiyado', 'kurinishi', 'mikuma',
      'nanzuiguchi', 'konan', 'gigasho', 'ninga', 'shinninga', 'tsuka',
    ],
    segments: [
      // 全区間単線（純走行合計: local=37.50 + 9停4.5 = 42.0分）
      // 踏切安全確認対象: 栗江〜南瑞口 / 動物接触対象: 三隈〜足山・忍賀〜津家
      { from: 'kurie_branch', to: 'ashiyama',    trackType: 'single', hasCrossing: true,  tags: [],              runTimes: { local: 5.36, rapid: 4.50, freight: 6.50 } },
      { from: 'ashiyama',     to: 'ishiyado',    trackType: 'single', hasCrossing: true,  tags: ['animal_zone'], runTimes: { local: 5.36, rapid: 4.50, freight: 6.50 } },
      { from: 'ishiyado',     to: 'kurinishi',   trackType: 'single', hasCrossing: true,  tags: ['animal_zone'], runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'kurinishi',    to: 'mikuma',      trackType: 'single', hasCrossing: true,  tags: ['animal_zone'], runTimes: { local: 5.36, rapid: 4.50, freight: 6.50 } },
      { from: 'mikuma',       to: 'nanzuiguchi', trackType: 'single', hasCrossing: true,  tags: [],              runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'nanzuiguchi',  to: 'konan',       trackType: 'single', hasCrossing: false, tags: [],              runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'konan',        to: 'gigasho',     trackType: 'single', hasCrossing: false, tags: [],              runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'gigasho',      to: 'ninga',       trackType: 'single', hasCrossing: false, tags: [],              runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'ninga',        to: 'shinninga',   trackType: 'single', hasCrossing: false, tags: ['animal_zone'], runTimes: { local: 2.68, rapid: 2.25, freight: 3.25 } },
      { from: 'shinninga',    to: 'tsuka',       trackType: 'single', hasCrossing: false, tags: ['animal_zone'], runTimes: { local: 5.34, rapid: 4.50, freight: 6.50 } },
    ],
  },
};

const JUNCTIONS = [
  {
    id: 'kurie_tsuka_link',
    fromStation: 'kurie',
    toStation: 'ashiyama',
    fromLineId: 'main',
    toLineId: 'tsuka',
    // この連絡線が合流する単線区間（閉塞の共有先）
    sharedSegmentKey: 'tsuka:kurie_branch->ashiyama',
    bypassStation: 'kurie_branch',
    trackType: 'single',
    runTimes: { local: 5.36, rapid: 4.50, freight: 6.50 },
    warpSplitFrac: 0.486, // 栗江(支)〜足山間の合流点位置比（描画と同期）
    // 支障時のみ使用する接続線待機位置（分岐を出て本線の番線を空け、合流単線手前で1列車待機）
    waitBay: {
      capacity: 1,
      dir: 'down',          // 本線→支線方向のみ進入
      waitProg: 0.36,       // legProg比（uWarp=0.486の手前、対向列車の進路を支障しない位置）
    },
  },
];

const QUAD_CROSSOVERS = [
  {
    id: 'down_div_kawakami_e',
    dir: 'down',
    kind: 'diverge', // d_main -> d_loc
    stId: 'kawakami',
    x1Off: 18, y1Key: 'd_main',
    x2Off: 34, y2Key: 'd_loc',
    segKey: 'main:kawakami->koto',
    leftSt: 'kawakami', rightSt: 'koto',
    drawStatic: true,
  },
  {
    id: 'down_mrg_zehi_e',
    dir: 'down',
    kind: 'merge', // d_loc -> d_main
    stId: 'zehi',
    x1Off: 18, y1Key: 'd_loc',
    x2Off: 34, y2Key: 'd_main',
    segKey: 'main:zehi->honganji',
    leftSt: 'zehi', rightSt: 'honganji',
    drawStatic: true,
  },
  {
    id: 'down_div_kurie_w',
    dir: 'down',
    kind: 'diverge', // d_main -> d_loc (kurie west scissors)
    stId: 'kurie',
    x1Off: -34, y1Key: 'd_main',
    x2Off: -18, y2Key: 'd_loc',
    segKey: 'main:minamikurie->kurie',
    leftSt: 'minamikurie', rightSt: 'kurie',
    drawStatic: true,
  },
  {
    id: 'down_mrg_kurie_w',
    dir: 'down',
    kind: 'merge', // d_loc -> d_main (kurie west scissors)
    stId: 'kurie',
    x1Off: -34, y1Key: 'd_loc',
    x2Off: -18, y2Key: 'd_main',
    segKey: 'main:minamikurie->kurie',
    leftSt: 'minamikurie', rightSt: 'kurie',
    drawStatic: true,
  },
  {
    id: 'down_mrg_kurie_e',
    dir: 'down',
    kind: 'merge', // d_loc -> d_main (quadEnd)
    stId: 'kurie',
    x1Off: 12, y1Key: 'd_loc',
    x2Off: 24, y2Key: 'd_main',
    segKey: 'main:kurie->bato',
    leftSt: 'kurie', rightSt: 'bato',
    drawStatic: false,
  },
  {
    id: 'up_div_kurie_e',
    dir: 'up',
    kind: 'diverge', // u_main -> u_loc (quadEnd)
    stId: 'kurie',
    x1Off: 12, y1Key: 'u_loc',
    x2Off: 24, y2Key: 'u_main',
    segKey: 'main:kurie->bato',
    leftSt: 'kurie', rightSt: 'bato',
    drawStatic: false,
    approachZone: { fromSt: 'bato', toSt: 'kurie', minProg: 0.25, maxPlanProg: 0.5, sepProg: 0.87, leaderStId: 'kurie' },
  },
  {
    id: 'up_div_kurie_w',
    dir: 'up',
    kind: 'diverge', // u_main -> u_loc (kurie west: branch through-service)
    stId: 'kurie',
    x1Off: -34, y1Key: 'u_loc',
    x2Off: -18, y2Key: 'u_main',
    segKey: 'main:minamikurie->kurie',
    leftSt: 'minamikurie', rightSt: 'kurie',
    drawStatic: true,
    isThroughCrossover: true,
  },
  {
    id: 'up_mrg_minamikurie_e',
    dir: 'up',
    kind: 'merge', // u_loc -> u_main
    stId: 'minamikurie',
    x1Off: 18, y1Key: 'u_main',
    x2Off: 34, y2Key: 'u_loc',
    segKey: 'main:minamikurie->kurie',
    leftSt: 'minamikurie', rightSt: 'kurie',
    drawStatic: true,
  },
  {
    id: 'up_div_zehi_e',
    dir: 'up',
    kind: 'diverge', // u_main -> u_loc
    stId: 'zehi',
    x1Off: 18, y1Key: 'u_loc',
    x2Off: 34, y2Key: 'u_main',
    segKey: 'main:zehi->honganji',
    leftSt: 'zehi', rightSt: 'honganji',
    drawStatic: true,
  },
  {
    id: 'up_mrg_kawakami_w',
    dir: 'up',
    kind: 'merge', // u_loc -> u_main
    stId: 'kawakami',
    x1Off: -34, y1Key: 'u_main',
    x2Off: -18, y2Key: 'u_loc',
    segKey: 'main:rakujo->kawakami',
    leftSt: 'rakujo', rightSt: 'kawakami',
    drawStatic: true,
  },
];

const BOARD_CONFIG = {
  width: 812,
  height: 800,
  rightX: 792,
  leftMarginX: 48,
  defaultViewBox: [0, 0, 812, 800],
  zoomSize: [406, 400],
  panelDividers: [228, 420, 612],
  zones: [
    {
      id: 'zone_branch',
      kind: 'branch',
      yStart: 0,
      yEnd: 164,
      bracketTop: 14,
      bracketBottom: 150,
      labelChars: ['津', '家', '線'],
      labelStep: 22,
      labelFontSize: 14.5,
      gapHalf: 36,
    },
    {
      id: 'zone_main',
      kind: 'main',
      yStart: 164,
      yEnd: 800,
      bracketTop: 184,
      bracketBottom: 780,
      labelChars: ['本', '　', '線'],
      labelStep: 28,
      labelFontSize: 15.5,
      gapHalf: 48,
    },
  ],
  rows: [
    {
      id: 'row_tsuka',
      lineId: 'tsuka',
      stations: ['kurie_branch', 'ashiyama', 'ishiyado', 'kurinishi', 'mikuma', 'nanzuiguchi', 'konan', 'gigasho', 'ninga', 'shinninga', 'tsuka'],
      reversed: true,
      xStart: 736,
      xEnd: 78,
      yCenter: 72,
      trackKind: 'single',
      tracksY: { top: 54, mid: 72, bot: 90 },
      labelY: 132,
      hazardY: 28,
      hazardH: 88,
    },
    {
      id: 'row_main_1',
      lineId: 'main',
      stations: ['rakujo', 'kawakami', 'koto', 'zehi', 'honganji', 'segashima', 'minamikurie', 'kurie'],
      reversed: false,
      xStart: 74,
      xEnd: 694,
      yCenter: 244,
      trackKind: 'quad',
      tracksY: { d_freight: 184, d_main: 202, d_loc: 226, pocket: 244, u_loc: 262, u_main: 286, u_freight: 304 },
      labelY: 336,
      hazardY: 176,
      hazardH: 136,
      continueEast: true,
      continueToRow: 'row_main_2',
    },
    {
      id: 'row_main_2',
      lineId: 'main',
      stations: ['bato', 'seyama', 'mashu', 'ryuoguchi', 'kakuyokushi', 'medo', 'tottogawa'],
      reversed: false,
      xStart: 88,
      xEnd: 756,
      yCenter: 464,
      trackKind: 'double',
      tracksY: { d_freight: 394, d_side: 416, d_main: 442, mid: 464, u_main: 486, u_side: 512 },
      labelY: 558,
      hazardY: 384,
      hazardH: 138,
      continueWest: true,
      continueEast: true,
      continueToRow: 'row_main_3',
    },
    {
      id: 'row_main_3',
      lineId: 'main',
      stations: ['inahi', 'kashi', 'minamihikoe', 'hikoe', 'maibara'],
      reversed: false,
      xStart: 108,
      xEnd: 736,
      yCenter: 684,
      trackKind: 'double',
      tracksY: { d_side: 636, d_main: 662, mid: 684, u_main: 706, u_side: 732 },
      labelY: 778,
      hazardY: 622,
      hazardH: 116,
      continueWest: true,
      continueEast: false,
    },
  ],
};

const ROUTE_MAP_CONFIG = {
  width: 920,
  height: 298,
  ariaLabel: '江西エリア 旅客案内路線図',
  mainLineId: 'main',
  mainBadge: { label: '本線', x: 142, y: 138, w: 52, h: 20, fill: '#0f172a' },
  startX: 152,
  stepX: 37.5,
  rapidY: 178,
  localY: 204,
  stationNameStartY: 228,
  externalArrow: {
    x1: 114,
    polyPoints: [105, 116],
    textX: 100,
    lines: ['姫市・西朱石・', '未来川・忠州赤河 方面'],
  },
  branch: {
    lineId: 'tsuka',
    joinStationId: 'kurie',
    joinY: 152,
    y: 90,
    startX: 466,
    curveRadius: 26,
    badge: { label: '津家線', x: 282, y: 70, w: 60, h: 20 },
    note: { text: '全駅停車／一部列車は本線直通', x: 342, y: 106, fill: '#047857' },
    transferLabel: 'のりかえ',
    keyStations: ['nanzuiguchi', 'tsuka'],
  },
  emphasisStations: ['mashu'],
};

// 追加準備工事（駅・配線・車庫の属性化）:
// 複数車庫・夜間滞泊駅・貨物拠点を追加する入口。現行の江西指令では馬洲車庫1か所のみ登録。
const FACILITIES = [
  {
    id: 'mashu_depot',
    kind: 'depot', // 'depot' | 'overnight' | 'freight_hub'
    label: '馬洲車庫',
    stationId: 'mashu',
    lineId: 'main',
    capacity: Infinity,
    dirs: ['down', 'up'],
    allowedTypes: ['local', 'rapid'],
    dirOverrides: { up: { allowedTypes: ['local'] } },
    excludedTypes: ['express'],
    dwellMin: { enter: 1.4, exit: 1.5, exitLead: 2.0 },
    supportsOvernight: true,
    supportsFreight: false,
  },
];

registerScenarioPart('kosei', 'network', {
  STATION_TIERS,
  STATIONS_LIST,
  LINES,
  JUNCTIONS,
  QUAD_CROSSOVERS,
  FACILITIES,
  BOARD_CONFIG,
  routeMap: ROUTE_MAP_CONFIG,
});
})();
