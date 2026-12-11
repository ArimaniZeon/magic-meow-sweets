import Phaser from 'phaser';
import { ENEMIES, ENEMY_MAP, EnemyConfig } from '../data/enemies';
import { WEAPONS, WEAPON_MAP, WeaponConfig, getWeaponStats } from '../data/weapons';
import {
  FONT_FAMILY,
  GITHUB_URL,
  LANGUAGE_OPTIONS,
  Language,
  createWordWrap,
  getEventBannerText,
  getLanguage,
  getWaveTitle,
  getWeaponStarTip,
  setLanguage,
  t,
} from '../data/i18n';
import {
  GAME_DURATION_SECONDS,
  TIMED_EVENTS,
  TimedWaveEvent,
  WAVE_PHASES,
  getCurrentWavePhase,
  getExpRequiredForLevel,
  pickWeightedEnemy,
} from '../data/waves';
import { APP_VERSION } from '../data/version';
import { PlayerCatRig } from '../entities/PlayerCatRig';
import { ObjectPool, PoolManager, Poolable } from '../systems/PoolManager';
import { SoundSynth } from '../systems/SoundSynth';
import { TextureGen } from '../systems/TextureGen';
import { FloatingJoystick } from '../ui/FloatingJoystick';
import { PauseModal } from '../ui/PauseModal';
import { UpgradeChoice, UpgradeModal } from '../ui/UpgradeModal';
import { getTextResolution, getViewportMetrics } from '../ui/displayMetrics';

type GameState = 'title' | 'playing' | 'paused' | 'upgrading' | 'dying' | 'victory' | 'gameover';

interface EnemyEntity extends Poolable {
  uid: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  config: EnemyConfig;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  knockVx: number;
  knockVy: number;
  flashMs: number;
  wobblePhase: number;
  dashCooldownMs: number;
  dashActiveMs: number;
  dashVx: number;
  dashVy: number;
  hitStamps: Record<string, number>;
}

interface ProjectileEntity extends Poolable {
  sprite: Phaser.GameObjects.Image;
  pattern:
    | 'homing_bolt'
    | 'boomerang'
    | 'mortar_bomb'
    | 'rolling_line'
    | 'ricochet_marble'
    | 'explode_pearl';
  weaponId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  knockback: number;
  radius: number;
  lifeMs: number;
  maxLifeMs: number;
  pierceLeft: number;
  spinSpeed: number;
  returning: boolean;
  targetX: number;
  targetY: number;
  blastRadius: number;
  hitIds: Set<number>;
  lastHitUid: number;
  forceKnockback: boolean;
}

interface PickupEntity extends Poolable {
  sprite: Phaser.GameObjects.Image;
  kind: 'exp' | 'magnet' | 'cake';
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
  bobPhase: number;
}

interface ParticleEntity extends Poolable {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
  startScale: number;
}

interface DamageTextEntity extends Poolable {
  text: Phaser.GameObjects.Text;
  x: number;
  y: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface ActiveNova {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  maxRadius: number;
  elapsedMs: number;
  durationMs: number;
  damage: number;
  knockback: number;
  hitIds: Set<number>;
}

interface LightningArc {
  points: { x: number; y: number }[];
  lifeMs: number;
  maxLifeMs: number;
}

interface ExplosionRing {
  x: number;
  y: number;
  maxRadius: number;
  lifeMs: number;
  maxLifeMs: number;
  color: number;
}

/**
 * 遊戲主迴圈場景
 * 負責串接數值資料、防卡頓物件池、程式美術、合成音效、浮動搖桿與三選一升級卡片。
 */
export class GameScene extends Phaser.Scene {
  private readonly pools = new PoolManager();
  private readonly soundSynth = new SoundSynth();

  private enemyPool!: ObjectPool<EnemyEntity>;
  private projectilePool!: ObjectPool<ProjectileEntity>;
  private pickupPool!: ObjectPool<PickupEntity>;
  private particlePool!: ObjectPool<ParticleEntity>;
  private damageTextPool!: ObjectPool<DamageTextEntity>;

  private joystick!: FloatingJoystick;
  private upgradeModal!: UpgradeModal;
  private pauseModal!: PauseModal;
  private pauseReason: 'manual' | 'auto' = 'manual';

  // 背景與特效圖層
  private bgTile!: Phaser.GameObjects.TileSprite;
  private fxGraphics!: Phaser.GameObjects.Graphics;

  // 主角相關（三頭身可動魔法少女貓貓）
  private playerCat!: PlayerCatRig;
  private playerHpBg!: Phaser.GameObjects.Graphics;
  private playerHpFill!: Phaser.GameObjects.Graphics;
  private playerX = 0;
  private playerY = 0;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerBaseSpeed = 195;
  private playerFacingX = 1;
  private playerFacingY = 0;
  private playerCardinalX = 1;
  private playerCardinalY = 0;
  private playerInvulnMs = 0;
  private dyingTimerMs = 0;
  private milkRegenTimerMs = 0;

  // 進度與戰鬥狀態
  private state: GameState = 'title';
  private elapsedSec = 0;
  private spawnTimerMs = 0;
  private triggeredEventIndices = new Set<number>();
  private level = 1;
  private exp = 0;
  private expRequired = 7;
  private kills = 0;
  private bossDefeated = false;
  private nextEnemyUid = 1;
  private simTimeMs = 0;

  // 武器狀態
  private weaponStars: Record<string, number> = {};
  private weaponCooldowns: Record<string, number> = {};
  private orbitSprites: Phaser.GameObjects.Image[] = [];
  private orbitAngle = 0;
  private activeNovas: ActiveNova[] = [];
  private delayedNovaTimers: { remainMs: number; star: number }[] = [];
  private lightningArcs: LightningArc[] = [];
  private explosionRings: ExplosionRing[] = [];
  private activeBoss: EnemyEntity | null = null;

  // 鍵盤相容控制（方便電腦測試與遊玩）
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  // HUD 物件
  private hudContainer!: Phaser.GameObjects.Container;
  private expBarBg!: Phaser.GameObjects.Graphics;
  private expBarFill!: Phaser.GameObjects.Graphics;
  private levelBadgeBtn!: Phaser.GameObjects.Container;
  private levelBadgeBg!: Phaser.GameObjects.Graphics;
  private levelBadgeText!: Phaser.GameObjects.Text;
  private levelBadgeHint!: Phaser.GameObjects.Text;
  private lastLevelBadgeText = '';
  private timerText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Container;
  private muteLabel!: Phaser.GameObjects.Text;
  private weaponTrayContainer!: Phaser.GameObjects.Container;
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Graphics;
  private bossBarLabel!: Phaser.GameObjects.Text;
  private bannerContainer!: Phaser.GameObjects.Container;
  private bannerBg!: Phaser.GameObjects.Graphics;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerTimerMs = 0;

  // 標題與結算覆蓋層
  private overlayContainer: Phaser.GameObjects.Container | null = null;

  // 瀏覽器可見度／切出／關螢幕即時暫停監聽
  private onVisibilityChange: (() => void) | null = null;
  private onPageHide: (() => void) | null = null;
  private onWindowBlur: (() => void) | null = null;
  private onPauseShortcutKey: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    TextureGen.preloadExternalOverrides(this);
  }

  create(): void {
    setLanguage(getLanguage());
    TextureGen.generateAll(this);

    const metrics = getViewportMetrics(this);
    this.cameras.main.setSize(metrics.canvasWidth, metrics.canvasHeight);
    this.cameras.main.setZoom(metrics.dpr);

    // 1. 無限捲動草地背景
    this.bgTile = this.add
      .tileSprite(0, 0, metrics.width + 256, metrics.height + 256, 'bg_tile')
      .setScrollFactor(0)
      .setOrigin(0.5)
      .setDepth(0);
    this.bgTile.setPosition(metrics.canvasWidth / 2, metrics.canvasHeight / 2);

    // 2. 特效繪製層（閃電鏈、流星預警圈）
    this.fxGraphics = this.add.graphics().setDepth(350);

    // 3. 初始化防卡頓物件池
    this.initPools();

    // 4. 建立三頭身魔法少女貓貓主角
    this.playerCat = new PlayerCatRig(this, 0, 0, 0.86, 220);
    this.playerHpBg = this.add.graphics().setDepth(260);
    this.playerHpFill = this.add.graphics().setDepth(261);

    // 5. 預先建立最多 6 顆馬卡龍護盾精靈（零動態配置）
    this.orbitSprites = [];
    for (let i = 0; i < 6; i++) {
      const sp = this.add.image(0, 0, 'proj_macaron').setScale(0.75).setDepth(240).setVisible(false);
      this.orbitSprites.push(sp);
    }

    // 6. 攝影機平滑跟隨主角
    this.cameras.main.startFollow(this.playerCat.container, true, 0.14, 0.14);

    // 7. 浮動搖桿 + 升級視窗 + 暫停情報視窗 + 鍵盤控制
    this.joystick = new FloatingJoystick(this);
    this.upgradeModal = new UpgradeModal(this);
    this.pauseModal = new PauseModal(this);
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as Record<
        'W' | 'A' | 'S' | 'D',
        Phaser.Input.Keyboard.Key
      >;
    }

    // 8. 頂部 HUD
    this.createHud();
    this.layoutHud();

