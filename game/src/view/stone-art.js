import { STONE_RADIUS } from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { TEAM_COLOURS, makeCanvas } from './palette.js';

const OVERSAMPLE = 2;              // rotated sprites stay sharp when drawn from twice the size
const SIZE_STEP = 14;              // sprites come in steps, so a moving camera reuses them
const SMALL_STONE_RADIUS = 8;      // below this only the team's colour is left
const SHADOW_REACH = 2.1;
const CAP = 0.69;                  // the coloured cap, as a share of the stone's radius

const sprites = new Map();

/**
 * Draws one stone from above at a screen position. The granite and handle turn with `angle`;
 * the light and the shadow stay put.
 */
export function drawStone(ctx, { team, angle }, screenX, screenY, radius, dpr = 1) {
  const small = radius < SMALL_STONE_RADIUS;
  const exact = radius * dpr * OVERSAMPLE;
  const size = small ? Math.max(4, Math.round(exact)) : Math.ceil(exact / SIZE_STEP) * SIZE_STEP;
  if (!small) {
    const reach = radius * SHADOW_REACH;
    ctx.drawImage(sprite(`shadow${size}`, size, paintShadow), screenX - reach, screenY - reach, reach * 2, reach * 2);
  }
  const body = sprite(`${team}${small}${size}`, size, (c) => (small ? paintDot(c, team) : paintBody(c, team)));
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

function disc(ctx, radius, fill, x = 0, y = 0) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A tight dark line of contact all round, and the body's height falling away down and right. */
function paintShadow(ctx) {
  const unit = 1 / SHADOW_REACH;
  const soft = (x, y, inner, outer, alpha) => {
    const g = ctx.createRadialGradient(x, y, inner, x, y, outer);
    g.addColorStop(0, `rgba(12,26,44,${alpha})`);
    g.addColorStop(0.5, `rgba(12,26,44,${alpha * 0.38})`);
    g.addColorStop(1, 'rgba(12,26,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
  };
  soft(0.5 * unit, 0.56 * unit, 0.45 * unit, 1.5 * unit, 0.42);
  soft(0.24 * unit, 0.28 * unit, 0.72 * unit, 1.28 * unit, 0.5);
  soft(0.03 * unit, 0.05 * unit, 0.94 * unit, 1.13 * unit, 0.85);
}

function paintDot(ctx, team) {
  disc(ctx, 1, '#111820');
  disc(ctx, 0.76, TEAM_COLOURS[team].main);
}

function paintBody(ctx, team) {
  const colours = TEAM_COLOURS[team];
  disc(ctx, 0.99, '#20272e');
  paintGranite(ctx, team);
  // The cap sits in a dark seat, so gold stands off the pale granite as well as red does.
  disc(ctx, CAP + 0.075, 'rgba(14,20,27,0.55)', 0.015, 0.02);
  disc(ctx, CAP + 0.045, '#171d24');
  disc(ctx, CAP, colours.dark);
  disc(ctx, CAP - 0.035, colours.main);
  paintHandle(ctx, team, colours);
}

/** Grey granite: a rounded body of close-packed grains, dark, mid and bright. */
function paintGranite(ctx, team) {
  const granite = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 0.97);
  granite.addColorStop(0, '#6d767f');
  granite.addColorStop(0.42, '#9aa4ac');
  granite.addColorStop(0.72, '#828c95');
  granite.addColorStop(1, '#4a535b');
  disc(ctx, 0.965, granite);
  const random = createRandom(team === 'red' ? 71 : 172);
  const grains = ['rgba(26,32,39,0.72)', 'rgba(62,71,80,0.6)', 'rgba(214,222,228,0.62)', 'rgba(248,251,253,0.7)', 'rgba(120,108,106,0.5)'];
  for (let i = 0; i < 900; i++) {
    const angle = random.next() * Math.PI * 2;
    const radius = Math.sqrt(0.46 + random.next() * 0.45);
    disc(ctx, 0.008 + random.next() ** 2 * 0.03, grains[Math.floor(random.next() * grains.length)], Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
}

/**
 * The handle: a moulded grip standing on the cap. Red's is one plain bar, gold's carries two dark
 * bands, so the sides differ by more than colour.
 */
function paintHandle(ctx, team, colours) {
  const bar = (dx, dy, width, colour, reach = 0.47) => {
    ctx.beginPath();
    ctx.moveTo(-reach + dx, dy);
    ctx.lineTo(reach + dx, dy);
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  };
  bar(0.05, 0.1, 0.3, 'rgba(20,8,10,0.38)');
  bar(0, 0, 0.31, colours.dark);
  bar(0, -0.015, 0.225, colours.main);
  bar(0, -0.03, 0.12, colours.light, 0.45);
  if (team === 'yellow') {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 0.075;
    ctx.strokeStyle = colours.mark;
    ctx.beginPath();
    for (const x of [-0.3, 0.3]) { ctx.moveTo(x, -0.115); ctx.lineTo(x, 0.1); }
    ctx.stroke();
  }
  bar(0, -0.05, 0.062, colours.light, 0.43);
  bar(-0.04, -0.056, 0.036, 'rgba(255,255,255,0.92)', 0.3);
}

/** The hall's light from the upper left, over granite and cap alike. */
function paintLight(ctx) {
  const ring = (radius, width, stops) => {
    const g = ctx.createLinearGradient(-0.7, -0.7, 0.7, 0.7);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = g;
    ctx.stroke();
  };
  ring(0.85, 0.25, [[0, 'rgba(255,255,255,0.5)'], [0.4, 'rgba(255,255,255,0.04)'], [0.6, 'rgba(8,14,22,0.06)'], [1, 'rgba(8,14,22,0.6)']]);
  ring(0.95, 0.035, [[0, 'rgba(255,255,255,0.85)'], [0.35, 'rgba(255,255,255,0)'], [1, 'rgba(8,14,22,0.5)']]);
  ring(CAP - 0.05, 0.055, [[0, 'rgba(255,255,255,0.75)'], [0.38, 'rgba(255,255,255,0)'], [0.62, 'rgba(20,6,8,0)'], [1, 'rgba(20,6,8,0.5)']]);
  const sheen = ctx.createRadialGradient(-0.26, -0.3, 0, -0.26, -0.3, 0.62);
  sheen.addColorStop(0, 'rgba(255,255,255,0.36)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  disc(ctx, CAP, sheen);
}
