/**
 * 【純數值與設定區】武器與強化清單
 * 日後新增武器或調整數值、冷卻、星級成長，只需要修改此檔案。
 */

export type WeaponPattern =
  | 'homing_bolt'     // 自動鎖定最近敵人的星星魔彈
  | 'orbit_shield'    // 環繞主角旋轉的馬卡龍護盾
  | 'boomerang'       // 貫穿往返的迴旋棒棒糖
  | 'nova_ring'       // 週期性向外擴散的草莓衝擊波
  | 'mortar_bomb'     // 鎖定敵群落下的跳跳糖流星爆破
  | 'chain_spark'     // 在敵人之間彈跳的焦糖閃電鏈
  | 'rolling_line'    // 朝移動方向直線滾動碾壓＋強制擊退的滾滾曲奇
  | 'ricochet_marble' // 命中目標後多次來回反彈的彈珠波子糖
  | 'explode_pearl'   // 分別鎖定最近複數目標並觸敵繽紛自爆的爆炸珍珠糖
  | 'passive_magnet'  // 被動強化：吸星磁場與跑速
  | 'passive_speed'   // 被動強化：橙汁（每星 +10% 移動速度，最高 +50%）
  | 'passive_regen'   // 被動強化：牛奶（每星每秒回復 1% 血量，最高 3%/秒）
  | 'instant_heal';   // 即時道具：回血奶油派（滿星保底或危急時可選）

export interface WeaponConfig {
  id: string;
  name: string;
  /** 卡片上顯示的極簡說明 */
  tagline: string;
  /** 升星時的簡短預覽文字（索引對應 1~maxStars 星，0 為初次獲得） */
  starTips: string[];
  /** 對應 TextureGen 的圖示 key */
  iconKey: string;
  /** 對應 TextureGen 的投射物 key（被動或即時類可省略） */
  projectileKey?: string;
  /** 主題代表色（十六進位） */
  accentColor: number;
  /** 最高星級（預設 5 星） */
  maxStars: number;
  pattern: WeaponPattern;
  /** 是否為開局自帶武器 */
  starter?: boolean;
  /** 基礎傷害 */
  damage: number;
  /** 每升一星增加的傷害倍率（相對於基礎傷害） */
  damageGrowth: number;
  /** 基礎冷卻時間（毫秒） */
  cooldownMs: number;
  /** 每升一星的冷卻縮減係數（例如 0.90 代表每星縮短 10%） */
  cooldownScalePerStar: number;
  /** 投射物移動速度（px/s）或旋轉角速度（rad/s） */
  speed: number;
  /** 作用半徑 / 射程（px） */
  range: number;
  /** 每一星對應的投射物/連鎖數量（長度 = maxStars） */
  countByStar: number[];
  /** 穿透次數（0 代表命中即消失，99 代表無限穿透） */
  pierce: number;
  /** 每升一星額外增加的穿透數 */
  piercePerStar?: number;
  /** 擊退力道 */
  knockback: number;
  /** 投射物/範圍基礎縮放 */
  areaScale: number;
  /** 每升一星增加的範圍縮放 */
  areaGrowth: number;
}

