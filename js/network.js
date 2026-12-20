'use strict';

// ---------------------------------------------------------------------------
// NETWORK, STATION TIERS, TRACK LAYOUTS, JUNCTIONS & BOARD ROW CONFIGURATION
// ---------------------------------------------------------------------------
// 駅名・路線名は全て架空のものです

/**
 * 駅規模等級（混雑度上昇率・利用規模の基準）
 * 後から任意の等級を追加・調整できるデータ駆動構造
 */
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

/**
 * 駅マスターデータ（文字列IDベース・配線／停車種別／等級／折返し設備を宣言的管理）
 *
 * - stopClasses: 通常停車する種別ID（'local' は原則全駅停車、express/rapid 等を柔軟に設定可能）
 * - tier: STATION_TIERS のキー（'major' | 'standard' | 'unmanned'）
 * - layout:
 *     kind: 'quad' | 'double' | 'single'
 *     tracks: { down: [{ id, role, group? }], up: [{ id, role, group? }] }
 *       role: 'main' | 'local' | 'siding' | 'pass' | 'bay'
 *     turnback: { type: 'pocket' | 'depot', capacity, label, dirs, endBehavior? } | null
 *     crossovers: 渡り線描画メタデータ（任意）
 * - crowdTarget: 同一駅群（栗江の本線・支線など）で混雑を統合管理する際の代表駅ID
 */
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
    extraStopBoundary: { down: true },
    fleetPolicy: {
      mode: 'strict_turnback',
      minTurnbackMin: 3.0,
      rushTurnbackMin: 2.0,
    },
    layout: {
      kind: 'quad',
      quadEnd: true,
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
        capacity: Infinity,
        label: '車庫',
        dirs: ['down', 'up'],
        terminusAutoEnterDirs: ['down', 'up'],
        excludedTypes: ['express'],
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

const STATIONS_BY_ID = {};
STATIONS_LIST.forEach((st, idx) => {
  st.orderIdx = idx;
  STATIONS_BY_ID[st.id] = st;
});

function getStation(id) {
  return STATIONS_BY_ID[id] || null;
}

function getStationTier(stOrId) {
  const st = typeof stOrId === 'string' ? STATIONS_BY_ID[stOrId] : stOrId;
  return STATION_TIERS[(st && st.tier) || 'standard'] || STATION_TIERS.standard;
}

function getCrowdStationId(stId) {
  const st = STATIONS_BY_ID[stId];
  return (st && st.crowdTarget) ? st.crowdTarget : stId;
}

const CROWD_STATION_IDS = Object.freeze(STATIONS_LIST.filter(st => !st.crowdTarget).map(st => st.id));

function getCrowdStationIds() {
  return CROWD_STATION_IDS;
}

/**
 * 路線定義（区間ごとの純走行時分・線路種別・踏切有無を一元管理）
 *
 * 各区間の runTimes は「停車時分を含まない純走行時分（分）」として定義する。
 * - local / rapid: Ver.0.24 の標準所要時間（快速 54分 / 各停 83分(馬洲5分含) / 支線 42分）と互換
 * - express（特急）/ freight（貨物）: 将来導入用の標準プロファイルを併記（未記載時は speedFactor で自動フォールバック）
 */
const LINES = {
  main: {
    id: 'main',
    name: '江西本線',
    color: '#f97316',
    trainColor: '#0284c7',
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

/**
 * 路線間の連絡線・分岐定義（直通列車が路線を跨ぐ際に利用）
 * 将来、馬洲分岐・舞原分岐などを追加する場合はここにエントリを足すだけでよい
 */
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

// ---------------------------------------------------------------------------
// NETWORK GRAPH & SINGLE-TRACK BLOCK AUTO-BUILDER
// ---------------------------------------------------------------------------
const NETWORK = (() => {
  const segmentsByKey = {};
  const adj = {}; // stationId -> [{ segKey, from, to, dir, lineId, trackType, runTimes, junctionId?, sharedSegmentKey? }]
  const stationLinePos = {}; // stationId -> { lineId, index, cumLocalMin }
  const singleBlocks = []; // [{ id, lineId, leftSt, rightSt, segKeys: Set, stationIds: Set }]
  const singleBlockBySegKey = {};

  const addAdj = (from, edge) => {
    if (!adj[from]) adj[from] = [];
    adj[from].push(edge);
  };

  for (const line of Object.values(LINES)) {
    let cum = 0;
    line.stations.forEach((stId, i) => {
      stationLinePos[stId] = { lineId: line.id, index: i, cumLocalMin: cum };
      if (i < line.segments.length) {
        cum += (line.segments[i].runTimes.local || 3.0) + 0.5;
      }
    });

    line.segments.forEach((seg, segIdx) => {
      const segKey = `${line.id}:${seg.from}->${seg.to}`;
      const record = {
        key: segKey,
        lineId: line.id,
        segIdx,
        from: seg.from,
        to: seg.to,
        trackType: seg.trackType,
        hasCrossing: !!seg.hasCrossing,
        tags: Array.isArray(seg.tags) ? seg.tags : [],
        allowEvents: seg.allowEvents || null,
        excludeEvents: seg.excludeEvents || null,
        runTimes: seg.runTimes,
        isJunction: false,
      };
      segmentsByKey[segKey] = record;

      addAdj(seg.from, { ...record, dir: 'down', fromSt: seg.from, toSt: seg.to });
      addAdj(seg.to,   { ...record, dir: 'up',   fromSt: seg.to,   toSt: seg.from });
    });

    // 単線区間（trackType === 'single'）の閉塞ブロックを交換可能駅（canPass）から自動生成
    let blockStart = null;
    let blockSegs = [];
    let blockStations = [];
    for (let i = 0; i < line.segments.length; i++) {
      const seg = line.segments[i];
      const segKey = `${line.id}:${seg.from}->${seg.to}`;
      if (seg.trackType === 'single') {
        if (blockStart === null) {
          blockStart = seg.from;
          blockSegs = [];
          blockStations = [seg.from];
        }
        blockSegs.push(segKey);
        blockStations.push(seg.to);

        const toSt = STATIONS_BY_ID[seg.to];
        const isLast = (i === line.segments.length - 1) || (line.segments[i + 1].trackType !== 'single');
        if (isLast || (toSt && toSt.layout && toSt.layout.canPass)) {
          const blk = {
            id: `blk:${line.id}:${blockStart}-${seg.to}`,
            lineId: line.id,
            leftSt: blockStart,
            rightSt: seg.to,
            segKeys: new Set(blockSegs),
            stationIds: new Set(blockStations),
            entryNodesLeft: new Set([blockStart]),
            entryNodesRight: new Set([seg.to]),
          };
          singleBlocks.push(blk);
          for (const k of blockSegs) singleBlockBySegKey[k] = blk;
          blockStart = null;
        }
      } else {
        blockStart = null;
      }
    }
  }

  // 連絡線（JUNCTIONS）をグラフと単線閉塞共有へ登録
  for (const j of JUNCTIONS) {
    const segKey = `junc:${j.id}`;
    const record = {
      key: segKey,
      lineId: j.toLineId,
      fromLineId: j.fromLineId,
      toLineId: j.toLineId,
      from: j.fromStation,
      to: j.toStation,
      trackType: j.trackType,
      hasCrossing: false,
      runTimes: j.runTimes,
      isJunction: true,
      junctionId: j.id,
      sharedSegmentKey: j.sharedSegmentKey || null,
      bypassStation: j.bypassStation || null,
      waitBay: j.waitBay || null,
    };
    segmentsByKey[segKey] = record;

    addAdj(j.fromStation, { ...record, dir: 'down', fromSt: j.fromStation, toSt: j.toStation });
    addAdj(j.toStation,   { ...record, dir: 'up',   fromSt: j.toStation,   toSt: j.fromStation });

    if (j.sharedSegmentKey && singleBlockBySegKey[j.sharedSegmentKey]) {
      const blk = singleBlockBySegKey[j.sharedSegmentKey];
      blk.segKeys.add(segKey);
      if (j.bypassStation === blk.rightSt || j.toStation === blk.leftSt) {
        blk.entryNodesRight.add(j.fromStation);
      } else {
        blk.entryNodesLeft.add(j.fromStation);
      }
      singleBlockBySegKey[segKey] = blk;
    }
  }

  // 駅間の最短経路探索（任意の発着駅・経由指定・直通に対応・結果メモ化）
  const routeLegsCache = new Map();
  function findRouteLegs(startStId, endStId, viaStations = null) {
    const cacheKey = `${startStId}|${endStId}|${viaStations && viaStations.length > 0 ? viaStations.join(',') : ''}`;
    const cached = routeLegsCache.get(cacheKey);
    if (cached) return cached.slice();

    const waypoints = [startStId, ...(viaStations || []), endStId];
    const allLegs = [];
    for (let w = 0; w < waypoints.length - 1; w++) {
      const src = waypoints[w];
      const dst = waypoints[w + 1];
      if (src === dst) continue;

      const queue = [[src, []]];
      let qHead = 0;
      const visited = new Set([src]);
      let found = null;
      while (qHead < queue.length) {
        const [curr, path] = queue[qHead++];
        if (curr === dst) { found = path; break; }
        const edges = adj[curr] || [];
        for (const e of edges) {
          if (!visited.has(e.toSt)) {
            visited.add(e.toSt);
            queue.push([e.toSt, [...path, e]]);
          }
        }
      }
      if (!found) {
        throw new Error(`経路が見つかりません: ${src} -> ${dst}`);
      }
      allLegs.push(...found);
    }
    routeLegsCache.set(cacheKey, allLegs);
    return allLegs.slice();
  }

  // 路線上の2駅間の純走行＋標準停車時間（ダイヤ逆算・待避距離計算用）
  function getLinePositionMin(stId) {
    const info = stationLinePos[stId];
    return info ? info.cumLocalMin : 0;
  }

  function getSingleBlockForSeg(segKey) {
    return singleBlockBySegKey[segKey] || null;
  }

  function isTargetEligibleForEvent(targetObj, eventDef, simMin = null) {
    if (!targetObj || !eventDef) return false;
    if (Array.isArray(targetObj.excludeEvents) && targetObj.excludeEvents.includes(eventDef.id)) return false;
    if (Array.isArray(targetObj.allowEvents) && targetObj.allowEvents.length > 0 && !targetObj.allowEvents.includes(eventDef.id)) return false;
    const tags = Array.isArray(targetObj.tags) ? targetObj.tags : [];
    if (Array.isArray(eventDef.requiredTags) && eventDef.requiredTags.some(tag => !tags.includes(tag))) return false;
    if (Array.isArray(eventDef.excludedTags) && eventDef.excludedTags.some(tag => tags.includes(tag))) return false;
    if (typeof eventDef.targetFilter === 'function' && !eventDef.targetFilter(targetObj, simMin)) return false;
    return true;
  }

  const candidateStationCache = new Map();
  const candidateSegmentCache = new Map();
  const candidateMultiRangeCache = new Map();

  function getCandidateStationsForEvent(eventDef, simMin = null) {
    const canCache = !!(eventDef && eventDef.id && typeof eventDef.targetFilter !== 'function');
    if (canCache && candidateStationCache.has(eventDef.id)) {
      return candidateStationCache.get(eventDef.id);
    }
    const allowedLines = Array.isArray(eventDef.lineIds) ? new Set(eventDef.lineIds) : null;
    const out = STATIONS_LIST
      .filter(st => (!allowedLines || allowedLines.has(st.lineId)) && isTargetEligibleForEvent(st, eventDef, simMin))
      .map(st => st.id);
    if (canCache) candidateStationCache.set(eventDef.id, out);
    return out;
  }

  function getCandidateSegmentsForEvent(eventDef, simMin = null) {
    const canCache = !!(eventDef && eventDef.id && typeof eventDef.targetFilter !== 'function');
    if (canCache && candidateSegmentCache.has(eventDef.id)) {
      return candidateSegmentCache.get(eventDef.id);
    }
    const allowedLines = Array.isArray(eventDef.lineIds) ? eventDef.lineIds : Object.keys(LINES);
    const out = [];
    for (const lineId of allowedLines) {
      const line = LINES[lineId];
      if (!line) continue;
      for (const seg of line.segments) {
        const segObj = { ...seg, lineId, segKey: `${lineId}:${seg.from}->${seg.to}` };
        if (isTargetEligibleForEvent(segObj, eventDef, simMin)) {
          out.push(segObj);
        }
      }
    }
    if (canCache) candidateSegmentCache.set(eventDef.id, out);
    return out;
  }

  /**
   * 連続複数駅間（例: 大雨徐行の 3〜6駅間）の候補レンジを生成する
   * eventDef.multiRanges: [{ lineId, startSt, endSt }]
   */
  function getCandidateMultiRangesForEvent(eventDef) {
    if (eventDef && eventDef.id && candidateMultiRangeCache.has(eventDef.id)) {
      return candidateMultiRangeCache.get(eventDef.id);
    }
    const ranges = Array.isArray(eventDef.multiRanges) ? eventDef.multiRanges : [];
    const minSpan = eventDef.minSpanSegs || 3;
    const maxSpan = eventDef.maxSpanSegs || 6;
    const candidates = [];

    for (const r of ranges) {
      const line = LINES[r.lineId];
      if (!line) continue;
      const sIdx = line.stations.indexOf(r.startSt);
      const eIdx = line.stations.indexOf(r.endSt);
      if (sIdx < 0 || eIdx < 0) continue;
      const lo = Math.min(sIdx, eIdx);
      const hi = Math.max(sIdx, eIdx);
      const availSegs = hi - lo;
      if (availSegs < minSpan) continue;

      for (let span = minSpan; span <= Math.min(maxSpan, availSegs); span++) {
        for (let start = lo; start + span <= hi; start++) {
          const stationIds = line.stations.slice(start, start + span + 1);
          const segKeys = [];
          for (let k = start; k < start + span; k++) {
            const seg = line.segments[k];
            if (seg) segKeys.push(`${r.lineId}:${seg.from}->${seg.to}`);
          }
          candidates.push({
            lineId: r.lineId,
            fromSt: stationIds[0],
            toSt: stationIds[stationIds.length - 1],
            stationIds,
            segKeys,
          });
        }
      }
    }
    if (eventDef && eventDef.id) candidateMultiRangeCache.set(eventDef.id, candidates);
    return candidates;
  }

  function getEmergencyStations() {
    return STATIONS_LIST.filter(st => st.emergencyButton).map(st => st.id);
  }

  function getCrossingSegments(lineId = 'main') {
    const line = LINES[lineId];
    if (!line) return [];
    return line.segments
      .filter(s => s.hasCrossing)
      .map(s => ({ lineId, from: s.from, to: s.to, segKey: `${lineId}:${s.from}->${s.to}` }));
  }

  return {
    segmentsByKey,
    adj,
    stationLinePos,
    singleBlocks,
    singleBlockBySegKey,
    findRouteLegs,
    getLinePositionMin,
    getSingleBlockForSeg,
    isTargetEligibleForEvent,
    getCandidateStationsForEvent,
    getCandidateSegmentsForEvent,
    getCandidateMultiRangesForEvent,
    getEmergencyStations,
    getCrossingSegments,
  };
})();

/**
 * 複々線区間（洛条〜栗江）の渡り線マスター（描画・迂回経路判定・座標計算の共通ソース）
 */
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

// ---------------------------------------------------------------------------
// BOARD ROW LAYOUT CONFIGURATION (Single Source of Truth for Renderer)
// ---------------------------------------------------------------------------
const BOARD_CONFIG = {
  width: 812,
  height: 800,
  rightX: 792,
  leftMarginX: 48,
  defaultViewBox: [0, 0, 812, 800],
  zoomSize: [406, 400],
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
