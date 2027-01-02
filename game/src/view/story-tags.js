import { BACK_LINE, STONE_RADIUS } from '../core/sheet.js';
import { findTrack } from './old-track.js';
import { TEAM_COLOURS } from './palette.js';

const FACE = 'system-ui, "Segoe UI", Arial, sans-serif';
const TRACK_BLUE = '#1577c9';
const NAMES = { red: 'RED', yellow: 'GOLD' };
const PLATE = { high: 62, title: 40, note: 21, edge: 3 };

/**
 * Three numbered plates that tell a replayed trap in order, each tied to the thing itself: the polish
 * in the ice, the way gold's stone really ran over it, and the place where red's last stone answered.
 * `facts` are those of the finished end; a plate appears only once the replay has reached it.
 */
export function drawStoryTags(ctx, camera, { ice, gold, answer, facts }) {
  const { viewport } = camera;
  const k = viewport.height / 686;
  const track = findTrack(ice);
  if (track) {
    const at = camera.toScreen(track.x, track.top + 0.1);
    plate(ctx, { x: viewport.x + 22 * k, y: at.y - 124 * k, k, number: 1, colour: TRACK_BLUE, title: 'YOUR TRACK', to: { x: at.x, y: at.y } });
  }
  if (gold) {
    const on = gold.points.reduce((best, point) => (Math.abs(point.x + 3.5) < Math.abs(best.x + 3.5) ? point : best));
    const at = camera.toScreen(on.x, on.y);
    plate(ctx, { x: at.x - 215 * k, y: at.y + 112 * k, k, number: 2, colour: TEAM_COLOURS.yellow.main, title: 'GOLD REPLY', note: `${facts.metres.toFixed(1)} m ON YOUR TRACK`, to: at });
  }
  if (answer) {
    const at = camera.toScreen(answer.x, answer.y + STONE_RADIUS * 1.25); // just under the stones that met
    const { team, points } = facts.result;
    plate(ctx, {
      right: camera.toScreen(BACK_LINE + 0.7, 0).x, y: viewport.y + viewport.height - 92 * k, k, number: 3, colour: TEAM_COLOURS.red.main, title: 'YOUR COUNTER', to: at,
      outcome: { text: team ? `${NAMES[team]} +${points}` : 'BLANK', colour: team ? TEAM_COLOURS[team].main : '#46525e', dark: team === 'yellow', score: `${facts.before.red}:${facts.before.yellow} → ${facts.after.red}:${facts.after.yellow}` },
    });
  }
}

function plate(ctx, { x, right, y, k, number, colour, title, note, outcome, to }) {
  const high = (PLATE.high + (note ? 24 : 0)) * k;
  const font = (size) => `800 italic ${Math.round(size * k)}px ${FACE}`;
  const wide = (words, size) => { ctx.font = font(size); return ctx.measureText(words).width; };
  const numberWide = 54 * k;
  const textWide = Math.max(wide(title, PLATE.title), note ? wide(note, PLATE.note) : 0) + 30 * k;
  const outcomeWide = outcome ? wide(outcome.text, 46) + 34 * k : 0;
  const scoreWide = outcome ? wide(outcome.score, 36) + 32 * k : 0;
  const width = numberWide + textWide + outcomeWide + scoreWide;
  x ??= right - width;
  ctx.save();
  // The stem first, so that the plate covers its end.
  const from = { x: Math.max(x + 20 * k, Math.min(x + width - 20 * k, to.x)), y: y + high / 2 };
  for (const [line, shade] of [[9, '#ffffff'], [4.5, colour]]) {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.lineWidth = line * k;
    ctx.strokeStyle = shade;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(to.x, to.y, 7 * k, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.lineWidth = 3 * k;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  const box = (left, across, fill, corners) => {
    ctx.beginPath();
    ctx.roundRect(left, y, across, high, corners.map((corner) => corner * k));
    ctx.fillStyle = fill;
    ctx.fill();
  };
  box(x, width, '#111820', [8, 8, 8, 8]);
  ctx.lineWidth = PLATE.edge * 2 * k;
  ctx.strokeStyle = '#eef3f8';
  ctx.stroke();
  box(x, width, '#111820', [8, 8, 8, 8]);
  box(x, numberWide, colour, [8, 0, 0, 8]);
  ctx.textBaseline = 'middle';
  const write = (words, size, left, middle, fill, align = 'left') => {
    ctx.font = font(size);
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    ctx.fillText(words, left, middle);
  };
  const ink = colour === TEAM_COLOURS.yellow.main ? '#17202a' : '#ffffff';
  write(String(number), 44, x + numberWide / 2 - 2 * k, y + high / 2 + 2 * k, ink, 'center');
  write(title, PLATE.title, x + numberWide + 13 * k, y + 32 * k, '#ffffff');
  if (note) write(note, PLATE.note, x + numberWide + 14 * k, y + 67 * k, '#ffd978');
  if (outcome) {
    box(x + numberWide + textWide, outcomeWide, outcome.colour, [0, 0, 0, 0]);
    write(outcome.text, 46, x + numberWide + textWide + outcomeWide / 2 - 2 * k, y + high / 2 + 2 * k, outcome.dark ? '#17202a' : '#ffffff', 'center');
    write(outcome.score, 36, x + width - scoreWide / 2, y + high / 2 + 2 * k, '#ffffff', 'center');
  }
  ctx.restore();
}

/** The way a stone of an earlier throw ran, thin and under every stone, and where it came to rest. */
export function drawEarlierRun(ctx, camera, { team, points }) {
  if (points.length < 2) return;
  ctx.save();
  ctx.beginPath();
  for (const point of points) {
    const at = camera.toScreen(point.x, point.y);
    ctx.lineTo(at.x, at.y);
  }
  ctx.lineJoin = 'round';
  const unit = STONE_RADIUS * camera.scale;
  for (const [width, colour, dash] of [[unit * 0.5, 'rgba(23,32,42,0.85)', []], [unit * 0.28, TEAM_COLOURS[team].main, []]]) {
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.restore();
}
