import {
  BACK_LINE, HACK, HOG_LINE, NEAR_TEE, RING_RADII, SHEET_END, SHEET_START, SIDE_LINE,
} from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { paintHallLight } from './arena-light.js';
import { RINK, makeCanvas } from './palette.js';

const TILE_METRES = 4;
const TILE_HALF_WIDTH = 2.7;       // a little beyond the view so a camera shake shows board, not a gap
const TILE_COUNT = Math.ceil((SHEET_END - SHEET_START) / TILE_METRES);
const PEBBLE_SIZE = 384;
const LIGHT_PERIOD = 6.4;          // metres between overhead lamp rows
const LIGHT_PARALLAX = 0.55;       // reflections slide against the ice as the camera moves
const LIGHT_RESOLUTION = 24;       // px per metre is plenty for soft light
const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

/** Ice, paint and boards, painted once into tiles along the sheet and then only copied. */
export class IceSurface {
  /** `lettered: false` leaves the painted names off, for views too narrow to show them whole. */
  constructor({ lettered = true } = {}) {
    this.lettered = lettered;
    this.pebble = makePebble();
    this.scuffs = makeScuffs();
    this.lamps = makeLampReflections();
    this.levels = new Map(); // tiles for each scale the camera rests at
    this.overview = null;
    this.overviewKey = '';
  }

  draw(ctx, camera, dpr) {
    const wanted = camera.restingScales.map((scale) => scale * dpr);
    for (const scale of this.levels.keys()) if (!wanted.includes(scale)) this.levels.delete(scale);
    for (const scale of wanted) if (!this.levels.has(scale)) this.levels.set(scale, new Array(TILE_COUNT).fill(null));

    const painted = camera.paintScale * dpr;
    const zooming = camera.scale / camera.paintScale;
    const { x: viewX, width } = camera.viewport;
    const top = camera.originY - TILE_HALF_WIDTH * camera.scale;
    for (let i = 0; i < TILE_COUNT; i++) {
      const left = camera.originX + (SHEET_START + i * TILE_METRES) * camera.scale;
      if (left > viewX + width || left + TILE_METRES * camera.scale < viewX) continue;
      const tile = this.tile(painted, i);
      const x = Math.round(left * dpr) / dpr;
      const y = Math.round(top * dpr) / dpr;
      ctx.drawImage(tile, x, y, (tile.width / dpr) * zooming, (tile.height / dpr) * zooming);
    }
    this.prepareOneTile();
  }

  /** Lamp glare lies over the paint and the trails but under the stones. */
  drawReflections(ctx, camera) {
    const { x, width } = camera.viewport;
    const period = LIGHT_PERIOD * camera.scale;
    const slide = (camera.originX - x) * LIGHT_PARALLAX;
    ctx.save();
    ctx.globalAlpha *= 0.34; // a sheen, never a glare over the rings
    let left = x + (slide % period) - period;
    const top = camera.originY - SIDE_LINE * camera.scale;
    for (; left < x + width; left += period) {
      if (left + period > x) ctx.drawImage(this.lamps, left, top, period, SIDE_LINE * 2 * camera.scale);
    }
    ctx.restore();
  }

  drawOverview(ctx, overview, dpr) {
    const pixelsPerMetre = overview.scale * dpr;
    const key = pixelsPerMetre.toFixed(3);
    if (this.overviewKey !== key) {
      this.overviewKey = key;
      this.overview = this.paint(SHEET_START, SHEET_END, pixelsPerMetre, false);
    }
    const { width, height } = this.overview;
    const at = overview.toScreen(SHEET_START, -TILE_HALF_WIDTH);
    ctx.drawImage(this.overview, at.x, at.y, width / dpr, height / dpr);
  }

  tile(scale, index) {
    const tiles = this.levels.get(scale);
    if (!tiles[index]) {
      const from = SHEET_START + index * TILE_METRES;
      // Spare pixels at the right close the seam that rounding would open.
      tiles[index] = this.paint(from, from + TILE_METRES + 2 / scale, scale, true);
    }
    return tiles[index];
  }

