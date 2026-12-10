/**
 * 【純數值與設定區】搗蛋精靈清單
 * 日後想增加新怪物、調整血量/跑速/大小/經驗值，只改這裡即可。
 */

export type EnemyBehavior = 'chase' | 'weave' | 'tank' | 'boss_dash';

export interface EnemyConfig {
  id: string;
  name: string;
  /** 對應 TextureGen 的貼圖 key */
  textureKey: string;
  /** 基礎血量 */
  hp: number;
  /** 移動速度（px/s） */
  speed: number;
  /** 碰撞半徑（px） */
  radius: number;
  /** 繪製縮放比例 */
  scale: number;
  /** 接觸主角時造成的傷害 */
  contactDamage: number;
  /** 擊敗後掉落的經驗值 */
  exp: number;
  /** 擊退抗性（0 = 正常擊退，0.8 = 幾乎推不動） */
  knockbackResist: number;
  /** 移動行為模式 */
  behavior: EnemyBehavior;
  /** 死亡特效粒子主色 */
  tintColor: number;
  /** 是否為菁英怪（掉落大星與道具） */
  isElite?: boolean;
  /** 是否為最終魔王 */
  isBoss?: boolean;
}

export const ENEMIES: EnemyConfig[] = [
  {
    id: 'soda_slime',
    name: '蘇打史萊姆',
    textureKey: 'enemy_soda_slime',
    hp: 22,
    speed: 68,
    radius: 15,
    scale: 0.92,
    contactDamage: 8,
    exp: 2,
    knockbackResist: 0,
    behavior: 'chase',
    tintColor: 0x7bdff2,
  },
  {
    id: 'marshmallow_ghost',
    name: '棉花糖幽靈',
    textureKey: 'enemy_marshmallow_ghost',
    hp: 18,
    speed: 102,
    radius: 14,
    scale: 0.92,
    contactDamage: 9,
    exp: 3,
    knockbackResist: 0.05,
    behavior: 'weave',
    tintColor: 0xf7e1ff,
  },
  {
    id: 'cocoa_cookie',
    name: '可可餅乾怪',
    textureKey: 'enemy_cocoa_cookie',
    hp: 64,
    speed: 55,
    radius: 19,
    scale: 1.05,
    contactDamage: 13,
    exp: 5,
    knockbackResist: 0.45,
    behavior: 'tank',
    tintColor: 0xd4a373,
  },
  {
    id: 'berry_bat',
    name: '莓果蝙蝠糖',
    textureKey: 'enemy_berry_bat',
    hp: 30,
    speed: 122,
    radius: 14,
    scale: 0.9,
    contactDamage: 10,
    exp: 4,
    knockbackResist: 0.1,
    behavior: 'weave',
    tintColor: 0xc77dff,
  },
  {
    id: 'caramel_pudding',
    name: '焦糖大布丁',
    textureKey: 'enemy_caramel_pudding',
    hp: 300,
    speed: 66,
    radius: 29,
    scale: 1.25,
    contactDamage: 18,
    exp: 24,
    knockbackResist: 0.72,
    behavior: 'tank',
    tintColor: 0xffd166,
    isElite: true,
  },
  {
    id: 'pudding_king',
    name: '皇家布丁國王',
    textureKey: 'enemy_pudding_king',
    hp: 1650,
    speed: 78,
    radius: 42,
    scale: 1.55,
    contactDamage: 24,
    exp: 80,
    knockbackResist: 0.92,
    behavior: 'boss_dash',
    tintColor: 0xffbe0b,
    isBoss: true,
  },
];

export const ENEMY_MAP: Record<string, EnemyConfig> = Object.fromEntries(
  ENEMIES.map((e) => [e.id, e]),
);
