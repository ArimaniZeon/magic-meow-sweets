import Phaser from 'phaser';
import {
  FONT_FAMILY,
  createWordWrap,
  formatWeaponDetailedStats,
  getWeaponStarTip,
  getWeaponText,
  t,
} from '../data/i18n';
import { WEAPONS, WeaponConfig } from '../data/weapons';
import { getTextResolution, getViewportMetrics, pointerToLogical } from './displayMetrics';

export interface PauseModalSnapshot {
  level: number;
  exp: number;
  expRequired: number;
  hp: number;
  maxHp: number;
  remainSec: number;
  kills: number;
  waveTitle: string;
  weaponStars: Record<string, number>;
  reason: 'manual' | 'auto';
}

/**
 * 遊戲暫停與角色武器／技能詳細情報視窗
 * - 點擊畫面左上角 Lv.? 或技能圖示、或關閉螢幕／切換畫面時開啟。
 * - 完整列出角色即時屬性與所有已持有主動武器／被動技能的當前數值與下一星強化預覽。
 * - 支援手機觸控上下拖曳捲動、電腦滑鼠滾輪捲動、點擊右上角「✕」／底部「繼續遊戲」或按鍵盤 X / Esc 返回遊戲。
 */
export class PauseModal {
  private readonly scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container | null = null;
  private listContent: Phaser.GameObjects.Container | null = null;
  private maskGfx: Phaser.GameObjects.Graphics | null = null;
  private scrollThumb: Phaser.GameObjects.Graphics | null = null;

  private isOpenFlag = false;
  private openedAtMs = 0;
  private onCloseCallback: (() => void) | null = null;
  private keyHandler: ((event: KeyboardEvent) => void) | null = null;

  // 捲動狀態
  private scrollY = 0;
  private maxScroll = 0;
  private listRect = { x: 0, y: 0, width: 0, height: 0 };
  private dragging = false;
  private dragPointerId: number | null = null;
  private lastPointerY = 0;

  // 捲軸幾何資訊
  private scrollTrackX = 0;
  private scrollTrackY = 0;
  private scrollTrackH = 0;
  private contentTotalH = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  get isOpen(): boolean {
    return this.isOpenFlag;
  }

  show(snapshot: PauseModalSnapshot, onClose: () => void, preserveScroll = false): void {
    const prevScrollY = preserveScroll ? this.scrollY : 0;
    this.hide();

    this.isOpenFlag = true;
    this.openedAtMs = performance.now();
    this.onCloseCallback = onClose;

    const metrics = getViewportMetrics(this.scene);
    const w = metrics.width;
    const h = metrics.height;
    const { safe } = metrics;
    const textRes = getTextResolution();

    const availLeft = safe.left + 12;
    const availRight = w - safe.right - 12;
    const availW = Math.max(280, availRight - availLeft);
    const availTop = safe.top + 8;
    const availBottom = h - safe.bottom - 10;
    const availH = Math.max(240, availBottom - availTop);
    const centerX = (availLeft + availRight) * 0.5;
    const centerY = (availTop + availBottom) * 0.5;

    const isPortrait = h > w * 1.05;
    const isCompact = availW < 370;
    const isShort = availH < 360;

    const root = this.scene.add
      .container(metrics.uiOriginX, metrics.uiOriginY)
      .setScrollFactor(0)
      .setDepth(1250);
    this.container = root;

    // 1. 全螢幕莓果紫遮罩（阻擋穿透點擊到下方遊戲或 HUD）
    const backdrop = this.scene.add
      .rectangle(w / 2, h / 2, w + 48, h + 48, 0x1e112a, 0.78)
      .setScrollFactor(0)
      .setInteractive();
    root.add(backdrop);

    // 2. 主卡片面板（自動避開安全區域並於直向／橫向居中）
    const panelW = Math.min(availW, isPortrait ? 430 : 600);
    const panelH = Math.min(availH, isPortrait ? 650 : 560);
    const panelLeft = centerX - panelW / 2;
    const panelTop = centerY - panelH / 2;
    const panelRight = panelLeft + panelW;
    const panelBottom = panelTop + panelH;

    const panelBg = this.scene.add.graphics();
    panelBg.fillStyle(0x2b153a, 0.45);
    panelBg.fillRoundedRect(panelLeft, panelTop + 6, panelW, panelH, 24);
    panelBg.fillStyle(0xfff8f0, 0.98);
    panelBg.fillRoundedRect(panelLeft, panelTop, panelW, panelH, 24);
    panelBg.lineStyle(4, 0xff8fab, 1);
    panelBg.strokeRoundedRect(panelLeft, panelTop, panelW, panelH, 24);
    root.add(panelBg);

    // 3. 標題列與右上角「✕」關閉鈕
    const loc = t();
    const headerTitleY = panelTop + (isShort ? 22 : 26);
    const headerTitle = this.scene.add
      .text(panelLeft + 20, headerTitleY, loc.pauseTitle, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact || isShort ? '19px' : '23px',
        fontStyle: 'bold',
        color: '#5a189a',
        resolution: textRes,
      })
      .setOrigin(0, 0.5);

