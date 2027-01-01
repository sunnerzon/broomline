import { SIDE_LINE } from '../core/sheet.js';

const COLOURS = { waiting: ['rgba(21,119,201,0.22)', '#1577c9'], open: ['rgba(18,160,110,0.34)', '#0c7d56'], done: ['rgba(90,110,130,0.16)', '#5a6e82'] };

/** Where the brooms should go down for a called route: a band across the sheet. It changes nothing. */
export function drawGate(ctx, camera, { from, to, state }) {
  const near = camera.toScreen(from, -SIDE_LINE);
  const far = camera.toScreen(to, SIDE_LINE);
  const [fill, line] = COLOURS[state];
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(near.x, near.y, far.x - near.x, far.y - near.y);
  ctx.fillStyle = line;
  ctx.fillRect(near.x, near.y, Math.max(2, camera.scale * 0.035), far.y - near.y);
  if (camera.scale > 40 && state !== 'done') {
    ctx.translate((near.x + far.x) / 2, near.y + (far.y - near.y) * 0.24);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 800 ${Math.min(38, Math.round(camera.scale * 0.26))}px system-ui, sans-serif`;
    ctx.fillText('SWEEP HERE', 0, 0);
  }
  ctx.restore();
}
