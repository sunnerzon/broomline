import { CELL_LENGTH, CELL_WIDTH, COLUMNS, ROWS } from '../core/burnished-ice.js';
import { RELEASE_LINE, SIDE_LINE } from '../core/sheet.js';
import { makeCanvas } from './palette.js';

const SOFTEN = 3; // cells each way along the sheet, so the grid's 10 cm steps do not show
const TILE_COLUMNS = 10; // small tiles: a changed one is copied whole by the browser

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
    this.shown = new Float32Array(COLUMNS * ROWS);
    this.ice = null;
    this.version = -1;
    this.lane = null;
    this.views = new Map(); // one enlarged picture for each camera
  }

  read(ice) {
    if (this.ice === ice && this.version === ice.version) return;
    this.ice = ice;
    this.version = ice.version;
    this.soften(ice.polish);
    const changed = this.findChange();
    if (!changed) return;
    this.paintCells(changed.from, changed.to);
    this.measureLane();
    for (const view of this.views.values()) this.enlarge(view, changed);
  }

  /** Averages each cell with its neighbours along the sheet; the ice itself is only read. */
  soften(polish) {
    const { soft } = this;
    for (let row = 0; row < ROWS; row++) {
      let sum = 0;
      for (let column = -SOFTEN; column < COLUMNS; column++) {
        if (column + SOFTEN < COLUMNS) sum += polish[(column + SOFTEN) * ROWS + row];
        if (column - SOFTEN - 1 >= 0) sum -= polish[(column - SOFTEN - 1) * ROWS + row];
        if (column >= 0) soft[column * ROWS + row] = sum > 1e-4 ? sum / (SOFTEN * 2 + 1) : 0;
      }
    }
  }

  /** The block of cells that differs from what is on the picture now. */
  findChange() {
    const { soft, shown } = this;
    let from = -1;
    let to = -1;
    let top = ROWS;
    let bottom = -1;
    for (let i = 0; i < soft.length; i++) {
      if (soft[i] === shown[i]) continue;
      shown[i] = soft[i];
      to = Math.floor(i / ROWS);
      if (from < 0) from = to;
      const row = i % ROWS;
      if (row < top) top = row;
      if (row > bottom) bottom = row;
    }
    return from < 0 ? null : { from, to, top, bottom };
  }

  paintCells(from, to) {
    const { soft } = this;
    const { data } = this.image;
    for (let column = from; column <= to; column++) {
      for (let row = 0; row < ROWS; row++) {
        const p = soft[column * ROWS + row];
        const above = row > 0 ? soft[column * ROWS + row - 1] : 0;
        const below = row < ROWS - 1 ? soft[column * ROWS + row + 1] : 0;
        // Blue where the pebble is polished, deeper at the rims, and only as strong as the polish is.
        const rim = p > 0 ? Math.min(1, (p - Math.min(above, below, p)) / p) : 0;
        const i = (row * COLUMNS + column) * 4;
        data[i] = 96 - rim * 74;
        data[i + 1] = 206 - rim * 88;
        data[i + 2] = 246 - rim * 40;
        data[i + 3] = p * (150 + rim * 62);
      }
    }
    this.ctx.putImageData(this.image, 0, 0, from, 0, to - from + 1, ROWS);
  }

  /** The block of cells that holds any polish: only that much is ever copied to the screen. */
  measureLane() {
    let [left, right, top, bottom] = [COLUMNS, -1, ROWS, -1];
    this.soft.forEach((p, i) => {
      if (p === 0) return;
      const column = Math.floor(i / ROWS);
      const row = i % ROWS;
      left = Math.min(left, column); right = Math.max(right, column);
      top = Math.min(top, row); bottom = Math.max(bottom, row);
    });
    this.lane = right < 0 ? null : {
      left: Math.max(0, left - 1), right: Math.min(COLUMNS, right + 2), top: Math.max(0, top - 1), bottom: Math.min(ROWS, bottom + 2),
    };
  }

  /** Redraws the enlarged picture for a block of cells, in just the tiles it falls in. */
  enlarge({ tiles, across, along }, { from, to, top, bottom }) {
    const x0 = Math.floor((from - 1) * along);
    const x1 = Math.ceil((to + 2) * along);
    // One row more each way: a cell's rim depends on its neighbours.
    const y0 = Math.floor((top - 2) * across);
    const height = Math.ceil((bottom + 3) * across) - y0;
    const firstRow = Math.max(0, top - 5);
    const rows = Math.min(ROWS, bottom + 6) - firstRow;
    // A few cells more than are cleared, so the smoothing at both edges matches the rest.
    const first = Math.max(0, from - 4);
    const count = Math.min(COLUMNS, to + 5) - first;
    for (const { canvas, ctx, left } of tiles) {
      const start = Math.max(x0, left);
      const width = Math.min(x1, left + canvas.width) - start;
      if (width <= 0) continue;
      ctx.save();
      ctx.translate(-left, 0);
      ctx.beginPath();
      ctx.rect(start, y0, width, height);
      ctx.clip();
      ctx.clearRect(start, y0, width, height);
      ctx.drawImage(this.canvas, first, firstRow, count, rows, first * along, firstRow * across, count * along, rows * across);
      ctx.restore();
    }
  }

  viewFor(name, pixelsPerMetre) {
    let view = this.views.get(name);
    if (view?.pixelsPerMetre !== pixelsPerMetre) {
      const along = CELL_LENGTH * pixelsPerMetre;
      const across = CELL_WIDTH * pixelsPerMetre;
      const tiles = [];
      for (let column = 0; column < COLUMNS; column += TILE_COLUMNS) {
        const left = Math.round(column * along);
        const canvas = makeCanvas(Math.round(Math.min(COLUMNS, column + TILE_COLUMNS) * along) - left, ROWS * across);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        tiles.push({ canvas, ctx, left });
      }
      view = { tiles, along, across, pixelsPerMetre };
      this.views.set(name, view);
      this.enlarge(view, { from: 0, to: COLUMNS - 1, top: 0, bottom: ROWS - 1 });
    }
    return view;
  }

  draw(ctx, camera, name, dpr) {
    if (!this.lane) return;
    const { tiles, along, across } = this.viewFor(name, camera.scale * dpr);
    const { viewport } = camera;
    const origin = camera.toScreen(RELEASE_LINE, -SIDE_LINE);
    // Whole device pixels on both sides, so the copy needs no resampling.
    const originX = Math.round(origin.x * dpr);
    const originY = Math.round(origin.y * dpr);
    const from = Math.max(this.lane.left * along, viewport.x * dpr - originX);
    const to = Math.min(this.lane.right * along, (viewport.x + viewport.width) * dpr - originX);
    const top = Math.floor(this.lane.top * across);
    for (const { canvas, left } of tiles) {
      if (left >= to || left + canvas.width <= from) continue;
      const height = Math.min(canvas.height, Math.ceil(this.lane.bottom * across)) - top;
      ctx.drawImage(
        canvas, 0, top, canvas.width, height,
        (originX + left) / dpr, (originY + top) / dpr, canvas.width / dpr, height / dpr,
      );
    }
  }
}