  /** Paints ahead of the camera, one tile a frame: the whole sheet from afar, the house from near. */
  prepareOneTile() {
    let last = 0;
    for (const [scale, tiles] of this.levels) {
      for (let i = TILE_COUNT - 1; i >= last; i--) {
        if (!tiles[i]) { this.tile(scale, i); return; }
      }
      last = TILE_COUNT - 3;
    }
  }

  paint(from, to, pixelsPerMetre, detailed) {
    const canvas = makeCanvas((to - from) * pixelsPerMetre, TILE_HALF_WIDTH * 2 * pixelsPerMetre);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.setTransform(pixelsPerMetre, 0, 0, pixelsPerMetre, -from * pixelsPerMetre, canvas.height / 2);
    const hairline = 1 / pixelsPerMetre;

    paintBareIce(ctx, from, to);
    paintHouse(ctx, 0, hairline);
    paintHouse(ctx, NEAR_TEE, hairline);
    if (detailed && this.lettered) paintIceWordmarks(ctx);
    paintLines(ctx, hairline);
    if (detailed) {
      this.paintPebble(ctx, canvas, from * pixelsPerMetre);
      paintScuffs(ctx, this.scuffs);
    }
    if (detailed) paintGlints(ctx, from, to);
    if (detailed) paintHallLight(ctx, from, to);
    paintHack(ctx);
    paintBoards(ctx, hairline);
    return canvas;
  }

  paintPebble(ctx, canvas, sheetPixelX) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, -(((sheetPixelX % PEBBLE_SIZE) + PEBBLE_SIZE) % PEBBLE_SIZE), 0);
    ctx.fillStyle = ctx.createPattern(this.pebble, 'repeat');
    ctx.fillRect(0, 0, canvas.width + PEBBLE_SIZE, canvas.height);
    ctx.restore();
  }
}

function paintBareIce(ctx, from, to) {
  const across = ctx.createLinearGradient(0, -SIDE_LINE, 0, SIDE_LINE);
  across.addColorStop(0, '#b4c6d8');
  across.addColorStop(0.14, RINK.ice);
  across.addColorStop(0.5, '#d8e4ef');
  across.addColorStop(0.86, RINK.ice);
  across.addColorStop(1, '#b0c2d5');
  ctx.fillStyle = across;
  ctx.fillRect(from, -3, to - from, 6);
}

