/**
 * 【純數值與設定區】3 分鐘（180 秒）波次時間軸
 * 定義第幾秒出什麼搗蛋精靈、刷怪節奏、血量倍率以及特殊事件（圍城 / 菁英 / 魔王）。
 */

export const GAME_DURATION_SECONDS = 180;

export interface EnemyWeight {
  enemyId: string;
  weight: number;
}

export interface WavePhase {
  /** 此波次開始時間（秒） */
  startSec: number;
  /** 此波次結束時間（秒） */
  endSec: number;
  /** HUD 上顯示的階段名稱 */
  title: string;
  /** 刷怪間隔（毫秒） */
  spawnIntervalMs: number;
  /** 每次刷出的數量 */
  batchSize: number;
  /** 場上同屏最大怪物數上限（兼顧爽快與手機流暢度） */
  maxActive: number;
  /** 隨時間成長的血量倍率 */
  hpMultiplier: number;
  /** 抽怪權重表 */
  enemies: EnemyWeight[];
}

export interface TimedWaveEvent {
  /** 觸發時間（秒） */
  atSec: number;
  /** 事件類型：菁英降臨 / 圓形包圍 / 魔王駕到 */
  type: 'elite' | 'ring_swarm' | 'boss';
  enemyId: string;
  count: number;
  /** 畫面中央提示橫幅文字 */
  bannerText: string;
  /** 橫幅底色 */
  bannerColor: number;
}

export const WAVE_PHASES: WavePhase[] = [
  {
    startSec: 0,
    endSec: 30,
    title: '第 1 波・蘇打熱身派對',
    spawnIntervalMs: 1050,
    batchSize: 2,
    maxActive: 28,
    hpMultiplier: 1.0,
    enemies: [
      { enemyId: 'soda_slime', weight: 82 },
      { enemyId: 'marshmallow_ghost', weight: 18 },
    ],
  },
  {
    startSec: 30,
    endSec: 60,
    title: '第 2 波・輕飄幽靈潮',
    spawnIntervalMs: 880,
    batchSize: 3,
    maxActive: 44,
    hpMultiplier: 1.15,
    enemies: [
      { enemyId: 'soda_slime', weight: 45 },
      { enemyId: 'marshmallow_ghost', weight: 38 },
      { enemyId: 'cocoa_cookie', weight: 17 },
    ],
  },
  {
    startSec: 60,
    endSec: 90,
    title: '第 3 波・餅乾與蝙蝠夾擊',
    spawnIntervalMs: 760,
    batchSize: 3,
    maxActive: 60,
    hpMultiplier: 1.35,
    enemies: [
      { enemyId: 'soda_slime', weight: 22 },
      { enemyId: 'marshmallow_ghost', weight: 28 },
      { enemyId: 'cocoa_cookie', weight: 25 },
      { enemyId: 'berry_bat', weight: 25 },
    ],
  },
  {
    startSec: 90,
    endSec: 120,
    title: '第 4 波・甜點大暴走',
    spawnIntervalMs: 650,
    batchSize: 4,
    maxActive: 78,
    hpMultiplier: 1.6,
    enemies: [
      { enemyId: 'marshmallow_ghost', weight: 26 },
      { enemyId: 'cocoa_cookie', weight: 32 },
      { enemyId: 'berry_bat', weight: 42 },
    ],
  },
  {
    startSec: 120,
    endSec: 150,
    title: '第 5 波・糖霜狂潮',
    spawnIntervalMs: 560,
    batchSize: 5,
    maxActive: 96,
    hpMultiplier: 1.9,
    enemies: [
      { enemyId: 'soda_slime', weight: 16 },
      { enemyId: 'marshmallow_ghost', weight: 24 },
      { enemyId: 'cocoa_cookie', weight: 28 },
      { enemyId: 'berry_bat', weight: 32 },
    ],
  },
  {
    startSec: 150,
    endSec: 180,
    title: '最終波・皇家布丁國王駕到！',
    spawnIntervalMs: 780,
    batchSize: 3,
    maxActive: 82,
    hpMultiplier: 2.05,
    enemies: [
      { enemyId: 'soda_slime', weight: 35 },
      { enemyId: 'marshmallow_ghost', weight: 25 },
      { enemyId: 'cocoa_cookie', weight: 20 },
      { enemyId: 'berry_bat', weight: 20 },
    ],
  },
];

export const TIMED_EVENTS: TimedWaveEvent[] = [
  {
    atSec: 42,
    type: 'ring_swarm',
    enemyId: 'soda_slime',
    count: 12,
    bannerText: '🍮 蘇打史萊姆包圍網！',
    bannerColor: 0x4cc9f0,
  },
  {
    atSec: 65,
    type: 'elite',
    enemyId: 'caramel_pudding',
    count: 1,
    bannerText: '✨ 菁英出沒：焦糖大布丁！',
    bannerColor: 0xffb703,
  },
  {
    atSec: 105,
    type: 'elite',
    enemyId: 'caramel_pudding',
    count: 2,
    bannerText: '⚡ 雙倍焦糖大布丁來襲！',
    bannerColor: 0xfb8500,
  },
  {
    atSec: 128,
    type: 'ring_swarm',
    enemyId: 'berry_bat',
    count: 18,
    bannerText: '🦇 莓果蝙蝠糖狂歡圈！',
    bannerColor: 0x9d4edd,
  },
  {
    atSec: 150,
    type: 'boss',
    enemyId: 'pudding_king',
    count: 1,
    bannerText: '👑 警告！皇家布丁國王降臨！',
    bannerColor: 0xff4d6d,
  },
];

/** 依目前遊戲進行秒數取得對應波次設定 */
export function getCurrentWavePhase(elapsedSec: number): WavePhase {
  for (let i = WAVE_PHASES.length - 1; i >= 0; i--) {
    if (elapsedSec >= WAVE_PHASES[i].startSec) {
      return WAVE_PHASES[i];
    }
  }
  return WAVE_PHASES[0];
}

/** 依權重隨機抽出一種搗蛋精靈 ID */
export function pickWeightedEnemy(weights: EnemyWeight[]): string {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i].weight;
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i].weight;
    if (roll <= 0) return weights[i].enemyId;
  }
  return weights[0].enemyId;
}

/** 升到下一級所需的經驗值曲線（針對 3 分鐘快節奏最佳化） */
export function getExpRequiredForLevel(level: number): number {
  return Math.round(7 + (level - 1) * 6 + Math.pow(level - 1, 1.38) * 1.9);
}
