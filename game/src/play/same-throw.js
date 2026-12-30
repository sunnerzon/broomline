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

/** Everything a finished throw left behind, copied so that a later throw cannot change it. */
export function recordRun(match, path) {
  const stones = match.world.stones.map((stone) => ({ ...stone }));
  const nearest = (team) => Math.min(...stones.filter((stone) => stone.team === team).map(distanceToTee));
  return {
    shot: match.lastThrow.shot,
    ice: match.lastThrow.ice.copy(), // as it lay when the stone was released
    stones,
    path: path.map((point) => ({ ...point })),
    thrownId: match.lastThrownId,
    result: match.result,
    nearest: Object.fromEntries(TEAMS.map((team) => [team, nearest(team)])), // Infinity: none left in play
    score: { ...match.score },
    hammer: match.hammerNext,
    winner: match.winner,
  };
}
