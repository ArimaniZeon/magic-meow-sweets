import type Phaser from 'phaser';
import { WeaponConfig, getWeaponStats } from './weapons';

export type Language = 'en' | 'zh' | 'ja';

export const LANGUAGE_OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
];

export const GITHUB_URL = 'https://github.com/ArimaniZeon/magic-meow-sweets';

export const FONT_FAMILY =
  "'Noto Sans TC', 'Noto Sans JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'PingFang TC', 'Microsoft JhengHei', system-ui, sans-serif";

/**
 * 支援英文、繁體中文與日文混排的 Phaser Text 自動換行設定。
 * Phaser 預設 wordWrap 僅在空白處換行，導致無空白的中日文長句溢出框架；
 * 此函式透過 Canvas measureText 精準量測，兼顧英文單字完整與中日文逐字自動換行。
 */
export function createWordWrap(maxWidth: number): Phaser.Types.GameObjects.Text.TextWordWrap {
  const safeWidth = Math.max(40, Math.floor(maxWidth));
  return {
    width: safeWidth,
    callback: (text: string, textObject: Phaser.GameObjects.Text): string => {
      const ctx = textObject.context;
      const paragraphs = text.split(/\r?\n/);
      const lines: string[] = [];

      // 依空白、英文／數字單字（含附著標點）或單一 Unicode 字元（含 emoji 代理對）切分
      const tokenRegex =
        /[ \t]+|[(\[]?[A-Za-z0-9]+(?:['’./-][A-Za-z0-9]+)*[,.;:!?)\]]*|[\uD800-\uDBFF][\uDC00-\uDFFF]|./g;

      for (const paragraph of paragraphs) {
        if (paragraph.length === 0) {
          lines.push('');
          continue;
        }
        const tokens = paragraph.match(tokenRegex) ?? [];
        let current = '';

        for (const token of tokens) {
          if (current.length === 0 && /^[ \t]+$/.test(token)) {
            continue;
          }

          const candidate = current + token;
          if (ctx.measureText(candidate).width <= safeWidth) {
            current = candidate;
            continue;
          }

          if (current.length > 0) {
            lines.push(current.trimEnd());
            current = '';
            if (/^[ \t]+$/.test(token)) {
              continue;
            }
            if (ctx.measureText(token).width <= safeWidth) {
              current = token;
              continue;
            }
          }

          // 單一 token 本身就超過 safeWidth（例如極長英文單字），按完整字元強制拆行
          for (const ch of Array.from(token)) {
            const next = current + ch;
            if (current.length > 0 && ctx.measureText(next).width > safeWidth) {
              lines.push(current);
              current = ch;
            } else {
              current = next;
            }
          }
        }

        lines.push(current.trimEnd());
      }

      return lines.join('\n');
    },
  };
}

export interface WeaponText {
  name: string;
  tagline: string;
  starTips: string[];
}

interface LocaleBundle {
  htmlLang: string;
  docTitle: string;
  gameTitle: string;
  gameDesc: string;
  overviewHeading: string;
  gameOverview: string;
  startBtn: string;
  creditCreator: string;
  creditGithub: string;
  creditVersion: (version: string) => string;
  bossName: string;
  bossBarLabel: string;
  startBanner: string;
  magnetBanner: string;
  endVictoryBoss: string;
  endVictoryTime: string;
  endGameOver: string;
  endStats: (timeStr: string, level: number, kills: number) => string;
  playAgainBtn: string;
  upgradeTitle: (level: number) => string;
  upgradeSubtitle: string;
  instantHealLabel: string;
  pauseTitle: string;
  pauseSubManual: string;
  pauseSubAuto: string;
  summaryLine2: (speedPct: number, magnetPct: number, milkStar: number) => string;
  sectionHeader: (activeCount: number, passiveCount: number) => string;
  emptyOwned: string;
  scrollHint: string;
  resumeBtn: string;
  tagActive: string;
  tagPassive: string;
  maxedTip: string;
  nextStarLine: (nextStar: number, tip: string) => string;
  waveTitles: string[];
  eventBanners: string[];
  enemies: Record<string, string>;
  weapons: Record<string, WeaponText>;
}

const LOCALES: Record<Language, LocaleBundle> = {
  en: {
    htmlLang: 'en',
    docTitle: 'Magical Meow: Sweets Battle — 3-Min Magic Survival',
    gameTitle: 'Magical Meow: Sweets Battle',
    gameDesc:
      'Fend off mischievous sprites for 3 minutes and defeat the Royal Pudding King!\nDrag anywhere on the screen (or use WASD) to move freely—your magic aims and casts automatically! ✨',
    overviewHeading: 'Gameplay Overview',
    gameOverview:
      'A fast-paced, 3-minute horde-survival action game featuring adorable desserts and a magical cat-girl theme.\nDodge and weave using a one-handed floating joystick on mobile, or arrow keys / WASD on PC, while your weapons attack automatically.\nDefeat mischievous sprites to collect XP stars and level up. Pick from 3-choice upgrade cards to collect and star-up sweet magic weapons and passive boosts. Survive all 3 minutes or defeat the final boss, the Royal Pudding King, to clear the stage!',
    startBtn: 'Start Adventure ▶',
    creditCreator: 'Creator: ArimaniZeon',
    creditGithub: 'GitHub: https://github.com/ArimaniZeon/magic-meow-sweets',
    creditVersion: (version) => `Version: v${version}`,
    bossName: 'Royal Pudding King',
    bossBarLabel: '👑 Royal Pudding King',
    startBanner: '✨ Magic circle active! Survive for 3 minutes!',
    magnetBanner: '🧲 Sugar Magnet activated! Pulling all XP stars!',
    endVictoryBoss: '👑 Perfect Clear! King Defeated!',
    endVictoryTime: '✨ Sweet Victory! Survived 3 Minutes!',
    endGameOver: '🍮 Out of HP · Try Again!',
    endStats: (timeStr, level, kills) =>
      `⏱ Survival Time: ${timeStr}\n⭐ Level Reached: Lv.${level}\n🍬 Sprites Defeated: ${kills}`,
    playAgainBtn: 'Play Again ↻',
    upgradeTitle: (level) => `✨ Level Up! Lv.${level} ✨`,
    upgradeSubtitle: 'Pick a sweet magic upgrade',
    instantHealLabel: '♥ Instant Heal',
    pauseTitle: '⏸ Paused',
    pauseSubManual: 'Weapons & Skills Details · Press ✕ or X to Resume',
    pauseSubAuto: 'Auto-Paused · Press ✕ or X to Resume',
    summaryLine2: (speedPct, magnetPct, milkStar) =>
      `Speed ${speedPct}%  ·  Magnet ${magnetPct}%  ·  Regen ${milkStar > 0 ? `${milkStar}%/s` : 'None'}`,
    sectionHeader: (activeCount, passiveCount) =>
      `Owned Gear & Skills (Active ${activeCount} · Passive ${passiveCount})`,
    emptyOwned: 'No weapons or skills owned yet',
    scrollHint: '↕ Drag to scroll',
    resumeBtn: 'Resume ▶',
    tagActive: 'Active',
    tagPassive: 'Passive',
    maxedTip: '★ Max Star Level Reached!',
    nextStarLine: (nextStar, tip) => `Next (★${nextStar}): ${tip}`,
    waveTitles: [
      'Wave 1 · Soda Warm-Up Party',
      'Wave 2 · Floating Ghost Surge',
      'Wave 3 · Cookie & Bat Ambush',
      'Wave 4 · Dessert Stampede',
      'Wave 5 · Sugar Rush Frenzy',
      'Final Wave · Royal Pudding King Arrives!',
    ],
    eventBanners: [
      '🍮 Soda Slime Ring Ambush!',
      '✨ Elite Appears: Giant Caramel Pudding!',
      '⚡ Double Giant Caramel Puddings Incoming!',
      '🦇 Berry Bat Candy Swarm Ring!',
      '👑 Warning! The Royal Pudding King Descends!',
    ],
    enemies: {
      soda_slime: 'Soda Slime',
      marshmallow_ghost: 'Marshmallow Ghost',
      cocoa_cookie: 'Cocoa Cookie Golem',
      berry_bat: 'Berry Bat Candy',
      caramel_pudding: 'Giant Caramel Pudding',
      pudding_king: 'Royal Pudding King',
    },
    weapons: {
      star_wand: {
        name: 'Star Wand',
        tagline: 'Auto-tracks the nearest sprite',
        starTips: [
          'Fires cute homing star bolts',
          'Burst +1 · Damage ↑',
          'Fire Rate ↑ · Pierce +1',
          'Burst +1 · Damage ↑',
          '★MAX: 4-Star Volley Barrage',
        ],
      },
      macaron_orbit: {
        name: 'Macaron Shield',
        tagline: 'Sweet orbiting guards that knock back',
        starTips: [
          'Summons 2 orbiting macarons',
          'Macarons +1 · Damage ↑',
          'Spin Speed ↑ · Radius ↑',
          'Macarons +1 · Damage ↑',
          '★MAX: 6 Hyper-Spinning Macarons',
        ],
      },
      candy_boomerang: {
        name: 'Candy Boomerang',
        tagline: 'Pierces entire rows out and back',
        starTips: [
          'Throws a piercing giant lollipop',
          'Lollipops +1 · Size ↑',
          'Cooldown ↓ · Damage ↑',
          'Lollipops +1 · Size ↑',
          '★MAX: 4-Lollipop Candy Storm',
        ],
      },
      berry_nova: {
        name: 'Berry Bubble Nova',
        tagline: 'Wide pink knockback shockwave',
        starTips: [
          'Unleashes a strawberry shockwave',
          'Radius +20% · Damage ↑',
          'Cooldown ↓ · Stronger Knockback',
          'Radius +20% · Damage ↑',
          '★MAX: Double Supernova Wave',
        ],
      },
      popping_meteor: {
        name: 'Popping Meteor',
        tagline: 'Candy bombs drop for area blasts',
        starTips: [
          'Drops popping candy meteors',
          'Meteors +1 · Blast Radius ↑',
          'Big Damage ↑ · Cooldown ↓',
          'Meteors +1 · Blast Radius ↑',
          '★MAX: 4-Meteor Candy Rain',
        ],
      },
      caramel_spark: {
        name: 'Caramel Lightning',
        tagline: 'Instant high-voltage chain bounce',
        starTips: [
          'Zaps and chains across 3 sprites',
          'Chains +1 · Damage ↑',
          'Cooldown ↓ · Chains +1',
          'Chains +1 · Damage ↑',
          '★MAX: 8-Chain Caramel Thunder',
        ],
      },
      rolling_cookie: {
        name: 'Rolling Cookie',
        tagline: 'Crushes straight ahead with forced knockback',
        starTips: [
          'Rolls a giant cookie in your move direction',
          'Cookie Size ↑ · Crush Damage ↑',
          'Double Lanes · Cooldown ↓',
          'Cookie Size ↑ · Knockback ↑',
          '★MAX: Triple Giant Cookie Stampede',
        ],
      },
      marble_candy: {
        name: 'Ricochet Marble',
        tagline: 'Locks onto nearby foes and ricochets',
        starTips: [
          'Shoots a marble that bounces 2 times',
          'Bounces +1 · Damage ↑',
          'Bounces +1 · Cooldown ↓',
          'Marbles +1 · Bounces +1',
          '★MAX: Twin 6-Bounce Marbles',
        ],
      },
      pearl_bomb: {
        name: 'Exploding Pearl',
        tagline: 'Bursts in colorful AoE blasts on hit',
        starTips: [
          'Targets nearest foe and explodes on impact',
          'Pearls +1 · Blast Radius ↑',
          'Blast Damage ↑ · Cooldown ↓',
          'Pearls +1 · Blast Radius ↑',
          '★MAX: 4-Pearl Rainbow Blast',
        ],
      },
      sugar_magnet: {
        name: 'Sugar Magnet',
        tagline: 'Boosts star pickup range & move speed',
        starTips: [
          'Magnet +45% · Speed +8%',
          'Magnet +45% · Speed +8%',
          '★MAX: Arena-Wide Star Magnet',
        ],
      },
      orange_juice: {
        name: 'Orange Juice',
        tagline: 'Refreshing boost to movement speed',
        starTips: [
          'Move Speed +10%',
          'Move Speed +20% Total',
          'Move Speed +30% Total',
          'Move Speed +40% Total',
          '★MAX: Move Speed +50%',
        ],
      },
      fresh_milk: {
        name: 'Fresh Milk',
        tagline: 'Rich nourishment · restores HP every second',
        starTips: [
          'Restores 1% Max HP / sec',
          'Restores 2% Max HP / sec',
          '★MAX: Restores 3% Max HP / sec',
        ],
      },
      cream_heal: {
        name: 'Strawberry Cream Pie',
        tagline: 'Instantly restores 40% HP',
        starTips: ['Instantly restores 40% HP'],
      },
    },
  },

  zh: {
    htmlLang: 'zh-Hant',
    docTitle: '魔法喵喵甜點大作戰 — 3分鐘魔法生存',
    gameTitle: '魔法喵喵甜點大作戰',
    gameDesc:
      '三分鐘內抵擋搗蛋精靈，打敗皇家布丁國王！\n手指拖曳螢幕任意處（或鍵盤 WASD）自由移動，魔法會自動瞄準釋放 ✨',
    overviewHeading: '玩法特色概覽',
    gameOverview:
      '採用可愛甜點與魔法少女貓貓風格的 3 分鐘快節奏割草生存類動作遊戲。\n透過手機單手浮動搖桿或電腦方向鍵／WASD 走位閃避，武器自動施放攻擊。\n擊退搗蛋精靈吸取經驗星星升級，從三選一卡片收集並升星多種甜點魔法武器與被動強化，撐過 3 分鐘或擊敗最終 Boss「皇家布丁國王」即可通關。',
    startBtn: '開始冒險 ▶',
    creditCreator: '製作人：ArimaniZeon',
    creditGithub: 'GitHub：https://github.com/ArimaniZeon/magic-meow-sweets',
    creditVersion: (version) => `版本：v${version}`,
    bossName: '皇家布丁國王',
    bossBarLabel: '👑 皇家布丁國王',
    startBanner: '✨ 甜點魔法陣啟動！撐過 3 分鐘吧！',
    magnetBanner: '🧲 糖粉磁鐵發動！全場星星吸光光！',
    endVictoryBoss: '👑 完美通關！打倒國王！',
    endVictoryTime: '✨ 甜美勝利！撐滿 3 分鐘！',
    endGameOver: '🍮 體力耗盡・下次再戰！',
    endStats: (timeStr, level, kills) =>
      `⏱ 存活時間：${timeStr}\n⭐ 達成等級：Lv.${level}\n🍬 擊退搗蛋精靈：${kills} 隻`,
    playAgainBtn: '再玩一局 ↻',
    upgradeTitle: (level) => `✨ 升級 Lv.${level} ✨`,
    upgradeSubtitle: '挑選一項甜點魔法強化',
    instantHealLabel: '♥ 即時回復',
    pauseTitle: '⏸ 遊戲暫停',
    pauseSubManual: '武器與技能詳細情報・按 ✕ 或 X 鍵繼續遊戲',
    pauseSubAuto: '已自動暫停・按 ✕ 或 X 鍵返回繼續遊戲',
    summaryLine2: (speedPct, magnetPct, milkStar) =>
      `跑速 ${speedPct}%  ・  吸星範圍 ${magnetPct}%  ・  每秒回血 ${milkStar > 0 ? `${milkStar}%/秒` : '無'}`,
    sectionHeader: (activeCount, passiveCount) =>
      `持有武器與技能（主動 ${activeCount} ・ 被動 ${passiveCount}）`,
    emptyOwned: '目前尚未持有武器或技能',
    scrollHint: '↕ 上下拖曳捲動',
    resumeBtn: '繼續遊戲 ▶',
    tagActive: '主動',
    tagPassive: '被動',
    maxedTip: '★ 已達最高星級強化',
    nextStarLine: (nextStar, tip) => `下一星 (★${nextStar})：${tip}`,
    waveTitles: [
      '第 1 波・蘇打熱身派對',
      '第 2 波・輕飄幽靈潮',
      '第 3 波・餅乾與蝙蝠夾擊',
      '第 4 波・甜點大暴走',
      '第 5 波・糖霜狂潮',
      '最終波・皇家布丁國王駕到！',
    ],
    eventBanners: [
      '🍮 蘇打史萊姆包圍網！',
      '✨ 菁英出沒：焦糖大布丁！',
      '⚡ 雙倍焦糖大布丁來襲！',
      '🦇 莓果蝙蝠糖狂歡圈！',
      '👑 警告！皇家布丁國王降臨！',
    ],
    enemies: {
      soda_slime: '蘇打史萊姆',
      marshmallow_ghost: '棉花糖幽靈',
      cocoa_cookie: '可可餅乾怪',
      berry_bat: '莓果蝙蝠糖',
      caramel_pudding: '焦糖大布丁',
      pudding_king: '皇家布丁國王',
    },
    weapons: {
      star_wand: {
        name: '星星魔杖',
        tagline: '自動追蹤最近精靈',
        starTips: [
          '發射軟萌星星魔彈',
          '連發 +1・傷害 ↑',
          '攻速 ↑・穿透 +1',
          '連發 +1・傷害 ↑',
          '★滿星：四連星光齊射',
        ],
      },
      macaron_orbit: {
        name: '馬卡龍護盾',
        tagline: '甜美護衛環繞擊退',
        starTips: [
          '召喚 2 顆環繞馬卡龍',
          '馬卡龍 +1・傷害 ↑',
          '轉速 ↑・半徑擴大',
          '馬卡龍 +1・傷害 ↑',
          '★滿星：6 顆極速甜點圈',
        ],
      },
      candy_boomerang: {
        name: '迴旋棒棒糖',
        tagline: '來回貫穿整排敵人',
        starTips: [
          '丟出貫穿巨型棒棒糖',
          '棒棒糖 +1・尺寸 ↑',
          '冷卻 ↓・傷害 ↑',
          '棒棒糖 +1・尺寸 ↑',
          '★滿星：4 支巨糖風暴',
        ],
      },
      berry_nova: {
        name: '草莓泡泡波',
        tagline: '大範圍粉紅擊退波',
        starTips: [
          '釋放周身草莓衝擊波',
          '範圍 +20%・傷害 ↑',
          '冷卻 ↓・強效擊退',
          '範圍 +20%・傷害 ↑',
          '★滿星：雙重超新星波',
        ],
      },
      popping_meteor: {
        name: '跳跳糖流星',
        tagline: '天降糖果範圍爆破',
        starTips: [
          '降下跳跳糖果炸彈',
          '流星 +1・爆破擴大',
          '傷害大幅 ↑・冷卻 ↓',
          '流星 +1・爆破擴大',
          '★滿星：4 連糖果流星雨',
        ],
      },
      caramel_spark: {
        name: '焦糖閃電鏈',
        tagline: '瞬間高壓連鎖彈跳',
        starTips: [
          '電擊並連鎖 3 隻精靈',
          '連鎖 +1・傷害 ↑',
          '冷卻 ↓・連鎖 +1',
          '連鎖 +1・傷害 ↑',
          '★滿星：8 連焦糖天雷',
        ],
      },
      rolling_cookie: {
        name: '滾滾曲奇',
        tagline: '直線衝擊碾壓並強制擊退',
        starTips: [
          '朝移動方向滾出巨型曲奇',
          '曲奇加大・碾壓傷害 ↑',
          '雙列曲奇齊滾・冷卻 ↓',
          '曲奇加大・強制擊退威力 ↑',
          '★滿星：三列巨型曲奇壓境',
        ],
      },
      marble_candy: {
        name: '彈珠波子糖',
        tagline: '鎖定近敵並多次來回反彈',
        starTips: [
          '射出可反彈 2 次的波子糖',
          '反彈 +1 次・傷害 ↑',
          '反彈 +1 次・冷卻 ↓',
          '波子糖 +1 粒・反彈 +1 次',
          '★滿星：雙彈珠 6 連反彈',
        ],
      },
      pearl_bomb: {
        name: '爆炸珍珠糖',
        tagline: '觸敵繽紛自爆造成範圍傷害',
        starTips: [
          '射向最近敵人並觸敵自爆',
          '珍珠糖 +1 粒・爆炸擴大',
          '爆破威力 ↑・冷卻 ↓',
          '珍珠糖 +1 粒・爆炸擴大',
          '★滿星：4 連繽紛珍珠大爆炸',
        ],
      },
      sugar_magnet: {
        name: '糖粉磁鐵',
        tagline: '吸星範圍與跑速提升',
        starTips: [
          '吸星 +45%・跑速 +8%',
          '吸星 +45%・跑速 +8%',
          '★滿星：全場吸星達人',
        ],
      },
      orange_juice: {
        name: '橙汁',
        tagline: '香甜提神・大幅提升移動步速',
        starTips: [
          '移動步速 +10%',
          '移動步速累計 +20%',
          '移動步速累計 +30%',
          '移動步速累計 +40%',
          '★滿星：移動步速 +50%',
        ],
      },
      fresh_milk: {
        name: '牛奶',
        tagline: '香濃滋養・每秒定時回復體力',
        starTips: [
          '每秒回復 1% 最大血量',
          '每秒回復 2% 最大血量',
          '★滿星：每秒回復 3% 最大血量',
        ],
      },
      cream_heal: {
        name: '草莓奶油派',
        tagline: '回復 40% 體力並加速',
        starTips: ['立刻回復 40% 生命值'],
      },
    },
  },

  ja: {
    htmlLang: 'ja',
    docTitle: '魔法にゃんにゃんスイーツ大作戦 — 3分間魔法サバイバル',
    gameTitle: '魔法にゃんにゃんスイーツ大作戦',
    gameDesc:
      '3分間いたずら妖精たちを撃退して、ロイヤルプリンキングを倒そう！\n画面の好きな場所をドラッグ（またはキーボードの WASD）で自由に移動。魔法は自動で狙って発動するよ ✨',
    overviewHeading: 'ゲームの特徴',
    gameOverview:
      'かわいいスイーツと魔法少女にゃんこがテーマの、3分間ハイスピード爽快サバイバルアクションゲーム。\nスマホでは片手のフローティングジョイスティック、PCでは方向キー／WASDで華麗に回避しながら、武器のオート攻撃で敵をなぎ倒そう。\nいたずら妖精を倒して経験値スターを集めてレベルアップ！3択カードから多彩なスイーツ魔法武器やパッシブ強化を集めて星ランクを上げ、3分間生き残るかラスボス「ロイヤルプリンキング」を撃破すればクリア！',
    startBtn: '冒険スタート ▶',
    creditCreator: '制作者：ArimaniZeon',
    creditGithub: 'GitHub：https://github.com/ArimaniZeon/magic-meow-sweets',
    creditVersion: (version) => `バージョン：v${version}`,
    bossName: 'ロイヤルプリンキング',
    bossBarLabel: '👑 ロイヤルプリンキング',
    startBanner: '✨ スイーツ魔法陣発動！3分間生き残ろう！',
    magnetBanner: '🧲 シュガーマグネット発動！経験値スターを一気に吸収！',
    endVictoryBoss: '👑 完全クリア！キング撃破！',
    endVictoryTime: '✨ スイート勝利！3分間生存！',
    endGameOver: '🍮 体力ゼロ・また挑戦しよう！',
    endStats: (timeStr, level, kills) =>
      `⏱ 生存時間：${timeStr}\n⭐ 到達レベル：Lv.${level}\n🍬 撃退した妖精：${kills} 体`,
    playAgainBtn: 'もう一度遊ぶ ↻',
    upgradeTitle: (level) => `✨ レベルアップ Lv.${level} ✨`,
    upgradeSubtitle: 'スイーツ魔法の強化を1つ選ぼう',
    instantHealLabel: '♥ 即時回復',
    pauseTitle: '⏸ 一時停止',
    pauseSubManual: '武器・スキル詳細・✕ または X キーで再開',
    pauseSubAuto: '自動一時停止・✕ または X キーで再開',
    summaryLine2: (speedPct, magnetPct, milkStar) =>
      `移動速度 ${speedPct}%  ・  吸引範囲 ${magnetPct}%  ・  毎秒回復 ${milkStar > 0 ? `${milkStar}%/秒` : 'なし'}`,
    sectionHeader: (activeCount, passiveCount) =>
      `所持武器・スキル（攻撃 ${activeCount} ・ 強化 ${passiveCount}）`,
    emptyOwned: '所持している武器・スキルはありません',
    scrollHint: '↕ ドラッグでスクロール',
    resumeBtn: 'ゲームに戻る ▶',
    tagActive: '攻撃',
    tagPassive: '強化',
    maxedTip: '★ 最大星ランク到達！',
    nextStarLine: (nextStar, tip) => `次ランク (★${nextStar})：${tip}`,
    waveTitles: [
      'ウェーブ 1・ソーダウォームアップ',
      'ウェーブ 2・ふわふわゴーストの波',
      'ウェーブ 3・クッキー＆バット挟撃',
      'ウェーブ 4・スイーツ大暴走',
      'ウェーブ 5・シュガーラッシュ',
      '最終ウェーブ・ロイヤルプリンキング降臨！',
    ],
    eventBanners: [
      '🍮 ソーダスライム包囲網！',
      '✨ エリート出現：ビッグキャラメルプリン！',
      '⚡ ダブル・ビッグキャラメルプリン襲来！',
      '🦇 ベリーバットキャンディ包囲襲来！',
      '👑 警告！ロイヤルプリンキング降臨！',
    ],
    enemies: {
      soda_slime: 'ソーダスライム',
      marshmallow_ghost: 'マシュマロゴースト',
      cocoa_cookie: 'ココアクッキー怪人',
      berry_bat: 'ベリーバットキャンディ',
      caramel_pudding: 'ビッグキャラメルプリン',
      pudding_king: 'ロイヤルプリンキング',
    },
    weapons: {
      star_wand: {
        name: 'スターワンド',
        tagline: '最も近い妖精を自動追尾',
        starTips: [
          'かわいい追尾スター弾を発射',
          '連射 +1・ダメージ ↑',
          '攻撃速度 ↑・貫通 +1',
          '連射 +1・ダメージ ↑',
          '★MAX：4連スターライト斉射',
        ],
      },
      macaron_orbit: {
        name: 'マカロンシールド',
        tagline: '周囲を回転して敵をノックバック',
        starTips: [
          '回転マカロンを2個召喚',
          'マカロン +1・ダメージ ↑',
          '回転速度 ↑・半径拡大',
          'マカロン +1・ダメージ ↑',
          '★MAX：6連高速スイーツリング',
        ],
      },
      candy_boomerang: {
        name: 'ブーメランロリポップ',
        tagline: '往復で敵の列を一気に貫通',
        starTips: [
          '貫通する巨大ロリポップを投げる',
          '本数 +1・サイズ ↑',
          'クールタイム ↓・ダメージ ↑',
          '本数 +1・サイズ ↑',
          '★MAX：4本巨大ロリポップ嵐',
        ],
      },
      berry_nova: {
        name: 'ベリーバブルノヴァ',
        tagline: '広範囲ピンク衝撃波で吹き飛ばす',
        starTips: [
          '周囲へイチゴ衝撃波を放つ',
          '範囲 +20%・ダメージ ↑',
          'クールタイム ↓・ノックバック強化',
          '範囲 +20%・ダメージ ↑',
          '★MAX：ダブルスーパーノヴァ',
        ],
      },
      popping_meteor: {
        name: 'パチパチ流星',
        tagline: '空から降るキャンディ範囲爆破',
        starTips: [
          'パチパチキャンディ爆弾を降らせる',
          '流星 +1・爆破範囲拡大',
          'ダメージ大幅 ↑・クールタイム ↓',
          '流星 +1・爆破範囲拡大',
          '★MAX：4連キャンディ流星群',
        ],
      },
      caramel_spark: {
        name: 'キャラメルサンダー',
        tagline: '瞬間高圧で敵の間を連鎖電撃',
        starTips: [
          '妖精3体に連鎖する電撃を放つ',
          '連鎖 +1・ダメージ ↑',
          'クールタイム ↓・連鎖 +1',
          '連鎖 +1・ダメージ ↑',
          '★MAX：8連鎖キャラメル天雷',
        ],
      },
      rolling_cookie: {
        name: 'ローリングクッキー',
        tagline: '進行方向へ直進し強制ノックバック',
        starTips: [
          '移動方向へ巨大クッキーを転がす',
          'サイズ ↑・踏み潰しダメージ ↑',
          '2列同時発射・クールタイム ↓',
          'サイズ ↑・強制ノックバック ↑',
          '★MAX：3列巨大クッキー大行進',
        ],
      },
      marble_candy: {
        name: 'ラムネビー玉糖',
        tagline: '近くの敵を狙い何度も跳ね返る',
        starTips: [
          '2回バウンドするビー玉糖を発射',
          'バウンド +1回・ダメージ ↑',
          'バウンド +1回・クールタイム ↓',
          '弾数 +1・バウンド +1回',
          '★MAX：ツイン6連続バウンド',
        ],
      },
      pearl_bomb: {
        name: '爆裂パール糖',
        tagline: '命中時にカラフルな範囲大爆発',
        starTips: [
          '最寄りの敵を狙い命中時に自爆',
          '弾数 +1・爆発範囲拡大',
          '爆破威力 ↑・クールタイム ↓',
          '弾数 +1・爆発範囲拡大',
          '★MAX：4連カラフルパール大爆発',
        ],
      },
      sugar_magnet: {
        name: 'シュガーマグネット',
        tagline: 'スター吸引範囲と移動速度アップ',
        starTips: [
          '吸引範囲 +45%・移動速度 +8%',
          '吸引範囲 +45%・移動速度 +8%',
          '★MAX：フィールド全体マグネット',
        ],
      },
      orange_juice: {
        name: 'オレンジジュース',
        tagline: '爽やかチャージで移動速度大幅UP',
        starTips: [
          '移動速度 +10%',
          '移動速度 合計 +20%',
          '移動速度 合計 +30%',
          '移動速度 合計 +40%',
          '★MAX：移動速度 +50%',
        ],
      },
      fresh_milk: {
        name: 'フレッシュミルク',
        tagline: '濃厚栄養・毎秒HPを自動回復',
        starTips: [
          '毎秒 最大HPの 1% 回復',
          '毎秒 最大HPの 2% 回復',
          '★MAX：毎秒 最大HPの 3% 回復',
        ],
      },
      cream_heal: {
        name: 'イチゴクリームパイ',
        tagline: 'HPを40%即時回復',
        starTips: ['HPを40%即時回復する'],
      },
    },
  },
};

/** 預設語言為英文 */
let currentLang: Language = 'en';

export function getLanguage(): Language {
  return currentLang;
}

export function setLanguage(lang: Language): void {
  currentLang = lang;
  const bundle = LOCALES[lang];
  if (typeof document !== 'undefined') {
    document.title = bundle.docTitle;
    document.documentElement.lang = bundle.htmlLang;
  }
}

export function t(): LocaleBundle {
  return LOCALES[currentLang];
}

export function getWeaponText(weapon: WeaponConfig): WeaponText {
  const localized = LOCALES[currentLang].weapons[weapon.id];
  if (localized) return localized;
  return {
    name: weapon.name,
    tagline: weapon.tagline,
    starTips: weapon.starTips,
  };
}

export function getWeaponStarTip(weapon: WeaponConfig, starIndexZeroBased: number): string {
  const text = getWeaponText(weapon);
  const idx = Math.max(0, Math.min(starIndexZeroBased, text.starTips.length - 1));
  return text.starTips[idx] ?? text.tagline;
}

export function getWaveTitle(phaseIndex: number, fallback: string): string {
  return LOCALES[currentLang].waveTitles[phaseIndex] ?? fallback;
}

export function getEventBannerText(eventIndex: number, fallback: string): string {
  return LOCALES[currentLang].eventBanners[eventIndex] ?? fallback;
}

export function formatWeaponDetailedStats(
  weapon: WeaponConfig,
  star: number,
  playerMaxHp: number,
): string {
  const s = Math.max(1, Math.min(star, weapon.maxStars));
  const stats = getWeaponStats(weapon, s);
  const cdSec = (stats.cooldownMs / 1000).toFixed(2);
  const sizePct = Math.round(stats.areaScale * 100);
  const orbitMul = (1 + (s - 1) * 0.14).toFixed(2);

  if (currentLang === 'en') {
    switch (weapon.pattern) {
      case 'homing_bolt':
        return `DMG ${stats.damage} · CD ${cdSec}s · Shots ${stats.count} · Pierce ${stats.pierce} · Range ${stats.range}`;
      case 'orbit_shield':
        return `DMG ${stats.damage} · Count ${stats.count} · Radius ${stats.range} · Spin ×${orbitMul} · KB ${stats.knockback}`;
      case 'boomerang':
        return `DMG ${stats.damage} (2-way) · CD ${cdSec}s · Count ${stats.count} · Inf. Pierce · Size ${sizePct}%`;
      case 'nova_ring':
        return `DMG ${stats.damage} · CD ${cdSec}s · Waves ${stats.count} · Radius ${stats.range} · KB ${stats.knockback}`;
      case 'mortar_bomb':
        return `DMG ${stats.damage} · CD ${cdSec}s · Count ${stats.count} · Blast ${stats.range} · KB ${stats.knockback}`;
      case 'chain_spark':
        return `DMG ${stats.damage} · CD ${cdSec}s · Chains ${stats.count} · Range ${stats.range}`;
      case 'rolling_line':
        return `DMG ${stats.damage} · CD ${cdSec}s · Lanes ${stats.count} · Size ${sizePct}% · Force KB ${stats.knockback}`;
      case 'ricochet_marble':
        return `DMG ${stats.damage} · CD ${cdSec}s · Count ${stats.count} · Bounces ${stats.pierce} · Range ${stats.range}`;
      case 'explode_pearl':
        return `DMG ${stats.damage} · CD ${cdSec}s · Count ${stats.count} · Blast ${stats.range} · KB ${stats.knockback}`;
      case 'passive_magnet': {
        const radius = Math.round(92 * (1 + s * 0.45));
        return `Magnet +${s * 45}% (${radius}px) · Move Speed +${s * 8}%`;
      }
      case 'passive_speed':
        return `Move Speed +${s * 10}%`;
      case 'passive_regen': {
        const healPerSec = Math.max(1, Math.round(playerMaxHp * s * 0.01));
        return `Restores ${s}% Max HP/s (+${healPerSec} HP/s)`;
      }
      default:
        return getWeaponText(weapon).tagline;
    }
  }

  if (currentLang === 'ja') {
    switch (weapon.pattern) {
      case 'homing_bolt':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}連射 ・ 貫通 ${stats.pierce} ・ 射程 ${stats.range}`;
      case 'orbit_shield':
        return `攻撃 ${stats.damage} ・ ${stats.count}個 ・ 半径 ${stats.range} ・ 回転 ×${orbitMul} ・ 吹飛 ${stats.knockback}`;
      case 'boomerang':
        return `攻撃 ${stats.damage} (往復) ・ 間隔 ${cdSec}秒 ・ ${stats.count}本 ・ 無限貫通 ・ 大きさ ${sizePct}%`;
      case 'nova_ring':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}段波 ・ 半径 ${stats.range} ・ 吹飛 ${stats.knockback}`;
      case 'mortar_bomb':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}個 ・ 爆破半径 ${stats.range} ・ 吹飛 ${stats.knockback}`;
      case 'chain_spark':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}連鎖 ・ 射程 ${stats.range}`;
      case 'rolling_line':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}列 ・ 大きさ ${sizePct}% ・ 強制吹飛 ${stats.knockback}`;
      case 'ricochet_marble':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}粒 ・ 反射 ${stats.pierce}回 ・ 射程 ${stats.range}`;
      case 'explode_pearl':
        return `攻撃 ${stats.damage} ・ 間隔 ${cdSec}秒 ・ ${stats.count}粒 ・ 爆破半径 ${stats.range} ・ 吹飛 ${stats.knockback}`;
      case 'passive_magnet': {
        const radius = Math.round(92 * (1 + s * 0.45));
        return `吸引範囲 +${s * 45}% (${radius}px) ・ 移動速度 +${s * 8}%`;
      }
      case 'passive_speed':
        return `移動速度 +${s * 10}%`;
      case 'passive_regen': {
        const healPerSec = Math.max(1, Math.round(playerMaxHp * s * 0.01));
        return `毎秒 最大HPの${s}%回復 (+${healPerSec} HP/秒)`;
      }
      default:
        return getWeaponText(weapon).tagline;
    }
  }

  // Traditional Chinese (zh)
  switch (weapon.pattern) {
    case 'homing_bolt':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ 連發 ${stats.count} 發 ・ 穿透 ${stats.pierce} ・ 射程 ${stats.range}`;
    case 'orbit_shield':
      return `傷害 ${stats.damage} ・ 數量 ${stats.count} 顆 ・ 半徑 ${stats.range} ・ 轉速 ×${orbitMul} ・ 擊退 ${stats.knockback}`;
    case 'boomerang':
      return `傷害 ${stats.damage} (來回) ・ 冷卻 ${cdSec}秒 ・ 數量 ${stats.count} 支 ・ 無限穿透 ・ 尺寸 ${sizePct}%`;
    case 'nova_ring':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ ${stats.count} 段波 ・ 半徑 ${stats.range} ・ 擊退 ${stats.knockback}`;
    case 'mortar_bomb':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ 數量 ${stats.count} 顆 ・ 爆破半徑 ${stats.range} ・ 擊退 ${stats.knockback}`;
    case 'chain_spark':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ 連鎖 ${stats.count} 隻 ・ 射程 ${stats.range}`;
    case 'rolling_line':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ ${stats.count} 列 ・ 尺寸 ${sizePct}% ・ 強制擊退 ${stats.knockback}`;
    case 'ricochet_marble':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ 數量 ${stats.count} 粒 ・ 反彈 ${stats.pierce} 次 ・ 射程 ${stats.range}`;
    case 'explode_pearl':
      return `傷害 ${stats.damage} ・ 冷卻 ${cdSec}秒 ・ 數量 ${stats.count} 粒 ・ 爆破半徑 ${stats.range} ・ 擊退 ${stats.knockback}`;
    case 'passive_magnet': {
      const radius = Math.round(92 * (1 + s * 0.45));
      return `吸星範圍 +${s * 45}% (${radius}px) ・ 移動步速 +${s * 8}%`;
    }
    case 'passive_speed':
      return `移動步速 +${s * 10}%`;
    case 'passive_regen': {
      const healPerSec = Math.max(1, Math.round(playerMaxHp * s * 0.01));
      return `每秒回復 ${s}% 最大體力 (+${healPerSec} HP/秒)`;
    }
    default:
      return getWeaponText(weapon).tagline;
  }
}
