import { SIDE_LINE } from '../core/sheet.js';
import { makeCanvas } from './palette.js';

const SHADE = '10,52,84';
const LEFT_SHARE = 0.4;  // of the picture's width
const RIGHT_SHARE = 0.16;

/** The part of the hall's light that belongs to the ice: brighter over the house, darker by the boards. */
export function paintHallLight(ctx, from, to) {
  for (const side of [-1, 1]) {
    const shade = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * 0.85);
    shade.addColorStop(0, `rgba(${SHADE},0.22)`);
    shade.addColorStop(1, `rgba(${SHADE},0)`);
    ctx.fillStyle = shade;
    ctx.fillRect(from, side < 0 ? -SIDE_LINE : 0.85, to - from, SIDE_LINE - 0.85);
  }
  const pool = ctx.createRadialGradient(-0.6, 0, 0.2, -0.6, 0, 4.6);
  pool.addColorStop(0, 'rgba(255,255,255,0.09)');
  pool.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(from, -SIDE_LINE, to - from, SIDE_LINE * 2);
}

/** The part that belongs to the picture: its two ends fall away, drawn once for each window size. */
export class ArenaLight {
  constructor() {
    this.key = '';
  }

  draw(ctx, camera, dpr) {
    const { x, y, width, height } = camera.viewport;
    const key = `${width}x${height}@${dpr}`;
    if (this.key !== key) {
      this.key = key;
      this.left = paintEnd(width * LEFT_SHARE * dpr, height * dpr, 0.2, true);
      this.right = paintEnd(width * RIGHT_SHARE * dpr, height * dpr, 0.12, false);
    }
    ctx.drawImage(this.left, x, y, this.left.width / dpr, this.left.height / dpr);
    const rightX = Math.round((x + width) * dpr) / dpr - this.right.width / dpr;
    ctx.drawImage(this.right, rightX, y, this.right.width / dpr, this.right.height / dpr);
  }
}

function paintEnd(width, height, alpha, darkAtLeft) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const shade = darkAtLeft ? ctx.createLinearGradient(0, 0, canvas.width, 0) : ctx.createLinearGradient(canvas.width, 0, 0, 0);
  shade.addColorStop(0, `rgba(${SHADE},${alpha})`);
  shade.addColorStop(1, `rgba(${SHADE},0)`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
