import { createStone } from '../core/stone-physics.js';
import { Match } from './match.js';

/**
 * The match put back to just before its last throw, with the same stones on ice nobody has swept.
 * Throwing `lastThrow` again, swept at the same moments, shows what the polish alone was worth.
 */
export function beforeLastThrowOnFreshIce({ lastThrow }) {
  const stones = lastThrow.before.map((stone) => Object.assign(createStone(stone.id, stone.team, stone.x, stone.y), { angle: stone.angle }));
  return Match.lastStone({ stones });
}
