import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { getRenderDpr } from './ui/displayMetrics';

const initialDpr = getRenderDpr();
const initialCssW = Math.max(1, Math.round(window.innerWidth));
const initialCssH = Math.max(1, Math.round(window.innerHeight));

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#e8f6e8',
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: Math.round(initialCssW * initialDpr),
    height: Math.round(initialCssH * initialDpr),
    zoom: 1 / initialDpr,
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
  },
  input: {
    activePointers: 3,
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);

let lastCssW = initialCssW;
let lastCssH = initialCssH;
let lastDpr = initialDpr;

const syncViewport = (force = false): void => {
  const dpr = getRenderDpr();
  const cssW = Math.max(1, Math.round(window.innerWidth));
  const cssH = Math.max(1, Math.round(window.innerHeight));

  if (!force && cssW === lastCssW && cssH === lastCssH && dpr === lastDpr) {
    return;
  }

  lastCssW = cssW;
  lastCssH = cssH;
  lastDpr = dpr;

  const targetW = Math.max(1, Math.round(cssW * dpr));
  const targetH = Math.max(1, Math.round(cssH * dpr));

  game.scale.zoom = 1 / dpr;
  if (game.canvas) {
    game.canvas.style.width = `${cssW}px`;
    game.canvas.style.height = `${cssH}px`;
  }
  game.scale.resize(targetW, targetH);
  if (game.canvas) {
    game.canvas.style.width = `${cssW}px`;
    game.canvas.style.height = `${cssH}px`;
  }
  game.scale.updateBounds();
};

const scheduleViewportSync = (force = false): void => {
  window.requestAnimationFrame(() => syncViewport(force));
  window.setTimeout(() => syncViewport(force), 120);
  window.setTimeout(() => syncViewport(false), 320);
};

game.events.once(Phaser.Core.Events.READY, () => {
  syncViewport(true);
});

window.addEventListener('resize', () => syncViewport(false));
window.addEventListener('orientationchange', () => scheduleViewportSync(true));
window.addEventListener('safeareachange', () => syncViewport(true));
window.visualViewport?.addEventListener('resize', () => syncViewport(false));
