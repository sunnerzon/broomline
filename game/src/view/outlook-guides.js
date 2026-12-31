import { STONE_RADIUS } from '../core/sheet.js';
import { RINK, TEAM_COLOURS } from './palette.js';

const TAG_BAND = 2.02;       // metres from the centre line: beyond the rings, clear of the count
const TAG = { height: 70, pad: 16 };
const CAPTION = '800 italic 17px system-ui, "Segoe UI", Arial, sans-serif';
const OUTCOME = '800 italic 28px system-ui, "Segoe UI", Arial, sans-serif';
const COUNT = '800 italic 38px system-ui, "Segoe UI", Arial, sans-serif';
const NAMES = { red: 'RED', yellow: 'GOLD' };

/**
 * The two ways a last stone can still end, as rehearsed by the match's own physics: where it rests
 * and what it would count if swept on, above the house, and if the brooms come up, below it.
 */
export function drawOutlook(ctx, camera, from, { swept, left }) {
  const ways = [
    { ...left, caption: 'BROOMS UP', side: 1 },
    { ...swept, caption: 'KEEP SWEEPING', side: -1 },
  ];
  ctx.save();
  for (const way of ways) drawRun(ctx, camera, from, way);
  for (const way of ways) drawLanding(ctx, camera, way);
  for (const way of ways) drawTag(ctx, camera, way);
  ctx.restore();
}

const colourOf = ({ result }) => (result.team ? TEAM_COLOURS[result.team].main : RINK.boardEdge);

function drawRun(ctx, camera, from, way) {
  ctx.beginPath();
  const start = camera.toScreen(from.x, from.y);
  ctx.moveTo(start.x, start.y);
  for (const point of way.path) {
    const at = camera.toScreen(point.x, point.y);
    ctx.lineTo(at.x, at.y);
  }
  ctx.setLineDash(way.side < 0 ? [] : [11, 11]);
  ctx.lineCap = 'butt';
  for (const [width, colour] of [[7, 'rgba(255,255,255,0.92)'], [3.4, colourOf(way)]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawLanding(ctx, camera, way) {
  const at = camera.toScreen(way.x, way.y);
  const radius = STONE_RADIUS * camera.scale;
  const colour = colourOf(way);
  ctx.beginPath();
  ctx.moveTo(at.x, at.y + way.side * radius);
  ctx.lineTo(at.x, camera.toScreen(0, way.side * TAG_BAND).y);
  for (const [width, stroke] of [[6, 'rgba(255,255,255,0.92)'], [3, colour]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.globalAlpha = 1;
  for (const [width, stroke] of [[9, '#ffffff'], [5, colour]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** What this landing would mean: always an "if", never the score itself. */
function drawTag(ctx, camera, way) {
  const { team, points } = way.result;
  const count = team ? `${NAMES[team]} +${points}` : 'BLANK';
  const { red, yellow } = way.score;
  const outcome = `${red === yellow ? 'TIES' : red > yellow ? 'WINS' : 'LOSES'} ${red}:${yellow}`;
  ctx.font = COUNT;
  const countWidth = ctx.measureText(count).width;
  ctx.font = CAPTION;
  const captionWidth = ctx.measureText(way.caption).width;
  ctx.font = OUTCOME;
  const width = countWidth + TAG.pad * 3.2 + Math.max(ctx.measureText(outcome).width, captionWidth);
  const { viewport } = camera;
  const at = camera.toScreen(way.x, way.side * TAG_BAND);
  // Under or over its landing, and always whole on the picture.
  const x = Math.max(viewport.x + 12, Math.min(viewport.x + viewport.width - width - 12, at.x - width / 2));
  const y = Math.max(viewport.y + 6, Math.min(viewport.y + viewport.height - TAG.height - 6, at.y - TAG.height / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, width, TAG.height, 7);
  ctx.fillStyle = '#111820';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#eef3f8';
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x, y, countWidth + TAG.pad * 1.7, TAG.height, [7, 0, 0, 7]);
  ctx.fillStyle = colourOf(way);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = team === 'yellow' ? '#17202a' : '#ffffff';
  ctx.font = COUNT;
  ctx.fillText(count, x + TAG.pad * 0.8, y + TAG.height / 2 + 2);
  ctx.font = CAPTION;
  const textX = x + countWidth + TAG.pad * 2.4;
  ctx.fillStyle = '#c5d2de';
  ctx.fillText(way.caption, textX, y + 19);
  ctx.fillStyle = '#ffffff';
  ctx.font = OUTCOME;
  ctx.fillText(outcome, textX, y + 47);
}
