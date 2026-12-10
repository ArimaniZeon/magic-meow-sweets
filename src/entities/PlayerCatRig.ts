import Phaser from 'phaser';

export type CatFaceMood = 'normal' | 'blink' | 'cast' | 'hurt' | 'ko';

/**
 * 三頭身可愛魔法少女貓貓角色控制器（可動骨骼 Container）
 *
 * 支援豐富肢體動作：
 * - 待機柔和呼吸、尾巴輕擺、自然眨眼與抖耳
 * - 移動步行（雙腳交替邁步抬爪、雙手擺動、披風隨風飄揚、頭身微傾）
 * - 轉向平滑翻轉與視線方向跟隨
 * - 釋放魔法攻擊時揮動魔法棒（舉棒蓄力 → 弧線揮擊 → 星芒閃光＋軌跡弧線＋閃亮施法表情）
 * - 受攻擊時吃痛表情（> < 眼＋淚珠＋痛歪嘴）、耳朵向後貼平、身體後仰退縮
 * - 輸掉死亡時撲通倒下並趴在地上（四肢攤平、披風垂落、帽子滑落、魔法棒掉在身旁、頭頂轉圈小暈星）
 */
export class PlayerCatRig {
  public readonly container: Phaser.GameObjects.Container;
  public readonly shadow: Phaser.GameObjects.Image;

  private readonly baseScale: number;

  // 骨骼階層節點
  private readonly flipNode: Phaser.GameObjects.Container;
  private readonly cape: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly backLeg: Phaser.GameObjects.Image;
  private readonly frontLeg: Phaser.GameObjects.Image;
  private readonly backArm: Phaser.GameObjects.Image;
  private readonly bodyGroup: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly collar: Phaser.GameObjects.Image;
  private readonly headGroup: Phaser.GameObjects.Container;
  private readonly backEar: Phaser.GameObjects.Image;
  private readonly frontEar: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Image;
  private readonly hat: Phaser.GameObjects.Image;
  private readonly frontArmGroup: Phaser.GameObjects.Container;
  private readonly wandPivot: Phaser.GameObjects.Container;
  private readonly wand: Phaser.GameObjects.Image;
  private readonly wandGlow: Phaser.GameObjects.Image;
  private readonly frontArm: Phaser.GameObjects.Image;
  private readonly wandTrail: Phaser.GameObjects.Graphics;
  private readonly dizzyGroup: Phaser.GameObjects.Container;
  private readonly dizzyStars: Phaser.GameObjects.Image[] = [];

  // 動畫狀態機數值
  private facingDir = 1; // +1 朝右, -1 朝左
  private visualFlipX = 1;
  private walkPhase = 0;
  private idleTime = 0;
  private blinkCooldown = 2.4;
  private blinkRemain = 0;
  private earTwitchTimer = 3.2;
  private earTwitchRemain = 0;
  private currentMood: CatFaceMood = 'normal';

  // 施法揮棒狀態
  private castRemain = 0;
  private castDuration = 0.3;
  private castTargetAngle = 0; // 本地弧度（相對於朝向）
  private castSwingDir = 1;

  // 受擊吃痛狀態
  private hurtRemain = 0;
  private hurtDuration = 0.56;
  private hurtDirX = -1;

  // 輸掉趴在地上（KO）狀態
  private isKo = false;
  private koElapsed = 0;
  private koImpactFired = false;
  private onKoImpact?: () => void;

  // 平滑速度慣性（讓披風與身體傾斜自然流暢）
  private smoothMoveX = 0;
  private smoothMoveY = 0;
  private hatLagY = -28.5;

