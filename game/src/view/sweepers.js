import { HACK } from '../core/sheet.js';
import { STROKES_PER_SECOND, STROKE_REACH, swing } from './brush-trail.js';
import { drawAthlete } from './athlete.js';

// Where each sweeper works, in metres along and across the stone's path.
const STATIONS = [
  { along: -0.3, across: -0.72, broom: 0.37, phase: 0, number: '12', skin: '#e2ab84', hair: { main: '#4a2c1c', light: '#93613f', dark: '#1d0f08' } },
  { along: 0.02, across: 0.76, broom: 0.7, phase: 0.37, number: '7', skin: '#a86c48', cap: true },
];
const STRIDE_METRES = 1.25;
const SKIP_STANDS_AT = 2.25;       // behind the back line, clear of every stone in play
const SKIP_BROOM_NEAREST = 1.3;

/** Two sweepers keeping step with the running stone. */
export class Sweepers {
  constructor() {
    this.presence = 0;
    this.effort = 0;
    this.stride = 0;
    this.scrub = 0;
    this.heading = 0;
    this.team = 'red';
    this.at = { x: 0, y: 0 };
  }

  update(dt, { stone, team, sweeping, visible }) {
    const shown = Boolean(visible && stone);
    this.presence = approach(this.presence, shown ? 1 : 0, dt * 5);
    this.effort = approach(this.effort, shown && sweeping ? 1 : 0, dt * 8);
    if (!shown) return;
    this.team = team ?? stone.team;
    this.at.x = stone.x;
    this.at.y = stone.y;
    const speed = Math.hypot(stone.vx, stone.vy);
    this.stride += (speed * dt) / STRIDE_METRES;
    this.scrub += dt * STROKES_PER_SECOND;
    if (speed > 0.05) {
      // Sweepers lean with the curl but never spin round when a stone is knocked sideways.
      const course = Math.max(-0.35, Math.min(0.35, Math.atan2(stone.vy, Math.abs(stone.vx))));
      this.heading += (course - this.heading) * Math.min(1, dt * 6);
    }
  }

  draw(ctx, camera) {
    if (this.presence < 0.01) return;
    const at = camera.toScreen(this.at.x, this.at.y);
    ctx.save();
    ctx.globalAlpha *= this.presence;
    ctx.translate(at.x, at.y);
    ctx.scale(camera.scale, camera.scale);
    ctx.rotate(this.heading);
    for (const station of STATIONS) this.drawSweeper(ctx, station);
    ctx.restore();
  }

  /** The broom heads that are down and scrubbing, on the sheet, with the way each one travels. */
  scrubbingHeads() {
    if (this.presence < 0.5 || this.effort < 0.6) return [];
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    return STATIONS.map((station) => {
      const { x, y } = this.broomOf(station);
      const phase = this.scrub + station.phase;
      return {
        x: this.at.x + x * cos - y * sin,
        y: this.at.y + x * sin + y * cos,
        travel: phase - Math.floor(phase) < 0.5 ? 1 : -1,
      };
    });
  }

  broomOf(station) {
    const lift = 1 - this.effort;
    return {
      x: station.broom - lift * 0.14,
      y: swing(this.scrub + station.phase) * STROKE_REACH * this.effort + Math.sign(station.across) * 0.62 * lift,
    };
  }

  drawSweeper(ctx, station) {
    const side = Math.sign(station.across);
    const { effort } = this;
    const lift = 1 - effort;
    const swingNow = swing(this.scrub + station.phase) * STROKE_REACH;
    const broom = this.broomOf(station);
    // The body rocks with the strokes, and keeps well clear of the stone when the broom is lifted.
    const body = {
      x: station.along - lift * 0.3,
      y: station.across + swingNow * 0.12 * effort + side * 0.3 * lift,
    };
    const facing = Math.atan2(broom.y * 0.3 - body.y, broom.x - body.x + 0.22);
    drawAthlete(ctx, {
      body, facing, broom, lift, team: this.team,
      stride: this.stride + station.phase, crouch: effort,
      skin: station.skin, hair: station.hair, cap: station.cap, number: station.number,
    });
  }
}

/**
 * The skip holds a broom as the target from behind the house. The ring sits exactly on the
 * aim point; the broom stands on the same delivery line, far enough back to hide no stone.
 */
export function drawSkipBroom(ctx, camera, { x, y, team, turn }) {
  const { scale } = camera;
  const broomX = Math.max(x, SKIP_BROOM_NEAREST);
  const broomY = y * (broomX - HACK) / (x - HACK);
  const origin = camera.toScreen(0, 0);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.scale(scale, scale);

  const body = { x: Math.max(SKIP_STANDS_AT, broomX + 0.7), y: broomY };
  drawAthlete(ctx, {
    body, facing: Math.PI, broom: { x: broomX, y: broomY }, lift: 0, team,
    stride: 0.13, crouch: 0.1, skin: '#d79a75', cap: true, number: '4',
    broomAngle: Math.PI / 2, signal: turn,
  });

  // The broom target: a sighting cross, with a small arrow for the way the handle turns.
  ctx.lineCap = 'round';
  for (const [width, colour] of [[0.062, 'rgba(17,24,32,0.8)'], [0.032, '#ffffff']]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, 0.16, 0, Math.PI * 2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(x + dx * 0.09, y + dy * 0.09);
      ctx.lineTo(x + dx * 0.23, y + dy * 0.23);
    }
    const start = turn > 0 ? -1.2 : 1.2;
    const end = -start;
    ctx.moveTo(x + Math.cos(start) * 0.33, y + Math.sin(start) * 0.33);
    ctx.arc(x, y, 0.33, start, end, turn < 0);
    const tip = { x: x + Math.cos(end) * 0.33, y: y + Math.sin(end) * 0.33 };
    const course = end + (turn > 0 ? Math.PI / 2 : -Math.PI / 2);
    for (const spread of [-0.6, 0.6]) {
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - Math.cos(course + spread) * 0.1, tip.y - Math.sin(course + spread) * 0.1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function approach(value, goal, step) {
  return value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);
}
