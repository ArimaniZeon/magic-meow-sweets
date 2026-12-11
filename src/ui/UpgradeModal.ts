import Phaser from 'phaser';
import { FONT_FAMILY, createWordWrap, getWeaponText, t } from '../data/i18n';
import { WeaponConfig } from '../data/weapons';
import { getTextResolution, getViewportMetrics } from './displayMetrics';

export interface UpgradeChoice {
  weapon: WeaponConfig;
  currentStar: number; // 0 代表尚未持有
  nextStar: number;
  tip: string;
}

/**
 * 極簡「三選一」圖示升級卡片
 * 針對手機豎屏與橫屏／電腦寬螢幕自動切換排版，支援螢幕旋轉即時重排，並支援點擊與鍵盤 1 / 2 / 3 快捷選取。
 */
export class UpgradeModal {
  private readonly scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container | null = null;
  private currentLevel = 1;
  private currentChoices: UpgradeChoice[] = [];
  private onPickCallback: ((choice: UpgradeChoice) => void) | null = null;
  private isOpenFlag = false;
  private keyHandler: ((event: KeyboardEvent) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  get isOpen(): boolean {
    return this.isOpenFlag;
  }

  show(
    level: number,
    choices: UpgradeChoice[],
    onPick: (choice: UpgradeChoice) => void,
    animate = true,
  ): void {
    this.hide();
    this.isOpenFlag = true;
    this.currentLevel = level;
    this.currentChoices = choices;
    this.onPickCallback = onPick;

    const metrics = getViewportMetrics(this.scene);
    const w = metrics.width;
    const h = metrics.height;
    const { safe } = metrics;
    const textRes = getTextResolution();

    const availLeft = safe.left + 12;
    const availRight = w - safe.right - 12;
    const availW = Math.max(260, availRight - availLeft);
    const availTop = safe.top + 8;
    const availBottom = h - safe.bottom - 12;
    const availH = Math.max(220, availBottom - availTop);
    const centerX = (availLeft + availRight) * 0.5;

    const isPortrait = h > w * 1.05;
    const isCompactH = availH < 340;

    const root = this.scene.add
      .container(metrics.uiOriginX, metrics.uiOriginY)
      .setScrollFactor(0)
      .setDepth(1200);
    this.container = root;

    // 半透明莓果紫遮罩（必須 setScrollFactor(0) 確保點擊區域與螢幕對齊）
    const backdrop = this.scene.add
      .rectangle(w / 2, h / 2, w + 48, h + 48, 0x1e112a, 0.72)
      .setScrollFactor(0)
      .setInteractive();
    root.add(backdrop);

    // 標題（避開頂部安全區域與鏡頭挖孔）
    const titleY = isPortrait
      ? availTop + Math.min(34, availH * 0.06)
      : availTop + (isCompactH ? 18 : Math.min(30, availH * 0.08));
    const titleFontSize = isPortrait ? '25px' : isCompactH ? '22px' : '30px';
    const titleText = this.scene.add
      .text(centerX, titleY, t().upgradeTitle(level), {
        fontFamily: FONT_FAMILY,
        fontSize: titleFontSize,
        fontStyle: 'bold',
        color: '#fff3b0',
        stroke: '#3c1642',
        strokeThickness: 6,
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (titleText.width > availW - 16) {
      titleText.setScale((availW - 16) / titleText.width);
    }

    const subOffset = isCompactH ? 24 : 32;
    const subText = this.scene.add
      .text(centerX, titleY + subOffset, t().upgradeSubtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: isCompactH ? '13px' : '15px',
        color: '#f7d6e0',
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (subText.width > availW - 16) {
      subText.setScale((availW - 16) / subText.width);
    }
    root.add([titleText, subText]);

    // 計算卡片尺寸與位置
    const count = choices.length;
    const cardsTop = titleY + subOffset + (isCompactH ? 18 : 26);
    const cardsAreaH = Math.max(140, availBottom - cardsTop);

    if (isPortrait) {
      const gap = 14;
      const cardW = Math.min(availW - 12, 360);
      const cardH = Math.max(92, Math.min(126, (cardsAreaH - gap * Math.max(0, count - 1)) / Math.max(count, 1)));
      const totalH = count * cardH + Math.max(0, count - 1) * gap;
      const startY = cardsTop + Math.max(0, (cardsAreaH - totalH) * 0.42) + cardH / 2;

      choices.forEach((choice, idx) => {
        const cy = startY + idx * (cardH + gap);
        const card = this.createHorizontalCard(centerX, cy, cardW, cardH, choice, idx, animate, textRes);
        root.add(card);
      });
    } else {
      const gap = availW < 540 ? 12 : 18;
      const cardW = Math.min(215, (availW - gap * Math.max(0, count - 1) - 12) / Math.max(count, 1));
      const cardH = Math.max(164, Math.min(268, cardsAreaH - 8));
      const totalW = count * cardW + Math.max(0, count - 1) * gap;
      const startX = centerX - totalW / 2 + cardW / 2;
      const cy = cardsTop + cardsAreaH * 0.5;

      choices.forEach((choice, idx) => {
        const cx = startX + idx * (cardW + gap);
        const card = this.createVerticalCard(cx, cy, cardW, cardH, choice, idx, animate, textRes);
        root.add(card);
      });
    }

    // 鍵盤 1 / 2 / 3 快速選擇
    this.keyHandler = (event: KeyboardEvent) => {
      if (!this.isOpenFlag) return;
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < this.currentChoices.length) {
        this.selectChoice(this.currentChoices[idx]);
      }
    };
    window.addEventListener('keydown', this.keyHandler);
  }

  /** 螢幕旋轉或視窗尺寸變動時即時重排目前開啟中的升級卡片 */
  relayout(): void {
    if (!this.isOpenFlag || !this.onPickCallback || this.currentChoices.length === 0) return;
    this.show(this.currentLevel, this.currentChoices, this.onPickCallback, false);
  }

  private createVerticalCard(
    x: number,
    y: number,
    w: number,
    h: number,
    choice: UpgradeChoice,
    index: number,
    animate: boolean,
    textRes: number,
  ): Phaser.GameObjects.Container {
    const card = this.scene.add.container(x, y);
    const { weapon, currentStar, nextStar, tip } = choice;
    const isShortCard = h < 210;

    const bg = this.scene.add.graphics();
    this.drawCardPanel(bg, w, h, weapon.accentColor, false);
    card.add(bg);

    // 快捷鍵角標
    const keyBadge = this.scene.add
      .text(-w / 2 + 12, -h / 2 + 10, `${index + 1}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#8f6b99',
        resolution: textRes,
      })
      .setOrigin(0, 0);
    card.add(keyBadge);

    // NEW 標籤（尚未持有時顯示）
    if (currentStar === 0 && weapon.pattern !== 'instant_heal') {
      const tag = this.scene.add.graphics();
      tag.fillStyle(0xff4d6d, 1);
      tag.fillRoundedRect(w / 2 - 58, -h / 2 + 10, 48, 22, 11);
      const tagTxt = this.scene.add
        .text(w / 2 - 34, -h / 2 + 21, 'NEW', {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
          resolution: textRes,
        })
        .setOrigin(0.5);
      card.add([tag, tagTxt]);
    }

    // 中央武器圖示（隨卡片高度自適應，避免橫屏矮螢幕時與文字重疊）
    const iconScale = Math.min(1.06, Math.max(0.64, (h * 0.34) / 72));
    const icon = this.scene.add.image(0, -h * 0.21, weapon.iconKey).setScale(iconScale);
    card.add(icon);

    // 武器名稱
    const weaponName = getWeaponText(weapon).name;
    const nameTxt = this.scene.add
      .text(0, h * 0.06, weaponName, {
        fontFamily: FONT_FAMILY,
        fontSize: isShortCard ? '15px' : '18px',
        fontStyle: 'bold',
        color: '#3c1642',
        resolution: textRes,
      })
      .setOrigin(0.5);
    if (nameTxt.width > w - 20) {
      nameTxt.setScale((w - 20) / nameTxt.width);
    }
    card.add(nameTxt);

    // 星級列
    const starsStr = this.buildStarString(weapon.maxStars, currentStar, nextStar);
    if (starsStr) {
      const starsTxt = this.scene.add
        .text(0, h * 0.19, starsStr, {
          fontFamily: FONT_FAMILY,
          fontSize: isShortCard ? '14px' : '16px',
          color: '#f59f00',
          stroke: '#6c3c0c',
          strokeThickness: 2,
          resolution: textRes,
        })
        .setOrigin(0.5);
      card.add(starsTxt);
    }

    // 簡短強化說明
    const tipTxt = this.scene.add
      .text(0, h * 0.35, tip, {
        fontFamily: FONT_FAMILY,
        fontSize: isShortCard ? '11.5px' : '13px',
        color: '#5c4166',
        align: 'center',
        wordWrap: createWordWrap(w - 22),
        resolution: textRes,
      })
      .setOrigin(0.5);
    card.add(tipTxt);

    this.attachCardInteraction(card, bg, w, h, choice, index, animate);
    return card;
  }

  private createHorizontalCard(
    x: number,
    y: number,
    w: number,
    h: number,
    choice: UpgradeChoice,
    index: number,
    animate: boolean,
    textRes: number,
  ): Phaser.GameObjects.Container {
    const card = this.scene.add.container(x, y);
    const { weapon, currentStar, nextStar, tip } = choice;

    const bg = this.scene.add.graphics();
    this.drawCardPanel(bg, w, h, weapon.accentColor, false);
    card.add(bg);

    const iconX = -w / 2 + 52;
    const iconScale = Math.min(0.96, Math.max(0.72, (h * 0.72) / 72));
    const icon = this.scene.add.image(iconX, 0, weapon.iconKey).setScale(iconScale);
    card.add(icon);

    const textX = -w / 2 + 100;
    const isNew = currentStar === 0 && weapon.pattern !== 'instant_heal';
    const maxNameW = w - 114 - (isNew ? 56 : 0);
    const nameTxt = this.scene.add
      .text(textX, -h * 0.23, getWeaponText(weapon).name, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#3c1642',
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    if (nameTxt.width > maxNameW) {
      nameTxt.setScale(maxNameW / nameTxt.width);
    }
    card.add(nameTxt);

    if (isNew) {
      const tag = this.scene.add.graphics();
      tag.fillStyle(0xff4d6d, 1);
      tag.fillRoundedRect(w / 2 - 60, -h / 2 + 10, 48, 20, 10);
      const tagTxt = this.scene.add
        .text(w / 2 - 36, -h / 2 + 20, 'NEW', {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
          resolution: textRes,
        })
        .setOrigin(0.5);
      card.add([tag, tagTxt]);
    }

    const starsStr = this.buildStarString(weapon.maxStars, currentStar, nextStar);
    if (starsStr) {
      const starsTxt = this.scene.add
        .text(textX, -1, starsStr, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          color: '#f59f00',
          stroke: '#6c3c0c',
          strokeThickness: 2,
          resolution: textRes,
        })
        .setOrigin(0, 0.5);
      card.add(starsTxt);
    }

    const tipTxt = this.scene.add
      .text(textX, h * 0.22, tip, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: '#5c4166',
        wordWrap: createWordWrap(w - 114),
        resolution: textRes,
      })
      .setOrigin(0, 0.5);
    card.add(tipTxt);

    this.attachCardInteraction(card, bg, w, h, choice, index, animate);
    return card;
  }

  private drawCardPanel(
    gfx: Phaser.GameObjects.Graphics,
    w: number,
    h: number,
    accent: number,
    hovered: boolean,
  ): void {
    gfx.clear();
    // 卡片底陰影
    gfx.fillStyle(0x2b153a, 0.42);
    gfx.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
    // 奶油卡片主體
    gfx.fillStyle(hovered ? 0xfffdf2 : 0xfff8f0, 1);
    gfx.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    // 主題邊框
    gfx.lineStyle(hovered ? 4.5 : 3.5, accent, 1);
    gfx.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
  }

  private attachCardInteraction(
    card: Phaser.GameObjects.Container,
    bg: Phaser.GameObjects.Graphics,
    w: number,
    h: number,
    choice: UpgradeChoice,
    index: number,
    animate: boolean,
  ): void {
    card.setScrollFactor(0).setSize(w, h).setInteractive({ useHandCursor: true });

    if (animate) {
      // 彈跳進場動畫
      card.setScale(0.76).setAlpha(0);
      this.scene.tweens.add({
        targets: card,
        scale: 1,
        alpha: 1,
        duration: 200,
        delay: index * 55,
        ease: 'Back.easeOut',
      });
    }

    card.on('pointerover', () => {
      this.drawCardPanel(bg, w, h, choice.weapon.accentColor, true);
      card.setScale(1.03);
    });
    card.on('pointerout', () => {
      this.drawCardPanel(bg, w, h, choice.weapon.accentColor, false);
      card.setScale(1);
    });
    card.on('pointerdown', () => {
      this.selectChoice(choice);
    });
  }

  private buildStarString(maxStars: number, currentStar: number, nextStar: number): string {
    if (maxStars > 10) return t().instantHealLabel;
    let out = '';
    for (let i = 1; i <= maxStars; i++) {
      if (i <= currentStar) out += '★';
      else if (i === nextStar) out += '✦';
      else out += '☆';
    }
    return out;
  }

  private selectChoice(choice: UpgradeChoice): void {
    if (!this.isOpenFlag) return;
    const cb = this.onPickCallback;
    this.hide();
    cb?.(choice);
  }

  hide(): void {
    this.isOpenFlag = false;
    this.currentChoices = [];
    this.onPickCallback = null;
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
    if (this.container) {
      this.container.destroy(true);
      this.container = null;
    }
  }
}
