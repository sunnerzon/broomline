import { SHEET_END, SHEET_START, SIDE_LINE } from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { RINK, TEAM_COLOURS } from './palette.js';

const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
const END_WALL = 2.6;         // metres: behind the back line and the skip, where no stone in play can be
const STANDS = END_WALL + 0.36;
const SIDE_STANDS = SIDE_LINE + 0.11;
const LAMP_EVERY = 0.9;
const LAMP_LENGTH = 0.52;
const CLUB = { night: '#101b28', steel: '#263d50', edge: '#4f6b80', teal: '#3c8387', amber: '#f3c57c', glow: '#ffdf9e', pale: '#eef3f8' };
const LAMPS = [CLUB.pale, CLUB.amber];
const SPILL = { reach: 0.18, strength: 0.1 }; // the boards' lamps hardly touch the ice: what shines there is polish

/** Last Rock Club, the Northern Lantern: everything here is painted once, into the tiles of the ice. */
export function paintVenue(ctx, { from, to, hairline, detailed }) {
  paintSideBoards(ctx, hairline, detailed);
  paintNearWall(ctx);
  if (to > END_WALL - 0.5) paintEndWall(ctx, detailed);
}

/** Lettering under the ice: the game's name far out, the club's mark short of the house. */
export function paintIceLettering(ctx) {
  for (const x of [-11.6, -17.4, -23.2]) {
    ctx.globalAlpha = 0.2;
    letter(ctx, 'BROOMLINE', x, -1.12, 0.42, RINK.ringBlue);
    letter(ctx, 'EVERY SWEEP COUNTS', x, 1.12, 0.2, RINK.ringBlue);
  }
  ctx.globalAlpha = 0.55; // small and along the boards: the ice itself is what there is to read
  paintLantern(ctx, -5.55, 2.08, 0.15);
  letter(ctx, 'LAST ROCK CLUB', -4.52, 2.08, 0.115, RINK.navy);
  ctx.globalAlpha = 1;
}

/** The club's sign: a faceted lantern over two crossed brooms, drawn upright; `size` is half its height. */
function paintLantern(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const shape = (colour, ...points) => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, 0.42);
    ctx.rotate(side * 0.98);
    ctx.fillStyle = CLUB.pale;
    ctx.fillRect(-0.045, -0.66, 0.09, 1.2);
    ctx.fillStyle = CLUB.amber;
    ctx.fillRect(-0.15, 0.46, 0.3, 0.24);
    ctx.restore();
  }
  ctx.strokeStyle = CLUB.pale;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.arc(0, -0.86, 0.1, 0, Math.PI * 2);
  ctx.stroke();
  shape('#0a121b', [-0.2, -0.76], [0.2, -0.76], [0.47, -0.4], [0.4, 0.2], [0.22, 0.42], [-0.22, 0.42], [-0.4, 0.2], [-0.47, -0.4]);
  shape(CLUB.steel, [-0.17, -0.71], [0.17, -0.71], [0.4, -0.43], [-0.4, -0.43]);
  shape('#d98a2b', [-0.38, -0.36], [-0.17, -0.36], [-0.13, 0.17], [-0.32, 0.17]);
  shape(CLUB.glow, [-0.13, -0.36], [0.13, -0.36], [0.1, 0.17], [-0.1, 0.17]);
  shape('#e9a443', [0.17, -0.36], [0.38, -0.36], [0.32, 0.17], [0.13, 0.17]);
  shape('#ffffff', [0, -0.3], [0.075, -0.05], [0, 0.11], [-0.075, -0.05]);
  shape(CLUB.steel, [-0.3, 0.22], [0.3, 0.22], [0.18, 0.36], [-0.18, 0.36]);
  ctx.restore();
}