    const subLabel = snapshot.reason === 'auto' ? loc.pauseSubAuto : loc.pauseSubManual;
    const headerSub = this.scene.add
      .text(panelLeft + 20, headerTitleY + (isShort ? 20 : 24), subLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11px' : '12px',
        color: snapshot.reason === 'auto' ? '#9d4edd' : '#7b5e85',
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    const maxSubW = panelW - 76;
    if (headerSub.width > maxSubW) {
      headerSub.setScale(maxSubW / headerSub.width);
    }

    const closeBtn = this.createCloseButton(panelRight - 30, panelTop + (isShort ? 26 : 30), textRes);
    root.add([headerTitle, headerSub, closeBtn]);

    // 4. 角色即時狀態摘要卡
    const summaryLeft = panelLeft + 16;
    const summaryTop = panelTop + (isShort ? 54 : 66);
    const summaryW = panelW - 32;
    const summaryH = isShort ? 50 : 60;

    const summaryBg = this.scene.add.graphics();
    summaryBg.fillStyle(0xf5ecff, 1);
    summaryBg.fillRoundedRect(summaryLeft, summaryTop, summaryW, summaryH, 14);
    summaryBg.lineStyle(2, 0xd9b8ff, 1);
    summaryBg.strokeRoundedRect(summaryLeft, summaryTop, summaryW, summaryH, 14);
    root.add(summaryBg);

    const mm = Math.floor(snapshot.remainSec / 60);
    const ss = snapshot.remainSec % 60;
    const timeStr = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

    const magnetStar = snapshot.weaponStars['sugar_magnet'] ?? 0;
    const juiceStar = snapshot.weaponStars['orange_juice'] ?? 0;
    const milkStar = snapshot.weaponStars['fresh_milk'] ?? 0;
    const speedPct = Math.round((1 + magnetStar * 0.08 + juiceStar * 0.1) * 100);
    const magnetPct = Math.round((1 + magnetStar * 0.45) * 100);
    const line1 = `⭐ Lv.${snapshot.level} (${snapshot.exp}/${snapshot.expRequired})   ♥ ${Math.ceil(snapshot.hp)}/${snapshot.maxHp}   ⏱ ${timeStr}   🍬 ${snapshot.kills}`;
    const line2 = loc.summaryLine2(speedPct, magnetPct, milkStar);

    const summaryRow1 = this.scene.add
      .text(centerX, summaryTop + (isShort ? 16 : 20), line1, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11.5px' : '13px',
        fontStyle: 'bold',
        color: '#3c1642',
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (summaryRow1.width > summaryW - 16) {
      summaryRow1.setScale((summaryW - 16) / summaryRow1.width);
    }

    const summaryRow2 = this.scene.add
      .text(centerX, summaryTop + (isShort ? 36 : 42), line2, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11px' : '12px',
        color: '#6d4c78',
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (summaryRow2.width > summaryW - 16) {
      summaryRow2.setScale((summaryW - 16) / summaryRow2.width);
    }

    root.add([summaryRow1, summaryRow2]);

    // 5. 整理目前持有的武器（主動在前、被動在後）
    const ownedWeapons: { weapon: WeaponConfig; star: number; isPassive: boolean }[] = [];
    for (const wp of WEAPONS) {
      const star = snapshot.weaponStars[wp.id] ?? 0;
      if (star <= 0 || wp.pattern === 'instant_heal') continue;
      ownedWeapons.push({
        weapon: wp,
        star,
        isPassive: this.isPassivePattern(wp.pattern),
      });
    }
    ownedWeapons.sort((a, b) => Number(a.isPassive) - Number(b.isPassive));

    // 區段標題列
    const sectionY = summaryTop + summaryH + (isShort ? 14 : 18);
    const activeCount = ownedWeapons.filter((item) => !item.isPassive).length;
    const passiveCount = ownedWeapons.length - activeCount;

    const sectionTitle = this.scene.add
      .text(panelLeft + 20, sectionY, loc.sectionHeader(activeCount, passiveCount), {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '12.5px' : '14px',
        fontStyle: 'bold',
        color: '#5a189a',
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    root.add(sectionTitle);

    // 6. 可捲動武器清單區域
    const footerH = isShort ? 54 : 66;
    const listLeft = panelLeft + 16;
    const listTop = sectionY + (isShort ? 13 : 16);
    const listW = panelW - 32;
    const listBottom = panelBottom - footerH;
    const listH = Math.max(76, listBottom - listTop);

    this.listRect = { x: listLeft, y: listTop, width: listW, height: listH };

    // 清單區淺色底框
    const listFrame = this.scene.add.graphics();
    listFrame.fillStyle(0xfaf2ff, 0.72);
    listFrame.fillRoundedRect(listLeft, listTop, listW, listH, 14);
    listFrame.lineStyle(1.5, 0xe8d5f5, 1);
    listFrame.strokeRoundedRect(listLeft, listTop, listW, listH, 14);
    root.add(listFrame);

    // 內容容器
    const content = this.scene.add.container(listLeft, listTop).setScrollFactor(0);
    this.listContent = content;
    root.add(content);

    const cardPadX = 8;
    const cardW = listW - cardPadX * 2 - 8; // 右側留 8px 給捲軸
    let curY = 8;

    if (ownedWeapons.length === 0) {
      const emptyTxt = this.scene.add
        .text(listW / 2, listH / 2, loc.emptyOwned, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: '#8f6b99',
          resolution: textRes,
        })
        .setOrigin(0.5);
      content.add(emptyTxt);
      curY = listH;
    } else {
      for (const item of ownedWeapons) {
        const card = this.createDetailCard(
          cardPadX,
          curY,
          cardW,
          item.weapon,
          item.star,
          item.isPassive,
          snapshot.maxHp,
          isCompact,
          textRes,
        );
        content.add(card.container);
        curY += card.height + 8;
      }
    }

    this.contentTotalH = curY + 2;
    this.maxScroll = Math.max(0, this.contentTotalH - listH);
    this.scrollY = Phaser.Math.Clamp(prevScrollY, 0, this.maxScroll);
    content.setY(listTop - this.scrollY);

    // 遮罩（對齊高 DPI 攝影機的 UI 原點並設 scrollFactor(0)，確保裁剪區域精準）
    this.maskGfx = this.scene.make
      .graphics({ x: metrics.uiOriginX, y: metrics.uiOriginY }, false)
      .setScrollFactor(0);
    this.maskGfx.fillStyle(0xffffff, 1);
    this.maskGfx.fillRect(listLeft + 1, listTop + 1, listW - 2, listH - 2);
    content.setMask(this.maskGfx.createGeometryMask());

    // 若內容超出可視高度，顯示滑動提示與右側捲軸
    if (this.maxScroll > 0) {
      const scrollHint = this.scene.add
        .text(panelRight - 20, sectionY, loc.scrollHint, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: '#9d4edd',
          resolution: textRes,
        })
        .setOrigin(1, 0.5);
      root.add(scrollHint);
      const maxTitleW = panelW - 44 - scrollHint.width - 8;
      if (sectionTitle.width > maxTitleW && maxTitleW > 80) {
        sectionTitle.setScale(maxTitleW / sectionTitle.width);
      }

      this.scrollTrackX = listLeft + listW - 9;
      this.scrollTrackY = listTop + 8;
      this.scrollTrackH = listH - 16;

      const track = this.scene.add.graphics();
      track.fillStyle(0xe4d1f2, 0.9);
      track.fillRoundedRect(this.scrollTrackX, this.scrollTrackY, 4, this.scrollTrackH, 2);
      root.add(track);

      this.scrollThumb = this.scene.add.graphics();
      root.add(this.scrollThumb);
      this.drawScrollThumb();
    }

    // 7. 底部「繼續遊戲」按鈕
    const resumeBtn = this.createResumeButton(
      centerX,
      panelBottom - footerH / 2,
      200,
      isShort ? 38 : 44,
      textRes,
    );
    root.add(resumeBtn);

    // 8. 註冊拖曳／滾輪捲動與鍵盤退出事件
    this.scene.input.on('pointerdown', this.handlePointerDown, this);
    this.scene.input.on('pointermove', this.handlePointerMove, this);
    this.scene.input.on('pointerup', this.handlePointerUp, this);
    this.scene.input.on('pointerupoutside', this.handlePointerUp, this);
    this.scene.input.on('wheel', this.handleWheel, this);

    this.keyHandler = (event: KeyboardEvent) => {
      if (!this.isOpenFlag || event.repeat) return;
      if (performance.now() - this.openedAtMs < 60) return;
      const k = event.key;
      if (k === 'x' || k === 'X' || k === 'Escape' || k === 'p' || k === 'P') {
        event.preventDefault();
        this.requestClose();
      }
    };
    window.addEventListener('keydown', this.keyHandler);
  }

  private createCloseButton(
    x: number,
    y: number,
    textRes: number,
  ): Phaser.GameObjects.Container {
    const btn = this.scene.add.container(x, y).setScrollFactor(0);
    const bg = this.scene.add.graphics();
    const drawBg = (hovered: boolean) => {
      bg.clear();
      bg.fillStyle(0x2b153a, 0.25);
      bg.fillCircle(0, 3, 18);
      bg.fillStyle(hovered ? 0xff6b8b : 0xff4d6d, 1);
      bg.fillCircle(0, 0, 18);
      bg.lineStyle(2.5, 0xffffff, 0.95);
      bg.strokeCircle(0, 0, 18);
    };
    drawBg(false);

    const xLabel = this.scene.add
      .text(0, 0, '✕', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        resolution: textRes,
      })
      .setOrigin(0.5);

    btn.add([bg, xLabel]).setSize(44, 44).setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => {
      drawBg(true);
      btn.setScale(1.07);
    });
    btn.on('pointerout', () => {
      drawBg(false);
      btn.setScale(1);
    });
    btn.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      btn.setScale(0.93);
      this.requestClose();
    });
    return btn;
  }

  private createResumeButton(
    x: number,
    y: number,
    w: number,
    h: number,
    textRes: number,
  ): Phaser.GameObjects.Container {
    const btn = this.scene.add.container(x, y).setScrollFactor(0);
    const bg = this.scene.add.graphics();
    const drawBg = (hovered: boolean) => {
      bg.clear();
      bg.fillStyle(0x2b153a, 0.25);
      bg.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
      bg.fillStyle(hovered ? 0xff6b8b : 0xff4d6d, 1);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      bg.lineStyle(2.5, 0xffffff, 0.92);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    };
    drawBg(false);

    const txt = this.scene.add
      .text(0, 0, t().resumeBtn, {
        fontFamily: FONT_FAMILY,
        fontSize: h < 42 ? '16px' : '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        resolution: textRes,
      })
      .setOrigin(0.5);

    btn.add([bg, txt]).setSize(w, h).setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => {
      drawBg(true);
      btn.setScale(1.04);
    });
    btn.on('pointerout', () => {
      drawBg(false);
      btn.setScale(1);
    });
    btn.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation();
      btn.setScale(0.95);
      this.requestClose();
    });
    return btn;
  }

  private createDetailCard(
    x: number,
    y: number,
    w: number,
    weapon: WeaponConfig,
    star: number,
    isPassive: boolean,
    playerMaxHp: number,
    isCompact: boolean,
    textRes: number,
  ): { container: Phaser.GameObjects.Container; height: number } {
    const card = this.scene.add.container(x, y);

    const textLeft = 66;
    const textRightPad = 12;
    const textWrapW = Math.max(120, w - textLeft - textRightPad);

    const loc = t();
    const wpText = getWeaponText(weapon);

    // 1. 名稱 + 類別標籤 + 星級
    const nameTxt = this.scene.add
      .text(textLeft, 12, wpText.name, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '14px' : '15px',
        fontStyle: 'bold',
        color: '#3c1642',
        resolution: textRes,
      })
      .setOrigin(0, 0);

    const badgeLabel = isPassive ? loc.tagPassive : loc.tagActive;
    const badgeTxt = this.scene.add
      .text(0, 21.5, badgeLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: isPassive ? '#007f73' : '#c9184a',
        resolution: textRes,
      })
      .setOrigin(0.5);
    const badgeW = Math.max(34, Math.ceil(badgeTxt.width + 12));
    const badgeX = textLeft + nameTxt.width + 6;
    badgeTxt.setX(badgeX + badgeW / 2);

    const badgeBg = this.scene.add.graphics();
    badgeBg.fillStyle(isPassive ? 0xdff7f4 : 0xffe0ea, 1);
    badgeBg.fillRoundedRect(badgeX, 13, badgeW, 17, 8);

    const isMax = star >= weapon.maxStars;
    const starsLabel =
      this.buildStarString(weapon.maxStars, star) + (isMax ? ' MAX' : ` (${star}/${weapon.maxStars})`);
    const starTxt = this.scene.add
      .text(w - textRightPad, 13, starsLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11px' : '12px',
        fontStyle: 'bold',
        color: isMax ? '#d97706' : '#e67700',
        resolution: textRes,
      })
      .setOrigin(1, 0);

    // 窄螢幕自動將星級移至名稱下一行，避免與標籤重疊
    const starNeedsOwnRow = badgeX + badgeW + 6 > w - textRightPad - starTxt.width - 4;
    let taglineY = 34;
    if (starNeedsOwnRow) {
      starTxt.setOrigin(0, 0).setPosition(textLeft, 33);
      taglineY = 51;
    }

    // 2. 武器一句話介紹
    const taglineTxt = this.scene.add
      .text(textLeft, taglineY, wpText.tagline, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11px' : '12px',
        color: '#6d4c78',
        wordWrap: createWordWrap(textWrapW),
        resolution: textRes,
      })
      .setOrigin(0, 0);

    // 3. 目前詳細戰鬥數值
    const statsY = taglineY + taglineTxt.height + 4;
    const statsSummary = formatWeaponDetailedStats(weapon, star, playerMaxHp);
    const statsTxt = this.scene.add
      .text(textLeft, statsY, statsSummary, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '11.5px' : '12px',
        fontStyle: 'bold',
        color: '#3c1642',
        wordWrap: createWordWrap(textWrapW),
        lineSpacing: 3,
        resolution: textRes,
      })
      .setOrigin(0, 0);

    // 4. 下一星強化預告或滿星狀態
    const nextY = statsY + statsTxt.height + 4;
    const nextLine = isMax
      ? loc.maxedTip
      : loc.nextStarLine(star + 1, getWeaponStarTip(weapon, star));
    const nextTxt = this.scene.add
      .text(textLeft, nextY, nextLine, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompact ? '10.5px' : '11.5px',
        fontStyle: isMax ? 'bold' : 'normal',
        color: isMax ? '#d97706' : '#8e44ad',
        wordWrap: createWordWrap(textWrapW),
        resolution: textRes,
      })
      .setOrigin(0, 0);

    const cardH = Math.max(88, Math.ceil(nextY + nextTxt.height + 11));

    // 卡片底板與左側主題色條
    const bg = this.scene.add.graphics();
    bg.fillStyle(0xffffff, 0.98);
    bg.fillRoundedRect(0, 0, w, cardH, 14);
    bg.lineStyle(2, 0xeadbf5, 1);
    bg.strokeRoundedRect(0, 0, w, cardH, 14);
    bg.fillStyle(weapon.accentColor, 1);
    bg.fillRoundedRect(0, 6, 6, cardH - 12, 3);

    // 左側圓形圖示底座 + 圖示
    const iconCenterX = 36;
    const iconCenterY = cardH / 2;
    bg.fillStyle(weapon.accentColor, 0.18);
    bg.fillCircle(iconCenterX, iconCenterY, 22);
    bg.lineStyle(1.8, weapon.accentColor, 0.65);
    bg.strokeCircle(iconCenterX, iconCenterY, 22);

    const icon = this.scene.add.image(iconCenterX, iconCenterY, weapon.iconKey).setScale(0.6);

    card.add([bg, icon, nameTxt, badgeBg, badgeTxt, starTxt, taglineTxt, statsTxt, nextTxt]);
    return { container: card, height: cardH };
  }

  private isPassivePattern(pattern: WeaponConfig['pattern']): boolean {
    return (
      pattern === 'passive_magnet' ||
      pattern === 'passive_speed' ||
      pattern === 'passive_regen'
    );
  }

  private buildStarString(maxStars: number, currentStar: number): string {
    let out = '';
    for (let i = 1; i <= maxStars; i++) {
      out += i <= currentStar ? '★' : '☆';
    }
    return out;
  }

  private drawScrollThumb(): void {
    if (!this.scrollThumb || this.maxScroll <= 0 || this.contentTotalH <= 0) return;
    this.scrollThumb.clear();
    const visibleRatio = Math.min(1, this.listRect.height / this.contentTotalH);
    const thumbH = Math.max(24, this.scrollTrackH * visibleRatio);
    const travel = Math.max(0, this.scrollTrackH - thumbH);
    const progress = this.scrollY / this.maxScroll;
    const thumbY = this.scrollTrackY + travel * progress;

    this.scrollThumb.fillStyle(0x9d4edd, 0.85);
    this.scrollThumb.fillRoundedRect(this.scrollTrackX, thumbY, 4, thumbH, 2);
  }

  private setScroll(nextY: number): void {
    if (!this.listContent) return;
    this.scrollY = Phaser.Math.Clamp(nextY, 0, this.maxScroll);
    this.listContent.setY(this.listRect.y - this.scrollY);
    this.drawScrollThumb();
  }

  private isInsideList(x: number, y: number): boolean {
    return (
      x >= this.listRect.x &&
      x <= this.listRect.x + this.listRect.width &&
      y >= this.listRect.y &&
      y <= this.listRect.y + this.listRect.height
    );
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.isOpenFlag || this.maxScroll <= 0) return;
    const pos = pointerToLogical(pointer);
    if (!this.isInsideList(pos.x, pos.y)) return;
    this.dragging = true;
    this.dragPointerId = pointer.id;
    this.lastPointerY = pos.y;
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isOpenFlag || !this.dragging || pointer.id !== this.dragPointerId) return;
    const pos = pointerToLogical(pointer);
    const dy = pos.y - this.lastPointerY;
    this.lastPointerY = pos.y;
    this.setScroll(this.scrollY - dy);
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.dragPointerId) return;
    this.dragging = false;
    this.dragPointerId = null;
  }

  private handleWheel(
    pointer: Phaser.Input.Pointer,
    _gameObjects: Phaser.GameObjects.GameObject[],
    _deltaX: number,
    deltaY: number,
  ): void {
    if (!this.isOpenFlag || this.maxScroll <= 0) return;
    const pos = pointerToLogical(pointer);
    if (!this.isInsideList(pos.x, pos.y)) return;
    this.setScroll(this.scrollY + deltaY * 0.55);
  }

  private requestClose(): void {
    if (!this.isOpenFlag) return;
    const cb = this.onCloseCallback;
    this.hide();
    cb?.();
  }

  hide(): void {
    this.isOpenFlag = false;
    this.onCloseCallback = null;
    this.dragging = false;
    this.dragPointerId = null;

    this.scene.input.off('pointerdown', this.handlePointerDown, this);
    this.scene.input.off('pointermove', this.handlePointerMove, this);
    this.scene.input.off('pointerup', this.handlePointerUp, this);
    this.scene.input.off('pointerupoutside', this.handlePointerUp, this);
    this.scene.input.off('wheel', this.handleWheel, this);

    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }

    if (this.listContent) {
      this.listContent.clearMask(true);
      this.listContent = null;
    }
    if (this.maskGfx) {
      this.maskGfx.destroy();
      this.maskGfx = null;
    }
    this.scrollThumb = null;

    if (this.container) {
      this.container.destroy(true);
      this.container = null;
    }
  }
}
