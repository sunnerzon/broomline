import { SIDE_LINE } from '../core/sheet.js';

const LOOKS = {
  before: { fill: 'rgba(21,119,201,0.22)', line: '#1577c9', words: 'SWEEP HERE' },
  ready: { fill: 'rgba(240,160,20,0.34)', line: '#9a5b00', words: 'GET READY' },
  inside: { fill: 'rgba(18,160,110,0.34)', line: '#0c7d56', words: 'SWEEP NOW' },
  past: { fill: 'rgba(90,110,130,0.16)', line: '#5a6e82', words: 'PAST BAND' },
  done: { fill: 'rgba(90,110,130,0.16)', line: '#5a6e82', words: '' },
};

/** Where the brooms should go down for a called route: a band across the sheet. It changes nothing. */
export function drawGate(ctx, camera, { from, to, state }) {
  const near = camera.toScreen(from, -SIDE_LINE);
  const far = camera.toScreen(to, SIDE_LINE);
  const { fill, line, words } = LOOKS[state];
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(near.x, near.y, far.x - near.x, far.y - near.y);
  ctx.fillStyle = line;
  ctx.fillRect(near.x, near.y, Math.max(2, camera.scale * 0.035), far.y - near.y);
  if (camera.scale > 40 && words) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 800 ${Math.min(38, Math.round(camera.scale * 0.26))}px system-ui, sans-serif`;
    const top = camera.viewport.y + 14 + ctx.measureText(words).width / 2; // all of it stays in sight in a close view
    ctx.translate((near.x + far.x) / 2, Math.max(top, near.y + (far.y - near.y) * 0.24));
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(words, 0, 0);
  }
  ctx.restore();
}
