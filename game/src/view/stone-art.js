import { STONE_RADIUS } from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { TEAM_COLOURS, makeCanvas } from './palette.js';

const OVERSAMPLE = 2;              // rotated sprites stay sharp when drawn from twice the size
const SMALL_STONE_RADIUS = 8;      // below this the handle drops out and the team mark takes over
const SHADOW_REACH = 1.95;

const sprites = new Map();

/**
 * Draws one stone from above at a screen position. The granite and handle turn with `angle`;
 * the light and the shadow stay put.
 */
export function drawStone(ctx, { team, angle }, screenX, screenY, radius, dpr = 1) {
  const size = Math.max(4, Math.round(radius * dpr * OVERSAMPLE));
  const small = radius < SMALL_STONE_RADIUS;
  const shadow = sprite(`shadow${size}`, size * SHADOW_REACH, paintShadow);
  const reach = radius * SHADOW_REACH;
  ctx.drawImage(shadow, screenX - reach + radius * 0.32, screenY - reach + radius * 0.4, reach * 2, reach * 2);

  const body = sprite(`${team}${small}${size}`, size, (c) => paintBody(c, team, small));
  ctx.translate(screenX, screenY);
  ctx.rotate(angle);
  ctx.drawImage(body, -radius, -radius, radius * 2, radius * 2);
  ctx.rotate(-angle);
  if (!small) ctx.drawImage(sprite(`light${size}`, size, paintLight), -radius, -radius, radius * 2, radius * 2);
  ctx.translate(-screenX, -screenY);
}

export const stoneScreenRadius = (scale) => STONE_RADIUS * scale;

/** A square sprite whose painter works in units of its half-width. */
function sprite(key, halfSize, paint) {
  let canvas = sprites.get(key);
  if (!canvas) {
    if (sprites.size > 60) sprites.clear(); // window resizes leave old sizes behind
    canvas = makeCanvas(halfSize * 2, halfSize * 2);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / 2, 0, 0, canvas.width / 2, canvas.width / 2, canvas.width / 2);
    ctx.lineJoin = 'round';
    paint(ctx);
    sprites.set(key, canvas);
  }
  return canvas;
}

const circle = (ctx, radius) => { ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); };

function paintShadow(ctx) {
  const g = ctx.createRadialGradient(0, 0, 0.42, 0, 0, 1);
  g.addColorStop(0, 'rgba(4,26,48,0.8)');
  g.addColorStop(0.3, 'rgba(4,26,48,0.42)');
  g.addColorStop(1, 'rgba(6,24,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
}

function paintBody(ctx, team, small) {
  const colours = TEAM_COLOURS[team];
  circle(ctx, 0.99);
  ctx.fillStyle = '#26313a';
  ctx.fill();
  if (small) {
    circle(ctx, 0.84);
    ctx.fillStyle = colours.main;
    ctx.fill();
    paintMark(ctx, team, colours, 1.35);
    return;
  }
  paintGranite(ctx, team);
  paintCap(ctx, team, colours);
  paintMark(ctx, team, colours, 1.1);
  paintHandle(ctx, colours);
}

function paintGranite(ctx, team) {
  const granite = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 0.94);
  granite.addColorStop(0, '#7f8c96');
  granite.addColorStop(0.45, '#c8d3da');
  granite.addColorStop(0.75, '#a3b0b9');
  granite.addColorStop(1, '#56636d');
  circle(ctx, 0.93);
  ctx.fillStyle = granite;
  ctx.fill();
  const random = createRandom(team === 'red' ? 71 : 172);
  for (let i = 0; i < 260; i++) {
    const angle = random.next() * Math.PI * 2;
    const radius = 0.68 + random.next() * 0.23;
    ctx.fillStyle = random.next() > 0.5 ? 'rgba(28,38,48,0.6)' : 'rgba(245,250,252,0.65)';
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.012 + random.next() * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }
  // The dull striking band shows as a darker edge from above.
  circle(ctx, 0.9);
  ctx.lineWidth = 0.055;
  ctx.strokeStyle = 'rgba(40,52,62,0.55)';
  ctx.stroke();
}

/** Red wears a round cap, yellow a squared one: the outline alone tells them apart. */
function traceCap(ctx, team, size) {
  if (team === 'red') { circle(ctx, size); return; }
  const half = size * 0.9;
  ctx.beginPath();
  ctx.roundRect(-half, -half, half * 2, half * 2, half * 0.42);
}

function paintCap(ctx, team, colours) {
  traceCap(ctx, team, 0.79);
  ctx.fillStyle = 'rgba(16,24,32,0.75)';
  ctx.fill();
  traceCap(ctx, team, 0.74);
  ctx.fillStyle = colours.main;
  ctx.fill();
  traceCap(ctx, team, 0.68);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = colours.light;
  ctx.globalAlpha = 0.6;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Red: a chevron. Yellow: a double bar. */
function paintMark(ctx, team, colours, size) {
  ctx.save();
  ctx.scale(size, size);
  ctx.strokeStyle = colours.mark;
  ctx.lineWidth = 0.15;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  if (team === 'red') {
    ctx.moveTo(0.02, -0.46);
    ctx.lineTo(-0.42, 0);
    ctx.lineTo(0.02, 0.46);
  } else {
    ctx.moveTo(-0.38, -0.42); ctx.lineTo(-0.38, 0.42);
    ctx.moveTo(-0.08, -0.42); ctx.lineTo(-0.08, 0.42);
  }
  ctx.stroke();
  ctx.restore();
}

/** Gooseneck: rises from the middle of the cap and reaches out over the granite. */
function paintHandle(ctx, colours) {
  const grip = (dx, dy, width, colour) => {
    ctx.beginPath();
    ctx.moveTo(-0.1 + dx, dy);
    ctx.quadraticCurveTo(0.12 + dx, dy - 0.05, 0.3 + dx, dy);
    ctx.lineTo(0.76 + dx, dy);
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  };
  grip(0.03, 0.06, 0.34, 'rgba(8,14,22,0.4)');
  grip(0, 0, 0.31, colours.dark);
  grip(0, 0, 0.23, colours.main);
  grip(0.02, -0.04, 0.08, colours.light);
}

function paintLight(ctx) {
  const bevel = ctx.createLinearGradient(-0.7, -0.7, 0.7, 0.7);
  bevel.addColorStop(0, 'rgba(255,255,255,0.95)');
  bevel.addColorStop(0.42, 'rgba(255,255,255,0)');
  bevel.addColorStop(0.6, 'rgba(0,12,24,0)');
  bevel.addColorStop(1, 'rgba(0,12,24,0.72)');
  circle(ctx, 0.84);
  ctx.lineWidth = 0.2;
  ctx.strokeStyle = bevel;
  ctx.stroke();
  const glint = ctx.createRadialGradient(-0.3, -0.36, 0, -0.3, -0.36, 0.5);
  glint.addColorStop(0, 'rgba(255,255,255,0.4)');
  glint.addColorStop(1, 'rgba(255,255,255,0)');
  circle(ctx, 0.9);
  ctx.fillStyle = glint;
  ctx.fill();
}
