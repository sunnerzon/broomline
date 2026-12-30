import { TEAM_COLOURS } from './palette.js';

const LIGHT = { x: -0.62, y: -0.78 }; // where the hall's light comes from, as everywhere on the rink
const TROUSERS = { main: '#1e2630', light: '#46535f', dark: '#0b1016' };
const FAR = 20000; // px; the body that casts the shadow is drawn this far off the picture

/**
 * A curler from directly above, in sheet metres. `facing` is where the chest points, `crouch`
 * how far the body is bent over the broom (0 to 1), `stride` the step, `lift` a raised broom.
 */
export function drawAthlete(ctx, figure) {
  const { facing, broom, broomAngle = 0, lift, team, crouch, signal } = figure;
  const colours = TEAM_COLOURS[team];
  const pose = poseOf(figure);
  castShadow(ctx, pose);

  for (const { hip, knee, foot } of pose.legs) {
    drawShoe(ctx, foot, signal ? Math.PI : 0);
    limb(ctx, knee, foot, 0.075, 0.052, TROUSERS);
    limb(ctx, hip, knee, 0.1, 0.078, TROUSERS);
  }
  drawBroom(ctx, pose.topHand, broom, broomAngle, lift, colours);
  drawJersey(ctx, pose, facing, colours, figure.number);
  for (const { shoulder, elbow, hand } of pose.arms) {
    limb(ctx, elbow, hand, 0.052, 0.04, { main: figure.skin, light: '#ffe0c8', dark: '#6d4028' });
    limb(ctx, shoulder, elbow, 0.082, 0.062, colours);
    ball(ctx, hand, 0.052, { main: '#1a2029', light: '#5a6672', dark: '#05080c' });
  }
  drawHead(ctx, pose.head, facing, crouch, figure);
}

/** Joints of the body on the ice, worked out once and used by the shadow and every layer. */
function poseOf({ body, facing, broom, stride, crouch, signal }) {
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const place = (ahead, right) => ({ x: body.x + ahead * cos - right * sin, y: body.y + ahead * sin + right * cos });
  const between = (a, b, share, aside = 0) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return {
      x: a.x + (b.x - a.x) * share - ((b.y - a.y) / length) * aside,
      y: a.y + (b.y - a.y) * share + ((b.x - a.x) / length) * aside,
    };
  };
  const seat = -0.08 - crouch * 0.3;
  const legs = [-1, 1].map((side) => {
    const hip = place(seat, side * 0.085);
    // Feet step along the stone's path, not where the chest points.
    const step = signal ? 0 : Math.sin((stride + (side > 0 ? 0.5 : 0)) * Math.PI * 2);
    const foot = place(seat - crouch * 0.24, side * 0.15);
    foot.x += step * 0.24 - crouch * 0.12;
    return { hip, foot, knee: between(hip, foot, 0.5, side * 0.03 * (signal ? 0 : 1)) };
  });
  const topHand = place(0.2, 0.13);
  const lowHand = between(topHand, broom, 0.42);
  const right = place(0.03, 0.185);
  const left = place(0.03, -0.185);
  const free = { x: left.x - 0.1, y: left.y + 0.4 * Math.sign(left.y - body.y) }; // points out the turn
  const reach = signal ? free : lowHand;
  return {
    legs, topHand, left, right,
    seat: place(seat, 0),
    waist: place(seat * 0.55, 0),
    chest: place(0.02, 0),
    head: place(0.1 + crouch * 0.13, 0),
    arms: [
      { shoulder: right, elbow: between(right, topHand, 0.5, 0.06), hand: topHand },
      { shoulder: left, elbow: between(left, reach, 0.5, signal ? 0 : -0.06), hand: reach },
    ],
  };
}

/** One soft shadow for the whole body, down and right like the stones'. */
function castShadow(ctx, { legs, arms, seat, chest, left, right, head }) {
  const shape = new Path2D();
  for (const { hip, knee, foot } of legs) {
    capsule(shape, hip, knee, 0.1, 0.08);
    capsule(shape, knee, foot, 0.08, 0.07);
  }
  for (const { shoulder, elbow, hand } of arms) {
    capsule(shape, shoulder, elbow, 0.08, 0.06);
    capsule(shape, elbow, hand, 0.06, 0.05);
  }
  capsule(shape, seat, chest, 0.16, 0.18);
  capsule(shape, left, right, 0.11, 0.11);
  capsule(shape, head, head, 0.12, 0.12);
  const { a, b } = ctx.getTransform();
  const scale = Math.hypot(a, b);
  ctx.save();
  ctx.shadowColor = 'rgba(12,26,44,0.42)';
  ctx.shadowBlur = scale * 0.07;
  ctx.shadowOffsetX = (a / scale) * FAR + scale * 0.15;
  ctx.shadowOffsetY = (b / scale) * FAR + scale * 0.2;
  ctx.translate(-FAR / scale, 0);
  ctx.fill(shape);
  ctx.restore();
}

