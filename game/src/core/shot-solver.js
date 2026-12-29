import { HACK, HOG_LINE, SIDE_LINE } from './sheet.js';
import { BurnishedIce } from './burnished-ice.js';
import { StoneWorld, createStone } from './stone-physics.js';

const SLOWEST = 1.72;
const FASTEST = 3.6;
const DRAW_SHARE = 0.68; // of the weight scale; the rest is hitting weight
const SHORTEST_DRAW = HOG_LINE - 0.6;
const LONGEST_DRAW = 3.2;

/** The path a lone stone takes, sampled every `every` steps; stones in the way are ignored. */
export function tracePath(ice, shot, { every = 12, stopAtX = Infinity } = {}) {
  const world = new StoneWorld([], ice.reading());
  const stone = createStone('trace', 'red', 0, 0);
  world.deliver(stone, shot);
  const points = [{ x: stone.x, y: stone.y }];
  for (let i = 1; stone.moving && stone.x < stopAtX && stone.x < 6 && i < 9000; i++) {
    world.glide(stone, false);
    if (i % every === 0) points.push({ x: stone.x, y: stone.y });
  }
  points.push({ x: stone.x, y: stone.y });
  return points;
}

/**
 * Where a sliding stone would stop if nobody touched it or the ice again.
 * With `every`, the way there is returned too, one point per that many steps.
 */
export function projectStop(ice, live, stopAtX = 8, every = 0) {
  const world = new StoneWorld([], ice.reading());
  const stone = { ...live };
  const path = [];
  let i = 0;
  while (stone.moving && stone.x < stopAtX && i++ < 9000) {
    world.glide(stone, false);
    if (every && i % every === 0) path.push({ x: stone.x, y: stone.y });
  }
  return { x: stone.x, y: stone.y, path };
}

function rawStop(speed) {
  const path = tracePath(FRESH_ICE, { speed, aimAngle: 0, turn: 0 }, { every: 1e9 });
  return path[path.length - 1].x;
}

const FRESH_ICE = new BurnishedIce();
const DRAW_TABLE = [];
for (let speed = SLOWEST; speed <= 2.6; speed += 0.02) DRAW_TABLE.push({ speed, stop: rawStop(speed) });

/** Release speed that stops an unswept stone at x on fresh ice. */
export function speedToStopAt(x) {
  let i = 1;
  while (i < DRAW_TABLE.length - 1 && DRAW_TABLE[i].stop < x) i++;
  const a = DRAW_TABLE[i - 1];
  const b = DRAW_TABLE[i];
  return a.speed + ((x - a.stop) / (b.stop - a.stop)) * (b.speed - a.speed);
}

/** The player's 0..1 weight: most of the scale is fine draw weight, the top is hits. */
export function weightToSpeed(weight) {
  if (weight <= DRAW_SHARE) return speedToStopAt(SHORTEST_DRAW + (weight / DRAW_SHARE) * (LONGEST_DRAW - SHORTEST_DRAW));
  const slowHit = speedToStopAt(LONGEST_DRAW);
  return slowHit + ((weight - DRAW_SHARE) / (1 - DRAW_SHARE)) * (FASTEST - slowHit);
}

export function weightForStop(x) {
  return (DRAW_SHARE * (x - SHORTEST_DRAW)) / (LONGEST_DRAW - SHORTEST_DRAW);
}

export function weightForSpeed(speed) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (weightToSpeed(middle) < speed) low = middle; else high = middle;
  }
  return low;
}

/** The angle from the hack to the skip's broom, held at the tee line. */
export const angleToBroom = (broomY) => Math.atan2(broomY, -HACK);

/** Solves the broom that brings a stone of this speed and turn through (x, y). */
export function solveBroom(ice, { x, y, speed, turn }) {
  let broomY = y - turn;
  for (let i = 0; i < 5; i++) {
    const path = tracePath(ice, { speed, aimAngle: angleToBroom(broomY), turn }, { every: 1e9, stopAtX: x });
    const end = path[path.length - 1];
    const share = (end.x - HACK) / -HACK;
    broomY += (y - end.y) / share;
  }
  return Math.max(-SIDE_LINE, Math.min(SIDE_LINE, broomY));
}