/** Narrow graphite boards with a broken line of lamps; past them, for a camera that stands back, the side stands. */
function paintSideBoards(ctx, hairline, detailed) {
  const length = SHEET_END - SHEET_START + 1;
  const lip = Math.max(0.018, hairline);
  for (const side of [-1, 1]) {
    const shade = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * (SIDE_LINE - 0.16));
    shade.addColorStop(0, 'rgba(14,42,64,0.4)');
    shade.addColorStop(1, 'rgba(14,42,64,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(SHEET_START, Math.min(side * SIDE_LINE, side * (SIDE_LINE - 0.16)), length, 0.16);
    const face = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * SIDE_STANDS);
    face.addColorStop(0, CLUB.steel);
    face.addColorStop(1, CLUB.night);
    ctx.fillStyle = face;
    ctx.fillRect(SHEET_START, side < 0 ? -3 : SIDE_LINE, length, 3 - SIDE_LINE);
    ctx.fillStyle = CLUB.edge;
    ctx.fillRect(SHEET_START, side < 0 ? -SIDE_LINE - lip : SIDE_LINE, length, lip);
    if (!detailed) continue;
    paintSideStand(ctx, side);
    for (let i = 0; SHEET_START + i * LAMP_EVERY < SHEET_END; i++) {
      const x = SHEET_START + i * LAMP_EVERY;
      const y = side * (SIDE_LINE + 0.055);
      lamp(ctx, x, y - 0.014, LAMP_LENGTH, 0.028, LAMPS[i % LAMPS.length]);
      const spill = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * (SIDE_LINE - SPILL.reach));
      spill.addColorStop(0, `rgba(255,240,214,${SPILL.strength})`);
      spill.addColorStop(1, 'rgba(255,240,214,0)');
      ctx.fillStyle = spill;
      ctx.fillRect(x, side < 0 ? -SIDE_LINE : SIDE_LINE - SPILL.reach, LAMP_LENGTH, SPILL.reach);
    }
  }
}

/** A dark row of seats with the northern light low above it, parted by posts. */
function paintSideStand(ctx, side) {
  const inner = Math.min(side * SIDE_STANDS, side * 3);
  ctx.fillStyle = '#0a131d';
  ctx.fillRect(SHEET_START, inner, SHEET_END - SHEET_START + 1, 3 - SIDE_STANDS);
  const length = SHEET_END - SHEET_START + 0.4;
  aurora(ctx, 0.05, (share) => [SHEET_START + share * length, side * (SIDE_STANDS + 0.12 + Math.sin(share * length * 1.9) * 0.035)]);
  for (let x = SHEET_START; x < SHEET_END; x += 0.15) {
    ctx.fillStyle = '#22384b';
    ctx.beginPath();
    ctx.roundRect(x, side > 0 ? SIDE_STANDS + 0.012 : -SIDE_STANDS - 0.072, 0.115, 0.06, 0.02);
    ctx.fill();
  }
  for (let x = SHEET_START + 1; x < SHEET_END; x += 3.6) {
    ctx.fillStyle = CLUB.steel;
    ctx.fillRect(x - 0.07, inner, 0.14, 3 - SIDE_STANDS);
    lamp(ctx, x - 0.015, side * (SIDE_STANDS + 0.1) - 0.045, 0.03, 0.09, CLUB.amber);
  }
}

/** One ribbon of northern light along `at`, a soft glow with a thin bright heart. Only ever beyond the boards. */
function aurora(ctx, width, at) {
  const path = new Path2D();
  for (let i = 0; i <= 300; i++) path.lineTo(...at(i / 300));
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [spread, alpha, colour] of [[4, 0.1, '#2f7fb0'], [2.3, 0.16, CLUB.teal], [1, 0.4, '#4fb9a0'], [0.3, 0.75, '#a5f0cb']]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width * spread;
    ctx.strokeStyle = colour;
    ctx.stroke(path);
  }
  ctx.restore();
}

function lamp(ctx, x, y, width, height, colour) {
  ctx.fillStyle = colour;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(x - 0.02, y - 0.02, width + 0.04, height + 0.04);
  ctx.globalAlpha = 1;
  ctx.fillRect(x, y, width, height);
}

