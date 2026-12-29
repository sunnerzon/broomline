import { SHEET_END, SHEET_START } from '../core/sheet.js';

const VIEW_WIDTH_METRES = 5.1;     // the sheet plus a sliver of side board each side
const HOUSE_RIGHT_EDGE = 2.9;
const STONE_SCREEN_FRACTION = 0.4;
const LOOK_AHEAD_SECONDS = 0.35;
const CATCH_UP_RATE = 5;
const SHAKE_DECAY = 9;

/** The main broadcast camera: slides along the sheet, never zooms or turns. */
export class Camera {
  constructor() {
    this.viewport = { x: 0, y: 0, width: 1280, height: 540 };
    this.pixelRatio = 1;
    this.subject = null;
    this.shakeAmount = 0;
    this.shakeClock = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.left = this.houseLeft;
  }

  get scale() { return this.viewport.height / VIEW_WIDTH_METRES; }
  get lengthInView() { return this.viewport.width / this.scale; }
  get houseLeft() { return HOUSE_RIGHT_EDGE - this.lengthInView; }

  setViewport({ x, y, width, height }) {
    const old = this.viewport;
    if (old.x === x && old.y === y && old.width === width && old.height === height) return;
    this.viewport = { x, y, width, height };
    this.left = this.targetLeft();
  }

  lookAtHouse(immediate = false) {
    this.subject = null;
    if (immediate) this.left = this.houseLeft;
  }

  /** Tracks this stone object until told otherwise; calling it every frame is fine. */
  follow(stone) { this.subject = stone; }

  /** Kick for a hard hit; 1 is about as strong as it should get. */
  shake(amount) { this.shakeAmount = Math.min(1, Math.max(this.shakeAmount, amount)); }

  targetLeft() {
    if (!this.subject) return this.houseLeft;
    const lead = Math.max(0, this.subject.vx || 0) * LOOK_AHEAD_SECONDS;
    const wanted = this.subject.x + lead - this.lengthInView * STONE_SCREEN_FRACTION;
    return Math.min(this.houseLeft, Math.max(SHEET_START, wanted));
  }

  update(dtSeconds) {
    this.left += (this.targetLeft() - this.left) * (1 - Math.exp(-CATCH_UP_RATE * dtSeconds));
    this.shakeClock += dtSeconds;
    this.shakeAmount *= Math.exp(-SHAKE_DECAY * dtSeconds);
    if (this.shakeAmount < 0.01) this.shakeAmount = 0;
    this.shakeX = Math.sin(this.shakeClock * 71) * this.shakeAmount * 6;
    this.shakeY = Math.sin(this.shakeClock * 93 + 1) * this.shakeAmount * 5;
  }

  /** Screen position of the tee, on a device pixel so ice and stones never slip against each other. */
  get originX() { return this.snap(this.viewport.x - this.left * this.scale + this.shakeX); }
  get originY() { return this.snap(this.viewport.y + this.viewport.height / 2 + this.shakeY); }
  snap(value) { return Math.round(value * this.pixelRatio) / this.pixelRatio; }

  toScreen(x, y) { return { x: this.originX + x * this.scale, y: this.originY + y * this.scale }; }
  toSheet(px, py) { return { x: (px - this.originX) / this.scale, y: (py - this.originY) / this.scale }; }
}

/** The whole sheet, true to shape, centred in a strip. Offers the same mapping as Camera. */
export class SheetOverview {
  constructor() { this.setViewport({ x: 0, y: 0, width: 1, height: 1 }); }

  setViewport({ x, y, width, height }) {
    this.viewport = { x, y, width, height };
    const length = SHEET_END - SHEET_START;
    this.scale = Math.min(width / length, height / VIEW_WIDTH_METRES);
    this.originX = x + (width - length * this.scale) / 2 - SHEET_START * this.scale;
    this.originY = y + height / 2;
  }

  toScreen(x, y) { return { x: this.originX + x * this.scale, y: this.originY + y * this.scale }; }
  toSheet(px, py) { return { x: (px - this.originX) / this.scale, y: (py - this.originY) / this.scale }; }
}
