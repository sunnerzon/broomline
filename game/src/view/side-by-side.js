import { STONE_RADIUS } from '../core/sheet.js';
import { IceSurface } from './ice-surface.js';
import { RINK, TEAM_COLOURS, makeCanvas } from './palette.js';
import { PolishLayer } from './polish-layer.js';
import { drawCountingHalo, drawMeasure } from './shot-guides.js';
import { drawStone } from './stone-art.js';

const HALF_METRES = { x: 4.3, y: 5.4 }; // each half shows at least this much, the whole house in it
const HOUSE_RIGHT_EDGE = 2.0;
const HOUSE_LOWER = 9;                  // px below the middle: the upper plate is the taller one
const DIVIDER = 6;

/**
 * Two finished throws beside each other, to the same scale and framed alike. Each half is painted
 * from what its own run left behind: its ice, its stones and the path its last stone really took.
 */
export class SideBySide {
  constructor() {
    this.ice = new IceSurface({ lettered: false });
    this.polish = [new PolishLayer(), new PolishLayer()];
    this.runs = null;
    this.picture = null;
    this.key = '';
  }

  /** `runs` in the order they stand, left then right; null closes the view. */
  show(runs) {
    this.runs = runs;
    this.picture = null;
  }

  draw(ctx, { x, y, width, height }, dpr) {
    const key = `${width} ${height} ${dpr}`;
    if (!this.picture || this.key !== key) {
      this.key = key;
      this.picture = this.paint(width, height, dpr);
    }
    ctx.drawImage(this.picture, x, y, width, height);
  }

  paint(width, height, dpr) {
    const picture = makeCanvas(width * dpr, height * dpr);
    const ctx = picture.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const half = (width - DIVIDER) / 2;
    const scale = Math.min(half / HALF_METRES.x, height / HALF_METRES.y);
    this.runs.forEach((run, index) => {
      const viewport = { x: index * (half + DIVIDER), y: 0, width: half, height };
      ctx.save();
      ctx.beginPath();
      ctx.rect(viewport.x, 0, half, height);
      ctx.clip();
      this.paintRun(ctx, new FixedCamera(viewport, scale, dpr), run, this.polish[index], dpr);
      ctx.restore();
    });
    ctx.fillStyle = RINK.board;
    ctx.fillRect(half, 0, DIVIDER, height);
    return picture;
  }

  paintRun(ctx, camera, run, polish, dpr) {
    ctx.fillStyle = RINK.board;
    ctx.fillRect(camera.viewport.x, 0, camera.viewport.width, camera.viewport.height);
    this.ice.draw(ctx, camera, dpr);
    polish.read(run.ice);
    polish.draw(ctx, camera, 'main', dpr);
    drawBestRival(ctx, camera, run);
    drawThrownPath(ctx, camera, run);
    const counting = run.stones.filter((stone) => run.result.counting.includes(stone.id));
    for (const stone of counting) drawCountingHalo(ctx, camera, stone, 0);
    for (const stone of run.stones) {
      const at = camera.toScreen(stone.x, stone.y);
      drawStone(ctx, stone, at.x, at.y, STONE_RADIUS * camera.scale, dpr);
    }
    for (const stone of counting) drawMeasure(ctx, camera, stone);
  }
}

/** The still view of one half: the same mapping as the live camera, standing at one place. */
class FixedCamera {
  constructor(viewport, scale, dpr) {
    this.viewport = viewport;
    this.scale = scale;
    this.paintScale = scale;
    this.restingScales = [scale];
    const snap = (value) => Math.round(value * dpr) / dpr;
    this.originX = snap(viewport.x + viewport.width - HOUSE_RIGHT_EDGE * scale);
    this.originY = snap(viewport.height / 2 + HOUSE_LOWER);
  }

  toScreen(x, y) { return { x: this.originX + x * this.scale, y: this.originY + y * this.scale }; }
}

/** The circle through gold's best stone: a red stone centred inside it is the closer one. */
function drawBestRival(ctx, camera, { nearest }) {
  if (!Number.isFinite(nearest.yellow)) return;
  const tee = camera.toScreen(0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(tee.x, tee.y, nearest.yellow * camera.scale, 0, Math.PI * 2);
  for (const [width, colour] of [[5.5, 'rgba(17,24,32,0.75)'], [3, TEAM_COLOURS.yellow.main]]) {
    ctx.setLineDash([13, 9]);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}

function drawThrownPath(ctx, camera, { path }) {
  ctx.save();
  ctx.beginPath();
  for (const point of path) {
    const at = camera.toScreen(point.x, point.y);
    ctx.lineTo(at.x, at.y);
  }
  ctx.lineJoin = 'round';
  for (const [width, colour] of [[9, 'rgba(255,255,255,0.9)'], [4.5, TEAM_COLOURS.red.main]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}