  constructor(scene: Phaser.Scene, x = 0, y = 0, baseScale = 0.86, depth = 220) {
    this.baseScale = baseScale;

    this.shadow = scene.add
      .image(x, y + 34 * baseScale, 'shadow_blob')
      .setScale(1.05 * baseScale, 0.9 * baseScale)
      .setDepth(depth - 40);

    this.container = scene.add.container(x, y).setScale(baseScale).setDepth(depth);
    this.flipNode = scene.add.container(0, 0);

    // 1. 魔法少女披風（最底層）
    this.cape = scene.add.image(-3, -12, 'cat_cape').setOrigin(0.5, 0.16).setScale(0.56, 0.62);

    // 2. 毛茸茸大尾巴
    this.tail = scene.add.image(-10, 10, 'cat_tail').setOrigin(0.82, 0.72).setScale(0.54, 0.54);

    // 3. 雙腿（後腿與前腿）
    this.backLeg = scene.add
      .image(-5.5, 12, 'cat_leg_back')
      .setOrigin(0.5, 0.16)
      .setScale(0.5, 0.62);
    this.frontLeg = scene.add.image(5.5, 12, 'cat_leg').setOrigin(0.5, 0.16).setScale(0.5, 0.62);

    // 4. 後手（左手）
    this.backArm = scene.add
      .image(-11, -10, 'cat_arm_back')
      .setOrigin(0.5, 0.18)
      .setScale(0.48, 0.52);

    // 5. 毛茸茸身體＋魔法少女洋裝＋披風領結
    this.bodyGroup = scene.add.container(0, 0);
    this.body = scene.add.image(0, 0, 'cat_body').setOrigin(0.5, 0.5).setScale(0.52, 0.58);
    this.collar = scene.add.image(0, -12, 'cat_collar').setOrigin(0.5, 0.35).setScale(0.5, 0.5);
    this.bodyGroup.add([this.body, this.collar]);

    // 6. 頭部組（含獨立可動雙耳、毛茸茸貓頭、可切換表情、魔法帽）
    this.headGroup = scene.add.container(0, -14);
    this.backEar = scene.add
      .image(-10, -25, 'cat_ear')
      .setOrigin(0.5, 0.85)
      .setScale(0.44, 0.44)
      .setRotation(-0.24);
    this.frontEar = scene.add
      .image(10, -25, 'cat_ear')
      .setOrigin(0.5, 0.85)
      .setScale(0.44, 0.44)
      .setRotation(0.24);
    this.head = scene.add.image(0, -15, 'cat_head').setOrigin(0.5, 0.5).setScale(0.44, 0.44);
    this.face = scene.add
      .image(1.2, -14, 'cat_face_normal')
      .setOrigin(0.5, 0.5)
      .setScale(0.44, 0.44);
    this.hat = scene.add.image(-0.5, -28.5, 'cat_hat').setOrigin(0.5, 0.78).setScale(0.44, 0.44);
    this.headGroup.add([this.backEar, this.frontEar, this.head, this.face, this.hat]);

    // 7. 前手＋星羽魔法棒（握在貓爪裡！）
    this.frontArmGroup = scene.add.container(12, -10);
    this.wandPivot = scene.add.container(2, 16.5);
    this.wand = scene.add.image(0, 0, 'cat_wand').setOrigin(0.5, 0.78).setScale(0.52, 0.52);
    this.wandGlow = scene.add
      .image(0, -32, 'cat_wand_glow')
      .setOrigin(0.5, 0.5)
      .setScale(0.5)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.wandPivot.add([this.wand, this.wandGlow]);
    this.frontArm = scene.add.image(0, 0, 'cat_arm').setOrigin(0.5, 0.18).setScale(0.48, 0.52);
    this.frontArmGroup.add([this.wandPivot, this.frontArm]);

    // 8. 魔法棒揮動星光軌跡
    this.wandTrail = scene.add.graphics();

    this.flipNode.add([
      this.cape,
      this.tail,
      this.backLeg,
      this.frontLeg,
      this.backArm,
      this.bodyGroup,
      this.headGroup,
      this.frontArmGroup,
      this.wandTrail,
    ]);

    // 9. 暈倒轉圈小星星（掛在 container 外層，不隨左右翻轉）
    this.dizzyGroup = scene.add.container(0, -4).setVisible(false);
    for (let i = 0; i < 3; i++) {
      const star = scene.add.image(0, 0, 'cat_dizzy_star').setScale(0.45);
      this.dizzyStars.push(star);
      this.dizzyGroup.add(star);
    }

    this.container.add([this.flipNode, this.dizzyGroup]);
  }

