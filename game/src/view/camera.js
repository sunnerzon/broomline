import { SHEET_END, SHEET_START } from '../core/sheet.js';

const VIEW_WIDTH_METRES = 4.95;    // the sheet and a sliver of board on each side
const HOUSE_RIGHT_EDGE = 3.32;      // past the wall behind the house, as far as the first rows
const STORY = { zoom: 0.935, rightEdge: 3.76 };
const FRAMED = { from: -4.62, to: 1.98 }; // from before the farthest guard of any challenge to the back of the house
const STONE_SCREEN_FRACTION = { far: 0.42, near: 0.2 }; // how far across the picture a running stone is kept
const HOUSE_COMES_IN = { from: -13, to: -6 };           // metres: over this stretch the view moves on ahead to the house
const LOOK_AHEAD_SECONDS = 0.35;
const CATCH_UP_RATE = 5;
const SHAKE_DECAY = 9;

/** How close each shot stands. Zooming is even both ways, so a circle stays a circle. */
export const ZOOMS = { wide: 1, count: 1.16, hit: 1.5 };

/**
 * The broadcast camera, always straight overhead: it slides along the sheet and moves closer for
 * a hit and for the count. It only ever maps sheet metres to pixels and back; no stone, ring or
 * aim depends on where it stands.
 */
export class Camera {
  constructor() {
    this.viewport = { x: 0, y: 0, width: 1280, height: 686 };
    this.pixelRatio = 1;
    this.shot = { name: 'wide' };
    this.shakeAmount = 0;
    this.shakeClock = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.settle();
  }

  get baseScale() { return this.viewport.height / VIEW_WIDTH_METRES; }
  get scale() { return this.baseScale * this.zoom; }
  /** The scale this shot will come to rest at: ice is painted for that one and then only copied. */
  get paintScale() { return this.baseScale * ZOOMS[this.shot.name]; }
  /** Every resting scale, so the house can be painted ahead for each. */
  get restingScales() { return Object.values(ZOOMS).map((zoom) => this.baseScale * zoom); }

  setViewport({ x, y, width, height }) {
    const old = this.viewport;
    if (old.x === x && old.y === y && old.width === width && old.height === height) return;
    this.viewport = { x, y, width, height };
    this.settle();
  }

  /** The whole width of the sheet, with the house at the right. The view for aiming. */
  lookAtHouse() { this.shot = { name: 'wide' }; }

  /** Tracks this stone object until told otherwise; calling it every frame is fine. */
  follow(stone) { this.shot = { name: 'wide', stone }; }

  /** Moves in on the place where a fast stone is about to meet another. */
  closeOn({ x, y }) { this.shot = { name: 'hit', x: Math.min(-0.2, x + 0.35), y: y * 0.4 }; }

  /** The count: the house a little right of the middle, room for the result at its left. */
  lookAtCount() { this.shot = { name: 'count' }; }

  /** The house and its guards inside one window of the page, while a board covers the rest. */
  lookInto(frame) { this.shot = { name: 'wide', frame }; }

  /** Kick for a hard hit; 1 is about as strong as it should get. */
  shake(amount) { this.shakeAmount = Math.min(1, Math.max(this.shakeAmount, amount)); }

  target() {
    const { name, stone, x, y, frame, story } = this.shot;
    if (story) return { x: STORY.rightEdge - this.viewport.width / (this.baseScale * STORY.zoom) / 2, y: 0, zoom: STORY.zoom };
    if (frame) return this.targetInto(frame);
    const zoom = ZOOMS[name];
    const half = this.viewport.width / (this.baseScale * zoom) / 2;
    if (name === 'hit') return { x, y, zoom };
    if (name === 'count') return { x: Math.min(-half * 0.2, HOUSE_RIGHT_EDGE - half), y: 0, zoom };
    const house = HOUSE_RIGHT_EDGE - half;
    if (!stone) return { x: house, y: 0, zoom };
    const lead = Math.max(0, stone.vx || 0) * LOOK_AHEAD_SECONDS;
    const near = Math.max(0, Math.min(1, (stone.x - HOUSE_COMES_IN.from) / (HOUSE_COMES_IN.to - HOUSE_COMES_IN.from)));
    const { far, near: close } = STONE_SCREEN_FRACTION;
    const wanted = stone.x + lead + half * (1 - (far + (close - far) * near) * 2);
    return { x: Math.min(house, Math.max(SHEET_START + half, wanted)), y: 0, zoom };
  }