    // 9. 監聽螢幕旋轉、視窗縮放、關閉螢幕／切換畫面即時暫停
    this.scale.on('resize', this.handleResize, this);
    this.registerLifecyclePauseHandlers();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupLifecycleHandlers, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupLifecycleHandlers, this);

    // 10. 顯示可愛開場標題
    this.resetWorldState();
    this.showTitleOverlay();
  }

  private initPools(): void {
    this.enemyPool = this.pools.register<EnemyEntity>(
      'enemies',
      new ObjectPool<EnemyEntity>({
        initialSize: 110,
        maxSize: 160,
        factory: () => ({
          active: false,
          uid: 0,
          sprite: this.add.image(0, 0, 'enemy_soda_slime').setDepth(200).setVisible(false),
          shadow: this.add.image(0, 0, 'shadow_blob').setDepth(150).setVisible(false),
          config: ENEMIES[0],
          x: 0,
          y: 0,
          hp: 1,
          maxHp: 1,
          knockVx: 0,
          knockVy: 0,
          flashMs: 0,
          wobblePhase: 0,
          dashCooldownMs: 0,
          dashActiveMs: 0,
          dashVx: 0,
          dashVy: 0,
          hitStamps: {},
        }),
        onReset: (e) => {
          e.uid = this.nextEnemyUid++;
          e.knockVx = 0;
          e.knockVy = 0;
          e.flashMs = 0;
          e.wobblePhase = Math.random() * Math.PI * 2;
          e.dashCooldownMs = 3400;
          e.dashActiveMs = 0;
          e.dashVx = 0;
          e.dashVy = 0;
          for (const k in e.hitStamps) delete e.hitStamps[k];
          e.sprite.clearTint().setAlpha(1).setVisible(true);
          e.shadow.setVisible(true);
        },
        onRelease: (e) => {
          e.sprite.setVisible(false).clearTint();
          e.shadow.setVisible(false);
        },
      }),
    );

    this.projectilePool = this.pools.register<ProjectileEntity>(
      'projectiles',
      new ObjectPool<ProjectileEntity>({
        initialSize: 90,
        maxSize: 180,
        factory: () => ({
          active: false,
          sprite: this.add.image(0, 0, 'proj_star').setDepth(250).setVisible(false),
          pattern: 'homing_bolt',
          weaponId: 'star_wand',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          damage: 10,
          knockback: 80,
          radius: 14,
          lifeMs: 0,
          maxLifeMs: 1200,
          pierceLeft: 1,
          spinSpeed: 0,
          returning: false,
          targetX: 0,
          targetY: 0,
          blastRadius: 0,
          hitIds: new Set<number>(),
          lastHitUid: -1,
          forceKnockback: false,
        }),
        onReset: (p) => {
          p.lifeMs = 0;
          p.returning = false;
          p.hitIds.clear();
          p.lastHitUid = -1;
          p.forceKnockback = false;
          p.sprite.setAlpha(1).setRotation(0).clearTint().setVisible(true);
        },
        onRelease: (p) => {
          p.sprite.setVisible(false);
          p.hitIds.clear();
        },
      }),
    );

    this.pickupPool = this.pools.register<PickupEntity>(
      'pickups',
      new ObjectPool<PickupEntity>({
        initialSize: 160,
        maxSize: 230,
        factory: () => ({
          active: false,
          sprite: this.add.image(0, 0, 'exp_star_small').setDepth(165).setVisible(false),
          kind: 'exp',
          x: 0,
          y: 0,
          value: 1,
          magnetized: false,
          bobPhase: 0,
        }),
        onReset: (p) => {
          p.magnetized = false;
          p.bobPhase = Math.random() * Math.PI * 2;
          p.sprite.setAlpha(1).setScale(1).setVisible(true);
        },
        onRelease: (p) => {
          p.sprite.setVisible(false);
        },
      }),
    );

    this.particlePool = this.pools.register<ParticleEntity>(
      'particles',
      new ObjectPool<ParticleEntity>({
        initialSize: 90,
        maxSize: 160,
        factory: () => ({
          active: false,
          sprite: this.add.image(0, 0, 'fx_spark').setDepth(320).setVisible(false),
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          lifeMs: 0,
          maxLifeMs: 300,
          startScale: 0.6,
        }),
        onReset: (p) => {
          p.lifeMs = 0;
          p.sprite.setAlpha(1).setVisible(true);
        },
        onRelease: (p) => {
          p.sprite.setVisible(false);
        },
      }),
    );

    this.damageTextPool = this.pools.register<DamageTextEntity>(
      'damageTexts',
      new ObjectPool<DamageTextEntity>({
        initialSize: 45,
        maxSize: 80,
        factory: () => ({
          active: false,
          text: this.add
            .text(0, 0, '', {
              fontFamily: FONT_FAMILY,
              fontSize: '16px',
              fontStyle: 'bold',
              color: '#ffffff',
              stroke: '#3c1642',
              strokeThickness: 4,
              resolution: getTextResolution(),
            })
            .setOrigin(0.5)
            .setDepth(380)
            .setVisible(false),
          x: 0,
          y: 0,
          vy: -42,
          lifeMs: 0,
          maxLifeMs: 520,
        }),
        onReset: (d) => {
          d.lifeMs = 0;
          d.vy = -46;
          d.text.setAlpha(1).setScale(1).setVisible(true);
        },
        onRelease: (d) => {
          d.text.setVisible(false);
        },
      }),
    );
  }

  // ==================== HUD 建立與排版 ====================

  private createHud(): void {
    const textRes = getTextResolution();
    this.hudContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(1000);

    this.expBarBg = this.add.graphics();
    this.expBarFill = this.add.graphics();

    // 左上角等級按鈕（點擊可暫停並檢視武器與技能詳細情報；必須自身 setScrollFactor(0)）
    this.levelBadgeBtn = this.add.container(48, 30).setScrollFactor(0);
    this.levelBadgeBg = this.add.graphics();
    this.levelBadgeText = this.add
      .text(0, 0, 'Lv.1', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff3b0',
        stroke: '#3c1642',
        strokeThickness: 4,
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    this.levelBadgeHint = this.add
      .text(0, 0, '⏸', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    this.levelBadgeBtn.add([this.levelBadgeBg, this.levelBadgeText, this.levelBadgeHint]);
    this.levelBadgeBtn.setSize(84, 44).setInteractive({ useHandCursor: true });
    this.levelBadgeBtn.on('pointerover', () => {
      if (this.state === 'playing') this.levelBadgeBtn.setScale(1.06);
    });
    this.levelBadgeBtn.on('pointerout', () => {
      this.levelBadgeBtn.setScale(1);
    });
    this.levelBadgeBtn.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      this.handleHudPauseClick();
    });
    this.layoutLevelBadge('Lv.1', true);

    this.timerText = this.add
      .text(0, 30, '03:00', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3c1642',
        strokeThickness: 6,
        resolution: textRes,
      })
      .setOrigin(0.5, 0.5);

    this.waveText = this.add
      .text(0, 56, getWaveTitle(0, WAVE_PHASES[0].title), {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fff8f0',
        stroke: '#3c1642',
        strokeThickness: 4,
        resolution: textRes,
      })
      .setOrigin(0.5, 0.5);

    this.killText = this.add
      .text(0, 28, '🍬 0', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3c1642',
        strokeThickness: 4,
        resolution: textRes,
      })
      .setOrigin(1, 0.5);

    // 靜音切換鈕（必須自身也 setScrollFactor(0)，Phaser 容器子物件的點擊判定才會對齊螢幕座標）
    this.muteBtn = this.add.container(0, 28).setScrollFactor(0);
    const muteCircle = this.add.graphics();
    muteCircle.fillStyle(0x3c1642, 0.65);
    muteCircle.fillCircle(0, 0, 19);
    muteCircle.lineStyle(2, 0xffd166, 0.9);
    muteCircle.strokeCircle(0, 0, 19);
    this.muteLabel = this.add
      .text(0, 0, '🔊', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        resolution: textRes,
      })
      .setOrigin(0.5);
    this.muteBtn.add([muteCircle, this.muteLabel]);
    this.muteBtn.setSize(48, 48).setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      this.soundSynth.unlock();
      const muted = this.soundSynth.toggleMute();
      this.muteLabel.setText(muted ? '🔇' : '🔊');
    });

    // 已持有武器縮圖列（點擊任一技能圖示亦可暫停並檢視詳細情報）
    this.weaponTrayContainer = this.add.container(14, 52).setScrollFactor(0);

    // 魔王血條（平時隱藏）
    this.bossBarContainer = this.add.container(0, 82).setVisible(false);
    const bossBg = this.add.graphics();
    bossBg.fillStyle(0x2b153a, 0.8);
    bossBg.fillRoundedRect(-140, -10, 280, 20, 10);
    bossBg.lineStyle(2.5, 0xffd166, 1);
    bossBg.strokeRoundedRect(-140, -10, 280, 20, 10);
    this.bossBarFill = this.add.graphics();
    this.bossBarLabel = this.add
      .text(0, -22, t().bossBarLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#3c1642',
        strokeThickness: 4,
        resolution: textRes,
      })
      .setOrigin(0.5);
    this.bossBarContainer.add([bossBg, this.bossBarFill, this.bossBarLabel]);

    // 波次/事件通知橫幅
    this.bannerContainer = this.add.container(0, 118).setVisible(false);
    this.bannerBg = this.add.graphics();
    this.bannerText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3c1642',
        strokeThickness: 4,
        resolution: textRes,
      })
      .setOrigin(0.5);
    this.bannerContainer.add([this.bannerBg, this.bannerText]);

    this.hudContainer.add([
      this.expBarBg,
      this.expBarFill,
      this.levelBadgeBtn,
      this.timerText,
      this.waveText,
      this.killText,
      this.muteBtn,
      this.weaponTrayContainer,
      this.bossBarContainer,
      this.bannerContainer,
    ]);
  }

  private layoutHud(): void {
    const metrics = getViewportMetrics(this);
    const { width: w, height: h, canvasWidth, canvasHeight, dpr, uiOriginX, uiOriginY, safe } = metrics;

    this.cameras.main.setSize(canvasWidth, canvasHeight);
    this.cameras.main.setZoom(dpr);

    this.bgTile.setSize(w + 256, h + 256);
    this.bgTile.setPosition(canvasWidth / 2, canvasHeight / 2);

    this.hudContainer.setPosition(uiOriginX, uiOriginY);
    this.joystick.syncViewport(metrics);

    const topY = safe.top;
    const leftX = safe.left + 12;
    const rightX = w - safe.right - 12;
    const hudRowY = topY + 32;

    this.timerText.setPosition(w / 2, hudRowY);
    this.waveText.setPosition(w / 2, hudRowY + 26);
    this.muteBtn.setPosition(rightX - 20, hudRowY);
    this.killText.setPosition(rightX - 50, hudRowY);
    this.weaponTrayContainer.setPosition(leftX + 2, hudRowY + 24);
    this.bossBarContainer.setPosition(w / 2, hudRowY + 60);
    this.bannerContainer.setPosition(w / 2, hudRowY + 96);

    this.layoutLevelBadge(`Lv.${this.level}`, true);
    this.drawExpBar();
  }

  private handleResize(): void {
    this.layoutHud();
    this.bgTile.tilePositionX = this.cameras.main.scrollX;
    this.bgTile.tilePositionY = this.cameras.main.scrollY;

    if (this.state === 'title') {
      this.showTitleOverlay();
    } else if (this.state === 'victory' || this.state === 'gameover') {
      this.showEndOverlay(this.state === 'victory');
    } else if (this.state === 'paused') {
      this.renderPauseModal(true);
    } else if (this.state === 'upgrading') {
      this.upgradeModal.relayout();
    }
  }

  private layoutLevelBadge(label: string, force = false): void {
    if (!force && this.lastLevelBadgeText === label) return;
    this.lastLevelBadgeText = label;
    this.levelBadgeText.setText(label);

    const metrics = getViewportMetrics(this);
    const padX = 11;
    const gap = 5;
    const pillW = Math.max(76, Math.ceil(this.levelBadgeText.width + this.levelBadgeHint.width + padX * 2 + gap));
    const pillH = 30;
    const leftX = metrics.safe.left + 12;
    const hudRowY = metrics.safe.top + 32;

    this.levelBadgeBtn.setPosition(leftX + pillW / 2, hudRowY);
    this.levelBadgeText.setPosition(-pillW / 2 + padX, 0);
    this.levelBadgeHint.setPosition(this.levelBadgeText.x + this.levelBadgeText.width + gap, 0);

    this.levelBadgeBg.clear();
    this.levelBadgeBg.fillStyle(0x3c1642, 0.72);
    this.levelBadgeBg.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 15);
    this.levelBadgeBg.lineStyle(1.8, 0xffd166, 0.92);
    this.levelBadgeBg.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 15);

    const hitW = Math.max(pillW + 8, 84);
    const hitH = 44;
    this.levelBadgeBtn.setSize(hitW, hitH);
    const hitArea = this.levelBadgeBtn.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    if (hitArea && typeof hitArea.setSize === 'function') {
      hitArea.setSize(hitW, hitH);
    }
  }

  private drawExpBar(): void {
    const metrics = getViewportMetrics(this);
    const barX = metrics.safe.left;
    const barY = metrics.safe.top;
    const barW = Math.max(120, metrics.width - metrics.safe.left - metrics.safe.right);
    const barH = 10;
    const ratio = Phaser.Math.Clamp(this.exp / Math.max(1, this.expRequired), 0, 1);

    this.expBarBg.clear();
    this.expBarBg.fillStyle(0x2b153a, 0.78);
    this.expBarBg.fillRect(barX, barY, barW, barH);

    this.expBarFill.clear();
    if (ratio > 0) {
      this.expBarFill.fillStyle(0x72efdd, 1);
      this.expBarFill.fillRect(barX, barY, barW * ratio, barH);
      this.expBarFill.fillStyle(0xffffff, 0.35);
      this.expBarFill.fillRect(barX, barY + 1, barW * ratio, 3.5);
    }
  }

  private refreshWeaponTray(): void {
    this.weaponTrayContainer.removeAll(true);
    const textRes = getTextResolution();
    let idx = 0;
    const colsPerRow = 6;
    for (const w of WEAPONS) {
      const star = this.weaponStars[w.id] ?? 0;
      if (star <= 0 || w.pattern === 'instant_heal') continue;
      const col = idx % colsPerRow;
      const row = Math.floor(idx / colsPerRow);
      const x = col * 36;
      const y = row * 40;

      // 每個武器／技能圖示皆可點擊暫停並檢視詳細情報（必須自身 setScrollFactor(0)）
      const slot = this.add.container(x + 14, y + 18).setScrollFactor(0);
      const tileBg = this.add.graphics();
      tileBg.fillStyle(0x3c1642, 0.42);
      tileBg.fillRoundedRect(-16, -17, 32, 34, 9);
      tileBg.lineStyle(1.4, w.accentColor, 0.78);
      tileBg.strokeRoundedRect(-16, -17, 32, 34, 9);

      const icon = this.add.image(0, -4, w.iconKey).setScale(0.42);
      const starLabel = this.add
        .text(0, 14, `★${star}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffd166',
          stroke: '#3c1642',
          strokeThickness: 3,
          resolution: textRes,
        })
        .setOrigin(0.5);

      slot.add([tileBg, icon, starLabel]).setSize(36, 40).setInteractive({ useHandCursor: true });
      slot.on('pointerover', () => {
        if (this.state === 'playing') slot.setScale(1.09);
      });
      slot.on('pointerout', () => {
        slot.setScale(1);
      });
      slot.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        pointer.event?.stopPropagation();
        this.handleHudPauseClick();
      });

      this.weaponTrayContainer.add(slot);
      idx++;
    }
  }

  private showBanner(text: string, color: number): void {
    const metrics = getViewportMetrics(this);
    const availW = Math.max(220, metrics.width - metrics.safe.left - metrics.safe.right);
    this.bannerText.setScale(1).setText(text);
    const maxTextW = Math.max(180, availW - 72);
    if (this.bannerText.width > maxTextW) {
      this.bannerText.setScale(maxTextW / this.bannerText.width);
    }
    const bw = Math.min(availW - 28, Math.max(240, this.bannerText.displayWidth + 44));
    this.bannerBg.clear();
    this.bannerBg.fillStyle(color, 0.92);
    this.bannerBg.fillRoundedRect(-bw / 2, -20, bw, 40, 20);
    this.bannerBg.lineStyle(3, 0xffffff, 0.95);
    this.bannerBg.strokeRoundedRect(-bw / 2, -20, bw, 40, 20);
    this.bannerContainer.setVisible(true).setAlpha(1).setScale(0.85);
    this.tweens.add({
      targets: this.bannerContainer,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });
    this.bannerTimerMs = 2800;
  }

  // ==================== 標題 / 結算畫面 ====================

  private clearOverlay(): void {
    if (this.overlayContainer) {
      this.overlayContainer.destroy(true);
      this.overlayContainer = null;
    }
  }

  private applyLanguageChange(lang: Language): void {
    if (getLanguage() === lang) return;
    setLanguage(lang);
    this.bossBarLabel.setText(t().bossBarLabel);
    this.updateHudTexts();
    if (this.state === 'title') {
      this.showTitleOverlay();
    } else if (this.state === 'victory' || this.state === 'gameover') {
      this.showEndOverlay(this.state === 'victory');
    } else if (this.state === 'paused') {
      this.renderPauseModal(true);
    }
  }

  private createLanguageSelector(x: number, y: number, maxWidth: number): Phaser.GameObjects.Container {
    const bar = this.add.container(x, y).setScrollFactor(0);
    const activeLang = getLanguage();
    const gap = 8;
    const btnW = Math.min(92, Math.floor((maxWidth - gap * 2) / 3));
    const btnH = 30;
    const totalW = btnW * 3 + gap * 2;

    LANGUAGE_OPTIONS.forEach((opt, i) => {
      const bx = -totalW / 2 + btnW / 2 + i * (btnW + gap);
      const selected = opt.code === activeLang;
      const pill = this.add.container(bx, 0).setScrollFactor(0);
      const bg = this.add.graphics();
      const drawPill = (hovered: boolean) => {
        bg.clear();
        if (selected) {
          bg.fillStyle(0x9d4edd, 1);
          bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 15);
          bg.lineStyle(2.2, 0xffd166, 1);
          bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 15);
        } else {
          bg.fillStyle(hovered ? 0xecd9ff : 0xf5ebff, 1);
          bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 15);
          bg.lineStyle(1.6, hovered ? 0x9d4edd : 0xd5b6f5, 1);
          bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 15);
        }
      };
      drawPill(false);

      const label = this.add
        .text(0, 0, opt.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: selected ? '#ffffff' : '#5a189a',
          resolution: getTextResolution(),
        })
        .setOrigin(0.5);

      pill.add([bg, label]).setSize(btnW, btnH + 6).setInteractive({ useHandCursor: true });
      pill.on('pointerover', () => {
        if (!selected) drawPill(true);
        pill.setScale(1.04);
      });
      pill.on('pointerout', () => {
        drawPill(false);
        pill.setScale(1);
      });
      pill.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        pointer.event?.stopPropagation();
        this.soundSynth.unlock();
        this.soundSynth.playSelect();
        this.applyLanguageChange(opt.code);
      });
      bar.add(pill);
    });

    return bar;
  }

  private showTitleOverlay(): void {
    this.clearOverlay();
    const metrics = getViewportMetrics(this);
    const w = metrics.width;
    const h = metrics.height;
    const { safe } = metrics;
    const textRes = getTextResolution();
    const loc = t();

    const availLeft = safe.left + 12;
    const availRight = w - safe.right - 12;
    const availW = Math.max(280, availRight - availLeft);
    const availTop = safe.top + 8;
    const availBottom = h - safe.bottom - 10;
    const availH = Math.max(260, availBottom - availTop);
    const centerX = (availLeft + availRight) * 0.5;
    const centerY = (availTop + availBottom) * 0.5;

    const isShort = availH < 540;
    const isCompactW = availW < 380;

    const root = this.add
      .container(metrics.uiOriginX, metrics.uiOriginY)
      .setScrollFactor(0)
      .setDepth(1300);
    this.overlayContainer = root;

    const shade = this.add
      .rectangle(w / 2, h / 2, w + 48, h + 48, 0x241333, 0.7)
      .setScrollFactor(0)
      .setInteractive();
    root.add(shade);

    const panelW = Math.min(availW, isShort ? 580 : 470);
    const maxPanelH = availH;
    const contentW = panelW - 40;

    // 先建立文字元件以便精準量測高度，確保英／中／日三語皆不重疊不超出卡片
    const catScale = isShort ? 0.42 : 0.56;
    const catIcon = this.add.image(centerX, 0, 'player_cat').setScale(catScale);
    const catDisplayH = Math.ceil(catIcon.displayHeight);

    const title = this.add
      .text(centerX, 0, loc.gameTitle, {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '21px' : isCompactW ? '22px' : '25px',
        fontStyle: 'bold',
        color: '#5a189a',
        align: 'center',
        wordWrap: createWordWrap(contentW),
        resolution: textRes,
      })
      .setOrigin(0.5, 0);

    const desc = this.add
      .text(centerX, 0, loc.gameDesc, {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '11.5px' : isCompactW ? '12px' : '13px',
        fontStyle: 'bold',
        color: '#4c3157',
        align: 'center',
        lineSpacing: isShort ? 3 : 4,
        wordWrap: createWordWrap(contentW),
        resolution: textRes,
      })
      .setOrigin(0.5, 0);

    const overviewPadX = 12;
    const overviewPadY = isShort ? 8 : 10;
    const overviewHeading = this.add
      .text(centerX, 0, `✨ ${loc.overviewHeading}`, {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '11.5px' : '12.5px',
        fontStyle: 'bold',
        color: '#7b2cbf',
        resolution: textRes,
      })
      .setOrigin(0.5, 0);

    const overviewBody = this.add
      .text(centerX, 0, loc.gameOverview, {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '10.5px' : isCompactW ? '11px' : '11.5px',
        color: '#5c4166',
        align: 'left',
        lineSpacing: isShort ? 2.5 : 3.5,
        wordWrap: createWordWrap(contentW - overviewPadX * 2),
        resolution: textRes,
      })
      .setOrigin(0, 0);

    const overviewBoxH = Math.ceil(
      overviewPadY + overviewHeading.height + 5 + overviewBody.height + overviewPadY,
    );

    // 標題畫面右下角製作者、GitHub 連結與目前版本號資訊
    const creditFontSize = isShort ? '10px' : isCompactW ? '10.5px' : '11px';
    const creditCreatorTxt = this.add
      .text(0, 0, loc.creditCreator, {
        fontFamily: FONT_FAMILY,
        fontSize: creditFontSize,
        fontStyle: 'bold',
        color: '#6b4c7a',
        align: 'right',
        resolution: textRes,
      })
      .setOrigin(1, 0);

    const creditLineGap = 2;
    const creditGithubTxt = this.add
      .text(0, creditCreatorTxt.height + creditLineGap, loc.creditGithub, {
        fontFamily: FONT_FAMILY,
        fontSize: creditFontSize,
        color: '#7b2cbf',
        align: 'right',
        resolution: textRes,
      })
      .setOrigin(1, 0);

    const creditVersionTxt = this.add
      .text(
        0,
        creditGithubTxt.y + creditGithubTxt.height + creditLineGap,
        loc.creditVersion(APP_VERSION),
        {
          fontFamily: FONT_FAMILY,
          fontSize: creditFontSize,
          fontStyle: 'bold',
          color: '#8a6d99',
          align: 'right',
          resolution: textRes,
        },
      )
      .setOrigin(1, 0);

    const rawCreditW = Math.max(
      creditCreatorTxt.width,
      creditGithubTxt.width,
      creditVersionTxt.width,
    );
    const rawLinkBlockH = creditGithubTxt.y + creditGithubTxt.height;
    const rawCreditH = creditVersionTxt.y + creditVersionTxt.height;
    const creditWidthScale = rawCreditW > contentW ? contentW / rawCreditW : 1;
    const creditH = Math.ceil(rawCreditH * creditWidthScale);

    const topPad = isShort ? 14 : 18;
    const bottomPad = isShort ? 10 : 12;
    const langBarH = 30;
    const btnH = isShort ? 44 : 50;
    const gap1 = isShort ? 6 : 10;
    const gap2 = isShort ? 4 : 8;
    const gap3 = isShort ? 6 : 8;
    const gap4 = isShort ? 8 : 10;
    const gap5 = isShort ? 10 : 14;
    const gap6 = isShort ? 8 : 10;

    const neededH =
      topPad +
      langBarH +
      gap1 +
      catDisplayH +
      gap2 +
      title.height +
      gap3 +
      desc.height +
      gap4 +
      overviewBoxH +
      gap5 +
      btnH +
      gap6 +
      creditH +
      bottomPad;

    const panelH = Math.min(maxPanelH, Math.max(260, Math.ceil(neededH)));
    const panelLeft = centerX - panelW / 2;
    const panelTop = centerY - panelH / 2;

    // 整體內容容器（若極矮橫屏超出 panelH 時自動輕微等比縮放，保證按鈕與版本號絕不被裁切）
    const fitScale = neededH > panelH ? Math.max(0.62, (panelH - 12) / neededH) : 1;

    const panel = this.add.graphics();
    panel.fillStyle(0x2b153a, 0.35);
    panel.fillRoundedRect(panelLeft, panelTop + 6, panelW, panelH, 26);
    panel.fillStyle(0xfff8f0, 0.98);
    panel.fillRoundedRect(panelLeft, panelTop, panelW, panelH, 26);
    panel.lineStyle(5, 0xff8fab, 1);
    panel.strokeRoundedRect(panelLeft, panelTop, panelW, panelH, 26);
    root.add(panel);

    // 依序自上而下定位各區塊
    let cursorY = centerY - (neededH * fitScale) / 2 + topPad * fitScale;
    const step = (px: number) => px * fitScale;

    const langBar = this.createLanguageSelector(centerX, cursorY + step(langBarH / 2), contentW);
    langBar.setScale(fitScale);
    cursorY += step(langBarH + gap1);

    catIcon.setScale(catScale * fitScale).setPosition(centerX, cursorY + step(catDisplayH / 2));
    this.tweens.add({
      targets: catIcon,
      y: catIcon.y - 6 * fitScale,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    cursorY += step(catDisplayH + gap2);

    title.setScale(fitScale).setPosition(centerX, cursorY);
    cursorY += step(title.height + gap3);

    desc.setScale(fitScale).setPosition(centerX, cursorY);
    cursorY += step(desc.height + gap4);

    // 玩法特色概覽底框
    const boxW = contentW * fitScale;
    const boxH = overviewBoxH * fitScale;
    const overviewBg = this.add.graphics();
    overviewBg.fillStyle(0xf6ecff, 0.95);
    overviewBg.fillRoundedRect(centerX - boxW / 2, cursorY, boxW, boxH, 14 * fitScale);
    overviewBg.lineStyle(1.8, 0xdfc4ff, 1);
    overviewBg.strokeRoundedRect(centerX - boxW / 2, cursorY, boxW, boxH, 14 * fitScale);

    overviewHeading.setScale(fitScale).setPosition(centerX, cursorY + step(overviewPadY));
    overviewBody
      .setScale(fitScale)
      .setPosition(
        centerX - boxW / 2 + step(overviewPadX),
        cursorY + step(overviewPadY + overviewHeading.height + 5),
      );
    cursorY += boxH + step(gap5);

    const btn = this.createActionButton(
      centerX,
      cursorY + step(btnH / 2),
      Math.min(240, contentW),
      btnH,
      loc.startBtn,
      0xff4d6d,
      () => {
        this.soundSynth.unlock();
        this.soundSynth.playSelect();
        this.startNewRun();
      },
      fitScale,
    );
    cursorY += step(btnH + gap6);

    const creditScale = fitScale * creditWidthScale;
    const creditX = panelLeft + panelW - 18;
    const creditY = Math.max(cursorY, panelTop + panelH - step(bottomPad + creditH));
    const creditContainer = this.add.container(creditX, creditY).setScrollFactor(0);
    creditContainer.setScale(creditScale);

    const creditUnderline = this.add.graphics();
    const drawCreditUnderline = (color: number, alpha: number) => {
      creditUnderline.clear();
      creditUnderline.lineStyle(1, color, alpha);
      const lineY = creditGithubTxt.y + creditGithubTxt.height - 1;
      creditUnderline.lineBetween(-creditGithubTxt.width, lineY, 0, lineY);
    };
    drawCreditUnderline(0x7b2cbf, 0.55);

    const hitW = Math.max(creditCreatorTxt.width, creditGithubTxt.width) + 16;
    const hitH = Math.max(32, rawLinkBlockH + 8);
    const creditHit = this.add
      .rectangle(-hitW / 2 + 8, rawLinkBlockH / 2, hitW, hitH, 0x000000, 0)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });

    creditHit.on('pointerover', () => {
      creditGithubTxt.setColor('#ff4d6d');
      drawCreditUnderline(0xff4d6d, 0.9);
    });
    creditHit.on('pointerout', () => {
      creditGithubTxt.setColor('#7b2cbf');
      drawCreditUnderline(0x7b2cbf, 0.55);
    });
    creditHit.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      this.soundSynth.unlock();
      this.soundSynth.playSelect();
      const opened = window.open(GITHUB_URL, '_blank', 'noopener,noreferrer');
      if (!opened) {
        window.location.href = GITHUB_URL;
      }
    });

    creditContainer.add([
      creditCreatorTxt,
      creditGithubTxt,
      creditVersionTxt,
      creditUnderline,
      creditHit,
    ]);

    root.add([
      langBar,
      catIcon,
      title,
      desc,
      overviewBg,
      overviewHeading,
      overviewBody,
      btn,
      creditContainer,
    ]);
  }

  private showEndOverlay(isVictory: boolean): void {
    this.clearOverlay();
    const metrics = getViewportMetrics(this);
    const w = metrics.width;
    const h = metrics.height;
    const { safe } = metrics;
    const textRes = getTextResolution();
    const loc = t();

    const availLeft = safe.left + 14;
    const availRight = w - safe.right - 14;
    const availW = Math.max(280, availRight - availLeft);
    const availTop = safe.top + 10;
    const availBottom = h - safe.bottom - 12;
    const availH = Math.max(250, availBottom - availTop);
    const centerX = (availLeft + availRight) * 0.5;
    const centerY = (availTop + availBottom) * 0.5;
    const isShort = availH < 390;

    const root = this.add
      .container(metrics.uiOriginX, metrics.uiOriginY)
      .setScrollFactor(0)
      .setDepth(1300);
    this.overlayContainer = root;

    const shade = this.add
      .rectangle(w / 2, h / 2, w + 48, h + 48, 0x1e102b, 0.76)
      .setScrollFactor(0)
      .setInteractive();
    root.add(shade);

    const panelW = Math.min(availW, isShort ? 500 : 420);
    const panelH = Math.min(availH, 468);
    const borderCol = isVictory ? 0xffd166 : 0xff70a6;

    const panel = this.add.graphics();
    panel.fillStyle(0xfff8f0, 0.98);
    panel.fillRoundedRect(centerX - panelW / 2, centerY - panelH / 2, panelW, panelH, 28);
    panel.lineStyle(5, borderCol, 1);
    panel.strokeRoundedRect(centerX - panelW / 2, centerY - panelH / 2, panelW, panelH, 28);
    root.add(panel);

    const headline = isVictory
      ? this.bossDefeated
        ? loc.endVictoryBoss
        : loc.endVictoryTime
      : loc.endGameOver;

    const title = this.add
      .text(centerX, centerY - panelH * 0.39, headline, {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '19px' : '22px',
        fontStyle: 'bold',
        color: isVictory ? '#b56500' : '#9d0208',
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (title.width > panelW - 30) {
      title.setScale((panelW - 30) / title.width);
    }

    // 結算角色插圖：失敗展示趴在地上的暈呼呼貓貓，勝利展示元氣魔法少女貓貓
    const portraitScale = isShort
      ? isVictory
        ? 0.4
        : 0.52
      : isVictory
        ? 0.56
        : 0.72;
    const endPortrait = this.add
      .image(
        centerX,
        centerY - panelH * 0.2,
        isVictory ? 'player_cat' : 'player_cat_ko',
      )
      .setScale(portraitScale);
    if (isVictory) {
      this.tweens.add({
        targets: endPortrait,
        y: endPortrait.y - 6,
        duration: 750,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const mins = Math.floor(this.elapsedSec / 60);
    const secs = Math.floor(this.elapsedSec % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const statsText = this.add
      .text(centerX, centerY + panelH * 0.01, loc.endStats(timeStr, this.level, this.kills), {
        fontFamily: FONT_FAMILY,
        fontSize: isShort ? '13.5px' : '15px',
        fontStyle: 'bold',
        color: '#3c1642',
        align: 'center',
        lineSpacing: isShort ? 4 : 8,
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (statsText.width > panelW - 32) {
      statsText.setScale((panelW - 32) / statsText.width);
    }

    // 展示收集的武器圖示與星級（超過 6 項自動緊湊排列避免超出面板）
    const summaryTray = this.add.container(centerX, centerY + panelH * 0.19);
    const owned = WEAPONS.filter(
      (wp) => (this.weaponStars[wp.id] ?? 0) > 0 && wp.pattern !== 'instant_heal',
    );
    const maxPerRow = owned.length > 6 ? Math.ceil(owned.length / 2) : owned.length;
    const spacing = Math.min(54, Math.floor((panelW - 44) / Math.max(1, maxPerRow)));
    const iconScale = (owned.length > 6 ? 0.44 : 0.54) * (isShort ? 0.82 : 1);
    const rows = Math.ceil(owned.length / Math.max(1, maxPerRow));
    owned.forEach((wp, i) => {
      const row = Math.floor(i / maxPerRow);
      const col = i % maxPerRow;
      const countInRow = row === rows - 1 ? owned.length - row * maxPerRow : maxPerRow;
      const ix = (col - (countInRow - 1) / 2) * spacing;
      const iy = rows > 1 ? (row - 0.5) * (isShort ? 30 : 38) : 0;
      const ic = this.add.image(ix, iy - 6, wp.iconKey).setScale(iconScale);
      const st = this.add
        .text(ix, iy + (owned.length > 6 ? 13 : 18), `★${this.weaponStars[wp.id]}`, {
          fontFamily: FONT_FAMILY,
          fontSize: owned.length > 6 ? '11px' : '12px',
          fontStyle: 'bold',
          color: '#e07a00',
          resolution: textRes,
        })
        .setOrigin(0.5);
      summaryTray.add([ic, st]);
    });

    const btn = this.createActionButton(
      centerX,
      centerY + panelH * 0.37,
      215,
      isShort ? 44 : 54,
      loc.playAgainBtn,
      isVictory ? 0xff9f1c : 0xff4d6d,
      () => {
        this.soundSynth.unlock();
        this.soundSynth.playSelect();
        this.startNewRun();
      },
    );

    root.add([title, endPortrait, statsText, summaryTray, btn]);
  }

  private createActionButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    color: number,
    onClick: () => void,
    baseScale = 1,
  ): Phaser.GameObjects.Container {
    // 子容器也必須明確 setScrollFactor(0)，否則攝影機捲動後 Phaser InputManager 點擊座標會偏移
    const btn = this.add.container(x, y).setScrollFactor(0);
    const bg = this.add.graphics();
    bg.fillStyle(0x2b153a, 0.26);
    bg.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, h / 2);
    bg.fillStyle(color, 1);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    bg.lineStyle(3, 0xffffff, 0.9);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffffff',
        resolution: getTextResolution(),
      })
      .setOrigin(0.5);
    if (txt.width > w - 24) {
      txt.setScale((w - 24) / txt.width);
    }

    let triggered = false;
    const fire = (pointer?: Phaser.Input.Pointer) => {
      if (triggered) return;
      triggered = true;
      pointer?.event?.stopPropagation();
      btn.setScale(baseScale * 0.96);
      onClick();
    };

    btn.add([bg, txt]).setSize(w, h).setScale(baseScale).setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => btn.setScale(baseScale * 1.04));
    btn.on('pointerout', () => btn.setScale(baseScale));
    btn.on('pointerdown', (pointer: Phaser.Input.Pointer) => fire(pointer));
    return btn;
  }

  // ==================== 局內重置與啟動 ====================

  private resetWorldState(): void {
    this.pools.releaseAll();
    this.upgradeModal.hide();
    this.pauseModal.hide();
    this.joystick.setEnabled(false);

    for (const nova of this.activeNovas) nova.sprite.destroy();
    this.activeNovas = [];
    this.delayedNovaTimers = [];
    this.lightningArcs = [];
    this.explosionRings = [];
    this.fxGraphics.clear();

    this.orbitSprites.forEach((sp) => sp.setVisible(false));
    this.orbitAngle = 0;

    this.playerX = 0;
    this.playerY = 0;
    this.playerHp = 100;
    this.playerMaxHp = 100;
    this.playerFacingX = 1;
    this.playerFacingY = 0;
    this.playerCardinalX = 1;
    this.playerCardinalY = 0;
    this.playerInvulnMs = 0;
    this.dyingTimerMs = 0;
    this.milkRegenTimerMs = 0;
    this.playerCat.reset(0, 0);
    this.cameras.main.centerOn(0, 0);

    this.elapsedSec = 0;
    this.spawnTimerMs = 400;
    this.triggeredEventIndices.clear();
    this.level = 1;
    this.exp = 0;
    this.expRequired = getExpRequiredForLevel(1);
    this.kills = 0;
    this.bossDefeated = false;
    this.activeBoss = null;
    this.simTimeMs = 0;

    this.weaponStars = {};
    this.weaponCooldowns = {};
    for (const w of WEAPONS) {
      if (w.starter) {
        this.weaponStars[w.id] = 1;
        this.weaponCooldowns[w.id] = 250;
      }
    }

    this.bossBarContainer.setVisible(false);
    this.bannerContainer.setVisible(false);
    this.bannerTimerMs = 0;

    this.updateHudTexts();
    this.drawExpBar();
    this.drawPlayerHpBar();
    this.refreshWeaponTray();
  }

  private startNewRun(): void {
    this.clearOverlay();
    this.resetWorldState();
    this.state = 'playing';
    this.joystick.setEnabled(true);
    this.showBanner(t().startBanner, 0x9d4edd);
  }

  // ==================== 遊戲主迴圈 ====================

  update(_time: number, rawDelta: number): void {
    // 防止切回分頁時 delta 過大造成穿牆暴斃
    const dtMs = Math.min(rawDelta, 50);
    const dt = dtMs / 1000;

    if (this.state === 'dying') {
      // 播放貓貓撲通倒下並趴在地上的完整演出，再顯示結算面板
      this.playerCat.update(dt, 0, 0, 0);
      this.updateVisualEffects(dt, dtMs);
      this.bgTile.tilePositionX = this.cameras.main.scrollX;
      this.bgTile.tilePositionY = this.cameras.main.scrollY;
      this.dyingTimerMs -= dtMs;
      if (this.dyingTimerMs <= 0) {
        this.state = 'gameover';
        this.showEndOverlay(false);
      }
      return;
    }

    if (this.state !== 'playing') {
      // 待機或結算畫面時仍維持貓貓呼吸或頭頂暈星轉動
      if (this.state === 'title' || this.state === 'victory' || this.state === 'gameover') {
        this.playerCat.update(dt, 0, 0, 0);
      }
      return;
    }

    this.simTimeMs += dtMs;
    this.elapsedSec += dt;

    // 1. 檢查 3 分鐘通關倒數
    if (this.elapsedSec >= GAME_DURATION_SECONDS) {
      this.elapsedSec = GAME_DURATION_SECONDS;
      this.finishGame(true);
      return;
    }

    // 2. 更新玩家移動與地板捲動
    this.updatePlayerMovement(dt, dtMs);

    // 3. 波次刷怪與定時事件（菁英/圍城/布丁國王）
    this.updateWavesAndSpawns(dtMs);

    // 4. 更新所有已持有武器（自動瞄準、馬卡龍護盾、泡泡波等）
    this.updateWeapons(dt, dtMs);

    // 5. 更新投射物與碰撞
    this.updateProjectiles(dt, dtMs);

    // 6. 更新搗蛋精靈 AI、軟性分離與主角受擊判定
    this.updateEnemies(dt, dtMs);

    // 7. 更新經驗星星吸取與道具拾取
    this.updatePickups(dt, dtMs);

    // 8. 更新特效粒子、傷害數字、閃電與橫幅
    this.updateVisualEffects(dt, dtMs);

    // 9. 更新 HUD
    this.updateHudTexts();
  }

  private updatePlayerMovement(dt: number, dtMs: number): void {
    let moveX = 0;
    let moveY = 0;

    const joy = this.joystick.getVector();
    if (joy.active && joy.strength > 0) {
      moveX = joy.x * joy.strength;
      moveY = joy.y * joy.strength;
    } else if (this.cursors && this.wasd) {
      if (this.cursors.left.isDown || this.wasd.A.isDown) moveX -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown) moveX += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown) moveY -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown) moveY += 1;
      const len = Math.hypot(moveX, moveY);
      if (len > 1) {
        moveX /= len;
        moveY /= len;
      }
    }

    const magnetStar = this.weaponStars['sugar_magnet'] ?? 0;
    const juiceStar = this.weaponStars['orange_juice'] ?? 0;
    const speed = this.playerBaseSpeed * (1 + magnetStar * 0.08 + juiceStar * 0.1);
    this.playerX += moveX * speed * dt;
    this.playerY += moveY * speed * dt;

    const moving = Math.hypot(moveX, moveY) > 0.08;
    if (moving) {
      const len = Math.hypot(moveX, moveY);
      this.playerFacingX = moveX / len;
      this.playerFacingY = moveY / len;
      // 記錄最近一次主移動方向（上、下、左、右），供滾滾曲奇直線滾動使用
      if (Math.abs(moveX) >= Math.abs(moveY)) {
        this.playerCardinalX = moveX >= 0 ? 1 : -1;
        this.playerCardinalY = 0;
      } else {
        this.playerCardinalX = 0;
        this.playerCardinalY = moveY >= 0 ? 1 : -1;
      }
    }

    // 無敵計時遞減
    if (this.playerInvulnMs > 0) {
      this.playerInvulnMs = Math.max(0, this.playerInvulnMs - dtMs);
    }

    // 更新三頭身貓貓骨骼動作（步行、轉向、揮棒、吃痛表情）
    this.playerCat.setPosition(this.playerX, this.playerY);
    this.playerCat.update(dt, moveX, moveY, this.playerInvulnMs);

    // 同步無限草地捲動偏移
    this.bgTile.tilePositionX = this.cameras.main.scrollX;
    this.bgTile.tilePositionY = this.cameras.main.scrollY;

    this.drawPlayerHpBar();
  }

  private drawPlayerHpBar(): void {
    const barW = 48;
    const barH = 6;
    const bx = this.playerX - barW / 2;
    const by = this.playerY + 41;
    const ratio = Phaser.Math.Clamp(this.playerHp / this.playerMaxHp, 0, 1);

    this.playerHpBg.clear();
    this.playerHpBg.fillStyle(0x2b153a, 0.72);
    this.playerHpBg.fillRoundedRect(bx - 1, by - 1, barW + 2, barH + 2, 3);

    const hpColor = ratio > 0.5 ? 0x52b788 : ratio > 0.25 ? 0xffbe0b : 0xff4d6d;
    this.playerHpFill.clear();
    if (ratio > 0) {
      this.playerHpFill.fillStyle(hpColor, 1);
      this.playerHpFill.fillRoundedRect(bx, by, barW * ratio, barH, 2.5);
    }
  }

  // ==================== 波次與刷怪 ====================

  private updateWavesAndSpawns(dtMs: number): void {
    const phase = getCurrentWavePhase(this.elapsedSec);

    // 檢查定時事件（包圍網、菁英、魔王）
    for (let i = 0; i < TIMED_EVENTS.length; i++) {
      if (this.triggeredEventIndices.has(i)) continue;
      const ev = TIMED_EVENTS[i];
      if (this.elapsedSec >= ev.atSec) {
        this.triggeredEventIndices.add(i);
        this.executeTimedEvent(ev, i, phase.hpMultiplier);
      }
    }

    // 常規波次刷怪
    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs <= 0) {
      this.spawnTimerMs = phase.spawnIntervalMs;
      const active = this.enemyPool.activeCount;
      const room = Math.max(0, phase.maxActive - active);
      const toSpawn = Math.min(phase.batchSize, room);
      for (let i = 0; i < toSpawn; i++) {
        const enemyId = pickWeightedEnemy(phase.enemies);
        this.spawnEnemyAtRing(enemyId, phase.hpMultiplier);
      }
    }
  }

  private executeTimedEvent(
    ev: TimedWaveEvent,
    eventIndex: number,
    hpMultiplier: number,
  ): void {
    this.showBanner(getEventBannerText(eventIndex, ev.bannerText), ev.bannerColor);

    if (ev.type === 'boss') {
      this.soundSynth.playBossWarning();
      this.cameras.main.shake(260, 0.008);
      const boss = this.spawnEnemyAtRing(ev.enemyId, 1.0);
      if (boss) {
        this.activeBoss = boss;
        this.bossBarContainer.setVisible(true);
        this.updateBossBar();
      }
    } else if (ev.type === 'elite') {
      this.soundSynth.playBossWarning();
      for (let i = 0; i < ev.count; i++) {
        this.spawnEnemyAtRing(ev.enemyId, hpMultiplier);
      }
    } else if (ev.type === 'ring_swarm') {
      const metrics = getViewportMetrics(this);
      const ringRadius = Math.max(metrics.width, metrics.height) * 0.55 + 60;
      for (let i = 0; i < ev.count; i++) {
        const angle = (i / ev.count) * Math.PI * 2;
        this.spawnEnemy(
          ev.enemyId,
          this.playerX + Math.cos(angle) * ringRadius,
          this.playerY + Math.sin(angle) * ringRadius,
          hpMultiplier,
        );
      }
    }
  }

  private spawnEnemyAtRing(enemyId: string, hpMultiplier: number): EnemyEntity | null {
    const metrics = getViewportMetrics(this);
    const viewR = Math.hypot(metrics.width * 0.5, metrics.height * 0.5) + 75;
    const angle = Math.random() * Math.PI * 2;
    return this.spawnEnemy(
      enemyId,
      this.playerX + Math.cos(angle) * viewR,
      this.playerY + Math.sin(angle) * viewR,
      hpMultiplier,
    );
  }

  private spawnEnemy(
    enemyId: string,
    x: number,
    y: number,
    hpMultiplier: number,
  ): EnemyEntity | null {
    const cfg = ENEMY_MAP[enemyId];
    if (!cfg) return null;
    const e = this.enemyPool.acquire();
    if (!e) return null;

    e.config = cfg;
    e.x = x;
    e.y = y;
    e.maxHp = Math.round(cfg.hp * hpMultiplier);
    e.hp = e.maxHp;

    e.sprite.setTexture(cfg.textureKey).setScale(cfg.scale * 0.72).setPosition(x, y);
    e.sprite.setDepth(cfg.isBoss ? 215 : cfg.isElite ? 210 : 200);
    e.shadow.setScale(cfg.scale * 0.8).setPosition(x, y + cfg.radius * 0.9);
    return e;
  }

  // ==================== 武器系統 ====================

  private updateWeapons(dt: number, dtMs: number): void {
    // 1. 環繞型：馬卡龍護盾
    const orbitStar = this.weaponStars['macaron_orbit'] ?? 0;
    if (orbitStar > 0) {
      const cfg = WEAPON_MAP['macaron_orbit'];
      const stats = getWeaponStats(cfg, orbitStar);
      this.orbitAngle += stats.speed * dt;
      const enemies = this.enemyPool.getActiveItems();

      for (let i = 0; i < this.orbitSprites.length; i++) {
        const sp = this.orbitSprites[i];
        if (i >= stats.count) {
          sp.setVisible(false);
          continue;
        }
        const a = this.orbitAngle + (i / stats.count) * Math.PI * 2;
        const ox = this.playerX + Math.cos(a) * stats.range;
        const oy = this.playerY + Math.sin(a) * stats.range;
        sp.setVisible(true)
          .setPosition(ox, oy)
          .setScale(0.74 * stats.areaScale)
          .setRotation(a * 1.4);

        const hitR = 20 * stats.areaScale;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (!e.active) continue;
          const dist = Math.hypot(e.x - ox, e.y - oy);
          if (dist < hitR + e.config.radius) {
            const lastHit = e.hitStamps['macaron_orbit'] ?? -9999;
            if (this.simTimeMs - lastHit >= 420) {
              e.hitStamps['macaron_orbit'] = this.simTimeMs;
              const pushAngle = Math.atan2(e.y - this.playerY, e.x - this.playerX);
              this.damageEnemy(e, stats.damage, Math.cos(pushAngle) * stats.knockback, Math.sin(pushAngle) * stats.knockback);
            }
          }
        }
      }
    }

    // 2. 延遲二段草莓衝擊波（滿星特典）
    for (let i = this.delayedNovaTimers.length - 1; i >= 0; i--) {
      this.delayedNovaTimers[i].remainMs -= dtMs;
      if (this.delayedNovaTimers[i].remainMs <= 0) {
        const item = this.delayedNovaTimers[i];
        this.delayedNovaTimers.splice(i, 1);
        this.spawnNovaRing(WEAPON_MAP['berry_nova'], item.star);
      }
    }

    // 3. 更新進行中的草莓衝擊波
    for (let i = this.activeNovas.length - 1; i >= 0; i--) {
      const nova = this.activeNovas[i];
      nova.elapsedMs += dtMs;
      const t = nova.elapsedMs / nova.durationMs;
      if (t >= 1) {
        nova.sprite.destroy();
        this.activeNovas.splice(i, 1);
        continue;
      }
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const curR = nova.maxRadius * easeOut;
      nova.x = this.playerX;
      nova.y = this.playerY;
      nova.sprite
        .setPosition(nova.x, nova.y)
        .setScale((curR * 2) / 160)
        .setAlpha(1 - t * 0.85);

      const enemies = this.enemyPool.getActiveItems();
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (!e.active || nova.hitIds.has(e.uid)) continue;
        const dist = Math.hypot(e.x - nova.x, e.y - nova.y);
        if (dist <= curR + e.config.radius) {
          nova.hitIds.add(e.uid);
          const a = Math.atan2(e.y - nova.y, e.x - nova.x);
          this.damageEnemy(e, nova.damage, Math.cos(a) * nova.knockback, Math.sin(a) * nova.knockback);
        }
      }
    }

    // 4. 被動定時回血：牛奶（★1~★3 每秒回復 1% / 2% / 3% 最大生命值）
    const milkStar = this.weaponStars['fresh_milk'] ?? 0;
    if (milkStar > 0 && this.playerHp > 0 && this.playerHp < this.playerMaxHp) {
      this.milkRegenTimerMs += dtMs;
      if (this.milkRegenTimerMs >= 1000) {
        this.milkRegenTimerMs -= 1000;
        const heal = Math.max(1, Math.round(this.playerMaxHp * milkStar * 0.01));
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
        this.spawnDamageText(this.playerX, this.playerY - 40, heal, false, '#74c0fc', '+');
        this.spawnBurstParticles(this.playerX, this.playerY, 0xa5d8ff, 3);
        this.drawPlayerHpBar();
      }
    } else {
      this.milkRegenTimerMs = 0;
    }

    // 5. 冷卻觸發型武器
    for (const w of WEAPONS) {
      const star = this.weaponStars[w.id] ?? 0;
      if (
        star <= 0 ||
        w.pattern === 'orbit_shield' ||
        w.pattern === 'passive_magnet' ||
        w.pattern === 'passive_speed' ||
        w.pattern === 'passive_regen' ||
        w.pattern === 'instant_heal'
      ) {
        continue;
      }

      this.weaponCooldowns[w.id] = (this.weaponCooldowns[w.id] ?? 0) - dtMs;
      if (this.weaponCooldowns[w.id] <= 0) {
        const stats = getWeaponStats(w, star);
        const fired = this.fireWeapon(w, star, stats);
        this.weaponCooldowns[w.id] = fired ? stats.cooldownMs : 180;
      }
    }
  }

  private fireWeapon(
    weapon: WeaponConfig,
    star: number,
    stats: ReturnType<typeof getWeaponStats>,
  ): boolean {
    switch (weapon.pattern) {
      case 'homing_bolt': {
        const target = this.findNearestEnemy(this.playerX, this.playerY, stats.range);
        const baseAngle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : Math.atan2(this.playerFacingY, this.playerFacingX);

        // 釋放魔法時揮動魔法棒，並從棒尖噴出星光！
        this.playerCat.triggerCast(baseAngle);
        const wandTip = this.playerCat.getWandTipWorldPos();
        this.spawnBurstParticles(wandTip.x, wandTip.y, 0xffd166, 3);

        const spread = 0.17;
        for (let i = 0; i < stats.count; i++) {
          const offset = (i - (stats.count - 1) / 2) * spread;
          const a = baseAngle + offset;
          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'homing_bolt';
          p.weaponId = weapon.id;
          p.x = wandTip.x;
          p.y = wandTip.y;
          p.vx = Math.cos(a) * stats.speed;
          p.vy = Math.sin(a) * stats.speed;
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.radius = 15 * stats.areaScale;
          p.maxLifeMs = 1150;
          p.pierceLeft = stats.pierce;
          p.spinSpeed = 9;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_star')
            .setPosition(p.x, p.y)
            .setScale(0.75 * stats.areaScale);
        }
        this.soundSynth.playShoot();
        return true;
      }

      case 'boomerang': {
        const target = this.findNearestEnemy(this.playerX, this.playerY, stats.range * 1.4);
        const baseAngle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : Math.atan2(this.playerFacingY, this.playerFacingX);

        this.playerCat.triggerCast(baseAngle);
        const wandTip = this.playerCat.getWandTipWorldPos();

        for (let i = 0; i < stats.count; i++) {
          const a = baseAngle + (i / stats.count) * Math.PI * 2 * (stats.count > 2 ? 1 : 0.5) - (stats.count === 2 ? Math.PI / 2 : 0);
          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'boomerang';
          p.weaponId = weapon.id;
          p.x = wandTip.x;
          p.y = wandTip.y;
          p.vx = Math.cos(a) * stats.speed;
          p.vy = Math.sin(a) * stats.speed;
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.radius = 20 * stats.areaScale;
          p.maxLifeMs = 2100;
          p.pierceLeft = 99;
          p.spinSpeed = 13;
          p.returning = false;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_boomerang')
            .setPosition(p.x, p.y)
            .setScale(0.82 * stats.areaScale);
        }
        this.soundSynth.playShoot();
        return true;
      }

      case 'nova_ring': {
        this.playerCat.triggerCast();
        this.spawnNovaRing(weapon, star);
        if (stats.count >= 2) {
          this.delayedNovaTimers.push({ remainMs: 280, star });
        }
        return true;
      }

      case 'mortar_bomb': {
        const enemies = this.enemyPool.getActiveItems();
        const visible: EnemyEntity[] = [];
        const metrics = getViewportMetrics(this);
        const maxDist = Math.max(metrics.width, metrics.height) * 0.52;
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (e.active && Math.hypot(e.x - this.playerX, e.y - this.playerY) < maxDist) {
            visible.push(e);
          }
        }
        if (visible.length === 0) return false;

        this.playerCat.triggerCast(-0.5);
        for (let i = 0; i < stats.count; i++) {
          const chosen = visible[Math.floor(Math.random() * visible.length)];
          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'mortar_bomb';
          p.weaponId = weapon.id;
          p.targetX = chosen.x + (Math.random() - 0.5) * 32;
          p.targetY = chosen.y + (Math.random() - 0.5) * 32;
          p.x = p.targetX - 90;
          p.y = p.targetY - 260;
          p.maxLifeMs = 520;
          p.vx = (p.targetX - p.x) / (p.maxLifeMs / 1000);
          p.vy = (p.targetY - p.y) / (p.maxLifeMs / 1000);
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.blastRadius = stats.range;
          p.radius = 20;
          p.pierceLeft = 99;
          p.spinSpeed = 10;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_meteor')
            .setPosition(p.x, p.y)
            .setScale(0.88 * stats.areaScale);
        }
        this.soundSynth.playShoot();
        return true;
      }

      case 'chain_spark': {
        const first = this.findNearestEnemy(this.playerX, this.playerY, stats.range);
        if (!first) return false;

        const firstAngle = Math.atan2(first.y - this.playerY, first.x - this.playerX);
        this.playerCat.triggerCast(firstAngle);
        const wandTip = this.playerCat.getWandTipWorldPos();

        const visited = new Set<number>();
        const points: { x: number; y: number }[] = [{ x: wandTip.x, y: wandTip.y }];
        let cur: EnemyEntity | null = first;

        for (let jump = 0; jump < stats.count && cur; jump++) {
          visited.add(cur.uid);
          points.push({ x: cur.x, y: cur.y });
          this.spawnBurstParticles(cur.x, cur.y, 0xffbe0b, 4);
          const a = Math.atan2(cur.y - this.playerY, cur.x - this.playerX);
          this.damageEnemy(cur, stats.damage, Math.cos(a) * stats.knockback, Math.sin(a) * stats.knockback);
          cur = this.findNearestEnemy(cur.x, cur.y, 175, visited);
        }

        this.lightningArcs.push({ points, lifeMs: 0, maxLifeMs: 200 });
        this.soundSynth.playSpark();
        return true;
      }

      case 'rolling_line': {
        // 滾滾曲奇：朝當時移動方向（上、下、左、右）直線滾出巨型圓形曲奇，碾壓並強制擊退敵人，滾出畫面後消失
        const dirX = this.playerCardinalX;
        const dirY = this.playerCardinalY;
        const rollAngle = Math.atan2(dirY, dirX);
        this.playerCat.triggerCast(rollAngle);

        const perpX = -dirY;
        const perpY = dirX;
        const laneSpacing = 44 * stats.areaScale;

        for (let i = 0; i < stats.count; i++) {
          const offset = (i - (stats.count - 1) / 2) * laneSpacing;
          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'rolling_line';
          p.weaponId = weapon.id;
          p.x = this.playerX + dirX * 18 + perpX * offset;
          p.y = this.playerY + dirY * 18 + perpY * offset;
          p.vx = dirX * stats.speed;
          p.vy = dirY * stats.speed;
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.radius = 25 * stats.areaScale;
          p.maxLifeMs = 4800; // 安全上限，實際出畫面即立刻回收
          p.pierceLeft = 99;
          p.spinSpeed = (dirX < 0 ? -1 : 1) * 10.5;
          p.forceKnockback = true;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_cookie')
            .setPosition(p.x, p.y)
            .setScale(0.86 * stats.areaScale);
        }
        this.spawnBurstParticles(this.playerX + dirX * 18, this.playerY + dirY * 18, 0xf0b35a, 4);
        this.soundSynth.playShoot();
        return true;
      }

      case 'ricochet_marble': {
        // 彈珠波子糖：鎖定最近目標射出小小波子糖，命中後反彈到其他方向，反彈次數歸零後消失
        const targets = this.findNearestEnemies(this.playerX, this.playerY, stats.range, stats.count);
        const baseAngle =
          targets.length > 0
            ? Math.atan2(targets[0].y - this.playerY, targets[0].x - this.playerX)
            : Math.atan2(this.playerFacingY, this.playerFacingX);

        this.playerCat.triggerCast(baseAngle);
        const wandTip = this.playerCat.getWandTipWorldPos();

        for (let i = 0; i < stats.count; i++) {
          let a = baseAngle;
          if (targets.length > 0) {
            const tgt = targets[i % targets.length];
            a = Math.atan2(tgt.y - wandTip.y, tgt.x - wandTip.x);
            if (i >= targets.length) {
              a += (i % 2 === 0 ? 1 : -1) * 0.16;
            }
          } else {
            a = baseAngle + (i - (stats.count - 1) / 2) * 0.2;
          }

          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'ricochet_marble';
          p.weaponId = weapon.id;
          p.x = wandTip.x;
          p.y = wandTip.y;
          p.vx = Math.cos(a) * stats.speed;
          p.vy = Math.sin(a) * stats.speed;
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.radius = 11 * stats.areaScale;
          p.maxLifeMs = 3400;
          p.pierceLeft = stats.pierce; // 剩餘可反彈次數（★1~★5：2~6 次）
          p.spinSpeed = 14;
          p.lastHitUid = -1;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_marble')
            .setPosition(p.x, p.y)
            .setScale(0.65 * stats.areaScale);
        }
        this.soundSynth.playShoot();
        return true;
      }

      case 'explode_pearl': {
        // 爆炸珍珠糖：依距離由近到遠分別鎖定第 1、第 2…個最近目標射出，命中敵人即發生繽紛大爆炸！
        const targets = this.findNearestEnemies(this.playerX, this.playerY, 460, stats.count);
        if (targets.length === 0) return false;

        const leadAngle = Math.atan2(targets[0].y - this.playerY, targets[0].x - this.playerX);
        this.playerCat.triggerCast(leadAngle);
        const wandTip = this.playerCat.getWandTipWorldPos();

        for (let i = 0; i < stats.count; i++) {
          const tgt = targets[i % targets.length];
          let a = Math.atan2(tgt.y - wandTip.y, tgt.x - wandTip.x);
          if (i >= targets.length) {
            a += (i % 2 === 0 ? 1 : -1) * 0.15;
          }
          const p = this.projectilePool.acquire();
          if (!p) break;
          p.pattern = 'explode_pearl';
          p.weaponId = weapon.id;
          p.x = wandTip.x;
          p.y = wandTip.y;
          p.vx = Math.cos(a) * stats.speed;
          p.vy = Math.sin(a) * stats.speed;
          p.damage = stats.damage;
          p.knockback = stats.knockback;
          p.blastRadius = stats.range; // 隨星級擴大的爆炸半徑
          p.radius = 11 * Math.min(1.3, stats.areaScale);
          p.maxLifeMs = 1450;
          p.pierceLeft = 1;
          p.spinSpeed = 8;
          p.sprite
            .setTexture(weapon.projectileKey ?? 'proj_pearl')
            .setPosition(p.x, p.y)
            .setScale(0.68 * Math.min(1.25, 0.92 + stats.areaScale * 0.1));
        }
        this.soundSynth.playShoot();
        return true;
      }

      default:
        return false;
    }
  }

  private spawnNovaRing(weapon: WeaponConfig, star: number): void {
    const stats = getWeaponStats(weapon, star);
    const sp = this.add
      .image(this.playerX, this.playerY, weapon.projectileKey ?? 'proj_nova')
      .setDepth(235)
      .setScale(0.1);
    this.activeNovas.push({
      sprite: sp,
      x: this.playerX,
      y: this.playerY,
      maxRadius: stats.range,
      elapsedMs: 0,
      durationMs: 380,
      damage: stats.damage,
      knockback: stats.knockback,
      hitIds: new Set<number>(),
    });
    this.soundSynth.playBoom();
  }

  private findNearestEnemy(
    fromX: number,
    fromY: number,
    maxDist: number,
    exclude?: Set<number>,
  ): EnemyEntity | null {
    const enemies = this.enemyPool.getActiveItems();
    let best: EnemyEntity | null = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active) continue;
      if (exclude && exclude.has(e.uid)) continue;
      const dx = e.x - fromX;
      const dy = e.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  /** 找出距離內最近的 N 隻活躍敵人（由近到遠排序），供爆炸珍珠糖與彈珠波子糖鎖定 */
  private findNearestEnemies(
    fromX: number,
    fromY: number,
    maxDist: number,
    limit: number,
  ): EnemyEntity[] {
    const enemies = this.enemyPool.getActiveItems();
    const maxD2 = maxDist * maxDist;
    const list: { e: EnemyEntity; d2: number }[] = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active) continue;
      const dx = e.x - fromX;
      const dy = e.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= maxD2) {
        list.push({ e, d2 });
      }
    }
    list.sort((a, b) => a.d2 - b.d2);
    return list.slice(0, limit).map((item) => item.e);
  }

  // ==================== 投射物更新與碰撞 ====================

  private updateProjectiles(dt: number, dtMs: number): void {
    const enemies = this.enemyPool.getActiveItems();

    this.projectilePool.forEachActive((p) => {
      if (this.state !== 'playing') return;
      p.lifeMs += dtMs;
      if (p.lifeMs >= p.maxLifeMs) {
        if (p.pattern === 'mortar_bomb') {
          this.explodeMeteor(p);
        }
        this.projectilePool.release(p);
        return;
      }

      if (p.pattern === 'boomerang') {
        if (!p.returning && p.lifeMs > 560) {
          p.returning = true;
          p.hitIds.clear(); // 回程可再次造成傷害！
        }
        if (p.returning) {
          const dx = this.playerX - p.x;
          const dy = this.playerY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 26) {
            this.projectilePool.release(p);
            return;
          }
          const pull = 780 * dt;
          p.vx += (dx / dist) * pull;
          p.vy += (dy / dist) * pull;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 470) {
            p.vx = (p.vx / spd) * 470;
            p.vy = (p.vy / spd) * 470;
          }
        } else {
          p.vx *= 1 - 1.15 * dt;
          p.vy *= 1 - 1.15 * dt;
        }
      } else if (p.pattern === 'homing_bolt') {
        // 溫和追蹤附近目標，手感更流暢
        const target = this.findNearestEnemy(p.x, p.y, 170, p.hitIds);
        if (target) {
          const desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const curAngle = Math.atan2(p.vy, p.vx);
          const spd = Math.hypot(p.vx, p.vy);
          const diff = Phaser.Math.Angle.Wrap(desiredAngle - curAngle);
          const nextAngle = curAngle + Phaser.Math.Clamp(diff, -3.5 * dt, 3.5 * dt);
          p.vx = Math.cos(nextAngle) * spd;
          p.vy = Math.sin(nextAngle) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y);
      p.sprite.rotation += p.spinSpeed * dt;

      if (p.pattern === 'mortar_bomb') return;

      // 滾滾曲奇：滾出畫面邊界立刻消失不回頭
      if (p.pattern === 'rolling_line') {
        const view = this.cameras.main.worldView;
        const pad = p.radius + 26;
        if (
          p.x < view.x - pad ||
          p.x > view.right + pad ||
          p.y < view.y - pad ||
          p.y > view.bottom + pad
        ) {
          this.projectilePool.release(p);
          return;
        }
      }

      // 碰撞判定
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (!e.active) continue;
        if (p.pattern === 'ricochet_marble') {
          if (e.uid === p.lastHitUid) continue;
        } else if (p.hitIds.has(e.uid)) {
          continue;
        }

        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= p.radius + e.config.radius) {
          const spd = Math.max(1, Math.hypot(p.vx, p.vy));

          // 1. 爆炸珍珠糖：觸敵立刻發生繽紛範圍爆炸並消失
          if (p.pattern === 'explode_pearl') {
            this.explodePearl(p);
            this.projectilePool.release(p);
            break;
          }

          // 2. 彈珠波子糖：造成傷害後反彈到其他目標/方向，剩餘反彈次數為 0 則自動消失
          if (p.pattern === 'ricochet_marble') {
            const hitUid = e.uid;
            const hitX = e.x;
            const hitY = e.y;
            this.damageEnemy(e, p.damage, (p.vx / spd) * p.knockback, (p.vy / spd) * p.knockback);
            this.spawnBurstParticles(p.x, p.y, 0x4cc9f0, 4);

            if (p.pierceLeft <= 0) {
              this.projectilePool.release(p);
              break;
            }

            p.pierceLeft--;
            p.lastHitUid = hitUid;
            p.lifeMs = Math.min(p.lifeMs, p.maxLifeMs - 1400);

            // 優先反彈向附近另一隻敵人，若無鄰近敵人則朝反射角＋隨機偏折彈射到其他地方
            const exclude = new Set<number>([hitUid]);
            const nextTarget = this.findNearestEnemy(hitX, hitY, 270, exclude);
            let bounceAngle: number;
            if (nextTarget) {
              bounceAngle = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
            } else {
              const awayAngle = Math.atan2(p.y - hitY, p.x - hitX);
              bounceAngle = awayAngle + (Math.random() - 0.5) * 1.4;
            }
            p.vx = Math.cos(bounceAngle) * spd;
            p.vy = Math.sin(bounceAngle) * spd;
            p.x += Math.cos(bounceAngle) * 10;
            p.y += Math.sin(bounceAngle) * 10;
            p.sprite.setPosition(p.x, p.y);
            break;
          }

          // 3. 一般穿透投射物（星星魔彈、迴旋棒棒糖、滾滾曲奇）
          p.hitIds.add(e.uid);
          this.damageEnemy(
            e,
            p.damage,
            (p.vx / spd) * p.knockback,
            (p.vy / spd) * p.knockback,
            p.forceKnockback,
          );
          if (p.pattern === 'rolling_line') {
            this.spawnBurstParticles(e.x, e.y, 0xf0b35a, 3);
          }
          p.pierceLeft--;
          if (p.pierceLeft <= 0) {
            this.projectilePool.release(p);
            break;
          }
        }
      }
    });
  }

  private explodePearl(p: ProjectileEntity): void {
    const enemies = this.enemyPool.getActiveItems();
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e.active) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= p.blastRadius + e.config.radius) {
        const a = Math.atan2(e.y - p.y, e.x - p.x);
        this.damageEnemy(e, p.damage, Math.cos(a) * p.knockback, Math.sin(a) * p.knockback);
      }
    }

    // 繽紛多彩糖果爆炸粒子與擴散光圈
    this.spawnBurstParticles(p.x, p.y, 0xff5d8f, 6);
    this.spawnBurstParticles(p.x, p.y, 0xffd166, 5);
    this.spawnBurstParticles(p.x, p.y, 0x72efdd, 5);
    this.spawnBurstParticles(p.x, p.y, 0xc77dff, 4);
    this.explosionRings.push(
      { x: p.x, y: p.y, maxRadius: p.blastRadius, lifeMs: 0, maxLifeMs: 260, color: 0xff5d8f },
      { x: p.x, y: p.y, maxRadius: p.blastRadius * 0.78, lifeMs: 0, maxLifeMs: 220, color: 0xffd166 },
    );
    this.soundSynth.playBoom();
    this.cameras.main.shake(65, 0.0022);
  }

  private explodeMeteor(p: ProjectileEntity): void {
    const enemies = this.enemyPool.getActiveItems();
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e.active) continue;
      const dist = Math.hypot(e.x - p.targetX, e.y - p.targetY);
      if (dist <= p.blastRadius + e.config.radius) {
        const a = Math.atan2(e.y - p.targetY, e.x - p.targetX);
        this.damageEnemy(e, p.damage, Math.cos(a) * p.knockback, Math.sin(a) * p.knockback);
      }
    }

    this.spawnBurstParticles(p.targetX, p.targetY, 0xc77dff, 10);
    this.spawnBurstParticles(p.targetX, p.targetY, 0xffd166, 6);
    this.soundSynth.playBoom();
    this.cameras.main.shake(90, 0.003);
  }

  // ==================== 敵人更新與受擊 ====================

  private updateEnemies(dt: number, dtMs: number): void {
    const enemies = this.enemyPool.getActiveItems();
    const metrics = getViewportMetrics(this);
    const despawnDist = Math.max(metrics.width, metrics.height) * 0.78 + 260;

    // 1. 輕量鄰居軟分離（避免怪物重疊成一團，同時保持 O(n) 附近極低開銷）
    const count = enemies.length;
    for (let i = 0; i < count; i++) {
      const a = enemies[i];
      if (!a.active) continue;
      // 僅比較後面少量鄰居以節省手機 CPU
      const limit = Math.min(count, i + 10);
      for (let j = i + 1; j < limit; j++) {
        const b = enemies[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.config.radius + b.config.radius) * 0.85;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minDist * minDist) {
          const d = Math.sqrt(d2);
          const push = ((minDist - d) / minDist) * 42 * dt;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // 2. 更新每隻精靈移動、動畫與主角碰撞
    this.enemyPool.forEachActive((e) => {
      if (this.state !== 'playing') return;
      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));

      // 離太遠的小怪自動瞬移到視野邊緣，保持滿場刺激
      if (!e.config.isBoss && dist > despawnDist) {
        const angle = Math.atan2(this.playerFacingY, this.playerFacingX) + (Math.random() - 0.5) * 2.2;
        const spawnR = Math.hypot(metrics.width * 0.5, metrics.height * 0.5) + 65;
        e.x = this.playerX + Math.cos(angle) * spawnR;
        e.y = this.playerY + Math.sin(angle) * spawnR;
      }

      let vx = (dx / dist) * e.config.speed;
      let vy = (dy / dist) * e.config.speed;

      // 行為差異
      if (e.config.behavior === 'weave') {
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const wave = Math.sin(this.simTimeMs * 0.005 + e.wobblePhase) * 44;
        vx += perpX * wave;
        vy += perpY * wave;
      } else if (e.config.behavior === 'boss_dash') {
        if (e.dashActiveMs > 0) {
          e.dashActiveMs -= dtMs;
          vx = e.dashVx;
          vy = e.dashVy;
        } else {
          e.dashCooldownMs -= dtMs;
          if (e.dashCooldownMs <= 0) {
            e.dashCooldownMs = 4200;
            e.dashActiveMs = 680;
            e.dashVx = (dx / dist) * (e.config.speed * 2.75);
            e.dashVy = (dy / dist) * (e.config.speed * 2.75);
            this.spawnBurstParticles(e.x, e.y, 0xffd166, 8);
            // 國王衝刺時順手召喚 2 隻蘇打小兵
            if (this.enemyPool.activeCount < 90) {
              this.spawnEnemy('soda_slime', e.x + 48, e.y, 1.5);
              this.spawnEnemy('soda_slime', e.x - 48, e.y, 1.5);
            }
          }
        }
      }

      // 擊退衰減
      e.x += (vx + e.knockVx) * dt;
      e.y += (vy + e.knockVy) * dt;
      e.knockVx *= Math.pow(0.06, dt);
      e.knockVy *= Math.pow(0.06, dt);

      // Q 彈果凍搖晃動畫
      e.wobblePhase += dt * (e.config.isBoss ? 6 : 9);
      const squash = Math.sin(e.wobblePhase) * 0.06;
      const baseScale = e.config.scale * 0.72;
      e.sprite.setPosition(e.x, e.y);
      e.sprite.setScale(baseScale * (1 + squash), baseScale * (1 - squash));
      e.sprite.setFlipX(dx < 0);
      e.shadow.setPosition(e.x, e.y + e.config.radius * 0.92);

      // 受擊白閃恢復
      if (e.flashMs > 0) {
        e.flashMs -= dtMs;
        if (e.flashMs <= 0) {
          e.sprite.clearTint();
        }
      }

      // 接觸主角判定
      if (this.playerInvulnMs <= 0 && dist < e.config.radius + 16) {
        this.hurtPlayer(e.config.contactDamage, e.x, e.y);
      }
    });
  }

  private damageEnemy(
    e: EnemyEntity,
    damage: number,
    knockX: number,
    knockY: number,
    forceKnockback = false,
  ): void {
    if (!e.active) return;

    e.hp -= damage;
    e.flashMs = 85;
    e.sprite.setTintFill(0xffffff);

    const resist = forceKnockback
      ? Math.max(0.32, 1 - e.config.knockbackResist)
      : 1 - e.config.knockbackResist;
    e.knockVx += knockX * resist;
    e.knockVy += knockY * resist;

    // 滾滾曲奇強制位移：立刻推動目標後退，帶來明顯碾壓退擊手感
    if (forceKnockback) {
      const kLen = Math.max(1, Math.hypot(knockX, knockY));
      const pushDist = e.config.isBoss ? 8 : e.config.isElite ? 14 : 22;
      e.x += (knockX / kLen) * pushDist;
      e.y += (knockY / kLen) * pushDist;
    }

    this.spawnDamageText(e.x, e.y - e.config.radius, damage, e.config.isBoss || e.config.isElite);
    this.soundSynth.playHit();

    if (e.config.isBoss) {
      this.updateBossBar();
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const { x, y, config } = e;
    this.kills++;
    this.soundSynth.playKill();
    this.spawnBurstParticles(x, y, config.tintColor, config.isBoss ? 24 : config.isElite ? 14 : 6);

    // 掉落經驗星星
    this.spawnExpStar(x, y, config.exp);

    // 菁英額外掉落磁鐵或回血蛋糕
    if (config.isElite) {
      const dropKind = this.playerHp < this.playerMaxHp * 0.72 ? 'cake' : 'magnet';
      this.spawnSpecialPickup(x + 20, y, dropKind);
      this.spawnExpStar(x - 18, y + 12, 12);
    } else if (Math.random() < 0.014) {
      this.spawnSpecialPickup(x, y, Math.random() < 0.55 ? 'cake' : 'magnet');
    }

    const wasBoss = !!config.isBoss;
    this.enemyPool.release(e);

    if (wasBoss) {
      this.activeBoss = null;
      this.bossBarContainer.setVisible(false);
      this.bossDefeated = true;
      this.finishGame(true);
    }
  }

  private hurtPlayer(damage: number, fromX: number, fromY: number): void {
    this.playerHp = Math.max(0, this.playerHp - damage);
    this.playerInvulnMs = 560;
    this.soundSynth.playHurt();
    this.cameras.main.shake(120, 0.006);

    const a = Math.atan2(this.playerY - fromY, this.playerX - fromX);
    this.playerX += Math.cos(a) * 14;
    this.playerY += Math.sin(a) * 14;
    this.playerCat.setPosition(this.playerX, this.playerY);

    this.spawnDamageText(this.playerX, this.playerY - 40, damage, false, '#ff4d6d');

    if (this.playerHp <= 0) {
      this.startDyingSequence();
      return;
    }

    // 露出吃痛表情與後仰受擊動作
    this.playerCat.triggerHurt(fromX);
    this.drawPlayerHpBar();
  }

  private startDyingSequence(): void {
    this.state = 'dying';
    this.dyingTimerMs = 1450;
    this.joystick.setEnabled(false);
    this.upgradeModal.hide();
    this.pauseModal.hide();
    this.playerHpBg.clear();
    this.playerHpFill.clear();
    this.soundSynth.playGameOver();

    // 播放貓貓撲通倒下並趴在地上的動畫，落地時噴出可愛小塵土星光
    this.playerCat.triggerKo(() => {
      this.spawnBurstParticles(this.playerX, this.playerY + 24, 0xfff3b0, 8);
      this.spawnBurstParticles(this.playerX, this.playerY + 24, 0xffd6e7, 6);
      this.cameras.main.shake(90, 0.004);
    });
  }

  private updateBossBar(): void {
    if (!this.activeBoss || !this.activeBoss.active) return;
    const ratio = Phaser.Math.Clamp(this.activeBoss.hp / this.activeBoss.maxHp, 0, 1);
    this.bossBarFill.clear();
    if (ratio > 0) {
      this.bossBarFill.fillStyle(0xff4d6d, 1);
      this.bossBarFill.fillRoundedRect(-137, -7, 274 * ratio, 14, 7);
    }
  }

  // ==================== 經驗星星與道具拾取 ====================

  private spawnExpStar(x: number, y: number, value: number): void {
    // 若場上星星已接近上限，直接合併進最近的星星避免手機降頻
    if (this.pickupPool.activeCount >= 180) {
      const actives = this.pickupPool.getActiveItems();
      for (let i = actives.length - 1; i >= 0; i--) {
        const p = actives[i];
        if (p.active && p.kind === 'exp') {
          p.value += value;
          return;
        }
      }
    }

    const p = this.pickupPool.acquire();
    if (!p) return;
    p.kind = 'exp';
    p.x = x;
    p.y = y;
    p.value = value;
    const tex = value >= 12 ? 'exp_star_big' : value >= 4 ? 'exp_star_med' : 'exp_star_small';
    p.sprite.setTexture(tex).setPosition(x, y).setScale(0.75);
  }

  private spawnSpecialPickup(x: number, y: number, kind: 'magnet' | 'cake'): void {
    const p = this.pickupPool.acquire();
    if (!p) return;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.value = kind === 'cake' ? 35 : 0;
    p.sprite
      .setTexture(kind === 'cake' ? 'pickup_cake' : 'pickup_magnet')
      .setPosition(x, y)
      .setScale(0.85);
  }

  private updatePickups(dt: number, _dtMs: number): void {
    const magnetStar = this.weaponStars['sugar_magnet'] ?? 0;
    const attractRadius = 92 * (1 + magnetStar * 0.45);

    this.pickupPool.forEachActive((p) => {
      if (this.state !== 'playing') return;
      const dx = this.playerX - p.x;
      const dy = this.playerY - p.y;
      const dist = Math.hypot(dx, dy);

      if (!p.magnetized && dist < attractRadius) {
        p.magnetized = true;
      }

      if (p.magnetized) {
        const speed = 460;
        const safeDist = Math.max(1, dist);
        p.x += (dx / safeDist) * speed * dt;
        p.y += (dy / safeDist) * speed * dt;
        p.sprite.setPosition(p.x, p.y);
      } else {
        p.bobPhase += dt * 4.5;
        p.sprite.setPosition(p.x, p.y + Math.sin(p.bobPhase) * 3);
      }

      if (dist < 26) {
        this.collectPickup(p);
      }
    });
  }

  private collectPickup(p: PickupEntity): void {
    if (p.kind === 'exp') {
      this.exp += p.value;
      this.soundSynth.playExp();
      this.pickupPool.release(p);

      if (this.exp >= this.expRequired) {
        this.exp -= this.expRequired;
        this.level++;
        this.expRequired = getExpRequiredForLevel(this.level);
        this.drawExpBar();
        this.openUpgradeModal();
      } else {
        this.drawExpBar();
      }
    } else if (p.kind === 'cake') {
      const heal = Math.round(this.playerMaxHp * 0.35);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
      this.spawnDamageText(this.playerX, this.playerY - 26, heal, false, '#52b788', '+');
      this.spawnBurstParticles(this.playerX, this.playerY, 0xff99c8, 10);
      this.soundSynth.playLevelUp();
      this.pickupPool.release(p);
    } else if (p.kind === 'magnet') {
      // 全場經驗星星瞬間磁吸飛向主角！
      this.pickupPool.forEachActive((item) => {
        if (item.kind === 'exp') item.magnetized = true;
      });
      this.showBanner(t().magnetBanner, 0x00b4d8);
      this.soundSynth.playLevelUp();
      this.pickupPool.release(p);
    }
  }

  // ==================== 三選一升級邏輯 ====================

  private openUpgradeModal(): void {
    this.state = 'upgrading';
    this.joystick.setEnabled(false);
    this.soundSynth.playLevelUp();

    const choices = this.rollUpgradeChoices();
    this.upgradeModal.show(this.level, choices, (picked) => {
      this.applyUpgradeChoice(picked);
      this.soundSynth.playSelect();
      if (this.exp >= this.expRequired) {
        this.exp -= this.expRequired;
        this.level++;
        this.expRequired = getExpRequiredForLevel(this.level);
        this.drawExpBar();
        this.openUpgradeModal();
        return;
      }
      this.state = 'playing';
      this.joystick.setEnabled(true);
    });
  }

  private rollUpgradeChoices(): UpgradeChoice[] {
    const candidates: UpgradeChoice[] = [];

    for (const w of WEAPONS) {
      if (w.pattern === 'instant_heal') continue;
      const cur = this.weaponStars[w.id] ?? 0;
      if (cur >= w.maxStars) continue;
      const next = cur + 1;
      const tip = getWeaponStarTip(w, next - 1);
      candidates.push({ weapon: w, currentStar: cur, nextStar: next, tip });
    }

    // 洗牌抽取 3 張（若血量低於 65%，有機會混入草莓奶油派救急）
    Phaser.Utils.Array.Shuffle(candidates);
    const result = candidates.slice(0, 3);

    const healCfg = WEAPON_MAP['cream_heal'];
    if (
      healCfg &&
      ((this.playerHp < this.playerMaxHp * 0.65 && result.length >= 3 && Math.random() < 0.45) ||
        result.length < 3)
    ) {
      const healChoice: UpgradeChoice = {
        weapon: healCfg,
        currentStar: 0,
        nextStar: 1,
        tip: getWeaponStarTip(healCfg, 0),
      };
      if (result.length >= 3) {
        result[2] = healChoice;
      } else {
        while (result.length < 3) result.push(healChoice);
      }
    }

    return result;
  }

  private applyUpgradeChoice(choice: UpgradeChoice): void {
    const { weapon } = choice;
    if (weapon.pattern === 'instant_heal') {
      const heal = Math.round(this.playerMaxHp * 0.4);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
      this.spawnDamageText(this.playerX, this.playerY - 26, heal, false, '#52b788', '+');
      this.spawnBurstParticles(this.playerX, this.playerY, 0xff99c8, 12);
      return;
    }

    const next = Math.min((this.weaponStars[weapon.id] ?? 0) + 1, weapon.maxStars);
    this.weaponStars[weapon.id] = next;
    // 新獲得武器立刻觸發一次，爽感滿滿
    if (next === 1) {
      this.weaponCooldowns[weapon.id] = 120;
    }

    this.spawnBurstParticles(this.playerX, this.playerY, weapon.accentColor, 14);
    this.refreshWeaponTray();
  }

  // ==================== 特效粒子與傷害數字 ====================

  private spawnBurstParticles(x: number, y: number, tint: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const pt = this.particlePool.acquire();
      if (!pt) break;
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(a) * spd;
      pt.vy = Math.sin(a) * spd;
      pt.maxLifeMs = 240 + Math.random() * 160;
      pt.startScale = 0.42 + Math.random() * 0.36;
      pt.sprite.setPosition(x, y).setTint(tint).setScale(pt.startScale);
    }
  }

  private spawnDamageText(
    x: number,
    y: number,
    amount: number,
    isCrit = false,
    color?: string,
    prefix = '',
  ): void {
    const d = this.damageTextPool.acquire();
    if (!d) return;
    d.x = x + (Math.random() - 0.5) * 14;
    d.y = y;
    d.text
      .setText(`${prefix}${amount}`)
      .setPosition(d.x, d.y)
      .setFontSize(isCrit ? '20px' : '16px')
      .setColor(color ?? (isCrit ? '#ffd166' : '#ffffff'));
  }

  private updateVisualEffects(dt: number, dtMs: number): void {
    // 1. 粒子
    this.particlePool.forEachActive((pt) => {
      pt.lifeMs += dtMs;
      if (pt.lifeMs >= pt.maxLifeMs) {
        this.particlePool.release(pt);
        return;
      }
      const t = pt.lifeMs / pt.maxLifeMs;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 1 - 4 * dt;
      pt.vy *= 1 - 4 * dt;
      pt.sprite.setPosition(pt.x, pt.y).setAlpha(1 - t).setScale(pt.startScale * (1 - t * 0.6));
    });

    // 2. 浮動傷害數字
    this.damageTextPool.forEachActive((d) => {
      d.lifeMs += dtMs;
      if (d.lifeMs >= d.maxLifeMs) {
        this.damageTextPool.release(d);
        return;
      }
      const t = d.lifeMs / d.maxLifeMs;
      d.y += d.vy * dt;
      d.text.setPosition(d.x, d.y).setAlpha(1 - t * t);
    });

    // 3. 繪製閃電鏈與跳跳糖流星落點預警圈
    this.fxGraphics.clear();

    // 流星目標紅粉圈
    this.projectilePool.forEachActive((p) => {
      if (p.pattern !== 'mortar_bomb') return;
      const t = p.lifeMs / p.maxLifeMs;
      this.fxGraphics.lineStyle(3, 0xc77dff, 0.75);
      this.fxGraphics.strokeCircle(p.targetX, p.targetY, p.blastRadius);
      this.fxGraphics.fillStyle(0xc77dff, 0.14 + t * 0.22);
      this.fxGraphics.fillCircle(p.targetX, p.targetY, p.blastRadius * t);
    });

    // 繽紛珍珠糖爆炸光圈
    for (let i = this.explosionRings.length - 1; i >= 0; i--) {
      const ring = this.explosionRings[i];
      ring.lifeMs += dtMs;
      if (ring.lifeMs >= ring.maxLifeMs) {
        this.explosionRings.splice(i, 1);
        continue;
      }
      const t = ring.lifeMs / ring.maxLifeMs;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const r = ring.maxRadius * easeOut;
      const alpha = 1 - t;
      this.fxGraphics.fillStyle(ring.color, alpha * 0.24);
      this.fxGraphics.fillCircle(ring.x, ring.y, r);
      this.fxGraphics.lineStyle(4 * (1 - t * 0.5), ring.color, alpha * 0.9);
      this.fxGraphics.strokeCircle(ring.x, ring.y, r);
    }

    // 焦糖閃電弧
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.lifeMs += dtMs;
      if (arc.lifeMs >= arc.maxLifeMs) {
        this.lightningArcs.splice(i, 1);
        continue;
      }
      const alpha = 1 - arc.lifeMs / arc.maxLifeMs;
      this.fxGraphics.lineStyle(5, 0xffbe0b, alpha * 0.55);
      this.drawJaggedPolyline(arc.points);
      this.fxGraphics.lineStyle(2.2, 0xffffff, alpha);
      this.drawJaggedPolyline(arc.points);
    }

    // 4. 頂部通知橫幅淡出
    if (this.bannerTimerMs > 0) {
      this.bannerTimerMs -= dtMs;
      if (this.bannerTimerMs <= 400) {
        this.bannerContainer.setAlpha(Math.max(0, this.bannerTimerMs / 400));
      }
      if (this.bannerTimerMs <= 0) {
        this.bannerContainer.setVisible(false);
      }
    }
  }

  private drawJaggedPolyline(points: { x: number; y: number }[]): void {
    if (points.length < 2) return;
    this.fxGraphics.beginPath();
    this.fxGraphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const next = points[i];
      const midX = (prev.x + next.x) * 0.5 + (Math.random() - 0.5) * 18;
      const midY = (prev.y + next.y) * 0.5 + (Math.random() - 0.5) * 18;
      this.fxGraphics.lineTo(midX, midY);
      this.fxGraphics.lineTo(next.x, next.y);
    }
    this.fxGraphics.strokePath();
  }

  // ==================== HUD 更新與結算 ====================

  private updateHudTexts(): void {
    const remain = Math.max(0, Math.ceil(GAME_DURATION_SECONDS - this.elapsedSec));
    const mm = Math.floor(remain / 60);
    const ss = remain % 60;
    this.timerText.setText(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`);

    const phase = getCurrentWavePhase(this.elapsedSec);
    const phaseIdx = Math.max(0, WAVE_PHASES.indexOf(phase));
    this.waveText.setText(getWaveTitle(phaseIdx, phase.title));
    this.layoutLevelBadge(`Lv.${this.level}`);
    this.killText.setText(`🍬 ${this.kills}`);
  }

  // ==================== 暫停情報視窗與關螢幕自動暫停 ====================

  private handleHudPauseClick(): void {
    if (this.state !== 'playing') return;
    this.soundSynth.unlock();
    this.soundSynth.playSelect();
    this.openPauseModal('manual');
  }

  private openPauseModal(reason: 'manual' | 'auto'): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.pauseReason = reason;
    this.joystick.setEnabled(false);
    this.input.keyboard?.resetKeys();
    this.renderPauseModal(false);
  }

  private renderPauseModal(preserveScroll = false): void {
    const remainSec = Math.max(0, Math.ceil(GAME_DURATION_SECONDS - this.elapsedSec));
    const phase = getCurrentWavePhase(this.elapsedSec);
    const phaseIdx = Math.max(0, WAVE_PHASES.indexOf(phase));
    this.pauseModal.show(
      {
        level: this.level,
        exp: this.exp,
        expRequired: this.expRequired,
        hp: this.playerHp,
        maxHp: this.playerMaxHp,
        remainSec,
        kills: this.kills,
        waveTitle: getWaveTitle(phaseIdx, phase.title),
        weaponStars: { ...this.weaponStars },
        reason: this.pauseReason,
      },
      () => {
        this.resumeFromPause();
      },
      preserveScroll,
    );
  }

  private resumeFromPause(): void {
    if (this.state !== 'paused') return;
    this.soundSynth.unlock();
    this.soundSynth.playSelect();
    this.state = 'playing';
    this.joystick.setEnabled(true);
  }

  private registerLifecyclePauseHandlers(): void {
    this.cleanupLifecycleHandlers();

    this.onVisibilityChange = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        this.handleScreenHiddenOrBlurred();
      }
    };
    this.onPageHide = () => {
      this.handleScreenHiddenOrBlurred();
    };
    this.onWindowBlur = () => {
      this.handleScreenHiddenOrBlurred();
    };
    this.onPauseShortcutKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.state !== 'playing') return;
      if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
        event.preventDefault();
        this.handleHudPauseClick();
      }
    };

    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('keydown', this.onPauseShortcutKey);
  }

  private handleScreenHiddenOrBlurred(): void {
    this.soundSynth.suspend();
    this.joystick.reset();
    this.input.keyboard?.resetKeys();
    if (this.state === 'playing') {
      this.openPauseModal('auto');
    }
  }

  private cleanupLifecycleHandlers(): void {
    if (this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.onVisibilityChange = null;
    }
    if (this.onPageHide) {
      window.removeEventListener('pagehide', this.onPageHide);
      this.onPageHide = null;
    }
    if (this.onWindowBlur) {
      window.removeEventListener('blur', this.onWindowBlur);
      this.onWindowBlur = null;
    }
    if (this.onPauseShortcutKey) {
      window.removeEventListener('keydown', this.onPauseShortcutKey);
      this.onPauseShortcutKey = null;
    }
    this.pauseModal?.hide();
  }

  private finishGame(isVictory: boolean): void {
    this.state = isVictory ? 'victory' : 'gameover';
    this.joystick.setEnabled(false);
    this.upgradeModal.hide();
    this.pauseModal.hide();
    if (isVictory) {
      this.soundSynth.playVictory();
    } else {
      this.soundSynth.playGameOver();
    }
    this.showEndOverlay(isVictory);
  }
}