/** The wall behind the house: a steel bumper with the club's lantern and name, and the front of the stands. */
function paintEndWall(ctx, detailed) {
  const shade = ctx.createLinearGradient(END_WALL, 0, END_WALL - 0.24, 0);
  shade.addColorStop(0, 'rgba(14,42,64,0.5)');
  shade.addColorStop(1, 'rgba(14,42,64,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(END_WALL - 0.24, -SIDE_LINE, 0.24, SIDE_LINE * 2);
  ctx.fillStyle = '#0a131d';
  ctx.fillRect(END_WALL, -3, 2, 6);
  const face = ctx.createLinearGradient(END_WALL, 0, STANDS, 0);
  face.addColorStop(0, '#3a566c');
  face.addColorStop(0.14, CLUB.steel);
  face.addColorStop(1, CLUB.night);
  ctx.fillStyle = face;
  ctx.fillRect(END_WALL, -3, STANDS - END_WALL, 6);
  ctx.fillStyle = CLUB.edge;
  ctx.fillRect(END_WALL, -3, 0.03, 6);
  if (!detailed) return;
  aurora(ctx, 0.13, (share) => [STANDS + 0.34 + Math.sin(share * 9.4 + 0.6) * 0.17, -3 + share * 6]);
  paintCrowd(ctx);
  lamp(ctx, STANDS - 0.02, -3, 0.026, 6, CLUB.amber);
  ctx.save();
  ctx.translate(END_WALL + 0.195, 0);
  ctx.rotate(Math.PI / 2);
  ctx.shadowColor = 'rgba(255,214,140,0.6)';
  ctx.shadowBlur = 10;
  letter(ctx, 'LAST ROCK CLUB', -1.45, 0, 0.13, CLUB.pale);
  letter(ctx, 'NORTHERN LANTERN', 1.44, 0, 0.114, CLUB.amber);
  ctx.restore();
  paintPlaque(ctx, END_WALL + 0.29, 0);
}

/** A cut-cornered plate on the wall, leaning back over the first row, never over the ice. */
function paintPlaque(ctx, x, y) {
  const [w, h, cut] = [0.255, 0.44, 0.11];
  const plate = (grow, colour) => {
    ctx.beginPath();
    for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const corner = [[x + sx * (w + grow - cut), y + sy * (h + grow)], [x + sx * (w + grow), y + sy * (h + grow - cut)]];
      for (const point of sx === sy ? corner.reverse() : corner) ctx.lineTo(...point);
    }
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  plate(0.022, CLUB.amber);
  plate(0, CLUB.night);
  const halo = ctx.createRadialGradient(x, y - 0.06, 0, x, y - 0.06, 0.27);
  halo.addColorStop(0, 'rgba(243,170,80,0.55)');
  halo.addColorStop(1, 'rgba(243,170,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - w, y - h + 0.05, w * 2, h * 2 - 0.1);
  paintLantern(ctx, x, y - 0.01, 0.38);
}

/** Rows of watchers from above, kept dark: shoulders, heads, a few scarves in the teams' colours. */
function paintCrowd(ctx) {
  const random = createRandom(640);
  const coats = ['#2b4154', '#35506a', '#263d50', '#40596f', '#304457'];
  const hair = ['#1a1613', '#3a2a1f', '#574434', '#14181d', '#6b5a48'];
  for (let row = 3; row >= 0; row--) {
    const x = STANDS + 0.13 + row * 0.2;
    for (let y = -2.5 + (row % 2) * 0.1; y < 2.5; y += 0.205) {
      const at = [x + random.spread() * 0.02, y + random.spread() * 0.025];
      const pick = random.next();
      const scarf = random.next();
      ctx.globalAlpha = 1 - row * 0.18;
      oval(ctx, at[0] - 0.008, at[1], 0.068, 0.099, 'rgba(243,197,124,0.45)'); // the wall's lamps on their shoulders
      oval(ctx, at[0], at[1], 0.062, 0.093, coats[Math.floor(pick * coats.length)]);
      if (scarf < 0.34) oval(ctx, at[0] - 0.02, at[1], 0.046, 0.072, scarf < 0.19 ? TEAM_COLOURS.red.main : TEAM_COLOURS.yellow.main);
      oval(ctx, at[0] - 0.006, at[1], 0.036, 0.034, hair[Math.floor(random.next() * hair.length)]);
    }
  }
  ctx.globalAlpha = 1;
}

function oval(ctx, x, y, rx, ry, colour) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** The padded bumper at the throwing end. */
function paintNearWall(ctx) {
  const edge = -39.75;
  ctx.fillStyle = CLUB.night;
  ctx.fillRect(SHEET_START, -3, edge - SHEET_START, 6);
  ctx.fillStyle = RINK.hogRed;
  ctx.fillRect(edge - 0.045, -3, 0.045, 6);
}

/** Centred lettering whose size is given in metres. */
function letter(ctx, words, x, y, height, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 72, height / 72);
  ctx.font = `900 100px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  ctx.fillText(words, 0, 36);
  ctx.restore();
}