function paintHouse(ctx, tee, hairline) {
  const disc = (radius, fill) => {
    ctx.beginPath();
    ctx.arc(tee, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  // Light falls from the upper left, so each painted ring is brighter there.
  const lit = (radius, light, base, dark) => {
    const g = ctx.createLinearGradient(tee - radius * 0.7, -radius * 0.7, tee + radius * 0.7, radius * 0.7);
    g.addColorStop(0, light); g.addColorStop(0.5, base); g.addColorStop(1, dark);
    return g;
  };
  /** Darkens a ring just inside its rim: the paint seen through a finger of ice. */
  const innerShade = (radius, depth, alpha) => {
    const g = ctx.createRadialGradient(tee, 0, radius - depth, tee, 0, radius);
    g.addColorStop(0, 'rgba(4,26,40,0)');
    g.addColorStop(1, `rgba(4,26,40,${alpha})`);
    disc(radius, g);
  };
  disc(RING_RADII.twelve, lit(RING_RADII.twelve, '#2a62bd', RINK.ringBlue, '#143f88'));
  innerShade(RING_RADII.twelve, 0.1, 0.2);
  disc(RING_RADII.eight, lit(RING_RADII.eight, '#f6fafd', RINK.ringWhite, '#d7e2ec'));
  innerShade(RING_RADII.eight, 0.07, 0.14);
  disc(RING_RADII.four, lit(RING_RADII.four, '#cf3a48', RINK.ringRed, '#9c1f2c'));
  innerShade(RING_RADII.four, 0.06, 0.18);
  disc(RING_RADII.button, RINK.button);
  // A thin pale scribe line keeps every edge crisp.
  ctx.lineWidth = Math.max(0.012, hairline);
  ctx.strokeStyle = 'rgba(240,250,255,0.7)';
  for (const radius of [RING_RADII.twelve, RING_RADII.eight, RING_RADII.four]) {
    ctx.beginPath();
    ctx.arc(tee, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function paintLines(ctx, hairline) {
  const thin = Math.max(0.02, hairline);
  const across = (x, width, colour) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x - width / 2, -SIDE_LINE, width, SIDE_LINE * 2);
  };
  ctx.fillStyle = RINK.navy;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(HACK, -thin / 2, 3.658 - HACK, thin);
  ctx.globalAlpha = 1;
  for (const [tee, facing] of [[0, 1], [NEAR_TEE, -1]]) {
    across(tee, thin, RINK.navy);
    across(tee + facing * BACK_LINE, thin, RINK.navy);
    across(tee + facing * HOG_LINE, 0.1, RINK.hogRed);
  }
  ctx.fillStyle = 'rgba(18,48,74,0.8)';
  for (const side of [-1, 1]) ctx.fillRect(SHEET_START, side * (SIDE_LINE - 0.03) - thin / 2, 50, thin);
}

function paintHack(ctx) {
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(8,24,38,0.3)';
    ctx.fillRect(HACK - 0.1, side * 0.15 - 0.075, 0.24, 0.17);
    ctx.fillStyle = '#17222d';
    ctx.fillRect(HACK - 0.12, side * 0.15 - 0.08, 0.22, 0.16);
    ctx.fillStyle = '#46596a';
    for (let i = 0; i < 4; i++) ctx.fillRect(HACK - 0.09 + i * 0.05, side * 0.15 - 0.065, 0.015, 0.13);
  }
}

function paintIceWordmarks(ctx) {
  for (const x of [-11.6, -17.4, -23.2]) {
    ctx.globalAlpha = 0.2;
    text(ctx, 'BROOMLINE', x, -1.12, 0.42, RINK.ringBlue);
    text(ctx, 'EVERY SWEEP COUNTS', x, 1.12, 0.2, RINK.ringBlue);
    ctx.globalAlpha = 1;
  }
  // The club's own mark lies on the open ice short of the house, where every last stone comes past.
  ctx.globalAlpha = 0.5;
  text(ctx, 'LAST ROCK CLUB', -4.15, 1.42, 0.3, RINK.navy);
  text(ctx, 'NIGHT FINAL', -4.15, 1.78, 0.2, RINK.hogRed);
  ctx.globalAlpha = 1;
}

function paintBoards(ctx, hairline) {
  const length = SHEET_END - SHEET_START + 1;
  for (const side of [-1, 1]) {
    const shade = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * (SIDE_LINE - 0.16));
    shade.addColorStop(0, 'rgba(14,42,64,0.4)');
    shade.addColorStop(1, 'rgba(14,42,64,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(SHEET_START, Math.min(side * SIDE_LINE, side * (SIDE_LINE - 0.16)), length, 0.16);
    ctx.fillStyle = RINK.board;
    ctx.fillRect(SHEET_START, side < 0 ? -3 : SIDE_LINE, length, 3 - SIDE_LINE);
    ctx.fillStyle = RINK.boardEdge;
    const lip = Math.max(0.022, hairline);
    ctx.fillRect(SHEET_START, side < 0 ? -SIDE_LINE - lip : SIDE_LINE, length, lip);
  }
  paintEndBoard(ctx, 2.62, SHEET_END, 1);
  paintEndBoard(ctx, SHEET_START, -39.75, -1);
}

/** The padded bumper across the end of the sheet. */
function paintEndBoard(ctx, from, to, facing) {
  ctx.fillStyle = RINK.board;
  ctx.fillRect(from, -3, to - from, 6);
  const edge = facing > 0 ? from : to;
  const shade = ctx.createLinearGradient(edge, 0, edge - facing * 0.2, 0);
  shade.addColorStop(0, 'rgba(14,42,64,0.45)');
  shade.addColorStop(1, 'rgba(14,42,64,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(Math.min(edge, edge - facing * 0.2), -SIDE_LINE, 0.2, SIDE_LINE * 2);
  ctx.fillStyle = RINK.hogRed;
  ctx.fillRect(facing > 0 ? edge : edge - 0.045, -3, 0.045, 6);
}

/** Centred lettering whose size is given in metres. */
function text(ctx, words, x, y, height, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 72, height / 72);
  ctx.font = `900 100px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '12px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  ctx.fillText(words, 0, 36);
  ctx.restore();
}

/** Frozen droplets of two sizes, lit from the upper left, wrapping at the edges. */
function makePebble() {
  const n = PEBBLE_SIZE;
  const random = createRandom(4017);
  const height = new Float32Array(n * n);
  const drop = (cx, cy, radius, rise) => {
    const reach = Math.ceil(radius);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const near = 1 - (dx * dx + dy * dy) / (radius * radius);
        if (near > 0) height[((cy + dy + n) % n) * n + ((cx + dx + n) % n)] += near * rise;
      }
    }
  };
  const anywhere = () => Math.floor(random.next() * n);
  for (let i = 0; i < 26000; i++) drop(anywhere(), anywhere(), 1.05 + random.next() * 0.5, 0.3 + random.next() * 0.5);
  for (let i = 0; i < 1500; i++) drop(anywhere(), anywhere(), 1.5 + random.next() * 0.9, 0.3 + random.next() * 0.5);
  const canvas = makeCanvas(n, n);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const before = height[((y + n - 1) % n) * n + ((x + n - 1) % n)];
      const after = height[((y + 1) % n) * n + ((x + 1) % n)];
      const slope = after - before;
      const i = (y * n + x) * 4;
      const bright = slope > 0;
      image.data[i] = bright ? 255 : 44;
      image.data[i + 1] = bright ? 255 : 72;
      image.data[i + 2] = bright ? 255 : 108;
      image.data[i + 3] = Math.min(bright ? 74 : 34, Math.abs(slope) * (bright ? 46 : 22));
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Here and there a droplet catches a lamp: close together under the lights, rare between them. */
function paintGlints(ctx, from, to) {
  const random = createRandom(2203);
  const count = Math.round((SHEET_END - SHEET_START) * 420);
  for (let i = 0; i < count; i++) {
    const lamp = random.next() < 0.6;
    const row = Math.floor(random.next() * 14);
    const x = lamp ? SHEET_END - row * 3.2 - 1.3 + random.spread() * 0.62 : SHEET_START + random.next() * (SHEET_END - SHEET_START);
    const y = lamp ? (random.next() < 0.5 ? -1 : 1) * 1.75 + random.spread() * 0.45 : random.spread() * SIDE_LINE * 0.4;
    const size = 0.0035 + random.next() ** 4 * 0.007;
    const alpha = 0.3 + random.next() * 0.6;
    if (x < from - 0.1 || x > to + 0.1 || Math.abs(y) > SIDE_LINE) continue;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function makeScuffs() {
  const random = createRandom(912);
  return Array.from({ length: 260 }, () => ({
    x: SHEET_START + random.next() * (SHEET_END - SHEET_START),
    y: random.spread() * 0.75,
    length: 0.25 + random.next() * 1.8,
    bend: random.spread() * 0.05,
    pale: random.next() > 0.45,
    alpha: 0.03 + random.next() * 0.09,
  }));
}

function paintScuffs(ctx, scuffs) {
  ctx.lineWidth = 0.011;
  for (const s of scuffs) {
    ctx.strokeStyle = s.pale ? `rgba(255,255,255,${s.alpha * 2})` : `rgba(50,96,128,${s.alpha})`;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(s.x + s.length / 2, s.y + s.bend, s.x + s.length, s.y + s.bend * 2);
    ctx.stroke();
  }
}

/** One period of soft lamp glare, sized to repeat along the sheet. */
function makeLampReflections() {
  const canvas = makeCanvas(LIGHT_PERIOD * LIGHT_RESOLUTION, SIDE_LINE * 2 * LIGHT_RESOLUTION);
  const ctx = canvas.getContext('2d');
  const glow = (x, y, rx, ry, alpha) => {
    ctx.save();
    ctx.translate(x * LIGHT_RESOLUTION, (y + SIDE_LINE) * LIGHT_RESOLUTION);
    ctx.scale(rx * LIGHT_RESOLUTION, ry * LIGHT_RESOLUTION);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.45, `rgba(255,255,255,${alpha * 0.42})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  for (const y of [-1.25, 1.25]) {
    glow(3.2, y, 3.2, 0.85, 0.34);
    glow(3.2, y, 2.3, 0.42, 0.3);
  }
  return canvas;
}