export const WEAPONS: WeaponConfig[] = [
  {
    id: 'star_wand',
    name: '星星魔杖',
    tagline: '自動追蹤最近精靈',
    starTips: [
      '發射軟萌星星魔彈',
      '連發 +1・傷害 ↑',
      '攻速 ↑・穿透 +1',
      '連發 +1・傷害 ↑',
      '★滿星：四連星光齊射',
    ],
    iconKey: 'icon_star_wand',
    projectileKey: 'proj_star',
    accentColor: 0xffd166,
    maxStars: 5,
    pattern: 'homing_bolt',
    starter: true,
    damage: 16,
    damageGrowth: 0.28,
    cooldownMs: 740,
    cooldownScalePerStar: 0.9,
    speed: 440,
    range: 430,
    countByStar: [1, 2, 2, 3, 4],
    pierce: 1,
    piercePerStar: 0.5,
    knockback: 95,
    areaScale: 1.0,
    areaGrowth: 0.08,
  },
  {
    id: 'macaron_orbit',
    name: '馬卡龍護盾',
    tagline: '甜美護衛環繞擊退',
    starTips: [
      '召喚 2 顆環繞馬卡龍',
      '馬卡龍 +1・傷害 ↑',
      '轉速 ↑・半徑擴大',
      '馬卡龍 +1・傷害 ↑',
      '★滿星：6 顆極速甜點圈',
    ],
    iconKey: 'icon_macaron_orbit',
    projectileKey: 'proj_macaron',
    accentColor: 0xff8fab,
    maxStars: 5,
    pattern: 'orbit_shield',
    damage: 14,
    damageGrowth: 0.26,
    cooldownMs: 120,
    cooldownScalePerStar: 1.0,
    speed: 2.9, // rad/s
    range: 84,  // orbit radius
    countByStar: [2, 3, 4, 5, 6],
    pierce: 99,
    knockback: 140,
    areaScale: 1.0,
    areaGrowth: 0.1,
  },
  {
    id: 'candy_boomerang',
    name: '迴旋棒棒糖',
    tagline: '來回貫穿整排敵人',
    starTips: [
      '丟出貫穿巨型棒棒糖',
      '棒棒糖 +1・尺寸 ↑',
      '冷卻 ↓・傷害 ↑',
      '棒棒糖 +1・尺寸 ↑',
      '★滿星：4 支巨糖風暴',
    ],
    iconKey: 'icon_candy_boomerang',
    projectileKey: 'proj_boomerang',
    accentColor: 0xff6b9d,
    maxStars: 5,
    pattern: 'boomerang',
    damage: 24,
    damageGrowth: 0.3,
    cooldownMs: 1650,
    cooldownScalePerStar: 0.9,
    speed: 370,
    range: 260,
    countByStar: [1, 2, 2, 3, 4],
    pierce: 99,
    knockback: 110,
    areaScale: 1.0,
    areaGrowth: 0.12,
  },
  {
    id: 'berry_nova',
    name: '草莓泡泡波',
    tagline: '大範圍粉紅擊退波',
    starTips: [
      '釋放周身草莓衝擊波',
      '範圍 +20%・傷害 ↑',
      '冷卻 ↓・強效擊退',
      '範圍 +20%・傷害 ↑',
      '★滿星：雙重超新星波',
    ],
    iconKey: 'icon_berry_nova',
    projectileKey: 'proj_nova',
    accentColor: 0xff70a6,
    maxStars: 5,
    pattern: 'nova_ring',
    damage: 20,
    damageGrowth: 0.32,
    cooldownMs: 2400,
    cooldownScalePerStar: 0.88,
    speed: 320,
    range: 128,
    countByStar: [1, 1, 1, 1, 2],
    pierce: 99,
    knockback: 220,
    areaScale: 1.0,
    areaGrowth: 0.18,
  },
  {
    id: 'popping_meteor',
    name: '跳跳糖流星',
    tagline: '天降糖果範圍爆破',
    starTips: [
      '降下跳跳糖果炸彈',
      '流星 +1・爆破擴大',
      '傷害大幅 ↑・冷卻 ↓',
      '流星 +1・爆破擴大',
      '★滿星：4 連糖果流星雨',
    ],
    iconKey: 'icon_popping_meteor',
    projectileKey: 'proj_meteor',
    accentColor: 0xc77dff,
    maxStars: 5,
    pattern: 'mortar_bomb',
    damage: 38,
    damageGrowth: 0.34,
    cooldownMs: 2500,
    cooldownScalePerStar: 0.89,
    speed: 480,
    range: 92, // blast radius
    countByStar: [1, 2, 2, 3, 4],
    pierce: 99,
    knockback: 185,
    areaScale: 1.0,
    areaGrowth: 0.14,
  },
  {
    id: 'caramel_spark',
    name: '焦糖閃電鏈',
    tagline: '瞬間高壓連鎖彈跳',
    starTips: [
      '電擊並連鎖 3 隻精靈',
      '連鎖 +1・傷害 ↑',
      '冷卻 ↓・連鎖 +1',
      '連鎖 +1・傷害 ↑',
      '★滿星：8 連焦糖天雷',
    ],
    iconKey: 'icon_caramel_spark',
    projectileKey: 'proj_spark',
    accentColor: 0xffbe0b,
    maxStars: 5,
    pattern: 'chain_spark',
    damage: 26,
    damageGrowth: 0.3,
    cooldownMs: 1450,
    cooldownScalePerStar: 0.88,
    speed: 0,
    range: 340,
    countByStar: [3, 4, 5, 6, 8],
    pierce: 1,
    knockback: 60,
    areaScale: 1.0,
    areaGrowth: 0.1,
  },
  {
    id: 'rolling_cookie',
    name: '滾滾曲奇',
    tagline: '直線衝擊碾壓並強制擊退',
    starTips: [
      '朝移動方向滾出巨型曲奇',
      '曲奇加大・碾壓傷害 ↑',
      '雙列曲奇齊滾・冷卻 ↓',
      '曲奇加大・強制擊退威力 ↑',
      '★滿星：三列巨型曲奇壓境',
    ],
    iconKey: 'icon_rolling_cookie',
    projectileKey: 'proj_cookie',
    accentColor: 0xe09f3e,
    maxStars: 5,
    pattern: 'rolling_line',
    damage: 34,
    damageGrowth: 0.32,
    cooldownMs: 2150,
    cooldownScalePerStar: 0.9,
    speed: 335,
    range: 0, // 滾出畫面即消失
    countByStar: [1, 1, 2, 2, 3],
    pierce: 99,
    knockback: 265,
    areaScale: 1.0,
    areaGrowth: 0.14,
  },
  {
    id: 'marble_candy',
    name: '彈珠波子糖',
    tagline: '鎖定近敵並多次來回反彈',
    starTips: [
      '射出可反彈 2 次的波子糖',
      '反彈 +1 次・傷害 ↑',
      '反彈 +1 次・冷卻 ↓',
      '波子糖 +1 粒・反彈 +1 次',
      '★滿星：雙彈珠 6 連反彈',
    ],
    iconKey: 'icon_marble_candy',
    projectileKey: 'proj_marble',
    accentColor: 0x4cc9f0,
    maxStars: 5,
    pattern: 'ricochet_marble',
    damage: 17,
    damageGrowth: 0.28,
    cooldownMs: 1200,
    cooldownScalePerStar: 0.9,
    speed: 520,
    range: 420,
    countByStar: [1, 1, 1, 2, 2],
    pierce: 2, // 作為反彈次數：★1~★5 分別為 2 / 3 / 4 / 5 / 6 次反彈
    piercePerStar: 1,
    knockback: 72,
    areaScale: 1.0,
    areaGrowth: 0.06,
  },
  {
    id: 'pearl_bomb',
    name: '爆炸珍珠糖',
    tagline: '觸敵繽紛自爆造成範圍傷害',
    starTips: [
      '射向最近敵人並觸敵自爆',
      '珍珠糖 +1 粒・爆炸擴大',
      '爆破威力 ↑・冷卻 ↓',
      '珍珠糖 +1 粒・爆炸擴大',
      '★滿星：4 連繽紛珍珠大爆炸',
    ],
    iconKey: 'icon_pearl_bomb',
    projectileKey: 'proj_pearl',
    accentColor: 0xff5d8f,
    maxStars: 5,
    pattern: 'explode_pearl',
    damage: 28,
    damageGrowth: 0.34,
    cooldownMs: 1850,
    cooldownScalePerStar: 0.9,
    speed: 470,
    range: 76, // 爆炸半徑（隨星級擴張至 108px）
    countByStar: [1, 2, 2, 3, 4],
    pierce: 1,
    knockback: 150,
    areaScale: 1.0,
    areaGrowth: 0.16,
  },
  {
    id: 'sugar_magnet',
    name: '糖粉磁鐵',
    tagline: '吸星範圍與跑速提升',
    starTips: [
      '吸星 +45%・跑速 +8%',
      '吸星 +45%・跑速 +8%',
      '★滿星：全場吸星達人',
    ],
    iconKey: 'icon_sugar_magnet',
    accentColor: 0x72efdd,
    maxStars: 3,
    pattern: 'passive_magnet',
    damage: 0,
    damageGrowth: 0,
    cooldownMs: 0,
    cooldownScalePerStar: 1,
    speed: 0,
    range: 0,
    countByStar: [1, 2, 3],
    pierce: 0,
    knockback: 0,
    areaScale: 1,
    areaGrowth: 0,
  },
  {
    id: 'orange_juice',
    name: '橙汁',
    tagline: '香甜提神・大幅提升移動步速',
    starTips: [
      '移動步速 +10%',
      '移動步速累計 +20%',
      '移動步速累計 +30%',
      '移動步速累計 +40%',
      '★滿星：移動步速 +50%',
    ],
    iconKey: 'icon_orange_juice',
    accentColor: 0xff9f1c,
    maxStars: 5,
    pattern: 'passive_speed',
    damage: 0,
    damageGrowth: 0,
    cooldownMs: 0,
    cooldownScalePerStar: 1,
    speed: 0,
    range: 0,
    countByStar: [10, 20, 30, 40, 50],
    pierce: 0,
    knockback: 0,
    areaScale: 1,
    areaGrowth: 0,
  },
  {
    id: 'fresh_milk',
    name: '牛奶',
    tagline: '香濃滋養・每秒定時回復體力',
    starTips: [
      '每秒回復 1% 最大血量',
      '每秒回復 2% 最大血量',
      '★滿星：每秒回復 3% 最大血量',
    ],
    iconKey: 'icon_fresh_milk',
    accentColor: 0x74c0fc,
    maxStars: 3,
    pattern: 'passive_regen',
    damage: 0,
    damageGrowth: 0,
    cooldownMs: 1000,
    cooldownScalePerStar: 1,
    speed: 0,
    range: 0,
    countByStar: [1, 2, 3],
    pierce: 0,
    knockback: 0,
    areaScale: 1,
    areaGrowth: 0,
  },
  {
    id: 'cream_heal',
    name: '草莓奶油派',
    tagline: '回復 40% 體力並加速',
    starTips: ['立刻回復 40% 生命值'],
    iconKey: 'icon_cream_heal',
    accentColor: 0xff99c8,
    maxStars: 99, // 可重複選取作為保底或救急
    pattern: 'instant_heal',
    damage: 0,
    damageGrowth: 0,
    cooldownMs: 0,
    cooldownScalePerStar: 1,
    speed: 0,
    range: 0,
    countByStar: [1],
    pierce: 0,
    knockback: 0,
    areaScale: 1,
    areaGrowth: 0,
  },
];

export const WEAPON_MAP: Record<string, WeaponConfig> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
);

/** 依目前星級計算武器的實際戰鬥數值 */
export function getWeaponStats(weapon: WeaponConfig, star: number) {
  const s = Math.max(1, Math.min(star, weapon.maxStars));
  const idx = Math.min(s - 1, weapon.countByStar.length - 1);
  return {
    damage: Math.round(weapon.damage * (1 + (s - 1) * weapon.damageGrowth)),
    cooldownMs: Math.round(weapon.cooldownMs * Math.pow(weapon.cooldownScalePerStar, s - 1)),
    count: weapon.countByStar[idx] ?? 1,
    pierce: weapon.pierce + Math.floor((s - 1) * (weapon.piercePerStar ?? 0)),
    areaScale: weapon.areaScale + (s - 1) * weapon.areaGrowth,
    range: Math.round(weapon.range * (1 + (s - 1) * weapon.areaGrowth * 0.65)),
    knockback: weapon.knockback,
    speed: weapon.speed * (weapon.pattern === 'orbit_shield' ? 1 + (s - 1) * 0.14 : 1),
  };
}
