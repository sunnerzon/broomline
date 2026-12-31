import { STONE_RADIUS } from '../core/sheet.js';
import { TEAM_COLOURS } from './palette.js';

const HARDEST = 2; // m/s of closing speed drawn as the largest burst

/** Where a struck stone stood and the way it has really gone since; crossed out once it has left play. */
export function drawStruckPath(ctx, camera, { team, points, out }) {
  if (points.length < 2) return;
  const { main } = TEAM_COLOURS[team];
  const radius = STONE_RADIUS * camera.scale;
  ctx.save();
  const start = camera.toScreen(points[0].x, points[0].y);
  ctx.beginPath();
  ctx.arc(start.x, start.y, radius * 0.94, 0, Math.PI * 2);
  ctx.setLineDash([radius * 0.36, radius * 0.27]);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = main;
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  if (out) drawCross(ctx, start, radius * 0.5);
  ctx.beginPath();
  for (const point of points) {
    const at = camera.toScreen(point.x, point.y);
    ctx.lineTo(at.x, at.y);
  }
  ctx.lineJoin = 'round';
  for (const [width, colour] of [[10, 'rgba(255,255,255,0.8)'], [5.5, main]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCross(ctx, { x, y }, arm) {
  ctx.beginPath();
  for (const slope of [-1, 1]) {
    ctx.moveTo(x - arm, y - arm * slope);
    ctx.lineTo(x + arm, y + arm * slope);
  }
  for (const [width, colour] of [[8, '#ffffff'], [4.5, '#17202a']]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
}

/** The way the thrown stone really came, shown with the count. */
export function drawThrownPath(ctx, camera, points, team) {
  ctx.save();
  ctx.beginPath();
  for (const point of points) {
    const at = camera.toScreen(point.x, point.y);
    ctx.lineTo(at.x, at.y);
  }
  ctx.lineJoin = 'round';
  for (const [width, colour] of [[9, 'rgba(255,255,255,0.9)'], [4.5, TEAM_COLOURS[team].main]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}

/** A burst where two stones really met, larger for a harder hit. */
export function drawContact(ctx, camera, { x, y, force }) {
  const strength = Math.min(1, force / HARDEST);
  if (strength < 0.08) return;
  const at = camera.toScreen(x, y);
  const reach = STONE_RADIUS * camera.scale * (0.7 + strength * 1.1);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const length = i % 2 ? reach * 0.42 : reach * (i % 4 ? 0.8 : 1);
    ctx.lineTo(Math.cos(i * Math.PI / 10) * length, Math.sin(i * Math.PI / 10) * length);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.strokeStyle = 'rgba(28,47,69,0.75)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
