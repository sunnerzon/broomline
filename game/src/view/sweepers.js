import { HACK } from '../core/sheet.js';
import { STROKES_PER_SECOND, STROKE_REACH, swing } from './brush-trail.js';
import { TEAM_COLOURS } from './palette.js';

// Where each sweeper works, in metres along and across the stone's path.
const STATIONS = [
  { along: 0.0, across: -0.8, broom: 0.37, phase: 0, skin: '#e2ab84', hair: '#4a2c1c' },
  { along: 0.45, across: 0.84, broom: 0.68, phase: 0.37, skin: '#a86c48', hair: '#17181d' },
];
const STRIDE_METRES = 1.25;
const SKIP_STANDS_AT = 2.2;        // behind the back line, clear of every stone in play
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
      x: station.broom + lift * 0.16,
      y: swing(this.scrub + station.phase) * STROKE_REACH * this.effort + Math.sign(station.across) * 0.36 * lift,
    };
  }

  drawSweeper(ctx, station) {
    const side = Math.sign(station.across);
    const { effort } = this;
    const lift = 1 - effort;
    const swingNow = swing(this.scrub + station.phase) * STROKE_REACH;
    const broom = this.broomOf(station);
    // The body rocks with the strokes and stands up when the broom is lifted.
    const body = {
      x: station.along + (1 - effort) * 0.04,
      y: station.across + swingNow * 0.12 * effort + side * 0.06 * lift,
    };
    const facing = Math.atan2(broom.y * 0.3 - body.y, broom.x - body.x + 0.22);
    drawFigure(ctx, {
      body, facing, broom, lift, team: this.team,
      stride: this.stride + station.phase, crouch: effort,
      skin: station.skin, hair: station.hair, broomAngle: 0,
    });
  }
}

/**
 * The skip holds a broom as the target from behind the house. The ring sits exactly on the
 * aim point; the broom stands on the same delivery line, far enough back to hide no stone.
 */