  /** Stands back a little from the house, with the way to it, the wall and the stands beyond. */
  lookAtStory() { this.shot = { name: 'wide', story: true }; }

  targetInto(frame) {
    const scale = Math.min(frame.height / VIEW_WIDTH_METRES, frame.width / (FRAMED.to - FRAMED.from));
    const { viewport } = this;
    return {
      x: (FRAMED.from + FRAMED.to) / 2 + (viewport.x + viewport.width / 2 - frame.x - frame.width / 2) / scale,
      y: (viewport.y + viewport.height / 2 - frame.y - frame.height / 2) / scale,
      zoom: scale / this.baseScale,
    };
  }

  settle() {
    const { x, y, zoom } = this.target();
    this.centreX = x;
    this.centreY = y;
    this.zoom = zoom;
  }

  update(dtSeconds) {
    const target = this.target();
    const share = 1 - Math.exp(-CATCH_UP_RATE * dtSeconds);
    this.centreX += (target.x - this.centreX) * share;
    this.centreY += (target.y - this.centreY) * share;
    this.zoom += (target.zoom - this.zoom) * share;
    // Come to rest exactly, so the painted ice is copied pixel for pixel.
    if (Math.abs(target.zoom - this.zoom) < 0.003) this.zoom = target.zoom;
    if (!this.shot.stone && Math.abs(target.x - this.centreX) < 0.004) this.centreX = target.x;
    this.shakeClock += dtSeconds;
    this.shakeAmount *= Math.exp(-SHAKE_DECAY * dtSeconds);
    if (this.shakeAmount < 0.01) this.shakeAmount = 0;
    this.shakeX = Math.sin(this.shakeClock * 71) * this.shakeAmount * 6;
    this.shakeY = Math.sin(this.shakeClock * 93 + 1) * this.shakeAmount * 5;
  }

  /** Screen position of the tee, on a device pixel so ice and stones never slip against each other. */
  get originX() { return this.snap(this.viewport.x + this.viewport.width / 2 - this.centreX * this.scale + this.shakeX); }
  get originY() { return this.snap(this.viewport.y + this.viewport.height / 2 - this.centreY * this.scale + this.shakeY); }
  snap(value) { return Math.round(value * this.pixelRatio) / this.pixelRatio; }

  toScreen(x, y) { return { x: this.originX + x * this.scale, y: this.originY + y * this.scale }; }
  toSheet(px, py) { return { x: (px - this.originX) / this.scale, y: (py - this.originY) / this.scale }; }
}

/** The whole sheet, true to shape, in the small corner map. Offers the same mapping as Camera. */
export class SheetOverview {
  constructor() { this.setViewport({ x: 0, y: 0, width: 1, height: 1 }); }

  setViewport({ x, y, width, height }) {
    this.viewport = { x, y, width, height };
    const length = SHEET_END - SHEET_START;
    this.scale = Math.min(width / length, height / VIEW_WIDTH_METRES);
    this.originX = x + (width - length * this.scale) / 2 - SHEET_START * this.scale;
    this.originY = y + height / 2;
  }

  get paintScale() { return this.scale; }
  toScreen(x, y) { return { x: this.originX + x * this.scale, y: this.originY + y * this.scale }; }
  toSheet(px, py) { return { x: (px - this.originX) / this.scale, y: (py - this.originY) / this.scale }; }
}
