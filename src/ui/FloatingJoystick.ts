import Phaser from 'phaser';
import { ViewportMetrics, getViewportMetrics, pointerToLogical } from './displayMetrics';

export interface JoystickVector {
  x: number;
  y: number;
  strength: number;
  active: boolean;
}

/**
 * 螢幕任意處拖曳的浮動搖桿
 * 手指（或滑鼠）在畫面任何位置按下即會浮現半透明粉彩搖桿，放開即自動隱藏。
 */
export class FloatingJoystick {
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly baseGfx: Phaser.GameObjects.Graphics;
  private readonly knobGfx: Phaser.GameObjects.Graphics;
  private readonly maxRadius: number;
  private readonly deadZone: number;

  private enabled = false;
  private activePointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private knobX = 0;
  private knobY = 0;
  private readonly vector: JoystickVector = { x: 0, y: 0, strength: 0, active: false };

  /** 依目前安全區域動態計算的頂部 HUD 忽略高度與左右安全邊界 */
  private topIgnoreHeight = 104;
  private logicalWidth = 360;
  private leftSafe = 0;
  private rightSafe = 0;

  constructor(scene: Phaser.Scene, options?: { maxRadius?: number; deadZone?: number }) {
    this.scene = scene;
    this.maxRadius = options?.maxRadius ?? 54;
    this.deadZone = options?.deadZone ?? 6;

    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(900);
    this.baseGfx = scene.add.graphics().setVisible(false);
    this.knobGfx = scene.add.graphics().setVisible(false);
    this.container.add([this.baseGfx, this.knobGfx]);
    this.drawVisuals();
    this.syncViewport(getViewportMetrics(scene));

    this.scene.input.on('pointerdown', this.handlePointerDown, this);
    this.scene.input.on('pointermove', this.handlePointerMove, this);
    this.scene.input.on('pointerup', this.handlePointerUp, this);
    this.scene.input.on('pointerupoutside', this.handlePointerUp, this);
    this.scene.input.on('gameout', this.reset, this);
  }

  syncViewport(metrics: ViewportMetrics): void {
    this.container.setPosition(metrics.uiOriginX, metrics.uiOriginY);
    this.logicalWidth = metrics.width;
    this.leftSafe = metrics.safe.left;
    this.rightSafe = metrics.safe.right;
    this.topIgnoreHeight = metrics.safe.top + 68;
  }

  private drawVisuals(): void {
    this.baseGfx.clear();
    this.baseGfx.fillStyle(0xffffff, 0.16);
    this.baseGfx.fillCircle(0, 0, this.maxRadius);
    this.baseGfx.lineStyle(3, 0xfff0f6, 0.55);
    this.baseGfx.strokeCircle(0, 0, this.maxRadius);

    this.knobGfx.clear();
    this.knobGfx.fillStyle(0xffd166, 0.86);
    this.knobGfx.fillCircle(0, 0, 22);
    this.knobGfx.lineStyle(3, 0xffffff, 0.9);
    this.knobGfx.strokeCircle(0, 0, 22);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.reset();
    }
  }

  getVector(): Readonly<JoystickVector> {
    return this.vector;
  }

  reset(): void {
    this.activePointerId = null;
    this.vector.x = 0;
    this.vector.y = 0;
    this.vector.strength = 0;
    this.vector.active = false;
    this.baseGfx.setVisible(false);
    this.knobGfx.setVisible(false);
  }

  private handlePointerDown(
    pointer: Phaser.Input.Pointer,
    currentlyOver?: Phaser.GameObjects.GameObject[],
  ): void {
    if (!this.enabled || this.activePointerId !== null) return;
    // 點擊到任何互動式 HUD 元件（例如左上角等級/暫停鈕、技能圖示、右上角靜音鈕）時不觸發搖桿
    if (currentlyOver && currentlyOver.length > 0) {
      return;
    }

    const pos = pointerToLogical(pointer);
    if (pos.y < this.topIgnoreHeight) {
      if (pos.x < this.leftSafe + 124 || pos.x > this.logicalWidth - this.rightSafe - 104) {
        return;
      }
    }

    this.activePointerId = pointer.id;
    this.originX = pos.x;
    this.originY = pos.y;
    this.knobX = pos.x;
    this.knobY = pos.y;

    this.baseGfx.setPosition(this.originX, this.originY).setVisible(true);
    this.knobGfx.setPosition(this.knobX, this.knobY).setVisible(true);
    this.vector.active = true;
    this.vector.x = 0;
    this.vector.y = 0;
    this.vector.strength = 0;
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.enabled || pointer.id !== this.activePointerId) return;

    const pos = pointerToLogical(pointer);
    const dx = pos.x - this.originX;
    const dy = pos.y - this.originY;
    const dist = Math.hypot(dx, dy);

    if (dist <= this.deadZone) {
      this.knobX = pos.x;
      this.knobY = pos.y;
      this.vector.x = 0;
      this.vector.y = 0;
      this.vector.strength = 0;
    } else {
      const clamped = Math.min(dist, this.maxRadius);
      const nx = dx / dist;
      const ny = dy / dist;

      // 當手指拖出過遠時，底座輕微跟隨，單手大範圍走位更順手
      if (dist > this.maxRadius * 1.45) {
        const pull = dist - this.maxRadius * 1.45;
        this.originX += nx * pull * 0.65;
        this.originY += ny * pull * 0.65;
        this.baseGfx.setPosition(this.originX, this.originY);
      }

      this.knobX = this.originX + nx * clamped;
      this.knobY = this.originY + ny * clamped;
      this.vector.x = nx;
      this.vector.y = ny;
      this.vector.strength = clamped / this.maxRadius;
    }

    this.knobGfx.setPosition(this.knobX, this.knobY);
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) return;
    this.reset();
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.handlePointerDown, this);
    this.scene.input.off('pointermove', this.handlePointerMove, this);
    this.scene.input.off('pointerup', this.handlePointerUp, this);
    this.scene.input.off('pointerupoutside', this.handlePointerUp, this);
    this.scene.input.off('gameout', this.reset, this);
    this.container.destroy(true);
  }
}