export function drawSkipBroom(ctx, camera, { x, y, team, turn }) {
  const { scale } = camera;
  const colours = TEAM_COLOURS[team];
  const broomX = Math.max(x, SKIP_BROOM_NEAREST);
  const broomY = y * (broomX - HACK) / (x - HACK);
  const origin = camera.toScreen(0, 0);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.scale(scale, scale);

  const body = { x: Math.max(SKIP_STANDS_AT, broomX + 0.7), y: broomY };
  drawFigure(ctx, {
    body, facing: Math.PI, broom: { x: broomX, y: broomY }, lift: 0, team,
    stride: 0.13, crouch: 0.15, skin: '#d79a75', hair: '#6d4a26',
    broomAngle: Math.PI / 2, signal: turn,
  });

  // The broom target: a sighting cross, with a small arrow for the way the handle turns.
  ctx.lineCap = 'round';
  for (const [width, colour] of [[0.07, 'rgba(255,255,255,0.9)'], [0.03, '#124a72']]) {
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

/** A curler from directly above, in metres. `facing` is where the chest points. */
function drawFigure(ctx, figure) {
  const { body, facing, broom, lift, team, stride, crouch, skin, hair, broomAngle, signal } = figure;
  const colours = TEAM_COLOURS[team];
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const place = (ahead, right) => ({
    x: body.x + ahead * cos - right * sin,
    y: body.y + ahead * sin + right * cos,
  });
  const hips = -0.1 - crouch * 0.14;

  // Shadow on the ice, thrown down and right like the stones'.
  for (const [reach, alpha] of [[0.37, 0.12], [0.3, 0.16], [0.22, 0.2]]) {
    ctx.fillStyle = `rgba(6,30,52,${alpha})`;
    blob(ctx, body.x + 0.12, body.y + 0.15, reach, reach * 0.95, 0);
  }

  // Feet step along the path, not where the chest points.
  for (const side of [-1, 1]) {
    const step = Math.sin((stride + (side > 0 ? 0.5 : 0)) * Math.PI * 2) * (signal ? 0 : 0.2);
    const hip = place(hips, side * 0.1);
    const stance = place(hips - crouch * 0.2, side * 0.15);
    const foot = { x: stance.x + step, y: stance.y + (signal ? side * 0.02 : 0) };
    line(ctx, hip, foot, 0.13, '#141d29');
    ctx.fillStyle = '#0a1018';
    blob(ctx, foot.x + (signal ? -0.05 : 0.05), foot.y, 0.13, 0.055, 0);
    ctx.fillStyle = '#dfeaf0';
    blob(ctx, foot.x + (signal ? -0.13 : 0.13), foot.y, 0.03, 0.04, 0);
  }

  // The broom: shaft from the shoulder side down to the head on the ice.
  const topHand = place(0.1, 0.17);
  const reach = 0.46;
  const lowHand = {
    x: topHand.x + (broom.x - topHand.x) * reach,
    y: topHand.y + (broom.y - topHand.y) * reach,
  };
  drawBroom(ctx, topHand, broom, broomAngle, lift, colours);

  // Torso: hips to shoulders, longer when bent over the broom.
  const back = place(hips, 0);
  const chest = place(0.02, 0);
  line(ctx, back, chest, 0.34, colours.dark);
  line(ctx, back, chest, 0.29, colours.main);
  const left = place(0.02, -0.17);
  const right = place(0.02, 0.17);
  line(ctx, left, right, 0.235, colours.dark);
  line(ctx, left, right, 0.185, colours.main);
  // The jacket catches the hall's light on the upper left and turns away from it below.
  const shift = (p, d) => ({ x: p.x + d, y: p.y + d });
  ctx.globalAlpha *= 0.55;
  line(ctx, shift(back, -0.05), shift(chest, -0.05), 0.07, colours.light);
  line(ctx, shift(left, -0.035), shift(right, -0.035), 0.045, colours.light);
  line(ctx, shift(back, 0.07), shift(chest, 0.07), 0.06, colours.dark);
  ctx.globalAlpha /= 0.55;
  drawBackMark(ctx, place, team, colours, hips);

  // Arms, with dark gloves on the shaft.
  const drawArm = (shoulder, hand) => {
    line(ctx, shoulder, hand, 0.125, colours.dark);
    line(ctx, shoulder, hand, 0.085, colours.main);
    line(ctx, { x: shoulder.x - 0.015, y: shoulder.y - 0.018 }, { x: hand.x - 0.015, y: hand.y - 0.018 }, 0.022, colours.light);
    ctx.fillStyle = '#10161f';
    blob(ctx, hand.x, hand.y, 0.055, 0.055, 0);
  };
  drawArm(right, topHand);
  if (signal) {
    // The free arm points out the turn.
    drawArm(left, { x: left.x - 0.12, y: left.y + 0.36 * Math.sign(left.y - body.y) });
  } else {
    drawArm(left, lowHand);
  }

  // Head: hair, face edge towards the work, and a knitted band in team colours.
  const head = place(0.1 + crouch * 0.07, 0);
  ctx.fillStyle = 'rgba(6,14,24,0.45)';
  blob(ctx, head.x + 0.02, head.y + 0.03, 0.125, 0.12, facing);
  ctx.fillStyle = skin;
  blob(ctx, head.x + cos * 0.03, head.y + sin * 0.03, 0.105, 0.09, facing);
  ctx.fillStyle = hair;
  blob(ctx, head.x - cos * 0.012, head.y - sin * 0.012, 0.105, 0.105, facing);
  const bandLeft = { x: head.x - sin * -0.095, y: head.y + cos * -0.095 };
  const bandRight = { x: head.x - sin * 0.095, y: head.y + cos * 0.095 };
  line(ctx, bandLeft, bandRight, 0.05, colours.mark === '#ffffff' ? '#ffffff' : colours.main);
}

/** The same chevron or double bar the team's stones carry. */
function drawBackMark(ctx, place, team, colours, hips) {
  ctx.strokeStyle = colours.mark;
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const stroke = (points) => points.forEach(([ahead, right], i) => {
    const p = place(ahead, right);
    if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
  });
  if (team === 'red') {
    stroke([[hips + 0.06, -0.13], [hips - 0.05, 0], [hips + 0.06, 0.13]]);
  } else {
    stroke([[hips - 0.05, -0.13], [hips - 0.05, 0.13]]);
    stroke([[hips + 0.02, -0.14], [hips + 0.02, 0.14]]);
  }
  ctx.stroke();
}

function drawBroom(ctx, from, head, angle, lift, colours) {
  const height = lift * 0.09;
  ctx.fillStyle = `rgba(8,30,48,${0.34 - lift * 0.14})`;
  blob(ctx, head.x + 0.02 + height, head.y + 0.03 + height, 0.13, 0.07, angle);
  line(ctx, from, head, 0.045, '#0e1a26');
  line(ctx, from, head, 0.022, '#e8f1f5');
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.scale(1 + lift * 0.1, 1 + lift * 0.1);
  ctx.fillStyle = '#0e1a26';
  ctx.fillRect(-0.12, -0.055, 0.24, 0.11);
  ctx.fillStyle = colours.main;
  ctx.fillRect(-0.1, -0.035, 0.2, 0.07);
  ctx.fillStyle = colours.light;
  ctx.fillRect(-0.1, -0.035, 0.2, 0.022);
  ctx.restore();
}

function blob(ctx, x, y, rx, ry, angle) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, from, to, width, colour) {
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function approach(value, goal, step) {
  return value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);
}
