import Phaser from 'phaser';

/**
 * 【底層防卡頓引擎】程式化可愛美術生成器
 *
 * ✅ 日後「一鍵換成 PNG 圖檔」方式：
 * 1. 把美術 PNG 放到 `public/assets/` 目錄下
 * 2. 在下方 EXTERNAL_PNG_OVERRIDES 填入對應的貼圖 key 與路徑（例如 `'player_cat': 'assets/player_cat.png'`）
 * 3. TextureGen 會自動載入你的 PNG，並跳過該項目的程式繪圖，遊戲主邏輯完全不用修改！
 */

export const EXTERNAL_PNG_OVERRIDES: Record<string, string> = {
  // 範例（取消註解並放入圖檔即可一鍵替換）：
  // player_cat: 'assets/player_cat.png',
  // enemy_soda_slime: 'assets/enemy_soda_slime.png',
};

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export class TextureGen {
  /** 在 Scene.preload() 呼叫：載入任何已設定的外部 PNG 覆蓋檔 */
  static preloadExternalOverrides(scene: Phaser.Scene): void {
    for (const [key, url] of Object.entries(EXTERNAL_PNG_OVERRIDES)) {
      if (!scene.textures.exists(key)) {
        scene.load.image(key, url);
      }
    }
  }

  /** 在 Scene.create() 呼叫：為所有尚未存在貼圖的項目生成高解析度可愛向量美術 */
  static generateAll(scene: Phaser.Scene): void {
    // 1. 地板背景磚
    this.makeTexture(scene, 'bg_tile', 160, 160, this.drawMeadowTile);

    // 2. 柔和腳底陰影
    this.makeTexture(scene, 'shadow_blob', 64, 32, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
      grad.addColorStop(0, 'rgba(43, 24, 62, 0.36)');
      grad.addColorStop(1, 'rgba(43, 24, 62, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w * 0.46, h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. 主角：三頭身可愛魔法少女貓貓（完整立繪＋各部位可動骨骼貼圖）
    this.makeTexture(scene, 'player_cat', 148, 184, this.drawPlayerCat);
    this.makeTexture(scene, 'player_cat_ko', 180, 118, this.drawPlayerCatKo);
    this.makeTexture(scene, 'cat_cape', 108, 108, this.drawCatCape);
    this.makeTexture(scene, 'cat_tail', 72, 72, this.drawCatTail);
    this.makeTexture(scene, 'cat_leg', 44, 62, (ctx, w, h) => this.drawCatLeg(ctx, w, h, false));
    this.makeTexture(scene, 'cat_leg_back', 44, 62, (ctx, w, h) => this.drawCatLeg(ctx, w, h, true));
    this.makeTexture(scene, 'cat_body', 96, 96, this.drawCatBody);
    this.makeTexture(scene, 'cat_collar', 76, 48, this.drawCatCollar);
    this.makeTexture(scene, 'cat_arm', 48, 56, (ctx, w, h) => this.drawCatArm(ctx, w, h, false));
    this.makeTexture(scene, 'cat_arm_back', 48, 56, (ctx, w, h) => this.drawCatArm(ctx, w, h, true));
    this.makeTexture(scene, 'cat_wand', 84, 116, this.drawCatWand);
    this.makeTexture(scene, 'cat_wand_glow', 80, 80, this.drawCatWandGlow);
    this.makeTexture(scene, 'cat_ear', 42, 48, this.drawCatEar);
    this.makeTexture(scene, 'cat_head', 112, 92, this.drawCatHead);
    this.makeTexture(scene, 'cat_hat', 112, 82, this.drawCatHat);
    this.makeTexture(scene, 'cat_face_normal', 92, 68, this.drawCatFaceNormal);
    this.makeTexture(scene, 'cat_face_blink', 92, 68, this.drawCatFaceBlink);
    this.makeTexture(scene, 'cat_face_cast', 92, 68, this.drawCatFaceCast);
    this.makeTexture(scene, 'cat_face_hurt', 92, 68, this.drawCatFaceHurt);
    this.makeTexture(scene, 'cat_face_ko', 92, 68, this.drawCatFaceKo);
    this.makeTexture(scene, 'cat_dizzy_star', 32, 32, this.drawCatDizzyStar);

    // 4. 搗蛋精靈們
    this.makeTexture(scene, 'enemy_soda_slime', 72, 72, this.drawSodaSlime);
    this.makeTexture(scene, 'enemy_marshmallow_ghost', 72, 72, this.drawMarshmallowGhost);
    this.makeTexture(scene, 'enemy_cocoa_cookie', 80, 80, this.drawCocoaCookie);
    this.makeTexture(scene, 'enemy_berry_bat', 76, 68, this.drawBerryBat);
    this.makeTexture(scene, 'enemy_caramel_pudding', 96, 96, this.drawCaramelPudding);
    this.makeTexture(scene, 'enemy_pudding_king', 128, 128, this.drawPuddingKing);

    // 5. 武器投射物
    this.makeTexture(scene, 'proj_star', 44, 44, this.drawProjStar);
    this.makeTexture(scene, 'proj_macaron', 48, 48, this.drawProjMacaron);
    this.makeTexture(scene, 'proj_boomerang', 56, 56, this.drawProjLollipop);
    this.makeTexture(scene, 'proj_nova', 160, 160, this.drawProjNova);
    this.makeTexture(scene, 'proj_meteor', 56, 56, this.drawProjMeteor);
    this.makeTexture(scene, 'proj_spark', 44, 44, this.drawProjSpark);
    this.makeTexture(scene, 'proj_cookie', 64, 64, this.drawProjCookie);
    this.makeTexture(scene, 'proj_marble', 40, 40, this.drawProjMarble);
    this.makeTexture(scene, 'proj_pearl', 40, 40, this.drawProjPearl);

    // 6. 經驗星星與掉落道具
    this.makeTexture(scene, 'exp_star_small', 28, 28, (ctx, w, h) =>
      this.drawExpStar(ctx, w, h, '#72efdd', '#e0fbfc', '#00b4d8'),
    );
    this.makeTexture(scene, 'exp_star_med', 34, 34, (ctx, w, h) =>
      this.drawExpStar(ctx, w, h, '#ff99c8', '#fff0f6', '#ff4d6d'),
    );
    this.makeTexture(scene, 'exp_star_big', 42, 42, (ctx, w, h) =>
      this.drawExpStar(ctx, w, h, '#ffd166', '#fffbe6', '#f77f00'),
    );
    this.makeTexture(scene, 'pickup_magnet', 46, 46, this.drawPickupMagnet);
    this.makeTexture(scene, 'pickup_cake', 48, 48, this.drawPickupCake);

    // 7. 特效光球粒子
    this.makeTexture(scene, 'fx_spark', 32, 32, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });

    // 8. 升級卡片圖示（清晰圓角徽章風格）
    this.makeTexture(scene, 'icon_star_wand', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#fff3bf', '#ffd166');
      ctx.save();
      ctx.strokeStyle = '#a06cd5';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, 54);
      ctx.lineTo(42, 32);
      ctx.stroke();
      this.drawStarPath(ctx, 44, 28, 5, 16, 8);
      ctx.fillStyle = '#ffbe0b';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#7f4f24';
      ctx.stroke();
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_macaron_orbit', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#ffe5ec', '#ff8fab');
      ctx.save();
      ctx.translate(12, 12);
      this.drawProjMacaron(ctx, 48, 48);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_candy_boomerang', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#ffe3f1', '#ff6b9d');
      ctx.save();
      ctx.translate(8, 8);
      this.drawProjLollipop(ctx, 56, 56);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_berry_nova', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#ffe5f3', '#ff70a6');
      ctx.save();
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(36, 36, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff85a1';
      ctx.beginPath();
      ctx.arc(36, 36, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(32, 32, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_popping_meteor', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#f3e5ff', '#c77dff');
      ctx.save();
      ctx.translate(8, 8);
      this.drawProjMeteor(ctx, 56, 56);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_caramel_spark', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#fff4cc', '#ffbe0b');
      ctx.save();
      ctx.fillStyle = '#ff9f1c';
      ctx.strokeStyle = '#6c3c0c';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(41, 14);
      ctx.lineTo(22, 39);
      ctx.lineTo(35, 39);
      ctx.lineTo(30, 58);
      ctx.lineTo(50, 32);
      ctx.lineTo(37, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_sugar_magnet', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#e0fbfc', '#72efdd');
      ctx.save();
      ctx.translate(13, 13);
      this.drawPickupMagnet(ctx, 46, 46);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_cream_heal', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#ffe6f0', '#ff99c8');
      ctx.save();
      ctx.translate(12, 12);
      this.drawPickupCake(ctx, 48, 48);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_rolling_cookie', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#fff1d6', '#e09f3e');
      ctx.save();
      // 滾動速度線
      ctx.strokeStyle = 'rgba(224, 159, 62, 0.55)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(11, 24);
      ctx.lineTo(22, 24);
      ctx.moveTo(9, 36);
      ctx.lineTo(19, 36);
      ctx.moveTo(12, 48);
      ctx.lineTo(22, 48);
      ctx.stroke();
      ctx.translate(14, 10);
      ctx.scale(0.82, 0.82);
      this.drawProjCookie(ctx, 64, 64);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_marble_candy', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#e3f7ff', '#4cc9f0');
      ctx.save();
      // 反彈虛線軌跡
      ctx.strokeStyle = '#4895ef';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(14, 52);
      ctx.lineTo(35, 22);
      ctx.lineTo(56, 48);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(16, 16);
      this.drawProjMarble(ctx, 40, 40);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_pearl_bomb', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#ffe5ef', '#ff5d8f');
      ctx.save();
      // 繽紛爆炸星點
      const sparks: [number, number, string, number][] = [
        [18, 22, '#ffd166', 4.5],
        [54, 20, '#72efdd', 4],
        [55, 50, '#c77dff', 4.5],
        [18, 52, '#ff8fab', 4],
      ];
      for (const [sx, sy, col, r] of sparks) {
        this.drawStarPath(ctx, sx, sy, 4, r * 1.4, r * 0.55);
        ctx.fillStyle = col;
        ctx.fill();
      }
      ctx.translate(13, 13);
      ctx.scale(1.15, 1.15);
      this.drawProjPearl(ctx, 40, 40);
      ctx.restore();
    });

    this.makeTexture(scene, 'icon_orange_juice', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#fff3db', '#ff9f1c');
      this.drawIconOrangeJuice(ctx, w, h);
    });

    this.makeTexture(scene, 'icon_fresh_milk', 72, 72, (ctx, w, h) => {
      this.drawIconBadge(ctx, w, h, '#e8f4ff', '#74c0fc');
      this.drawIconFreshMilk(ctx, w, h);
    });
  }

  private static makeTexture(
    scene: Phaser.Scene,
    key: string,
    width: number,
    height: number,
    draw: DrawFn,
  ): void {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, width, height);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, width, height);
    draw.call(this, ctx, width, height);
    tex.refresh();
  }

  // ==================== 繪圖細節 ====================

  private static drawMeadowTile(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // 柔和馬卡龍薄荷奶霜草地棋盤格
    ctx.fillStyle = '#e8f6e8';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#def0df';
    ctx.fillRect(0, 0, w / 2, h / 2);
    ctx.fillRect(w / 2, h / 2, w / 2, h / 2);

    // 細緻糖果小碎花與糖珠點綴
    const sprinkles: [number, number, number, string][] = [
      [26, 30, 3.2, '#ffd6e0'],
      [118, 42, 2.8, '#ffe5a3'],
      [72, 118, 3.0, '#c8e7ff'],
      [134, 130, 2.6, '#e2cfea'],
      [34, 126, 2.5, '#b8e0c0'],
    ];
    for (const [x, y, r, color] of sprinkles) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 幾株小草芽
    ctx.strokeStyle = '#b4dbb9';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tufts: [number, number][] = [
      [54, 58],
      [126, 94],
      [22, 92],
    ];
    for (const [tx, ty] of tufts) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 4, ty - 7);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 4, ty - 6);
      ctx.stroke();
    }
  }

  // ==================== 三頭身魔法少女貓貓（各部位高解析度貼圖） ====================

  /** 完整立繪（用於標題畫面與外部覆蓋相容），三頭身可愛全身魔法少女貓 */
  private static drawPlayerCat(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.translate(w / 2 - 4, h * 0.56);
    ctx.scale(0.86, 0.86);

    // 披風
    ctx.save();
    ctx.translate(-8, -14);
    ctx.rotate(0.14);
    ctx.scale(1.06, 1.14);
    ctx.translate(-54, -18);
    this.drawCatCape(ctx, 108, 108);
    ctx.restore();

    // 毛茸茸尾巴
    ctx.save();
    ctx.translate(-22, 18);
    ctx.rotate(-0.12);
    ctx.translate(-58, -50);
    this.drawCatTail(ctx, 72, 72);
    ctx.restore();

    // 後腳 & 前腳（三頭身修長小萌腿）
    ctx.save();
    ctx.translate(-11, 24);
    ctx.rotate(0.14);
    ctx.scale(0.98, 1.15);
    ctx.translate(-22, -10);
    this.drawCatLeg(ctx, 44, 62, true);
    ctx.restore();

    ctx.save();
    ctx.translate(11, 24);
    ctx.rotate(-0.14);
    ctx.scale(0.98, 1.15);
    ctx.translate(-22, -10);
    this.drawCatLeg(ctx, 44, 62, false);
    ctx.restore();

    // 後手
    ctx.save();
    ctx.translate(-22, -14);
    ctx.rotate(0.32);
    ctx.translate(-24, -10);
    this.drawCatArm(ctx, 48, 56, true);
    ctx.restore();

    // 毛茸茸身體與魔法少女裙裝
    ctx.save();
    ctx.scale(1, 1.12);
    ctx.translate(-48, -48);
    this.drawCatBody(ctx, 96, 96);
    ctx.restore();

    // 領結與披風扣
    ctx.save();
    ctx.translate(-38, -38);
    this.drawCatCollar(ctx, 76, 48);
    ctx.restore();

    // 雙耳（微縮頭身比例呈現標準三頭身）
    ctx.save();
    ctx.translate(0, -28);
    ctx.scale(0.86, 0.86);

    ctx.save();
    ctx.translate(-24, -46);
    ctx.rotate(-0.24);
    ctx.translate(-21, -40);
    this.drawCatEar(ctx, 42, 48);
    ctx.restore();

    ctx.save();
    ctx.translate(24, -46);
    ctx.rotate(0.24);
    ctx.translate(-21, -40);
    this.drawCatEar(ctx, 42, 48);
    ctx.restore();

    // 圓滾滾毛茸茸貓頭
    ctx.save();
    ctx.translate(-56, -70);
    this.drawCatHead(ctx, 112, 92);
    ctx.restore();

    // 開心臉部表情
    ctx.save();
    ctx.translate(-44, -58);
    this.drawCatFaceNormal(ctx, 92, 68);
    ctx.restore();

    // 魔法巫師小帽（俏皮戴在頭頂、完全露出閃亮大眼與雙耳）
    ctx.save();
    ctx.translate(-56, -126);
    this.drawCatHat(ctx, 112, 82);
    ctx.restore();

    ctx.restore();

    // 前手 + 星羽魔法棒（往外側自然舉起，完整展示星星與小翅膀）
    ctx.save();
    ctx.translate(22, -14);
    ctx.rotate(-0.24);
    ctx.save();
    ctx.translate(6, 26);
    ctx.rotate(0.68);
    ctx.translate(-42, -90);
    this.drawCatWand(ctx, 84, 116);
    ctx.restore();
    ctx.translate(-24, -10);
    this.drawCatArm(ctx, 48, 56, false);
    ctx.restore();

    ctx.restore();
  }

  /** 輸掉趴在地上的完整可愛插圖（用於結算畫面展示） */
  private static drawPlayerCatKo(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h * 0.62;

    // 地面陰影
    ctx.fillStyle = 'rgba(60, 22, 66, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 68, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // 倒在地上的魔法棒（右前方）
    ctx.save();
    ctx.translate(cx + 42, cy + 16);
    ctx.rotate(1.38);
    ctx.scale(0.58, 0.58);
    ctx.translate(-42, -90);
    this.drawCatWand(ctx, 84, 116);
    ctx.restore();

    // 攤平伸直的後腳（左側）
    ctx.save();
    ctx.translate(cx - 38, cy + 4);
    ctx.rotate(1.42);
    ctx.scale(0.68, 0.68);
    ctx.translate(-22, -10);
    this.drawCatLeg(ctx, 44, 62, true);
    ctx.restore();

    ctx.save();
    ctx.translate(cx - 32, cy + 12);
    ctx.rotate(1.22);
    ctx.scale(0.68, 0.68);
    ctx.translate(-22, -10);
    this.drawCatLeg(ctx, 44, 62, false);
    ctx.restore();

    // 垂下的毛茸茸尾巴
    ctx.save();
    ctx.translate(cx - 34, cy - 2);
    ctx.rotate(0.55);
    ctx.scale(0.68, 0.68);
    ctx.translate(-58, -50);
    this.drawCatTail(ctx, 72, 72);
    ctx.restore();

    // 趴在草地上的毛茸茸身體
    ctx.save();
    ctx.translate(cx - 6, cy + 2);
    ctx.rotate(-1.38);
    ctx.scale(0.66, 0.66);
    ctx.translate(-48, -48);
    this.drawCatBody(ctx, 96, 96);
    ctx.restore();

    // 攤平披在背上的魔法披風
    ctx.save();
    ctx.translate(cx - 10, cy - 10);
    ctx.rotate(1.25);
    ctx.scale(0.66, 0.62);
    ctx.translate(-54, -18);
    this.drawCatCape(ctx, 108, 108);
    ctx.restore();

    // 趴平伸出的雙手
    ctx.save();
    ctx.translate(cx + 12, cy + 12);
    ctx.rotate(-1.2);
    ctx.scale(0.64, 0.64);
    ctx.translate(-24, -10);
    this.drawCatArm(ctx, 48, 56, false);
    ctx.restore();

    // 垂耳＋趴著側臉的頭
    ctx.save();
    ctx.translate(cx + 22, cy - 4);
    ctx.rotate(0.18);
    ctx.scale(0.68, 0.68);
    ctx.save();
    ctx.translate(-28, -20);
    ctx.rotate(-0.95);
    ctx.translate(-21, -40);
    this.drawCatEar(ctx, 42, 48);
    ctx.restore();
    ctx.save();
    ctx.translate(28, -20);
    ctx.rotate(0.95);
    ctx.translate(-21, -40);
    this.drawCatEar(ctx, 42, 48);
    ctx.restore();
    ctx.translate(-56, -46);
    this.drawCatHead(ctx, 112, 92);
    ctx.translate(10, 12);
    this.drawCatFaceKo(ctx, 92, 68);
    ctx.restore();

    // 掉在旁邊草地上的魔法帽
    ctx.save();
    ctx.translate(cx - 26, cy - 28);
    ctx.rotate(-0.48);
    ctx.scale(0.56, 0.56);
    ctx.translate(-56, -54);
    this.drawCatHat(ctx, 112, 82);
    ctx.restore();

    // 頭頂小暈星
    const stars: [number, number, number][] = [
      [cx + 6, cy - 36, 0.52],
      [cx + 30, cy - 42, 0.64],
      [cx + 50, cy - 32, 0.46],
    ];
    for (const [sx, sy, sc] of stars) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(sc, sc);
      ctx.translate(-16, -16);
      this.drawCatDizzyStar(ctx, 32, 32);
      ctx.restore();
    }
  }

  /** 魔法少女披風（2x，樞紐約 0.5, 0.16） */
  private static drawCatCape(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    const cx = w / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 粉嫩內裡（從下方飄出）
    ctx.fillStyle = '#ffd6e7';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 20, 18);
    ctx.quadraticCurveTo(cx - 46, 56, cx - 44, 86);
    ctx.quadraticCurveTo(cx - 18, 98, cx, 90);
    ctx.quadraticCurveTo(cx + 20, 98, cx + 44, 84);
    ctx.quadraticCurveTo(cx + 42, 54, cx + 20, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 外層夢幻紫漸層披風
    const grad = ctx.createLinearGradient(cx, 12, cx, 92);
    grad.addColorStop(0, '#a855f7');
    grad.addColorStop(0.55, '#8b2fc9');
    grad.addColorStop(1, '#6d1fa3');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 16);
    ctx.quadraticCurveTo(cx - 44, 48, cx - 42, 78);
    ctx.quadraticCurveTo(cx - 22, 88, cx - 8, 79);
    ctx.quadraticCurveTo(cx + 8, 90, cx + 24, 80);
    ctx.quadraticCurveTo(cx + 38, 86, cx + 42, 74);
    ctx.quadraticCurveTo(cx + 36, 46, cx + 22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 金色星光下擺滾邊
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 38, 72);
    ctx.quadraticCurveTo(cx - 20, 81, cx - 8, 73);
    ctx.quadraticCurveTo(cx + 8, 82, cx + 24, 73);
    ctx.quadraticCurveTo(cx + 34, 78, cx + 38, 69);
    ctx.stroke();

    // 披風上的閃亮小星星
    ctx.fillStyle = '#fff3b0';
    this.drawStarPath(ctx, cx - 18, 56, 4, 6.5, 2.6);
    ctx.fill();
    this.drawStarPath(ctx, cx + 16, 52, 4, 5.5, 2.2);
    ctx.fill();
    this.drawStarPath(ctx, cx + 2, 66, 4, 4.8, 2);
    ctx.fill();

    ctx.restore();
  }

  /** 毛茸茸貓尾巴（2x，樞紐約 0.82, 0.72，朝左後方自然捲起） */
  private static drawCatTail(ctx: CanvasRenderingContext2D, _w: number, _h: number): void {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const grad = ctx.createLinearGradient(58, 56, 10, 12);
    grad.addColorStop(0, '#f4dec3');
    grad.addColorStop(0.5, '#fff9f0');
    grad.addColorStop(1, '#ffffff');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.8;

    // 蓬鬆 S 型大尾巴，末端有毛茸茸小尖簇
    ctx.beginPath();
    ctx.moveTo(62, 54);
    ctx.bezierCurveTo(42, 62, 18, 52, 14, 34);
    ctx.bezierCurveTo(10, 18, 24, 6, 36, 12);
    ctx.quadraticCurveTo(44, 15, 42, 24);
    ctx.quadraticCurveTo(36, 22, 32, 26);
    ctx.bezierCurveTo(26, 34, 38, 44, 60, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 尾巴粉嫩漸層尖端與柔毛小線條
    ctx.fillStyle = 'rgba(255, 182, 203, 0.45)';
    ctx.beginPath();
    ctx.arc(28, 17, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e7cdb0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(22, 28);
    ctx.quadraticCurveTo(18, 24, 22, 20);
    ctx.stroke();

    ctx.restore();
  }

  /** 毛茸茸小短腿與可愛貓掌（2x，樞紐 0.5, 0.16） */
  private static drawCatLeg(
    ctx: CanvasRenderingContext2D,
    w: number,
    _h: number,
    isBack: boolean,
  ): void {
    const cx = w / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const furMain = isBack ? '#efe0ce' : '#fff9f0';
    const furShade = isBack ? '#e3ceb6' : '#f4e2cc';
    const ribbonCol = isBack ? '#d96b98' : '#ff70a6';

    // 毛茸茸大腿與小腿（兩側有小毛簇）
    ctx.fillStyle = furMain;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 10, 8);
    ctx.quadraticCurveTo(cx - 14, 20, cx - 10, 26);
    ctx.lineTo(cx - 13, 30);
    ctx.quadraticCurveTo(cx - 11, 38, cx - 10, 44);
    // 圓滾滾貓掌腳丫（稍微向前伸）
    ctx.quadraticCurveTo(cx - 12, 54, cx - 1, 55);
    ctx.quadraticCurveTo(cx + 15, 56, cx + 15, 47);
    ctx.quadraticCurveTo(cx + 15, 41, cx + 10, 38);
    ctx.quadraticCurveTo(cx + 12, 24, cx + 10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 腿部柔和陰影
    ctx.fillStyle = furShade;
    ctx.beginPath();
    ctx.ellipse(cx - 4, 24, 4, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 腳趾可愛分割線
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + 7, 54);
    ctx.lineTo(cx + 7, 48);
    ctx.moveTo(cx + 12, 52);
    ctx.lineTo(cx + 11, 47);
    ctx.stroke();

    // 魔法少女小腳踝緞帶環＋粉紅小蝴蝶結
    ctx.fillStyle = ribbonCol;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(cx - 11, 35, 22, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx + 4, 38.5, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 毛茸茸身體＋魔法少女小蓬裙（2x，樞紐 0.5, 0.5） */
  private static drawCatBody(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 下層毛茸茸奶油肚肚底輪廓（確保能看到蓬鬆毛感）
    ctx.fillStyle = '#fff9f0';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 24, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 白色澎澎蕾絲裙襯（花邊波浪）
    ctx.fillStyle = '#fff5fb';
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy + 16);
    ctx.quadraticCurveTo(cx - 20, cy + 31, cx - 10, cy + 23);
    ctx.quadraticCurveTo(cx, cy + 33, cx + 10, cy + 23);
    ctx.quadraticCurveTo(cx + 20, cy + 31, cx + 28, cy + 16);
    ctx.lineTo(cx + 22, cy + 6);
    ctx.lineTo(cx - 22, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 魔法少女薰衣草粉小洋裝上身與裙擺
    const dressGrad = ctx.createLinearGradient(cx, cy - 18, cx, cy + 22);
    dressGrad.addColorStop(0, '#e0aaff');
    dressGrad.addColorStop(0.55, '#c77dff');
    dressGrad.addColorStop(1, '#ff8fab');
    ctx.fillStyle = dressGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy - 16);
    ctx.lineTo(cx + 17, cy - 16);
    ctx.quadraticCurveTo(cx + 22, cy, cx + 30, cy + 14);
    ctx.quadraticCurveTo(cx + 18, cy + 22, cx + 10, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 24, cx - 10, cy + 16);
    ctx.quadraticCurveTo(cx - 18, cy + 22, cx - 30, cy + 14);
    ctx.quadraticCurveTo(cx - 22, cy, cx - 17, cy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 胸口一大撮超蓬鬆奶油貓毛（毛茸茸質感核心！）
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 16);
    ctx.quadraticCurveTo(cx - 21, cy - 5, cx - 11, cy - 4);
    ctx.quadraticCurveTo(cx - 6, cy + 4, cx, cy - 2);
    ctx.quadraticCurveTo(cx + 6, cy + 4, cx + 11, cy - 4);
    ctx.quadraticCurveTo(cx + 21, cy - 5, cx + 16, cy - 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 腰間金色星光緞帶
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(cx - 20, cy + 1, 40, 7.5, 4);
    ctx.fill();
    ctx.stroke();

    // 腰帶中央粉紅愛心星扣
    this.drawStarPath(ctx, cx, cy + 4.8, 5, 6.2, 3);
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#3c1642';
    ctx.stroke();

    ctx.restore();
  }

  /** 魔法少女披風領結與星形胸針（2x，樞紐 0.5, 0.35） */
  private static drawCatCollar(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    const cx = w / 2;
    const cy = 18;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 紫色小披肩領緣
    ctx.fillStyle = '#9d4edd';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 6);
    ctx.quadraticCurveTo(cx, cy + 10, cx + 26, cy - 6);
    ctx.quadraticCurveTo(cx + 22, cy + 12, cx, cy + 15);
    ctx.quadraticCurveTo(cx - 22, cy + 12, cx - 26, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 草莓粉大蝴蝶結飄帶
    ctx.fillStyle = '#ff70a6';
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 8);
    ctx.lineTo(cx - 14, cy + 26);
    ctx.lineTo(cx - 5, cy + 23);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx + 5, cy + 23);
    ctx.lineTo(cx + 14, cy + 26);
    ctx.lineTo(cx + 2, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 蝴蝶結左右翼
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy + 7, 10, 6.5, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 12, cy + 7, 10, 6.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 中央金色星形胸針
    this.drawStarPath(ctx, cx, cy + 7, 5, 8.5, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.restore();
  }

  /** 毛茸茸可愛小手＋魔法泡泡袖（2x，樞紐 0.5, 0.18） */
  private static drawCatArm(
    ctx: CanvasRenderingContext2D,
    w: number,
    _h: number,
    isBack: boolean,
  ): void {
    const cx = w / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const furCol = isBack ? '#efe0ce' : '#fff9f0';
    const sleeveCol = isBack ? '#c993ee' : '#e0aaff';

    // 毛茸茸手臂與可愛圓圓貓爪
    ctx.fillStyle = furCol;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 8, 14);
    ctx.quadraticCurveTo(cx - 12, 28, cx - 10, 38);
    ctx.quadraticCurveTo(cx - 11, 48, cx, 49);
    ctx.quadraticCurveTo(cx + 12, 48, cx + 11, 38);
    ctx.quadraticCurveTo(cx + 13, 28, cx + 8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 可愛粉紅肉球暗示
    ctx.fillStyle = 'rgba(255, 143, 171, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx + 1, 41, 4.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 魔法少女蓬蓬泡泡袖
    ctx.fillStyle = sleeveCol;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(cx, 15, 12.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 白色蕾絲袖口
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 10, 21, 20, 6, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /** 魔法少女星羽魔法棒（2x，握柄樞紐 0.5, 0.78） */
  private static drawCatWand(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    const cx = w / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 飄逸小緞帶（綁在星頭下方）
    ctx.fillStyle = '#ff8fab';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 2, 49);
    ctx.quadraticCurveTo(cx - 20, 58, cx - 22, 74);
    ctx.lineTo(cx - 12, 68);
    ctx.quadraticCurveTo(cx - 8, 59, cx, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 2, 49);
    ctx.quadraticCurveTo(cx + 20, 56, cx + 22, 71);
    ctx.lineTo(cx + 12, 66);
    ctx.quadraticCurveTo(cx + 8, 58, cx, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 珍珠粉魔法棒柄
    const shaftGrad = ctx.createLinearGradient(cx - 5, 48, cx + 5, 106);
    shaftGrad.addColorStop(0, '#ffd6e7');
    shaftGrad.addColorStop(0.5, '#ff8fab');
    shaftGrad.addColorStop(1, '#c77dff');
    ctx.fillStyle = shaftGrad;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.roundRect(cx - 5.5, 46, 11, 58, 5.5);
    ctx.fill();
    ctx.stroke();

    // 柄身金色螺旋紋
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 4, 62);
    ctx.lineTo(cx + 4, 68);
    ctx.moveTo(cx - 4, 76);
    ctx.lineTo(cx + 4, 82);
    ctx.moveTo(cx - 4, 90);
    ctx.lineTo(cx + 4, 95);
    ctx.stroke();

    // 棒尾金色小珠
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cx, 106, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 左右白色天使小翅膀
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.8;
    // 左翼
    ctx.beginPath();
    ctx.moveTo(cx - 8, 42);
    ctx.quadraticCurveTo(cx - 34, 24, cx - 36, 40);
    ctx.quadraticCurveTo(cx - 28, 48, cx - 22, 46);
    ctx.quadraticCurveTo(cx - 26, 54, cx - 12, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 右翼
    ctx.beginPath();
    ctx.moveTo(cx + 8, 42);
    ctx.quadraticCurveTo(cx + 34, 24, cx + 36, 40);
    ctx.quadraticCurveTo(cx + 28, 48, cx + 22, 46);
    ctx.quadraticCurveTo(cx + 26, 54, cx + 12, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 頂端閃耀金星頭
    const starGrad = ctx.createRadialGradient(cx - 4, 24, 2, cx, 30, 24);
    starGrad.addColorStop(0, '#fff9db');
    starGrad.addColorStop(0.55, '#ffd166');
    starGrad.addColorStop(1, '#f4a261');
    this.drawStarPath(ctx, cx, 30, 5, 22, 10.5);
    ctx.fillStyle = starGrad;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.2;
    ctx.fill();
    ctx.stroke();

    // 星心草莓紅寶石與高光
    ctx.fillStyle = '#ff4d6d';
    ctx.strokeStyle = '#7a1c42';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.3, 27.8, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 揮動魔法棒時的星芒閃光 */
  private static drawCatWandGlow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 224, 102, 0.65)');
    grad.addColorStop(0.7, 'rgba(255, 143, 171, 0.18)');
    grad.addColorStop(1, 'rgba(255, 143, 171, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();

    this.drawStarPath(ctx, cx, cy, 4, 34, 6);
    ctx.fillStyle = 'rgba(255, 250, 220, 0.95)';
    ctx.fill();
  }

  /** 可動毛茸茸貓耳（2x，樞紐 0.5, 0.85） */
  private static drawCatEar(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    const cx = w / 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.fillStyle = '#fff9f0';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(cx - 15, 42);
    ctx.quadraticCurveTo(cx - 16, 16, cx, 5);
    ctx.quadraticCurveTo(cx + 16, 16, cx + 15, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 粉嫩耳窩
    ctx.fillStyle = '#ffb3c6';
    ctx.beginPath();
    ctx.moveTo(cx - 8, 37);
    ctx.quadraticCurveTo(cx - 8, 20, cx, 13);
    ctx.quadraticCurveTo(cx + 8, 20, cx + 8, 37);
    ctx.closePath();
    ctx.fill();

    // 耳底可愛小絨毛
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.moveTo(cx - 5, 38);
    ctx.lineTo(cx - 1, 29);
    ctx.lineTo(cx + 4, 38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /** 圓滾滾毛茸茸貓頭（兩頰帶蓬鬆毛簇，2x） */
  private static drawCatHead(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const grad = ctx.createRadialGradient(cx - 8, cy - 12, 8, cx, cy, 52);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.68, '#fff8ee');
    grad.addColorStop(1, '#f4e1c8');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 5;

    // 帶有兩側蓬鬆臉頰毛簇的圓潤貓頭輪廓
    ctx.beginPath();
    ctx.moveTo(cx, cy - 35);
    ctx.bezierCurveTo(cx + 26, cy - 35, cx + 40, cy - 18, cx + 41, cy - 2);
    // 右頰毛茸茸小毛簇
    ctx.lineTo(cx + 48, cy + 3);
    ctx.lineTo(cx + 42, cy + 9);
    ctx.lineTo(cx + 46, cy + 16);
    ctx.bezierCurveTo(cx + 38, cy + 31, cx + 20, cy + 36, cx, cy + 36);
    ctx.bezierCurveTo(cx - 20, cy + 36, cx - 38, cy + 31, cx - 46, cy + 16);
    // 左頰毛茸茸小毛簇
    ctx.lineTo(cx - 42, cy + 9);
    ctx.lineTo(cx - 48, cy + 3);
    ctx.lineTo(cx - 41, cy - 2);
    ctx.bezierCurveTo(cx - 40, cy - 18, cx - 26, cy - 35, cx, cy - 35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 額頭柔和奶油小呆毛紋
    ctx.fillStyle = '#f3d8b8';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 27, 4, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 9, cy - 25, 3, 6.5, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 9, cy - 25, 3, 6.5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 魔法少女小巫師帽（坐落在兩耳間、不會遮住可愛貓耳，2x） */
  private static drawCatHat(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
    const cx = w / 2;
    const brimY = 62;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const hatGrad = ctx.createLinearGradient(cx, 12, cx, brimY);
    hatGrad.addColorStop(0, '#9d4edd');
    hatGrad.addColorStop(0.55, '#7b2cbf');
    hatGrad.addColorStop(1, '#5a189a');

    // 帽簷（俏皮微傾，大小剛剛好露出兩側貓耳）
    ctx.fillStyle = '#7b2cbf';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.ellipse(cx, brimY, 44, 11.5, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 帽簷金邊點綴
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, brimY + 1, 39, 8.5, -0.04, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // 俏皮微彎尖頂
    ctx.fillStyle = hatGrad;
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 26, brimY - 3);
    ctx.quadraticCurveTo(cx - 10, 14, cx + 18, 12);
    ctx.quadraticCurveTo(cx + 32, 12, cx + 30, 24);
    ctx.quadraticCurveTo(cx + 18, 22, cx + 16, 32);
    ctx.quadraticCurveTo(cx + 22, 46, cx + 26, brimY - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 尖頂吊墜小金星
    this.drawStarPath(ctx, cx + 30, 29, 5, 7, 3.2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 粉紅緞帶圈
    ctx.fillStyle = '#ff70a6';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(cx - 25, brimY - 12, 50, 9.5, 4);
    ctx.fill();
    ctx.stroke();

    // 正面閃耀金星徽章
    this.drawStarPath(ctx, cx, brimY - 7, 5, 10.5, 5);
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#7f4f24';
    ctx.stroke();

    ctx.restore();
  }

  /** 表情 1：平常閃亮大眼＋可愛 w 嘴 */
  private static drawCatFaceNormal(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 粉嫩腮紅
    ctx.fillStyle = 'rgba(255, 133, 161, 0.52)';
    ctx.beginPath();
    ctx.ellipse(cx - 23, cy + 9, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 23, cy + 9, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 水靈寶石大眼
    for (const side of [-1, 1]) {
      const ex = cx + side * 16;
      const ey = cy - 2;
      ctx.fillStyle = '#2b1838';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 7.2, 8.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 紫色虹膜漸層
      ctx.fillStyle = '#b16cea';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 3.2, 4.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 雙重高光點
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 2.4, ey - 3.2, 3, 0, Math.PI * 2);
      ctx.arc(ex + 2.4, ey + 2.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 粉紅小鼻頭
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy + 4);
    ctx.lineTo(cx + 3, cy + 4);
    ctx.lineTo(cx, cy + 7.5);
    ctx.closePath();
    ctx.fill();

    // 可愛 w 貓嘴
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 9);
    ctx.quadraticCurveTo(cx - 4, cy + 15, cx, cy + 10);
    ctx.quadraticCurveTo(cx + 4, cy + 15, cx + 8, cy + 9);
    ctx.stroke();

    ctx.restore();
  }

  /** 表情 2：開心眨眼 */
  private static drawCatFaceBlink(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.fillStyle = 'rgba(255, 133, 161, 0.56)';
    ctx.beginPath();
    ctx.ellipse(cx - 23, cy + 9, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 23, cy + 9, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2b1838';
    ctx.lineWidth = 4.2;
    for (const side of [-1, 1]) {
      const ex = cx + side * 16;
      ctx.beginPath();
      ctx.arc(ex, cy + 1, 7.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy + 4);
    ctx.lineTo(cx + 3, cy + 4);
    ctx.lineTo(cx, cy + 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 9);
    ctx.quadraticCurveTo(cx - 4, cy + 15, cx, cy + 10);
    ctx.quadraticCurveTo(cx + 4, cy + 15, cx + 8, cy + 9);
    ctx.stroke();

    ctx.restore();
  }

  /** 表情 3：釋放魔法時的閃亮自信表情 */
  private static drawCatFaceCast(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.fillStyle = 'rgba(255, 112, 166, 0.6)';
    ctx.beginPath();
    ctx.ellipse(cx - 24, cy + 9, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 24, cy + 9, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼中閃爍金星！
    for (const side of [-1, 1]) {
      const ex = cx + side * 16;
      const ey = cy - 2;
      ctx.fillStyle = '#2b1838';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 7.6, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();

      this.drawStarPath(ctx, ex, ey - 1, 4, 5.6, 2.2);
      ctx.fillStyle = '#fff3b0';
      ctx.fill();

      // 自信小眉毛
      ctx.strokeStyle = '#3c1642';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - side * 7, ey - 11);
      ctx.lineTo(ex + side * 5, ey - 14);
      ctx.stroke();
    }

    // 開心喊出魔法的小張嘴
    ctx.fillStyle = '#ff70a6';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 20, cx + 7, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 11, cx - 7, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /** 表情 4：受攻擊時吃痛的表情（> < 緊閉眼＋淚珠＋痛歪嘴） */
  private static drawCatFaceHurt(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 漲紅臉頰
    ctx.fillStyle = 'rgba(255, 77, 109, 0.56)';
    ctx.beginPath();
    ctx.ellipse(cx - 23, cy + 9, 10, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 23, cy + 9, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 緊閉吃痛 > < 眼
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 4.6;
    // 左眼 >
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 8);
    ctx.lineTo(cx - 11, cy - 1);
    ctx.lineTo(cx - 24, cy + 6);
    ctx.stroke();
    // 右眼 <
    ctx.beginPath();
    ctx.moveTo(cx + 24, cy - 8);
    ctx.lineTo(cx + 11, cy - 1);
    ctx.lineTo(cx + 24, cy + 6);
    ctx.stroke();

    // 眼角委屈淚珠
    ctx.fillStyle = '#72efdd';
    ctx.strokeStyle = '#0096c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx - 27, cy + 2, 4.2, 3, -0.35, 0, Math.PI * 2);
    ctx.ellipse(cx + 27, cy + 2, 4.2, 3, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 吃痛皺眉
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 14);
    ctx.lineTo(cx - 11, cy - 11);
    ctx.moveTo(cx + 22, cy - 14);
    ctx.lineTo(cx + 11, cy - 11);
    ctx.stroke();

    // 吃痛波浪小嘴（嘶～）
    ctx.fillStyle = '#ff8fab';
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 12);
    ctx.quadraticCurveTo(cx - 4, cy + 6, cx, cy + 11);
    ctx.quadraticCurveTo(cx + 4, cy + 6, cx + 9, cy + 12);
    ctx.quadraticCurveTo(cx, cy + 18, cx - 9, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /** 表情 5：輸掉暈倒趴在地上（@ @ 圈圈眼＋小吐舌） */
  private static drawCatFaceKo(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.fillStyle = 'rgba(255, 133, 161, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 23, cy + 9, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 23, cy + 9, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 暈呼呼圈圈眼 @ @
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    for (const side of [-1, 1]) {
      const ex = cx + side * 16;
      const ey = cy - 1;
      ctx.beginPath();
      for (let t = 0; t <= Math.PI * 4.4; t += 0.25) {
        const r = t * 0.62;
        const px = ex + Math.cos(t * side) * r;
        const py = ey + Math.sin(t * side) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 無力波浪嘴＋可愛小小粉紅吐舌
    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 10);
    ctx.quadraticCurveTo(cx - 4, cy + 7, cx, cy + 10);
    ctx.quadraticCurveTo(cx + 4, cy + 13, cx + 9, cy + 10);
    ctx.stroke();

    ctx.fillStyle = '#ff70a6';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 14.5, 4, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /** 頭頂轉圈小暈星 */
  private static drawCatDizzyStar(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    this.drawStarPath(ctx, cx, cy, 5, 13, 6);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#7f4f24';
    ctx.stroke();
  }

  private static drawSodaSlime(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 4;

    const grad = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, 28);
    grad.addColorStop(0, '#c8f5ff');
    grad.addColorStop(0.55, '#64dfdf');
    grad.addColorStop(1, '#48bfe3');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#1b4965';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 12);
    ctx.quadraticCurveTo(cx - 26, cy - 18, cx, cy - 22);
    ctx.quadraticCurveTo(cx + 26, cy - 18, cx + 24, cy + 12);
    ctx.quadraticCurveTo(cx, cy + 20, cx - 24, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 果凍高光
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - 9, cy - 10, 6.5, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // 表情
    ctx.fillStyle = '#1b4965';
    ctx.beginPath();
    ctx.arc(cx - 8, cy + 1, 3.4, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy + 1, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 112, 166, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - 14, cy + 6, 4.2, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 14, cy + 6, 4.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b4965';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private static drawMarshmallowGhost(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;

    const grad = ctx.createLinearGradient(cx, cy - 24, cx, cy + 24);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#efd9ff');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#5a189a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 21, Math.PI, 0, false);
    ctx.lineTo(cx + 21, cy + 16);
    ctx.quadraticCurveTo(cx + 14, cy + 23, cx + 7, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 23, cx - 7, cy + 16);
    ctx.quadraticCurveTo(cx - 14, cy + 23, cx - 21, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 雙眼
    ctx.fillStyle = '#3c096c';
    ctx.beginPath();
    ctx.ellipse(cx - 7.5, cy - 4, 3.4, 4.4, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 7.5, cy - 4, 3.4, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 頑皮小舌頭
    ctx.fillStyle = '#ff70a6';
    ctx.strokeStyle = '#5a189a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 5, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  private static drawCocoaCookie(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;

    // 酥脆餅乾外圈
    ctx.fillStyle = '#e0a96d';
    ctx.strokeStyle = '#5c3317';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    const bumps = 12;
    for (let i = 0; i <= bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const r = 27 + (i % 2 === 0 ? 2.5 : -1.5);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 巧克力豆
    ctx.fillStyle = '#4a2511';
    const chips: [number, number, number][] = [
      [-15, -13, 4],
      [14, -14, 3.8],
      [-17, 10, 3.5],
      [16, 12, 4.2],
      [2, -19, 3.2],
    ];
    for (const [dx, dy, r] of chips) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 呆萌小怒眉 + 豆豆眼
    ctx.fillStyle = '#2f1608';
    ctx.beginPath();
    ctx.arc(cx - 8, cy + 1, 3.6, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy + 1, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2f1608';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 6);
    ctx.lineTo(cx - 4, cy - 3);
    ctx.moveTo(cx + 13, cy - 6);
    ctx.lineTo(cx + 4, cy - 3);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 9);
    ctx.lineTo(cx + 5, cy + 9);
    ctx.stroke();
  }

  private static drawBerryBat(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 2;

    // 可愛小蝠翼
    ctx.fillStyle = '#9d4edd';
    ctx.strokeStyle = '#3c096c';
    ctx.lineWidth = 3;

    // 左翅
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 2);
    ctx.quadraticCurveTo(cx - 34, cy - 20, cx - 34, cy + 4);
    ctx.quadraticCurveTo(cx - 24, cy + 12, cx - 12, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 右翅
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 2);
    ctx.quadraticCurveTo(cx + 34, cy - 20, cx + 34, cy + 4);
    ctx.quadraticCurveTo(cx + 24, cy + 12, cx + 12, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 圓滾滾莓果身體
    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 金黃大眼
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 2, 4, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#240046';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 2, 2, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 2, 2, 0, Math.PI * 2);
    ctx.fill();

    // 小虎牙
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy + 5);
    ctx.lineTo(cx - 2, cy + 10);
    ctx.lineTo(cx, cy + 5);
    ctx.moveTo(cx + 4, cy + 5);
    ctx.lineTo(cx + 2, cy + 10);
    ctx.lineTo(cx, cy + 5);
    ctx.fill();
  }

  private static drawCaramelPudding(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 8;

    // 鵝黃布丁體
    ctx.fillStyle = '#ffe169';
    ctx.strokeStyle = '#6c3c0c';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy + 20);
    ctx.quadraticCurveTo(cx - 26, cy - 24, cx, cy - 26);
    ctx.quadraticCurveTo(cx + 26, cy - 24, cx + 32, cy + 20);
    ctx.quadraticCurveTo(cx, cy + 28, cx - 32, cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 焦糖淋醬
    ctx.fillStyle = '#9c4a1a';
    ctx.beginPath();
    ctx.moveTo(cx - 21, cy - 10);
    ctx.quadraticCurveTo(cx - 18, cy - 27, cx, cy - 27);
    ctx.quadraticCurveTo(cx + 18, cy - 27, cx + 21, cy - 10);
    ctx.quadraticCurveTo(cx + 12, cy - 3, cx + 6, cy - 11);
    ctx.quadraticCurveTo(cx, cy - 2, cx - 7, cy - 11);
    ctx.quadraticCurveTo(cx - 14, cy - 4, cx - 21, cy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 頭頂鮮紅櫻桃
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx, cy - 31, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.5, cy - 33.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // 表情
    ctx.fillStyle = '#4a2511';
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 5, 4.2, 0, Math.PI * 2);
    ctx.arc(cx + 10, cy + 5, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 112, 166, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - 18, cy + 10, 5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 18, cy + 10, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4a2511';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 9, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  private static drawPuddingKing(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 12;

    // 國王紅披風底襯
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#590d22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 48, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 巨大黃金布丁身體
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#5c3317';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 26);
    ctx.quadraticCurveTo(cx - 36, cy - 30, cx, cy - 32);
    ctx.quadraticCurveTo(cx + 36, cy - 30, cx + 42, cy + 26);
    ctx.quadraticCurveTo(cx, cy + 36, cx - 42, cy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 濃郁焦糖頂蓋
    ctx.fillStyle = '#7f3300';
    ctx.beginPath();
    ctx.moveTo(cx - 29, cy - 12);
    ctx.quadraticCurveTo(cx - 24, cy - 33, cx, cy - 33);
    ctx.quadraticCurveTo(cx + 24, cy - 33, cx + 29, cy - 12);
    ctx.quadraticCurveTo(cx + 17, cy - 2, cx + 9, cy - 14);
    ctx.quadraticCurveTo(cx, cy - 1, cx - 9, cy - 14);
    ctx.quadraticCurveTo(cx - 17, cy - 2, cx - 29, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 閃耀黃金皇冠
    ctx.fillStyle = '#ffbe0b';
    ctx.strokeStyle = '#7f4f24';
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 29);
    ctx.lineTo(cx - 26, cy - 52);
    ctx.lineTo(cx - 10, cy - 41);
    ctx.lineTo(cx, cy - 58);
    ctx.lineTo(cx + 10, cy - 41);
    ctx.lineTo(cx + 26, cy - 52);
    ctx.lineTo(cx + 22, cy - 29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 皇冠寶石
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx, cy - 39, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 霸氣又可愛的魔王臉
    ctx.fillStyle = '#3c1642';
    ctx.beginPath();
    ctx.arc(cx - 14, cy + 5, 5.2, 0, Math.PI * 2);
    ctx.arc(cx + 14, cy + 5, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 15.5, cy + 3.5, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 12.5, cy + 3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3c1642';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 21, cy - 4);
    ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 21, cy - 4);
    ctx.lineTo(cx + 8, cy);
    ctx.stroke();

    // 得意大笑嘴
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx, cy + 13, 8, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  private static drawProjStar(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 20);
    glow.addColorStop(0, 'rgba(255, 243, 176, 0.95)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();

    this.drawStarPath(ctx, cx, cy, 5, 16, 7.5);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#fff9db';
    ctx.stroke();
  }

  private static drawProjMacaron(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = '#7a284b';
    ctx.lineWidth = 2.6;

    // 上殼
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6, 17, 9, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 奶油夾心
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.roundRect(cx - 18, cy - 6, 36, 9, 4);
    ctx.fill();
    ctx.stroke();

    // 下殼
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 17, 8, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(cx - 6, cy - 10, 5, 2.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawProjLollipop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;

    // 糖果棒
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx, cy + 23);
    ctx.stroke();

    // 旋渦糖體
    ctx.fillStyle = '#ff6b9d';
    ctx.strokeStyle = '#7a1c42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 白色螺旋
    ctx.strokeStyle = '#fff0f6';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let t = 0; t < Math.PI * 3.6; t += 0.25) {
      const r = t * 1.15;
      const x = cx + Math.cos(t) * r;
      const y = cy - 4 + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private static drawProjNova(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, w * 0.24, cx, cy, w * 0.49);
    grad.addColorStop(0, 'rgba(255, 112, 166, 0)');
    grad.addColorStop(0.65, 'rgba(255, 112, 166, 0.28)');
    grad.addColorStop(0.88, 'rgba(255, 77, 109, 0.82)');
    grad.addColorStop(1, 'rgba(255, 229, 236, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.49, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawProjMeteor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 24);
    glow.addColorStop(0, '#ffe5ff');
    glow.addColorStop(0.6, '#c77dff');
    glow.addColorStop(1, 'rgba(157, 78, 221, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    // 糖果包裝結
    ctx.fillStyle = '#ff99c8';
    ctx.strokeStyle = '#5a189a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 8);
    ctx.lineTo(cx - 12, cy);
    ctx.lineTo(cx - 22, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 22, cy - 8);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx + 22, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中央圓糖
    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawProjSpark(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#ffbe0b');
    grad.addColorStop(1, 'rgba(255, 190, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 滾滾曲奇投射物：金黃奶油厚切圓形巧克力曲奇 */
  private static drawProjCookie(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();

    // 柔和焦糖外圈底色
    const grad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 28);
    grad.addColorStop(0, '#ffe3a3');
    grad.addColorStop(0.65, '#f0b35a');
    grad.addColorStop(1, '#cf7d2e');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#6c3c0c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    const bumps = 16;
    for (let i = 0; i <= bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const r = 25 + (i % 2 === 0 ? 1.8 : -1.2);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 內環烤色花紋（讓滾動旋轉非常明顯）
    ctx.strokeStyle = 'rgba(138, 72, 18, 0.35)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 濃郁巧克力豆與白色糖豆點綴
    const chips: [number, number, number, string][] = [
      [-10, -10, 4.4, '#5a2d0c'],
      [11, -8, 4.0, '#5a2d0c'],
      [-12, 8, 3.8, '#5a2d0c'],
      [8, 12, 4.5, '#5a2d0c'],
      [0, -1, 4.2, '#6f3710'],
      [14, 4, 2.8, '#fff8e8'],
      [-3, -16, 2.6, '#fff8e8'],
    ];
    for (const [dx, dy, r, col] of chips) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 奶油光澤
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 9, cy - 14, 6, 2.8, -0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 彈珠波子糖投射物：晶瑩剔透的彩紋玻璃彈珠糖 */
  private static drawProjMarble(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();

    // 夢幻天藍漸層球體
    const grad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 16);
    grad.addColorStop(0, '#e8fcff');
    grad.addColorStop(0.45, '#72efdd');
    grad.addColorStop(0.85, '#4cc9f0');
    grad.addColorStop(1, '#4361ee');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#2b2d6e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 內部彩色絲帶波紋
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(255, 112, 166, 0.85)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 7);
    ctx.bezierCurveTo(cx - 4, cy - 10, cx + 4, cy + 10, cx + 12, cy - 6);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 133, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 3);
    ctx.bezierCurveTo(cx - 3, cy - 8, cx + 5, cy + 7, cx + 11, cy - 9);
    ctx.stroke();
    ctx.restore();

    // 玻璃圓潤反光點
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy - 5.5, 4.2, 2.5, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 5.5, cy + 5.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 爆炸珍珠糖投射物：小巧繽紛爆裂珍珠糖珠 */
  private static drawProjPearl(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();

    // 粉彩微光外暈
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 18);
    glow.addColorStop(0, 'rgba(255, 214, 231, 0.9)');
    glow.addColorStop(0.65, 'rgba(255, 93, 143, 0.4)');
    glow.addColorStop(1, 'rgba(255, 93, 143, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // 珍珠糖本體（草莓粉＋奶油珍珠光澤）
    const grad = ctx.createRadialGradient(cx - 4, cy - 4, 1.5, cx, cy, 13);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#ffc2d4');
    grad.addColorStop(0.8, '#ff5d8f');
    grad.addColorStop(1, '#c9184a');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#590d22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 表面繽紛糖粒斑點
    const dots: [number, number, string][] = [
      [4, -3, '#ffd166'],
      [-5, 4, '#72efdd'],
      [3, 5, '#e0aaff'],
    ];
    for (const [dx, dy, col] of dots) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 珍珠高光星芒
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 4.2, cy - 4.2, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 升級圖示：香甜橙汁杯（帶柳橙片與吸管） */
  private static drawIconOrangeJuice(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 4;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 條紋吸管
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy - 10);
    ctx.lineTo(cx + 12, cy - 23);
    ctx.lineTo(cx + 20, cy - 21);
    ctx.stroke();

    // 柳橙切片掛在杯緣
    ctx.fillStyle = '#ff9f1c';
    ctx.strokeStyle = '#7f4f24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe5a3';
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 12, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 12, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // 玻璃杯身
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.strokeStyle = '#6c3c0c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 12);
    ctx.lineTo(cx + 14, cy - 12);
    ctx.lineTo(cx + 10, cy + 18);
    ctx.lineTo(cx - 10, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 鮮榨橘子汁液體
    const jGrad = ctx.createLinearGradient(cx, cy - 6, cx, cy + 16);
    jGrad.addColorStop(0, '#ffbe0b');
    jGrad.addColorStop(1, '#fb8500');
    ctx.fillStyle = jGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 6);
    ctx.lineTo(cx + 12, cy - 6);
    ctx.lineTo(cx + 8.5, cy + 16);
    ctx.lineTo(cx - 8.5, cy + 16);
    ctx.closePath();
    ctx.fill();

    // 氣泡與玻璃高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(cx - 8, cy - 4, 3.2, 16);
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 2, 2.2, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy + 9, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 升級圖示：香濃鮮奶瓶（帶愛心貼紙） */
  private static drawIconFreshMilk(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 牛奶瓶身
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2b4c7e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 19);
    ctx.lineTo(cx + 7, cy - 19);
    ctx.lineTo(cx + 8, cy - 10);
    ctx.quadraticCurveTo(cx + 15, cy - 5, cx + 15, cy + 4);
    ctx.lineTo(cx + 15, cy + 16);
    ctx.quadraticCurveTo(cx + 15, cy + 21, cx + 9, cy + 21);
    ctx.lineTo(cx - 9, cy + 21);
    ctx.quadraticCurveTo(cx - 15, cy + 21, cx - 15, cy + 16);
    ctx.lineTo(cx - 15, cy + 4);
    ctx.quadraticCurveTo(cx - 15, cy - 5, cx - 8, cy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 粉藍色瓶蓋
    ctx.fillStyle = '#4dabf7';
    ctx.beginPath();
    ctx.roundRect(cx - 9, cy - 24, 18, 6.5, 3);
    ctx.fill();
    ctx.stroke();

    // 牛奶液面淡藍陰影
    ctx.fillStyle = '#dbeeff';
    ctx.fillRect(cx - 13, cy + 12, 26, 6);

    // 瓶身可愛天藍標籤＋粉紅小愛心（代表回血！）
    ctx.fillStyle = '#a5d8ff';
    ctx.fillRect(cx - 13.5, cy - 2, 27, 13);
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath();
    ctx.arc(cx - 3, cy + 3, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy + 3, 3.2, 0, Math.PI * 2);
    ctx.moveTo(cx - 6, cy + 4.2);
    ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx + 6, cy + 4.2);
    ctx.closePath();
    ctx.fill();

    // 瓶身亮光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(cx - 11, cy - 6, 3, 18);

    ctx.restore();
  }

  private static drawExpStar(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    fill: string,
    center: string,
    stroke: string,
  ): void {
    const cx = w / 2;
    const cy = h / 2;
    const outer = w * 0.42;
    const inner = outer * 0.48;
    this.drawStarPath(ctx, cx, cy, 5, outer, inner);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    ctx.fillStyle = center;
    ctx.beginPath();
    ctx.arc(cx, cy, outer * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPickupMagnet(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 2;
    ctx.lineWidth = 9;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 13, Math.PI, 0, false);
    ctx.lineTo(cx + 13, cy + 12);
    ctx.moveTo(cx - 13, cy - 2);
    ctx.lineTo(cx - 13, cy + 12);
    ctx.stroke();

    // 銀色磁極頭
    ctx.fillStyle = '#e0fbfc';
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 18, cy + 7, 10, 7);
    ctx.strokeRect(cx - 18, cy + 7, 10, 7);
    ctx.fillRect(cx + 8, cy + 7, 10, 7);
    ctx.strokeRect(cx + 8, cy + 7, 10, 7);
  }

  private static drawPickupCake(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cx = w / 2;
    const cy = h / 2 + 4;
    // 蛋糕體
    ctx.fillStyle = '#fff1d0';
    ctx.strokeStyle = '#7f4f24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(cx - 16, cy - 8, 32, 20, 5);
    ctx.fill();
    ctx.stroke();

    // 草莓夾層
    ctx.fillStyle = '#ff70a6';
    ctx.fillRect(cx - 15, cy, 30, 5);

    // 奶油頂
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 17, cy - 11, 34, 8, 4);
    ctx.fill();
    ctx.stroke();

    // 頂部草莓
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx, cy - 15, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private static drawIconBadge(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    bg: string,
    border: string,
  ): void {
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 16);
    ctx.fill();
    ctx.stroke();
  }

  private static drawStarPath(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number,
  ): void {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }
}
