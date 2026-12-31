import { SHEET_END, SHEET_START, SIDE_LINE } from '../core/sheet.js';
import { createRandom } from '../core/random.js';
import { RINK, TEAM_COLOURS } from './palette.js';

const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
const END_WALL = 2.6;         // metres: behind the back line and the skip, where no stone in play can be
const STANDS = END_WALL + 0.36;
const LAMP_EVERY = 0.9;
const LAMP_LENGTH = 0.52;
const LAMPS = ['#fff3cf', TEAM_COLOURS.red.light, '#fff3cf', TEAM_COLOURS.yellow.main];
const CLUB = { night: '#0c1219', wall: '#1a242f', gold: '#f4c64e', red: '#e0343f' };

/** Last Rock Club at its Night Final: everything here is painted once, into the tiles of the ice. */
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
  ctx.globalAlpha = 0.82;
  paintCrest(ctx, -5.3, 1.5, 0.44);
  ctx.globalAlpha = 0.74;
  letter(ctx, 'LAST ROCK CLUB', -3.18, 1.38, 0.23, RINK.navy);
  ctx.fillStyle = RINK.hogRed;
  ctx.fillRect(-4.62, 1.58, 2.88, 0.24);
  letter(ctx, 'NIGHT FINAL', -3.18, 1.7, 0.15, '#ffffff');
  ctx.globalAlpha = 1;
}

/** The club's crest: a stone seen from above, half red and half gold, over two crossed brooms. */
function paintCrest(ctx, x, y, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  const disc = (r, colour) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  disc(1, CLUB.night);
  disc(0.92, CLUB.gold);
  disc(0.86, CLUB.night);
  for (const turn of [-1, 1]) {
    ctx.save();
    ctx.rotate(turn * Math.PI / 4);
    ctx.fillStyle = '#e9f0f6';
    ctx.fillRect(-0.035, -0.62, 0.07, 1.36);
    ctx.fillRect(-0.2, -0.78, 0.4, 0.17);
    ctx.restore();
  }
  disc(0.5, '#e9f0f6');
  for (const [colour, start] of [[CLUB.red, Math.PI / 2], [CLUB.gold, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.42, start, start + Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.fillStyle = CLUB.night;
  ctx.fillRect(-0.24, -0.07, 0.48, 0.14);
  ctx.restore();
}

/** Narrow graphite boards with a broken line of lamps, and the light they throw on the edge of the ice. */
function paintSideBoards(ctx, hairline, detailed) {
  const length = SHEET_END - SHEET_START + 1;
  const lip = Math.max(0.018, hairline);
  for (const side of [-1, 1]) {
    const shade = ctx.createLinearGradient(0, side * SIDE_LINE, 0, side * (SIDE_LINE - 0.16));
    shade.addColorStop(0, 'rgba(14,42,64,0.4)');
    shade.addColorStop(1, 'rgba(14,42,64,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(SHEET_START, Math.min(side * SIDE_LINE, side * (SIDE_LINE - 0.16)), length, 0.16);
    ctx.fillStyle = CLUB.night;
    ctx.fillRect(SHEET_START, side < 0 ? -3 : SIDE_LINE, length, 3 - SIDE_LINE);
    ctx.fillStyle = RINK.boardEdge;
    ctx.fillRect(SHEET_START, side < 0 ? -SIDE_LINE - lip : SIDE_LINE, length, lip);
    if (!detailed) continue;
    for (let i = 0; SHEET_START + i * LAMP_EVERY < SHEET_END; i++) {
      const x = SHEET_START + i * LAMP_EVERY;
      const y = side * (SIDE_LINE + 0.055);
      lamp(ctx, x, y - 0.014, LAMP_LENGTH, 0.028, LAMPS[i % LAMPS.length]);
      const spill = ctx.createRadialGradient(x + LAMP_LENGTH / 2, side * SIDE_LINE, 0, x + LAMP_LENGTH / 2, side * SIDE_LINE, 0.4);
      spill.addColorStop(0, 'rgba(255,246,226,0.5)');
      spill.addColorStop(1, 'rgba(255,246,226,0)');
      ctx.fillStyle = spill;
      ctx.fillRect(x - 0.2, side < 0 ? -SIDE_LINE : SIDE_LINE - 0.4, LAMP_LENGTH + 0.4, 0.4);
    }
  }
}

function lamp(ctx, x, y, width, height, colour) {
  ctx.fillStyle = colour;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(x - 0.02, y - 0.02, width + 0.04, height + 0.04);
  ctx.globalAlpha = 1;
  ctx.fillRect(x, y, width, height);
}

/** The wall behind the house: padded bumper, the club's name in lights, and the front of the stands. */
function paintEndWall(ctx, detailed) {
  const shade = ctx.createLinearGradient(END_WALL, 0, END_WALL - 0.24, 0);
  shade.addColorStop(0, 'rgba(14,42,64,0.5)');
  shade.addColorStop(1, 'rgba(14,42,64,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(END_WALL - 0.24, -SIDE_LINE, 0.24, SIDE_LINE * 2);
  ctx.fillStyle = CLUB.night;
  ctx.fillRect(END_WALL, -3, 2, 6);
  const face = ctx.createLinearGradient(END_WALL, 0, STANDS, 0);
  face.addColorStop(0, '#2b3947');
  face.addColorStop(0.25, CLUB.wall);
  face.addColorStop(1, '#121a22');
  ctx.fillStyle = face;
  ctx.fillRect(END_WALL, -3, STANDS - END_WALL, 6);
  ctx.fillStyle = CLUB.red;
  ctx.fillRect(END_WALL, -3, 0.05, 6);
  if (!detailed) return;
  paintCrowd(ctx);
  lamp(ctx, STANDS - 0.02, -3, 0.026, 6, CLUB.gold);
  ctx.save();
  ctx.translate(END_WALL + 0.195, 0);
  ctx.rotate(Math.PI / 2);
  ctx.shadowColor = 'rgba(255,226,150,0.75)';
  ctx.shadowBlur = 12;
  letter(ctx, 'LAST ROCK CLUB', -0.98, 0, 0.155, '#fff6dc');
  letter(ctx, 'NIGHT FINAL', 1.32, 0, 0.155, CLUB.gold);
  ctx.shadowBlur = 0;
  ctx.rotate(-Math.PI / 2);
  paintCrest(ctx, 0, 0.36, 0.14);
  ctx.restore();
}

/** Rows of watchers from above, kept dark: shoulders, heads, a few scarves in the teams' colours. */
function paintCrowd(ctx) {
  const random = createRandom(640);
  const coats = ['#3d5167', '#4a5f77', '#364a5e', '#58708a', '#46566a'];
  const hair = ['#1a1613', '#3a2a1f', '#574434', '#14181d', '#6b5a48'];
  for (let row = 3; row >= 0; row--) {
    const x = STANDS + 0.13 + row * 0.2;
    for (let y = -2.5 + (row % 2) * 0.1; y < 2.5; y += 0.205) {
      const at = [x + random.spread() * 0.02, y + random.spread() * 0.025];
      const pick = random.next();
      const scarf = random.next();
      ctx.globalAlpha = 1 - row * 0.18;
      oval(ctx, at[0] - 0.008, at[1], 0.068, 0.099, 'rgba(255,214,130,0.5)'); // the wall's lamps on their shoulders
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
