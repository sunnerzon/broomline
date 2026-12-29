import { CELL_LENGTH, CELL_WIDTH, COLUMNS, ROWS } from '../core/burnished-ice.js';
import { RELEASE_LINE, SIDE_LINE } from '../core/sheet.js';
import { makeCanvas } from './palette.js';

const SOFTEN = 3; // cells each way along the sheet, so the grid's 10 cm steps do not show

/**
 * Shows the ice's own memory: one pixel for each cell of the polish the stones really feel,
 * softened when enlarged. Nothing is drawn where nothing was swept, and it fades as the polish does.
 */
export class PolishLayer {
  constructor() {
    this.canvas = makeCanvas(COLUMNS, ROWS);
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(COLUMNS, ROWS);
    this.soft = new Float32Array(COLUMNS * ROWS);
    this.ice = null;
    this.version = -1;
  }

  read(ice) {
    if (this.ice === ice && this.version === ice.version) return;
    this.ice = ice;
    this.version = ice.version;
    const polish = this.soften(ice.polish);
    const { data } = this.image;
    for (let column = 0; column < COLUMNS; column++) {
      for (let row = 0; row < ROWS; row++) {
        const p = polish[column * ROWS + row];
        const above = row > 0 ? polish[column * ROWS + row - 1] : 0;
        const below = row < ROWS - 1 ? polish[column * ROWS + row + 1] : 0;
        // The rims of a lane sit in cool shade; its middle takes the light like wet glass.
        const rim = p > 0 ? Math.min(1, (p - Math.min(above, below)) / p) : 0;
        const i = (row * COLUMNS + column) * 4;
        data[i] = 226 - rim * 118;
        data[i + 1] = 249 - rim * 62;
        data[i + 2] = 255 - rim * 35;
        data[i + 3] = p * (168 - rim * 34);
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Averages each cell with its neighbours along the sheet; the ice itself is only read. */
  soften(polish) {
    const { soft } = this;
    for (let row = 0; row < ROWS; row++) {
      let sum = 0;
      for (let column = -SOFTEN; column < COLUMNS; column++) {
        if (column + SOFTEN < COLUMNS) sum += polish[(column + SOFTEN) * ROWS + row];
        if (column - SOFTEN - 1 >= 0) sum -= polish[(column - SOFTEN - 1) * ROWS + row];
        if (column >= 0) soft[column * ROWS + row] = Math.max(0, sum / (SOFTEN * 2 + 1));
      }
    }
    return soft;
  }

  draw(ctx, camera) {
    const at = camera.toScreen(RELEASE_LINE, -SIDE_LINE);
    const width = COLUMNS * CELL_LENGTH * camera.scale;
    const height = ROWS * CELL_WIDTH * camera.scale;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.canvas, at.x, at.y, width, height);
    ctx.restore();
  }
}
