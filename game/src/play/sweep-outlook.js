import { distanceToTee } from '../core/sheet.js';
import { StoneWorld } from '../core/stone-physics.js';
import { scoreEnd } from '../core/curling-rules.js';
import { SweepCrew } from './sweep-crew.js';

const PATH_EVERY = 25; // physics steps between two points of a drawn path

/**
 * What sweeping still decides about a match's last stone. The rest of the shot is played out twice
 * from this very instant, on copies and by the same physics, crew and count: once with the brooms
 * down for as long as the crew lasts, once with them up. The match itself is not touched.
 *
 * Returns null unless both runs come to rest in play without meeting a stone and count differently.
 */
export function sweepOutlook(match) {
  const { delivered } = match.world;
  if (!match.isFinalStone || !delivered?.moving || delivered.touched) return null;
  const swept = playOut(match, true);
  const left = swept && playOut(match, false);
  if (!left || (swept.result.team === left.result.team && swept.result.points === left.result.points)) return null;
  return { swept, left };
}

function playOut({ world, crew, score }, sweeping) {
  const copy = new StoneWorld(world.stones.map((stone) => ({ ...stone })), world.ice.copy());
  const stone = copy.stones.find(({ id }) => id === world.delivered.id);
  copy.delivered = stone;
  const sweepers = Object.assign(new SweepCrew(), crew);
  const path = [];
  for (let step = 0; copy.isMoving; step++) {
    copy.step(sweepers.work(sweeping, stone));
    if (copy.contacts.length) return null;
    if (step % PATH_EVERY === 0) path.push({ x: stone.x, y: stone.y });
  }
  if (!stone.inPlay) return null;
  const result = scoreEnd(copy.stones);
  const after = { ...score };
  if (result.team) after[result.team] += result.points;
  return { x: stone.x, y: stone.y, distance: distanceToTee(stone), path: [...path, { x: stone.x, y: stone.y }], result, score: after };
}
