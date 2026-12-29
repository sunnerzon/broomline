import { BACK_LINE, HACK, HOG_LINE, RELEASE_LINE, SIDE_LINE, STONE_RADIUS } from './sheet.js';
import { BurnishedIce } from './burnished-ice.js';

export const STEP = 1 / 100;
export const DELIVERY_SPIN = 1.5;

const GLIDE_FRICTION = 0.074;     // m/s2 on fresh pebble
const LOW_SPEED_FRICTION = 0.006; // the extra bite as a stone dies
const CURL_STRENGTH = 0.0146;
const SWEPT_FRICTION = 0.83;
const SWEPT_CURL = 0.45;
const POLISH_FRICTION = 0.05;
const POLISH_CURL = 0.22;
const RESTITUTION = 0.86;
const CONTACT_FRICTION = 0.09;
const SPIN_DECAY = 0.018;
const REST_SPEED = 0.012;

export function createStone(id, team, x, y) {
  return { id, team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, inPlay: true, touched: false };
}

/** Stones on one sheet. The same step drives the live shot, the aim guide and the AI's rehearsals. */
export class StoneWorld {
  constructor(stones = [], ice = new BurnishedIce()) {
    this.stones = stones;
    this.ice = ice;
    this.delivered = null;
    this.contacts = [];
  }

  /** A rehearsal copy: its own stones on the same ice, which rehearsals never sweep. */
  rehearse() {
    const copy = new StoneWorld(this.stones.map((s) => ({ ...s })), this.ice);
    if (this.delivered) copy.delivered = copy.stones.find((s) => s.id === this.delivered.id) ?? null;
    return copy;
  }

  deliver(stone, { speed, aimAngle, turn }) {
    stone.x = HACK;
    stone.y = 0;
    stone.vx = speed * Math.cos(aimAngle);
    stone.vy = speed * Math.sin(aimAngle);
    stone.spin = turn * DELIVERY_SPIN;
    stone.moving = true;
    stone.inPlay = true;
    if (!this.stones.includes(stone)) this.stones.push(stone);
    this.delivered = stone;
  }

  get isMoving() {
    return this.stones.some((s) => s.moving);
  }

  step(sweeping = false) {
    this.contacts.length = 0;
    for (const stone of this.stones) {
      if (stone.moving) this.glide(stone, sweeping && stone === this.delivered);
    }
    this.collide();
    for (const stone of this.stones) if (stone.inPlay) this.checkBounds(stone);
  }

  glide(stone, swept) {
    const released = stone.x >= RELEASE_LINE;
    if (released) {
      const speed = Math.hypot(stone.vx, stone.vy);
      const polish = this.ice.at(stone.x, stone.y);
      const friction = (GLIDE_FRICTION + LOW_SPEED_FRICTION / (speed + 0.25))
        * (swept ? SWEPT_FRICTION : 1) * (1 - POLISH_FRICTION * polish);
      const nextSpeed = speed - friction * STEP;
      if (nextSpeed <= REST_SPEED) {
        stone.vx = stone.vy = stone.spin = 0;
        stone.moving = false;
        return;
      }
      const grip = Math.max(-1, Math.min(1, stone.spin / 0.8));
      const curl = (CURL_STRENGTH * grip / (speed + 0.55)) * (swept ? SWEPT_CURL : 1) * (1 - POLISH_CURL * polish);
      const bend = (curl / speed) * STEP;
      const scale = nextSpeed / speed;
      const vx = (stone.vx - stone.vy * bend) * scale;
      const vy = (stone.vy + stone.vx * bend) * scale;
      stone.vx = vx;
      stone.vy = vy;
      stone.spin *= 1 - SPIN_DECAY * STEP;
      if (swept) this.ice.burnish(stone.x, stone.y, STEP);
    }
    stone.x += stone.vx * STEP;
    stone.y += stone.vy * STEP;
    stone.angle += stone.spin * STEP;
  }

  collide() {
    const { stones } = this;
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i];
        const b = stones[j];
        if ((a.moving || b.moving) && a.inPlay && b.inPlay) this.resolveContact(a, b);
      }
    }
  }

  resolveContact(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const reach = STONE_RADIUS * 2;
    const gap2 = dx * dx + dy * dy;
    if (gap2 >= reach * reach || gap2 === 0) return;
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const closing2 = rvx * rvx + rvy * rvy;
    // Rewind to the instant the rims met, so the angle of a hit never depends on the step.
    let back = 0;
    if (closing2 > 1e-9) {
      const p = dx * rvx + dy * rvy;
      const root = p * p - closing2 * (gap2 - reach * reach);
      if (p < 0 && root > 0) back = Math.min(STEP, (p + Math.sqrt(root)) / closing2);
    }
    if (back > 0) {
      a.x -= a.vx * back; a.y -= a.vy * back;
      b.x -= b.vx * back; b.y -= b.vy * back;
    }
    let nx = b.x - a.x;
    let ny = b.y - a.y;
    const gap = Math.hypot(nx, ny) || 1;
    nx /= gap; ny /= gap;
    const approach = -(rvx * nx + rvy * ny);
    if (approach > 0) {
      const impulse = approach * (1 + RESTITUTION) / 2;
      const slip = -rvx * ny + rvy * nx - (a.spin + b.spin) * STONE_RADIUS;
      const grip = Math.max(-CONTACT_FRICTION * impulse, Math.min(CONTACT_FRICTION * impulse, slip / 6));
      a.vx += -impulse * nx - grip * ny; a.vy += -impulse * ny + grip * nx;
      b.vx += impulse * nx + grip * ny; b.vy += impulse * ny - grip * nx;
      const twist = (2 * grip) / STONE_RADIUS;
      a.spin += twist; b.spin += twist;
      a.moving = b.moving = true;
      a.touched = b.touched = true;
      this.contacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: approach, a: a.id, b: b.id });
    }
    const overlap = reach - gap;
    if (overlap > 0) {
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
    }
    if (back > 0) {
      a.x += a.vx * back; a.y += a.vy * back;
      b.x += b.vx * back; b.y += b.vy * back;
    }
  }

  checkBounds(stone) {
    const wide = Math.abs(stone.y) + STONE_RADIUS > SIDE_LINE;
    const through = stone.x - STONE_RADIUS > BACK_LINE;
    const hogged = !stone.moving && stone.x - STONE_RADIUS < HOG_LINE && !stone.touched;
    if (wide || through || hogged) this.remove(stone);
  }

  remove(stone) {
    stone.inPlay = false;
    stone.moving = false;
    stone.vx = stone.vy = 0;
  }

  /** Runs until every stone rests. `sweep` may be a function of the delivered stone. */
  settle(sweep = null, maxSteps = 9000) {
    let steps = 0;
    while (this.isMoving && steps++ < maxSteps) {
      this.step(sweep ? sweep(this.delivered) : false);
    }
    return steps * STEP;
  }
}
