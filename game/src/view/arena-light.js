import { makeCanvas } from './palette.js';

const POOL_RADIUS = 5.4; // metres of light over the house

/** The hall's light: a bright pool over the scoring house and quiet, cooler ends to the picture. */
export class ArenaLight {
  constructor() {
    this.pool = paintPool();
    this.falloff = paintFalloff();
  }

  draw(ctx, camera) {
    const { x, y, width, height } = camera.viewport;
    ctx.save();
    ctx.drawImage(this.falloff, x, y, width, height);
    const centre = camera.toScreen(-0.6, 0);
    const reach = POOL_RADIUS * camera.scale;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.drawImage(this.pool, centre.x - reach, centre.y - reach * 0.75, reach * 2, reach * 1.5);
    ctx.restore();
  }
}

function paintPool() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  light.addColorStop(0, 'rgba(255,255,255,0.2)');
  light.addColorStop(0.45, 'rgba(255,255,255,0.12)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

function paintFalloff() {
  const canvas = makeCanvas(320, 128);
  const ctx = canvas.getContext('2d');
  const shade = (x0, y0, x1, y1, alpha) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(10,52,84,${alpha})`);
    g.addColorStop(1, 'rgba(10,52,84,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 320, 128);
  };
  shade(0, 0, 130, 0, 0.2);
  shade(320, 0, 270, 0, 0.12);
  shade(0, 0, 0, 44, 0.24);
  shade(0, 128, 0, 84, 0.24);
  return canvas;
}
