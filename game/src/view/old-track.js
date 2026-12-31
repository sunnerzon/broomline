import { CELL_LENGTH, CELL_WIDTH, ROWS } from '../core/burnished-ice.js';
import { RELEASE_LINE, SIDE_LINE } from '../core/sheet.js';

const POLISHED = 0.35;      // plain to see, and enough to change how a stone runs
const LOOK_AT = [-5.1, -4.6, -4.1]; // metres: at the left of the wide view, clear of the house
const NAME = '800 italic 23px system-ui, "Segoe UI", Arial, sans-serif';
const NOTE = '800 italic 14px system-ui, "Segoe UI", Arial, sans-serif';

/** Names the track that earlier sweeping left in the ice, where the real polish lies. Flat on the ice, under every stone. */
export class OldTrackLabel {
  constructor() {
    this.ice = null;
    this.version = -1;
    this.at = null;
  }

  draw(ctx, camera, ice) {
    if (this.ice !== ice || this.version !== ice.version) {
      this.ice = ice;
      this.version = ice.version;
      this.at = findTrack(ice);
    }
    if (!this.at) return;
    const { x, y } = camera.toScreen(this.at.x, this.at.top);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(236,245,252,0.9)';
    ctx.fillStyle = '#0b5a7d';
    for (const [font, words, up] of [[NAME, 'OLD TRACK', 27], [NOTE, 'THE ICE REMEMBERS', 11]]) {
      ctx.font = font;
      ctx.strokeText(words, x, y - up);
      ctx.fillText(words, x, y - up);
    }
    ctx.restore();
  }
}

/** The upper edge of the first track found across the sheet at one of a few places, or null on fresh ice. */
export function findTrack(ice) {
  for (const x of LOOK_AT) {
    const column = Math.floor((x - RELEASE_LINE) / CELL_LENGTH);
    for (let row = 0; row < ROWS; row++) {
      if (ice.polish[column * ROWS + row] > POLISHED) return { x, top: -SIDE_LINE + row * CELL_WIDTH };
    }
  }
  return null;
}
