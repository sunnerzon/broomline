import { TEAMS, distanceToTee } from '../core/sheet.js';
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

export const LEAST_SWEEP = 200; // steps, two seconds on the ice: less hardly moves a stone

/** Whether a throw was swept early or late: which of a challenge's two starting places is the nearer. */
export const sweepTime = ({ from }, { early, late }) => (from < (early + late) / 2 ? 'early' : 'late');

/** How far each side's closest stone lies from the tee; Infinity when it has none left in play. */
export const nearestStones = (stones) => Object.fromEntries(TEAMS.map((team) => [
  team, Math.min(...stones.filter((stone) => stone.team === team && stone.inPlay).map(distanceToTee)),
]));

/** Everything a finished throw left behind, copied so that a later throw cannot change it. */
export function recordRun(match, paths) {
  const stones = match.world.stones.map((stone) => ({ ...stone }));
  return {
    shot: match.lastThrow.shot,
    ice: match.lastThrow.ice.copy(), // as it lay when the stone was released
    stones,
    path: paths.of(match.lastThrownId).map((point) => ({ ...point })),
    struck: paths.struck.map((run) => ({ ...run, points: run.points.map((point) => ({ ...point })) })),
    contacts: paths.contacts.map((contact) => ({ ...contact })),
    met: paths.metBy(match.lastThrownId),
    sweep: { ...match.lastThrow.sweep },
    thrownId: match.lastThrownId,
    result: match.result,
    nearest: nearestStones(stones),
    score: { ...match.score },
    hammer: match.hammerNext,
    winner: match.winner,
  };
}