  /** 重置到初始站立狀態 */
  public reset(x: number, y: number): void {
    this.facingDir = 1;
    this.visualFlipX = 1;
    this.walkPhase = 0;
    this.idleTime = 0;
    this.blinkCooldown = 2.4;
    this.blinkRemain = 0;
    this.castRemain = 0;
    this.hurtRemain = 0;
    this.isKo = false;
    this.koElapsed = 0;
    this.koImpactFired = false;
    this.onKoImpact = undefined;
    this.smoothMoveX = 0;
    this.smoothMoveY = 0;
    this.hatLagY = -28.5;

    this.container.setPosition(x, y).setScale(this.baseScale).setRotation(0).setAlpha(1);
    this.flipNode.setPosition(0, 0).setScale(1, 1).setRotation(0);
    this.shadow
      .setPosition(x, y + 34 * this.baseScale)
      .setScale(1.05 * this.baseScale, 0.9 * this.baseScale)
      .setAlpha(1);
    this.dizzyGroup.setVisible(false);
    this.wandTrail.clear();
    this.wandGlow.setAlpha(0);
    this.clearHurtTint();
    this.setFaceMood('normal');
    this.applyStandingPose(0, 0, 0);
  }

  public setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
    if (!this.isKo) {
      this.shadow.setPosition(x, y + 34 * this.baseScale);
    } else {
      this.shadow.setPosition(x, y + 29 * this.baseScale);
    }
  }

  public setDepth(depth: number): void {
    this.container.setDepth(depth);
    this.shadow.setDepth(depth - 40);
  }

  public setScrollFactor(x: number, y = x): void {
    this.container.setScrollFactor(x, y);
    this.shadow.setScrollFactor(x, y);
  }

  public setVisible(visible: boolean): void {
    this.container.setVisible(visible);
    this.shadow.setVisible(visible);
  }

  public getFacingDir(): number {
    return this.facingDir;
  }

  /** 取得魔法棒星端在世界座標的位置（方便魔法彈或閃電從棒尖射出！） */
  public getWandTipWorldPos(): { x: number; y: number } {
    const m = this.wandGlow.getWorldTransformMatrix();
    return { x: m.tx, y: m.ty };
  }

  /** 釋放魔法攻擊時呼叫：觸發揮動魔法棒與星芒閃光 */
  public triggerCast(worldAngle?: number): void {
    if (this.isKo) return;
    this.castDuration = 0.29;
    this.castRemain = this.castDuration;
    this.castSwingDir = this.castSwingDir === 1 ? -1 : 1;

    if (worldAngle !== undefined) {
      // 把世界角度轉成相對於貓貓當前朝向的局部傾角，讓揮棒自然朝向目標
      const dx = Math.cos(worldAngle) * this.facingDir;
      const dy = Math.sin(worldAngle);
      const localAngle = Math.atan2(dy, Math.max(0.25, dx));
      this.castTargetAngle = Phaser.Math.Clamp(localAngle, -0.75, 0.75);
    } else {
      this.castTargetAngle = 0;
    }
  }

  /** 受到攻擊時呼叫：觸發吃痛表情與後仰受擊肢體動作 */
  public triggerHurt(fromWorldX: number): void {
    if (this.isKo) return;
    this.hurtDuration = 0.56;
    this.hurtRemain = this.hurtDuration;
    const dx = this.container.x - fromWorldX;
    this.hurtDirX = dx >= 0 ? 1 : -1;
  }

  /** 輸掉死亡時呼叫：播放撲通倒下並趴在地上的動作 */
  public triggerKo(onImpact?: () => void): void {
    if (this.isKo) return;
    this.isKo = true;
    this.koElapsed = 0;
    this.koImpactFired = false;
    this.onKoImpact = onImpact;
    this.castRemain = 0;
    this.hurtRemain = 0;
    this.wandTrail.clear();
    this.wandGlow.setAlpha(0);
    this.clearHurtTint();
    this.setFaceMood('hurt'); // 倒下瞬間先露出吃痛表情，落地後轉暈呼呼 @ @ 臉
  }

  /** 每幀更新所有骨骼、表情與特效 */
  public update(dt: number, moveX: number, moveY: number, invulnMs = 0): void {
    this.idleTime += dt;

    if (this.isKo) {
      this.updateKoAnimation(dt);
      return;
    }

    // 平滑慣性速度
    const smoothK = Math.min(1, dt * 14);
    this.smoothMoveX += (moveX - this.smoothMoveX) * smoothK;
    this.smoothMoveY += (moveY - this.smoothMoveY) * smoothK;

    // 1. 轉向控制（移動左右時平滑翻轉朝向）
    if (Math.abs(moveX) > 0.1) {
      this.facingDir = moveX < 0 ? -1 : 1;
    }
    const flipSpeed = Math.min(1, dt * 20);
    this.visualFlipX += (this.facingDir - this.visualFlipX) * flipSpeed;
    // 防止縮放到接近 0 時視覺閃爍，保留微幅彈性擠壓轉身感
    const safeFlip = Math.abs(this.visualFlipX) < 0.08 ? 0.08 * this.facingDir : this.visualFlipX;
    this.flipNode.setScale(safeFlip, 1);

    // 2. 更新計時器（眨眼、抖耳、施法、受擊）
    if (this.castRemain > 0) this.castRemain = Math.max(0, this.castRemain - dt);
    if (this.hurtRemain > 0) this.hurtRemain = Math.max(0, this.hurtRemain - dt);

    this.blinkCooldown -= dt;
    if (this.blinkCooldown <= 0) {
      this.blinkRemain = 0.13;
      this.blinkCooldown = 2.4 + Math.random() * 2.4;
    }
    if (this.blinkRemain > 0) this.blinkRemain = Math.max(0, this.blinkRemain - dt);

    this.earTwitchTimer -= dt;
    if (this.earTwitchTimer <= 0) {
      this.earTwitchRemain = 0.22;
      this.earTwitchTimer = 2.6 + Math.random() * 3.0;
    }
    if (this.earTwitchRemain > 0) this.earTwitchRemain = Math.max(0, this.earTwitchRemain - dt);

    // 3. 決定表情優先序：吃痛 > 施法 > 眨眼 > 平常
    if (this.hurtRemain > 0) {
      this.setFaceMood('hurt');
    } else if (this.castRemain > 0) {
      this.setFaceMood('cast');
    } else if (this.blinkRemain > 0) {
      this.setFaceMood('blink');
    } else {
      this.setFaceMood('normal');
    }

    // 4. 步行/待機骨骼姿勢
    const speedMag = Phaser.Math.Clamp(Math.hypot(moveX, moveY), 0, 1.2);
    if (speedMag > 0.08) {
      this.walkPhase += dt * (11.5 + speedMag * 3.2);
    } else {
      // 停下來時平滑歸位到站姿
      this.walkPhase += dt * 3.2;
    }

    this.applyStandingPose(dt, speedMag, invulnMs);
  }

  private applyStandingPose(dt: number, speedMag: number, invulnMs: number): void {
    const isMoving = speedMag > 0.08;
    const walkWeight = isMoving ? Phaser.Math.Clamp(speedMag, 0.35, 1) : 0;

    // 步行週期曲線
    const stride = Math.sin(this.walkPhase);
    const bounce = isMoving ? Math.abs(Math.sin(this.walkPhase)) : 0;
    const breathe = Math.sin(this.idleTime * 3.4);

    // 上下移動時的細微前傾/方向感
    const forwardMove = this.smoothMoveX * this.facingDir;
    const dirLean = forwardMove * 0.09 + this.smoothMoveY * 0.04;

    // 受擊退縮與抖動
    let hurtProgress = 0;
    let hurtRecoilX = 0;
    let hurtRecoilRot = 0;
    let hurtSquash = 0;
    if (this.hurtRemain > 0) {
      hurtProgress = this.hurtRemain / this.hurtDuration; // 1 -> 0
      const shake = Math.sin(this.hurtRemain * 58) * 3.2 * hurtProgress;
      hurtRecoilX = this.hurtDirX * this.facingDir * 5.5 * hurtProgress + shake;
      hurtRecoilRot = -0.22 * hurtProgress;
      hurtSquash = Math.sin(hurtProgress * Math.PI) * 0.14;
    }

    // 整組身體彈跳與受擊擠壓
    const bodyY = -bounce * 4.4 - breathe * 0.9 * (1 - walkWeight) + hurtSquash * 6;
    this.flipNode.setPosition(hurtRecoilX, bodyY);
    this.flipNode.setRotation(dirLean + hurtRecoilRot + (isMoving ? stride * 0.045 : 0));

    // 陰影隨跳躍縮放
    const shadowScale = 1 - bounce * 0.12;
    this.shadow.setScale(1.05 * this.baseScale * shadowScale, 0.9 * this.baseScale * shadowScale);

    // --- 1. 雙腿步行擺動（抬爪＋前後交替跨步） ---
    const legSwing = stride * 0.62 * walkWeight;
    const frontLift = Math.max(0, -Math.cos(this.walkPhase)) * 5.2 * walkWeight;
    const backLift = Math.max(0, Math.cos(this.walkPhase)) * 5.2 * walkWeight;

    if (this.hurtRemain > 0.25) {
      // 受擊時雙腳驚嚇微縮抬起
      this.frontLeg.setPosition(6, 10 - hurtProgress * 3).setRotation(-0.32 * hurtProgress);
      this.backLeg.setPosition(-6, 10 - hurtProgress * 2).setRotation(0.28 * hurtProgress);
    } else {
      this.frontLeg
        .setPosition(5.5 + Math.sin(this.walkPhase) * 2.5 * walkWeight, 12 - frontLift)
        .setRotation(-legSwing - 0.04 * (1 - walkWeight));
      this.backLeg
        .setPosition(-5.5 - Math.sin(this.walkPhase) * 2.5 * walkWeight, 12 - backLift)
        .setRotation(legSwing + 0.04 * (1 - walkWeight));
    }

    // --- 2. 身體呼吸與微幅 Q 彈 ---
    const squashX = 1 + bounce * 0.045 - breathe * 0.015 + hurtSquash;
    const squashY = 1 - bounce * 0.045 + breathe * 0.018 - hurtSquash * 0.85;
    this.bodyGroup.setPosition(0, 0).setScale(squashX, squashY).setRotation(0);

    // --- 3. 魔法少女披風隨移動飄揚、施法鼓起 ---
    const castFlare = this.castRemain > 0 ? Math.sin((this.castRemain / this.castDuration) * Math.PI) : 0;
    const capeWind =
      0.1 +
      walkWeight * 0.34 +
      Math.sin(this.idleTime * 6.5 + this.walkPhase * 0.6) * (0.06 + walkWeight * 0.12) +
      castFlare * 0.28 -
      this.smoothMoveY * 0.12;
    this.cape
      .setPosition(-3 - walkWeight * 2.5, -12)
      .setRotation(capeWind)
      .setScale(0.56 + castFlare * 0.07 + walkWeight * 0.04, 0.62 + walkWeight * 0.05);

    // --- 4. 毛茸茸大尾巴搖擺（受擊時炸毛豎起！） ---
    if (this.hurtRemain > 0) {
      this.tail
        .setPosition(-10, 9)
        .setRotation(-0.48 * hurtProgress + Math.sin(this.idleTime * 45) * 0.12)
        .setScale(0.58, 0.58);
    } else {
      const tailFreq = isMoving ? 9.5 : 4.2;
      const tailAmp = isMoving ? 0.34 : 0.2;
      this.tail
        .setPosition(-10, 10)
        .setRotation(-0.08 + Math.sin(this.idleTime * tailFreq) * tailAmp)
        .setScale(0.54, 0.54);
    }

    // --- 5. 後手（左手）擺動 ---
    if (this.hurtRemain > 0) {
      // 受擊時雙手防禦性收起
      this.backArm
        .setPosition(-10, -10)
        .setRotation(0.85 * hurtProgress + 0.25);
    } else if (this.castRemain > 0) {
      // 施法時左手張開保持可愛平衡
      this.backArm
        .setPosition(-11.5, -10)
        .setRotation(0.55 + castFlare * 0.45);
    } else {
      this.backArm
        .setPosition(-11, -10)
        .setRotation(0.18 + legSwing * 0.85 + breathe * 0.04);
    }

    // --- 6. 前手＋星羽魔法棒（含釋放魔法揮棒動作與星光軌跡！） ---
    this.wandTrail.clear();
    if (this.hurtRemain > 0.14) {
      // 吃痛時雙手驚嚇往外張開，讓魔法棒側偏、完全不遮擋吃痛表情！
      this.frontArmGroup.setPosition(13.5, -9).setRotation(-0.18 + 0.45 * hurtProgress);
      this.wandPivot.setPosition(2, 16.5).setRotation(0.85 + 0.45 * hurtProgress);
      this.wandGlow.setAlpha(0);
    } else if (this.castRemain > 0) {
      // 施法揮棒三階段：舉棒蓄力(0~0.24) → 俐落弧線揮擊(0.24~0.68) → 彈性收勢(0.68~1)
      const p = 1 - this.castRemain / this.castDuration; // 0 -> 1
      let armRot: number;
      let wandRot: number;
      let glowAlpha = 0;
      let glowScale = 0.4;

      if (p < 0.24) {
        const k = p / 0.24;
        const ease = Phaser.Math.Easing.Quadratic.Out(k);
        armRot = Phaser.Math.Linear(-0.22, -1.78, ease);
        wandRot = Phaser.Math.Linear(0.55, 0.05, ease);
        glowAlpha = ease * 0.6;
        glowScale = 0.34 + ease * 0.2;
      } else if (p < 0.68) {
        const k = (p - 0.24) / 0.44;
        const ease = Phaser.Math.Easing.Back.Out(k, 1.35);
        const endArm = -0.3 + this.castTargetAngle * 0.45;
        armRot = Phaser.Math.Linear(-1.78, endArm, ease);
        wandRot = Phaser.Math.Linear(0.05, 1.2 + this.castTargetAngle * 0.35, ease);
        glowAlpha = 0.92 - k * 0.3;
        glowScale = 0.56 + Math.sin(k * Math.PI) * 0.22;

        // 繪製可愛星光揮棒弧線！
        const arcAlpha = Math.sin(k * Math.PI) * 0.88;
        this.wandTrail.lineStyle(5, 0xffd166, arcAlpha * 0.62);
        this.wandTrail.beginPath();
        this.wandTrail.arc(16, -6, 36, -1.85 + k * 0.35, -1.65 + k * 2.15, false);
        this.wandTrail.strokePath();

        this.wandTrail.lineStyle(2.4, 0xffffff, arcAlpha * 0.95);
        this.wandTrail.beginPath();
        this.wandTrail.arc(16, -6, 38, -1.75 + k * 0.45, -1.6 + k * 2.1, false);
        this.wandTrail.strokePath();
      } else {
        const k = (p - 0.68) / 0.32;
        const ease = Phaser.Math.Easing.Sine.Out(k);
        const startArm = -0.3 + this.castTargetAngle * 0.45;
        armRot = Phaser.Math.Linear(startArm, -0.22, ease);
        wandRot = Phaser.Math.Linear(1.2 + this.castTargetAngle * 0.35, 0.58, ease);
        glowAlpha = (1 - ease) * 0.6;
        glowScale = 0.52 * (1 - ease * 0.35);
      }

      this.frontArmGroup.setPosition(12.5, -10).setRotation(armRot);
      this.wandPivot.setPosition(2, 16.5).setRotation(wandRot);
      this.wandGlow
        .setAlpha(glowAlpha)
        .setScale(glowScale)
        .setRotation(this.idleTime * 9);
    } else {
      // 平常與步行自然握棒擺動（保持魔法棒向外側展開，不遮住可愛臉頰）
      const armWalk = -0.22 - legSwing * 0.34 + breathe * 0.04;
      this.frontArmGroup.setPosition(12, -10).setRotation(armWalk);
      this.wandPivot
        .setPosition(2, 16.5)
        .setRotation(0.62 + Math.sin(this.walkPhase) * 0.1 * walkWeight + breathe * 0.04);
      // 棒尖平時帶一點點星光呼吸微閃
      this.wandGlow
        .setAlpha(0.22 + Math.sin(this.idleTime * 5) * 0.1)
        .setScale(0.28)
        .setRotation(this.idleTime * 2.5);
    }

    // --- 7. 頭部、視線方向跟隨、雙耳抖動與帽子彈性滯後 ---
    const lookX = Phaser.Math.Clamp(this.smoothMoveX * this.facingDir, -1, 1) * 1.8;
    const lookY = Phaser.Math.Clamp(this.smoothMoveY, -1, 1) * 1.6;
    const headBob = -bounce * 1.2;
    const headRot =
      (this.hurtRemain > 0 ? -0.18 * hurtProgress : 0) +
      (this.castRemain > 0 ? -0.08 * castFlare : 0) +
      (isMoving ? Math.sin(this.walkPhase * 0.5) * 0.04 : breathe * 0.025);

    this.headGroup.setPosition(0, -14 + headBob).setRotation(headRot);
    this.face.setPosition(1.2 + lookX, -14 + lookY);

    // 雙耳動作：吃痛向後貼平、施法豎直、待機偶爾抖耳
    if (this.hurtRemain > 0) {
      const droop = 0.65 * hurtProgress;
      this.backEar.setRotation(-0.24 - droop);
      this.frontEar.setRotation(0.24 + droop);
    } else if (this.castRemain > 0) {
      this.backEar.setRotation(-0.14);
      this.frontEar.setRotation(0.14);
    } else {
      const twitch = this.earTwitchRemain > 0 ? Math.sin(this.earTwitchRemain * 42) * 0.22 : 0;
      const walkEar = bounce * 0.08;
      this.backEar.setRotation(-0.24 - walkEar);
      this.frontEar.setRotation(0.24 + walkEar + twitch);
    }

    // 帽子次級彈簧延遲（走跳時輕輕跟跳）
    const targetHatY = -28.5 - bounce * 1.8 - (this.hurtRemain > 0 ? hurtProgress * 2.5 : 0);
    this.hatLagY += (targetHatY - this.hatLagY) * Math.min(1, dt * 16);
    this.hat
      .setPosition(-0.5, this.hatLagY)
      .setRotation(-0.04 + (this.hurtRemain > 0 ? -0.14 * hurtProgress : -dirLean * 0.4));

    // --- 8. 受擊泛紅提示與無敵溫和閃爍（保持吃痛表情清晰可見！） ---
    if (this.hurtRemain > this.hurtDuration * 0.78) {
      this.setHurtTint(0xffdce5);
    } else {
      this.clearHurtTint();
    }

    if (invulnMs > 0) {
      this.container.setAlpha(Math.floor(invulnMs / 65) % 2 === 0 ? 0.72 : 1);
    } else {
      this.container.setAlpha(1);
    }
  }

  /** 輸掉死亡動畫：小跳踉蹌 → 撲通趴在地上（四肢攤平＋帽子滑落＋魔法棒掉旁邊＋頭頂轉圈小暈星） */
  private updateKoAnimation(dt: number): void {
    this.koElapsed += dt;
    this.container.setAlpha(1);

    // 倒下進度 0 -> 1（約 0.56 秒完成撲通落地）
    const fallDuration = 0.56;
    const rawT = Phaser.Math.Clamp(this.koElapsed / fallDuration, 0, 1);

    // 前 0.28 小跳踉蹌，之後撲通落地加一點點 Q 彈回震
    let jumpArc = 0;
    if (rawT < 0.72) {
      const k = rawT / 0.72;
      jumpArc = Math.sin(k * Math.PI) * -18;
    } else {
      const k = (rawT - 0.72) / 0.28;
      jumpArc = Math.sin(k * Math.PI) * -4.5;
    }

    const poseT = Phaser.Math.Easing.Cubic.Out(Math.min(1, rawT / 0.82));

    // 落地瞬間觸發回呼（噴出小塵土粒子＋表情切為暈倒 @ @ 臉）
    if (!this.koImpactFired && rawT >= 0.68) {
      this.koImpactFired = true;
      this.setFaceMood('ko');
      if (this.onKoImpact) {
        this.onKoImpact();
      }
    }

    // 趴在地上後的微弱呼吸起伏與無力小抽尾巴
    const restedT = Math.max(0, this.koElapsed - fallDuration);
    const faintBreath = Math.sin(restedT * 2.6) * 0.9 * (rawT >= 1 ? 1 : 0);
    const tailTwitch =
      rawT >= 1 && Math.sin(restedT * 1.4) > 0.92 ? Math.sin(restedT * 24) * 0.14 : 0;

    // 讓整個角色落地時穩穩貼在草地陰影上
    this.flipNode.setPosition(0, jumpArc).setRotation(0);
    this.shadow
      .setPosition(this.container.x, this.container.y + 29 * this.baseScale)
      .setScale(
        (1.05 + poseT * 0.68) * this.baseScale,
        (0.9 + poseT * 0.18) * this.baseScale,
      );

    // 1. 身體趴平貼地
    this.bodyGroup
      .setPosition(Phaser.Math.Linear(0, -6, poseT), Phaser.Math.Linear(0, 22 + faintBreath * 0.6, poseT))
      .setRotation(Phaser.Math.Linear(0, -1.42, poseT))
      .setScale(
        Phaser.Math.Linear(1, 0.95, poseT),
        Phaser.Math.Linear(1, 0.92 + faintBreath * 0.02, poseT),
      );

    // 2. 披風鋪在背上
    this.cape
      .setPosition(Phaser.Math.Linear(-3, -8, poseT), Phaser.Math.Linear(-12, 11 + faintBreath * 0.5, poseT))
      .setRotation(Phaser.Math.Linear(0.15, 1.32, poseT))
      .setScale(Phaser.Math.Linear(0.56, 0.58, poseT), Phaser.Math.Linear(0.62, 0.5, poseT));

    // 3. 雙腳向後攤平伸直在草地上
    this.backLeg
      .setPosition(Phaser.Math.Linear(-5.5, -24, poseT), Phaser.Math.Linear(12, 20, poseT))
      .setRotation(Phaser.Math.Linear(0.1, 1.48, poseT));
    this.frontLeg
      .setPosition(Phaser.Math.Linear(5.5, -20, poseT), Phaser.Math.Linear(12, 25, poseT))
      .setRotation(Phaser.Math.Linear(-0.1, 1.28, poseT));

    // 4. 尾巴無力垂放在後方草地上
    this.tail
      .setPosition(Phaser.Math.Linear(-10, -25, poseT), Phaser.Math.Linear(10, 17, poseT))
      .setRotation(Phaser.Math.Linear(-0.1, 0.52, poseT) + tailTwitch);

    // 5. 雙手無力往前趴攤在草地上
    this.backArm
      .setPosition(Phaser.Math.Linear(-11, 8, poseT), Phaser.Math.Linear(-10, 20, poseT))
      .setRotation(Phaser.Math.Linear(0.2, -1.32, poseT));
    this.frontArmGroup
      .setPosition(Phaser.Math.Linear(11, 12, poseT), Phaser.Math.Linear(-10, 24, poseT))
      .setRotation(Phaser.Math.Linear(-0.3, -1.16, poseT));

    // 6. 魔法棒從無力的貓掌旁滾落在地
    this.wandPivot
      .setPosition(Phaser.Math.Linear(1.5, 10, poseT), Phaser.Math.Linear(16.5, 22, poseT))
      .setRotation(Phaser.Math.Linear(0.45, 2.38, poseT));

    // 7. 頭趴在草地上（側臉面向鏡頭，清楚看到暈倒 @ @ 臉與垂下的雙耳）
    this.headGroup
      .setPosition(Phaser.Math.Linear(0, 19, poseT), Phaser.Math.Linear(-14, 24 + faintBreath * 0.4, poseT))
      .setRotation(Phaser.Math.Linear(0, 0.16, poseT));
    this.face.setPosition(1.2, -13.5);
    this.backEar.setRotation(Phaser.Math.Linear(-0.24, -1.02, poseT));
    this.frontEar.setRotation(Phaser.Math.Linear(0.24, 1.02, poseT));

    // 8. 魔法帽滑落滾到頭旁的草地上
    const hatT = Phaser.Math.Easing.Bounce.Out(Math.min(1, rawT * 1.05));
    this.hat
      .setPosition(Phaser.Math.Linear(-0.5, -36, hatT), Phaser.Math.Linear(-28.5, -14, hatT))
      .setRotation(Phaser.Math.Linear(-0.04, -0.58, hatT));

    // 9. 頭頂旋轉小暈星（落地後顯示並環繞旋轉）
    if (rawT >= 0.65) {
      const starAlpha = Phaser.Math.Clamp((rawT - 0.65) / 0.35, 0, 1);
      this.dizzyGroup
        .setVisible(true)
        .setPosition(19 * this.facingDir, -15)
        .setAlpha(starAlpha);

      for (let i = 0; i < this.dizzyStars.length; i++) {
        const a = this.koElapsed * 3.4 + (i * Math.PI * 2) / this.dizzyStars.length;
        const sx = Math.cos(a) * 18;
        const sy = Math.sin(a) * 6;
        const depthScale = 0.34 + (Math.sin(a) + 1) * 0.1;
        this.dizzyStars[i].setPosition(sx, sy).setScale(depthScale).setRotation(a * 1.2);
      }
    }
  }

  private setFaceMood(mood: CatFaceMood): void {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this.face.setTexture(`cat_face_${mood}`);
  }

  private setHurtTint(color: number): void {
    this.head.setTint(color);
    this.body.setTint(color);
    this.frontArm.setTint(color);
    this.backArm.setTint(color);
    this.frontLeg.setTint(color);
    this.backLeg.setTint(color);
    this.backEar.setTint(color);
    this.frontEar.setTint(color);
    this.tail.setTint(color);
  }

  private clearHurtTint(): void {
    this.head.clearTint();
    this.body.clearTint();
    this.frontArm.clearTint();
    this.backArm.clearTint();
    this.frontLeg.clearTint();
    this.backLeg.clearTint();
    this.backEar.clearTint();
    this.frontEar.clearTint();
    this.tail.clearTint();
  }
}