/** Hips to shoulders in one tapered piece, with the number and a pale yoke across the back. */
function drawJersey(ctx, { seat, waist, chest, left, right }, facing, colours, number) {
  limb(ctx, seat, waist, 0.135, 0.15, TROUSERS);
  limb(ctx, waist, chest, 0.15, 0.175, colours);
  limb(ctx, left, right, 0.105, 0.105, colours);
  limb(ctx, waist, chest, 0.125, 0.14, { main: colours.main, light: colours.main, dark: colours.main });
  ctx.save();
  ctx.translate((waist.x + chest.x) / 2, (waist.y + chest.y) / 2);
  ctx.rotate(facing + Math.PI / 2);
  ctx.strokeStyle = colours.mark;
  ctx.lineWidth = 0.026;
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.105);
  ctx.quadraticCurveTo(0, -0.045, 0.2, -0.105);
  ctx.stroke();
  ctx.scale(0.002, 0.002);
  ctx.font = '800 88px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colours.mark;
  ctx.fillText(number, 0, 30);
  ctx.restore();
}

function drawHead(ctx, head, facing, crouch, { skin, hair, cap, team }) {
  const ahead = { x: Math.cos(facing), y: Math.sin(facing) };
  const along = (distance, right = 0) => ({ x: head.x + ahead.x * distance - ahead.y * right, y: head.y + ahead.y * distance + ahead.x * right });
  ball(ctx, along(0.035), 0.098, { main: skin, light: '#ffe6d2', dark: '#7a4a30' });
  if (cap) {
    limb(ctx, along(0.05, -0.05), along(0.05, 0.05), 0.075, 0.075, TEAM_COLOURS[team]);
    ball(ctx, along(-0.01), 0.108, TEAM_COLOURS[team]);
    ball(ctx, along(-0.01), 0.022, { main: '#ffffff', light: '#ffffff', dark: '#c9d3dc' });
    return;
  }
  ball(ctx, along(-0.012), 0.108, hair);
  limb(ctx, along(-0.1), along(-0.2 - crouch * 0.04, 0.05), 0.045, 0.022, hair); // a tied-back tail
  ball(ctx, along(-0.1), 0.03, { main: '#f8fafc', light: '#ffffff', dark: '#b9c4cf' });
}

function drawShoe(ctx, foot, angle) {
  ctx.fillStyle = '#eef3f7';
  oval(ctx, foot.x + Math.cos(angle) * 0.05, foot.y, 0.128, 0.062);
  ctx.fillStyle = '#0b1016';
  oval(ctx, foot.x + Math.cos(angle) * 0.04, foot.y, 0.108, 0.048);
}

function drawBroom(ctx, from, head, angle, lift, colours) {
  const height = lift * 0.09;
  ctx.fillStyle = `rgba(12,26,44,${0.4 - lift * 0.16})`;
  oval(ctx, head.x + 0.03 + height, head.y + 0.045 + height, 0.16, 0.085, angle);
  limb(ctx, from, head, 0.024, 0.024, { main: '#14191f', light: '#14191f', dark: '#14191f' });
  limb(ctx, from, head, 0.015, 0.015, { main: colours.main, light: '#ffffff', dark: colours.dark });
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.scale(1 + lift * 0.1, 1 + lift * 0.1);
  const slab = (halfLength, halfWidth, colour, corner) => {
    ctx.beginPath();
    ctx.roundRect(-halfLength, -halfWidth, halfLength * 2, halfWidth * 2, corner);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  slab(0.152, 0.068, '#0f151b', 0.03);
  slab(0.138, 0.054, '#f1f5f8', 0.024);
  slab(0.112, 0.03, colours.main, 0.014);
  ctx.restore();
}

/** A tapered round limb, shaded across its width by the light. */
function limb(ctx, a, b, ra, rb, { main, light, dark }) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let nx = -(b.y - a.y) / length;
  let ny = (b.x - a.x) / length;
  if (nx * LIGHT.x + ny * LIGHT.y < 0) { nx = -nx; ny = -ny; }
  const r = Math.max(ra, rb);
  const shade = ctx.createLinearGradient(a.x + nx * r, a.y + ny * r, a.x - nx * r, a.y - ny * r);
  shade.addColorStop(0, light);
  shade.addColorStop(0.32, main);
  shade.addColorStop(0.68, main);
  shade.addColorStop(1, dark);
  const shape = new Path2D();
  capsule(shape, a, b, ra, rb);
  ctx.fillStyle = shade;
  ctx.fill(shape);
}

function ball(ctx, { x, y }, radius, { main, light, dark }) {
  const g = ctx.createRadialGradient(x + LIGHT.x * radius * 0.5, y + LIGHT.y * radius * 0.5, 0, x, y, radius);
  g.addColorStop(0, light);
  g.addColorStop(0.45, main);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  oval(ctx, x, y, radius, radius);
}

function capsule(path, a, b, ra, rb) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const part = new Path2D();
  part.arc(a.x, a.y, ra, angle + Math.PI / 2, angle + Math.PI * 1.5);
  part.arc(b.x, b.y, rb, angle - Math.PI / 2, angle + Math.PI / 2);
  part.closePath();
  path.addPath(part);
}

function oval(ctx, x, y, rx, ry, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}
