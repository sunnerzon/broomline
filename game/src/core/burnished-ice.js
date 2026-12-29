import { RELEASE_LINE, SHEET_END, SIDE_LINE } from './sheet.js';

const CELL_LENGTH = 0.2;
const CELL_WIDTH = 0.1;
const COLUMNS = Math.ceil((SHEET_END - RELEASE_LINE) / CELL_LENGTH);
const ROWS = Math.ceil((SIDE_LINE * 2) / CELL_WIDTH);
const BRUSH_HALF_WIDTH = 0.26;

/**
 * Sweeping polishes the pebble and the polish stays: later stones on the same path run
 * a little further and straighter until the ice is dressed between ends.
 */
export class BurnishedIce {
  constructor() {
    this.polish = new Float32Array(COLUMNS * ROWS);
  }

  at(x, y) {
    const column = Math.floor((x - RELEASE_LINE) / CELL_LENGTH);
    const row = Math.floor((y + SIDE_LINE) / CELL_WIDTH);
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return 0;
    return this.polish[column * ROWS + row];
  }

  burnish(x, y, seconds) {
    const column = Math.floor((x - RELEASE_LINE) / CELL_LENGTH);
    if (column < 0 || column >= COLUMNS) return;
    const first = Math.max(0, Math.floor((y - BRUSH_HALF_WIDTH + SIDE_LINE) / CELL_WIDTH));
    const last = Math.min(ROWS - 1, Math.floor((y + BRUSH_HALF_WIDTH + SIDE_LINE) / CELL_WIDTH));
    for (let row = first; row <= last; row++) {
      const index = column * ROWS + row;
      this.polish[index] = Math.min(1, this.polish[index] + seconds * 5);
    }
  }

  /** Between stones the frost creeps back a little. */
  settle(keep = 0.88) {
    for (let i = 0; i < this.polish.length; i++) this.polish[i] *= keep;
  }

  dress() {
    this.polish.fill(0);
  }
}
