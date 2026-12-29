import { TEAMS, distanceToTee, isInHouse, isProtectedGuard, otherTeam } from './sheet.js';

/** Two stones whose distances to the tee differ by no more than this measure as level. */
export const MEASURE_TOLERANCE = 0.001; // metres

/**
 * Counts an end. The side with the closest stone scores each stone that measures clearly
 * closer than the other side's best. If the two best stones are level the end is blank;
 * a further stone level with the rival's best does not count.
 */
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => s.inPlay && isInHouse(s));
  const blank = { team: null, points: 0, counting: [], level: false };
  if (inHouse.length === 0) return blank;
  const best = (team) => Math.min(...inHouse.filter((s) => s.team === team).map(distanceToTee));
  const [red, yellow] = TEAMS.map(best); // a side with no stone in the house measures Infinity
  if (Math.abs(red - yellow) <= MEASURE_TOLERANCE) return { ...blank, level: true };
  const team = red < yellow ? 'red' : 'yellow';
  const rivalBest = Math.max(red, yellow);
  const counting = inHouse
    .filter((s) => s.team === team && rivalBest - distanceToTee(s) > MEASURE_TOLERANCE)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  return { team, points: counting.length, counting: counting.map((s) => s.id), level: false };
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
