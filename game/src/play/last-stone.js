import { createStone } from '../core/stone-physics.js';

/**
 * The opening problem: final end, red trails 1-2 and throws the last stone.
 * Yellow sits shot behind a guard. A draw round the guard ties it, a take-out that
 * keeps two reds wins it. Nothing here decides the result; the stones do.
 */
export const LAST_STONE_SCORE = { red: 1, yellow: 2 };
export const LAST_STONE_LAYOUT = [
  { id: 'yellow-guard', team: 'yellow', x: -3.35, y: -0.02 },
  { id: 'yellow-wing-guard', team: 'yellow', x: -2.6, y: 0.75 },
  { id: 'yellow-shot', team: 'yellow', x: -0.3, y: 0.5 },
  { id: 'red-second', team: 'red', x: 0.35, y: -0.78 },
  { id: 'yellow-third', team: 'yellow', x: 0.75, y: 1.3 },
  { id: 'red-corner', team: 'red', x: -4.3, y: -1.75 },
];

export const createLastStoneLayout = () => LAST_STONE_LAYOUT.map((s) => createStone(s.id, s.team, s.x, s.y));
