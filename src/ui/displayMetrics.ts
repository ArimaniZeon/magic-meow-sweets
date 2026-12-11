import type Phaser from 'phaser';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ViewportMetrics {
  dpr: number;
  canvasWidth: number;
  canvasHeight: number;
  /** Logical CSS viewport width corresponding 1:1 with cameras.main zoomed by dpr */
  width: number;
  /** Logical CSS viewport height corresponding 1:1 with cameras.main zoomed by dpr */
  height: number;
  /** Top-left coordinate for scrollFactor(0) UI containers rendered under zoomed camera */
  uiOriginX: number;
  uiOriginY: number;
  safe: SafeAreaInsets;
}

/** 頂部安全區域保底高度（若取不到 env(safe-area-inset-top) 時至少保留 36px，避開鏡頭挖孔） */
export const MIN_TOP_SAFE_INSET = 36;

let safeAreaProbe: HTMLDivElement | null = null;

/** WebGL / Canvas 渲染用的裝置像素比（上限 3 以兼顧極致銳利與行動裝置效能） */
export function getRenderDpr(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 3);
}

/** Phaser 文字渲染專用高解析度倍率（至少 2、上限 3，確保高 DPI 手機字體銳利清晰） */
export function getTextResolution(): number {
  if (typeof window === 'undefined') return 2;
  return Math.min(window.devicePixelRatio || 2, 3);
}

function parsePx(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function ensureSafeAreaProbe(): HTMLDivElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (safeAreaProbe && safeAreaProbe.isConnected) return safeAreaProbe;

  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.position = 'fixed';
  el.style.top = '0';
  el.style.left = '0';
  el.style.width = '0';
  el.style.height = '0';
  el.style.visibility = 'hidden';
  el.style.pointerEvents = 'none';
  el.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  el.style.paddingRight = 'env(safe-area-inset-right, 0px)';
  el.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
  el.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
  document.body.appendChild(el);
  safeAreaProbe = el;
  return el;
}

/** 取得目前螢幕四邊安全區域（結合 CSS env(safe-area-inset-*) 與 Android DisplayCutout） */
export function getSafeAreaInsets(): SafeAreaInsets {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { top: MIN_TOP_SAFE_INSET, right: 0, bottom: 0, left: 0 };
  }

  let envTop = 0;
  let envRight = 0;
  let envBottom = 0;
  let envLeft = 0;

  const probe = ensureSafeAreaProbe();
  if (probe) {
    const style = window.getComputedStyle(probe);
    envTop = parsePx(style.paddingTop);
    envRight = parsePx(style.paddingRight);
    envBottom = parsePx(style.paddingBottom);
    envLeft = parsePx(style.paddingLeft);
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const androidTop = parsePx(rootStyle.getPropertyValue('--android-safe-top'));
  const androidRight = parsePx(rootStyle.getPropertyValue('--android-safe-right'));
  const androidBottom = parsePx(rootStyle.getPropertyValue('--android-safe-bottom'));
  const androidLeft = parsePx(rootStyle.getPropertyValue('--android-safe-left'));

  return {
    top: Math.max(envTop, androidTop, MIN_TOP_SAFE_INSET),
    right: Math.max(envRight, androidRight, 0),
    bottom: Math.max(envBottom, androidBottom, 0),
    left: Math.max(envLeft, androidLeft, 0),
  };
}

/** 取得目前 Phaser 場景對應的高 DPI 邏輯視窗資訊與 UI 基準座標 */
export function getViewportMetrics(scene: Phaser.Scene): ViewportMetrics {
  const dpr = getRenderDpr();
  const canvasWidth = Math.max(1, scene.scale.width);
  const canvasHeight = Math.max(1, scene.scale.height);
  const width = canvasWidth / dpr;
  const height = canvasHeight / dpr;

  return {
    dpr,
    canvasWidth,
    canvasHeight,
    width,
    height,
    uiOriginX: (canvasWidth - width) * 0.5,
    uiOriginY: (canvasHeight - height) * 0.5,
    safe: getSafeAreaInsets(),
  };
}

/** 將 Phaser 畫布像素座標的 Pointer 轉回邏輯 CSS 像素座標 */
export function pointerToLogical(pointer: Phaser.Input.Pointer): { x: number; y: number } {
  const dpr = getRenderDpr();
  return {
    x: pointer.x / dpr,
    y: pointer.y / dpr,
  };
}
