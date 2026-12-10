import Phaser from 'phaser';
import { FONT_FAMILY, createWordWrap, getWeaponText, t } from '../data/i18n';
import { WeaponConfig } from '../data/weapons';

export interface UpgradeChoice {
  weapon: WeaponConfig;
  currentStar: number; // 0 代表尚未持有
  nextStar: number;
  tip: string;
}

/**
 * 極簡「三選一」圖示升級卡片
 * 針對手機豎屏與電腦橫屏自動切換排版，並支援點擊與鍵盤 1 / 2 / 3 快捷選取。
 */
export class UpgradeModal {
  private readonly scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container | null = null;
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

  show(level: number, choices: UpgradeChoice[], onPick: (choice: UpgradeChoice) => void): void {
    this.hide();
    this.isOpenFlag = true;
    this.currentChoices = choices;
    this.onPickCallback = onPick;

    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const isPortrait = h > w * 1.05;

    const root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(1200);
    this.container = root;

    // 半透明莓果紫遮罩（必須 setScrollFactor(0) 確保點擊區域與螢幕對齊）
    const backdrop = this.scene.add
      .rectangle(w / 2, h / 2, w + 40, h + 40, 0x1e112a, 0.72)
      .setScrollFactor(0)
      .setInteractive();
    root.add(backdrop);

    // 標題
    const titleY = isPortrait ? Math.max(66, h * 0.11) : Math.max(64, h * 0.15);
    const titleText = this.scene.add
      .text(w / 2, titleY, t().upgradeTitle(level), {
        fontFamily: FONT_FAMILY,
        fontSize: isPortrait ? '26px' : '32px',
        fontStyle: 'bold',
        color: '#fff3b0',
        stroke: '#3c1642',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    if (titleText.width > w - 32) {
      titleText.setScale((w - 32) / titleText.width);
    }

    const subText = this.scene.add
      .text(w / 2, titleY + 34, t().upgradeSubtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: '#f7d6e0',
      })
      .setOrigin(0.5);
    root.add([titleText, subText]);

    // 計算卡片尺寸與位置
    const count = choices.length;
    if (isPortrait) {
      const cardW = Math.min(w - 36, 340);
      const cardH = Math.min(126, (h - titleY - 120) / Math.max(count, 1) - 14);
      const totalH = count * cardH + (count - 1) * 14;
      const startY = titleY + 64 + (h - (titleY + 64) - totalH) * 0.35 + cardH / 2;

      choices.forEach((choice, idx) => {
        const cy = startY + idx * (cardH + 14);
        const card = this.createHorizontalCard(w / 2, cy, cardW, cardH, choice, idx);
        root.add(card);
      });
    } else {
      const cardW = Math.min(205, (w - 84) / Math.max(count, 1) - 16);
      const cardH = Math.min(268, h - titleY - 115);
      const gap = 18;
      const totalW = count * cardW + (count - 1) * gap;
      const startX = (w - totalW) / 2 + cardW / 2;
      const cy = titleY + 56 + (h - (titleY + 56)) * 0.46;

      choices.forEach((choice, idx) => {
        const cx = startX + idx * (cardW + gap);
        const card = this.createVerticalCard(cx, cy, cardW, cardH, choice, idx);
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

  private createVerticalCard(
    x: number,
    y: number,
    w: number,
    h: number,
    choice: UpgradeChoice,
    index: number,
  ): Phaser.GameObjects.Container {
    const card = this.scene.add.container(x, y);
    const { weapon, currentStar, nextStar, tip } = choice;

    const bg = this.scene.add.graphics();
    this.drawCardPanel(bg, w, h, weapon.accentColor, false);
    card.add(bg);

    // 快捷鍵角標
    const keyBadge = this.scene.add
      .text(-w / 2 + 12, -h / 2 + 10, `${index + 1}`, {
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#8f6b99',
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
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      card.add([tag, tagTxt]);
    }

    // 中央武器圖示
    const icon = this.scene.add.image(0, -h * 0.2, weapon.iconKey).setScale(1.06);
    card.add(icon);

    // 武器名稱
    const weaponName = getWeaponText(weapon).name;
    const nameTxt = this.scene.add
      .text(0, h * 0.08, weaponName, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#3c1642',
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
        .text(0, h * 0.21, starsStr, {
          fontSize: '16px',
          color: '#f59f00',
          stroke: '#6c3c0c',
          strokeThickness: 2,
        })
        .setOrigin(0.5);
      card.add(starsTxt);
    }

    // 簡短強化說明
    const tipTxt = this.scene.add
      .text(0, h * 0.36, tip, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: '#5c4166',
        align: 'center',
        wordWrap: createWordWrap(w - 22),
      })
      .setOrigin(0.5);
    card.add(tipTxt);

    this.attachCardInteraction(card, bg, w, h, choice, index);
    return card;
  }

  private createHorizontalCard(
    x: number,
    y: number,
    w: number,
    h: number,
    choice: UpgradeChoice,
    index: number,
  ): Phaser.GameObjects.Container {
    const card = this.scene.add.container(x, y);
    const { weapon, currentStar, nextStar, tip } = choice;

    const bg = this.scene.add.graphics();
    this.drawCardPanel(bg, w, h, weapon.accentColor, false);
    card.add(bg);

    const iconX = -w / 2 + 52;
    const icon = this.scene.add.image(iconX, 0, weapon.iconKey).setScale(0.96);
    card.add(icon);

    const textX = -w / 2 + 100;
    const isNew = currentStar === 0 && weapon.pattern !== 'instant_heal';
    const maxNameW = w - 114 - (isNew ? 56 : 0);
    const nameTxt = this.scene.add
      .text(textX, -28, getWeaponText(weapon).name, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#3c1642',
      })
      .setOrigin(0, 0.5);
    if (nameTxt.width > maxNameW) {
      nameTxt.setScale(maxNameW / nameTxt.width);
    }
    card.add(nameTxt);

    if (currentStar === 0 && weapon.pattern !== 'instant_heal') {
      const tag = this.scene.add.graphics();
      tag.fillStyle(0xff4d6d, 1);
      tag.fillRoundedRect(w / 2 - 60, -h / 2 + 10, 48, 20, 10);
      const tagTxt = this.scene.add
        .text(w / 2 - 36, -h / 2 + 20, 'NEW', {
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      card.add([tag, tagTxt]);
    }

    const starsStr = this.buildStarString(weapon.maxStars, currentStar, nextStar);
    if (starsStr) {
      const starsTxt = this.scene.add
        .text(textX, -1, starsStr, {
          fontSize: '15px',
          color: '#f59f00',
          stroke: '#6c3c0c',
          strokeThickness: 2,
        })
        .setOrigin(0, 0.5);
      card.add(starsTxt);
    }

    const tipTxt = this.scene.add
      .text(textX, 26, tip, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: '#5c4166',
        wordWrap: createWordWrap(w - 114),
      })
      .setOrigin(0, 0.5);
    card.add(tipTxt);

    this.attachCardInteraction(card, bg, w, h, choice, index);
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
  ): void {
    card.setScrollFactor(0).setSize(w, h).setInteractive({ useHandCursor: true });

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
