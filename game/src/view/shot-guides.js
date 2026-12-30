import { STONE_RADIUS } from '../core/sheet.js';
import { RINK, TEAM_COLOURS } from './palette.js';

const DASH = 0.2;
const GAP = 0.13;

/** Dashed preview of the shot, strongest at the start and gone by its end. */
export function drawAimPath(ctx, camera, path) {
  if (path.length < 2) return;
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  const { originX, originY, scale, viewport } = camera;
  const period = DASH + GAP;
  const firstInView = camera.toSheet(viewport.x, 0).x - 1;
  const lastInView = camera.toSheet(viewport.x + viewport.width, 0).x + 1;
  ctx.save();
  ctx.lineCap = 'round';
  const dashes = new Map(); // each dash whole, though it may cross several steps of the path
  let travelled = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length > 0 && Math.max(a.x, b.x) > firstInView && Math.min(a.x, b.x) < lastInView) {
      // Walk every dash that touches this segment.
      for (let k = Math.floor(travelled / period); k * period < travelled + length; k++) {
        const from = Math.max(0, k * period - travelled) / length;
        const to = Math.min(length, k * period + DASH - travelled) / length;
        if (to <= from) continue;
        const left = 1 - (travelled + from * length) / total;
        const x0 = originX + (a.x + (b.x - a.x) * from) * scale;
        const y0 = originY + (a.y + (b.y - a.y) * from) * scale;
        const x1 = originX + (a.x + (b.x - a.x) * to) * scale;
        const y1 = originY + (a.y + (b.y - a.y) * to) * scale;
        if (!dashes.has(k)) dashes.set(k, { points: [[x0, y0]], alpha: Math.min(1, left * 5) });
        dashes.get(k).points.push([x1, y1]);
      }
    }
    travelled += length;
  }
  // Every white edge first, so none lies over the dash before it.
  for (const [width, colour] of [[0.086, '#ffffff'], [0.046, RINK.aim]]) {
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = colour;
    for (const { points, alpha } of dashes.values()) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The forecast run: a light dash from the stone to its ghost, plainly not a mark on the ice. */
export function drawForecast(ctx, camera, from, path) {
  if (!path.length) return;
  ctx.save();
  ctx.beginPath();
  const start = camera.toScreen(from.x, from.y);
  ctx.moveTo(start.x, start.y);
  for (const p of path) ctx.lineTo(camera.originX + p.x * camera.scale, camera.originY + p.y * camera.scale);
  ctx.setLineDash([12, 12]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = RINK.aim;
  ctx.stroke();
  ctx.restore();
}

/** Marks the running stone: cyan while it is swept, its team's colour otherwise. */
export function drawActiveRing(ctx, camera, stone, sweeping) {
  const at = camera.toScreen(stone.x, stone.y);
  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, STONE_RADIUS * camera.scale * 1.32, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.globalAlpha = sweeping ? 0.95 : 0.5;
  ctx.strokeStyle = sweeping && stone.team === 'red' ? RINK.sweepGlow : TEAM_COLOURS[stone.team].main;
  ctx.stroke();
  ctx.restore();
}

/** The aim path as one thin line, for the overview. */
export function drawAimThread(ctx, camera, path) {
  if (path.length < 2) return;
  ctx.beginPath();
  for (const p of path) ctx.lineTo(camera.originX + p.x * camera.scale, camera.originY + p.y * camera.scale);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = RINK.aim;
  ctx.stroke();
}

/** Ghost ring where the running stone would stop if nobody swept again. */
export function drawProjectedStop(ctx, camera, { x, y, team }, clock) {
  const at = camera.toScreen(x, y);
  const radius = Math.max(4, STONE_RADIUS * camera.scale);
  const colours = TEAM_COLOURS[team];
  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = colours.main;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(2, radius * 0.27);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.stroke();
  ctx.setLineDash([radius * 0.42, radius * 0.3654]);
  ctx.lineDashOffset = -clock * radius * 0.5;
  ctx.lineWidth *= 0.6;
  ctx.strokeStyle = team === 'red' ? colours.main : colours.dark;
  ctx.stroke();
  ctx.restore();
}

/** A soft pulsing halo under a stone that scores. */
export function drawCountingHalo(ctx, camera, stone, clock) {
  const at = camera.toScreen(stone.x, stone.y);
  const radius = STONE_RADIUS * camera.scale;
  const pulse = 0.5 + 0.5 * Math.sin(clock * 3.6);
  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius * (1.42 + pulse * 0.14), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,255,255,${0.5 + pulse * 0.2})`;
  ctx.fill();
  ctx.lineWidth = radius * 0.16;
  ctx.strokeStyle = TEAM_COLOURS[stone.team].main;
  ctx.stroke();
  ctx.restore();
}

/** A measuring line from the tee to the near edge of a stone. */
export function drawMeasure(ctx, camera, stone) {
  const distance = Math.hypot(stone.x, stone.y);
  const length = distance - STONE_RADIUS;
  if (length <= 0.02) return;
  const ux = stone.x / distance;
  const uy = stone.y / distance;
  const tee = camera.toScreen(0, 0);
  const end = camera.toScreen(ux * length, uy * length);
  const tick = 0.06 * camera.scale;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tee.x, tee.y);
  ctx.lineTo(end.x, end.y);
  ctx.moveTo(end.x - uy * tick, end.y + ux * tick);
  ctx.lineTo(end.x + uy * tick, end.y - ux * tick);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = RINK.navy;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tee.x, tee.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = RINK.navy;
  ctx.fill();
  ctx.restore();
}
