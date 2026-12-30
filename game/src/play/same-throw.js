import { createStone } from '../core/stone-physics.js';
import { Match } from './match.js';

/**
 * The match put back to just before its last throw, with the same stones. Throwing `lastThrow`
 * again, swept at the same moments, changes one thing only: `ice` is either the ice as it was
 * then, or null for ice nobody has swept.
 */
export function beforeLastThrow(lastThrow, ice) {
  const stones = lastThrow.before.map((stone) => Object.assign(createStone(stone.id, stone.team, stone.x, stone.y), { angle: stone.angle }));
  return Match.lastStone({ stones, ice: ice?.copy() ?? null });
}
