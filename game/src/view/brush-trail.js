import { SHEET_END, SHEET_START, SIDE_LINE } from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { makeCanvas } from './palette.js';

export const STROKES_PER_SECOND = 4.5;
export const STROKE_REACH = 0.19;  // how far a broom head swings either side of the line

const MARK_LIFE = 2.6;             // seconds
const AGE_BANDS = 7;
const HEAD_LENGTH = 0.2;           // the head lies along the path while it scrubs across it
const BRISTLES = 4;
const RESTART_GAP = 0.45;          // metres; a longer jump, or a knock off course, starts a new stretch
const LAYER_SCALES = [150, 14];    // px per metre: main view, overview

/**
 * What is seen of a pass over the ice: bristle marks that soon dull, and the faint line each stone
 * ran, kept in two long canvases. Where the ice is polished is drawn by PolishLayer from the ice itself.
 */
export class BrushTrail {
  constructor() {
    this.layers = LAYER_SCALES.map((scale) => {
      const canvas = makeCanvas((SHEET_END - SHEET_START) * scale, SIDE_LINE * 2 * scale);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(scale, 0, 0, scale, -SHEET_START * scale, SIDE_LINE * scale);
      return { canvas, ctx, scale };
    });
    this.random = createRandom(58);
    this.glides = new Map();
    this.clear();
  }

  clear() {
    for (const { canvas, ctx } of this.layers) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    this.glides.clear();
    this.marks = [];
    this.last = null;
    this.phase = 0;
    this.reach = STROKE_REACH;
  }

  /** Keeps this share of the marks, for the frost creeping back between stones. */
  fade(keep) {
    for (const { canvas, ctx } of this.layers) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${1 - keep})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    this.last = null;
    this.glides.clear();
  }

  /** One frame of sweeping, centred on a point just ahead of the stone: fresh bristle marks. */
  addPass(x, y, headingRadians, dt) {
    const last = this.last;
    const gap = last ? Math.hypot(x - last.x, y - last.y) : Infinity;
    const swerve = last ? Math.abs(Math.sin((headingRadians - last.heading) / 2)) : 0;
    if (gap > RESTART_GAP || swerve > 0.12) {
      this.last = { x, y, heading: headingRadians };
      return;
    }
    if (gap < 0.002) return;
    // Short steps, so a brush never cuts the corner where it turns back.
    const steps = Math.max(1, Math.ceil(dt / 0.009));
    let from = last;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const to = { x: last.x + (x - last.x) * t, y: last.y + (y - last.y) * t, heading: headingRadians };
      // Nobody swings a broom quite the same twice.
      this.reach += (STROKE_REACH * (0.8 + 0.4 * this.random.next()) - this.reach) * 0.12;
      const nextPhase = this.phase + (dt / steps) * STROKES_PER_SECOND;
      this.scrub(from, to, this.phase, nextPhase);
      this.scrub(from, to, this.phase + 0.37, nextPhase + 0.37);
      this.phase = nextPhase;
      from = to;
    }
    this.last = { x, y, heading: headingRadians };
  }

  scrub(from, to, phaseA, phaseB) {
    const a = swing(phaseA) * this.reach;
    const b = swing(phaseB) * this.reach;
    for (let i = 0; i < BRISTLES; i++) {
      const along = (i / (BRISTLES - 1) - 0.5) * HEAD_LENGTH;
      this.marks.push({
        ax: from.x + Math.cos(from.heading) * along - Math.sin(from.heading) * a,
        ay: from.y + Math.sin(from.heading) * along + Math.cos(from.heading) * a,
        bx: to.x + Math.cos(to.heading) * along - Math.sin(to.heading) * b,
        by: to.y + Math.sin(to.heading) * along + Math.cos(to.heading) * b,
        dark: i === 1,
        age: 0,
      });
    }
  }

  /** Marks dull within a few seconds; the polish they leave is the ice's own to show. */
  update(dt) {
    for (const mark of this.marks) mark.age += dt;
    let spent = 0;
    while (spent < this.marks.length && this.marks[spent].age > MARK_LIFE) spent++;
    if (spent) this.marks.splice(0, spent);
  }

  drawMarks(ctx, camera) {
    if (!this.marks.length) return;
    ctx.save();
    ctx.lineWidth = Math.max(0.8, 0.011 * camera.scale);
    const { originX, originY, scale } = camera;
    // Marks of one age and shade are stroked together: a handful of strokes a frame, not hundreds.
    for (const dark of [false, true]) {
      ctx.strokeStyle = dark ? '#3d7ba4' : '#ffffff';
      for (let band = 0; band < AGE_BANDS; band++) {
        ctx.globalAlpha = (1 - band / AGE_BANDS) ** 1.6 * (dark ? 0.34 : 0.8);
        ctx.beginPath();
        for (const mark of this.marks) {
          if (mark.dark !== dark || Math.floor((mark.age / MARK_LIFE) * AGE_BANDS) !== band) continue;
          ctx.moveTo(originX + mark.ax * scale, originY + mark.ay * scale);
          ctx.lineTo(originX + mark.bx * scale, originY + mark.by * scale);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** The thin polished line a running stone leaves behind. */
  addGlide(stoneId, x, y) {
    const last = this.glides.get(stoneId);
    if (!last) { this.glides.set(stoneId, { x, y }); return; }
    const gap = Math.hypot(x - last.x, y - last.y);
    if (gap < 0.05) return;
    if (gap < 1) {
      this.line(last.x, last.y, x, y, 0.12, 'rgba(40,112,158,0.08)');
      this.line(last.x, last.y, x, y, 0.016, 'rgba(255,255,255,0.3)');
    }
    last.x = x;
    last.y = y;
  }

  line(ax, ay, bx, by, width, colour) {
    for (const { ctx, scale } of this.layers) {
      ctx.lineWidth = Math.max(width, 0.7 / scale);
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  drawGlides(ctx, camera) {
    const layer = this.layers[camera.scale < 50 ? 1 : 0];
    const { x, width } = camera.viewport;
    const from = Math.max(SHEET_START, camera.toSheet(x, 0).x);
    const to = Math.min(SHEET_END, camera.toSheet(x + width, 0).x);
    if (to <= from) return;
    const at = camera.toScreen(from, -SIDE_LINE);
    ctx.drawImage(
      layer.canvas,
      (from - SHEET_START) * layer.scale, 0, (to - from) * layer.scale, SIDE_LINE * 2 * layer.scale,
      at.x, at.y, (to - from) * camera.scale, SIDE_LINE * 2 * camera.scale,
    );
  }
}

/** Triangle wave between -1 and 1: steady strokes with sharp turns. */
export function swing(phase) {
  const t = phase - Math.floor(phase);
  return t < 0.5 ? 4 * t - 1 : 3 - 4 * t;
}
