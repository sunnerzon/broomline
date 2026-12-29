import { distanceToTee, isInHouse, isProtectedGuard, otherTeam } from './sheet.js';

/** Counts an end: the closest stone's team scores every stone nearer than the other side's best. */
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => s.inPlay && isInHouse(s)).sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const team = inHouse[0].team;
  const firstRival = inHouse.findIndex((s) => s.team !== team);
  const counting = firstRival < 0 ? inHouse : inHouse.slice(0, firstRival);
  return { team, points: counting.length, counting: counting.map((s) => s.id) };
}

/** The side that scores gives up last stone; a blank end keeps it. */
export function nextHammer(hammer, result) {
  return result.team === null ? hammer : otherTeam(result.team);
}

/** The guards the delivering side may not remove while the free guard zone is open. */
export function protectedGuards(stones, deliveringTeam) {
  return stones.filter((s) => s.inPlay && s.team !== deliveringTeam && isProtectedGuard(s)).map((s) => ({ ...s }));
}

export function guardZoneViolated(guardsBefore, stonesAfter) {
  return guardsBefore.some((guard) => !stonesAfter.find((s) => s.id === guard.id)?.inPlay);
}
